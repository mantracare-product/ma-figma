import React, { useState, useEffect } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  User,
  Video,
  Building2,
  Copy,
  ExternalLink,
  Sparkles,
  Lock,
  CheckCircle2,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/Button";
import {
  Appointment,
  isOnlineAppointment,
  getMeetingProviderLabel,
  getAppointmentPaymentLockState,
} from "../../../lib/appointmentService";
import { invoiceService } from "../../../lib/invoiceService";
export type { Appointment };

export interface Employee {
  id: number | string;
  name: string;
  email?: string;
}

export interface Service {
  id: number;
  name: string;
  duration: number;
  price: number;
}

export interface AppointmentCalendarViewProps {
  currentDate: Date;
  setCurrentDate: (date: Date) => void;
  selectedCalendarDate: Date;
  setSelectedCalendarDate: (date: Date) => void;
  appointments: Appointment[];
  getAppointmentsForDate: (dateStr: string) => Appointment[];
  employees: Employee[];
  services: Service[];
  openBookingDrawerForReschedule: (apt: Appointment) => void;
  onSelectAppointment?: (apt: Appointment) => void;
  onOpenAiNote?: (apt: Appointment) => void;
  onJoinCall?: (apt: Appointment) => void;
  onBookForDate: (dateStr: string) => void;
  formatDate: (date: Date) => string;
}

export default function AppointmentCalendarView({
  currentDate,
  setCurrentDate,
  selectedCalendarDate,
  setSelectedCalendarDate,
  appointments,
  getAppointmentsForDate,
  employees,
  services,
  openBookingDrawerForReschedule,
  onSelectAppointment,
  onOpenAiNote,
  onJoinCall,
  onBookForDate,
  formatDate,
}: AppointmentCalendarViewProps) {
  const [invoices, setInvoices] = useState(() => invoiceService.getInvoices());

  useEffect(() => {
    return invoiceService.subscribe(setInvoices);
  }, []);
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const getDaysInMonth = (date: Date) => {
    const y = date.getFullYear();
    const m = date.getMonth();
    const firstDay = new Date(y, m, 1);
    const lastDay = new Date(y, m + 1, 0);
    return {
      daysInMonth: lastDay.getDate(),
      startingDayOfWeek: firstDay.getDay(),
    };
  };

  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentDate);

  const navigateMonth = (direction: "prev" | "next") => {
    const newDate = new Date(currentDate);
    if (direction === "prev") {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setMonth(newDate.getMonth() + 1);
    }
    setCurrentDate(newDate);
  };

  const selectedDateAppointments = getAppointmentsForDate(formatDate(selectedCalendarDate));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Minimalistic Calendar Grid (8 cols on lg) */}
      <div className="lg:col-span-8 bg-surface rounded-3xl border border-line/80 p-6 max-sm:p-3 shadow-xs flex flex-col">
        {/* Header: Month & Year + Navigation */}
        <div className="flex items-center justify-between mb-6">
          <h2
            className="text-xl sm:text-2xl font-bold text-fg"
            style={{ fontFamily: "DM Sans, sans-serif" }}
          >
            {monthNames[month]} {year}
          </h2>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigateMonth("prev")}
              className="h-8 w-8 p-0 rounded-lg"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const today = new Date();
                setCurrentDate(today);
                setSelectedCalendarDate(today);
              }}
              className="h-8 px-3 text-xs font-semibold rounded-lg"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigateMonth("next")}
              className="h-8 w-8 p-0 rounded-lg"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 gap-2 max-sm:gap-1 mb-3">
          {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((day) => (
            <div
              key={day}
              className="text-center text-[11px] font-semibold text-fg-subtle tracking-wider uppercase py-1"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Days Grid */}
        <div className="grid grid-cols-7 gap-2 max-sm:gap-1 flex-1">
          {/* Empty cells before month starts */}
          {Array.from({ length: startingDayOfWeek }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="min-h-[105px] rounded-2xl bg-surface-subtle/40 border border-dashed border-line/50"
            />
          ))}

          {/* Days of Month */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateObj = new Date(year, month, day);
            const dateStr = formatDate(dateObj);
            const dayAppointments = getAppointmentsForDate(dateStr);
            const isToday = dateStr === formatDate(new Date());
            const isSelected = dateStr === formatDate(selectedCalendarDate);

            return (
              <div
                key={day}
                onClick={() => setSelectedCalendarDate(dateObj)}
                className={`min-h-[105px] max-sm:min-h-[60px] rounded-2xl max-sm:rounded-xl p-2.5 max-sm:p-1.5 flex flex-col justify-between transition-all cursor-pointer border ${
                  isSelected
                    ? "border-primary-500 bg-primary-50/20 ring-2 ring-primary-500/20 shadow-xs"
                    : isToday
                    ? "border-primary-200 bg-primary-50/30 hover:border-primary-300"
                    : "border-line/80 bg-surface hover:border-line-strong hover:bg-surface-subtle/50"
                }`}
              >
                {/* Top Row: Date Number */}
                <div className="flex items-center justify-end">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isSelected
                        ? "bg-brand-navy text-fg-on-emphasis shadow-xs"
                        : isToday
                        ? "bg-brand text-fg-on-emphasis shadow-xs"
                        : "text-fg-secondary"
                    }`}
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    {day}
                  </span>
                </div>

                {/* Appointment Tags */}
                <div className="space-y-1 my-auto">
                  {dayAppointments.slice(0, 3).map((apt, aptIdx) => {
                    const isOnline = isOnlineAppointment(apt);
                    const dotColor =
                      isOnline
                        ? "bg-primary-600"
                        : aptIdx % 3 === 0
                        ? "bg-success-500"
                        : aptIdx % 3 === 1
                        ? "bg-neutral-solid-strong"
                        : "bg-warning-500";

                    return (
                      <div
                        key={apt.id}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-fg-secondary truncate hover:bg-surface-muted"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                        title={`${apt.time} · ${isOnline ? "Online Video" : "In-Person"} · ${apt.title || apt.clientName}`}
                      >
                        {isOnline ? (
                          <Video className="w-2.5 h-2.5 text-primary-fg-600 shrink-0" />
                        ) : (
                          <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                        )}
                        <span className="truncate">{apt.title || apt.clientName}</span>
                      </div>
                    );
                  })}

                  {dayAppointments.length > 3 && (
                    <div
                      className="text-[10px] font-semibold text-primary-fg-600 pl-1"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      +{dayAppointments.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Column: Scheduled Side Panel (4 cols on lg) */}
      <div className="lg:col-span-4 bg-surface rounded-3xl border border-line/80 p-5 shadow-xs flex flex-col min-h-[500px]">
        {/* Scheduled Header */}
        <div className="pb-4 border-b border-line-subtle">
          <div className="flex items-center justify-between">
            <h3
              className="text-base font-bold text-fg"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              Scheduled
            </h3>
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-50 text-brand-fg border border-primary-200/60"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {selectedDateAppointments.length} appointments
            </span>
          </div>
          <p
            className="text-xs text-fg-muted font-medium mt-1"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {selectedCalendarDate.toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>

        {/* Scheduled Appointments List */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3.5 max-h-[620px] pr-1">
          {selectedDateAppointments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-12 h-12 rounded-full bg-surface-muted flex items-center justify-center mb-3">
                <CalendarIcon className="w-6 h-6 text-fg-subtle" />
              </div>
              <p className="text-sm font-semibold text-fg-soft" style={{ fontFamily: "DM Sans, sans-serif" }}>
                No appointments scheduled
              </p>
              <p className="text-xs text-fg-subtle mt-1 max-w-[200px]" style={{ fontFamily: "Outfit, sans-serif" }}>
                There are no sessions booked for this date.
              </p>
              <button
                type="button"
                onClick={() => onBookForDate(formatDate(selectedCalendarDate))}
                className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary-50 hover:bg-primary-100 text-brand-fg text-xs font-semibold transition-colors cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <Plus className="w-3.5 h-3.5" />
                Book for this day
              </button>
            </div>
          ) : (
            selectedDateAppointments.map((apt) => {
              const employee = employees.find((e) => String(e.id) === String(apt.employeeId));
              const service = services.find((s) => s.id === apt.serviceId);
              const isOnline = isOnlineAppointment(apt);
              const providerLabel = getMeetingProviderLabel(apt.meetingProvider);
              const payLock = getAppointmentPaymentLockState(apt, invoices);

              const [hours, minutes] = (apt.time || "09:00").split(":").map(Number);
              const endHour = hours + Math.floor((minutes + (apt.duration || 30)) / 60);
              const endMinute = (minutes + (apt.duration || 30)) % 60;
              const formatTime12 = (h: number, m: number) => {
                const period = h >= 12 ? "PM" : "AM";
                const h12 = h % 12 || 12;
                return `${h12}:${String(m).padStart(2, "0")} ${period}`;
              };
              const timeRangeStr = `${formatTime12(hours, minutes)} - ${formatTime12(endHour, endMinute)}`;

              return (
                <div
                  key={apt.id}
                  onClick={() =>
                    onSelectAppointment
                      ? onSelectAppointment(apt)
                      : openBookingDrawerForReschedule(apt)
                  }
                  className="p-4 rounded-2xl bg-surface border border-line/90 shadow-2xs hover:border-primary-300 hover:shadow-xs transition-all cursor-pointer group space-y-3"
                >
                  {/* Top row: Title + subtle modality */}
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4
                        className="text-sm font-bold text-fg truncate group-hover:text-primary-fg-600 transition-colors"
                        style={{ fontFamily: "DM Sans, sans-serif" }}
                      >
                        {apt.title || service?.name || `Appointment with ${apt.clientName}`}
                      </h4>

                      <span
                        className="text-[10px] font-semibold uppercase tracking-wider text-success-fg-700 shrink-0"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {apt.status === "completed" ? "Completed" : apt.status === "cancelled" ? "Cancelled" : "Confirmed"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {isOnline ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onJoinCall) {
                              onJoinCall(apt);
                            } else if (apt.meetingUrl) {
                              window.open(apt.meetingUrl, "_blank", "noopener,noreferrer");
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-primary-50 text-primary-fg-700 border border-primary-200/70 hover:bg-primary-100 cursor-pointer transition-colors"
                        >
                          <Video className="w-2.5 h-2.5" />
                          <span>Google Meet</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-surface-muted text-fg-tertiary">
                          <Building2 className="w-2.5 h-2.5" />
                          <span>{apt.roomNumber ? `Room ${apt.roomNumber}` : apt.location || "In-Person"}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Details */}
                  <div className="space-y-1.5">
                    <div
                      className="flex items-center gap-2 text-xs text-fg-muted font-medium"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <Clock className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                      <span>
                        {selectedCalendarDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {timeRangeStr}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-2 text-xs text-fg-secondary font-medium"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <User className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                      <span>
                        For: <strong className="text-fg">{apt.clientName}</strong>
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-2 text-xs text-fg-muted font-medium"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <User className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                      <span>
                        With: {employee?.name || apt.employeeName || "Assigned Provider"}
                      </span>
                    </div>
                  </div>

                  {/* Quick Actions Bar */}
                  <div
                    className="pt-2.5 border-t border-line-subtle flex items-center gap-1.5 flex-wrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isOnline && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (onJoinCall) {
                              onJoinCall(apt);
                            } else if (apt.meetingUrl) {
                              window.open(apt.meetingUrl, "_blank", "noopener,noreferrer");
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emphasis hover:bg-emphasis-soft text-fg-on-emphasis text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <Video className="w-3 h-3" />
                          <span>Join Call</span>
                        </button>
                        {apt.meetingUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(apt.meetingUrl!);
                              toast.success("Teleconsultation link copied");
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-tertiary text-[11px] font-medium cursor-pointer"
                            title="Copy meeting link"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </button>
                        )}
                      </>
                    )}

                    {!isOnline && onOpenAiNote && (
                      <button
                        type="button"
                        onClick={() => onOpenAiNote(apt)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-tertiary text-[11px] font-medium cursor-pointer"
                      >
                        <span>AI Note</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openBookingDrawerForReschedule(apt)}
                      className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg text-fg-muted hover:text-fg hover:bg-surface-muted text-[11px] font-medium cursor-pointer"
                    >
                      <CalendarClock className="w-3 h-3" />
                      <span>Reschedule</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
