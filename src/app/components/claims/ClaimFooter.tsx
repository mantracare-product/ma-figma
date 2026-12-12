import { Coins, Download, Mail, Zap } from "lucide-react";
import type { Claim } from "../../../lib/claimsStore";

export type FooterAction = { id: "preauth" | "submit"; label: string; cost: number; disabledReason?: string };

/**
 * Footer of the claim drawer. Self-managed: credits, Download, Mail and the one paid step this stage needs.
 * Mantra-managed: one line and no buttons.
 */
export default function ClaimFooter({
  claim, mantra, credits, action, busy, canExport, onRun, onDownload, onMail,
}: {
  claim: Claim; mantra: boolean; credits: number; action: FooterAction | null; busy: boolean; canExport: boolean;
  onRun: (id: FooterAction["id"]) => void; onDownload: () => void; onMail: () => void;
}) {
  if (mantra) {
    return (
      <div className="flex-shrink-0 border-t border-slate-200 bg-white px-7 py-3 text-xs font-semibold text-slate-500" data-testid="claim-footer">
        Mantra moves this claim.
      </div>
    );
  }
  return (
    <div className="flex flex-shrink-0 items-center justify-between border-t border-slate-200 bg-white px-7 py-3" data-testid="claim-footer">
      <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-50 px-3 text-xs font-semibold text-amber-800" data-testid="self-credits">
        <Coins className="h-3.5 w-3.5" /> {credits} credits
      </span>
      <div className="flex items-center gap-2.5">
        {canExport && (
          <>
            <button type="button" onClick={onDownload} data-testid="footer-download" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Download className="h-3.5 w-3.5" /> Download
            </button>
            <button type="button" onClick={onMail} data-testid="footer-mail" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Mail className="h-3.5 w-3.5" /> Mail
            </button>
          </>
        )}
        {action && (
          <button
            type="button" disabled={busy || !!action.disabledReason} onClick={() => onRun(action.id)} title={action.disabledReason}
            data-testid="footer-primary"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5" /> {busy ? "Running…" : `${action.label} · ${action.cost}`}
          </button>
        )}
      </div>
    </div>
  );
}

/** Which paid step the footer offers at this stage. US says "prior auth". */
export function footerActionFor(
  claim: Claim, stageId: string | undefined, o: { signedMissing: boolean; allowed: boolean; reason?: string; enabled: (a: "preauth" | "submit") => boolean; low: (n: number) => boolean },
): FooterAction | null {
  const us = claim.region !== "IN";
  const early = ["draft", "docs_pending", "preauth", "ins-1", "ins-2", "ins-prior-auth"].includes(stageId || "");
  const late = ["initial_approval", "ready", "submitted", "ins-3"].includes(stageId || "");
  const id = early ? "preauth" : late ? "submit" : null;
  if (!id) return null;
  const cost = 10;
  const label = id === "preauth" ? (us ? "Send prior auth via Mantra" : "Send preauth via Mantra") : "Submit claim via Mantra";
  let disabledReason: string | undefined;
  if (!o.allowed) disabledReason = "Your role can't use credits";
  else if (!o.enabled(id)) disabledReason = "Turned off";
  else if (o.low(cost)) disabledReason = "Not enough credits";
  else if (id === "preauth" && o.signedMissing) disabledReason = us ? "Upload the signed prior auth form first" : "Upload the signed preauth form first";
  return { id, label, cost, disabledReason };
}
