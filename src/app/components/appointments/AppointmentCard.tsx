import { useState } from "react";
import { Calendar, Clock, Check, X, Video, Building2, Star, User, MoreVertical, CalendarIcon, Trash2, Sparkles, MapPin, Ticket, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { isOnlineAppointment, getMeetingProviderLabel } from "../../../lib/appointmentService";
import { isMeetingLinkActive } from "../../../lib/appointmentBooking";

interface Appointment {
  id: number;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  employeeId: number | string;
  serviceId: number | string;
  date: string;
  time: string;
  duration: number;
  status: "scheduled" | "completed" | "cancelled" | "no-show" | "pending-accept";
  notes?: string;
  rating?: number;
  title?: string;
  description?: string;
  tags?: string[];
  processId?: string;
  stageId?: string;
  source?: string;
  location?: string;
  sessionType?: "video" | "inPerson";
  meetingProvider?: "google_meet" | "zoom" | "custom";
  meetingUrl?: string;
  roomName?: string;
  tokenNumber?: string;
  checkedInAt?: string;
  currentStageId?: string;
  statusLabel?: string;
}

interface Employee {
  id: number | string;
  name: string;
  email: string;
}

interface Service {
  id: number;
  name: string;
  duration: number;
  price: number;
}

interface AppointmentCardProps {
  appointment: Appointment;
  employee?: Employee;
  service?: Service;
  onCancel?: (id: number) => void;
  onReschedule?: (id: number) => void;
  onMarkComplete?: (id: number) => void;
}

export default function AppointmentCard({
  appointment,
  employee,
  service,
  onCancel,
  onReschedule,
  onMarkComplete,
}: AppointmentCardProps) {
  const [showMenu, setShowMenu] = useState(false);

  const formatDate = (date: string, time: string) => {
    const d = new Date(date + "T" + time);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }) + " at " + time;
  };

  const renderStars = (rating?: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Star
          key={i}
          className="w-4 h-4"
          style={{
            color: i <= (rating || 0) ? "#F59E0B" : "#D1D5DB",
            fill: i <= (rating || 0) ? "#F59E0B" : "#D1D5DB",
          }}
        />
      );
    }
    return stars;
  };

  const getStatusDot = () => {
    if (appointment.status === "completed") {
      return (
        <div
          className="flex items-center justify-center"
          style={{
            width: "24px",
            height: "24px",
            borderRadius: "50%",
            backgroundColor: "var(--accent-green-500-alt)",
          }}
        >
          <Check className="w-3 h-3" style={{ color: "var(--fg-on-emphasis)" }} />
        </div>
      );
    }
    return (
      <div
        style={{
          width: "12px",
          height: "12px",
          borderRadius: "50%",
          backgroundColor: "#1A73E8",
        }}
      />
    );
  };

  const handleMenuAction = (action: string) => {
    setShowMenu(false);
    switch (action) {
      case "reschedule":
        onReschedule?.(appointment.id);
        break;
      case "complete":
        onMarkComplete?.(appointment.id);
        break;
      case "cancel":
        onCancel?.(appointment.id);
        break;
    }
  };

  return (
    <div
      style={{
        backgroundColor: "var(--surface)",
        border: "1px solid #E5E7EB",
        borderRadius: "12px",
        padding: "16px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        position: "relative",
      }}
    >
      {/* Row 1 - Client Info & Status */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-start gap-3">
          {/* Avatar with Badge */}
          <div className="relative">
            <div
              className="flex items-center justify-center"
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "50%",
                backgroundColor: "var(--surface-strong-alt)",
              }}
            >
              <User className="w-6 h-6" style={{ color: "var(--fg-subtle-alt3)" }} />
            </div>
            {/* Video / In-Person Modality Avatar Badge */}
            <div
              className="absolute flex items-center justify-center"
              style={{
                width: "16px",
                height: "16px",
                borderRadius: "50%",
                backgroundColor: isOnlineAppointment(appointment) ? "#1A73E8" : "#334155",
                bottom: "0",
                left: "0",
              }}
            >
              {isOnlineAppointment(appointment) ? (
                <Video className="w-2.5 h-2.5" style={{ color: "var(--fg-on-emphasis)" }} />
              ) : (
                <Building2 className="w-2.5 h-2.5" style={{ color: "var(--fg-on-emphasis)" }} />
              )}
            </div>
          </div>

          {/* Client Name, Provider Name, Service */}
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span
                style={{
                  fontSize: "15px",
                  fontWeight: "bold",
                  color: "var(--fg-alt)",
                  fontFamily: "DM Sans, sans-serif",
                }}
              >
                {appointment.clientName}
              </span>
              {appointment.source && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-muted text-fg-tertiary border border-line/70">
                  {appointment.source === "ai_receptionist" ? "Walked In" : appointment.source}
                </span>
              )}
            </div>
            <div
              style={{
                fontSize: "13px",
                color: "var(--fg-muted-alt4)",
                fontFamily: "Outfit, sans-serif",
                marginBottom: "2px",
              }}
            >
              {employee?.name || "Unknown Provider"}
            </div>
            <div
              style={{
                fontSize: "13px",
                color: "var(--link-alt3)",
                fontFamily: "Outfit, sans-serif",
              }}
            >
              {service?.name || "Unknown Service"}
            </div>

            {/* Online Teleconsultation vs Room & Token */}
            {isOnlineAppointment(appointment) ? (
              <div className="flex items-center gap-2 mt-1.5 pt-1.5 border-t border-line-subtle text-[11px] font-['Outfit']">
                <span className="inline-flex items-center gap-1 font-semibold text-primary-fg-700 bg-primary-50 border border-primary-200/80 px-2 py-0.5 rounded-md">
                  <Video className="w-3 h-3" />
                  Online · {getMeetingProviderLabel(appointment.meetingProvider)}
                </span>
                {appointment.meetingUrl && isMeetingLinkActive(appointment) && (
                  <a
                    href={appointment.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 font-semibold text-fg-soft hover:text-primary-fg-600 hover:underline"
                  >
                    <span>Join Call</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ) : (appointment.roomName || appointment.tokenNumber) ? (
              <div className="flex items-center gap-2 mt-1.5 pt-1.5 border-t border-line-subtle text-[11px] font-['Outfit']">
                {appointment.tokenNumber && (
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-fg-secondary bg-surface-muted px-2 py-0.5 rounded-md">
                    <Ticket className="w-3 h-3 text-fg-muted" />
                    {appointment.tokenNumber}
                  </span>
                )}
                {appointment.roomName && (
                  <span className="inline-flex items-center gap-1 text-fg-tertiary font-medium">
                    <MapPin className="w-3 h-3 text-primary-fg-600" />
                    {appointment.roomName}
                  </span>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* Status Dot & Three-Dot Menu */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary-50 text-primary-fg-700 border border-primary-200/80">
            {appointment.statusLabel || "Booked"}
          </span>
          {getStatusDot()}
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="hover:bg-surface-muted-alt rounded transition-colors"
            style={{
              width: "24px",
              height: "24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "none",
              backgroundColor: "transparent",
              cursor: "pointer",
            }}
          >
            <MoreVertical className="w-4 h-4" style={{ color: "var(--fg-subtle-alt3)" }} />
          </button>
        </div>
      </div>

      {/* Dropdown Menu */}
      {showMenu && (
        <>
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 40,
            }}
            onClick={() => setShowMenu(false)}
          />
          <div
            style={{
              position: "absolute",
              top: "48px",
              right: "16px",
              width: "160px",
              backgroundColor: "var(--surface)",
              border: "1px solid #E5E7EB",
              borderRadius: "8px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
              zIndex: 50,
              overflow: "hidden",
            }}
          >
            <button
              onClick={() => handleMenuAction("reschedule")}
              className="w-full flex items-center gap-2 hover:bg-surface-subtle transition-colors"
              style={{
                height: "36px",
                padding: "0 12px",
                border: "none",
                backgroundColor: "transparent",
                cursor: "pointer",
              }}
            >
              <CalendarIcon className="w-4 h-4" style={{ color: "var(--link-alt3)" }} />
              <span style={{ fontSize: "13px", color: "var(--fg-secondary-alt2)", fontFamily: "Outfit, sans-serif" }}>
                Reschedule
              </span>
            </button>

            <button
              onClick={() => handleMenuAction("complete")}
              className="w-full flex items-center gap-2 hover:bg-surface-subtle transition-colors"
              style={{
                height: "36px",
                padding: "0 12px",
                border: "none",
                backgroundColor: "transparent",
                cursor: "pointer",
              }}
            >
              <Check className="w-4 h-4" style={{ color: "var(--accent-green-fg-500-alt)" }} />
              <span style={{ fontSize: "13px", color: "var(--fg-secondary-alt2)", fontFamily: "Outfit, sans-serif" }}>
                Mark Complete
              </span>
            </button>

            <button
              onClick={() => handleMenuAction("cancel")}
              className="w-full flex items-center gap-2 hover:bg-surface-subtle transition-colors"
              style={{
                height: "36px",
                padding: "0 12px",
                border: "none",
                backgroundColor: "transparent",
                cursor: "pointer",
              }}
            >
              <Trash2 className="w-4 h-4" style={{ color: "var(--danger-fg-500-alt)" }} />
              <span style={{ fontSize: "13px", color: "var(--fg-secondary-alt2)", fontFamily: "Outfit, sans-serif" }}>
                Cancel
              </span>
            </button>
          </div>
        </>
      )}

      {/* Row 2 - Date & Duration */}
      <div className="flex items-center gap-4 mb-3">
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" style={{ color: "var(--fg-muted-alt4)" }} />
          <span
            style={{
              fontSize: "12px",
              color: "var(--fg-muted-alt4)",
              fontFamily: "Outfit, sans-serif",
            }}
          >
            {formatDate(appointment.date, appointment.time)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" style={{ color: "var(--fg-muted-alt4)" }} />
          <span
            style={{
              fontSize: "12px",
              color: "var(--fg-muted-alt4)",
              fontFamily: "Outfit, sans-serif",
            }}
          >
            {appointment.duration} min
          </span>
        </div>
      </div>

      {/* Row 3 - Star Rating (completed only) */}
      {appointment.status === "completed" && (
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5">{renderStars(appointment.rating)}</div>
          <span
            style={{
              fontSize: "12px",
              color: "var(--fg-muted-alt4)",
              fontFamily: "Outfit, sans-serif",
            }}
          >
            Session rated
          </span>
        </div>
      )}

      {/* Pending Accept Note */}
      {appointment.status === "pending-accept" && (
        <div
          style={{
            fontSize: "11px",
            color: "var(--fg-subtle-alt3)",
            fontStyle: "italic",
            fontFamily: "Outfit, sans-serif",
            marginTop: "8px",
          }}
        >
          *Provider requested appointment accept to confirm
        </div>
      )}
    </div>
  );
}
