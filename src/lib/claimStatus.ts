import type { ClaimStatus } from "./claimsStore";

/** Claim status shown in lists and badges, by the stage's systemCategory. */
export const STATUS_BY_CATEGORY: Record<string, ClaimStatus> = {
  draft: "Draft",
  docs_pending: "Ready to Submit",
  ready: "Ready to Submit",
  preauth: "Submitted",
  submitted: "Submitted",
  dispatch: "Submitted",
  in_review: "Under Review",
  final_query: "Under Review",
  initial_approval: "Accepted",
  final_approval: "Accepted",
  // Clinic's US workflow
  verified_coverage: "Accepted",
  paid: "Paid",
  denied: "Rejected",
  failed: "Rejected",
  cancelled: "Cancelled",
};

/** Status for a stage: by category first, then by name, else the claim's current status. */
export function statusForStage(
  stage: { name?: string; systemCategory?: string } | undefined,
  fallback: ClaimStatus,
  fallbackName?: string,
): ClaimStatus {
  const byCat = stage?.systemCategory ? STATUS_BY_CATEGORY[stage.systemCategory] : undefined;
  if (byCat) return byCat;
  const lower = (stage?.name || fallbackName || "").toLowerCase();
  if (lower.includes("cancel")) return "Cancelled";
  if (lower.includes("paid") || lower.includes("payment received")) return "Paid";
  if (lower.includes("accept") || lower.includes("verified") || lower.includes("approv")) return "Accepted";
  if (lower.includes("submit")) return "Submitted";
  if (lower.includes("review") || lower.includes("query")) return "Under Review";
  if (lower.includes("ready") || lower.includes("pending")) return "Ready to Submit";
  if (lower.includes("reject") || lower.includes("fail") || lower.includes("denied")) return "Rejected";
  if (lower.includes("draft")) return "Draft";
  return fallback;
}
