/**
 * appointmentService.ts
 * Path: src/lib/appointmentService.ts
 *
 * Single "one-door" service for appointment lifecycle management:
 * - createAppointment
 * - rescheduleAppointment
 * - cancelAppointment
 * - completeAppointment
 * - checkInAppointment
 *
 * Emits appointment.* events via eventBus and synchronizes currentStageId
 * with the canonical appointment process stages.
 */

import { eventBus } from "./eventBus";
import { logStageMove, getStoredRules } from "./useAutomationStore";
import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses, Process, Stage, getActiveOrganizationSync, isProcessMatchingOrg } from "./useProcessStore";
import { invoiceService, hasInvoiceAutomation, hasAppointmentInvoiceAutomation, SAMPLE_CLIENT_NAMES } from "./invoiceService";
import { appendActivity } from "./activityEngine";
import { flattenRuleSteps } from "./automationTree";
import { getClientList } from "./getClientList";
import { findRoomForAppointment } from "./roomsStore";
import { getStoredServices } from "./servicesStore";
import { isDemoMantraActive, isFreshWorkspace } from "./onboardingWorkspace";
import { handleAppointmentCancelledForClaims } from "./claimLifecycle";
import {
  checkPaymentStageGate,
  capturePaymentStageSnapshot,
  createAppointmentHold,
  hasActiveAppointmentHoldConflict,
  releaseExpiredAppointmentHolds,
} from "./paymentGate";

export function hasAppointmentAutomation(processId?: string): boolean {
  try {
    // Appointment workflows now include predefined stages with fixed actions (Booked, Completed, Reschedule, No-show),
    // so appointment booking is enabled by default without requiring manual global automation configuration.
    const processes = getStoredProcesses();
    const apptProcs = processes.filter((p) => p.entityType === "appointment");
    if (apptProcs.length > 0) return true;
    if (DEFAULT_ENTITY_PROCESSES.appointment) return true;

    const rules = getStoredRules();
    const hasGlobalRule = rules.some((r) => {
      if (!r.enabled) return false;
      if (r.entityType === "appointment") return true;
      if (r.trigger?.event && (r.trigger.event.startsWith("appointment.") || r.trigger.event.includes("appointment") || r.trigger.event.includes("booking"))) return true;
      const allActions = flattenRuleSteps(r.actions || []);
      if (
        allActions.some((a) => {
          const key = (a.stepKey || (a as any).type || (a as any).name || "").toLowerCase();
          if (
            [
              "book_appointment",
              "schedule_appointment",
              "book-appointment",
              "scheduleappointment",
              "reschedule-appointment",
              "generate_invoice",
              "generate-invoice",
            ].includes(key) ||
            key.includes("appointment") ||
            key.includes("booking")
          ) {
            return true;
          }
          if (a.params?.stageEntity === "appointment") return true;
          return false;
        })
      ) {
        return true;
      }
      if (
        r.action?.processId &&
        (r.action.processId.includes("appointment") || r.action.processName?.toLowerCase().includes("appointment"))
      ) {
        return true;
      }
      if (r.name && (r.name.toLowerCase().includes("appointment") || r.name.toLowerCase().includes("booking"))) {
        return true;
      }
      return false;
    });

    if (hasGlobalRule) return true;

    // Check process stages workflowSteps & automations
    const targetProcesses = processId
      ? processes.filter((p) => p.id === processId || p.name === processId)
      : processes.filter((p) => p.entityType === "appointment");

    for (const proc of targetProcesses) {
      const hasStageAutomations = proc.stages?.some((s) => {
        const steps = (s as any).workflowSteps || (s as any).automations || [];
        return steps.length > 0;
      });
      if (hasStageAutomations) return true;

      const hasRuleForProc = rules.some(
        (r) =>
          r.enabled &&
          (r.action?.processId === proc.id ||
            r.action?.processName === proc.name ||
            flattenRuleSteps(r.actions || []).some(
              (a) =>
                a.params?.processId === proc.id ||
                a.params?.processName === proc.name ||
                a.params?.stepDetailProcess === proc.id ||
                a.params?.targetProcessId === proc.id
            ))
      );
      if (hasRuleForProc) return true;
    }

    if (!processId) {
      const anyApptProcHasAuto = processes
        .filter((p) => p.entityType === "appointment")
        .some((p) =>
          p.stages?.some((s) => ((s as any).workflowSteps || (s as any).automations || []).length > 0)
        );
      if (anyApptProcHasAuto) return true;
    }

    return false;
  } catch {
    return false;
  }
}

export type MeetingProvider = "google_meet" | "zoom" | "custom";
export type PaymentRequirementMode = "paid" | "require_before_join" | "bill_after_visit" | "waived";

export interface Appointment {
  id: number | string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  employeeId: number | string;
  serviceId: number | string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  duration: number; // in minutes
  status: "scheduled" | "completed" | "cancelled" | "no-show" | "pending-accept" | "rescheduled" | "checked-in";
  notes?: string;
  rating?: number;
  title?: string;
  serviceName?: string;
  employeeName?: string;
  description?: string;
  tags?: string[];
  processId?: string;
  stageId?: string;
  currentStageId?: string;
  statusLabel?: string;
  createdAt?: string;
  updatedAt?: string;
  clientId?: string;
  invoiceId?: string;
  location?: string;
  sessionType?: "video" | "inPerson";
  meetingProvider?: MeetingProvider;
  meetingUrl?: string;
  meetingId?: string;
  meetingPasscode?: string;
  paymentRequirement?: PaymentRequirementMode;
  roomName?: string;
  roomNumber?: string;
  roomStationId?: string;
  tokenNumber?: string;
  checkedInAt?: string;
  source?: string;
  bookingType?: "service" | "specialist";
  /** Video Meetings integration: which channel + connected account produced `meetingUrl`. */
  channelProviderId?: string;
  channelAccountId?: string;
  /** Saved location id for in-person appointments. */
  locationId?: string;
  /** IANA time zone the slot was booked in. */
  timezone?: string;
  /** Advance payment record. Single source of truth for admin drawer and client portal. */
  payment?: AppointmentPayment;
  /** Payer chosen for each coverage (clientInsuranceStore ids). Insurance never blocks booking. */
  medicalInsuranceId?: string;
  visionInsuranceId?: string;
  dentalInsuranceId?: string;
  priorAuthRequired?: boolean;
  priorAuthNumber?: string;
  priorAuthDate?: string;
}

export type AppointmentPaymentStatus = "none" | "advance_due" | "advance_paid" | "balance_due" | "paid";

export interface AppointmentPayment {
  advanceEnabled: boolean;
  /** 1-100 */
  percent: number;
  total: number;
  advanceAmount: number;
  balanceDue: number;
  currency: string;
  status: AppointmentPaymentStatus;
  /** When true the join link stays locked until the advance is paid (only meaningful if advanceEnabled). */
  gateJoinLink: boolean;
  advancePaidAt?: string;
  advanceMethod?: string;
  paidAt?: string;
  receiptId?: string;
}

export interface CreateAppointmentPayload {
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  employeeId: number | string;
  serviceId?: number | string;
  date: string;
  time: string;
  duration?: number;
  notes?: string;
  title?: string;
  description?: string;
  tags?: string[];
  roomNumber?: string;
  roomStationId?: string;
  roomName?: string;
  clientId?: string;
  location?: string;
  sessionType?: "video" | "inPerson";
  meetingProvider?: MeetingProvider;
  meetingUrl?: string;
  meetingId?: string;
  meetingPasscode?: string;
  paymentRequirement?: PaymentRequirementMode;
  markPaidNow?: boolean;
  processId?: string;
  stageId?: string;
  generateInvoice?: boolean;
  lineItems?: any[];
  discountAmount?: number;
  source?: "MA-Client" | "Inbound Call" | "Walked In" | "screen" | "call" | "webhook" | "import" | "ai" | string;
  bookingType?: "service" | "specialist";
  /** When true, `processId` is the user's explicit workflow choice and service-based routing must not override it. */
  lockProcess?: boolean;
  channelProviderId?: string;
  channelAccountId?: string;
  locationId?: string;
  timezone?: string;
  payment?: AppointmentPayment;
}

/**
 * Generates deterministic-looking prototype Google Meet metadata.
 * Backend teams can replace this single hook with live Google Calendar / Meet provisioning.
 */
export function generateTeleconsultMeeting(
  _provider: MeetingProvider = "google_meet",
  _seed?: string | number
): {
  meetingProvider: MeetingProvider;
  meetingUrl: string;
  meetingId: string;
  meetingPasscode?: string;
} {
  const randAlpha = (len: number) => {
    const chars = "abcdefghijkmnpqrstuvwxyz";
    let out = "";
    for (let i = 0; i < len; i += 1) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  };

  const code = `${randAlpha(3)}-${randAlpha(4)}-${randAlpha(3)}`;
  return {
    meetingProvider: "google_meet",
    meetingUrl: `https://meet.google.com/${code}`,
    meetingId: code,
  };
}

export function isOnlineAppointment(apt?: Partial<Appointment> | null): boolean {
  if (!apt) return false;
  if (apt.sessionType === "video") return true;
  if (apt.sessionType === "inPerson") return false;
  const loc = (apt.location || "").toLowerCase();
  return loc === "online" || loc.includes("virtual") || loc.includes("video") || loc.includes("tele");
}

export function getMeetingProviderLabel(_provider?: MeetingProvider, channelProviderId?: string): string {
  if (channelProviderId) {
    const label = CHANNEL_LABELS[channelProviderId];
    if (label) return label;
  }
  if (_provider === "zoom") return "Zoom";
  if (_provider === "custom") return "Meeting link";
  return "Google Meet";
}

const CHANNEL_LABELS: Record<string, string> = {
  zoom: "Zoom",
  "google-meet": "Google Meet",
  "microsoft-teams": "Microsoft Teams",
  webex: "Webex",
  "custom-link": "Meeting link",
};

/** Label for the video channel of an appointment (Zoom, Google Meet, ...). */
export function getAppointmentChannelLabel(apt?: Partial<Appointment> | null): string {
  return getMeetingProviderLabel(apt?.meetingProvider, apt?.channelProviderId);
}

export function getAppointmentPaymentLockState(
  apt?: Partial<Appointment> | null,
  invoicesInput?: any[]
): {
  isLocked: boolean;
  isPaid: boolean;
  hasUnpaidInvoice: boolean;
  amountDue: number;
  currency: string;
  invoice?: any;
} {
  const allInvoices = invoicesInput || invoiceService.getInvoices();
  const linkedInvoice = apt
    ? allInvoices.find(
        (inv) =>
          inv.status !== "void" &&
          inv.currentStageId !== "inv-7" &&
          ((apt.invoiceId && inv.id === apt.invoiceId) ||
            (apt.id !== undefined && inv.appointmentId && String(inv.appointmentId) === String(apt.id)))
      )
    : undefined;

  const currency = linkedInvoice?.currency || "$";
  const balanceRemaining = linkedInvoice
    ? Math.max(0, Number((linkedInvoice.total - (linkedInvoice.amountPaid || 0)).toFixed(2)))
    : 0;
  const isInvoiceSettled = Boolean(
    linkedInvoice &&
      (linkedInvoice.status === "paid" ||
        linkedInvoice.currentStageId === "inv-paid" ||
        linkedInvoice.currentStageId === "paid" ||
        balanceRemaining <= 0.01)
  );
  const hasUnpaidInvoice = Boolean(linkedInvoice && !isInvoiceSettled && balanceRemaining > 0.01);

  if (!apt) {
    return { isLocked: false, isPaid: false, hasUnpaidInvoice: false, amountDue: 0, currency };
  }

  // Single source of truth: derive payment lock & advance status from linkedInvoice whenever present.
  if (linkedInvoice) {
    const pay = apt.payment;
    const isWaivedOrLater = apt.paymentRequirement === "waived" || apt.paymentRequirement === "bill_after_visit";
    if (isWaivedOrLater) {
      return { isLocked: false, isPaid: isInvoiceSettled, hasUnpaidInvoice: false, amountDue: 0, currency, invoice: linkedInvoice };
    }
    const advanceTarget = pay?.advanceEnabled ? Math.min(linkedInvoice.total, pay.advanceAmount || linkedInvoice.total) : linkedInvoice.total;
    const paidOnInvoice = Number(linkedInvoice.amountPaid || 0);
    const advanceOutstanding = !isInvoiceSettled && paidOnInvoice + 0.01 < advanceTarget;
    const isOnlineApt = apt.type === "Video" || apt.type === "Online" || Boolean(apt.meetingLink);
    const shouldLock = Boolean(
      !isInvoiceSettled &&
        (pay?.gateJoinLink ||
          apt.paymentRequirement === "require_before_join" ||
          (isOnlineApt && balanceRemaining > 0.01))
    );
    return {
      isLocked: shouldLock && advanceOutstanding,
      isPaid: isInvoiceSettled,
      hasUnpaidInvoice,
      amountDue: pay?.advanceEnabled && advanceOutstanding ? Math.max(0, Number((advanceTarget - paidOnInvoice).toFixed(2))) : balanceRemaining,
      currency: linkedInvoice.currency || currency,
      invoice: linkedInvoice,
    };
  }

  if (apt.payment) {
    const pay = apt.payment;
    const advanceOutstanding = pay.advanceEnabled && !pay.advancePaidAt && pay.status !== "paid";
    return {
      isLocked: Boolean(advanceOutstanding && pay.gateJoinLink),
      isPaid: pay.status === "paid" || (pay.advanceEnabled && Boolean(pay.advancePaidAt) && pay.balanceDue <= 0),
      hasUnpaidInvoice: advanceOutstanding,
      amountDue: advanceOutstanding ? pay.advanceAmount : pay.status === "paid" ? 0 : pay.balanceDue,
      currency: pay.currency || currency,
      invoice: linkedInvoice,
    };
  }

  if (apt.paymentRequirement === "waived" || apt.paymentRequirement === "bill_after_visit") {
    return {
      isLocked: false,
      isPaid: isInvoiceSettled,
      hasUnpaidInvoice,
      amountDue: balanceRemaining,
      currency,
      invoice: linkedInvoice,
    };
  }

  if (apt.paymentRequirement === "paid" || isInvoiceSettled) {
    return {
      isLocked: false,
      isPaid: true,
      hasUnpaidInvoice: false,
      amountDue: 0,
      currency,
      invoice: linkedInvoice,
    };
  }

  const online = isOnlineAppointment(apt);
  const explicitlyGated = apt.paymentRequirement === "require_before_join";
  const implicitlyGated = online && hasUnpaidInvoice;
  const isLocked = Boolean(explicitlyGated || implicitlyGated);

  return {
    isLocked,
    isPaid: isInvoiceSettled,
    hasUnpaidInvoice,
    amountDue: balanceRemaining,
    currency,
    invoice: linkedInvoice,
  };
}

export interface CreateAppointmentOptions {
  createdBy?: "rule" | "user" | "test";
  force?: boolean;
}

const APPOINTMENTS_STORAGE_KEY = "appointments_v1";
const APPOINTMENTS_CHANGE_EVENT = "mantra_appointments_changed";

export function isSampleAppointment(a: Appointment): boolean {
  if (!a) return false;
  if ((a as any).isSample === true || (a as any).source === "sample_seed") return true;
  return false;
}

const INITIAL_APPOINTMENTS: Appointment[] = [];

if (typeof window !== "undefined") {
  try {
    const cleanStorage = (storage: Storage) => {
      const raw = storage.getItem(APPOINTMENTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((a) => !isSampleAppointment(a));
          if (cleaned.length !== parsed.length) {
            storage.setItem(APPOINTMENTS_STORAGE_KEY, JSON.stringify(cleaned));
          }
        }
      }
    };
    cleanStorage(sessionStorage);
    cleanStorage(localStorage);
  } catch {}
}

function evaluateAppointmentCondition(condition: any, data: Record<string, any> = {}): boolean {
  if (!condition) return true;
  const fieldKey = condition.field || condition.fieldToFilter || condition.fieldKey || "";
  if (!fieldKey) return true;

  let actualValue = data[fieldKey];
  if (actualValue === undefined && fieldKey.includes(".")) {
    const parts = fieldKey.split(".");
    actualValue = data[parts[parts.length - 1]];
  }
  if (actualValue === undefined) {
    const lowerKey = fieldKey.toLowerCase();
    const shortKey = fieldKey.includes(".") ? fieldKey.split(".").pop()?.toLowerCase() : lowerKey;
    const foundKey = Object.keys(data).find(
      (k) => k.toLowerCase() === lowerKey || (shortKey && k.toLowerCase() === shortKey)
    );
    if (foundKey) actualValue = data[foundKey];
  }

  const op = (condition.op || condition.operator || "equals").toLowerCase();
  const targetValue = condition.value ?? condition.filterValue ?? condition.targetValue ?? "";

  const normSource = (v: any) => {
    const s = String(v ?? "").trim().toLowerCase().replace(/[_\s-]+/g, " ");
    if (s.includes("walk") || s.includes("reception")) return "walked in";
    if (s.includes("ma client") || s.includes("patient portal") || s.includes("client portal")) return "ma-client";
    if (s.includes("inbound") || s.includes("call")) return "inbound call";
    return s;
  };

  const isSourceField = fieldKey.toLowerCase().includes("source");
  if (isSourceField) {
    const nsActual = normSource(actualValue);
    const nsTarget = normSource(targetValue);
    if (op === "equals" || op === "equal_to" || op === "is") {
      return nsActual === nsTarget || String(actualValue ?? "").trim().toLowerCase() === String(targetValue ?? "").trim().toLowerCase();
    }
    if (op === "not_equals" || op === "not_equal_to" || op === "is_not") {
      return nsActual !== nsTarget && String(actualValue ?? "").trim().toLowerCase() !== String(targetValue ?? "").trim().toLowerCase();
    }
  }

  switch (op) {
    case "equals":
    case "equal_to":
    case "is":
      return String(actualValue ?? "").trim().toLowerCase() === String(targetValue ?? "").trim().toLowerCase();
    case "not_equals":
    case "not_equal_to":
    case "is_not":
      return String(actualValue ?? "").trim().toLowerCase() !== String(targetValue ?? "").trim().toLowerCase();
    case "contains":
    case "includes":
      return String(actualValue ?? "").toLowerCase().includes(String(targetValue ?? "").toLowerCase());
    case "not_contains":
      return !String(actualValue ?? "").toLowerCase().includes(String(targetValue ?? "").toLowerCase());
    case "starts_with":
      return String(actualValue ?? "").toLowerCase().startsWith(String(targetValue ?? "").toLowerCase());
    case "ends_with":
      return String(actualValue ?? "").toLowerCase().endsWith(String(targetValue ?? "").toLowerCase());
    case "greater_than":
    case "gt":
      return Number(actualValue) > Number(targetValue);
    case "less_than":
    case "lt":
      return Number(actualValue) < Number(targetValue);
    default:
      return String(actualValue ?? "").trim().toLowerCase() === String(targetValue ?? "").trim().toLowerCase();
  }
}

export function findMatchingAppointmentBookingRule(appointmentData: Record<string, any>): {
  rule: any;
  targetProcessId?: string;
  targetStageId?: string;
} | null {
  try {
    const rules = getStoredRules();
    const appointmentProcesses = getStoredProcesses().filter((p) => p.entityType === "appointment");

    for (const rule of rules) {
      if (!rule.enabled) continue;

      const trigEvt = (rule.trigger?.event || "").toLowerCase();
      const trigLabel = (rule.trigger?.label || "").toLowerCase();

      // Explicitly reject non-booking triggers (such as appointment.completed, cancelled, etc.)
      if (
        trigEvt.includes("completed") ||
        trigEvt.includes("cancelled") ||
        trigEvt.includes("rescheduled") ||
        trigEvt.includes("checked_in") ||
        trigEvt.includes("checked.in") ||
        trigLabel.includes("completed") ||
        trigLabel.includes("cancelled") ||
        trigLabel.includes("rescheduled") ||
        trigLabel.includes("checked in")
      ) {
        continue;
      }

      const isBookingTrigger =
        trigEvt === "appointment.booked" ||
        trigEvt === "appointment_booked" ||
        trigEvt === "appointment.created" ||
        trigEvt === "appointment_created" ||
        trigLabel.includes("appointment booked") ||
        (rule.entityType === "appointment" && (!rule.trigger?.event || trigEvt === "appointment.booked" || trigEvt === "appointment_booked"));
      if (!isBookingTrigger) continue;

      let conditionsPass = true;
      if (rule.conditions && rule.conditions.length > 0) {
        for (const cond of rule.conditions) {
          if (!evaluateAppointmentCondition(cond, appointmentData)) {
            conditionsPass = false;
            break;
          }
        }
      }
      const triggerConditions = rule.trigger?.params?.triggerConditions || [];
      if (conditionsPass && Array.isArray(triggerConditions) && triggerConditions.length > 0) {
        for (const cond of triggerConditions) {
          if (!evaluateAppointmentCondition(cond, appointmentData)) {
            conditionsPass = false;
            break;
          }
        }
      }
      if (!conditionsPass) continue;

      // Extract target process and stage
      let targetProcessId = rule.action?.processId;
      let targetStageId = rule.action?.stageId;

      if (!targetProcessId || !targetStageId) {
        const allActions = flattenRuleSteps(rule.actions || []);
        for (const act of allActions) {
          const stepKey = (act.stepKey || (act as any).type || "").toLowerCase();
          if (
            [
              "update_to_stage",
              "update-stage",
              "movetostage",
              "move_to_stage",
              "move-stage",
              "stage_movement",
              "stagemovement",
              "processmovement",
            ].includes(stepKey)
          ) {
            targetProcessId = act.params?.processId || act.params?.stepDetailProcess || targetProcessId;
            targetStageId = act.params?.stageId || act.params?.stepDetailStage || targetStageId;
            break;
          }
        }
      }

      // If targetStageId is present without targetProcessId, find process from stage
      if (!targetProcessId && targetStageId) {
        const foundProc = appointmentProcesses.find((p) =>
          p.stages?.some((s) => s.id === targetStageId || s.name.toLowerCase() === targetStageId?.toLowerCase())
        );
        if (foundProc) targetProcessId = foundProc.id;
      }

      if (targetProcessId || targetStageId) {
        return { rule, targetProcessId, targetStageId };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function findMatchingAppointmentCompletionRule(appointmentData: Record<string, any>): {
  rule: any;
  targetProcessId?: string;
  targetStageId?: string;
} | null {
  try {
    const rules = getStoredRules();
    const appointmentProcesses = getStoredProcesses().filter((p) => p.entityType === "appointment");

    for (const rule of rules) {
      if (!rule.enabled) continue;

      const trigEvt = (rule.trigger?.event || "").toLowerCase();
      const trigLabel = (rule.trigger?.label || "").toLowerCase();

      const isCompletionTrigger =
        trigEvt === "appointment.completed" ||
        trigEvt === "appointment_completed" ||
        trigLabel.includes("appointment completed") ||
        trigLabel.includes("appointment complete") ||
        (rule.entityType === "appointment" && (trigEvt === "appointment.completed" || trigEvt === "appointment_completed"));

      if (!isCompletionTrigger) continue;

      let conditionsPass = true;
      if (rule.conditions && rule.conditions.length > 0) {
        for (const cond of rule.conditions) {
          if (!evaluateAppointmentCondition(cond, appointmentData)) {
            conditionsPass = false;
            break;
          }
        }
      }
      const triggerConditions = rule.trigger?.params?.triggerConditions || [];
      if (conditionsPass && Array.isArray(triggerConditions) && triggerConditions.length > 0) {
        for (const cond of triggerConditions) {
          if (!evaluateAppointmentCondition(cond, appointmentData)) {
            conditionsPass = false;
            break;
          }
        }
      }
      if (!conditionsPass) continue;

      // Extract target process and stage
      let targetProcessId = rule.action?.processId;
      let targetStageId = rule.action?.stageId;

      if (!targetProcessId || !targetStageId) {
        const allActions = flattenRuleSteps(rule.actions || []);
        for (const act of allActions) {
          const stepKey = (act.stepKey || (act as any).type || "").toLowerCase();
          if (
            [
              "update_to_stage",
              "update-stage",
              "movetostage",
              "move_to_stage",
              "move-stage",
              "stage_movement",
              "stagemovement",
              "processmovement",
            ].includes(stepKey)
          ) {
            targetProcessId = act.params?.processId || act.params?.stepDetailProcess || targetProcessId;
            targetStageId = act.params?.stageId || act.params?.stepDetailStage || act.params?.stageName || act.params?.stepDetailStageName || targetStageId;
            break;
          }
        }
      }

      // If targetStageId is present without targetProcessId, find process from stage
      if (!targetProcessId && targetStageId) {
        const foundProc = appointmentProcesses.find((p) =>
          p.stages?.some((s) => s.id === targetStageId || s.name.toLowerCase() === targetStageId?.toLowerCase())
        );
        if (foundProc) targetProcessId = foundProc.id;
      }

      if (targetProcessId || targetStageId) {
        return { rule, targetProcessId, targetStageId };
      }
    }
    return null;
  } catch {
    return null;
  }
}

class AppointmentService {
  private getAppointmentProcess(): Process {
    const processes = getStoredProcesses();
    const activeOrg = getActiveOrganizationSync();
    if (activeOrg) {
      const match = processes.find(
        (p) => p.entityType === "appointment" && isProcessMatchingOrg(p, activeOrg)
      );
      if (match) return match;
    }
    const apptProc = processes.find((p) => p.entityType === "appointment");
    return apptProc || DEFAULT_ENTITY_PROCESSES.appointment;
  }

  private findStageByCategory(category: string): Stage | undefined {
    const proc = this.getAppointmentProcess();
    return proc.stages.find((s) => s.systemCategory === category) || proc.stages[0];
  }

  public findStageById(stageId: string, processId?: string): Stage | undefined {
    const query = String(stageId).trim().toLowerCase();
    const processes = getStoredProcesses();

    const getCandidateStages = (): Stage[] => {
      if (processId) {
        const proc = processes.find((p) => p.id === processId || p.name === processId);
        if (proc?.stages) return proc.stages;
      }
      const apptProcs = processes.filter((p) => p.entityType === "appointment");
      const apptStages = apptProcs.flatMap((p) => p.stages || []);
      if (apptStages.length > 0) return apptStages;
      return this.getAppointmentProcess().stages;
    };

    const candidates = getCandidateStages();

    // 1. Exact match by ID, Name, or systemCategory
    const exact = candidates.find(
      (s) =>
        s.id.toLowerCase() === query ||
        s.name.toLowerCase() === query ||
        (s.systemCategory && s.systemCategory.toLowerCase() === query)
    );
    if (exact) return exact;

    // 2. Exact word match
    const wordMatch = candidates.find((s) => {
      const words = s.name.toLowerCase().split(/\s+/);
      const catWords = (s.systemCategory || "").toLowerCase().split(/[_-\s]+/);
      return words.includes(query) || catWords.includes(query);
    });
    if (wordMatch) return wordMatch;

    // 3. Fallback contains match
    return candidates.find((s) => {
      const sName = s.name.toLowerCase();
      const sCat = (s.systemCategory || "").toLowerCase();
      return query.includes(sName) || sName.includes(query) || (sCat && query.includes(sCat));
    });
  }

  public getAppointments(): Appointment[] {
    if (typeof window === "undefined") return INITIAL_APPOINTMENTS;
    try {
      if (isFreshWorkspace()) {
        const signupOrgId = localStorage.getItem("signup_org_id") || "signup";
        const raw = sessionStorage.getItem(`appointments_${signupOrgId}`) || localStorage.getItem(`appointments_${signupOrgId}`);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }

      const raw = sessionStorage.getItem(APPOINTMENTS_STORAGE_KEY) || localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        let dirty = false;
        const allProcs = getStoredProcesses().filter((p) => p.entityType === "appointment");
        // Filter out legacy hardcoded sample appointments and reconcile processId if currentStageId belongs to another process
        const cleaned = parsed
          .filter((a) => !isSampleAppointment(a))
          .map((a) => {
            if (a.currentStageId) {
              const sid = String(a.currentStageId).trim().toLowerCase();
              const owningProc = allProcs.find((p) => p.stages?.some((s) => s.id.toLowerCase() === sid));
              if (owningProc && a.processId !== owningProc.id) {
                dirty = true;
                return { ...a, processId: owningProc.id };
              }
            }
            return a;
          });
        if (dirty || cleaned.length !== parsed.length) {
          this.saveAppointments(cleaned);
        }
        return cleaned;
      }
      return [];
    } catch {
      return [];
    }
  }

  public getAppointmentById(id: number | string): Appointment | undefined {
    const all = this.getAppointments();
    return all.find((a) => String(a.id) === String(id));
  }

  public saveAppointments(appointments: Appointment[]): void {
    if (typeof window === "undefined") return;
    try {
      const serialized = JSON.stringify(appointments);
      if (isFreshWorkspace()) {
        const signupOrgId = localStorage.getItem("signup_org_id") || "signup";
        sessionStorage.setItem(`appointments_${signupOrgId}`, serialized);
        localStorage.setItem(`appointments_${signupOrgId}`, serialized);
      } else {
        sessionStorage.setItem(APPOINTMENTS_STORAGE_KEY, serialized);
        localStorage.setItem(APPOINTMENTS_STORAGE_KEY, serialized);
      }
      window.dispatchEvent(new CustomEvent(APPOINTMENTS_CHANGE_EVENT, { detail: appointments }));
      window.dispatchEvent(new CustomEvent("mantra_appointment_changed", { detail: appointments }));
      window.dispatchEvent(new Event("storage"));
    } catch (e) {
      console.error("[AppointmentService] Failed to save appointments:", e);
    }
  }

  public subscribe(listener: (appointments: Appointment[]) => void): () => void {
    if (typeof window === "undefined") return () => {};
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<Appointment[]>;
      listener(customEvent.detail || this.getAppointments());
    };
    window.addEventListener(APPOINTMENTS_CHANGE_EVENT, handler);
    return () => window.removeEventListener(APPOINTMENTS_CHANGE_EVENT, handler);
  }

  /**
   * Create an appointment
   * Stage is NOT assigned automatically unless explicitly passed or updated by an automation rule!
   */
  public createAppointment(
    payload: CreateAppointmentPayload,
    options?: CreateAppointmentOptions
  ): {
    appointment: Appointment;
    invoiceId?: string;
    confirmationSent: boolean;
  } {
    // 0. Automation Check: Only allow appointment creation if automation rule exists or created by rule / test bypass
    if (
      !hasAppointmentAutomation(payload.processId) &&
      options?.createdBy !== "rule" &&
      options?.createdBy !== "test" &&
      !options?.force &&
      (payload as any).source !== "test"
    ) {
      console.warn("[AppointmentService] Appointment booking blocked: No appointment automation configured.");
      return { appointment: null as any, confirmationSent: false };
    }

    const all = this.getAppointments();
    releaseExpiredAppointmentHolds();
    if (
      payload.source !== "csv_import" &&
      payload.employeeId &&
      hasActiveAppointmentHoldConflict({
        staffId: payload.employeeId,
        date: payload.date,
        time: payload.time,
        duration: payload.duration,
      })
    ) {
      throw new Error("This slot is currently held pending payment for another booking.");
    }
    const nextId = all.length > 0 ? Math.max(...all.map((a) => Number(a.id) || 0)) + 1 : 101;

    // Check if an automation rule with condition triggers matches this booking
    const matchingRule = findMatchingAppointmentBookingRule({
      ...payload,
      source: payload.source || "screen",
    });

    let targetProcess: Process | null | undefined = null;
    let targetStage: Stage | undefined = undefined;

    // If an automation rule matched, prioritize its targeted process and stage
    if (matchingRule) {
      if (matchingRule.targetProcessId) {
        targetProcess = getStoredProcesses().find(
          (p) => p.id === matchingRule.targetProcessId || p.name === matchingRule.targetProcessId
        );
      }
      if (matchingRule.targetStageId) {
        targetStage = this.findStageById(matchingRule.targetStageId, targetProcess?.id);
      }
    }

    // Route by assigned product / service: for whichever product/service is assigned to workflow,
    // when appointment is booked for that service, the appointment will automatically be created in that workflow
    if (payload.serviceId && !payload.lockProcess) {
      const allApptProcs = getStoredProcesses().filter((p) => p.entityType === "appointment");
      const matchedByService = allApptProcs.find((p) => {
        const sIds = (p.assignedServiceIds || (p as any).assignedProductIds || []).map(String);
        return sIds.includes(String(payload.serviceId));
      });
      if (matchedByService) {
        targetProcess = matchedByService;
      }
    }

    if (payload.lockProcess && payload.processId) {
      targetProcess =
        getStoredProcesses().find((p) => p.id === payload.processId || p.name === payload.processId) || targetProcess;
    }
    if (!targetProcess && payload.processId) {
      targetProcess = getStoredProcesses().find(
        (p) => p.id === payload.processId || p.name === payload.processId
      );
    }

    const proc = targetProcess || this.getAppointmentProcess();
    const paymentStage =
      payload.source !== "csv_import" &&
      payload.paymentRequirement !== "waived" &&
      payload.paymentRequirement !== "bill_after_visit" &&
      !options?.markPaidNow
        ? proc.stages.find((s) => s.stageCategory === "payment")
        : undefined;
    const initialStage =
      paymentStage ||
      targetStage ||
      (payload.stageId ? this.findStageById(payload.stageId, proc.id) : undefined) ||
      proc.stages.find((s) => s.isInitial || s.stagePosition === "initial") ||
      proc.stages[0];
    const initialStageId = initialStage?.id || "";
    const initialStageName = initialStage?.name || "";
    const startsInPaymentStage = initialStage?.stageCategory === "payment";

    let resolvedClientId = payload.clientId;
    if (!resolvedClientId) {
      try {
        const clientList = getClientList();
        const found = clientList.find(
          (c) =>
            (payload.clientEmail && c.email?.toLowerCase() === payload.clientEmail.toLowerCase()) ||
            (payload.clientName && c.name?.toLowerCase() === payload.clientName.toLowerCase()) ||
            (payload.clientPhone && c.phoneNumber && c.phoneNumber.replace(/\D/g, "") === payload.clientPhone.replace(/\D/g, ""))
        );
        if (found) {
          resolvedClientId = String(found.id);
        }
      } catch {}
    }

    const matchedService = getStoredServices().find((s) => String(s.id) === String(payload.serviceId));
    const effectiveSessionType: "video" | "inPerson" =
      payload.sessionType ||
      (payload.location &&
      (payload.location.toLowerCase() === "online" ||
        payload.location.toLowerCase().includes("virtual") ||
        payload.location.toLowerCase().includes("video"))
        ? "video"
        : matchedService?.deliveryModes?.length === 1 && matchedService.deliveryModes[0] === "video"
        ? "video"
        : "inPerson");

    const resolvedRoom =
      effectiveSessionType === "inPerson"
        ? findRoomForAppointment({
            serviceId: payload.serviceId,
            location: payload.location,
            employeeId: payload.employeeId,
          })
        : null;
    const roomNumber = effectiveSessionType === "inPerson" ? payload.roomNumber || resolvedRoom?.roomNumber : undefined;
    const roomStationId = effectiveSessionType === "inPerson" ? payload.roomStationId || resolvedRoom?.id : undefined;
    const roomName = effectiveSessionType === "inPerson" ? payload.roomName || resolvedRoom?.name : undefined;

    const chosenProvider: MeetingProvider =
      payload.meetingProvider || matchedService?.defaultVideoProvider || "google_meet";
    const generatedMeeting =
      effectiveSessionType === "video"
        ? payload.meetingUrl && payload.meetingUrl.trim()
          ? {
              meetingProvider: chosenProvider,
              meetingUrl: payload.meetingUrl.trim(),
              meetingId: payload.meetingId,
              meetingPasscode: payload.meetingPasscode,
            }
          : generateTeleconsultMeeting(chosenProvider, nextId)
        : undefined;

    const newAppointment: Appointment = {
      id: nextId,
      clientName: payload.clientName,
      clientEmail: payload.clientEmail,
      clientPhone: payload.clientPhone,
      employeeId: payload.employeeId,
      serviceId: payload.serviceId || 1,
      date: payload.date,
      time: payload.time,
      duration: payload.duration || matchedService?.slotDuration || matchedService?.duration || 60,
      status: initialStage?.systemCategory === "completed" ? "completed" : initialStage?.systemCategory === "cancelled" ? "cancelled" : "scheduled",
      notes: payload.notes || `Session Type: ${effectiveSessionType === "video" ? "Teleconsultation (Video)" : "In-Person"}`,
      title: payload.title || "Scheduled Appointment",
      serviceName: matchedService?.name,
      description: payload.description,
      tags: payload.tags,
      currentStageId: initialStageId,
      statusLabel: initialStageName,
      processId: proc.id,
      clientId: resolvedClientId,
      location: effectiveSessionType === "video" ? payload.location || "Online" : payload.location,
      sessionType: effectiveSessionType,
      meetingProvider: generatedMeeting?.meetingProvider,
      meetingUrl: generatedMeeting?.meetingUrl,
      meetingId: generatedMeeting?.meetingId,
      meetingPasscode: generatedMeeting?.meetingPasscode,
      paymentRequirement:
        payload.paymentRequirement ||
        (payload.markPaidNow ? "paid" : undefined),
      roomNumber,
      roomStationId,
      roomName,
      source: payload.source,
      bookingType: payload.bookingType,
      channelProviderId: payload.channelProviderId,
      channelAccountId: payload.channelAccountId,
      locationId: payload.locationId,
      timezone: payload.timezone,
      payment: payload.payment,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // 1. Save appointment
    this.saveAppointments([newAppointment, ...all]);

    const formattedApptId = !isNaN(Number(newAppointment.id))
      ? `APT-${Number(newAppointment.id).toString().padStart(4, "0")}`
      : `APT-${newAppointment.id}`;

    // Append activity for appointment booking
    appendActivity({
      clientId: newAppointment.clientId || formattedApptId,
      appointmentId: String(newAppointment.id),
      processId: proc.id,
      processName: proc.name,
      type: "appointment_booked",
      status: newAppointment.status || "scheduled",
      date: newAppointment.date,
      time: newAppointment.time,
      location: newAppointment.location,
      notes: newAppointment.notes,
      appointmentTitle: newAppointment.title,
      createdBy: options?.createdBy === "rule" ? "system" : "user",
      details: {
        primary: `Appointment #${formattedApptId} booked for ${newAppointment.clientName}`,
        secondary: `${newAppointment.date} at ${newAppointment.time} · ${newAppointment.title || "Consultation"}`,
      },
    });

    if (initialStageName) {
      appendActivity({
        clientId: newAppointment.clientId || formattedApptId,
        appointmentId: String(newAppointment.id),
        processId: proc.id,
        processName: proc.name,
        type: "stage_change",
        fromStage: "Initiated",
        toStage: initialStageName,
        createdBy: options?.createdBy === "rule" ? "system" : "user",
        details: {
          primary: `Stage set to "${initialStageName}"`,
          secondary: `Appointment #${formattedApptId} enrolled in ${proc.name}`,
        },
      });
    }

    // 2. Invoice Generation (if explicitly requested OR active appointment-to-invoice automation rule exists)
    const hasApptInvRule = hasAppointmentInvoiceAutomation(proc.id);
    const shouldGenerateInvoice =
      payload.generateInvoice === true ||
      payload.paymentRequirement === "require_before_join" ||
      payload.markPaidNow === true ||
      (payload.generateInvoice === undefined && hasApptInvRule);

    let createdInvoiceId: string | undefined = undefined;
    if (shouldGenerateInvoice) {
      const explicitBilling =
        payload.generateInvoice === true ||
        payload.paymentRequirement === "require_before_join" ||
        payload.markPaidNow === true;
      if (!hasApptInvRule && !explicitBilling) {
        console.warn("[AppointmentService] Invoice creation skipped: No active invoice automation configured for appointments.");
      } else {
        const defaultPrice = matchedService?.price ?? 150;
        const lineItems = payload.lineItems && payload.lineItems.length > 0
          ? payload.lineItems
          : [{
              id: `li-${newAppointment.id}-1`,
              source: "service",
              serviceId: String(newAppointment.serviceId),
              description: matchedService?.name || newAppointment.title || "Appointment Consultation",
              quantity: 1,
              unitPrice: defaultPrice,
              taxPercent: matchedService?.tax ?? 0,
            }];

        const { invoice } = invoiceService.createInvoiceFromAppointment(
          {
            id: newAppointment.id,
            clientId: newAppointment.clientId || "c-1",
            clientName: newAppointment.clientName,
            clientEmail: newAppointment.clientEmail,
            clientPhone: newAppointment.clientPhone,
            title: newAppointment.title,
          },
          lineItems,
          { createdBy: "rule", discountAmount: payload.discountAmount }
        );
        if (invoice?.id) {
          createdInvoiceId = invoice.id;
          newAppointment.invoiceId = invoice.id;
          if (payload.markPaidNow) {
            invoiceService.recordPayment(invoice.id, invoice.total, "card_on_file", "Collected at appointment booking");
            newAppointment.paymentRequirement = "paid";
          } else if (payload.paymentRequirement === "require_before_join") {
            invoiceService.sendInvoice(invoice.id, "email");
            newAppointment.paymentRequirement = "require_before_join";
          }
          this.updateAppointment(newAppointment.id, {
            invoiceId: invoice.id,
            paymentRequirement: newAppointment.paymentRequirement,
          });
        }
      }
    }

    // 3. If starting in a Payment stage, capture snapshot, hold slot, and defer appointment.booked until paid
    if (startsInPaymentStage && initialStage) {
      capturePaymentStageSnapshot("appointment", String(newAppointment.id), initialStage.id);
      const hold = createAppointmentHold({
        appointmentId: String(newAppointment.id),
        staffId: payload.employeeId,
        date: payload.date,
        time: payload.time,
        duration: payload.duration || 30,
        holdMinutes: initialStage.paymentConfig?.holdMinutes ?? 30,
      });
      this.updateAppointment(newAppointment.id, {
        deferredBookedEvent: true as any,
        holdExpiresAt: hold.expiresAt as any,
      } as any);
    } else {
      // Emit appointment.booked event via eventBus (triggers automations for stage move / invoicing / documents)
      eventBus.emit("appointment.booked", "appointment", String(newAppointment.id), {
        ...newAppointment,
        invoiceId: createdInvoiceId || newAppointment.invoiceId,
        source: payload.source || "screen",
      });
    }

    // 4. Confirmation notification signal
    const confirmationSent = true;

    return {
      appointment: newAppointment,
      invoiceId: createdInvoiceId,
      confirmationSent,
    };
  }

  /**
   * Reschedule an appointment
   * Updates date/time without hardcoding stage. Stage movement is driven by automations on appointment.rescheduled.
   */
  public rescheduleAppointment(
    id: number | string,
    newDate: string,
    newTime: string,
    notes?: string
  ): Appointment {
    const all = this.getAppointments();
    const existing = all.find((a) => String(a.id) === String(id));
    if (!existing) {
      throw new Error(`[AppointmentService] Appointment with ID ${id} not found.`);
    }

    const updatedAppointment: Appointment = {
      ...existing,
      date: newDate,
      time: newTime,
      notes: notes ? `${existing.notes ? existing.notes + " | " : ""}${notes}` : existing.notes,
      updatedAt: new Date().toISOString(),
    };

    const updatedList = all.map((a) => (String(a.id) === String(id) ? updatedAppointment : a));
    this.saveAppointments(updatedList);

    const formattedApptId = !isNaN(Number(id))
      ? `APT-${Number(id).toString().padStart(4, "0")}`
      : `APT-${id}`;
    const proc = getStoredProcesses().find((p) => p.id === existing.processId) || this.getAppointmentProcess();

    appendActivity({
      clientId: existing.clientId || formattedApptId,
      appointmentId: String(id),
      processId: existing.processId || proc.id,
      processName: proc.name,
      type: "appointment_rescheduled" as any,
      status: "rescheduled",
      date: newDate,
      time: newTime,
      location: existing.location,
      notes: notes || existing.notes,
      appointmentTitle: existing.title,
      createdBy: "user",
      details: {
        primary: `Appointment #${formattedApptId} rescheduled to ${newDate} at ${newTime}`,
        secondary: `Was previously scheduled for ${existing.date} at ${existing.time}`,
      },
    });

    // Emit appointment.rescheduled event (automations will execute update_to_stage if defined)
    eventBus.emit("appointment.rescheduled", "appointment", String(id), {
      ...updatedAppointment,
      previousDate: existing.date,
      previousTime: existing.time,
    });

    return updatedAppointment;
  }

  /**
   * Cancel an appointment
   * Updates status without hardcoding stage. Stage movement is driven by automations on appointment.cancelled.
   */
  public cancelAppointment(id: number | string, reason?: string): Appointment {
    const all = this.getAppointments();
    const existing = all.find((a) => String(a.id) === String(id));
    if (!existing) throw new Error(`[AppointmentService] Appointment ${id} not found.`);

    const updatedAppointment: Appointment = {
      ...existing,
      status: "cancelled",
      notes: reason ? `${existing.notes ? existing.notes + " | " : ""}Cancelled: ${reason}` : existing.notes,
      updatedAt: new Date().toISOString(),
    };

    this.saveAppointments(all.map((a) => (String(a.id) === String(id) ? updatedAppointment : a)));

    const formattedApptId = !isNaN(Number(id))
      ? `APT-${Number(id).toString().padStart(4, "0")}`
      : `APT-${id}`;
    const proc = getStoredProcesses().find((p) => p.id === existing.processId) || this.getAppointmentProcess();

    appendActivity({
      clientId: existing.clientId || formattedApptId,
      appointmentId: String(id),
      processId: existing.processId || proc.id,
      processName: proc.name,
      type: "appointment_cancelled" as any,
      status: "cancelled",
      date: existing.date,
      time: existing.time,
      location: existing.location,
      notes: reason || existing.notes,
      appointmentTitle: existing.title,
      createdBy: "user",
      details: {
        primary: `Appointment #${formattedApptId} cancelled`,
        secondary: reason ? `Reason: ${reason}` : `Appointment on ${existing.date} cancelled`,
      },
    });

    eventBus.emit("appointment.cancelled", "appointment", String(id), updatedAppointment);
    try {
      handleAppointmentCancelledForClaims(id);
    } catch {
      // non-blocking claim cancellation sync
    }

    // Protect paid/partial invoices: move paid amount to client credit once while keeping status; void unpaid invoices.
    if (existing.invoiceId) {
      invoiceService.handleCancelForInvoice(existing.invoiceId, reason);
    } else {
      const linked = invoiceService.getInvoices().find((i) => String(i.appointmentId) === String(id) && i.status !== "void");
      if (linked) {
        invoiceService.handleCancelForInvoice(linked.id, reason);
      }
    }

    return updatedAppointment;
  }

  /**
   * Complete an appointment
   * Updates status without hardcoding stage. Stage movement is driven by automations on appointment.completed.
   */
  public completeAppointment(id: number | string, rating?: number): Appointment {
    const all = this.getAppointments();
    const existing = all.find((a) => String(a.id) === String(id));
    if (!existing) throw new Error(`[AppointmentService] Appointment ${id} not found.`);

    const proc = getStoredProcesses().find((p) => p.id === existing.processId) || this.getAppointmentProcess();

    // Check if an automation rule with appointment.completed trigger maps to a target stage
    const matchingRule = findMatchingAppointmentCompletionRule({
      ...existing,
      rating,
    });

    let completedStage: Stage | undefined = undefined;
    if (matchingRule?.targetStageId) {
      completedStage = this.findStageById(matchingRule.targetStageId, matchingRule.targetProcessId || proc.id);
    }
    if (!completedStage && proc?.stages) {
      // Default to completed stage of the process
      completedStage =
        proc.stages.find((s) => s.systemCategory === "completed" || s.isFinalStage || s.isFinal) ||
        proc.stages.find((s) => s.name.toLowerCase().includes("complete")) ||
        proc.stages[proc.stages.length - 1];
    }

    const previousStageId = existing.currentStageId || "";
    const newStageId = completedStage?.id || existing.currentStageId || "";
    const newStageName = completedStage?.name || existing.statusLabel || "Completed";

    const updatedAppointment: Appointment = {
      ...existing,
      status: "completed",
      rating: rating ?? existing.rating,
      currentStageId: newStageId,
      statusLabel: newStageName,
      updatedAt: new Date().toISOString(),
    };

    this.saveAppointments(all.map((a) => (String(a.id) === String(id) ? updatedAppointment : a)));

    const formattedApptId = !isNaN(Number(id))
      ? `APT-${Number(id).toString().padStart(4, "0")}`
      : `APT-${id}`;

    if (previousStageId && completedStage && previousStageId !== newStageId) {
      logStageMove({
        orgId: "default",
        recordType: "appointment",
        recordId: String(id),
        fromStageId: previousStageId,
        toStageId: newStageId,
        toStageName: newStageName,
        processId: proc.id,
        processName: proc.name,
        cause: matchingRule
          ? { type: "rule", ruleName: matchingRule.rule.name }
          : { type: "manual", ruleName: "Marked as complete" },
      });
    }

    appendActivity({
      clientId: existing.clientId || formattedApptId,
      appointmentId: String(id),
      processId: existing.processId || proc.id,
      processName: proc.name,
      type: "appointment_completed" as any,
      status: "completed",
      date: existing.date,
      time: existing.time,
      location: existing.location,
      notes: existing.notes,
      appointmentTitle: existing.title,
      createdBy: "user",
      details: {
        primary: `Appointment #${formattedApptId} marked as completed`,
        secondary: rating ? `Rating: ${rating} / 5 ⭐` : `Completed for ${existing.clientName}`,
      },
    });

    eventBus.emit("appointment.completed", "appointment", String(id), updatedAppointment);

    return updatedAppointment;
  }

  /**
   * Mark an appointment as No-show
   * Updates status to 'no-show' and transitions to No-show stage if available.
   * Emits appointment.no_show event and appends activity.
   */
  public markNoShow(id: number | string, notes?: string): Appointment {
    const all = this.getAppointments();
    const existing = all.find((a) => String(a.id) === String(id));
    if (!existing) throw new Error(`[AppointmentService] Appointment ${id} not found.`);

    const proc = getStoredProcesses().find((p) => p.id === existing.processId) || this.getAppointmentProcess();
    const noShowStage = proc?.stages?.find(
      (s) =>
        s.systemCategory === "no_show" ||
        s.name.toLowerCase().includes("no-show") ||
        s.name.toLowerCase().includes("no show")
    );

    const previousStageId = existing.currentStageId || "";
    const newStageId = noShowStage?.id || existing.currentStageId || "";
    const newStageName = noShowStage?.name || "No-show";

    const updatedAppointment: Appointment = {
      ...existing,
      status: "no-show",
      statusLabel: newStageName,
      currentStageId: newStageId,
      notes: notes ? `${existing.notes ? existing.notes + " | " : ""}No-show: ${notes}` : existing.notes,
      updatedAt: new Date().toISOString(),
    };

    this.saveAppointments(all.map((a) => (String(a.id) === String(id) ? updatedAppointment : a)));

    const formattedApptId = !isNaN(Number(id))
      ? `APT-${Number(id).toString().padStart(4, "0")}`
      : `APT-${id}`;

    if (previousStageId && noShowStage && previousStageId !== newStageId) {
      logStageMove({
        orgId: "default",
        recordType: "appointment",
        recordId: String(id),
        fromStageId: previousStageId,
        toStageId: newStageId,
        toStageName: newStageName,
        processId: proc.id,
        processName: proc.name,
        cause: { type: "manual", ruleName: "Marked as No-show" },
      });
    }

    appendActivity({
      clientId: existing.clientId || formattedApptId,
      appointmentId: String(id),
      processId: existing.processId || proc.id,
      processName: proc.name,
      type: "appointment_no_show" as any,
      status: "no_show",
      date: existing.date,
      time: existing.time,
      location: existing.location,
      notes: notes || existing.notes,
      appointmentTitle: existing.title,
      createdBy: "user",
      details: {
        primary: `Appointment #${formattedApptId} marked as No Show`,
        secondary: `Patient did not attend scheduled visit on ${existing.date} at ${existing.time}`,
      },
    });

    eventBus.emit("appointment.no_show", "appointment", String(id), updatedAppointment);

    return updatedAppointment;
  }

  /**
   * Check in an appointment
   * Updates status without hardcoding stage. Stage movement is driven by automations on appointment.checked_in.
   */
  public checkInAppointment(id: number | string): Appointment {
    const all = this.getAppointments();
    const existing = all.find((a) => String(a.id) === String(id));
    if (!existing) throw new Error(`[AppointmentService] Appointment ${id} not found.`);

    const updatedAppointment: Appointment = {
      ...existing,
      checkedInAt: existing.checkedInAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.saveAppointments(all.map((a) => (String(a.id) === String(id) ? updatedAppointment : a)));

    eventBus.emit("appointment.checked_in", "appointment", String(id), updatedAppointment);

    const targetClientId = (existing as any).clientId || (existing as any).patientId;
    if (targetClientId) {
      eventBus.emit("client.checked_in", "client", String(targetClientId), {
        ...updatedAppointment,
        clientId: String(targetClientId),
      });
    }

    return updatedAppointment;
  }

  /**
   * Move appointment to a specific stage ID directly
   */
  public moveToStage(id: number | string, stageId: string, cause?: { type: any; ruleName?: string; processId?: string }): Appointment {
    const all = this.getAppointments();
    const existing = all.find((a) => String(a.id) === String(id));
    if (!existing) throw new Error(`[AppointmentService] Appointment ${id} not found.`);

    const targetStage = this.findStageById(stageId, cause?.processId);
    if (!targetStage) throw new Error(`[AppointmentService] Stage ${stageId} not found.`);

    const gate = checkPaymentStageGate({
      recordType: "appointment",
      recordId: String(id),
      processId: existing.processId,
      fromStageId: existing.currentStageId,
      toStageId: targetStage.id,
      targetStageCategory: targetStage.stageCategory,
      targetStageName: targetStage.name,
      isCancel: targetStage.systemCategory === "cancelled",
      paymentRequirement: existing.paymentRequirement,
    });
    if (!gate.allowed) {
      throw new Error(gate.message || "Payment required before leaving Payment stage.");
    }
    if (targetStage.stageCategory === "payment") {
      capturePaymentStageSnapshot("appointment", String(id), targetStage.id);
    }

    const previousStageId = existing.currentStageId;
    const allProcs = getStoredProcesses().filter((p) => p.entityType === "appointment");
    let targetProcess = cause?.processId
      ? allProcs.find((p) => p.id === cause.processId || p.name === cause.processId)
      : undefined;
    if (!targetProcess) {
      targetProcess = allProcs.find((p) => p.stages?.some((s) => s.id === targetStage.id || s.name === targetStage.name));
    }
    const finalProcessId = targetProcess?.id || existing.processId || this.getAppointmentProcess().id;

    const updatedAppointment: Appointment = {
      ...existing,
      processId: finalProcessId,
      currentStageId: targetStage.id,
      statusLabel: targetStage.name,
      status: targetStage.systemCategory === "completed"
        ? "completed"
        : targetStage.systemCategory === "cancelled"
        ? "cancelled"
        : "scheduled",
      updatedAt: new Date().toISOString(),
    };

    this.saveAppointments(all.map((a) => (String(a.id) === String(id) ? updatedAppointment : a)));

    const fromStageObj = this.findStageById(previousStageId, existing.processId);
    const fromStageName = fromStageObj?.name || "Previous Stage";
    const formattedApptId = !isNaN(Number(id))
      ? `APT-${Number(id).toString().padStart(4, "0")}`
      : `APT-${id}`;

    // Append activity for stage move
    appendActivity({
      clientId: existing.clientId || formattedApptId,
      appointmentId: String(id),
      processId: finalProcessId,
      processName: targetProcess?.name || "Appointment Process",
      type: "stage_change",
      fromStage: fromStageName,
      toStage: targetStage.name,
      createdBy: cause?.type === "rule" ? "system" : "user",
      details: {
        primary: `Moved to stage "${targetStage.name}"`,
        secondary: cause?.ruleName ? `Via: ${cause.ruleName}` : `Appointment #${formattedApptId} for ${existing.clientName}`,
      },
    });

    logStageMove({
      orgId: "default",
      recordType: "appointment",
      recordId: String(id),
      fromStageId: previousStageId,
      toStageId: targetStage.id,
      toStageName: targetStage.name,
      processId: finalProcessId,
      processName: targetProcess?.name || "Appointment Process",
      cause: cause || { type: "manual", ruleName: `Stage changed to ${targetStage.name}` },
    });

    eventBus.emit("stage.entered", "appointment", String(id), {
      ...updatedAppointment,
      fromStageId: previousStageId,
      toStageId: targetStage.id,
      stageId: targetStage.id,
      stageName: targetStage.name,
      processId: finalProcessId,
      causeRuleId: cause?.type === "rule" ? cause.ruleName : undefined,
    });

    return updatedAppointment;
  }

  public updateAppointment(id: number | string, patch: Partial<Appointment>): Appointment | undefined {
    const all = this.getAppointments();
    const idx = all.findIndex((a) => String(a.id) === String(id));
    if (idx === -1) return undefined;

    const existing = all[idx];
    const stageChanged = Boolean(patch.currentStageId && patch.currentStageId !== existing.currentStageId);
    const statusChanged = Boolean(patch.status && patch.status !== existing.status);
    if (stageChanged || (statusChanged && patch.status !== "cancelled" && patch.status !== "no-show")) {
      const gate = checkPaymentStageGate({
        recordType: "appointment",
        recordId: String(id),
        processId: patch.processId || existing.processId,
        fromStageId: existing.currentStageId,
        toStageId: patch.currentStageId,
        isCancel: patch.status === "cancelled",
        paymentRequirement: patch.paymentRequirement ?? existing.paymentRequirement,
      });
      if (!gate.allowed) {
        throw new Error(gate.message || "Payment required before leaving Payment stage.");
      }
      if (patch.currentStageId) {
        const nextSt = this.findStageById(patch.currentStageId, patch.processId || existing.processId);
        if (nextSt?.stageCategory === "payment") {
          capturePaymentStageSnapshot("appointment", String(id), nextSt.id);
        }
      }
    }

    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    all[idx] = updated;
    this.saveAppointments(all);
    return updated;
  }

  public deleteAppointment(id: number | string): boolean {
    const all = this.getAppointments();
    const filtered = all.filter((a) => String(a.id) !== String(id));
    if (filtered.length === all.length) return false;
    this.saveAppointments(filtered);
    return true;
  }
}

export const appointmentService = new AppointmentService();
