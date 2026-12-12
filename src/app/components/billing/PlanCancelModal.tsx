import React, { useState } from "react";
import { Info } from "lucide-react";
import {
  cancelWorkspacePlanAtPeriodEnd,
  pauseWorkspacePlan,
  type WorkspaceSubscription,
} from "../../../lib/plansBillingStore";
import { addMonths } from "../../../lib/planLifecycle";
import PremiumDialog, { DialogPanel, dialogBtn } from "../ui/PremiumDialog";

type Step = "choose" | "pause" | "cancel" | "done-pause" | "done-cancel";
const REASONS = ["Too expensive", "Not using it enough", "Missing features", "Switching provider", "Other"];
const MIN_HEIGHT = 380; // keeps the dialog from jumping between steps

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

interface Props {
  workspaceId: string;
  subscription: WorkspaceSubscription;
  isTrial: boolean;
  onClose: () => void;
}

/** Single dialog, three steps: choose (pause vs cancel) → confirm → result. Logic unchanged; layout only. */
export default function PlanCancelModal({ workspaceId, subscription, isTrial, onClose }: Props) {
  const [step, setStep] = useState<Step>("choose");
  const [months, setMonths] = useState<1 | 2 | 3>(1);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const periodEnd = isTrial && subscription.trialState
    ? subscription.trialState.endsAt
    : new Date(subscription.nextRenewalDate && subscription.nextRenewalDate !== "—" ? subscription.nextRenewalDate : Date.now() + 30 * 86400000).toISOString();
  const resumeAt = addMonths(new Date(), months).toISOString();

  const run = (fn: () => void, next: Step) => {
    setError("");
    setBusy(true);
    try {
      fn();
      setStep(next);
    } catch (e: any) {
      setError(e?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const B = dialogBtn;
  const errorBox = error ? (
    <p className="m-0 text-[13px] leading-5 text-danger-fg-700-alt bg-danger-50 border border-danger-200 rounded-xl px-4 py-3">{error}</p>
  ) : null;

  let title: React.ReactNode = "";
  let subtitle: React.ReactNode;
  let body: React.ReactNode = null;
  let footer: React.ReactNode = null;
  let size: "md" | "lg" = "md";

  if (step === "choose") {
    title = "Before you go, would pausing work better?";
    subtitle = "Pause your plan instead and keep your data, agents and settings. You can come back any time.";
    body = (
      <DialogPanel icon={<Info />}>You keep your data, agents and settings, and can come back any time.</DialogPanel>
    );
    footer = (
      <div className="w-full flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 max-[479px]:grid-cols-1">
          <button type="button" className={`${B.base} ${B.primary} max-[479px]:order-first`} onClick={() => setStep("pause")} disabled={isTrial}>
            Pause plan
          </button>
          <button type="button" className={`${B.base} ${B.danger}`} onClick={() => setStep("cancel")}>
            {isTrial ? "Cancel trial" : "Cancel plan"}
          </button>
        </div>
        <button type="button" className={`${B.base} ${B.ghost} self-center`} onClick={onClose}>
          Keep my plan
        </button>
      </div>
    );
  } else if (step === "pause") {
    size = "lg";
    title = "Pause your plan";
    subtitle = "Choose how long to pause. You can resume earlier any time.";
    body = (
      <>
        <div role="radiogroup" aria-label="Pause length" className="grid grid-cols-3 gap-3">
          {([1, 2, 3] as const).map((m) => {
            const on = months === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setMonths(m)}
                className={`h-16 rounded-xl text-sm font-semibold cursor-pointer transition-colors flex flex-col items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  on ? "border-[1.5px] border-emphasis-soft-alt3 bg-surface-subtle text-fg-soft-alt" : "border border-line bg-surface text-fg-tertiary-alt2 hover:border-line-strong"
                }`}
              >
                <span className="text-lg leading-6 font-semibold">{m}</span>
                <span className="text-xs font-medium text-fg-muted-alt2">{m === 1 ? "month" : "months"}</span>
              </button>
            );
          })}
        </div>
        <DialogPanel icon={<Info />}>
          Billing stops today. Your data, agents and settings are kept. While paused, your workspace is read-only: you can view data, but AI calling and automations are off. Your plan resumes automatically on <strong className="text-fg-soft-alt">{fmt(resumeAt)}</strong> and billing restarts then.
        </DialogPanel>
        {errorBox}
      </>
    );
    footer = (
      <>
        <button type="button" className={`${B.base} ${B.secondary}`} onClick={() => setStep("choose")}>Back</button>
        <button type="button" className={`${B.base} ${B.primary}`} disabled={busy} onClick={() => run(() => pauseWorkspacePlan(workspaceId, months), "done-pause")}>
          Confirm pause
        </button>
      </>
    );
  } else if (step === "cancel") {
    size = "lg";
    title = isTrial ? "Cancel your trial" : "Cancel your plan";
    subtitle = "We're sorry to see you go. Tell us why, if you like.";
    body = (
      <>
        <div className="flex flex-col gap-3">
          <label htmlFor="cancel-reason" className="text-sm font-semibold text-fg-soft-alt">Reason for leaving (optional)</label>
          <select id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full h-11 px-3.5 border border-line rounded-[10px] text-sm bg-surface text-fg-soft-alt focus-visible:outline-2 focus-visible:outline-brand">
            <option value="">Select a reason</option>
            {REASONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          {reason === "Other" && (
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={300} placeholder="Tell us more (optional)" className="w-full px-3.5 py-3 border border-line rounded-[10px] text-sm focus-visible:outline-2 focus-visible:outline-brand" />
          )}
        </div>
        <DialogPanel icon={<Info />}>
          Your plan stays active until <strong className="text-fg-soft-alt">{fmt(periodEnd)}</strong>. You won&apos;t be charged again. After that, your account moves to the Free plan limits. You can reactivate before {fmt(periodEnd)}.
        </DialogPanel>
        <label className="flex items-start gap-3 text-sm leading-[22px] text-fg-tertiary-alt2 cursor-pointer">
          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-[3px] w-4 h-4 shrink-0" />
          <span>I understand my access ends on {fmt(periodEnd)}</span>
        </label>
        {errorBox}
      </>
    );
    footer = (
      <>
        <button type="button" className={`${B.base} ${B.secondary}`} onClick={() => setStep("choose")}>Back</button>
        <button
          type="button"
          disabled={!ack || busy}
          onClick={() => run(() => cancelWorkspacePlanAtPeriodEnd(workspaceId, reason || undefined, reason === "Other" ? note || undefined : undefined), "done-cancel")}
          className={`${B.base} ${B.dangerSolid}`}
        >
          Confirm cancellation
        </button>
      </>
    );
  } else if (step === "done-pause") {
    title = "Plan paused";
    body = <p className="m-0">Your plan is paused until {fmt(resumeAt)}. We&apos;ll email you 3 days before it resumes.</p>;
    footer = <button type="button" className={`${B.base} ${B.primary}`} onClick={onClose}>Done</button>;
  } else {
    title = "Plan cancelled";
    body = <p className="m-0">Your plan is cancelled. You&apos;ll keep full access until {fmt(periodEnd)}. You can reactivate before then.</p>;
    footer = <button type="button" className={`${B.base} ${B.primary}`} onClick={onClose}>Done</button>;
  }

  return (
    <PremiumDialog open onClose={onClose} title={title} subtitle={subtitle} size={size} minHeight={MIN_HEIGHT} footer={footer}>
      {body}
    </PremiumDialog>
  );
}
