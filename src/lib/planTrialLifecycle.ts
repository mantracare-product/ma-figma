/** Pure trial lifecycle logic (idempotent, no storage). */
import type { PlanTrial } from "./planRules";

export interface TrialState {
  planId: string;
  startedAt: string;
  endsAt: string;
  requirePaymentMethod: boolean;
  autoChargeOnEnd: boolean;
  paymentMethodOnFile: boolean;
  cancelAtTrialEnd: boolean;
  /** Set once the end-of-trial transition ran; guarantees idempotency (never double-charge). */
  processedAt?: string;
  outcome?: "converted" | "past_due" | "lapsed";
  reminderSentAt?: string;
}

export const TRIAL_REMINDER_DAYS = 3;
const DAY = 86400000;

export function buildTrialState(planId: string, trial: PlanTrial, paymentMethodOnFile: boolean, now = Date.now()): TrialState {
  return {
    planId,
    startedAt: new Date(now).toISOString(),
    endsAt: new Date(now + trial.durationDays * DAY).toISOString(),
    requirePaymentMethod: trial.requirePaymentMethod,
    autoChargeOnEnd: trial.requirePaymentMethod && trial.autoChargeOnEnd,
    paymentMethodOnFile,
    cancelAtTrialEnd: false,
  };
}

export function trialDaysLeft(state: Pick<TrialState, "endsAt">, now = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(state.endsAt).getTime() - now) / DAY));
}

/** One trial per organization per plan. */
export function canStartTrial(trialsUsed: string[] | undefined, planId: string): boolean {
  return !(trialsUsed || []).includes(planId);
}

export type TrialEndAction = "none" | "charge" | "lapse";

/** What should happen at `now`? "none" before the end or once already processed. */
export function decideTrialEnd(state: TrialState, now = Date.now()): TrialEndAction {
  if (state.processedAt) return "none";
  if (now < new Date(state.endsAt).getTime()) return "none";
  const willCharge = state.autoChargeOnEnd && state.paymentMethodOnFile && !state.cancelAtTrialEnd;
  return willCharge ? "charge" : "lapse";
}

export function shouldSendReminder(state: TrialState, now = Date.now()): boolean {
  if (state.processedAt || state.reminderSentAt || state.cancelAtTrialEnd) return false;
  const left = new Date(state.endsAt).getTime() - now;
  return left > 0 && left <= TRIAL_REMINDER_DAYS * DAY;
}

/** Apply the end-of-trial transition. `chargeSucceeded` is only read when action is "charge". */
export function applyTrialEnd(state: TrialState, action: TrialEndAction, chargeSucceeded: boolean, now = Date.now()): TrialState {
  if (state.processedAt || action === "none") return state;
  const processedAt = new Date(now).toISOString();
  if (action === "lapse") return { ...state, processedAt, outcome: "lapsed" };
  return { ...state, processedAt, outcome: chargeSucceeded ? "converted" : "past_due" };
}
