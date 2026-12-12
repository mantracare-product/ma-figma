import {
  Claim,
  ClaimActivityItem,
  getStoredClaims,
  saveClaim,
} from "./claimsStore";
import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses, type Process, type Stage } from "./useProcessStore";
import { sendToRcm } from "./mantraBridge";
import { fileToDoc, inferDocKind, toBridgeDocs, docProfile, slotSatisfied, claimServiceText } from "./claimDocs";
import type { BridgeDoc, DocKind } from "./claimsStore";
import { defaultWorkflowFor, getClaimWorkflows, isMantraWorkflow, workflowOfClaim } from "./claimWorkflows";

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

const isInPatient = (pos?: string) => /^21|inpatient|in-patient/i.test(pos || "");

/** The document slots that apply to this claim, with whether each is covered. */
export function claimDocSlots(c: Partial<Claim>) {
  // Kinds as stored: a PAN upload counts for PAN, not for ID (the bridge sends it as ID, this list does not)
  const have = new Set(toBridgeDocs(c.claimDocuments).map((d, i) => (c.claimDocuments?.[i]?.kind === "pan" ? "pan" : d.kind)));
  return docProfile({
    region: c.region,
    claimType: c.claimType,
    inPatient: isInPatient(c.placeOfService),
    serviceText: claimServiceText(c),
  }).map((slot) => ({ ...slot, ok: slotSatisfied(slot.kind, have, c) }));
}

function docReadiness(c: Partial<Claim>): ReadinessItem[] {
  return claimDocSlots(c)
    .filter((s) => s.required)
    .map((s) => ({ key: `doc-${s.kind}`, label: s.label, ok: s.ok, hint: "" }));
}

export function claimReadiness(c: Partial<Claim>): { items: ReadinessItem[]; done: number; total: number } {
  const us = c.region === "US";
  const cashless = !us && c.claimType !== "Reimbursement";
  const hasDx = (c.diagnosisCodes || []).some((d) => d.code?.trim() || (!us && d.description?.trim() && d.description !== "Diagnosis specified"));
  const hasLine = (c.lines || []).some((l) => (l.cptCode?.trim() || l.description?.trim()) && Number(l.chargeAmount) > 0);
  const memberOk = !!c.insuredId && !/^INS-0+$/.test(c.insuredId);
  const items: ReadinessItem[] = us
    ? [
        { key: "patient", label: "Patient details", ok: !!(c.patientName && c.patientDob && c.patientGender && c.patientAddress?.trim()), hint: "" },
        { key: "member", label: "Member ID", ok: memberOk && (c.payer?.type !== "Commercial" || !!c.groupNumber?.trim()), hint: "" },
        { key: "eligibility", label: "Eligibility", ok: !!c.payer?.name && memberOk, hint: "" },
        { key: "visit", label: "Visit", ok: !!c.appointmentId, hint: "" },
        { key: "dx", label: "ICD-10-CM", ok: hasDx, hint: "" },
        { key: "lines", label: "CPT and charges", ok: (c.lines || []).some((l) => l.cptCode?.trim() && Number(l.chargeAmount) > 0), hint: "" },
        { key: "provider", label: "Provider", ok: !!c.renderingProviderName?.trim(), hint: "" },
      ]
    : [
        { key: "patient", label: "Patient details", ok: !!(c.patientName && c.patientDob), hint: "" },
        { key: "member", label: "Policy number", ok: memberOk, hint: "" },
        { key: "eligibility", label: "Insurer / TPA", ok: !!c.payer?.name && memberOk, hint: "" },
        { key: "visit", label: "Visit", ok: !!c.appointmentId, hint: "" },
        { key: "dx", label: "Diagnosis", ok: hasDx, hint: "" },
        { key: "lines", label: "Package and charges", ok: hasLine, hint: "" },
        { key: "provider", label: "Doctor", ok: !!c.renderingProviderName?.trim(), hint: "" },
        ...(cashless ? [{ key: "preauth", label: "Pre-auth reference", ok: !!c.preauthRef?.trim(), hint: "" }] : []),
      ];
  items.push(...docReadiness(c));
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
  // Raising hands the claim to Mantra, so it must follow a Mantra-managed workflow.
  const all = getClaimWorkflows();
  const current = workflowOfClaim(c, all);
  const wf = isMantraWorkflow(current) ? current : defaultWorkflowFor(c.claimType, all);
  const first = wf.stages.find((s) => s.id === "new") || { id: RAISED_STAGE_ID, name: RAISED_STAGE.name };
  const updated: Claim = {
    ...c,
    workflowId: wf.id,
    status: "Ready to Submit",
    currentStageId: first.id,
    statusLabel: first.name,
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

const hasKind = (docs: BridgeDoc[], k: DocKind) => docs.some((d) => d.kind === k);

/** What RCM.MA needs to open a case for this claim. */
export function buildRaisePayload(c: Claim) {
  const documents = toBridgeDocs(c.claimDocuments);
  const india = c.region === "IN";
  return {
    externalId: c.id,
    claimNumber: c.claimNumber,
    clinicName: c.billingProviderName || "Clinic",
    country: india ? "India" : "US",
    ...(india ? { claimType: (c.claimType || "Cashless") as "Cashless" | "Reimbursement" } : {}),
    patient: c.patientName,
    doctor: c.renderingProviderName,
    service: c.packageName || c.appointmentTitle || c.lines?.[0]?.description || "Consultation",
    payerName: c.payer?.name || "",
    policyNo: c.insuredId,
    amount: c.totalCharge,
    raisedAt: c.raisedAt ? new Date(c.raisedAt).getTime() : Date.now(),
    has: {
      policy: !!c.insuredId,
      card: hasKind(documents, "card"),
      note: !!c.scribeSessionId,
      bill: !!c.invoiceId || hasKind(documents, "bill"),
      preauthForm: hasKind(documents, "preauth_form"),
      claimForm: hasKind(documents, "claim_form"),
      consent: hasKind(documents, "consent"),
      cheque: hasKind(documents, "cheque"),
      implant: hasKind(documents, "implant"),
      referral: hasKind(documents, "referral"),
      eob: hasKind(documents, "eob"),
      codes: (c.diagnosisCodes || []).length > 0 && (c.lines || []).length > 0,
      discharge: hasKind(documents, "discharge"),
      reports: hasKind(documents, "reports"),
      kyc: hasKind(documents, "kyc"),
      prescription: hasKind(documents, "prescription"),
    },
    documents,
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
  asks: { id: string; title: string; detail: string; docKind?: DocKind; at: number; resolved?: boolean; response?: string }[];
  events: { id: string; at: number; actor: string; kind: string; text: string }[];
}

/** Apply a snapshot from RCM.MA to the claim. Returns the requests that are new, for notifications. */
export function applyTeamSync(m: TeamSync) {
  const c = getStoredClaims().find((x) => x.id === m.externalId);
  if (!c) return null;
  const wf = workflowOfClaim(c);
  const mantra = isMantraWorkflow(wf);
  const stages = mantra ? wf.stages : insuranceStages();
  const find = (cats: string[], name: string) =>
    stages.find((s) => cats.includes(s.systemCategory || "")) || stages.find((s) => s.name.toLowerCase().includes(name));

  const early = ["new", "to_verify", "preauth", "waiting_clinic", "ready_to_submit"];
  let target: { stage?: Stage; status: Claim["status"] };
  const direct = mantra ? stages.find((s) => s.id === m.stage) : undefined;
  if (direct) {
    // Mantra-managed: the clinic sees RCM.MA's own stages, one to one.
    const status: Claim["status"] =
      m.stage === "closed" ? (m.approved > 0 ? "Paid" : "Rejected")
      : m.stage === "rejected" ? "Rejected"
      : m.stage === "with_payer" ? "Submitted"
      : m.stage === "payer_query" ? "Under Review"
      : m.stage === "settlement" || m.stage === "patient_balance" ? "Accepted"
      : m.verified && m.stage !== "to_verify" && m.stage !== "new" ? "Accepted"
      : "Ready to Submit";
    target = { stage: direct, status };
  } else if (early.includes(m.stage)) {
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
      docKind: a.docKind || have.get(a.id)?.docKind,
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

function patch(id: string, fn: (c: Claim) => Claim, onSaved?: (ok: boolean) => void): Claim | null {
  const c = getStoredClaims().find((x) => x.id === id);
  if (!c) return null;
  const next = fn(c);
  onSaved?.(saveClaim(next));
  return next;
}

/** Demo control: the claims team asks the clinic for something. */
export function teamAsk(id: string, title: string, detail: string, docKind?: DocKind) {
  return patch(id, (c) => ({
    ...c,
    teamRequests: [{ id: uid("req"), title, detail, ...(docKind ? { docKind } : {}), status: "open" as const, createdAt: now() }, ...(c.teamRequests || [])],
    claimMessages: [...(c.claimMessages || []), { id: uid("msg"), from: "team" as const, text: `${title}. ${detail}`, at: now() }],
    claimActivity: addActivity(c, `Claims team asked: ${title}`),
  }));
}

/**
 * Clinic answers an open request. `file` may be a File (converted here), a ready BridgeDoc,
 * or just a file name (back-compat / "mark as done"). Sends `{externalId, requestId, file?, document?, text?}`.
 */
export async function respondToRequest(id: string, reqId: string, file?: File | BridgeDoc | string, note?: string) {
  const req = getStoredClaims().find((x) => x.id === id)?.teamRequests?.find((r) => r.id === reqId);
  const kind: DocKind = req?.docKind || (req ? inferDocKind(req.title) : "other");
  let doc: BridgeDoc | undefined;
  if (typeof File !== "undefined" && file instanceof File) doc = { ...(await fileToDoc(file, kind)), kind };
  else if (file && typeof file === "object" && "id" in file) doc = { ...file, kind: file.kind || kind };
  const fileName = doc?.name ?? (typeof file === "string" ? file : undefined);
  sendToRcm({ kind: "clinic.responded", externalId: id, requestId: reqId, file: fileName, document: doc, text: note });
  let stored = true;
  const next = patch(
    id,
    (c) => ({
      ...c,
      teamRequests: (c.teamRequests || []).map((r) =>
        r.id === reqId ? { ...r, status: "done" as const, resolvedAt: now(), response: fileName || note || "Done" } : r,
      ),
      claimDocuments: fileName
        ? [doc || { id: uid("doc"), name: fileName!, kind, at: Date.now() }, ...(c.claimDocuments || [])]
        : c.claimDocuments,
      claimActivity: addActivity(c, fileName ? `You uploaded ${fileName}` : "You replied to a request"),
    }),
    (ok) => (stored = ok),
  );
  return { claim: next, stored, document: doc };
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

/** Add documents to a claim; if it is already raised, resend so RCM.MA (which merges by id) gets them. */
export function addClaimDocuments(id: string, docs: BridgeDoc[]) {
  let stored = true;
  const next = patch(
    id,
    (c) => ({
      ...c,
      claimDocuments: [...docs, ...(c.claimDocuments || [])],
      claimActivity: c.raisedAt ? addActivity(c, `You sent ${docs.length === 1 ? docs[0].name : `${docs.length} documents`}`) : c.claimActivity,
    }),
    (ok) => (stored = ok),
  );
  if (next?.raisedAt) sendRaise({ ...next, claimDocuments: [...docs, ...(next.claimDocuments || []).filter((d) => !docs.some((x) => x.id === d.id))] });
  return { claim: next, stored };
}
