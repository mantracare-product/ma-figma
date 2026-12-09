/** Pure pause / cancel lifecycle transitions for a workspace plan (idempotent, no storage). */

export interface PlanPauseState {
  pausedAt: string;
  resumeAt: string;
  pauseMonths: 1 | 2 | 3;
}

export interface PlanCancelState {
  cancelRequestedAt: string;
  cancelReason?: string;
  cancelNote?: string;
  endsAt: string;
}

export interface PlanLifecycle {
  pause?: PlanPauseState;
  cancel?: PlanCancelState;
  /** Set when a scheduled transition ran; guards against double processing / double charging. */
  processed?: { kind: "resumed" | "ended"; at: string };
}

export type PlanLifecycleStatus = "active" | "paused" | "cancel_at_period_end" | "trialing";

const DAY = 86400000;

export function addMonths(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) d.setDate(0); // clamp (e.g. Jan 31 + 1 month)
  return d;
}

export function getLifecycleStatus(sub: {
  status?: string;
  lifecycle?: PlanLifecycle;
  trialState?: { processedAt?: string };
}): PlanLifecycleStatus {
  if (sub.lifecycle?.pause && !sub.lifecycle.processed) return "paused";
  if (sub.lifecycle?.cancel && !sub.lifecycle.processed) return "cancel_at_period_end";
  if (sub.status === "Trial" && sub.trialState && !sub.trialState.processedAt) return "trialing";
  return "active";
}

export function canPause(sub: Parameters<typeof getLifecycleStatus>[0]): boolean {
  return getLifecycleStatus(sub) === "active";
}
export function canCancel(sub: Parameters<typeof getLifecycleStatus>[0]): boolean {
  const s = getLifecycleStatus(sub);
  return s === "active" || s === "trialing";
}

export function pauseLifecycle(current: PlanLifecycle | undefined, months: 1 | 2 | 3, now = Date.now()): PlanLifecycle {
  if (current?.pause && !current.processed) throw new Error("Plan is already paused.");
  if (current?.cancel && !current.processed) throw new Error("Resume or reactivate the plan before pausing it.");
  const pausedAt = new Date(now);
  return {
    pause: { pausedAt: pausedAt.toISOString(), resumeAt: addMonths(pausedAt, months).toISOString(), pauseMonths: months },
  };
}

export function resumeLifecycle(current: PlanLifecycle | undefined): PlanLifecycle {
  if (!current?.pause || current.processed) throw new Error("Plan is not paused.");
  return {};
}

export function cancelLifecycle(
  current: PlanLifecycle | undefined,
  currentPeriodEnd: string,
  reason?: string,
  note?: string,
  now = Date.now()
): PlanLifecycle {
  if (current?.pause && !current.processed) throw new Error("Resume the plan before cancelling it.");
  if (current?.cancel && !current.processed) throw new Error("Cancellation is already scheduled.");
  return {
    cancel: {
      cancelRequestedAt: new Date(now).toISOString(),
      cancelReason: reason || undefined,
      cancelNote: note || undefined,
      endsAt: currentPeriodEnd,
    },
  };
}

export function reactivateLifecycle(current: PlanLifecycle | undefined, now = Date.now()): PlanLifecycle {
  if (!current?.cancel || current.processed) throw new Error("No scheduled cancellation to reactivate.");
  if (new Date(current.cancel.endsAt).getTime() <= now) throw new Error("The plan has already ended.");
  return {};
}

export type LifecycleDue = "none" | "auto_resume" | "end_plan";

/** What (if anything) should the scheduler do at `now`? Returns "none" once already processed. */
export function decideLifecycleDue(current: PlanLifecycle | undefined, now = Date.now()): LifecycleDue {
  if (!current || current.processed) return "none";
  if (current.pause && now >= new Date(current.pause.resumeAt).getTime()) return "auto_resume";
  if (current.cancel && now >= new Date(current.cancel.endsAt).getTime()) return "end_plan";
  return "none";
}

export function markProcessed(current: PlanLifecycle | undefined, kind: "resumed" | "ended", now = Date.now()): PlanLifecycle {
  if (current?.processed) return current;
  return { ...(current || {}), processed: { kind, at: new Date(now).toISOString() } };
}

/** True when the 3-day "your plan resumes soon" email should be sent. */
export function shouldSendResumeReminder(current: (PlanLifecycle & { resumeReminderSentAt?: string }) | undefined, now = Date.now()): boolean {
  if (!current?.pause || current.processed || current.resumeReminderSentAt) return false;
  const left = new Date(current.pause.resumeAt).getTime() - now;
  return left > 0 && left <= 3 * DAY;
}

/** Pause = read-only: viewing allowed, AI calling & automations off. */
export function isWorkspaceReadOnly(sub: { lifecycle?: PlanLifecycle } | null | undefined): boolean {
  return Boolean(sub?.lifecycle?.pause && !sub.lifecycle.processed);
}
