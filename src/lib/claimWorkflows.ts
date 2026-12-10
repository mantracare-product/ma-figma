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

// Self-managed (India): the clinic works every stage. systemCategory ties a stage to its paid one-click step.
const SELF_CASHLESS: MantraStage[] = [
  ["draft", "Draft", "Preparing the claim", "#64748B", { systemCategory: "draft", isInitial: true, stagePosition: "initial", isSystemCategoryRequired: true }],
  ["verified", "Cover verified", "Policy checked", "#06B6D4", { systemCategory: "verified_coverage" }],
  ["preauth", "Pre-auth", "Pre-approval requested", "#8B5CF6", { systemCategory: "preauth" }],
  ["ready", "Ready to submit", "Pack complete", "#3B82F6", { systemCategory: "ready" }],
  ["submitted", "Submitted", "With the insurer", "#1D4ED8", { systemCategory: "submitted", isSystemCategoryRequired: true }],
  ["query", "Insurer query", "Insurer asked a question", "#EC4899", { systemCategory: "in_review" }],
  ["rejected", "Rejected", "Denied by the insurer", "#EF4444", { systemCategory: "denied", stageCategory: "lost", isFinal: true, isFinalStage: true, stagePosition: "final", isSystemCategoryRequired: true }],
  ["paid", "Paid", "Paid and settled", "#10B981", { systemCategory: "paid", stageCategory: "success", isFinal: true, isFinalStage: true, stagePosition: "final", isSystemCategoryRequired: true }],
];
const SELF_REIMB = SELF_CASHLESS.filter(([id]) => id !== "preauth");

const selfProcess = (id: string, name: string, description: string, list: MantraStage[], claimType: string): Process => ({
  ...mantraProcess(id, name, description, list, claimType),
  mode: "self",
});

export const SYSTEM_CLAIM_WORKFLOWS: Process[] = [
  selfProcess(WF_CASHLESS_SELF, "Cashless claim (You manage)", "You work the claim yourself, with paid one-click steps", SELF_CASHLESS, "Cashless"),
  selfProcess(WF_REIMB_SELF, "Reimbursement claim (You manage)", "Patient paid first. You file the claim", SELF_REIMB, "Reimbursement"),
  mantraProcess(WF_CASHLESS_MANTRA, "Cashless claim (Mantra managed)", "Mantra handles it end to end", CASHLESS, "Cashless"),
  mantraProcess(WF_REIMB_MANTRA, "Reimbursement claim (Mantra managed)", "Patient paid first. Mantra handles it", REIMB, "Reimbursement"),
];

export const isMantraWorkflow = (p?: Pick<Process, "mode"> | null) => p?.mode === "mantra";

/** All workflows for claims: the clinic's own (stored or default, self-managed) then Mantra's system ones. */
export function getClaimWorkflows(): Process[] {
  const stored = getStoredProcesses().filter((p) => p.entityType === "insurance" && p.mode !== "mantra" && !SYSTEM_CLAIM_WORKFLOWS.some((s) => s.id === p.id));
  const own = (stored.length > 0 ? stored : [DEFAULT_ENTITY_PROCESSES.insurance]).map((p) => ({ ...p, mode: "self" as const }));
  return [...own, ...SYSTEM_CLAIM_WORKFLOWS];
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
  for (const c of getStoredClaims()) {
    if (!c.raisedAt || c.workflowId) continue;
    const wf = defaultWorkflowFor(c.claimType, all);
    const stageId = STAGE_FOR_STATUS[c.status] || "new";
    const stage = wf.stages.find((s) => s.id === stageId) || wf.stages.find((s) => s.id === "new");
    saveClaim({ ...c, workflowId: wf.id, currentStageId: stage?.id, statusLabel: stage?.name });
  }
}

/** The workflow a claim follows. Claims made before workflows existed follow the clinic's first self-managed one. */
export function workflowOfClaim(c: Pick<Claim, "workflowId">, all: Process[] = getClaimWorkflows()): Process {
  return all.find((p) => p.id === c.workflowId) || all.find((p) => p.mode === "self") || all[0];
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
