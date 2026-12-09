import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  cancelPlanTrial,
  getWorkspaceSubscription,
  processWorkspaceTrial,
  resumePlanTrial,
  PLANS_BILLING_CHANGED_EVENT,
  type WorkspaceSubscription,
} from "../../../lib/plansBillingStore";
import { trialDaysLeft } from "../../../lib/planTrialLifecycle";

/** Shows a trialing subscription with "Trial: N days left", Cancel trial and Resume trial. */
export default function PlanTrialPanel({ workspaceId }: { workspaceId?: string }) {
  const [sub, setSub] = useState<WorkspaceSubscription | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!workspaceId) return;
    const load = () => {
      processWorkspaceTrial(workspaceId); // idempotent: reminders + end-of-trial transitions
      setSub(getWorkspaceSubscription(workspaceId));
    };
    load();
    window.addEventListener(PLANS_BILLING_CHANGED_EVENT, load);
    return () => window.removeEventListener(PLANS_BILLING_CHANGED_EVENT, load);
  }, [workspaceId]);

  const trial = sub?.trialState;
  if (!workspaceId || !sub || !trial || trial.processedAt) return null;

  const endDate = new Date(trial.endsAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const left = trialDaysLeft(trial);

  return (
    <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <div className="text-sm font-bold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
          {sub.planName} · Trial: {left} {left === 1 ? "day" : "days"} left
        </div>
        <div className="text-xs text-slate-600 mt-0.5">
          {trial.cancelAtTrialEnd
            ? `Trial cancelled. You'll keep access until ${endDate} and won't be charged.`
            : `Trial ends ${endDate}.${trial.autoChargeOnEnd ? " Your saved payment method will be charged when it ends." : ""}`}
        </div>
      </div>
      {trial.cancelAtTrialEnd ? (
        <button
          type="button"
          onClick={() => {
            resumePlanTrial(workspaceId);
            toast.success("Trial resumed");
          }}
          className="px-4 py-2 rounded-xl bg-[#1E293B] text-white text-xs font-semibold cursor-pointer"
        >
          Resume trial
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
        >
          Cancel trial
        </button>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/40 p-4" onClick={() => setConfirmOpen(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-slate-900">Cancel trial?</h3>
            <p className="text-sm text-slate-600">You won&apos;t be charged. You&apos;ll keep access until {endDate}.</p>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setConfirmOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer">
                Keep trial
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelPlanTrial(workspaceId);
                  setConfirmOpen(false);
                  toast.success("Trial cancelled. You won't be charged.");
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                Cancel trial
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
