import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import { AlertTriangle, Check, Copy, ExternalLink, Link2, Lock, MapPin, Plus, RefreshCw, Video } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../ui/DrawerShell";
import DraggableOverviewSections, { type OverviewSection } from "../profile/DraggableOverviewSections";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import ActivityTab from "../activity/ActivityTab";
import { ChevronStageRibbon } from "../common/ChevronStageRibbon";
import BookingSelect, { type BookingSelectOption } from "./booking/BookingSelect";
import DateField from "./booking/DateField";
import VideoMeetingConfigDrawer from "../integrations/VideoMeetingConfigDrawer";
import ServiceDrawer from "../services/ServiceDrawer";
import { FieldInputRenderer } from "../fields/FieldInputRenderer";
import AppointmentDetailDrawer, { type AppointmentDetailDrawerProps } from "./AppointmentDetailDrawer";
import { useOrganization } from "../../context/OrganizationContext";
import { clearAppointmentDraft, useAppointmentForm, type AppointmentFormState } from "../../../hooks/useAppointmentForm";
import { appointmentService, getAppointmentChannelLabel, type Appointment } from "../../../lib/appointmentService";
import {
  PAYMENT_STATUS_LABEL,
  PAYMENT_STATUS_STYLE,
  buildPaymentRecord,
  createBookedAppointment,
  formatTimezoneLabel,
  getAppointmentWorkflows,
  getPaymentStatus,
  isValidPercent,
  modeToSessionType,
  toLegacyMeetingProvider,
} from "../../../lib/appointmentBooking";
import AppointmentPaymentSheet from "../payments/AppointmentPaymentSheet";
import { getSessionModeLabel } from "../../../lib/terminology";
import { fmtDate } from "../../../lib/dateFmt";
import { getVideoProvider } from "../../../lib/videoMeetingsStore";

export type AppointmentDrawerMode = "create" | "view" | "edit";

export interface AppointmentDrawerProps {
  isOpen: boolean;
  mode: AppointmentDrawerMode;
  onClose: () => void;
  /** Switch between view and edit without closing. */
  onModeChange?: (mode: AppointmentDrawerMode) => void;
  appointment?: Appointment | null;
  /** Workflow the user is already inside (Appointment Flow selector); pre-selected but changeable. */
  defaultWorkflowId?: string;
  /** Restores an unfinished draft (e.g. coming back from the Integrations page). */
  initialState?: AppointmentFormState | null;
  /** YYYY-MM-DD preselected date when creating (e.g. a clicked calendar day). */
  initialDate?: string;
  onSaved?: (appointment: Appointment, mode: "create" | "edit") => void;
  /** Props forwarded to the full detail experience (notes, documents, invoices, calls) in view mode. */
  detailProps?: Omit<AppointmentDetailDrawerProps, "isOpen" | "onClose" | "appointment" | "summarySlot" | "onEdit">;
}

const SECTION_IDS = ["workflow", "details", "place", "slots", "payment"];
const SECTION_ORDER_KEY = "mantra_appt_create_section_order";

const cardCls = "bg-surface rounded-2xl border border-line shadow-2xs";

function Section({ n, title, children, aside }: { n: number; title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className={`${cardCls} overflow-hidden`} aria-labelledby={`appt-sec-${n}`}>
      <div className="px-4 py-2.5 border-b border-line bg-surface-subtle flex items-center justify-between gap-2">
        <h3 id={`appt-sec-${n}`} className="m-0 text-xs font-bold uppercase tracking-wider text-fg-soft-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
          {n}. {title}
        </h3>
        {aside}
      </div>
      <div className="p-4 space-y-3.5">{children}</div>
    </section>
  );
}

function Row({ label, required, error, hint, htmlFor, fullWidth, children }: { label: string; required?: boolean; error?: string; hint?: string; htmlFor?: string; fullWidth?: boolean; children: React.ReactNode }) {
  return (
    <div className={`group rounded-lg p-2 hover:bg-surface-subtle/70 transition-all min-w-0 ${fullWidth ? "md:col-span-full" : ""}`}>
      <label htmlFor={htmlFor} className="text-[11px] font-semibold text-fg-tertiary uppercase tracking-wider flex items-center gap-1 mb-1.5">
        <span>{label}</span>
        {required && <span className="text-danger-fg-500 font-bold">*</span>}
      </label>
      <div className="min-w-0 space-y-1.5">
        {children}
        {hint && !error && <p className="m-0 text-[11px] text-fg-muted-alt2">{hint}</p>}
        {error && (
          <p className="m-0 text-[11px] text-danger-fg-600" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

const inputCls =
  "w-full h-[38px] px-3 rounded-xl border border-line bg-surface text-xs text-fg-soft-alt outline-none focus:border-brand focus-visible:ring-2 focus-visible:ring-brand placeholder:text-fg-muted-alt2";

// ─────────────────────────────────────────────────────────────────────────────
// Create / Edit form
// ─────────────────────────────────────────────────────────────────────────────

function AppointmentForm({
  isOpen,
  mode,
  appointment,
  defaultWorkflowId,
  initialState,
  initialDate,
  onClose,
  onSaved,
}: {
  isOpen: boolean;
  mode: "create" | "edit";
  appointment?: Appointment | null;
  defaultWorkflowId?: string;
  initialState?: AppointmentFormState | null;
  initialDate?: string;
  onClose: () => void;
  onSaved?: AppointmentDrawerProps["onSaved"];
}) {
  const navigate = useNavigate();
  const { activeOrganization } = useOrganization();
  const industry = activeOrganization.industryCategory;
  const f = useAppointmentForm({ isOpen, appointment: mode === "edit" ? appointment : null, defaultWorkflowId, initialState, initialDate });
  const { state, patch, touch } = f;

  const [configProvider, setConfigProvider] = useState<string | null>(null);
  const [showAddService, setShowAddService] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmLeave(null);
      setConfigProvider(null);
      setSaving(false);
    }
  }, [isOpen]);

  const advancePaid = Boolean(appointment?.payment?.advancePaidAt);
  const online = state.mode === "online";
  const free = f.summary.isFree && Boolean(f.service);
  const tzLabel = formatTimezoneLabel(f.timezone);

  // ── option lists ──
  const workflowOptions: BookingSelectOption[] = f.workflows.map((w) => ({ value: w.id, label: w.name, meta: `${w.stages.length} stages` }));
  const clientOptions: BookingSelectOption[] = f.clients.map((c: any) => ({
    value: String(c.id),
    label: c.name,
    meta: [c.email, c.phone ?? c.phoneNumber].filter(Boolean).join(" · ") || undefined,
  }));
  const staffOptions: BookingSelectOption[] = [
    { value: "", label: "No preference / Any available staff" },
    ...f.staff.map((m) => ({ value: String(m.id), label: m.name, meta: m.role })),
  ];
  const serviceOptions: BookingSelectOption[] = f.services.map((s) => ({
    value: String(s.id),
    label: s.name,
    meta: `${s.currency || "USD"} ${s.price} · ${s.duration} min`,
  }));
  if (f.service && !serviceOptions.some((o) => o.value === String(f.service!.id))) {
    serviceOptions.unshift({ value: String(f.service.id), label: f.service.name, meta: "Not bookable any more" });
  }
  const modeOptions: BookingSelectOption[] = f.modeStates.map((m) => ({
    value: m.mode,
    label: getSessionModeLabel(m.mode, industry),
    disabled: !m.enabled && Boolean(f.service),
    reason: m.reason,
  }));
  const locationOptions: BookingSelectOption[] = f.locations.map((l) => {
    const offered = !f.service?.locationIds?.length || f.service.locationIds.map(String).includes(l.id) || f.service.locationIds.includes(l.name);
    return { value: l.id, label: l.name, meta: l.address, disabled: !offered, reason: offered ? undefined : "Service not offered here" };
  });
  const channelOptions: BookingSelectOption[] = f.channels.map((c) => ({ value: c.providerId, label: c.name, meta: `${c.accounts.length} account${c.accounts.length === 1 ? "" : "s"}` }));
  const accountOptions: BookingSelectOption[] = (f.selectedChannel?.accounts ?? []).map((a) => ({
    value: a.id,
    label: a.displayName,
    meta: a.isDefault ? `${a.email} · Default` : a.email,
  }));

  // ── navigation with unsaved changes ──
  const leaveTo = (path: string) => {
    if (f.isDirty) setConfirmLeave(path);
    else {
      onClose();
      navigate(path);
    }
  };
  const confirmAndLeave = () => {
    if (!confirmLeave) return;
    f.saveDraft();
    toast.success("Draft saved. You can resume it when you come back.");
    const p = confirmLeave;
    setConfirmLeave(null);
    onClose();
    navigate(p);
  };

  const channelFooter = [
    { label: "Connect another channel", icon: <Plus className="w-3.5 h-3.5" aria-hidden="true" />, onClick: () => leaveTo("/integrations?category=video-meetings") },
  ];
  const accountFooter = f.state.channelProviderId
    ? [{ label: "Add account", icon: <Plus className="w-3.5 h-3.5" aria-hidden="true" />, onClick: () => setConfigProvider(f.state.channelProviderId) }]
    : [];

  // ── submit ──
  const submit = () => {
    if (!f.valid) {
      f.setShowAll(true);
      return;
    }
    setSaving(true);
    try {
      if (mode === "create") {
        const res = createBookedAppointment(f.draft);
        if (!res.ok || !res.appointment) {
          toast.error(res.error || "Could not book the appointment");
          setSaving(false);
          return;
        }
        if (Object.keys(state.customValues).length > 0) {
          try {
            localStorage.setItem(`mantra_appt_fields_${res.appointment.id}`, JSON.stringify(state.customValues));
          } catch {
            // ignore
          }
        }
        clearAppointmentDraft();
        toast.success(res.invoiceId ? `Appointment booked. Invoice ${res.invoiceId} created.` : "Appointment booked");
        onSaved?.(res.appointment, "create");
      } else if (appointment) {
        const saved = saveEdit(appointment, f);
        if (!saved) {
          setSaving(false);
          return;
        }
        toast.success("Appointment updated");
        onSaved?.(saved, "edit");
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const footer = (
    <div className="w-full flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="min-w-0 flex-1 basis-48 text-[11px]" aria-live="polite">
        {f.valid ? (
          <span className="text-success-fg-700-alt font-semibold inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5" aria-hidden="true" /> Ready to {mode === "create" ? "book" : "save"}
          </span>
        ) : (
          <button type="button" onClick={() => f.setShowAll(true)} className="text-left bg-transparent border-0 p-0 text-warning-fg-700 font-semibold cursor-pointer hover:underline">
            {f.firstError}. <span className="underline">What is missing?</span>
          </button>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0 ml-auto">
        <button type="button" onClick={onClose} className="h-9 px-4 rounded-xl border border-line-strong bg-surface text-fg-soft-alt text-xs font-semibold cursor-pointer hover:bg-surface-subtle">
          Cancel
        </button>
        <span title={f.valid ? undefined : f.firstError}>
          <button
            type="button"
            onClick={submit}
            disabled={!f.valid || saving}
            aria-disabled={!f.valid || saving}
            className="h-9 px-5 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand whitespace-nowrap"
          >
            {saving ? "Saving..." : mode === "create" ? "Book Appointment" : "Save changes"}
          </button>
        </span>
      </div>
    </div>
  );

  const slotHint = !f.service
    ? "Select a service above to view available time slots"
    : !state.mode
      ? "Choose a session mode to view available time slots"
      : state.mode === "in-person" && !f.selectedLocation
        ? "Choose a location to view available time slots"
        : !state.date
          ? "Pick a date to view available time slots"
          : f.slots.length === 0
            ? "No time slots on this date. Try another date."
            : "";

  // Section cards use the same draggable section model as the appointment detail drawer.
  const [sectionOrder, setSectionOrder] = useState<string[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(SECTION_ORDER_KEY) || "[]");
      return Array.isArray(raw) ? raw.filter((id: string) => SECTION_IDS.includes(id)) : [];
    } catch {
      return [];
    }
  });
  const sections = useMemo<OverviewSection[]>(() => {
    const titles: Record<string, string> = { workflow: "Workflow", details: "Appointment details", place: online ? "Channel" : "Location", slots: "Date and slots", payment: "Payment" };
    const base = SECTION_IDS.map((id) => ({
      id,
      title: titles[id],
      iconName: "calendar" as const,
      isCustom: true,
      fieldKeys: [] as string[],
      module: "appointment" as const,
      source: "system" as const,
      permissions: { canEdit: false, canHide: false, canAddFields: false } as any,
    }));
    const ordered = [...sectionOrder.filter((id) => SECTION_IDS.includes(id)), ...SECTION_IDS.filter((id) => !sectionOrder.includes(id))];
    return ordered.map((id, i) => {
      const sec = base.find((x) => x.id === id)!;
      return { ...sec, title: `${i + 1}. ${sec.title}` };
    });
  }, [sectionOrder, online]);

  const selectedClient = useMemo(
    () => f.clients.find((c: any) => String(c.id) === String(state.clientId)) as any,
    [f.clients, state.clientId]
  );

  const fieldGridCls = isActivityCollapsed
    ? "grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-1.5 items-start"
    : "grid grid-cols-1 gap-y-1.5 items-start";

  const renderSection = (section: OverviewSection) => {
    switch (section.id) {
      case "workflow":
        return (
          <div className={fieldGridCls}>
          <Row label="Workflow" required htmlFor="appt-workflow" error={f.visibleError("workflow")} fullWidth={f.customFields.length === 0}>
            <BookingSelect
              id="appt-workflow"
              label="Workflow"
              value={state.workflowId}
              options={workflowOptions}
              onChange={f.requestWorkflowChange}
              invalid={Boolean(f.visibleError("workflow"))}
              required
            />
          </Row>
          {f.pendingWorkflow && (
            <div className="md:col-span-full rounded-xl border border-warning-200 bg-warning-50 p-3 text-xs text-warning-fg-900 space-y-2" role="alertdialog" aria-label="Confirm workflow switch">
              <p className="m-0 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Switching workflow will discard values for fields that do not exist in it: <strong>{f.pendingWorkflow.discarded.join(", ")}</strong>.
                </span>
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => f.applyWorkflow(f.pendingWorkflow!.id)} className="h-8 px-3 rounded-lg bg-warning-600 text-fg-on-emphasis text-xs font-semibold cursor-pointer">
                  Discard and switch
                </button>
                <button type="button" onClick={f.cancelWorkflowChange} className="h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold cursor-pointer">
                  Keep current workflow
                </button>
              </div>
            </div>
          )}
          {f.customFields.length > 0 && (
            <div className="md:col-span-full space-y-2 pt-1">
              <div className="px-2 text-[11px] font-semibold text-fg-muted-alt2 uppercase tracking-wider">Fields for this workflow</div>
              <div className={fieldGridCls}>
                {f.customFields.map((field) => (
                  <div key={field.key} className="group rounded-lg p-2 hover:bg-surface-subtle/70 transition-all min-w-0">
                    <div className="text-[11px] font-semibold text-fg-tertiary uppercase tracking-wider flex items-center gap-1 mb-1.5">
                      <span>{field.label}</span>
                      {field.required && <span className="text-danger-fg-500 font-bold">*</span>}
                    </div>
                    <FieldInputRenderer field={field} value={state.customValues[field.key]} onChange={(v: any) => patch({ customValues: { ...state.customValues, [field.key]: v } })} />
                  </div>
                ))}
              </div>
            </div>
          )}
          </div>
        );
      case "details":
        return (
          <div className={fieldGridCls}>
          <Row label="Title" required htmlFor="appt-title" error={f.visibleError("title")}>
            <input
              id="appt-title"
              value={state.title}
              onChange={(e) => patch({ title: e.target.value })}
              onBlur={() => touch("title")}
              aria-invalid={Boolean(f.visibleError("title")) || undefined}
              placeholder="e.g. Initial consultation"
              className={inputCls}
            />
          </Row>
          <Row label="Client" required htmlFor="appt-client" error={f.visibleError("client")}>
            <BookingSelect
              id="appt-client"
              label="Client"
              value={state.clientId}
              options={clientOptions}
              placeholder="Search and select a client"
              searchable
              onChange={(v) => patch({ clientId: v })}
              onBlur={() => touch("client")}
              invalid={Boolean(f.visibleError("client"))}
              required
              emptyText="No clients found"
            />
          </Row>
          <Row label="Team member" htmlFor="appt-staff" hint="Leave as 'No preference' to book any available staff.">
            <BookingSelect id="appt-staff" label="Team member" value={state.employeeId} options={staffOptions} onChange={(v) => patch({ employeeId: v, time: "" })} searchable={f.staff.length > 6} />
          </Row>
          <Row label="Service" required htmlFor="appt-service" error={f.visibleError("service")}>
            <BookingSelect
              id="appt-service"
              label="Service"
              value={state.serviceId}
              options={serviceOptions}
              placeholder="Select a service"
              onChange={f.selectService}
              onBlur={() => touch("service")}
              invalid={Boolean(f.visibleError("service"))}
              required
              emptyText="No bookable services yet"
              footerActions={[{ label: "Add new service", icon: <Plus className="w-3.5 h-3.5" aria-hidden="true" />, onClick: () => setShowAddService(true) }]}
            />
          </Row>
          <Row
            label="Session mode"
            required
            htmlFor="appt-mode"
            error={f.visibleError("mode")}
            hint={f.service && f.modeStates.filter((m) => m.enabled).length === 1 ? "This service is offered in one mode only, so it was selected for you." : undefined}
          >
            <BookingSelect
              id="appt-mode"
              label="Session mode"
              value={state.mode}
              options={modeOptions}
              placeholder="Select a session mode"
              disabled={!f.service}
              disabledHint="Select a service first"
              onChange={(v) => f.selectMode(v as any)}
              onBlur={() => touch("mode")}
              invalid={Boolean(f.visibleError("mode"))}
              required
            />
          </Row>
          <Row label="Description" htmlFor="appt-desc" fullWidth>
            <textarea
              id="appt-desc"
              value={state.description}
              onChange={(e) => patch({ description: e.target.value })}
              rows={2}
              placeholder="Optional notes for the team"
              className={`${inputCls} h-auto py-2 resize-y`}
            />
          </Row>
          </div>
        );
      case "place":
        return (
          <div className={fieldGridCls}>
          {!state.mode && <p className="md:col-span-full m-0 px-2 text-xs text-fg-muted-alt2">Choose a session mode to set the {`location or video channel`}.</p>}

          {state.mode === "in-person" && (
            <Row label="Location" required htmlFor="appt-location" error={f.visibleError("location")} fullWidth>
              <BookingSelect
                id="appt-location"
                label="Location"
                value={state.locationId}
                options={locationOptions}
                placeholder="Select a location"
                onChange={(v) => patch({ locationId: v, time: "" })}
                onBlur={() => touch("location")}
                invalid={Boolean(f.visibleError("location"))}
                required
                emptyText="No locations saved yet"
                footerActions={[{ label: "Add location", icon: <MapPin className="w-3.5 h-3.5" aria-hidden="true" />, onClick: () => leaveTo("/settings/organization") }]}
              />
              {f.locations.length === 0 && <p className="m-0 mt-1 text-[11px] text-fg-muted-alt2">Add a location in Settings to book in-person visits.</p>}
            </Row>
          )}

          {online && f.channels.length === 0 && (
            <div className="md:col-span-full border-[1.5px] border-dashed border-line-strong rounded-xl p-5 text-center bg-surface-subtle flex flex-col items-center gap-2">
              <Video className="w-5 h-5 text-fg-muted-alt2" aria-hidden="true" />
              <div className="text-xs font-semibold text-fg-soft-alt">No video channel connected</div>
              <p className="m-0 text-[11px] text-fg-muted-alt2 max-w-xs">Connect Zoom, Google Meet, Teams or another channel before booking an online appointment.</p>
              <button
                type="button"
                onClick={() => leaveTo("/integrations?category=video-meetings")}
                className="h-8 px-4 rounded-lg bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer"
              >
                Connect a channel
              </button>
              {f.visibleError("channel") && <p className="m-0 text-[11px] text-danger-fg-600">{f.visibleError("channel")}</p>}
            </div>
          )}

          {online && f.channels.length > 0 && (
            <>
              <Row label="Channel" required htmlFor="appt-channel" error={f.visibleError("channel")}>
                <BookingSelect
                  id="appt-channel"
                  label="Channel"
                  value={state.channelProviderId}
                  options={channelOptions}
                  placeholder="Select a channel"
                  onChange={(v) => f.selectChannel(v)}
                  onBlur={() => touch("channel")}
                  invalid={Boolean(f.visibleError("channel"))}
                  required
                  footerActions={channelFooter}
                />
              </Row>
              <Row label="Connected account" required htmlFor="appt-account" error={f.visibleError("account")}>
                <BookingSelect
                  id="appt-account"
                  label="Connected account"
                  value={state.channelAccountId}
                  options={accountOptions}
                  placeholder="Select an account"
                  disabled={!state.channelProviderId}
                  disabledHint="Select a channel first"
                  onChange={f.selectAccount}
                  onBlur={() => touch("account")}
                  invalid={Boolean(f.visibleError("account"))}
                  required
                  footerActions={accountFooter}
                />
              </Row>
              {state.meetingUrl && (
                <div className="md:col-span-full rounded-xl border border-line bg-surface-subtle p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-fg-muted-alt2 inline-flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" /> Meeting link preview
                    </span>
                    <span className="text-[11px] text-fg-muted-alt2">{getVideoProvider(state.channelProviderId)?.name}</span>
                  </div>
                  <div className="text-xs font-mono text-fg-soft-alt break-all bg-surface border border-line rounded-lg px-2.5 py-2" data-testid="meeting-link">
                    {state.meetingUrl}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(state.meetingUrl);
                        } catch {
                          // ignore
                        }
                        setCopied(true);
                        toast.success("Link copied");
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="h-8 px-3 rounded-lg border border-line-strong bg-surface text-xs font-semibold text-fg-soft-alt hover:bg-surface-muted cursor-pointer inline-flex items-center gap-1.5"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={f.regenerateLink}
                      className="h-8 px-3 rounded-lg border border-line-strong bg-surface text-xs font-semibold text-fg-soft-alt hover:bg-surface-muted cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                    </button>
                  </div>
                  <p className="m-0 text-[11px] text-fg-muted-alt2">The link is created when you book. It is added to reminders and the client portal.</p>
                </div>
              )}
            </>
          )}
          </div>
        );
      case "slots":
        return (
          <div className="space-y-3">
          <p className="m-0 px-2 text-[11px] text-fg-muted-alt2">Times in {tzLabel}</p>
          <Row label="Date" required error={f.visibleError("date")}>
            <DateField label="Date" value={state.date} min={mode === "create" ? new Date().toISOString().slice(0, 10) : undefined} onChange={(d) => patch({ date: d, time: "" })} onBlur={() => touch("date")} invalid={Boolean(f.visibleError("date"))} />
          </Row>
          <div className="p-2 space-y-1.5">
            <div className="text-[11px] font-semibold text-fg-tertiary uppercase tracking-wider flex items-center gap-1">
              <span>Time slot</span>
              <span className="text-danger-fg-500 font-bold">*</span>
            </div>
            {slotHint ? (
              <div className="rounded-xl border border-dashed border-line-strong bg-surface-subtle px-3 py-4 text-center text-xs text-fg-muted-alt2" role="status">
                {slotHint}
              </div>
            ) : (
              <div role="group" aria-label="Available time slots" className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
                {f.slots.map((s) => {
                  const sel = state.time === s.timeStr;
                  return (
                    <button
                      key={s.timeStr}
                      type="button"
                      disabled={s.isFull && !sel}
                      aria-pressed={sel}
                      aria-label={`${s.label12}${s.isFull ? ", unavailable" : ""}`}
                      title={s.isFull ? "Unavailable" : undefined}
                      onClick={() => {
                        patch({ time: s.timeStr });
                        touch("slot");
                      }}
                      className={`h-9 rounded-lg border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                        sel ? "bg-emphasis-soft-alt3 border-emphasis-soft-alt3 text-fg-on-emphasis" : s.isFull ? "bg-surface-muted border-line text-fg-subtle line-through cursor-not-allowed" : "bg-surface border-line text-fg-soft-alt hover:border-brand cursor-pointer"
                      }`}
                    >
                      {s.label12}
                    </button>
                  );
                })}
              </div>
            )}
            {f.visibleError("slot") && (
              <p className="m-0 text-[11px] text-danger-fg-600" role="alert">
                {f.visibleError("slot")}
              </p>
            )}
          </div>
          </div>
        );
      case "payment":
        return (
          <div className="space-y-3.5">
          {!f.service ? (
            <p className="m-0 text-xs text-fg-muted-alt2">Select a service to see payment options.</p>
          ) : free ? (
            <p className="m-0 text-xs text-fg-soft-alt font-medium">No payment required. This service is free.</p>
          ) : (
            <>
              {advancePaid && (
                <div className="rounded-lg bg-success-50 text-success-fg-800 text-xs px-3 py-2 flex items-center gap-2" role="status">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> The advance has been paid, so payment settings are locked.
                </div>
              )}
              <label className={`flex items-center justify-between gap-3 ${advancePaid ? "opacity-60" : "cursor-pointer"}`}>
                <span>
                  <span className="block text-xs font-semibold text-fg-soft-alt">Advance payment</span>
                  <span className="block text-[11px] text-fg-muted-alt2">Collect part of the fee before the session</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.advanceEnabled}
                  aria-label="Advance payment"
                  disabled={advancePaid}
                  onClick={() => patch({ advanceEnabled: !state.advanceEnabled })}
                  className={`relative w-10 h-6 rounded-full transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed ${state.advanceEnabled ? "bg-emphasis-soft-alt3" : "bg-surface-stronger"}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-surface shadow transition-transform ${state.advanceEnabled ? "translate-x-4" : ""}`} />
                </button>
              </label>

              {state.advanceEnabled ? (
                <div className="space-y-3">
                  <Row label="Advance percentage" required htmlFor="appt-adv" error={f.visibleError("advancePercent") ?? (!isValidPercent(state.advancePercent) ? "Enter a percentage between 1 and 100" : undefined)}>
                    <div className="flex items-center gap-2 max-w-[160px]">
                      <input
                        id="appt-adv"
                        type="number"
                        min={1}
                        max={100}
                        step={1}
                        inputMode="numeric"
                        disabled={advancePaid}
                        value={Number.isFinite(state.advancePercent) ? state.advancePercent : ""}
                        onChange={(e) => f.setAdvancePercent(e.target.value === "" ? NaN : Number(e.target.value))}
                        onBlur={() => touch("advancePercent")}
                        aria-invalid={!isValidPercent(state.advancePercent) || undefined}
                        className={inputCls}
                      />
                      <span className="text-xs text-fg-muted-alt2">%</span>
                    </div>
                  </Row>
                  <dl className="m-0 rounded-xl border border-line bg-surface-subtle divide-y divide-line text-xs" aria-label="Payment summary">
                    {[
                      ["Service price", fmtMoney(f.summary.total, f.summary.currency)],
                      [`Advance (${isValidPercent(state.advancePercent) ? state.advancePercent : "-"}%)`, fmtMoney(f.summary.advanceAmount, f.summary.currency)],
                      ["Balance due", fmtMoney(f.summary.balanceDue, f.summary.currency)],
                    ].map(([k, v], i) => (
                      <div key={k} className={`flex justify-between px-3 py-2 ${i === 1 ? "font-semibold text-fg-soft-alt" : "text-fg-tertiary-alt2"}`}>
                        <dt>{k}</dt>
                        <dd className="m-0 tabular-nums">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {online && (
                    <label className="flex items-start gap-2 text-xs text-fg-soft-alt cursor-pointer">
                      <input type="checkbox" checked={state.gateJoinLink} disabled={advancePaid} onChange={(e) => patch({ gateJoinLink: e.target.checked })} className="mt-0.5 accent-[var(--color-brand,#1456f0)]" />
                      <span>
                        Gate join link until advance is paid
                        <span className="block text-[11px] text-fg-muted-alt2">The client sees "Pay advance to unlock the link" until the advance is paid.</span>
                      </span>
                    </label>
                  )}
                </div>
              ) : (
                <p className="m-0 text-xs text-fg-muted-alt2">
                  Payment of <strong className="text-fg-soft-alt">{fmtMoney(f.summary.total, f.summary.currency)}</strong> will be collected after the visit.
                </p>
              )}
            </>
          )}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title={mode === "create" ? "New appointment" : "Edit appointment"}
        width="max-w-[min(1150px,68vw)] min-w-[780px]"
        zIndex={700}
        customHeader={
          <div className="shrink-0">
            <div className="bg-surface-subtle-alt px-7 pt-5 pb-3 pr-14">
              <h1 className="m-0 text-[17px] font-bold text-fg tracking-tight truncate leading-snug" style={{ fontFamily: "Outfit, sans-serif" }}>
                {mode === "create" ? state.title.trim() || "New appointment" : appointment?.title || "Edit appointment"}
              </h1>
              <p className="m-0 text-xs text-fg-subtle mt-0.5 truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                {mode === "create" ? "ID is created when you book" : `#${appointment?.id}`}
                {f.workflow ? ` · ${f.workflow.name}` : ""}
              </p>
            </div>
            {f.workflow && f.workflow.stages?.length > 0 && (
              <div className="px-7 py-2 bg-surface-subtle-alt">
                <ChevronStageRibbon
                  stages={f.workflow.stages.map((st: any) => ({ id: st.id, name: st.name, color: st.color, isFinalStage: st.isFinalStage || st.isFinal, isFinal: st.isFinal || st.isFinalStage, systemCategory: st.systemCategory, stageCategory: st.stageCategory, stagePosition: st.stagePosition }))}
                  activeStageId={state.stageId || f.workflow.stages[0]?.id}
                  activeStageName={f.workflow.stages.find((st: any) => st.id === state.stageId)?.name || f.workflow.stages[0]?.name}
                  onStageClick={() => {}}
                  showAddButton={false}
                />
              </div>
            )}
            <div className="bg-surface-subtle-alt px-7 flex border-b border-line-subtle">
              <span className="py-3 text-[13px] text-brand-fg font-semibold relative" style={{ fontFamily: "Outfit, sans-serif" }}>
                Overview
                <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
              </span>
            </div>
          </div>
        }
        bodyClassName="p-6 bg-surface-subtle"
        footer={footer}
      >
        {confirmLeave && (
          <div className="rounded-xl border border-warning-200 bg-warning-50 p-3 text-xs text-warning-fg-900 space-y-2" role="alertdialog" aria-label="Leave and keep draft">
            <p className="m-0">You have unsaved changes. We will keep them as a draft so you can come back and finish this appointment.</p>
            <div className="flex gap-2">
              <button type="button" onClick={confirmAndLeave} className="h-8 px-3 rounded-lg bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer">
                Save draft and continue
              </button>
              <button type="button" onClick={() => setConfirmLeave(null)} className="h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold cursor-pointer">
                Stay here
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-6 items-start relative">
          <motion.div
            layout
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 min-w-0 space-y-5 w-full"
          >
            <DraggableOverviewSections
              mode="service"
              sections={sections}
              onSectionsChange={(next) => {
                const order = next.map((x) => x.id).filter((id) => SECTION_IDS.includes(id));
                try { localStorage.setItem(SECTION_ORDER_KEY, JSON.stringify(order)); } catch {}
                setSectionOrder(order);
              }}
              fieldValues={{}}
              onFieldValueChange={() => {}}
              renderCustomSection={renderSection}
              columns={isActivityCollapsed ? 2 : 1}
            />
          </motion.div>

          <ActivitySidebarShell
            isCollapsed={isActivityCollapsed}
            onCollapsedChange={setIsActivityCollapsed}
            activities={[]}
            clientId={state.clientId || undefined}
            clientName={selectedClient?.name}
            clientEmail={selectedClient?.email}
            clientPhone={selectedClient?.phone ?? selectedClient?.phoneNumber}
            appointmentId={appointment?.id ? String(appointment.id) : undefined}
            processId={f.workflow?.id}
            processName={f.workflow?.name}
            exportFilenamePrefix={selectedClient?.name || state.title || "appointment"}
            motionKeyPrefix="appointment-booking"
          >
            <div className="w-full min-w-[360px] bg-surface rounded-xl border border-line p-5 shadow-xs">
              <ActivityTab
                activity={[]}
                clientId={state.clientId || undefined}
                clientName={selectedClient?.name}
                clientEmail={selectedClient?.email}
                clientPhone={selectedClient?.phone ?? selectedClient?.phoneNumber}
                appointmentId={appointment?.id ? String(appointment.id) : undefined}
                processId={f.workflow?.id}
                processName={f.workflow?.name}
                onCloseParentDrawer={onClose}
                hideActivityCards
              />
            </div>
          </ActivitySidebarShell>
        </div>
      </DrawerShell>

      {/* Stacked: add a video account without leaving the appointment */}
      <VideoMeetingConfigDrawer
        isOpen={Boolean(configProvider)}
        providerId={configProvider}
        startAdding
        zIndex={800}
        onClose={() => setConfigProvider(null)}
        onAccountAdded={(acc) => {
          f.refresh();
          setTimeout(() => f.selectChannel(acc.providerId, acc.id), 0);
        }}
      />

      <ServiceDrawer
        isOpen={showAddService}
        mode="add"
        zIndex={800}
        initialAvailableForAppointment
        onClose={() => setShowAddService(false)}
        onSaved={(svc) => {
          f.refresh();
          setTimeout(() => f.selectService(String(svc.id)), 0);
        }}
      />
    </>
  );
}

function fmtMoney(n: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD", maximumFractionDigits: 2 }).format(n || 0);
  } catch {
    return `${currency} ${(n || 0).toFixed(2)}`;
  }
}

/** Persist edits: reschedule if the slot moved, move stage if changed, patch the rest. */
function saveEdit(apt: Appointment, f: ReturnType<typeof useAppointmentForm>): Appointment | null {
  const { state, draft, service } = f;
  try {
    let current: Appointment = apt;
    if (apt.date !== state.date || apt.time !== state.time) {
      current = appointmentService.rescheduleAppointment(apt.id, state.date, state.time, state.notes) ?? current;
    }
    const keepPayment = Boolean(apt.payment?.advancePaidAt);
    const payment = keepPayment
      ? apt.payment
      : buildPaymentRecord(service, { advanceEnabled: state.advanceEnabled, percent: state.advancePercent, gateJoinLink: state.gateJoinLink });
    const online = state.mode === "online";
    const patch: Partial<Appointment> = {
      title: state.title.trim(),
      description: state.description.trim() || undefined,
      employeeId: state.employeeId === "" ? "" : state.employeeId,
      serviceId: service?.id ?? apt.serviceId,
      serviceName: service?.name ?? apt.serviceName,
      sessionType: modeToSessionType(state.mode as any),
      location: online ? "Online" : f.selectedLocation?.name ?? apt.location,
      locationId: online ? undefined : state.locationId,
      meetingProvider: online ? toLegacyMeetingProvider(state.channelProviderId) : undefined,
      meetingUrl: online ? state.meetingUrl : undefined,
      channelProviderId: online ? state.channelProviderId : undefined,
      channelAccountId: online ? state.channelAccountId : undefined,
      timezone: draft.timezone,
      payment,
      processId: state.workflowId || apt.processId,
    };
    const updated = appointmentService.updateAppointment(apt.id, patch) ?? current;
    if (state.stageId && state.stageId !== (apt.currentStageId || apt.stageId)) {
      try {
        appointmentService.moveToStage(apt.id, state.stageId, { type: "manual", processId: state.workflowId });
      } catch (e) {
        console.warn(e);
      }
    }
    if (Object.keys(state.customValues).length > 0) {
      try {
        localStorage.setItem(`mantra_appt_fields_${apt.id}`, JSON.stringify(state.customValues));
      } catch {
        // ignore
      }
    }
    return appointmentService.getAppointmentById(apt.id) ?? updated;
  } catch (e: any) {
    toast.error(e?.message || "Could not save changes");
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// View: the same five sections, read-only. Embedded as the Overview summary of the detail drawer.
// ─────────────────────────────────────────────────────────────────────────────

function Read({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-3 text-xs">
      <dt className="text-fg-muted-alt2 font-medium">{label}</dt>
      <dd className="m-0 text-fg-soft-alt font-medium min-w-0 break-words">{children || <span className="text-fg-subtle">Not set</span>}</dd>
    </div>
  );
}

export function AppointmentSummary({
  appointment,
  onPayAdvance,
  onEdit,
}: {
  appointment: Appointment;
  onPayAdvance?: (apt: Appointment) => void;
  onEdit?: () => void;
}) {
  const { activeOrganization } = useOrganization();
  const industry = activeOrganization.industryCategory;
  const [paySheet, setPaySheet] = useState<"advance" | "balance" | null>(null);
  const online = appointment.sessionType === "video";
  const payStatus = getPaymentStatus(appointment);
  const pay = appointment.payment;
  const wf = useMemo(() => getAppointmentWorkflows().find((p) => p.id === appointment.processId), [appointment.processId]);

  return (
    <div className="space-y-4" aria-label="Appointment summary">
      <Section
        n={1}
        title="Workflow"
        aside={onEdit && <button type="button" onClick={onEdit} className="h-7 px-3 rounded-lg border border-line-strong bg-surface text-[11px] font-semibold text-fg-soft-alt hover:bg-surface-muted cursor-pointer">Edit</button>}
      >
        <dl className="m-0 space-y-2">
          <Read label="Workflow">{wf?.name || appointment.processId}</Read>
          <Read label="Stage">{appointment.statusLabel}</Read>
        </dl>
      </Section>
      <Section n={2} title="Appointment details">
        <dl className="m-0 space-y-2">
          <Read label="Title">{appointment.title}</Read>
          <Read label="Description">{appointment.description}</Read>
          <Read label="Client">{appointment.clientName}</Read>
          <Read label="Team member">{appointment.employeeName || (appointment.employeeId === "" ? "No preference / Any available staff" : String(appointment.employeeId))}</Read>
          <Read label="Service">{appointment.serviceName}</Read>
          <Read label="Session mode">{getSessionModeLabel(online ? "online" : "in-person", industry)}</Read>
        </dl>
      </Section>
      <Section n={3} title={online ? "Channel" : "Location"}>
        {online ? (
          <dl className="m-0 space-y-2">
            <Read label="Channel">{getAppointmentChannelLabel(appointment)}</Read>
            <Read label="Meeting link">
              {appointment.meetingUrl ? (
                <span className="inline-flex items-center gap-2 flex-wrap">
                  <a href={appointment.meetingUrl} target="_blank" rel="noopener noreferrer" className="text-brand-fg hover:underline break-all inline-flex items-center gap-1">
                    {appointment.meetingUrl} <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(appointment.meetingUrl!);
                      toast.success("Link copied");
                    }}
                    className="h-6 px-2 rounded-md border border-line text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" /> Copy
                  </button>
                </span>
              ) : null}
            </Read>
          </dl>
        ) : (
          <dl className="m-0 space-y-2">
            <Read label="Location">{appointment.location}</Read>
            {appointment.roomNumber && <Read label="Room">{appointment.roomNumber}</Read>}
          </dl>
        )}
      </Section>
      <Section n={4} title="Date and slots">
        <dl className="m-0 space-y-2">
          <Read label="Date">{fmtDate(appointment.date)}</Read>
          <Read label="Time">{appointment.time ? `${appointment.time} (${appointment.duration} min)` : ""}</Read>
          <Read label="Time zone">{appointment.timezone ? formatTimezoneLabel(appointment.timezone) : ""}</Read>
        </dl>
      </Section>
      <Section n={5} title="Payment">
        {!pay || pay.total <= 0 ? (
          <p className="m-0 text-xs text-fg-muted-alt2">No payment required.</p>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${PAYMENT_STATUS_STYLE[payStatus]}`}>{PAYMENT_STATUS_LABEL[payStatus]}</span>
              {pay.advanceEnabled && <span className="text-[11px] text-fg-muted-alt2">Advance {pay.percent}%</span>}
            </div>
            <dl className="m-0 space-y-2">
              <Read label="Service price">{fmtMoney(pay.total, pay.currency)}</Read>
              {pay.advanceEnabled && <Read label="Advance">{fmtMoney(pay.advanceAmount, pay.currency)}</Read>}
              <Read label="Balance due">{fmtMoney(pay.status === "paid" ? 0 : pay.balanceDue, pay.currency)}</Read>
            </dl>
            {(payStatus === "advance_due" || payStatus === "balance_due") && (
              <button type="button" onClick={() => setPaySheet(payStatus === "advance_due" ? "advance" : "balance")} className="h-8 px-4 rounded-lg bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer">
                {payStatus === "advance_due" ? "Collect advance" : "Collect balance"}
              </button>
            )}
            {paySheet && (
              <AppointmentPaymentSheet
                appointment={appointment}
                kind={paySheet}
                staff
                onClose={() => setPaySheet(null)}
                onPaid={(apt) => onPayAdvance?.(apt)}
              />
            )}
          </div>
        )}
      </Section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// The shared drawer: create | view | edit
// ─────────────────────────────────────────────────────────────────────────────

export default function AppointmentDrawer(props: AppointmentDrawerProps) {
  const { isOpen, mode, onClose, onModeChange, appointment, defaultWorkflowId, initialState, initialDate, onSaved, detailProps } = props;

  if (mode === "view") {
    return (
      <AppointmentDetailDrawer
        {...(detailProps as any)}
        isOpen={isOpen && Boolean(appointment)}
        onClose={onClose}
        appointment={appointment}
        onEdit={() => onModeChange?.("edit")}
        summarySlot={(apt: Appointment) => <AppointmentSummary appointment={apt} onEdit={() => onModeChange?.("edit")} onPayAdvance={(u) => detailProps?.onUpdateAppointment?.(u)} />}
      />
    );
  }

  return (
    <AppointmentForm
      isOpen={isOpen}
      mode={mode}
      appointment={appointment}
      defaultWorkflowId={defaultWorkflowId}
      initialState={initialState}
      initialDate={initialDate}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
