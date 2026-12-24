import { BadgeCheck, AlertCircle, XCircle, HelpCircle } from "lucide-react";

export function EligibilityResultBadge({ status }: { status?: string }) {
  switch (status) {
    case "active":
    case "verified":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-success-200 bg-success-50 px-2.5 py-0.5 text-[11px] font-bold text-success-fg-700">
          <BadgeCheck className="h-3 w-3" />
          {status === "verified" ? "Verified" : "Active"}
        </span>
      );
    case "inactive":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-danger-200 bg-danger-50 px-2.5 py-0.5 text-[11px] font-bold text-danger-fg-700">
          <XCircle className="h-3 w-3" />
          Inactive
        </span>
      );
    case "not_found":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-warning-200 bg-warning-50 px-2.5 py-0.5 text-[11px] font-bold text-warning-fg-700">
          <AlertCircle className="h-3 w-3" />
          Not found
        </span>
      );
    case "could_not_check":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-fg-muted">
          <HelpCircle className="h-3 w-3" />
          Could not check
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-fg-muted">
          Not checked
        </span>
      );
  }
}
