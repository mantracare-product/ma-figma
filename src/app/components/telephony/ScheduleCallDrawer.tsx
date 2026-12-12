import React, { useEffect, useState } from "react";
import {
  CalendarClock,
  X,
  User,
  Search,
  Phone,
  MessageSquare,
  GitBranch,
  Clock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Bot,
} from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { HowItWorksButton } from "../help/HowItWorksModal";
import UpgradeFeatureDrawer from "../billing/UpgradeFeatureDrawer";
import PremiumSelect from "../ui/PremiumSelect";

export interface ScheduleCallClientOption {
  id: string;
  name: string;
  email: string;
  phone: string;
  countryCode: string;
  countryFlag: string;
  country: string;
  status: string;
  processes: string[];
}

export interface ScheduleCallFormValues {
  client: ScheduleCallClientOption | null;
  clientSearch: string;
  process: string;
  stage: string;
  calendarMonth: Date;
  selectedDate: Date | null;
  hour: number;
  minute: number;
  /** Used when allowMultipleClients is true. */
  clients?: ScheduleCallClientOption[];
  /** Selected call agent (single). Used when `agents` is passed. */
  agentId?: string;
}

export interface ScheduleCallAgentOption {
  id: string;
  name: string;
  /** Only outbound agents can be scheduled; inbound agents are never listed. */
  direction?: "inbound" | "outbound";
}

export interface ScheduleCallDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: "schedule" | "reschedule";
  values: ScheduleCallFormValues;
  onChange: (patch: Partial<ScheduleCallFormValues>) => void;
  onSave: () => void;
  isSaving: boolean;
  clients: ScheduleCallClientOption[];
  processStagesMap: Record<string, string[]>;
  lockedClient?: ScheduleCallClientOption;
  /** Allow picking several clients (one scheduled call is created per client). */
  allowMultipleClients?: boolean;
  /** Call agents to choose from (single selection). */
  agents?: ScheduleCallAgentOption[];
}

export default function ScheduleCallDrawer({
  isOpen,
  onClose,
  mode = "schedule",
  values,
  onChange,
  onSave,
  isSaving,
  clients,
  processStagesMap,
  lockedClient,
  allowMultipleClients = false,
  agents,
}: ScheduleCallDrawerProps) {
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  // lockedClient auto-fill behavior
  useEffect(() => {
    if (isOpen && lockedClient && !values.client) {
      onChange({ client: lockedClient });
    }
  }, [isOpen, lockedClient]);

  if (!isOpen) return null;

  const selectedClients = values.clients || [];
  const filteredClients = clients.filter(
    (c) =>
      values.clientSearch.trim().length > 0 &&
      !(allowMultipleClients && selectedClients.some((sc) => sc.id === c.id)) &&
      (c.name.toLowerCase().includes(values.clientSearch.toLowerCase()) ||
        c.email.toLowerCase().includes(values.clientSearch.toLowerCase()) ||
        c.phone.includes(values.clientSearch))
  );

  const getDaysInMonth = (year: number, month: number) =>
    new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) =>
    new Date(year, month, 1).getDay();

  const calendarMonth = values.calendarMonth || new Date();
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const handlePrevMonth = () => {
    onChange({ calendarMonth: new Date(year, month - 1, 1) });
  };

  const handleNextMonth = () => {
    onChange({ calendarMonth: new Date(year, month + 1, 1) });
  };

  const handleAddClient = (client: ScheduleCallClientOption) => {
    const next = [...selectedClients, client];
    const first = next[0];
    const defaultProcess = values.process || first.processes[0] || "";
    const defaultStage =
      values.stage ||
      (defaultProcess && processStagesMap[defaultProcess] ? processStagesMap[defaultProcess][0] : "");
    onChange({ clients: next, client: first, clientSearch: "", process: defaultProcess, stage: defaultStage });
  };

  const handleRemoveClient = (clientId: string) => {
    const next = selectedClients.filter((c) => c.id !== clientId);
    onChange({
      clients: next,
      client: next[0] || null,
      ...(next.length === 0 ? { process: "", stage: "" } : {}),
    });
  };

  const hasClient = allowMultipleClients ? selectedClients.length > 0 : Boolean(values.client);
  const needsAgent = Boolean(agents);

  const handleSelectClient = (client: ScheduleCallClientOption) => {
    const defaultProcess = client.processes[0] || "";
    const defaultStage =
      defaultProcess && processStagesMap[defaultProcess]
        ? processStagesMap[defaultProcess][0]
        : "";
    onChange({
      client,
      clientSearch: "",
      process: defaultProcess,
      stage: defaultStage,
    });
  };

  const handleProcessChange = (proc: string) => {
    const stages = processStagesMap[proc] || [];
    onChange({
      process: proc,
      stage: stages[0] || "",
    });
  };

  const title = mode === "reschedule" ? "Reschedule Call" : "Schedule Call";
  const saveButtonLabel = isSaving
    ? mode === "reschedule"
      ? "Rescheduling..."
      : "Scheduling..."
    : mode === "reschedule"
    ? "Reschedule"
    : "Schedule";

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        icon={<CalendarClock className="w-4 h-4" />}
        width="max-w-[540px]"
        headerRight={
          <HowItWorksButton
            label="How it works"
            onClick={() => setShowHowItWorks(true)}
          />
        }
        bodyClassName="px-6 py-6 space-y-8"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-sm font-medium text-fg-tertiary-alt hover:bg-surface-muted-alt transition-colors cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={isSaving || !hasClient || !values.selectedDate || (needsAgent && !values.agentId)}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold text-fg-on-emphasis transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              style={{
                background: "linear-gradient(135deg,#1A1A2E 0%,#16213E 100%)",
                fontFamily: "Outfit, sans-serif",
                boxShadow: "0 4px 14px rgba(0,0,0,0.3)",
              }}
            >
              {saveButtonLabel}
            </button>
          </div>
        }
      >
          {/* ── SELECT CLIENT ── */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <User className="w-4 h-4 text-accent-indigo-fg-500" />
              <span
                className="text-[11px] font-bold tracking-widest text-fg-subtle-alt uppercase"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {allowMultipleClients ? "Select Clients" : "Select Client"}
              </span>
            </div>

            {allowMultipleClients ? (
              <div className="space-y-3">
                {selectedClients.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedClients.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full text-xs font-medium bg-accent-indigo-50 text-accent-indigo-fg-700 border border-accent-indigo-200"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <span className="w-5 h-5 rounded-full bg-accent-indigo-100 flex items-center justify-center text-accent-indigo-fg-600 font-semibold text-[10px]">
                          {c.name.charAt(0)}
                        </span>
                        <span>{c.name}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveClient(c.id)}
                          className="ml-0.5 p-0.5 hover:bg-scrim/5 rounded-full transition-colors cursor-pointer"
                          title="Remove"
                        >
                          <X className="w-3 h-3 opacity-60 hover:opacity-100" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-subtle-alt" />
                  <input
                    type="text"
                    placeholder="Search client by email, phone or name..."
                    value={values.clientSearch}
                    onChange={(e) => onChange({ clientSearch: e.target.value })}
                    className="w-full pl-9 pr-4 py-3 border border-line-alt rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent-indigo-400"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                    autoFocus
                  />
                </div>
                {filteredClients.length > 0 && (
                  <div className="bg-surface border border-line-alt rounded-xl shadow-lg overflow-hidden">
                    {filteredClients.slice(0, 8).map((client) => (
                      <button
                        key={client.id}
                        onClick={() => handleAddClient(client)}
                        className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-accent-indigo-50 transition-colors border-b border-line-faint last:border-0 cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-full bg-accent-indigo-100 flex items-center justify-center text-accent-indigo-fg-600 font-semibold text-sm flex-shrink-0">
                          {client.name.charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-fg-soft-alt2 truncate">{client.name}</p>
                          <p className="text-xs text-fg-subtle-alt truncate">
                            {client.email} · {client.countryCode} {client.phone}
                          </p>
                        </div>
                        <span className="ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent-indigo-100 text-accent-indigo-fg-600 flex-shrink-0">
                          {client.status}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : !values.client ? (
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-subtle-alt" />
                  <input
                    type="text"
                    placeholder="Search client by email, phone or name..."
                    value={values.clientSearch}
                    onChange={(e) => onChange({ clientSearch: e.target.value })}
                    className="w-full pl-9 pr-4 py-3 border border-line-alt rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent-indigo-400"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                    autoFocus
                  />
                </div>

                {/* Search Results */}
                {filteredClients.length > 0 && (
                  <div className="mt-2 bg-surface border border-line-alt rounded-xl shadow-lg overflow-hidden">
                    {filteredClients.slice(0, 8).map((client) => (
                      <button
                        key={client.id}
                        onClick={() => handleSelectClient(client)}
                        className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-accent-indigo-50 transition-colors border-b border-line-faint last:border-0 cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-full bg-accent-indigo-100 flex items-center justify-center text-accent-indigo-fg-600 font-semibold text-sm flex-shrink-0">
                          {client.name.charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-fg-soft-alt2 truncate">
                            {client.name}
                          </p>
                          <p className="text-xs text-fg-subtle-alt truncate">
                            {client.email} · {client.countryCode} {client.phone}
                          </p>
                        </div>
                        <span className="ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent-indigo-100 text-accent-indigo-fg-600 flex-shrink-0">
                          {client.status}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Selected Client Card */
              <div
                className="bg-surface border border-line-alt rounded-xl p-4"
                style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-accent-indigo-100 flex items-center justify-center text-accent-indigo-fg-600 font-bold text-base">
                      {values.client.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-fg-alt text-sm">
                        {values.client.name}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent-indigo-100 text-accent-indigo-fg-600">
                          {values.client.status || "Active"}
                        </span>
                        <span className="text-xs text-fg-subtle-alt">
                          {values.client.countryFlag || "🇺🇸"}{" "}
                          {values.client.country || "USA"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onChange({ client: null, process: "", stage: "" })
                    }
                    className="text-xs font-medium px-3 py-1.5 border border-line-alt rounded-lg text-fg-muted-alt hover:bg-surface-subtle transition-colors cursor-pointer"
                  >
                    Change
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-fg-subtle-alt tracking-wider uppercase">
                    Contact Details
                  </p>
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-accent-green-100 flex items-center justify-center flex-shrink-0">
                      <Phone className="w-3.5 h-3.5 text-accent-green-fg-600" />
                    </div>
                    <span className="text-sm text-fg-secondary-alt">
                      {values.client.countryCode} {values.client.phone}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                      <MessageSquare className="w-3.5 h-3.5 text-primary-fg-600" />
                    </div>
                    <span className="text-sm text-fg-secondary-alt">
                      {values.client.email}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── SELECT AGENT ── (single selection) */}
          {agents && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Bot className="w-4 h-4 text-accent-indigo-fg-500" />
                <span
                  className="text-[11px] font-bold tracking-widest text-fg-subtle-alt uppercase"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Select Agent
                </span>
              </div>
              <PremiumSelect
                ariaLabel="Select Agent"
                value={values.agentId || ""}
                placeholder="Select an agent..."
                options={agents
                  .filter((a) => a.direction !== "inbound")
                  .map((a) => ({ value: a.id, label: a.name }))}
                onChange={(val) => onChange({ agentId: val })}
              />
            </div>
          )}

          {/* ── PROCESS & STAGE ── (only shown when client selected) */}
          {values.client && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <GitBranch className="w-4 h-4 text-accent-indigo-fg-500" />
                <span
                  className="text-[11px] font-bold tracking-widest text-fg-subtle-alt uppercase"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Process &amp; Stage
                </span>
              </div>

              {/* Process Dropdown */}
              <div>
                <label className="block text-xs font-medium text-fg-muted-alt mb-1.5">
                  Process
                </label>
                <select
                  value={values.process}
                  onChange={(e) => handleProcessChange(e.target.value)}
                  className="w-full px-3 py-2.5 border border-line-alt rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent-indigo-400 bg-surface cursor-pointer"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <option value="">— Select a process —</option>
                  {(allowMultipleClients && selectedClients.length > 1
                    ? Object.keys(processStagesMap)
                    : values.client.processes && values.client.processes.length > 0
                    ? values.client.processes
                    : Object.keys(processStagesMap)
                  ).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {/* Stage Dropdown — only appears after a process is chosen */}
              {values.process && processStagesMap[values.process] && (
                <div>
                  <label className="block text-xs font-medium text-fg-muted-alt mb-1.5">
                    Stage (Active)
                  </label>
                  <select
                    value={values.stage}
                    onChange={(e) => onChange({ stage: e.target.value })}
                    className="w-full px-3 py-2.5 border border-line-alt rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent-indigo-400 bg-surface cursor-pointer"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    {processStagesMap[values.process].map((stage) => (
                      <option key={stage} value={stage}>
                        {stage}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-fg-subtle-alt mt-1.5">
                    Choose the active stage at which this call should be scheduled.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── SELECT DATE & TIME ── */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-accent-indigo-fg-500" />
              <span
                className="text-[11px] font-bold tracking-widest text-fg-subtle-alt uppercase"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Select Date &amp; Time
              </span>
            </div>

            {/* Calendar */}
            <div
              className="bg-surface border border-line-alt rounded-2xl p-4"
              style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}
            >
              {/* Calendar Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span
                    className="font-semibold text-fg-soft-alt2 text-sm"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    {monthNames[month]} {year}
                  </span>
                  <ChevronDown className="w-4 h-4 text-fg-subtle-alt" />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-surface-muted-alt transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4 text-fg-muted-alt" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-surface-muted-alt transition-colors"
                  >
                    <ChevronRight className="w-4 h-4 text-fg-muted-alt" />
                  </button>
                </div>
              </div>

              {/* Day Labels */}
              <div className="grid grid-cols-7 mb-2">
                {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                  <div
                    key={i}
                    className="text-center text-[11px] font-semibold text-fg-subtle-alt py-1"
                  >
                    {d}
                  </div>
                ))}
              </div>

              {/* Day Cells */}
              <div className="grid grid-cols-7 gap-y-1">
                {Array.from({ length: firstDay }).map((_, i) => (
                  <div key={`empty-${i}`} />
                ))}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const day = i + 1;
                  const cellDate = new Date(year, month, day);
                  cellDate.setHours(0, 0, 0, 0);
                  const isToday = cellDate.getTime() === today.getTime();
                  const isPast = cellDate.getTime() < today.getTime();
                  const isSelected =
                    values.selectedDate !== null &&
                    cellDate.getTime() === values.selectedDate.getTime();
                  return (
                    <div key={day} className="flex flex-col items-center">
                      <button
                        type="button"
                        disabled={isPast}
                        onClick={() => {
                          const d = new Date(year, month, day);
                          d.setHours(0, 0, 0, 0);
                          onChange({ selectedDate: d });
                        }}
                        className={`w-8 h-8 flex items-center justify-center text-sm rounded-full transition-all font-medium ${
                          isSelected
                            ? "bg-accent-indigo-600 text-fg-on-emphasis font-semibold shadow-md"
                            : isToday
                            ? "text-accent-indigo-fg-600 font-semibold ring-2 ring-accent-indigo-400 ring-offset-1"
                            : isPast
                            ? "text-fg-faint-alt cursor-not-allowed"
                            : "text-fg-secondary-alt hover:bg-accent-indigo-50 cursor-pointer"
                        }`}
                      >
                        {day}
                      </button>
                      {isToday && !isSelected && (
                        <span className="w-1 h-1 rounded-full bg-danger-400 mt-0.5" />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Time Picker */}
              <div className="mt-5 pt-4 border-t border-line-subtle-alt">
                <p className="text-[10px] font-bold tracking-widest text-fg-subtle-alt uppercase text-center mb-3">
                  Time (24H Format)
                </p>
                <div className="flex items-center justify-center gap-3">
                  {/* Hour */}
                  <div className="flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ hour: (values.hour + 1) % 24 })
                      }
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-muted-alt text-fg-subtle-alt transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4 rotate-90" />
                    </button>
                    <div className="w-14 h-12 bg-emphasis-alt rounded-xl flex items-center justify-center">
                      <span
                        className="text-2xl font-bold text-fg-on-emphasis"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {String(values.hour).padStart(2, "0")}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ hour: (values.hour - 1 + 24) % 24 })
                      }
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-muted-alt text-fg-subtle-alt transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4 -rotate-90" />
                    </button>
                  </div>

                  <span className="text-2xl font-bold text-fg-soft-alt2">:</span>

                  {/* Minute */}
                  <div className="flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ minute: (values.minute + 1) % 60 })
                      }
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-muted-alt text-fg-subtle-alt transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4 rotate-90" />
                    </button>
                    <div className="w-14 h-12 bg-emphasis-alt rounded-xl flex items-center justify-center">
                      <span
                        className="text-2xl font-bold text-fg-on-emphasis"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {String(values.minute).padStart(2, "0")}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ minute: (values.minute - 1 + 60) % 60 })
                      }
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-muted-alt text-fg-subtle-alt transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4 -rotate-90" />
                    </button>
                  </div>
                </div>

                {/* Formatted Preview */}
                {values.selectedDate && (
                  <p className="text-center text-xs text-fg-muted-alt mt-3">
                    {monthNames[values.selectedDate.getMonth()]}{" "}
                    {values.selectedDate.getDate()},{" "}
                    {values.selectedDate.getFullYear()} at{" "}
                    <span className="font-semibold text-accent-indigo-fg-600">
                      {String(values.hour).padStart(2, "0")}:
                      {String(values.minute).padStart(2, "0")}
                    </span>{" "}
                    <span className="text-accent-indigo-fg-400">IST</span>
                  </p>
                )}
              </div>
            </div>
          </div>
      </DrawerShell>

      <UpgradeFeatureDrawer
        gate={
          showHowItWorks
            ? {
                allowed: false,
                moduleId: "schedule-call",
                moduleName: "Schedule Call",
                targetCategory: "AI Receptionist",
                targetTier: "Included",
              }
            : null
        }
        featureLabel="Schedule Call"
        showUpgradeBanner={false}
        fallbackSummary="Schedule or reschedule automated outbound AI calls for any contact at a specific date and time."
        fallbackBullets={[
          "Search and pick an existing contact or auto-fill from their profile.",
          "Optionally link the call to a Process & Stage so outcomes advance the workflow automatically.",
          "Pick the exact date and 24-hour time slot; the AI agent dials out automatically and logs the transcript.",
        ]}
        onClose={() => setShowHowItWorks(false)}
        onExplorePlans={() => setShowHowItWorks(false)}
      />
    </>
  );
}
