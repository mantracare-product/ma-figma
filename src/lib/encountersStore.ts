import { isFreshWorkspace } from "./onboardingWorkspace";
import { appendActivity } from "./activityEngine";
import { getStoredProcesses, DEFAULT_ENTITY_PROCESSES, type Process, type Stage } from "./useProcessStore";
import { canChangeEncounterAppointment, getAbhaVisitForAppointment } from "./abdm/m2Linking";
import { checkPaymentStageGate, capturePaymentStageSnapshot } from "./paymentGate";

/**
 * Encounters: one step of a visit (doctor, optical, pharmacy). One appointment can have several.
 * An encounter is NOT the old `PRC-<clientId>` contact process record, which is overwritten on the next visit.
 *
 * All reads and writes live here. The lock is enforced in the update functions, not only in the UI:
 * an update that is not allowed returns `{ ok: false, error }` and changes nothing.
 */

export const ENCOUNTERS_KEY = "mantra_encounters_v1";
export const ENCOUNTERS_CHANGED_EVENT = "mantra_encounters_changed";

export type EncounterEye = "OD" | "OS" | "OU";

export interface EncounterDiagnosis {
  id: string;
  icd10: string;
  description: string;
  eye?: EncounterEye;
  status?: string;
  prognosis?: string;
}

export type EncounterBillTo = { kind: "insurance"; insuranceId: string } | { kind: "patient" };

export interface EncounterLine {
  id: string;
  serviceId?: string;
  description: string;
  codeSystem: string;
  code?: string;
  modifiers: string[];
  units: number;
  /** Copied from the service when the line is added. */
  unitPrice: number;
  /** Links by diagnosis row id. The letters A, B, C are display only. */
  diagnosisIds: string[];
  billTo: EncounterBillTo;
  claimId?: string;
  invoiceId?: string;
}

export interface Encounter {
  /** APT-0101 gives ENC-0101-1, ENC-0101-2. Walk-in: ENC-W0001. */
  id: string;
  clientId: string;
  clientName?: string;
  /** Empty for a walk-in. */
  appointmentId?: string;
  needsAppointmentSelection?: boolean;
  candidateAppointmentIds?: string[];
  /** "Doctor consultation", "Optical", "Pharmacy": a registry list. */
  type: string;
  providerId?: string;
  providerName: string;
  startedAt: string;
  placeOfService?: string;
  orderedInEncounterId?: string;
  processId: string;
  stageId: string;
  diagnoses: EncounterDiagnosis[];
  lines: EncounterLine[];
  /** Exam sections from the field registry. */
  fieldValues: Record<string, unknown>;
  signature?: { by: string; at: string };
  codeReview?: { by: string; at: string };
  addenda: { text: string; by: string; at: string }[];
}

export type StoreResult<T = Encounter> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

// ─── storage ─────────────────────────────────────────────────────────────────

export const encountersStorageKey = () =>
  isFreshWorkspace() ? `encounters_${localStorage.getItem("signup_org_id") || "signup"}` : ENCOUNTERS_KEY;

export function getEncounters(): Encounter[] {
  try {
    const raw = localStorage.getItem(encountersStorageKey());
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((e) => e && e.id) : [];
  } catch {
    return [];
  }
}

function write(list: Encounter[]) {
  localStorage.setItem(encountersStorageKey(), JSON.stringify(list));
  try { window.dispatchEvent(new Event(ENCOUNTERS_CHANGED_EVENT)); } catch { /* no window */ }
}

export const getEncounter = (id?: string) => (id ? getEncounters().find((e) => e.id === id) : undefined);
export const getEncountersForAppointment = (appointmentId: string | number) =>
  getEncounters().filter((e) => e.appointmentId !== undefined && String(e.appointmentId) === String(appointmentId));
export const getEncountersForClient = (clientId: string) =>
  getEncounters().filter((e) => String(e.clientId) === String(clientId));

export function onEncountersChanged(cb: () => void): () => void {
  window.addEventListener(ENCOUNTERS_CHANGED_EVENT, cb);
  return () => window.removeEventListener(ENCOUNTERS_CHANGED_EVENT, cb);
}

// ─── process / stages ────────────────────────────────────────────────────────

/** The Encounter Flow process (editable on /process). Falls back to the default when none is saved. */
export function getEncounterProcess(processes: Process[] = getStoredProcesses()): Process {
  return processes.find((p) => p.entityType === "encounter") || DEFAULT_ENTITY_PROCESSES.encounter;
}

export type EncounterPhase = "checked_in" | "in_progress" | "signed" | "code_review" | "ready_to_bill" | "cancelled";

/** The stage that plays a given part. Looked up by systemCategory so a renamed stage still works. */
export function stageFor(phase: EncounterPhase, proc: Process = getEncounterProcess()): Stage | undefined {
  return proc.stages.find((s) => s.systemCategory === phase);
}

/** Which part of the flow an encounter is in, from its stage. */
export function phaseOf(e: Pick<Encounter, "stageId">, proc: Process = getEncounterProcess()): EncounterPhase {
  const cat = proc.stages.find((s) => s.id === e.stageId)?.systemCategory as EncounterPhase | undefined;
  return cat ?? "checked_in";
}

export const isLocked = (e: Encounter, proc?: Process) => ["signed", "code_review", "ready_to_bill"].includes(phaseOf(e, proc));
export const isReadOnly = (e: Encounter, proc?: Process) => ["ready_to_bill", "cancelled"].includes(phaseOf(e, proc));

// ─── ids ─────────────────────────────────────────────────────────────────────

/** Highest existing number for the appointment plus one (not the row count). */
export function nextEncounterId(list: Encounter[], appointmentId?: string | number): string {
  if (appointmentId === undefined || appointmentId === "") {
    const max = list.reduce((m, e) => {
      const n = /^ENC-W(\d+)$/.exec(e.id);
      return n ? Math.max(m, Number(n[1])) : m;
    }, 0);
    return `ENC-W${String(max + 1).padStart(4, "0")}`;
  }
  const base = String(appointmentId).replace(/^APT-/i, "");
  const re = new RegExp(`^ENC-${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)$`);
  const max = list.reduce((m, e) => {
    const n = re.exec(e.id);
    return n ? Math.max(m, Number(n[1])) : m;
  }, 0);
  return `ENC-${base}-${max + 1}`;
}

export const lineCharge = (l: Pick<EncounterLine, "units" | "unitPrice">) => Math.round((Number(l.units) || 0) * (Number(l.unitPrice) || 0) * 100) / 100;
export const encounterCharges = (e: Pick<Encounter, "lines">) => Math.round(e.lines.reduce((s, l) => s + lineCharge(l), 0) * 100) / 100;

/** A, B, C … for a diagnosis row, by its position. Display only. */
export const diagnosisLetter = (index: number) => String.fromCharCode(65 + index);

const newId = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function log(e: Encounter, title: string, oldValue: string | undefined, newValue: string, by?: string) {
  try {
    appendActivity({
      type: "field_update",
      clientId: e.clientId,
      appointmentId: e.appointmentId,
      encounterId: e.id,
      processId: e.processId,
      processName: "Encounter Flow",
      fieldLabel: title,
      oldValue,
      newValue,
      createdBy: "user",
      details: { primary: `${e.id}: ${title}`, secondary: oldValue !== undefined ? `${oldValue} → ${newValue}` : newValue },
    } as any);
  } catch { /* the log is best effort */ }
}

// ─── create ──────────────────────────────────────────────────────────────────

export interface CreateEncounterInput {
  clientId: string;
  clientName?: string;
  appointmentId?: string | number;
  type: string;
  providerId?: string;
  providerName: string;
  placeOfService?: string;
  orderedInEncounterId?: string;
  startedAt?: string;
  needsAppointmentSelection?: boolean;
  candidateAppointmentIds?: string[];
  /** Lines to start with (e.g. the appointment's service). */
  lines?: Omit<EncounterLine, "id">[];
}

export function createEncounter(input: CreateEncounterInput): StoreResult {
  const list = getEncounters();
  const proc = getEncounterProcess();
  const first = stageFor("checked_in", proc) || proc.stages[0];
  const enc: Encounter = {
    id: nextEncounterId(list, input.appointmentId),
    clientId: String(input.clientId),
    clientName: input.clientName,
    appointmentId: input.appointmentId === undefined || input.appointmentId === "" ? undefined : String(input.appointmentId),
    needsAppointmentSelection: input.needsAppointmentSelection,
    candidateAppointmentIds: input.candidateAppointmentIds,
    type: input.type,
    providerId: input.providerId,
    providerName: input.providerName,
    startedAt: input.startedAt ?? new Date().toISOString(),
    placeOfService: input.placeOfService,
    orderedInEncounterId: input.orderedInEncounterId,
    processId: proc.id,
    stageId: first.id,
    diagnoses: [],
    lines: (input.lines ?? []).map((l) => ({ ...l, id: newId("el") })),
    fieldValues: {},
    addenda: [],
  };
  write([...list, enc]);
  log(enc, "Encounter created", undefined, `${enc.type} · ${enc.providerName}`);
  return { ok: true, value: enc };
}

/**
 * Attach or change an encounter's appointment.
 * Enforces same-patient rule and blocks changes once the current appointment is linked to ABHA.
 */
export function setEncounterAppointment(
  encounterId: string,
  appointmentId: string,
  appointmentClientId: string
): StoreResult {
  const list = getEncounters();
  const idx = list.findIndex((e) => e.id === encounterId);
  if (idx < 0) return fail("Encounter not found");
  const enc = list[idx];
  const check = canChangeEncounterAppointment({
    encounterClientId: enc.clientId,
    currentAppointmentId: enc.appointmentId,
    targetAppointmentClientId: appointmentClientId,
    isCurrentAppointmentLinkedToAbha: Boolean(
      enc.appointmentId && getAbhaVisitForAppointment(enc.appointmentId)
    ),
  });
  if (!check.allowed) return fail(check.reason || "Cannot change appointment");
  const updated: Encounter = {
    ...enc,
    appointmentId: String(appointmentId),
    needsAppointmentSelection: false,
    candidateAppointmentIds: undefined,
  };
  write(list.map((e, i) => (i === idx ? updated : e)));
  return { ok: true, value: updated };
}

// ─── updates (all go through here) ───────────────────────────────────────────

function mutate(id: string, fn: (e: Encounter, proc: Process) => StoreResult<Encounter>): StoreResult {
  const list = getEncounters();
  const i = list.findIndex((e) => e.id === id);
  if (i < 0) return fail(`Encounter ${id} not found`);
  const proc = getEncounterProcess();
  const r = fn(structuredCloneSafe(list[i]), proc);
  if (!r.ok) return r;
  list[i] = r.value;
  write(list);
  return r;
}

const structuredCloneSafe = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** The first edit moves Checked In to In Progress and, when "Ordered in" is set and there are no diagnoses yet, copies them. */
function startIfNeeded(e: Encounter, proc: Process) {
  if (phaseOf(e, proc) !== "checked_in") return;
  const next = stageFor("in_progress", proc);
  if (next) e.stageId = next.id;
  if (e.diagnoses.length === 0 && e.orderedInEncounterId) {
    const src = getEncounter(e.orderedInEncounterId);
    if (src) e.diagnoses = src.diagnoses.map((d) => ({ ...d, id: newId("dx") }));
  }
}

const notEditable = (e: Encounter, proc: Process): string | undefined => {
  const ph = phaseOf(e, proc);
  if (ph === "cancelled") return "This encounter is cancelled";
  if (ph === "ready_to_bill") return "Codes are reviewed. Only an addendum can be added";
  if (ph === "signed" || ph === "code_review") return "The encounter is signed. The exam and diagnoses are locked";
  return undefined;
};

/** Exam fields and header details. Only before signing. */
export function updateEncounterDetails(
  id: string,
  patch: { fieldValues?: Record<string, unknown>; type?: string; providerId?: string; providerName?: string; placeOfService?: string; orderedInEncounterId?: string },
): StoreResult {
  return mutate(id, (e, proc) => {
    const err = notEditable(e, proc);
    if (err) return fail(err);
    startIfNeeded(e, proc);
    const { fieldValues, ...rest } = patch;
    Object.assign(e, Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)));
    if (fieldValues) e.fieldValues = { ...e.fieldValues, ...fieldValues };
    return { ok: true, value: e };
  });
}

/** Replace the diagnosis list. Only before signing. Lines linked to a removed diagnosis lose that link. */
export function setDiagnoses(id: string, diagnoses: EncounterDiagnosis[]): StoreResult {
  return mutate(id, (e, proc) => {
    const err = notEditable(e, proc);
    if (err) return fail(err);
    startIfNeeded(e, proc);
    const keep = new Set(diagnoses.map((d) => d.id));
    e.diagnoses = diagnoses;
    e.lines = e.lines.map((l) => ({ ...l, diagnosisIds: l.diagnosisIds.filter((d) => keep.has(d)) }));
    return { ok: true, value: e };
  });
}

export const newDiagnosisId = () => newId("dx");
export const newLineId = () => newId("el");

/** Lines the biller can still change in Code Review. Everything else on a line is locked there. */
const CODE_REVIEW_FIELDS: Array<keyof EncounterLine> = ["code", "codeSystem", "modifiers", "units", "diagnosisIds", "billTo"];

const show = (v: unknown) => (v === undefined || v === "" ? "(empty)" : typeof v === "object" ? JSON.stringify(v) : String(v));

/** Replace the lines. Before signing anything goes. In Code Review only the allowed fields of existing lines may change, and each change is logged. */
export function setLines(id: string, lines: EncounterLine[], by = "User"): StoreResult {
  return mutate(id, (e, proc) => {
    const ph = phaseOf(e, proc);
    if (ph === "cancelled") return fail("This encounter is cancelled");
    if (ph === "ready_to_bill") return fail("Codes are reviewed. Only an addendum can be added");
    if (ph === "signed") return fail("The encounter is signed. Open code review to change codes");
    if (ph === "code_review") {
      if (lines.length !== e.lines.length || lines.some((l) => !e.lines.some((o) => o.id === l.id)))
        return fail("In code review lines cannot be added or removed");
      const changes: Array<[string, string | undefined, string]> = [];
      for (const n of lines) {
        const o = e.lines.find((x) => x.id === n.id)!;
        if (o.claimId || o.invoiceId) {
          if (JSON.stringify(o) !== JSON.stringify(n)) return fail("This line is already billed");
        }
        for (const k of Object.keys({ ...o, ...n }) as Array<keyof EncounterLine>) {
          if (JSON.stringify(o[k]) === JSON.stringify(n[k])) continue;
          if (!CODE_REVIEW_FIELDS.includes(k)) return fail(`"${String(k)}" is locked in code review`);
          changes.push([`${o.description}: ${String(k)}`, show(o[k]), show(n[k])]);
        }
      }
      e.lines = lines;
      changes.forEach(([t, a, b]) => log(e, t, a, b, by));
      return { ok: true, value: e };
    }
    startIfNeeded(e, proc);
    const dxIds = new Set(e.diagnoses.map((d) => d.id));
    e.lines = lines.map((l) => ({ ...l, diagnosisIds: l.diagnosisIds.filter((d) => dxIds.has(d)).slice(0, 4) }));
    return { ok: true, value: e };
  });
}

// ─── sign, review, addendum ──────────────────────────────────────────────────

export interface EncounterProblem { field: string; message: string }

/** What is missing for Sign & Lock and for Mark codes reviewed. */
export function validateForSignOff(e: Encounter): EncounterProblem[] {
  const out: EncounterProblem[] = [];
  if (e.diagnoses.length === 0) out.push({ field: "diagnoses", message: "Add at least one diagnosis" });
  for (const d of e.diagnoses) if (!d.icd10) out.push({ field: `dx:${d.id}`, message: "A diagnosis has no ICD-10 code" });
  for (const l of e.lines) {
    if (l.billTo.kind !== "insurance") continue;
    if (!l.code) out.push({ field: `line:${l.id}`, message: `${l.description}: add a code` });
    if (l.diagnosisIds.length === 0) out.push({ field: `line:${l.id}`, message: `${l.description}: link a diagnosis` });
  }
  return out;
}

export function signEncounter(id: string, by: string): StoreResult {
  return mutate(id, (e, proc) => {
    const ph = phaseOf(e, proc);
    if (ph !== "checked_in" && ph !== "in_progress") return fail("Only an open encounter can be signed");
    const signedTarget = stageFor("signed", proc);
    const reviewTarget = stageFor("code_review", proc);
    const gate = checkPaymentStageGate({
      recordType: "encounter",
      recordId: e.id,
      processId: proc.id,
      fromStageId: e.stageId,
      toStageId: (reviewTarget ?? signedTarget)?.id,
    });
    if (!gate.allowed) return fail(gate.message || "Payment required before leaving Payment stage.");
    const problems = validateForSignOff(e);
    if (problems.length) return fail(problems.map((p) => p.message).join("; "));
    const at = new Date().toISOString();
    e.signature = { by, at };
    // Through Signed to Code Review: both moves are real stage moves.
    const signed = stageFor("signed", proc);
    const review = stageFor("code_review", proc);
    e.stageId = (review || signed || proc.stages[0]).id;
    log(e, "Signed", undefined, `${by} signed the encounter`, by);
    return { ok: true, value: e };
  });
}

export function markCodesReviewed(id: string, by: string): StoreResult {
  const r = mutate(id, (e, proc) => {
    if (phaseOf(e, proc) !== "code_review") return fail("Codes can be reviewed after the encounter is signed");
    const readyTarget = stageFor("ready_to_bill", proc);
    const gate = checkPaymentStageGate({
      recordType: "encounter",
      recordId: e.id,
      processId: proc.id,
      fromStageId: e.stageId,
      toStageId: readyTarget?.id,
    });
    if (!gate.allowed) return fail(gate.message || "Payment required before leaving Payment stage.");
    const problems = validateForSignOff(e);
    if (problems.length) return fail(problems.map((p) => p.message).join("; "));
    e.codeReview = { by, at: new Date().toISOString() };
    const ready = stageFor("ready_to_bill", proc);
    if (ready) e.stageId = ready.id;
    log(e, "Codes reviewed", undefined, `${by} marked the codes reviewed`, by);
    return { ok: true, value: e };
  });
  if (r.ok) void completeAppointmentIfAllReady(r.value.appointmentId);
  return r;
}

export function addAddendum(id: string, text: string, by: string): StoreResult {
  return mutate(id, (e, proc) => {
    const ph = phaseOf(e, proc);
    if (!["code_review", "ready_to_bill"].includes(ph)) return fail("An addendum can be added after signing");
    if (!text.trim()) return fail("Write the addendum first");
    e.addenda = [...e.addenda, { text: text.trim(), by, at: new Date().toISOString() }];
    log(e, "Addendum", undefined, text.trim(), by);
    return { ok: true, value: e };
  });
}

/** Cancel an open encounter. */
export function cancelEncounter(id: string): StoreResult {
  return mutate(id, (e, proc) => {
    const ph = phaseOf(e, proc);
    if (ph === "ready_to_bill") return fail("A reviewed encounter cannot be cancelled");
    const c = stageFor("cancelled", proc);
    if (c) e.stageId = c.id;
    return { ok: true, value: e };
  });
}

/**
 * The stage ribbon. It cannot skip the sign-off checks or go back past Signed:
 * Checked In and In Progress move between themselves, and an open encounter can be cancelled.
 */
export function moveEncounterStage(id: string, stageId: string): StoreResult {
  return mutate(id, (e, proc) => {
    const to = proc.stages.find((s) => s.id === stageId);
    if (!to) return fail("Unknown stage");
    const from = phaseOf(e, proc);
    const target = to.systemCategory as EncounterPhase;
    if (target === from) return { ok: true, value: e };
    if (["signed", "code_review", "ready_to_bill"].includes(target)) return fail("Use Sign & Lock and Mark codes reviewed to move forward");
    if (["signed", "code_review", "ready_to_bill"].includes(from)) return fail("A signed encounter cannot go back");
    if (from === "cancelled") return fail("This encounter is cancelled");
    const gate = checkPaymentStageGate({
      recordType: "encounter",
      recordId: e.id,
      processId: proc.id,
      fromStageId: e.stageId,
      toStageId: to.id,
      targetStageCategory: to.stageCategory,
      targetStageName: to.name,
    });
    if (!gate.allowed) return fail(gate.message || "Payment required before leaving Payment stage.");
    if (to.stageCategory === "payment") {
      capturePaymentStageSnapshot("encounter", e.id, to.id);
    }
    e.stageId = to.id;
    return { ok: true, value: e };
  });
}

/** Set by billing when a line is put on a claim or an invoice. Billing only; it does not touch what the lock protects. */
export function attachBilling(encounterId: string, lineId: string, ref: { claimId?: string; invoiceId?: string }): StoreResult {
  return mutate(encounterId, (e) => {
    e.lines = e.lines.map((l) => (l.id === lineId ? { ...l, ...ref } : l));
    return { ok: true, value: e };
  });
}

// ─── appointment completion ──────────────────────────────────────────────────

/** True when the appointment has encounters and every one that is not cancelled is Ready to bill. */
export function allEncountersReady(appointmentId: string | number, list: Encounter[] = getEncounters(), proc: Process = getEncounterProcess()): boolean {
  const mine = list.filter((e) => e.appointmentId !== undefined && String(e.appointmentId) === String(appointmentId) && phaseOf(e, proc) !== "cancelled");
  return mine.length > 0 && mine.every((e) => phaseOf(e, proc) === "ready_to_bill");
}

async function completeAppointmentIfAllReady(appointmentId?: string) {
  if (!appointmentId || !allEncountersReady(appointmentId)) return;
  try {
    const { appointmentService } = await import("./appointmentService");
    const a = appointmentService.getAppointmentById(appointmentId);
    if (a && a.status !== "completed") appointmentService.completeAppointment(appointmentId);
  } catch { /* the appointment can be completed by hand */ }
}
