import { claimMoney, type Claim } from "../../../lib/claimsStore";
import { claimAmounts } from "../../../lib/claimAmounts";
import type { Payment } from "../../types/invoiceTypes";
import { nextStep } from "../../../lib/claimNextStep";

/* ───────────── Next step ───────────── */
export function NextStepCard({ claim, payments, stage, mantra }: { claim: Claim; payments: Payment[]; stage?: { id: string; systemCategory?: string; stageCategory?: string }; mantra: boolean }) {
  const ns = nextStep(claim, stage, claimAmounts(claim, payments), mantra);
  if (ns.text === "—") return null;
  const shown = ns.missing.slice(0, 4);
  const more = ns.missing.length - shown.length;
  return (
    <div className={`rounded-2xl border px-5 py-3.5 shadow-xs ${ns.done ? "border-line bg-surface" : ns.missing.length ? "border-warning-200 bg-warning-50/60" : "border-primary-200 bg-primary-50/50"}`} data-testid="next-step-card">
      <p className="text-sm font-semibold text-fg"><span className="text-fg-muted">{ns.done ? "Status: " : "Next: "}</span><span data-testid="next-step-text">{ns.done ? ns.long : ns.long.charAt(0).toLowerCase() + ns.long.slice(1)}</span>{ns.done ? "" : "."}</p>
      {ns.missing.length > 0 && (
        <p className="mt-1 text-xs font-medium text-warning-fg-800" data-testid="next-step-missing">Missing: {shown.join(", ")}{more > 0 ? ` +${more} more` : ""}.</p>
      )}
    </div>
  );
}

/* ───────────── Money strip ───────────── */
export function MoneyStrip({ claim, payments }: { claim: Claim; payments: Payment[] }) {
  const a = claimAmounts(claim, payments);
  const cells: Array<[string, number, string?]> = [
    ["Claimed", a.claimed], ["Approved", a.approved], ["Received", a.received], ["Patient pays", a.patientPays],
  ];
  return (
    <div className="rounded-2xl border border-line bg-surface px-5 py-4 shadow-xs" data-testid="money-strip">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-x-4 gap-y-3">
        {cells.map(([l, v]) => (
          <div key={l}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary-alt2">{l}</p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-fg" data-testid={`money-${l.toLowerCase().replace(" ", "-")}`}>{claimMoney(claim, v)}</p>
          </div>
        ))}
      </div>
      {a.patientPays > 0 && (
        <p className="mt-3 border-t border-line-subtle pt-3 text-xs font-semibold text-warning-fg-700" data-testid="collect-from-patient">
          Collect from patient {claimMoney(claim, a.patientPays)}
        </p>
      )}
    </div>
  );
}

