import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getStoredServices, onServicesChanged, type Service } from "../lib/servicesStore";
import { getStoredClients } from "../lib/clientsStore";
import { useTeamMembers } from "../lib/teamStore";
import { useOrganization } from "../app/context/OrganizationContext";
import { useFieldRegistry, type FieldDefinition } from "../app/context/FieldRegistryContext";
import { appointmentService, type Appointment } from "../lib/appointmentService";
import { PROCESS_STORE_EVENT } from "../lib/useProcessStore";
import { useVideoMeetings, generateMeetingLink } from "../lib/videoMeetingsStore";
import {
  computePaymentSummary,
  firstBookingError,
  getAppointmentWorkflows,
  getBookableChannels,
  getBookingSlots,
  getBookingTimezone,
  getDefaultAdvancePercent,
  getInitialStage,
  getModeAvailability,
  getOrgLocations,
  getServiceTotal,
  resolveModeForService,
  sessionTypeToMode,
  validateBookingDraft,
  type BookingDraft,
  type BookingErrors,
  type BookingLocation,
} from "../lib/appointmentBooking";
import type { SessionMode } from "../lib/terminology";

export interface AppointmentFormState {
  workflowId: string;
  stageId: string;
  title: string;
  description: string;
  clientId: string;
  employeeId: string; // "" = any available staff
  serviceId: string;
  mode: SessionMode | "";
  locationId: string;
  channelProviderId: string;
  channelAccountId: string;
  meetingUrl: string;
  date: string;
  time: string;
  advanceEnabled: boolean;
  advancePercent: number;
  gateJoinLink: boolean;
  customValues: Record<string, any>;
  notes: string;
}

export const DRAFT_KEY = "mantra_appt_draft_v1";

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function emptyState(workflowId: string): AppointmentFormState {
  return {
    workflowId,
    stageId: "",
    title: "",
    description: "",
    clientId: "",
    employeeId: "",
    serviceId: "",
    mode: "",
    locationId: "",
    channelProviderId: "",
    channelAccountId: "",
    meetingUrl: "",
    date: todayIso(),
    time: "",
    advanceEnabled: false,
    advancePercent: getDefaultAdvancePercent(null),
    gateJoinLink: true,
    customValues: {},
    notes: "",
  };
}

export function stateFromAppointment(apt: Appointment, clients: Array<{ id: any; name: string }>): AppointmentFormState {
  const base = emptyState(apt.processId || "");
  const client = clients.find((c) => String(c.id) === String(apt.clientId) || c.name === apt.clientName);
  let custom: Record<string, any> = {};
  try {
    custom = JSON.parse(localStorage.getItem(`mantra_appt_fields_${apt.id}`) || "{}");
  } catch {
    // ignore
  }
  const pay = apt.payment;
  return {
    ...base,
    workflowId: apt.processId || "",
    stageId: apt.currentStageId || apt.stageId || "",
    title: apt.title || "",
    description: apt.description || "",
    clientId: client ? String(client.id) : apt.clientId ? String(apt.clientId) : "",
    employeeId: apt.employeeId === "" || apt.employeeId === undefined ? "" : String(apt.employeeId),
    serviceId: apt.serviceId !== undefined ? String(apt.serviceId) : "",
    mode: sessionTypeToMode(apt.sessionType),
    locationId: apt.locationId || "",
    channelProviderId: apt.channelProviderId || "",
    channelAccountId: apt.channelAccountId || "",
    meetingUrl: apt.meetingUrl || "",
    date: apt.date || todayIso(),
    time: apt.time || "",
    advanceEnabled: pay?.advanceEnabled ?? false,
    advancePercent: pay?.advanceEnabled ? pay.percent : base.advancePercent,
    gateJoinLink: pay?.gateJoinLink ?? true,
    customValues: custom,
    notes: apt.notes || "",
  };
}

export function useAppointmentForm(opts: {
  isOpen: boolean;
  appointment?: Appointment | null;
  defaultWorkflowId?: string;
  /** restore a saved draft when opening in create mode */
  initialState?: AppointmentFormState | null;
  /** YYYY-MM-DD preselected date for new appointments (e.g. clicked calendar day) */
  initialDate?: string;
}) {
  const { activeOrganization } = useOrganization();
  const { getFieldsForOrg } = useFieldRegistry();
  const { bookableMembers, teamMembers } = useTeamMembers();
  const video = useVideoMeetings();

  const [rev, setRev] = useState(0);
  useEffect(() => {
    const bump = () => setRev((r) => r + 1);
    window.addEventListener(PROCESS_STORE_EVENT, bump);
    window.addEventListener("mantra_locations_changed", bump);
    window.addEventListener("mantra_appointments_changed", bump);
    const off = onServicesChanged(bump);
    return () => {
      window.removeEventListener(PROCESS_STORE_EVENT, bump);
      window.removeEventListener("mantra_locations_changed", bump);
      window.removeEventListener("mantra_appointments_changed", bump);
      off();
    };
  }, []);

  const workflows = useMemo(() => getAppointmentWorkflows(), [rev, opts.isOpen]);
  const [state, setState] = useState<AppointmentFormState>(() => emptyState(opts.defaultWorkflowId || workflows[0]?.id || ""));
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [showAll, setShowAll] = useState(false);
  const [pendingWorkflow, setPendingWorkflow] = useState<{ id: string; discarded: string[] } | null>(null);
  const advanceTouched = useRef(false);
  const initialSnapshot = useRef<string>("");

  const clients = useMemo(() => getStoredClients(), [rev, opts.isOpen]);

  // (re)initialise whenever the drawer opens or the record changes
  useEffect(() => {
    if (!opts.isOpen) return;
    let next: AppointmentFormState;
    if (opts.appointment) next = stateFromAppointment(opts.appointment, clients);
    else if (opts.initialState) next = opts.initialState;
    else {
      const wf = workflows.find((w) => w.id === opts.defaultWorkflowId) ?? workflows[0];
      next = emptyState(wf?.id || "");
      if (opts.initialDate) next.date = opts.initialDate;
    }
    if (!next.workflowId) next.workflowId = workflows[0]?.id || "";
    if (!next.stageId) next.stageId = getInitialStage(workflows.find((w) => w.id === next.workflowId))?.id || "";
    setState(next);
    setTouched({});
    setShowAll(false);
    setPendingWorkflow(null);
    advanceTouched.current = Boolean(opts.appointment) || Boolean(opts.initialState);
    initialSnapshot.current = JSON.stringify(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.isOpen, opts.appointment?.id]);

  const isDirty = opts.isOpen && JSON.stringify(state) !== initialSnapshot.current;

  const patch = useCallback((p: Partial<AppointmentFormState>) => setState((s) => ({ ...s, ...p })), []);
  const touch = useCallback((k: string) => setTouched((t) => (t[k] ? t : { ...t, [k]: true })), []);

  // ── derived data ──
  const services = useMemo(
    () => getStoredServices().filter((s) => s.availableForAppointment === true && s.isActive !== false),
    [rev, opts.isOpen]
  );
  const service: Service | null = useMemo(() => services.find((s) => String(s.id) === state.serviceId) ?? (state.serviceId ? getStoredServices().find((s) => String(s.id) === state.serviceId) ?? null : null), [services, state.serviceId]);
  const modeStates = useMemo(() => getModeAvailability(service), [service]);

  const locations: BookingLocation[] = useMemo(
    () =>
      getOrgLocations(
        activeOrganization.id,
        activeOrganization.locations && activeOrganization.locations.length > 0
          ? activeOrganization.locations
          : [activeOrganization.location || ""]
      ),
    [activeOrganization, rev, opts.isOpen]
  );
  const selectedLocation = locations.find((l) => l.id === state.locationId) ?? null;

  const channels = useMemo(() => getBookableChannels(), [video.rev, opts.isOpen]);
  const selectedChannel = channels.find((c) => c.providerId === state.channelProviderId);

  const staff = useMemo(() => {
    const base = bookableMembers.length > 0 ? bookableMembers : teamMembers;
    const assigned = (service?.assignedEmployees ?? []).map(String);
    const filtered = assigned.length > 0 ? base.filter((m) => assigned.includes(String(m.id))) : base;
    return filtered.length > 0 ? filtered : base;
  }, [bookableMembers, teamMembers, service]);

  const timezone = getBookingTimezone(state.mode === "in-person" ? selectedLocation : null);

  const slots = useMemo(
    () =>
      getBookingSlots({
        service,
        mode: state.mode,
        location: selectedLocation,
        date: state.date,
        employeeId: state.employeeId,
        staffPool: staff.map((m) => m.id),
        ignoreAppointmentId: opts.appointment?.id,
      }),
    [service, state.mode, selectedLocation, state.date, state.employeeId, staff, opts.appointment?.id, rev]
  );

  const workflow = workflows.find((w) => w.id === state.workflowId) ?? null;
  const stages = workflow?.stages ?? [];

  const customFields: FieldDefinition[] = useMemo(() => {
    try {
      return getFieldsForOrg("appointment", activeOrganization as any, state.workflowId).filter((f) => f.source === "custom");
    } catch {
      return [];
    }
  }, [getFieldsForOrg, activeOrganization, state.workflowId]);

  const summary = computePaymentSummary(service, state.advanceEnabled, state.advancePercent);

  const client = clients.find((c) => String(c.id) === state.clientId) ?? null;

  const draft: BookingDraft = useMemo(
    () => ({
      workflowId: state.workflowId,
      stageId: state.stageId || undefined,
      title: state.title,
      description: state.description,
      clientId: client ? String(client.id) : state.clientId || undefined,
      clientName: client?.name ?? opts.appointment?.clientName ?? "",
      clientEmail: (client as any)?.email ?? opts.appointment?.clientEmail ?? "",
      clientPhone: ((client as any)?.phone ?? (client as any)?.phoneNumber) || opts.appointment?.clientPhone || "",
      employeeId: state.employeeId,
      serviceId: state.serviceId,
      mode: state.mode,
      locationId: state.locationId || undefined,
      locationName: selectedLocation?.name ?? opts.appointment?.location,
      channelProviderId: state.channelProviderId || undefined,
      channelAccountId: state.channelAccountId || undefined,
      meetingUrl: state.meetingUrl || undefined,
      date: state.date,
      time: state.time,
      timezone,
      advanceEnabled: state.advanceEnabled,
      advancePercent: state.advancePercent,
      gateJoinLink: state.gateJoinLink,
      notes: state.notes || undefined,
      source: "screen",
    }),
    [state, client, selectedLocation, timezone, opts.appointment]
  );

  const errors: BookingErrors = useMemo(() => validateBookingDraft(draft, service), [draft, service]);
  const valid = Object.keys(errors).length === 0;
  const firstError = firstBookingError(errors);
  const visibleError = (k: keyof BookingErrors) => (showAll || touched[k] ? errors[k] : undefined);

  // ── rules ──
  const newLink = (providerId: string, accountId: string) =>
    generateMeetingLink(providerId, accountId, `${Date.now()}-${Math.random()}`, { countUsage: false })?.url ?? "";

  const selectChannel = (providerId: string, preferredAccountId?: string) => {
    const ch = getBookableChannels().find((c) => c.providerId === providerId);
    const acc = ch?.accounts.find((a) => a.id === preferredAccountId) ?? ch?.accounts[0];
    setState((s) => ({
      ...s,
      channelProviderId: providerId,
      channelAccountId: acc?.id ?? "",
      meetingUrl: acc ? newLink(providerId, acc.id) : "",
    }));
  };

  const selectAccount = (accountId: string) =>
    setState((s) => ({ ...s, channelAccountId: accountId, meetingUrl: s.channelProviderId ? newLink(s.channelProviderId, accountId) : "" }));

  const regenerateLink = () =>
    setState((s) =>
      s.channelProviderId && s.channelAccountId ? { ...s, meetingUrl: newLink(s.channelProviderId, s.channelAccountId) } : s
    );

  const selectMode = (mode: SessionMode) => {
    setState((s) => {
      if (mode === "in-person") return { ...s, mode, channelProviderId: "", channelAccountId: "", meetingUrl: "", time: "" };
      const first = getBookableChannels()[0];
      const acc = first?.accounts[0];
      return {
        ...s,
        mode,
        locationId: "",
        time: "",
        channelProviderId: first?.providerId ?? "",
        channelAccountId: acc?.id ?? "",
        meetingUrl: first && acc ? newLink(first.providerId, acc.id) : "",
      };
    });
  };

  const selectService = (serviceId: string) => {
    const svc = getStoredServices().find((x) => String(x.id) === serviceId) ?? null;
    setState((s) => {
      const nextMode = resolveModeForService(svc, s.mode);
      const total = getServiceTotal(svc);
      return {
        ...s,
        serviceId,
        mode: nextMode,
        time: "",
        // keep the user's percentage once they touched it, else follow the service/org default
        advancePercent: advanceTouched.current ? s.advancePercent : getDefaultAdvancePercent(svc),
        advanceEnabled: total <= 0 ? false : s.advanceEnabled || Boolean(svc?.isPrepaid),
        // location may not offer this service
        locationId: s.locationId && svc?.locationIds?.length && !svc.locationIds.map(String).includes(s.locationId) ? "" : s.locationId,
        ...(nextMode === "in-person" ? { channelProviderId: "", channelAccountId: "", meetingUrl: "" } : {}),
      };
    });
    // single-mode services preselect their mode: also resolve channel for online
    const only = resolveModeForService(svc, "");
    if (only === "online") setTimeout(() => selectMode("online"), 0);
  };

  const setAdvancePercent = (n: number) => {
    advanceTouched.current = true;
    setState((s) => ({ ...s, advancePercent: n }));
  };

  /** Workflow switch: keep values for fields that exist in both workflows; warn before dropping the rest. */
  const requestWorkflowChange = (nextId: string) => {
    if (nextId === state.workflowId) return;
    const nextWf = workflows.find((w) => w.id === nextId);
    let nextFields: FieldDefinition[] = [];
    try {
      nextFields = getFieldsForOrg("appointment", activeOrganization as any, nextId).filter((f) => f.source === "custom");
    } catch {
      // ignore
    }
    const keep = new Set(nextFields.map((f) => f.key));
    const dropped = customFields.filter((f) => !keep.has(f.key) && state.customValues[f.key] !== undefined && state.customValues[f.key] !== "" && state.customValues[f.key] !== null);
    if (dropped.length > 0) {
      setPendingWorkflow({ id: nextId, discarded: dropped.map((f) => f.label) });
      return;
    }
    applyWorkflow(nextId, nextWf, keep);
  };

  const applyWorkflow = (nextId: string, nextWf = workflows.find((w) => w.id === nextId), keep?: Set<string>) => {
    setState((s) => {
      const nextKeys =
        keep ??
        new Set(
          (() => {
            try {
              return getFieldsForOrg("appointment", activeOrganization as any, nextId).map((f) => f.key);
            } catch {
              return [] as string[];
            }
          })()
        );
      const customValues: Record<string, any> = {};
      Object.entries(s.customValues).forEach(([k, v]) => {
        if (nextKeys.has(k)) customValues[k] = v;
      });
      return { ...s, workflowId: nextId, stageId: getInitialStage(nextWf)?.id || "", customValues };
    });
    setPendingWorkflow(null);
  };

  const saveDraft = () => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ state, savedAt: Date.now() }));
    } catch {
      // ignore
    }
  };

  return {
    state,
    patch,
    touch,
    touched,
    showAll,
    setShowAll,
    isDirty,
    // data
    workflows,
    workflow,
    stages,
    services,
    service,
    modeStates,
    locations,
    selectedLocation,
    channels,
    selectedChannel,
    staff,
    clients,
    client,
    customFields,
    slots,
    timezone,
    summary,
    // validation
    draft,
    errors,
    valid,
    firstError,
    visibleError,
    // actions
    selectService,
    selectMode,
    selectChannel,
    selectAccount,
    regenerateLink,
    setAdvancePercent,
    requestWorkflowChange,
    applyWorkflow,
    pendingWorkflow,
    cancelWorkflowChange: () => setPendingWorkflow(null),
    saveDraft,
    refresh: () => setRev((r) => r + 1),
  };
}

export function loadAppointmentDraft(): AppointmentFormState | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // drafts older than 24h are ignored
    if (!parsed?.state || Date.now() - (parsed.savedAt || 0) > 24 * 3600 * 1000) return null;
    return parsed.state as AppointmentFormState;
  } catch {
    return null;
  }
}

export function clearAppointmentDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}
