import {
  Claim,
  ClaimActivityItem,
  getStoredClaims,
  saveClaim,
} from "./claimsStore";
import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses, type Process, type Stage } from "./useProcessStore";
import { sendToRcm } from "./mantraBridge";

/**
 * "Raise claim" hands a claim over to Mantra's claims team (RCM.MA).
 * Everything here is prototype logic on localStorage; the claims team's
 * actions are simulated by demo controls in the claim drawer.
 */

export const RAISED_STAGE_ID = "ins-raised";

export const RAISED_STAGE: Stage = {
  id: RAISED_STAGE_ID,
  name: "With Claims Team",
  description: "Raised by the clinic; Mantra's claims team is working it",
  status: "active",
  color: "#8B5CF6",
  systemCategory: "raised",
  stageCategory: "in_progress",
  stagePosition: "intermediate",
} as Stage;

/** Inject the raised stage after the first stage if a saved process lacks it. */
export function withRaisedStage<T extends Process>(process: T): T {
  if (!process?.stages) return process;
  if (process.stages.some((s) => s.id === RAISED_STAGE_ID)) return process;
  const stages = [...process.stages];
  stages.splice(1, 0, RAISED_STAGE);
  return { ...process, stages };
}

export interface ReadinessItem {
  key: string;
  label: string;
  ok: boolean;
  hint: string;
}

export function claimReadiness(c: Partial<Claim>): { items: ReadinessItem[]; done: number; total: number } {
  const items: ReadinessItem[] = [
    { key: "patient", label: "Patient details", ok: !!(c.patientName && c.patientDob), hint: "Name and date of birth" },
    { key: "member", label: "Policy / member ID", ok: !!c.insuredId && !/^INS-0+$/.test(c.insuredId), hint: "From the insurance card" },
    { key: "payer", label: "Insurer / TPA chosen", ok: !!c.payer?.name, hint: "Who will pay" },
    { key: "visit", label: "Visit linked", ok: !!c.appointmentId, hint: "Pick the appointment" },
    { key: "invoice", label: "Invoice linked", ok: !!c.invoiceId, hint: "Pick the bill for that visit" },
    { key: "dx", label: "Diagnosis added", ok: (c.diagnosisCodes || []).some((d) => d.code?.trim()), hint: "At least one diagnosis code" },
    { key: "lines", label: "Services and charges", ok: (c.lines || []).some((l) => (l.cptCode?.trim() || l.description?.trim()) && Number(l.chargeAmount) > 0), hint: "At least one service with an amount" },
    { key: "provider", label: "Treating doctor", ok: !!c.renderingProviderName?.trim(), hint: "Who treated the patient" },
    ...(c.region === "IN" ? [{ key: "preauth", label: "Pre-auth reference", ok: !!c.preauthRef?.trim(), hint: "For cashless claims, once the insurer approves" }] : []),
    { key: "note", label: "Clinical note attached", ok: !!c.scribeSessionId, hint: "AI scribe note from the visit" },
  ];
  return { items, done: items.filter((i) => i.ok).length, total: items.length };
}

const uid = (p: string) => `${p}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
const now = () => new Date().toISOString();

function addActivity(c: Claim, text: string): ClaimActivityItem[] {
  return [{ id: uid("act"), text, at: now() }, ...(c.claimActivity || [])];
}

/** Clinic hands the claim to the claims team. */
export function raiseClaim(c: Claim): Claim {
  const missing = claimReadiness(c).items.filter((i) => !i.ok).length;
  const updated: Claim = {
    ...c,
    status: "Ready to Submit",
    currentStageId: RAISED_STAGE_ID,
    statusLabel: RAISED_STAGE.name,
    raisedAt: now(),
    claimActivity: addActivity(
      c,
      missing ? `Raised to the claims team (${missing} item${missing > 1 ? "s" : ""} still missing)` : "Raised to the claims team, all details complete",
    ),
  };
  saveClaim(updated);
  sendRaise(updated);
  return updated;
}

const docsMatch = (c: Claim, re: RegExp) => (c.claimDocuments || []).some((d) => re.test(d.name));

/** What RCM.MA needs to open a case for this claim. */
export function buildRaisePayload(c: Claim) {
  const india = c.region === "IN";
  return {
    externalId: c.id,
    claimNumber: c.claimNumber,
    clinicName: c.billingProviderName || "Clinic",
    country: india ? "India" : "US",
    patient: c.patientName,
    doctor: c.renderingProviderName,
    service: c.packageName || c.appointmentTitle || c.lines?.[0]?.description || "Consultation",
    payerName: c.payer?.name || "",
    policyNo: c.insuredId,
    amount: c.totalCharge,
    raisedAt: c.raisedAt ? new Date(c.raisedAt).getTime() : Date.now(),
    has: {
      policy: !!c.insuredId,
      card: docsMatch(c, /card|insurance/i),
      note: !!c.scribeSessionId,
      bill: !!c.invoiceId,
      codes: (c.diagnosisCodes || []).length > 0 && (c.lines || []).length > 0,
      discharge: docsMatch(c, /discharge/i),
      reports: docsMatch(c, /report|lab|oct|scan|investigation/i),
      kyc: docsMatch(c, /kyc|aadhaar|aadhar|passport|id/i),
    },
    codes: [
      ...(c.diagnosisCodes || []).map((d) => ({ type: "Diagnosis" as const, code: d.code, label: d.description })),
      ...(c.lines || []).map((l) => ({ type: "Procedure" as const, code: l.cptCode || "Package", label: l.description })),
    ],
    billLines: (c.lines || []).map((l) => ({ label: l.description || l.cptCode, amount: (Number(l.chargeAmount) || 0) * (Number(l.units) || 1) })),
    preauthRef: c.preauthRef,
  };
}

export function sendRaise(c: Claim) {
  sendToRcm({ kind: "claim.raise", claim: buildRaisePayload(c) });
}

/** Resend every raised claim. Used when RCM.MA says hello, so it catches up. */
export function sendAllRaised() {
  getStoredClaims().filter((c) => c.raisedAt).forEach(sendRaise);
}

export function insuranceStages(): Stage[] {
  const p = getStoredProcesses().find((x) => x.entityType === "insurance") || DEFAULT_ENTITY_PROCESSES.insurance;
  return withRaisedStage(p).stages;
}

export interface TeamSync {
  externalId: string;
  stage: string;
  verified: boolean;
  approved: number;
  asks: { id: string; title: string; detail: string; at: number; resolved?: boolean; response?: string }[];
  events: { id: string; at: number; actor: string; kind: string; text: string }[];
}

/** Apply a snapshot from RCM.MA to the claim. Returns the requests that are new, for notifications. */
export function applyTeamSync(m: TeamSync) {
  const c = getStoredClaims().find((x) => x.id === m.externalId);
  if (!c) return null;
  const stages = insuranceStages();
  const find = (cats: string[], name: string) =>
    stages.find((s) => cats.includes(s.systemCategory || "")) || stages.find((s) => s.name.toLowerCase().includes(name));

  const early = ["new", "to_verify", "preauth", "waiting_clinic", "ready_to_submit"];
  let target: { stage?: Stage; status: Claim["status"] };
  if (early.includes(m.stage)) {
    const verified = m.verified && m.stage !== "to_verify";
    target = verified
      ? { stage: find(["verified_coverage"], "verified"), status: "Accepted" }
      : { stage: stages.find((s) => s.id === RAISED_STAGE_ID), status: "Ready to Submit" };
  } else if (m.stage === "with_payer") target = { stage: find(["submitted"], "submit"), status: "Submitted" };
  else if (m.stage === "payer_query") target = { stage: find(["in_review"], "review"), status: "Under Review" };
  else if (m.stage === "rejected") target = { stage: find(["failed", "denied"], "denied"), status: "Rejected" };
  else target = m.approved > 0 ? { stage: find(["paid"], "paid"), status: "Paid" } : { stage: find(["failed", "denied"], "denied"), status: "Rejected" };

  const have = new Map((c.teamRequests || []).map((r) => [r.id, r]));
  const fresh = m.asks.filter((a) => !have.has(a.id));
  const requests = [
    ...m.asks.map((a) => ({
      id: a.id,
      title: a.title,
      detail: a.detail,
      status: (a.resolved ? "done" : "open") as "done" | "open",
      createdAt: new Date(a.at).toISOString(),
      resolvedAt: a.resolved ? have.get(a.id)?.resolvedAt || now() : undefined,
      response: a.response,
    })),
    ...(c.teamRequests || []).filter((r) => !m.asks.some((a) => a.id === r.id)),
  ];
  const seen = new Set((c.claimActivity || []).map((a) => a.id));
  const events = m.events
    .filter((e) => e.kind !== "clinic" && !seen.has(`rc-${e.id}`))
    .map((e) => ({ id: `rc-${e.id}`, text: e.text, at: new Date(e.at).toISOString() }));
  const messages = [
    ...(c.claimMessages || []),
    ...fresh.map((a) => ({ id: `msg-${a.id}`, from: "team" as const, text: `${a.title}. ${a.detail}`, at: new Date(a.at).toISOString() })),
  ];

  const unchanged =
    c.currentStageId === target.stage?.id && c.status === target.status && fresh.length === 0 && events.length === 0 &&
    m.asks.every((a) => !a.resolved || have.get(a.id)?.status === "done");
  if (unchanged) return { claim: c, fresh: [] };

  const next: Claim = {
    ...c,
    status: target.status,
    currentStageId: target.stage?.id ?? c.currentStageId,
    statusLabel: target.stage?.name ?? c.statusLabel,
    submittedAt: target.status === "Submitted" && !c.submittedAt ? now() : c.submittedAt,
    amountPaid: target.status === "Paid" ? m.approved : c.amountPaid,
    teamRequests: requests,
    claimMessages: messages,
    claimActivity: [...events, ...(c.claimActivity || [])].sort((a, b) => b.at.localeCompare(a.at)),
  };
  saveClaim(next);
  return { claim: next, fresh };
}

export function openRequests(c: Claim) {
  return (c.teamRequests || []).filter((r) => r.status === "open");
}

export function needsYou(c: Claim): boolean {
  return openRequests(c).length > 0;
}

function patch(id: string, fn: (c: Claim) => Claim): Claim | null {
  const c = getStoredClaims().find((x) => x.id === id);
  if (!c) return null;
  const next = fn(c);
  saveClaim(next);
  return next;
}

/** Demo control: the claims team asks the clinic for something. */
export function teamAsk(id: string, title: string, detail: string) {
  return patch(id, (c) => ({
    ...c,
    teamRequests: [{ id: uid("req"), title, detail, status: "open" as const, createdAt: now() }, ...(c.teamRequests || [])],
    claimMessages: [...(c.claimMessages || []), { id: uid("msg"), from: "team" as const, text: `${title}. ${detail}`, at: now() }],
    claimActivity: addActivity(c, `Claims team asked: ${title}`),
  }));
}

/** Clinic answers an open request, optionally with a file name. */
export function respondToRequest(id: string, reqId: string, fileName?: string, note?: string) {
  sendToRcm({ kind: "clinic.responded", externalId: id, requestId: reqId, file: fileName, text: note });
  return patch(id, (c) => ({
    ...c,
    teamRequests: (c.teamRequests || []).map((r) =>
      r.id === reqId ? { ...r, status: "done" as const, resolvedAt: now(), response: fileName || note || "Done" } : r,
    ),
    claimDocuments: fileName ? [{ id: uid("doc"), name: fileName, at: now() }, ...(c.claimDocuments || [])] : c.claimDocuments,
    claimActivity: addActivity(c, fileName ? `You uploaded ${fileName}` : "You replied to a request"),
  }));
}

export function clinicMessage(id: string, text: string) {
  sendToRcm({ kind: "clinic.message", externalId: id, text });
  return patch(id, (c) => ({
    ...c,
    claimMessages: [...(c.claimMessages || []), { id: uid("msg"), from: "clinic" as const, text, at: now() }],
    claimActivity: addActivity(c, "You messaged the claims team"),
  }));
}

/** Demo controls: the team moves the claim along. */
export function teamAdvance(id: string, step: "submitted" | "review" | "paid" | "rejected", stages: Stage[]) {
  const find = (cat: string[], fallback: string) =>
    stages.find((s) => cat.includes(s.systemCategory || "")) || stages.find((s) => s.name.toLowerCase().includes(fallback));
  return patch(id, (c) => {
    const map = {
      submitted: { stage: find(["submitted"], "submit"), status: "Submitted" as const, text: "Claims team submitted the claim to the insurer" },
      review: { stage: find(["in_review"], "review"), status: "Under Review" as const, text: "Insurer is reviewing the claim" },
      paid: { stage: find(["paid"], "paid"), status: "Paid" as const, text: "Insurer paid the claim" },
      rejected: { stage: find(["failed", "denied"], "denied"), status: "Rejected" as const, text: "Insurer rejected the claim" },
    }[step];
    return {
      ...c,
      status: map.status,
      currentStageId: map.stage?.id ?? c.currentStageId,
      statusLabel: map.stage?.name ?? c.statusLabel,
      submittedAt: step === "submitted" ? now() : c.submittedAt,
      amountPaid: step === "paid" ? c.totalCharge : c.amountPaid,
      claimActivity: addActivity(c, map.text),
    };
  });
}
