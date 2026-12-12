import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Coins, Zap } from "lucide-react";
import type { Claim } from "../../../lib/claimsStore";
import type { Stage } from "../../../lib/useProcessStore";
import { claimReadiness } from "../../../lib/claimRaise";
import { CREDIT_ACTIONS, CREDITS_CHANGED_EVENT, addCredits, getCredits, isActionEnabled } from "../../../lib/claimCredits";
import { useClaimAccess } from "../../../lib/claimAccess";
import { runClaimAction } from "../../../lib/claimActions";

/**
 * Panel for claims the clinic works itself. Every step can be done by hand (move the stage ribbon);
 * each paid step below does it in one click through a Mantra integration and spends credits.
 */
export default function ClaimSelfPanel({ claim, stages, currentStage }: { claim: Claim; stages: Stage[]; currentStage?: Stage }) {
  const [credits, setCredits] = useState(getCredits());
  const [busy, setBusy] = useState<string | null>(null);
  const readiness = claimReadiness(claim);
  const access = useClaimAccess();

  useEffect(() => {
    const sync = () => setCredits(getCredits());
    window.addEventListener(CREDITS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CREDITS_CHANGED_EVENT, sync);
  }, []);

  const run = (id: (typeof CREDIT_ACTIONS)[number]["id"], label: string) => {
    setBusy(id);
    // The real integration is a network call; the prototype pretends it takes a moment.
    setTimeout(() => {
      const r = runClaimAction(claim.id, id);
      setBusy(null);
      if (r.ok === true) toast.success(`${label} done. ${r.cost} credits used, ${r.balance} left.`);
      else toast.error((r as { error: string }).error);
    }, 700);
  };

  const closed = ["Paid", "Rejected"].includes(claim.status);

  return (
    <div className="rounded-2xl border border-line bg-surface p-5" data-testid="self-panel">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-sm font-semibold text-fg">Handled by you</p>
          <p className="mt-0.5 text-xs text-fg-muted">{readiness.done}/{readiness.total} details</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-warning-50 px-3 text-xs font-semibold text-warning-fg-800" data-testid="self-credits">
            <Coins className="h-3.5 w-3.5" /> {credits} credits
          </span>
          {access.canManageCredits && (
            <button type="button" onClick={() => addCredits(100)} className="text-xs text-fg-subtle underline hover:text-fg-secondary cursor-pointer" title="Demo only">
              + 100
            </button>
          )}
        </div>
      </div>

      <ul className="mt-4 divide-y divide-line-subtle rounded-xl border border-line-subtle">
        {/* Only the steps this workflow has a stage for (reimbursement has no pre-auth) */}
        {CREDIT_ACTIONS.filter((a) => stages.some((s) => s.systemCategory === a.stageCategory)).map((a) => {
          const here = currentStage?.systemCategory === a.stageCategory;
          const low = credits < a.cost;
          const off = !isActionEnabled(a.id);
          const blocked = !access.canSpendCredits;
          return (
            <li key={a.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-fg">
                  {a.label}
                  {here && <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-fg-700">Now</span>}
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null || closed || low || off || blocked}
                onClick={() => run(a.id, a.label)}
                title={blocked ? "Your role can't use credits" : off ? "Turned off" : low ? "Not enough credits" : closed ? "This claim is closed" : `Costs ${a.cost} credits`}
                data-testid={`action-${a.id}`}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5 text-warning-fg-500" />
                {busy === a.id ? "Running…" : off ? "Off" : `${a.cost} credits`}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
