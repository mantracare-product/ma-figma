/**
 * Shared booking rules for the admin AppointmentDrawer and the patient/client portal booking flow.
 *
 * Both entry points MUST go through `createBookedAppointment` so they produce identical records.
 * Everything that is a "rule" (mode availability, payment maths, validation, slots, channel resolution)
 * lives here, not in the components.
 */
import { appointmentService, type Appointment, type AppointmentPayment, type AppointmentPaymentStatus, type MeetingProvider } from "./appointmentService";
import { getStoredServices, type Service } from "./servicesStore";
import { getServiceSlots, timeToMinutes, type LocationWithHours, type ServiceSlot } from "./serviceAvailability";
import { getStoredProcesses, DEFAULT_ENTITY_PROCESSES, type Process, type Stage } from "./useProcessStore";
import {
  generateMeetingLink,
  recordMeetingCreated,
  getConnectedAccounts,
  getDefaultAccount,
  getVideoProvider,
  getConnectedVideoProviders,
  resolveDefaultChannel,
  type VideoAccount,
} from "./videoMeetingsStore";
import { generateId } from "./ids";
import type { SessionMode } from "./terminology";
import { getClientPortalSettings } from "./clientPortalSettingsStore";
import { ensureDraftClaimForAppointment } from "./claimLifecycle";

// ───────────────────────────── session mode rules ─────────────────────────────

export interface ModeAvailability {
  mode: SessionMode;
  enabled: boolean;
  /** Short reason shown when disabled. */
  reason?: string;
}

/** Which modes a service offers. Source of truth: `Service.deliveryModes` (absent = both). */
export function getServiceModes(service?: Pick<Service, "deliveryModes"> | null): { inPerson: boolean; online: boolean } {
  const modes = service?.deliveryModes;
  if (!modes || modes.length === 0) return { inPerson: true, online: true };
  return { inPerson: modes.includes("inPerson"), online: modes.includes("video") };
}

/** State of both modes for the dropdown. With no service every mode is disabled ("Select a service first"). */
export function getModeAvailability(service?: Service | null): ModeAvailability[] {
  if (!service) {
    return (["in-person", "online"] as SessionMode[]).map((mode) => ({ mode, enabled: false, reason: "Select a service first" }));
  }
  const m = getServiceModes(service);
  return [
    { mode: "in-person", enabled: m.inPerson, reason: m.inPerson ? undefined : "Not available for this service" },
    { mode: "online", enabled: m.online, reason: m.online ? undefined : "Not available for this service" },
  ];
}

/** If only one mode is offered it is preselected; otherwise keep the current choice when still valid. */
export function resolveModeForService(service: Service | null | undefined, current?: SessionMode | ""): SessionMode | "" {
  if (!service) return "";
  const m = getServiceModes(service);
  if (m.inPerson && !m.online) return "in-person";
  if (m.online && !m.inPerson) return "online";
  if (current === "in-person" && m.inPerson) return current;
  if (current === "online" && m.online) return current;
  return "";
}

export const modeToSessionType = (m: SessionMode): "video" | "inPerson" => (m === "online" ? "video" : "inPerson");
export const sessionTypeToMode = (t?: string): SessionMode => (t === "video" ? "online" : "in-person");

// ───────────────────────────────── payment ───────────────────────────────────

const DEFAULT_ADVANCE_KEY = "mantra_default_advance_percent";
export const FALLBACK_ADVANCE_PERCENT = 25;

/** Default advance %: service deposit settings first, then the org setting, then 25. */
export function getDefaultAdvancePercent(service?: Service | null): number {
  if (service && service.isPrepaid) {
    if (service.prepaidDepositType === "full") return 100;
    if (service.prepaidDepositType === "deposit" && service.prepaidDepositAmount && service.price > 0) {
      return clampPercent(Math.round((service.prepaidDepositAmount / service.price) * 100));
    }
  }
  try {
    const org = Number(localStorage.getItem(DEFAULT_ADVANCE_KEY));
    if (org >= 1 && org <= 100) return Math.round(org);
  } catch {
    // ignore
  }
  return FALLBACK_ADVANCE_PERCENT;
}

export const clampPercent = (n: number) => Math.min(100, Math.max(1, Math.round(n || 0)));
export const isValidPercent = (n: number) => Number.isFinite(n) && n >= 1 && n <= 100;

/** Price shown for a service: base price, tax is applied on top. */
export function getServiceTotal(service?: Service | null): number {
  if (!service) return 0;
  const base = Number(service.price) || 0;
  const tax = Number(service.tax) || 0;
  return round2(base + (base * tax) / 100);
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface PaymentSummary {
  total: number;
  advanceAmount: number;
  balanceDue: number;
  currency: string;
  isFree: boolean;
}

export function computePaymentSummary(service: Service | null | undefined, advanceEnabled: boolean, percent: number): PaymentSummary {
  const total = getServiceTotal(service);
  const currency = service?.currency || "USD";
  if (total <= 0) return { total: 0, advanceAmount: 0, balanceDue: 0, currency, isFree: true };
  const advanceAmount = advanceEnabled && isValidPercent(percent) ? round2((total * percent) / 100) : 0;
  return { total, advanceAmount, balanceDue: round2(total - advanceAmount), currency, isFree: false };
}

export function buildPaymentRecord(
  service: Service | null | undefined,
  opts: { advanceEnabled: boolean; percent: number; gateJoinLink: boolean }
): AppointmentPayment {
  const enabled = opts.advanceEnabled && getServiceTotal(service) > 0;
  const s = computePaymentSummary(service, enabled, opts.percent);
  return {
    advanceEnabled: enabled,
    percent: enabled ? clampPercent(opts.percent) : 0,
    total: s.total,
    advanceAmount: s.advanceAmount,
    balanceDue: s.balanceDue,
    currency: s.currency,
    status: s.isFree ? "none" : enabled ? "advance_due" : "balance_due",
    // gating only makes sense with an advance
    gateJoinLink: enabled && opts.gateJoinLink,
  };
}

/** Derived status chip for any appointment (handles legacy appointments without a payment record). */
export function getPaymentStatus(apt?: Partial<Appointment> | null): AppointmentPaymentStatus {
  const pay = apt?.payment;
  if (!pay) return "none";
  if (pay.status === "paid") return "paid";
  if (pay.total <= 0) return "none";
  if (pay.advanceEnabled) {
    if (!pay.advancePaidAt) return "advance_due";
    if (pay.balanceDue <= 0) return "paid";
    return apt?.status === "completed" ? "balance_due" : "advance_paid";
  }
  return "balance_due";
}

export const PAYMENT_STATUS_LABEL: Record<AppointmentPaymentStatus, string> = {
  none: "No payment",
  advance_due: "Advance due",
  advance_paid: "Advance paid",
  balance_due: "Balance due",
  paid: "Paid",
};

export const PAYMENT_STATUS_STYLE: Record<AppointmentPaymentStatus, string> = {
  none: "bg-surface-muted text-fg-muted-alt2",
  advance_due: "bg-warning-50 text-warning-fg-700",
  advance_paid: "bg-primary-50 text-primary-fg-700-alt",
  balance_due: "bg-warning-50 text-warning-fg-700",
  paid: "bg-success-50 text-success-fg-700-alt",
};

export interface PaymentResult {
  ok: boolean;
  error?: string;
  receiptId?: string;
  appointment?: Appointment;
}

/**
 * Records a payment against the appointment. Both the portal "Pay advance" sheet and the admin
 * "Collect payment" action call this, so the status written back is always in sync.
 * `kind: "advance"` settles the advance; `kind: "balance"` settles whatever is left.
 */
export function recordAppointmentPayment(
  appointmentId: number | string,
  kind: "advance" | "balance",
  method: string
): PaymentResult {
  const apt = appointmentService.getAppointmentById(appointmentId);
  if (!apt || !apt.payment) return { ok: false, error: "This appointment has no payment due." };
  const pay = apt.payment;
  const now = new Date().toISOString();
  const receiptId = `RCT-${String(apt.id).padStart(4, "0")}-${Date.now().toString(36).toUpperCase().slice(-5)}`;
  let next: AppointmentPayment;
  if (kind === "advance") {
    if (!pay.advanceEnabled) return { ok: false, error: "No advance is required for this appointment." };
    if (pay.advancePaidAt) return { ok: false, error: "The advance is already paid." };
    next = {
      ...pay,
      advancePaidAt: now,
      advanceMethod: method,
      receiptId,
      status: pay.balanceDue <= 0 ? "paid" : "advance_paid",
      paidAt: pay.balanceDue <= 0 ? now : pay.paidAt,
    };
  } else {
    if (pay.status === "paid") return { ok: false, error: "Already paid in full." };
    next = { ...pay, balanceDue: 0, status: "paid", paidAt: now, receiptId, advanceMethod: pay.advanceMethod ?? method };
  }
  const payAmount = kind === "advance" ? pay.advanceAmount : pay.balanceDue;
  if (payAmount > 0) {
    let inv = invoiceService.getInvoices().find(
      (i) =>
        i.status !== "void" &&
        ((apt.invoiceId && i.id === apt.invoiceId) || (i.appointmentId && String(i.appointmentId) === String(apt.id)))
    );
    if (!inv) {
      const created = invoiceService.createInvoiceFromAppointment(
        apt,
        [{
          id: `li-apt-${apt.id}`,
          source: "service",
          description: apt.title || "Appointment Service",
          quantity: 1,
          unitPrice: pay.totalAmount || payAmount,
          taxPercent: 0,
        }],
        { createdBy: "system" }
      );
      inv = created.invoice;
      appointmentService.updateAppointment(apt.id, { invoiceId: inv.id });
    }
    const bal = Math.max(0, Number((inv.total - (inv.amountPaid || 0)).toFixed(2)));
    const recordAmt = Math.min(payAmount, bal);
    if (recordAmt > 0) {
      invoiceService.recordPayment(inv.id, recordAmt, method, `Appointment ${kind} payment`, {
        appointmentId: String(apt.id),
        processId: apt.processId,
        stageId: apt.currentStageId,
        recordId: String(apt.id),
        recordType: "appointment",
      });
    }
  }
  const updated = appointmentService.updateAppointment(apt.id, { payment: next });
  return updated ? { ok: true, receiptId, appointment: updated } : { ok: false, error: "Could not save the payment." };
}

// ──────────────────────────────── workflows ──────────────────────────────────

/** Workflows that support appointments. */
export function getAppointmentWorkflows(): Process[] {
  const all = getStoredProcesses().filter((p) => p.entityType === "appointment");
  return all.length > 0 ? all : [DEFAULT_ENTITY_PROCESSES.appointment];
}

export function getInitialStage(workflow?: Process | null): Stage | undefined {
  if (!workflow?.stages?.length) return undefined;
  return workflow.stages.find((s) => s.isInitial || s.stagePosition === "initial") || workflow.stages[0];
}

// ───────────────────────────── locations / channels ──────────────────────────

export interface BookingLocation extends LocationWithHours {
  id: string;
  name: string;
  address?: string;
  timezone?: string;
  type?: string;
}

/** Saved physical locations of the org (name + address). Virtual "Online" entries are excluded. */
export function getOrgLocations(orgId: string, fallbackNames: string[] = []): BookingLocation[] {
  const list: BookingLocation[] = [];
  const seen = new Set<string>();
  try {
    const saved = localStorage.getItem(`mantra_org_locations_${orgId}`);
    const parsed = saved ? JSON.parse(saved) : [];
    if (Array.isArray(parsed)) {
      parsed.forEach((l: any, idx: number) => {
        if (!l?.name || l.type === "online" || String(l.name).toLowerCase() === "online") return;
        const key = String(l.name).toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        const extra = [l.city, l.state, l.zip].filter(Boolean).join(", ");
        let address = l.address || "";
        if (extra && !address.includes(extra)) address = address ? `${address}, ${extra}` : extra;
        list.push({
          id: l.id || `loc-${idx + 1}`,
          name: l.name,
          address: address || undefined,
          timezone: l.timezone,
          type: l.type,
          workingHours: l.workingHours,
          daysOff: l.daysOff,
        });
      });
    }
  } catch {
    // ignore
  }
  if (list.length === 0) {
    fallbackNames.forEach((name, idx) => {
      if (!name || /online|virtual/i.test(name)) return;
      list.push({ id: `loc-${idx + 1}`, name, address: undefined, type: "physical" });
    });
  }
  return list;
}

export interface ChannelOption {
  providerId: string;
  name: string;
  accounts: VideoAccount[];
}

/** Only connected video-meeting channels, each with its connected accounts (default first). */
export function getBookableChannels(): ChannelOption[] {
  return getConnectedVideoProviders().map((p) => ({
    providerId: p.id,
    name: p.name,
    accounts: getConnectedAccounts(p.id).sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
  }));
}

export { getDefaultAccount, resolveDefaultChannel };

/** Provider id -> legacy MeetingProvider union used elsewhere in the app. */
export function toLegacyMeetingProvider(providerId?: string): MeetingProvider {
  if (providerId === "zoom") return "zoom";
  if (providerId === "google-meet") return "google_meet";
  return "custom";
}

export function newMeetingLink(providerId: string, accountId: string, seed?: string) {
  return generateMeetingLink(providerId, accountId, seed ?? generateId("mtg"));
}

// ───────────────────────────────── slots ─────────────────────────────────────

export function getBookingTimezone(location?: { timezone?: string } | null): string {
  if (location?.timezone) return location.timezone;
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function formatTimezoneLabel(tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(new Date());
    const short = parts.find((p) => p.type === "timeZoneName")?.value;
    return short ? `${tz.replace(/_/g, " ")} (${short})` : tz;
  } catch {
    return tz;
  }
}

/** Org-wide hours used for online sessions (no physical location). */
const ONLINE_VIRTUAL_LOCATION: BookingLocation = { id: "loc-online", name: "Online", type: "online" };

export interface SlotQuery {
  service: Service | null | undefined;
  mode: SessionMode | "";
  location?: BookingLocation | null;
  date: string;
  /** "" / undefined = any available staff */
  employeeId?: string | number | "";
  /** staff who could serve this service (used for "any available staff") */
  staffPool?: Array<string | number>;
  /** appointment being edited, ignored when counting conflicts */
  ignoreAppointmentId?: string | number;
  appointments?: Appointment[];
  now?: Date;
}

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

/**
 * Slots for the selected service / mode / location / date / team member.
 * - service duration + location (or online) opening hours define the grid
 * - a specific team member is blocked by their own non-cancelled appointments
 * - "any staff" stays open while at least one member of the pool is free
 * - past times today are removed
 */
export function getBookingSlots(q: SlotQuery): ServiceSlot[] {
  const { service, mode, date } = q;
  if (!service || !mode || !date) return [];
  const appts = (q.appointments ?? appointmentService.getAppointments()).filter(
    (a) => a && a.status !== "cancelled" && String(a.id) !== String(q.ignoreAppointmentId ?? "")
  );
  const location = mode === "online" ? ONLINE_VIRTUAL_LOCATION : q.location;
  if (!location) return [];

  // Grid from the service engine. It counts "service" bookings against seats; we layer staff conflicts on top.
  const base = getServiceSlots(service, location, date, []);
  const duration = service.duration > 0 ? service.duration : 30;
  const now = q.now ?? new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const sameDay = appts.filter((a) => a.date === date);
  const busyFor = (staffId: string | number, start: number, end: number) =>
    sameDay.some((a) => {
      if (String(a.employeeId) !== String(staffId)) return false;
      const s = timeToMinutes(a.time);
      return overlaps(start, end, s, s + (a.duration || duration));
    });

  const seats = Math.max(1, Number(service.maxSeats) || 1);

  return base
    .filter((slot) => !(date === todayStr && slot.hour * 60 + slot.minute <= nowMin))
    .map((slot) => {
      const start = slot.hour * 60 + slot.minute;
      const end = start + duration;
      let isFull = false;
      if (q.employeeId !== undefined && q.employeeId !== "") {
        isFull = busyFor(q.employeeId, start, end);
      } else if (q.staffPool && q.staffPool.length > 0) {
        isFull = q.staffPool.every((id) => busyFor(id, start, end));
      }
      // seat capacity for this service at the same time (any staff)
      const seatBooked = sameDay.filter((a) => {
        if (String(a.serviceId) !== String(service.id)) return false;
        const s = timeToMinutes(a.time);
        return overlaps(start, end, s, s + (a.duration || duration));
      }).length;
      if (seatBooked >= seats) isFull = true;
      return { ...slot, isFull, remaining: isFull ? 0 : Math.max(1, seats - seatBooked) };
    });
}

/** Pick a free staff member for "any available staff". Returns "" if the pool is empty. */
export function pickAvailableStaff(
  pool: Array<string | number>,
  date: string,
  time: string,
  duration: number,
  appointments: Appointment[] = appointmentService.getAppointments()
): string | number | "" {
  const start = timeToMinutes(time);
  const end = start + duration;
  const free = pool.find(
    (id) =>
      !appointments.some(
        (a) =>
          a.status !== "cancelled" &&
          a.date === date &&
          String(a.employeeId) === String(id) &&
          overlaps(start, end, timeToMinutes(a.time), timeToMinutes(a.time) + (a.duration || duration))
      )
  );
  return free ?? "";
}

// ───────────────────────────────── validation ────────────────────────────────

export interface BookingDraft {
  workflowId: string;
  title: string;
  description?: string;
  clientId?: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  /** "" = any available staff */
  employeeId: string | number | "";
  serviceId: string | number | "";
  mode: SessionMode | "";
  locationId?: string;
  locationName?: string;
  channelProviderId?: string;
  channelAccountId?: string;
  meetingUrl?: string;
  date: string;
  time: string;
  timezone?: string;
  advanceEnabled: boolean;
  advancePercent: number;
  gateJoinLink: boolean;
  notes?: string;
  tags?: string[];
  source?: string;
  stageId?: string;
  /** portal auto-assigns a clinician: still counts as a "service" booking */
  bookingType?: "service" | "specialist";
  roomNumber?: string;
  roomStationId?: string;
  roomName?: string;
}

export type BookingErrors = Partial<Record<
  "workflow" | "title" | "client" | "service" | "mode" | "location" | "channel" | "account" | "date" | "slot" | "advancePercent",
  string
>>;

export function validateBookingDraft(d: BookingDraft, service: Service | null | undefined): BookingErrors {
  const e: BookingErrors = {};
  if (!d.workflowId) e.workflow = "Choose a workflow";
  if (!d.title.trim()) e.title = "Add a title";
  if (!d.clientName.trim()) e.client = "Choose a client";
  if (!d.serviceId || !service) e.service = "Choose a service";
  if (service) {
    if (!d.mode) e.mode = "Choose a session mode";
    else {
      const state = getModeAvailability(service).find((m) => m.mode === d.mode);
      if (state && !state.enabled) e.mode = state.reason || "Not available for this service";
    }
  }
  if (d.mode === "in-person" && !d.locationId) e.location = "Choose a location";
  if (d.mode === "online") {
    if (!d.channelProviderId) e.channel = "Connect and choose a video channel";
    else if (!d.channelAccountId) e.account = "Choose a connected account";
  }
  if (!d.date) e.date = "Pick a date";
  if (d.date && !d.time) e.slot = "Pick a time slot";
  if (d.advanceEnabled && getServiceTotal(service) > 0 && !isValidPercent(d.advancePercent)) {
    e.advancePercent = "Enter a percentage between 1 and 100";
  }
  return e;
}

/** First error as a human reason (used as the disabled-button tooltip). */
export function firstBookingError(e: BookingErrors): string | undefined {
  const order: Array<keyof BookingErrors> = ["workflow", "title", "client", "service", "mode", "location", "channel", "account", "date", "slot", "advancePercent"];
  const k = order.find((key) => e[key]);
  return k ? e[k] : undefined;
}

// ───────────────────────────────── creation ──────────────────────────────────

export interface CreateBookingResult {
  ok: boolean;
  appointment?: Appointment;
  invoiceId?: string;
  errors?: BookingErrors;
  error?: string;
}

/**
 * THE booking function. Admin drawer and client portal both call this.
 * Creates the appointment in the workflow's initial stage (unless a stage is supplied) with
 * the channel/location, slot and payment record; the "appointment.booked" event (reminders/notifications)
 * is emitted inside appointmentService with the join link included.
 */
export function createBookedAppointment(draft: BookingDraft, opts: { createdBy?: "user" | "rule" | "test"; force?: boolean } = {}): CreateBookingResult {
  const service = getStoredServices().find((s) => String(s.id) === String(draft.serviceId)) ?? null;
  const errors = validateBookingDraft(draft, service);
  if (Object.keys(errors).length > 0) return { ok: false, errors, error: firstBookingError(errors) };
  if (!service) return { ok: false, error: "Service not found" };

  const workflow = getAppointmentWorkflows().find((p) => p.id === draft.workflowId || p.name === draft.workflowId);
  const stage =
    (draft.stageId && workflow?.stages.find((s) => s.id === draft.stageId || s.name === draft.stageId)) || getInitialStage(workflow);

  const online = draft.mode === "online";
  const duration = service.slotDuration || service.duration || 30;

  // Keep unassigned when "No preference / Any available staff" is chosen
  const employeeId: string | number | "" = draft.employeeId;

  // Join link (online): generated now; real backend generates through the provider API.
  let meetingUrl = draft.meetingUrl;
  if (online && draft.channelProviderId && draft.channelAccountId) {
    if (!meetingUrl) meetingUrl = newMeetingLink(draft.channelProviderId, draft.channelAccountId)?.url;
    else recordMeetingCreated(draft.channelProviderId); // previewed link is now a real meeting
  }

  const payment = buildPaymentRecord(service, {
    advanceEnabled: draft.advanceEnabled,
    percent: draft.advancePercent,
    gateJoinLink: draft.gateJoinLink,
  });

  const res = appointmentService.createAppointment(
    {
      clientName: draft.clientName,
      clientEmail: draft.clientEmail ?? "",
      clientPhone: draft.clientPhone ?? "",
      clientId: draft.clientId,
      employeeId,
      serviceId: service.id,
      bookingType: draft.bookingType ?? (employeeId !== "" && draft.employeeId !== "" ? "specialist" : "service"),
      roomNumber: draft.roomNumber,
      roomStationId: draft.roomStationId,
      roomName: draft.roomName,
      date: draft.date,
      time: draft.time,
      duration,
      title: draft.title.trim(),
      description: draft.description?.trim() || undefined,
      notes: draft.notes,
      tags: draft.tags,
      processId: workflow?.id ?? draft.workflowId,
      stageId: stage?.id,
      lockProcess: true,
      sessionType: modeToSessionType(draft.mode as SessionMode),
      location: online ? "Online" : draft.locationName,
      locationId: online ? undefined : draft.locationId,
      meetingProvider: online ? toLegacyMeetingProvider(draft.channelProviderId) : undefined,
      meetingUrl: online ? meetingUrl : undefined,
      channelProviderId: online ? draft.channelProviderId : undefined,
      channelAccountId: online ? draft.channelAccountId : undefined,
      timezone: draft.timezone,
      payment,
      source: draft.source ?? "screen",
    },
    { createdBy: opts.createdBy ?? "user", force: opts.force ?? true }
  );
  if (!res.appointment) return { ok: false, error: "The appointment could not be created." };
  try {
    ensureDraftClaimForAppointment(res.appointment);
  } catch {
    // non-blocking draft claim creation
  }
  return { ok: true, appointment: res.appointment, invoiceId: res.invoiceId };
}

/** Returns whether an online appointment's meeting link is active (within 10 minutes before session start). */
export function isMeetingLinkActive(
  apt: { date?: string; time?: string; status?: string },
  nowMs: number = Date.now()
): boolean {
  if (!apt?.date || !apt?.time) return false;
  if (apt.status === "cancelled" || apt.status === "completed") return false;
  const dateMatch = String(apt.date).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!dateMatch) return false;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);

  const timeStr = String(apt.time).trim();
  const match12 = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  const match24 = timeStr.match(/^(\d{1,2}):(\d{2})/);
  let hours = 0;
  let minutes = 0;
  if (match12) {
    hours = Number(match12[1]) % 12;
    if (match12[3].toUpperCase() === "PM") hours += 12;
    minutes = Number(match12[2]);
  } else if (match24) {
    hours = Number(match24[1]);
    minutes = Number(match24[2]);
  } else {
    return false;
  }

  const startMs = new Date(year, month, day, hours, minutes, 0, 0).getTime();
  if (Number.isNaN(startMs)) return false;
  return startMs - nowMs <= 10 * 60 * 1000;
}

/** Convenience for the portal: org default channel + account resolved automatically from Client Portal settings. */
export function resolveOnlineChannelForPortal(orgId?: string): { providerId: string; accountId: string; providerName: string } | null {
  const portalSettings = getClientPortalSettings(orgId);
  const channels = getBookableChannels();
  if (portalSettings.defaultTeleconsultChannelId) {
    const ch = channels.find((c) => c.providerId === portalSettings.defaultTeleconsultChannelId);
    if (ch && ch.accounts.length > 0) {
      const acc =
        (portalSettings.defaultTeleconsultAccountId &&
          ch.accounts.find((a) => a.id === portalSettings.defaultTeleconsultAccountId)) ||
        ch.accounts.find((a) => a.isDefault) ||
        ch.accounts[0];
      if (acc) {
        return {
          providerId: ch.providerId,
          accountId: acc.id,
          providerName: getVideoProvider(ch.providerId)?.name ?? ch.providerId,
        };
      }
    }
  }
  const r = resolveDefaultChannel();
  if (!r) return null;
  return { ...r, providerName: getVideoProvider(r.providerId)?.name ?? r.providerId };
}
