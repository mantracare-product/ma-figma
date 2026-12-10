import { getStoredClaims, saveClaim, type Claim, type ClaimActivityItem, type ClaimStatus } from "./claimsStore";
import { CREDIT_ACTIONS, spendCredits, type CreditAction } from "./claimCredits";
import { getClaimWorkflows, isMantraWorkflow, workflowOfClaim } from "./claimWorkflows";

/**
 * Self-managed claims: run one paid integration step. Prototype: no real call is made, the result is canned.
 * Spends credits, writes a line in the claim's activity, and moves the claim to the stage the step belongs to.
 */

const now = () => new Date().toISOString();
const uid = () => `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const OUTCOME: Record<CreditAction, { category: string; status: ClaimStatus; text: (c: Claim) => string }> = {
  eligibility: {
    category: "verified_coverage",
    status: "Accepted",
    text: (c) => `Eligibility verified: ${c.payer?.name || "payer"} policy active`,
  },
  preauth: {
    category: "preauth",
    status: "Ready to Submit",
    text: (c) => `Pre-auth sent to ${c.payer?.name || "insurer"}`,
  },
  submit: {
    category: "submitted",
    status: "Submitted",
    text: (c) => `Claim submitted to ${c.payer?.name || "payer"}`,
  },
  remittance: {
    category: "paid",
    status: "Paid",
    text: (c) => `Paid by ${c.payer?.name || "payer"}`,
  },
};

export type RunResult = { ok: true; claim: Claim; balance: number; cost: number } | { ok: false; error: string };

export function runClaimAction(claimId: string, action: CreditAction): RunResult {
  const claim = getStoredClaims().find((c) => c.id === claimId);
  if (!claim) return { ok: false, error: "Claim not found" };
  const wf = workflowOfClaim(claim, getClaimWorkflows());
  if (isMantraWorkflow(wf)) return { ok: false, error: "Mantra works this claim, so there is nothing to run here" };

  const def = CREDIT_ACTIONS.find((a) => a.id === action)!;
  const spent = spendCredits(action, claimId);
  if (spent.ok === false) return { ok: false, error: `Not enough credits: ${def.label} needs ${def.cost}, you have ${spent.balance}` };

  const out = OUTCOME[action];
  const target = wf.stages.find((s) => s.systemCategory === out.category);
  const entry: ClaimActivityItem = { id: uid(), text: `${out.text(claim)} (${def.cost} credits)`, at: now() };
  const next: Claim = {
    ...claim,
    status: out.status,
    currentStageId: target?.id ?? claim.currentStageId,
    statusLabel: target?.name ?? claim.statusLabel,
    submittedAt: action === "submit" ? now() : claim.submittedAt,
    amountPaid: action === "remittance" ? claim.totalCharge : claim.amountPaid,
    updatedAt: now(),
    claimActivity: [entry, ...(claim.claimActivity || [])],
  };
  saveClaim(next);
  return { ok: true, claim: next, balance: spent.balance, cost: def.cost };
}
