import { getStoredClaims, saveClaim, type Claim, type ClaimActivityItem } from "./claimsStore";
import { statusForStage } from "./claimStatus";
import { CREDIT_ACTIONS, spendCredits, type CreditAction } from "./claimCredits";
import { getPolicy, saveClientInsurance } from "./clientInsuranceStore";
import { getClaimWorkflows, isMantraWorkflow, workflowOfClaim } from "./claimWorkflows";

/**
 * Self-managed claims: run one paid integration step. Prototype: no real call is made, the result is canned.
 * Spends credits, writes a line in the claim's activity, and moves the claim to the stage the step belongs to.
 * Note: Eligibility verification is handled by `runEligibilityCheck` in `src/lib/eligibilityRunner.ts`.
 */

const now = () => new Date().toISOString();
const uid = () => `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const OUTCOME: Record<CreditAction, { category: string; text: (c: Claim) => string }> = {
  eligibility: { category: "verified_coverage", text: (c) => `Eligibility verified: ${c.payer?.name || "payer"} policy active` },
  preauth: { category: "preauth", text: (c) => `Pre-auth sent to ${c.payer?.name || "insurer"}` },
  submit: { category: "submitted", text: (c) => `Claim submitted to ${c.payer?.name || "payer"}` },
  // Fetching the advice only reads it. A person saves the payment after checking the bank.
  remittance: { category: "", text: (c) => `Payment advice fetched from ${c.payer?.name || "payer"}` },
};

/** What the payer's advice says. Pre-fills the Add payment form; nothing is saved from it. */
export interface PaymentAdvice {
  amount: number;
  utr: string;
  date: string;
}

/**
 * What the (mock) payer answers to an eligibility check, by coverage. Canned: the prototype makes no real call.
 * Shared by the claim drawer, the Payer drawer and the booking drawer.
 */
const MOCK_BENEFITS = {
  medical: { copay: 30, coinsurancePercent: 0, deductibleLeft: 0 },
  vision: { copay: 25, coinsurancePercent: 0, deductibleLeft: 0 },
  dental: { copay: 20, coinsurancePercent: 20, deductibleLeft: 50 },
} as const;

/** Mark a patient payer verified and fill its benefits. No credits are spent here. */
export function applyMockEligibility(policyId: string) {
  const pol = getPolicy(policyId);
  if (!pol) return undefined;
  const b = MOCK_BENEFITS[pol.covers ?? "medical"];
  const next = { ...pol, eligibility: { status: "verified" as const, checkedAt: now(), ...b } };
  saveClientInsurance(next);
  return next;
}

/** The Check eligibility button on a patient payer: spends 5 mock credits, then fills copay, coinsurance and deductible. */
export function runEligibilityForPolicy(policyId: string): { ok: true; balance: number; cost: number } | { ok: false; error: string } {
  const def = CREDIT_ACTIONS.find((a) => a.id === "eligibility")!;
  const spent = spendCredits("eligibility", policyId);
  if (spent.ok === false) return { ok: false, error: `Not enough credits: ${def.label} needs ${def.cost}, you have ${spent.balance}` };
  if (!applyMockEligibility(policyId)) return { ok: false, error: "Payer not found" };
  return { ok: true, balance: spent.balance, cost: def.cost };
}

export type RunResult =
  | { ok: true; claim: Claim; balance: number; cost: number; advice?: PaymentAdvice }
  | { ok: false; error: string };

export function runClaimAction(claimId: string, action: CreditAction): RunResult {
  const claim = getStoredClaims().find((c) => c.id === claimId);
  if (!claim) return { ok: false, error: "Claim not found" };
  const wf = workflowOfClaim(claim, getClaimWorkflows());
  if (isMantraWorkflow(wf)) return { ok: false, error: "Mantra works this claim, so there is nothing to run here" };

  const def = CREDIT_ACTIONS.find((a) => a.id === action)!;
  const spent = spendCredits(action, claimId);
  if (spent.ok === false) return { ok: false, error: `Not enough credits: ${def.label} needs ${def.cost}, you have ${spent.balance}` };

  const out = OUTCOME[action];
  // A step moves the claim only when this workflow has a stage for it. India has no "Coverage verified" stage:
  // there, eligibility sets a badge and the claim stays where it is.
  const target = out.category ? wf.stages.find((s) => s.systemCategory === out.category) : undefined;
  const entry: ClaimActivityItem = { id: uid(), text: `${out.text(claim)} (${def.cost} credits)`, at: now() };
  const next: Claim = {
    ...claim,
    status: target ? statusForStage(target, claim.status) : claim.status,
    currentStageId: target?.id ?? claim.currentStageId,
    statusLabel: target?.name ?? claim.statusLabel,
    submittedAt: action === "submit" ? now() : claim.submittedAt,
    eligibility: action === "eligibility" ? { verified: true, at: now() } : claim.eligibility,
    updatedAt: now(),
    claimActivity: [entry, ...(claim.claimActivity || [])],
  };
  saveClaim(next);
  // One action for every screen: a claim's eligibility check also verifies the patient's payer it points at.
  if (action === "eligibility" && claim.insuranceId) applyMockEligibility(claim.insuranceId);
  const advice: PaymentAdvice | undefined =
    action === "remittance"
      ? {
          amount: claim.finalApprovedAmount ?? claim.initialApprovedAmount ?? claim.totalCharge,
          utr: `UTR${String(Date.now()).slice(-9)}`,
          date: now().slice(0, 10),
        }
      : undefined;
  return { ok: true, claim: next, balance: spent.balance, cost: def.cost, advice };
}
