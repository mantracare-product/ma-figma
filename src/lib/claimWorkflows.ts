import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses, type Process, type Stage } from "./useProcessStore";
import { getStoredClaims, saveClaim, type Claim } from "./claimsStore";

/**
 * Claim workflows. Every claim follows one workflow, which decides its stages and who works it.
 *
 *  - mode "self":   the clinic works every stage. Paid integrations (see claimCredits.ts) can automate steps.
 *  - mode "mantra": Mantra's claims team (RCM.MA) works it. The clinic sees every stage but cannot move it.
 *
 * Mantra-managed workflows are system-owned (source "system") and use the same stage ids as RCM.MA's
 * pipeline (new, to_verify, preauth, ...), so a stage sync from RCM.MA maps one to one.
 */

import { statusForStage } from "./claimStatus";
export const WF_CASHLESS_MANTRA = "wf-claims-cashless-mantra";
export const WF_REIMB_MANTRA = "wf-claims-reimbursement-mantra";
export const WF_CASHLESS_SELF = "wf-claims-cashless-self";
export const WF_REIMB_SELF = "wf-claims-reimbursement-self";

type MantraStage = [id: string, name: string, description: string, color: string, extra?: Partial<Stage>];

const CASHLESS: MantraStage[] = [
  ["draft", "Draft", "Preparing the claim", "#64748B", { systemCategory: "draft", isInitial: true, stagePosition: "initial", isSystemCategoryRequired: true }],
  ["new", "New", "Mantra is checking the file", "#64748B"],
  ["to_verify", "To verify", "Checking cover", "#06B6D4"],
  ["preauth", "Pre-auth", "Getting pre-approval", "#8B5CF6"],
  ["waiting_clinic", "Waiting on you", "Mantra needs your input", "#F59E0B", { systemCategory: "needs_clinic" }],
  ["ready_to_submit", "Ready to submit", "Final checks", "#3B82F6"],
  ["with_payer", "With payer", "Waiting on the payer", "#1D4ED8", { systemCategory: "submitted" }],
  ["payer_query", "Payer query", "Payer asked a question", "#EC4899", { systemCategory: "in_review" }],
  ["rejected", "Rejected", "Denied by the payer", "#EF4444", { systemCategory: "denied", stageCategory: "lost" }],
  ["settlement", "Settlement", "Recording payment", "#14B8A6"],
  ["patient_balance", "Patient balance", "Patient owes a share", "#F97316", { systemCategory: "patient_balance" }],
  ["closed", "Closed", "Paid or written off", "#10B981", { systemCategory: "paid", stageCategory: "success", isFinal: true, isFinalStage: true, stagePosition: "final", isSystemCategoryRequired: true }],
];

/** Reimbursement: the patient pays first, so there is no pre-authorisation step. */
const REIMB = CASHLESS.filter(([id]) => id !== "preauth");

function buildStages(list: MantraStage[]): Stage[] {
  return list.map(
    ([id, name, description, color, extra], i) =>
      ({
        id,
        name,
        description,
        status: "active",
        color,
        isPredefined: true,
        stageCategory: "in_progress",
        stagePosition: i === 0 ? "initial" : "intermediate",
        systemCategory: id,
        ...extra,
      }) as Stage,
  );
}

const mantraProcess = (id: string, name: string, description: string, list: MantraStage[], claimType: string): Process => ({
  id,
  name,
  description,
  assignedToUserId: 1,
  entityType: "insurance",
  source: "system",
  mode: "mantra",
  aiSettings: DEFAULT_ENTITY_PROCESSES.insurance.aiSettings,
  stages: buildStages(list),
  // Routing hint used when raising a claim of this type.
  scopingRules: [{ id: `route-${claimType}`, entities: [claimType] }],
});

// Self-managed (India): the clinic works every stage and can move to any stage, forwards or back.
// systemCategory ties a stage to its status and, for some, to a paid one-click step.
const END = { isFinal: true, isFinalStage: true, stagePosition: "final" as const, isSystemCategoryRequired: true };
const SELF_CASHLESS: MantraStage[] = [
  ["draft", "New", "", "#64748B", { systemCategory: "draft", isInitial: true, stagePosition: "initial", isSystemCategoryRequired: true }],
  ["docs_pending", "Docs", "", "#94A3B8", { systemCategory: "docs_pending", fullName: "Docs pending" }],
  ["preauth", "Preauth", "", "#8B5CF6", { systemCategory: "preauth" }],
  // One Query stage for both rounds (preauth and final)
  ["query", "Query", "", "#EC4899", { systemCategory: "in_review" }],
  ["initial_approval", "Approved", "", "#06B6D4", { systemCategory: "initial_approval", fullName: "Initial approval" }],
  ["ready", "Final", "", "#3B82F6", { systemCategory: "ready", isSystemCategoryRequired: true, fullName: "Final claim" }],
  ["final_approval", "Final OK", "", "#0EA5E9", { systemCategory: "final_approval", fullName: "Final approval" }],
  ["paid", "Payment received", "", "#10B981", { systemCategory: "paid", stageCategory: "success", ...END }],
  ["rejected", "Denied", "", "#EF4444", { systemCategory: "denied", stageCategory: "lost", ...END }],
  ["cancelled", "Cancelled", "", "#9CA3AF", { systemCategory: "cancelled", stageCategory: "lost", ...END }],
];
/** Reimbursement: the patient pays first, so it has its own, shorter list (unchanged). */
const SELF_REIMB: MantraStage[] = [
  ["draft", "New", "", "#64748B", { systemCategory: "draft", isInitial: true, stagePosition: "initial", isSystemCategoryRequired: true }],
  ["docs_pending", "Docs pending", "", "#94A3B8", { systemCategory: "docs_pending" }],
  ["submitted", "Submitted", "", "#1D4ED8", { systemCategory: "submitted", isSystemCategoryRequired: true }],
  ["final_query", "Query", "", "#DB2777", { systemCategory: "final_query" }],
  ["final_approval", "Approved", "", "#0EA5E9", { systemCategory: "final_approval" }],
  ["dispatch", "Dispatched", "", "#6366F1", { systemCategory: "dispatch" }],
  ["paid", "Payment received", "", "#10B981", { systemCategory: "paid", stageCategory: "success", ...END }],
  ["rejected", "Denied", "", "#EF4444", { systemCategory: "denied", stageCategory: "lost", ...END }],
  ["cancelled", "Cancelled", "", "#9CA3AF", { systemCategory: "cancelled", stageCategory: "lost", ...END }],
];

const selfProcess = (id: string, name: string, description: string, list: MantraStage[], claimType: string): Process => ({
  ...mantraProcess(id, name, description, list, claimType),
  mode: "self",
});

export const WF_CMS1500 = "wf-claims-cms1500";
export const WF_UB04 = "wf-claims-ub04";
export const WF_ADA_DENTAL = "wf-claims-ada-dental";

export const SYSTEM_CLAIM_WORKFLOWS: Process[] = [
  selfProcess(WF_CMS1500, "CMS-1500 (Professional)", "Professional medical claims (837P / CMS-1500)", SELF_CASHLESS, "Professional"),
  selfProcess(WF_UB04, "UB-04 (Institutional)", "Institutional & facility claims (837I / UB-04)", SELF_CASHLESS, "Institutional"),
  selfProcess(WF_ADA_DENTAL, "ADA Dental", "Dental claims (837D / ADA Dental)", SELF_CASHLESS, "Dental"),
  selfProcess(WF_CASHLESS_SELF, "Cashless claim (You manage)", "You work the claim yourself, with paid one-click steps", SELF_CASHLESS, "Cashless"),
  selfProcess(WF_REIMB_SELF, "Reimbursement claim (You manage)", "Patient paid first. You file the claim", SELF_REIMB, "Reimbursement"),
  mantraProcess(WF_CASHLESS_MANTRA, "Cashless claim (Mantra managed)", "Mantra handles it end to end", CASHLESS, "Cashless"),
  mantraProcess(WF_REIMB_MANTRA, "Reimbursement claim (Mantra managed)", "Patient paid first. Mantra handles it", REIMB, "Reimbursement"),
];

export const isMantraWorkflow = (p?: Pick<Process, "mode"> | null) => p?.mode === "mantra";

/** All workflows for claims: You manage (Cashless, Reimbursement), Mantra managed (Cashless, Reimbursement), then legacy default last. */
export function getClaimWorkflows(): Process[] {
  const stored = getStoredProcesses().filter((p) => p.entityType === "insurance" && p.mode !== "mantra" && !SYSTEM_CLAIM_WORKFLOWS.some((s) => s.id === p.id));
  const own = (stored.length > 0 ? stored : [DEFAULT_ENTITY_PROCESSES.insurance]).map((p) => ({
    ...withUsStages(p),
    mode: "self" as const,
  }));
  return [...SYSTEM_CLAIM_WORKFLOWS, ...own];
}

/**
 * The clinic's default US workflow gained "Prior auth" (after Coverage Verified) and "Cancelled" (end stage).
 * A saved copy of it would never show them, so add whichever is missing. Other workflows are left alone.
 */
export function withUsStages(p: Process): Process {
  if (p.id !== DEFAULT_ENTITY_PROCESSES.insurance.id) return p;
  // Always align the default US workflow with the canonical 9 US stages.
  return { ...p, stages: DEFAULT_ENTITY_PROCESSES.insurance.stages };
}

const STAGE_FOR_STATUS: Record<string, string> = {
  "Ready to Submit": "new",
  Accepted: "ready_to_submit",
  Submitted: "with_payer",
  "Under Review": "payer_query",
  Paid: "closed",
  Rejected: "rejected",
};

/**
 * Claims raised before workflows existed were all worked by Mantra. Move them into the matching
 * Mantra-managed workflow (once), so every raised claim shows Mantra's stages.
 */
export function migrateLegacyRaisedClaims() {
  const all = getClaimWorkflows();
  migrateVerifiedStage(all);
  migrateCashlessStages(all);
  migrateUsClaimStages(all);
  for (const c of getStoredClaims()) {
    if (!c.raisedAt || c.workflowId) continue;
    const wf = defaultWorkflowFor(c.claimType, all);
    const stageId = STAGE_FOR_STATUS[c.status] || "new";
    const stage = wf.stages.find((s) => s.id === stageId) || wf.stages.find((s) => s.id === "new");
    saveClaim({ ...c, workflowId: wf.id, currentStageId: stage?.id, statusLabel: stage?.name });
  }
}

/** The workflow a claim follows. Claims made before workflows existed follow the clinic's legacy self-managed one. */
export function workflowOfClaim(c: Pick<Claim, "workflowId">, all: Process[] = getClaimWorkflows()): Process {
  return (
    all.find((p) => p.id === c.workflowId) ||
    all.find((p) => p.mode === "self" && p.source !== "system") ||
    all.find((p) => p.mode === "self") ||
    all[0]
  );
}

/** Which workflow a new claim should start in, given what the clinic chose. */
export function defaultWorkflowFor(
  claimType: Claim["claimType"] | undefined,
  all: Process[] = getClaimWorkflows(),
  mode: "mantra" | "self" = "mantra",
): Process {
  const t = claimType || "Cashless";
  // US claims have no cashless/reimbursement split, so a self-managed US claim uses the clinic's own default workflow.
  if (mode === "self" && !claimType) return all.find((p) => p.mode === "self" && p.source !== "system") || all[0];
  return all.find((p) => p.mode === mode && p.source === "system" && p.scopingRules?.some((r) => r.entities?.includes(t))) || all[0];
}

/**
 * Self-managed India claims used to have a "Cover verified" stage. Eligibility is now a badge, so claims
 * sitting there go back to New and keep the verified badge.
 */
export function migrateVerifiedStage(all: Process[] = getClaimWorkflows()) {
  const selfIds = [WF_CASHLESS_SELF, WF_REIMB_SELF];
  for (const c of getStoredClaims()) {
    if (!c.workflowId || !selfIds.includes(c.workflowId) || c.currentStageId !== "verified") continue;
    const wf = all.find((p) => p.id === c.workflowId);
    const draft = wf?.stages.find((s) => s.id === "draft");
    saveClaim({
      ...c,
      currentStageId: "draft",
      statusLabel: draft?.name ?? "New",
      status: "Draft",
      eligibility: c.eligibility ?? { verified: true, at: c.updatedAt || new Date().toISOString() },
    });
  }
}

/**
 * Self-managed India cashless claims lost three stages: Final raised, Final query and Dispatched.
 * Claims sitting there move to Final claim, Query and Final approval. The courier card keeps the dispatch details.
 */
const CASHLESS_STAGE_MOVE: Record<string, string> = { submitted: "ready", final_query: "query", dispatch: "final_approval" };
export function migrateCashlessStages(all: Process[] = getClaimWorkflows()) {
  const wf = all.find((p) => p.id === WF_CASHLESS_SELF);
  if (!wf) return;
  for (const c of getStoredClaims()) {
    if (c.workflowId !== WF_CASHLESS_SELF || !c.currentStageId) continue;
    // Stage ids never change. Old ids move to their new home, and the saved label follows the stage's current name
    const st = wf.stages.find((x) => x.id === (CASHLESS_STAGE_MOVE[c.currentStageId!] || c.currentStageId));
    if (!st) continue;
    if (st.id === c.currentStageId && c.statusLabel === st.name) continue;
    saveClaim({ ...c, currentStageId: st.id, statusLabel: st.name, status: statusForStage(st, c.status, st.name) });
  }
}

const US_STAGE_ID_MAP: Record<string, string> = {
  "ins-1": "ins-1",
  "ins-2": "ins-1",
  "ins-prior-auth": "ins-prior-auth",
  "ins-3": "ins-3",
  "ins-4": "ins-3",
  "ins-5": "ins-5",
  "ins-6": "ins-6",
};

const US_STAGE_NAME_MAP: Record<string, string> = {
  "draft & intake": "ins-1",
  "coverage verified": "ins-1",
  "prior auth": "ins-prior-auth",
  "submitted (837p)": "ins-3",
  "under review": "ins-3",
  "paid & settled": "ins-5",
  "denied": "ins-6",
};

/** Migrates legacy US claim stages to the unified US stages (Draft, Pre-auth sent, Claim submitted, Settled, Claim rejected). */
export function migrateUsClaimStages(all: Process[] = getClaimWorkflows()) {
  const defWf = all.find((p) => p.id === DEFAULT_ENTITY_PROCESSES.insurance.id);
  if (!defWf) return;
  for (const c of getStoredClaims()) {
    if (c.region === "IN") continue;
    const wf = all.find((p) => p.id === c.workflowId) || defWf;
    if (wf.id !== DEFAULT_ENTITY_PROCESSES.insurance.id && wf.mode === "mantra") continue;
    const byId = c.currentStageId ? US_STAGE_ID_MAP[c.currentStageId] : undefined;
    const byLabel = c.statusLabel ? US_STAGE_NAME_MAP[c.statusLabel.trim().toLowerCase()] : undefined;
    const targetId = byId || byLabel;
    if (!targetId) continue;
    const st = wf.stages.find((s) => s.id === targetId);
    if (!st) continue;
    if (c.currentStageId === st.id && c.statusLabel === st.name) continue;
    saveClaim({
      ...c,
      workflowId: wf.id,
      currentStageId: st.id,
      statusLabel: st.name,
      status: statusForStage(st, c.status, st.name),
    });
  }
}
