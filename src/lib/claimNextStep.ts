import type { Claim } from "./claimsStore";
import { claimMoney } from "./claimsStore";
import type { ClaimAmounts } from "./claimAmounts";
import { claimDocSlots } from "./claimRaise";

export type NextStepTab = "overview" | "payments" | "documents";

export interface NextStep {
  /** Short action for the list, e.g. "Collect ₹15,000.00 from patient". "—" when no rule applies. */
  text: string;
  /** Sentence for the claim drawer's Next card */
  long: string;
  /** What is still missing, as short labels */
  missing: string[];
  /** The drawer tab where the action happens */
  tab: NextStepTab;
  /** Nothing left to do */
  done?: boolean;
}

type StageLike = { id: string; systemCategory?: string; stageCategory?: string } | undefined;

/** Required documents not yet covered, by label. */
export const missingDocLabels = (c: Partial<Claim>): string[] => claimDocSlots(c).filter((s) => s.required && !s.ok).map((s) => s.label);

/** A claim with no charge line that has an amount on it (legacy claims have $0 and no lines). */
export const hasChargeLines = (c: Partial<Claim>) => (c.lines || []).some((l) => Number(l.chargeAmount) > 0);

/**
 * The single place that says what to do next on a claim. The list column and the drawer's Next card both call it.
 * One rule per stage, nothing guessed: a stage with no rule returns "—".
 */
export function nextStep(c: Claim, stage: StageLike, a: ClaimAmounts, mantra = false): NextStep {
  const cat = stage?.systemCategory || stage?.id || "";
  const step = (text: string, long: string, tab: NextStepTab, missing: string[] = [], done = false): NextStep => ({ text, long, tab, missing, done });

  if (stage?.stageCategory === "success" || stage?.stageCategory === "lost" || ["paid", "closed", "denied", "rejected", "cancelled"].includes(cat)) {
    return step("Done", "Done", "overview", [], true);
  }
  if (mantra) return step("With Mantra", "Mantra is working this claim", "overview");

  // New and Docs: details first, then the document checklist
  if (cat === "draft" || cat === "new" || cat === "docs_pending") {
    const lacks = [
      !(c.patientId || c.patientName?.trim()) && "client",
      !c.payer?.name?.trim() && "insurer",
      !(a.claimed > 0) && "amount",
    ].filter(Boolean) as string[];
    if (lacks.length) return step("Add details", "Add the claim details", "overview", lacks);
    const docs = missingDocLabels(c);
    if (cat === "docs_pending") {
      return docs.length
        ? step("Add documents", "Add the missing documents", "documents", docs)
        : step("Send preauth", "Send preauth to the insurer", "overview");
    }
    return step("Add documents", docs.length ? "Add the missing documents" : "Add documents", "documents", docs);
  }

  switch (cat) {
    case "preauth": return step("Wait for insurer", "Wait for the insurer's preauth reply", "overview");
    case "in_review": return step("Reply to query", "Reply to the insurer's query", "overview");
    case "initial_approval":
      if (a.patientPays > 0) return step(`Collect ${claimMoney(c, a.patientPays)} from patient`, `Collect ${claimMoney(c, a.patientPays)} from the patient`, "payments");
      return step("Raise final", "Raise final after surgery", "overview", [!c.finalBillAmount && "final bill", !c.dischargeDate && "discharge date"].filter(Boolean) as string[]);
    case "ready": return step("Wait for insurer", "Wait for the insurer's final approval", "overview");
    case "final_approval": return step("Wait for payment", "Wait for payment from the insurer", "payments");
    default: return step("—", "", "overview");
  }
}
