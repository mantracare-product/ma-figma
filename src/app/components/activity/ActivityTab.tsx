import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import {
  LogIn, ArrowRightCircle, CheckCircle2, Phone, MessageCircle, MessageSquare,
  Mail, Zap, Calendar, Pencil, Globe, PhoneIncoming, PhoneOutgoing, PhoneOff,
  MoreVertical, X, Clock, CalendarClock, ChevronLeft, ChevronRight, ChevronDown, Send, FileText, Paperclip, Settings,
  Receipt, FileCheck, CreditCard, Mic, Sparkles, Stethoscope, BellRing, Check, Users
} from "lucide-react";
import NewConsultationDrawer from "../scribe/NewConsultationDrawer";
import SessionNoteEditorDrawer from "../clinical/SessionNoteEditorDrawer";
import { EntityType, getStoredProcesses } from "../../../lib/useProcessStore";
import TranscriptDetailDrawer from "../scribe/TranscriptDetailDrawer";
import { getScribeSessionById, ScribeSession, markScribeSessionFilledWithAi } from "../../../lib/scribeSessionStore";
import {
  appendActivity,
  subscribeToActivity,
  formatDuration,
  formatTimestamp,
  markActivityFilledWithAi,
  ReminderAssignee,
  ReminderComment,
  isReminderForMember,
} from "../../../lib/activityEngine";
import { useAuth } from "../../context/AuthContext";
import { useTeamMembers } from "../../../lib/teamStore";
import { useTasks } from "../../../lib/tasksStore";
import { TaskAssigneePicker, AssigneePickerMode } from "../tasks/TaskAssigneePicker";
import {
  createReminderActivity,
  toggleReminderDone,
  addReminderComment,
  extractMentionedMembers,
  formatReminderDateDisplay,
  isReminderOverdue,
} from "../../../lib/reminderActions";
import ReminderMentionInput, { renderTextWithMentions } from "./ReminderMentionInput";
import DateTimePopoverPicker from "./DateTimePopoverPicker";
import { useConversations } from "../../../lib/useConversations";
import { useWhatsappTemplates } from "../../../lib/useWhatsappTemplates";
import ConversationThreadDrawer from "../chats/ConversationThreadDrawer";
import EmailThreadDrawer from "../chats/EmailThreadDrawer";
import { AlertTriangle } from "lucide-react";
import { resolveTestVariables } from "../../../lib/chatbotTestReply";
import ScheduleCallDrawer, {
  ScheduleCallClientOption,
  ScheduleCallFormValues,
} from "../telephony/ScheduleCallDrawer";
import ScheduleAppointmentDrawer, {
  BookingFormValues,
} from "../appointments/ScheduleAppointmentDrawer";
import { appointmentService } from "../../../lib/appointmentService";
import { hasInvoiceAutomation, hasAppointmentInvoiceAutomation } from "../../../lib/invoiceService";
import {
  PAYMENT_SETTINGS_EVENT,
  PaymentOptionItem,
  getActivePaymentMethods,
  getActivePaymentTypes,
} from "../../../lib/paymentSettingsStore";
import PaymentSettingsDrawer from "../invoices/PaymentSettingsDrawer";

// ─── Legacy ActivityLogEntry (kept for backward compat) ───────────────────────

export type ActivityType =
  | "process_entry" | "whatsapp" | "sms" | "email" | "webhook_trigger"
  | "field_update" | "appointment_booked" | "call" | "outbound_call"
  | "inbound_call" | "failed_call" | "stage_update" | "stage_change"
  | "process_completed" | "website_message" | "website" | "form_submitted" | "note"
  | "reminder" | "scribe";

export interface ActivityLogEntry {
  id: string;
  type: ActivityType | string;
  timestamp?: string;
  date?: string;
  time?: string;
  status?: string;
  sourceStepName?: string;
  refId?: string;
  callId?: string;
  direction?: "inbound" | "outbound";
  details: { primary: string; secondary?: string };
  title?: string;
  description?: string;
  rawType?: string;
  processId?: string;
  processName?: string;
  clientId?: string;
  clientActionId?: string;
  seq?: number;
  clientName?: string;
  audioInputMode?: "live" | "upload";
  // Scribe-specific fields
  scribeSessionId?: string;
  doctorName?: string;
  chiefComplaint?: string;
  diagnosis?: string;
  transcriptPreview?: string;
  appointmentId?: string;
  invoiceId?: string;
  claimId?: string;
  filledWithAi?: boolean;
  extractedData?: {
    chiefComplaint?: string;
    symptoms?: string[];
    vitals?: Record<string, string>;
    medications?: string[];
    allergies?: string[];
    assessment?: string;
    plan?: string[];
    followUp?: string;
    billingCodes?: { code: string; desc: string; fee?: number }[];
  };
  // New typed fields (all optional for backward compat)
  messageText?: string;
  phoneNumber?: string;
  subject?: string;
  bodyPreview?: string;
  toOrFrom?: string;
  durationSeconds?: number;
  nextScheduledCall?: { date: string; time: string };
  outcomeSummary?: string;
  fromStage?: string;
  toStage?: string;
  fieldLabel?: string;
  oldValue?: string;
  newValue?: string;
  formName?: string;
  fieldsSummary?: { label: string; value: string }[];
  appointmentTitle?: string;
  location?: string;
  notes?: string;
  // Reminder-specific fields
  reminderNote?: string;
  reminderDate?: string;
  reminderTime?: string;
  createdById?: string;
  createdByName?: string;
  assignedMembers?: ReminderAssignee[];
  comments?: ReminderComment[];
  completedById?: string;
  completedByName?: string;
  completedAt?: string;
  updatedAt?: string;
}

// ─── Static maps ──────────────────────────────────────────────────────────────

const ACTIVITY_ICON_BG: Record<string, string> = {
  process_entry: "#1F2937", call: "#1F2937", outbound_call: "#1F2937",
  inbound_call: "#1F2937", failed_call: "#1F2937", whatsapp: "#1F2937",
  sms: "#1F2937", email: "#1F2937", stage_update: "#1F2937", stage_change: "#1F2937",
  webhook_trigger: "#1F2937", appointment_booked: "#1F2937", field_update: "#1F2937",
  process_completed: "#1F2937", website_message: "#1F2937", website: "#1F2937",
  form_submitted: "#1F2937", note: "#1F2937", session_note: "#1F2937", reminder: "#1F2937", scribe: "#1F2937",
  invoice_created: "#1F2937", document_generated: "#1F2937", payment_recorded: "#1F2937",
};

const HEADING_BY_TYPE: Record<string, string> = {
  process_entry: "Process Entered", stage_update: "Stage Updated",
  stage_change: "Stage Changed", call: "Call", outbound_call: "Outbound Call",
  inbound_call: "Inbound Call", failed_call: "Call Failed",
  whatsapp: "WhatsApp Message", sms: "SMS Message", email: "Email",
  webhook_trigger: "Webhook Triggered", field_update: "Field Updated",
  appointment_booked: "Appointment Booked",
  appointment_rescheduled: "Appointment Rescheduled",
  appointment_completed: "Appointment Completed",
  appointment_cancelled: "Appointment Cancelled",
  process_completed: "Process Completed",
  website_message: "Website Message", website: "Website Message",
  form_submitted: "Form Submitted", note: "Note", session_note: "Note", reminder: "Activity",
  scribe: "Scribe Recorded",
  invoice_created: "Invoice Created",
  document_generated: "Document Generated",
  payment_recorded: "Payment Recorded",
};

// ─── Status pill ──────────────────────────────────────────────────────────────

const STATUS_PILL: Record<string, { bg: string; color: string; label: string }> = {
  completed: { bg: "var(--act-success-bg, #DCFCE7)", color: "var(--act-success-fg, #16A34A)", label: "Completed" },
  Completed: { bg: "var(--act-success-bg, #DCFCE7)", color: "var(--act-success-fg, #16A34A)", label: "Completed" },
  done: { bg: "var(--act-success-bg, #DCFCE7)", color: "var(--act-success-fg, #16A34A)", label: "Done" },
  success: { bg: "var(--act-success-bg, #DCFCE7)", color: "var(--act-success-fg, #16A34A)", label: "Success" },
  confirmed: { bg: "var(--act-success-bg, #DCFCE7)", color: "var(--act-success-fg, #16A34A)", label: "Confirmed" },
  read: { bg: "var(--act-success-bg, #DCFCE7)", color: "var(--act-success-fg, #16A34A)", label: "Read" },
  opened: { bg: "var(--act-success-bg, #DCFCE7)", color: "var(--act-success-fg, #16A34A)", label: "Opened" },
  delivered: { bg: "var(--act-info-bg, #DBF8FF)", color: "var(--act-info-fg, #0891B2)", label: "Delivered" },
  scheduled: { bg: "var(--act-info-bg, #DBEAFE)", color: "var(--act-info-fg, #2563EB)", label: "Scheduled" },
  pending: { bg: "var(--act-warning-bg, #FEF3C7)", color: "var(--act-warning-fg, #D97706)", label: "Pending" },
  Pending: { bg: "var(--act-warning-bg, #FEF3C7)", color: "var(--act-warning-fg, #D97706)", label: "Pending" },
  overdue: { bg: "var(--act-danger-bg, #FEE2E2)", color: "var(--act-danger-fg, #DC2626)", label: "Overdue" },
  partial: { bg: "var(--act-warning-bg, #FEF3C7)", color: "var(--act-warning-fg, #D97706)", label: "Partial" },
  no_answer: { bg: "var(--act-warning-bg, #FEF3C7)", color: "var(--act-warning-fg, #D97706)", label: "No Answer" },
  voicemail: { bg: "var(--act-warning-bg, #FEF3C7)", color: "var(--act-warning-fg, #D97706)", label: "Voicemail" },
  failed: { bg: "var(--act-danger-bg, #FEE2E2)", color: "var(--act-danger-fg, #DC2626)", label: "Failed" },
  Failed: { bg: "var(--act-danger-bg, #FEE2E2)", color: "var(--act-danger-fg, #DC2626)", label: "Failed" },
  bounced: { bg: "var(--act-danger-bg, #FEE2E2)", color: "var(--act-danger-fg, #DC2626)", label: "Bounced" },
  cancelled: { bg: "var(--act-neutral-bg, #F1F5F9)", color: "var(--act-neutral-fg, #64748B)", label: "Cancelled" },
  no_show: { bg: "var(--act-warning-bg, #FFF7ED)", color: "var(--act-warning-fg, #C2410C)", label: "No Show" },
};

function StatusPill({ status }: { status?: string }) {
  if (!status) return null;
  const s = STATUS_PILL[status] ?? { bg: "var(--act-neutral-bg, #F1F5F9)", color: "var(--act-neutral-fg, #64748B)", label: status };
  return (
    <span
      className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full"
      style={{ backgroundColor: s.bg, color: s.color, fontFamily: "Outfit, sans-serif" }}
    >
      {s.label}
    </span>
  );
}

// ─── Activity icon ────────────────────────────────────────────────────────────

function ActivityIcon({ type, direction, status }: { type: string; direction?: string; status?: string }) {
  const cls = "w-4 h-4 text-fg-on-emphasis";
  if (type === "inbound_call" || (type === "call" && direction === "inbound"))
    return <PhoneIncoming className={cls} />;
  if (type === "outbound_call" || (type === "call" && direction === "outbound"))
    return <PhoneOutgoing className={cls} />;
  if (type === "failed_call" || status === "failed" || status === "Failed")
    return <PhoneOff className={cls} />;
  switch (type) {
    case "process_entry": return <LogIn className={cls} />;
    case "stage_update":
    case "stage_change": return <ArrowRightCircle className={cls} />;
    case "process_completed": return <CheckCircle2 className={cls} />;
    case "call": return <Phone className={cls} />;
    case "whatsapp": return <MessageCircle className={cls} />;
    case "sms": return <MessageSquare className={cls} />;
    case "email": return <Mail className={cls} />;
    case "webhook_trigger": return <Zap className={cls} />;
    case "appointment_booked":
    case "appointment_rescheduled":
    case "appointment_completed":
    case "appointment_cancelled":
      return <Calendar className={cls} />;
    case "invoice_created": return <Receipt className={cls} />;
    case "document_generated": return <FileCheck className={cls} />;
    case "payment_recorded": return <CreditCard className={cls} />;
    case "field_update": return <Pencil className={cls} />;
    case "form_submitted": return <FileText className={cls} />;
    case "note": return <FileText className={cls} />;
    case "session_note": return <FileText className={cls} />;
    case "reminder": return <BellRing className={cls} />;
    case "scribe": return <Mic className={cls} />;
    case "website_message":
    case "website": return <Globe className={cls} />;
    default: return <Pencil className={cls} />;
  }
}

// ─── Chat bubble (WhatsApp / SMS) ─────────────────────────────────────────────

function ChatBubble({ text, direction }: { text: string; direction: "sent" | "received" }) {
  const [expanded, setExpanded] = useState(false);
  const maxLen = 120;
  const isLong = text.length > maxLen;
  const display = isLong && !expanded ? text.slice(0, maxLen) + "…" : text;
  const sent = direction === "sent";
  return (
    <div className={`flex ${sent ? "justify-end" : "justify-start"} mt-1`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-sm`}
        style={{
          backgroundColor: sent ? "var(--act-success-bg, #E8F5E9)" : "var(--act-neutral-bg, #F1F5F9)",
          color: sent ? "var(--act-success-fg, #1B5E20)" : "var(--act-neutral-fg, #374151)",
          borderRadius: sent ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
          fontFamily: "Outfit, sans-serif",
        }}
      >
        {display}
        {isLong && (
          <button
            onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
            className="ml-1.5 text-[10px] font-semibold underline opacity-70 hover:opacity-100"
            style={{ color: sent ? "var(--act-success-fg, #2E7D32)" : "var(--act-info-fg, #3B82F6)" }}
          >
            {expanded ? "Show less" : "View full"}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Kebab action menu ────────────────────────────────────────────────────────

interface MenuAction { label: string; icon?: React.ReactNode; onClick: () => void; danger?: boolean }

function KebabMenu({ actions }: { actions: MenuAction[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={ref} className="relative flex-shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-surface-muted-alt transition-colors"
        title="Actions"
      >
        <MoreVertical className="w-4 h-4 text-fg-subtle-alt" />
      </button>
      {open && (
        <div
          className="absolute right-0 top-full mt-1 bg-surface rounded-xl border border-line-alt shadow-xl py-1 z-50 min-w-[168px]"
          style={{ boxShadow: "0 8px 24px rgba(0,0,0,0.12)" }}
        >
          {actions.map((a, i) => (
            <button
              key={i}
              type="button"
              onClick={(e) => { e.stopPropagation(); setOpen(false); a.onClick(); }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-left transition-colors hover:bg-surface-subtle ${a.danger ? "text-danger-fg-600 hover:bg-danger-50" : "text-fg-secondary-alt"}`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {a.icon && <span className="flex-shrink-0 opacity-70">{a.icon}</span>}
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Follow-up call scheduler modal ──────────────────────────────────────────

function ScheduleFollowUpModal({
  onClose,
  onSchedule,
}: {
  onClose: () => void;
  onSchedule: (date: string, time: string) => void;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-[600]"
      style={{ backgroundColor: "rgba(0,0,0,0.4)" }}
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-2xl p-5 w-80 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <p className="font-bold text-sm text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
            Schedule Follow-Up Call
          </p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-surface-muted-alt">
            <X className="w-4 h-4 text-fg-muted-alt" />
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold text-fg-muted-alt mb-1 uppercase" style={{ fontFamily: "Outfit, sans-serif" }}>Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              style={{ fontFamily: "Outfit, sans-serif" }} />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-fg-muted-alt mb-1 uppercase" style={{ fontFamily: "Outfit, sans-serif" }}>Time</label>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)}
              className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              style={{ fontFamily: "Outfit, sans-serif" }} />
          </div>
          <button
            onClick={() => { if (date && time) { onSchedule(date, time); onClose(); } else toast.error("Please pick a date and time"); }}
            className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis rounded-xl text-sm font-semibold transition-all"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <CalendarClock className="w-4 h-4 inline mr-1.5 -mt-0.5" />
            Schedule Call
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Per-type content blocks ──────────────────────────────────────────────────

function CallBlock({ entry }: { entry: ActivityLogEntry }) {
  const dirLabel = entry.direction === "inbound" ? "Inbound" : "Outbound";
  const dur = entry.durationSeconds != null
    ? formatDuration(entry.durationSeconds)
    : (entry.details?.primary?.match(/\d+:\d+/)?.[0] ?? null);
  const hasNext = !!entry.nextScheduledCall;
  return (
    <div className="space-y-1.5 mt-2">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-xs font-medium text-fg-tertiary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
          {dirLabel}
        </span>
        {dur && (
          <>
            <span className="text-fg-faint-alt">·</span>
            <span className="text-xs font-semibold text-fg-soft-alt2" style={{ fontFamily: "DM Sans, sans-serif" }}>
              <Clock className="w-3 h-3 inline mr-0.5 text-fg-subtle-alt" />
              {dur}
            </span>
          </>
        )}
        {!dur && entry.status !== "completed" && entry.status !== "Completed" && (
          <>
            <span className="text-fg-faint-alt">·</span>
            <span className="text-xs text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>—</span>
          </>
        )}
      </div>
      {hasNext && (
        <div className="flex items-center gap-1.5 text-[11px] text-primary-fg-700 bg-primary-50 px-2.5 py-1 rounded-lg w-fit">
          <CalendarClock className="w-3.5 h-3.5 flex-shrink-0" />
          <span style={{ fontFamily: "Outfit, sans-serif" }}>
            Next call — {entry.nextScheduledCall!.date} {entry.nextScheduledCall!.time}
          </span>
        </div>
      )}
      {entry.outcomeSummary && (
        <p className="text-[11px] text-fg-muted-alt italic line-clamp-1" style={{ fontFamily: "Outfit, sans-serif" }}>
          {entry.outcomeSummary}
        </p>
      )}
    </div>
  );
}

function WhatsAppSmsBlock({
  entry,
  onOpenThreadDrawer,
}: {
  entry: ActivityLogEntry;
  onOpenThreadDrawer?: (convId: string) => void;
}) {
  const dir = (entry.direction as "sent" | "received") || "sent";
  const text = entry.messageText || entry.details?.primary || "";
  const phone = entry.phoneNumber || entry.details?.secondary || "";
  const rawType = (entry as any).rawType || entry.type;
  const isWhatsapp = rawType === "whatsapp";

  const { getConversation, findConversationForClient, getSessionWindow, sendTemplate } = useConversations();
  const [globalTemplates] = useWhatsappTemplates();
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [selectedTplId, setSelectedTplId] = useState("");

  const conv = getConversation(entry.refId || "") || findConversationForClient({ clientId: entry.clientId, phone, name: entry.details?.primary });
  const session = getSessionWindow(conv?.id || entry.refId || "");

  const approvedTemplates = globalTemplates.filter((t) => t.approvalStatus === "approved" || !t.approvalStatus);

  useEffect(() => {
    if (approvedTemplates.length > 0 && !selectedTplId) {
      setSelectedTplId(approvedTemplates[0].id);
    }
  }, [approvedTemplates, selectedTplId]);

  const handleSendTemplateFromCard = () => {
    if (!conv) {
      toast.error("Conversation not found");
      return;
    }
    const tpl = approvedTemplates.find((t) => t.id === selectedTplId) || approvedTemplates[0];
    if (!tpl) {
      toast.error("No approved template available");
      return;
    }

    sendTemplate(conv.id, tpl);
    setShowTemplatePicker(false);
    toast.success(`Template "${tpl.name}" sent`);
  };

  const remainingHours = session.hoursRemaining ?? 24;
  const h = Math.floor(remainingHours);
  const m = Math.round((remainingHours - h) * 60);

  return (
    <div className="mt-2 space-y-2">
      {phone && (
        <p className="text-[11px] text-fg-subtle-alt mb-1" style={{ fontFamily: "Outfit, sans-serif" }}>{phone}</p>
      )}
      {text ? (
        <ChatBubble text={text} direction={dir} />
      ) : (
        <p className="text-xs text-fg-subtle-alt italic" style={{ fontFamily: "Outfit, sans-serif" }}>
          {entry.details?.primary || ""}
        </p>
      )}

      {/* WhatsApp Reply-Window Status Indicator */}
      {isWhatsapp && (
        <div className="mt-2 pt-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-primary-50 text-primary-fg-700 border border-primary-200" style={{ fontFamily: "Outfit, sans-serif" }}>
            <Clock className="w-3 h-3 text-primary-fg-600" />
            <span>Reply window: {h}h {m}m left</span>
          </div>
        </div>
      )}

    </div>
  );
}

function EmailBlock({
  entry,
  onOpenEmailThreadDrawer,
}: {
  entry: ActivityLogEntry;
  onOpenEmailThreadDrawer?: (convId: string, subject?: string) => void;
}) {
  const subject = entry.subject || entry.details?.primary || "";
  const preview = entry.bodyPreview || entry.details?.secondary || "";
  const addr = entry.toOrFrom || "";
  return (
    <div className="mt-2 space-y-1">
      {addr && <p className="text-[11px] text-fg-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>{addr}</p>}
      {subject && (
        <p className="text-xs font-semibold text-fg-soft-alt2" style={{ fontFamily: "DM Sans, sans-serif" }}>
          {subject}
        </p>
      )}
      {preview && (
        <p className="text-[11px] text-fg-muted-alt line-clamp-2" style={{ fontFamily: "Outfit, sans-serif" }}>
          {preview}
        </p>
      )}
      {!subject && !preview && (
        <p className="text-xs text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
          {entry.details?.primary || ""}
        </p>
      )}
    </div>
  );
}

function AppointmentBlock({ entry }: { entry: ActivityLogEntry }) {
  const dateTime = [entry.date, entry.time].filter(Boolean).join(" · ");
  const loc = entry.location || entry.details?.secondary || "";
  const notes = entry.notes || "";
  const status = entry.status;
  return (
    <div className="mt-2 space-y-1.5">
      {dateTime && (
        <div className="flex items-center gap-2 text-sm font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
          <Calendar className="w-4 h-4 text-accent-cyan-fg-600 flex-shrink-0" />
          {dateTime}
        </div>
      )}
      {status && (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${status === "completed"
            ? "bg-success-50 text-success-fg-700 border border-success-200"
            : status === "cancelled"
              ? "bg-accent-rose-50 text-accent-rose-fg-700 border border-accent-rose-200"
              : status === "rescheduled"
                ? "bg-warning-50 text-warning-fg-700 border border-warning-200"
                : "bg-primary-50 text-primary-fg-700 border border-primary-200"
            }`}
        >
          {status}
        </span>
      )}
      {loc && <p className="text-[11px] text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>{loc}</p>}
      {notes && <p className="text-[11px] text-fg-subtle-alt italic" style={{ fontFamily: "Outfit, sans-serif" }}>{notes}</p>}
      {entry.details?.primary && (!dateTime || entry.details.primary !== dateTime) && (
        <p className="text-xs text-fg-tertiary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
          {entry.details.primary}
        </p>
      )}
    </div>
  );
}

function FormBlock({ entry }: { entry: ActivityLogEntry }) {
  const fields = entry.fieldsSummary || [];
  const displayFields = fields.slice(0, 3);
  return (
    <div className="mt-2 space-y-1.5">
      {entry.formName && (
        <p className="text-xs font-semibold text-fg-secondary-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
          {entry.formName}
        </p>
      )}
      {displayFields.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {displayFields.map((f, i) => (
            <div key={i}>
              <span className="text-[10px] text-fg-subtle-alt uppercase font-semibold" style={{ fontFamily: "Outfit, sans-serif" }}>
                {f.label}
              </span>
              <p className="text-[11px] text-fg-secondary-alt font-medium truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                {f.value}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
          {entry.details?.primary || ""}
        </p>
      )}
    </div>
  );
}

function StageBlock({ entry }: { entry: ActivityLogEntry }) {
  const from = entry.fromStage || "";
  const to = entry.toStage || entry.details?.primary || "";
  return (
    <div className="mt-2 flex items-center gap-2 text-xs" style={{ fontFamily: "Outfit, sans-serif" }}>
      {from && <span className="text-fg-muted-alt bg-surface-muted-alt px-2 py-0.5 rounded">{from}</span>}
      {from && <ChevronRight className="w-3.5 h-3.5 text-fg-subtle-alt flex-shrink-0" />}
      {to && <span className="text-primary-fg-700 bg-primary-50 px-2 py-0.5 rounded font-semibold">{to}</span>}
      {!from && !to && (
        <span className="text-fg-muted-alt">{entry.details?.primary || ""}</span>
      )}
    </div>
  );
}

function FieldUpdateBlock({ entry }: { entry: ActivityLogEntry }) {
  const label = entry.fieldLabel || "";
  const oldVal = entry.oldValue;
  const newVal = entry.newValue || entry.details?.primary || "";
  return (
    <div className="mt-2 space-y-0.5">
      {label && <p className="text-[11px] text-fg-subtle-alt font-semibold uppercase" style={{ fontFamily: "Outfit, sans-serif" }}>{label}</p>}
      <div className="flex items-center gap-2 text-xs flex-wrap" style={{ fontFamily: "Outfit, sans-serif" }}>
        {oldVal && (
          <>
            <span className="text-fg-subtle-alt line-through">{oldVal}</span>
            <ChevronRight className="w-3.5 h-3.5 text-fg-subtle-alt flex-shrink-0" />
          </>
        )}
        <span className="text-fg-soft-alt2 font-semibold">{newVal}</span>
      </div>
    </div>
  );
}

function GenericBlock({ entry }: { entry: ActivityLogEntry }) {
  const primary = entry.details?.primary || entry.title || entry.description || "";
  const secondary = entry.details?.secondary || "";
  return (
    <div className="mt-1.5 space-y-0.5">
      {primary && (
        <p className="text-xs text-fg-secondary-alt font-medium" style={{ fontFamily: "Outfit, sans-serif" }}>{primary}</p>
      )}
      {secondary && (
        <p className="text-xs text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>{secondary}</p>
      )}
      {entry.sourceStepName && (
        <p className="text-[11px] text-fg-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>via {entry.sourceStepName}</p>
      )}
    </div>
  );
}

function ScribeBlock({
  entry,
  clientName,
  onFillWithAi,
  onViewTranscript,
}: {
  entry: ActivityLogEntry;
  clientName?: string;
  onFillWithAi?: (scribeData: {
    transcriptPreview?: string;
    diagnosis?: string;
    chiefComplaint?: string;
    extractedData?: any;
    scribeSessionId?: string;
  }) => void;
  onViewTranscript?: (sessionId: string) => void;
}) {
  const [isFilling, setIsFilling] = useState(false);
  const [isFilled, setIsFilled] = useState(false);
  const session = entry.scribeSessionId ? getScribeSessionById(entry.scribeSessionId) : null;
  const duration = entry.durationSeconds
    ? formatDuration(entry.durationSeconds)
    : session?.durationSeconds
      ? formatDuration(session.durationSeconds)
      : "";

  const isAlreadyFilled = entry.filledWithAi === true || session?.filledWithAi === true || isFilled;

  const handleFill = () => {
    if (!onFillWithAi) return;
    setIsFilling(true);
    onFillWithAi({
      transcriptPreview: entry.transcriptPreview || session?.transcript?.fullText?.slice(0, 320),
      diagnosis: entry.diagnosis || session?.extractedData?.diagnosis,
      chiefComplaint: entry.chiefComplaint || session?.extractedData?.chiefComplaint,
      extractedData: entry.extractedData || session?.extractedData,
      scribeSessionId: entry.scribeSessionId,
    });
    if (entry.scribeSessionId) {
      markScribeSessionFilledWithAi(entry.scribeSessionId);
      markActivityFilledWithAi(entry.scribeSessionId);
    }
    setTimeout(() => {
      setIsFilling(false);
      setIsFilled(true);
      toast.success("Fields filled from AI Scribe!");
    }, 700);
  };

  return (
    <div className="space-y-2 pt-0.5">
      {duration && (
        <div className="text-xs text-fg-muted font-medium" style={{ fontFamily: "Outfit, sans-serif" }}>
          Duration: <span className="text-fg-secondary font-semibold">{duration}</span>
        </div>
      )}

      <div className="flex items-center gap-2">
        {onFillWithAi && (
          <button
            type="button"
            onClick={handleFill}
            disabled={isFilling}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis shadow-xs transition-all cursor-pointer active:scale-95"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <Sparkles className="w-3.5 h-3.5 text-primary-fg-400" />
            <span>{isFilling ? "Filling Fields..." : "Fill with AI"}</span>
          </button>
        )}

        {entry.scribeSessionId && onViewTranscript && (
          <button
            type="button"
            onClick={() => onViewTranscript(entry.scribeSessionId!)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-fg-secondary-alt bg-surface hover:bg-surface-subtle border border-line-alt shadow-xs transition-all cursor-pointer active:scale-95"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <FileText className="w-3.5 h-3.5 text-fg-muted-alt" />
            <span>View Scribe</span>
          </button>
        )}
      </div>
    </div>
  );
}

function ReminderBlock({
  entry,
  onEntryUpdated,
}: {
  entry: ActivityLogEntry;
  onEntryUpdated?: (updated: ActivityLogEntry) => void;
}) {
  const { user } = useAuth();
  const { teamMembers } = useTeamMembers();
  const { createTask } = useTasks();
  const [commentText, setCommentText] = useState("");
  const [commentMentions, setCommentMentions] = useState<ReminderAssignee[]>([]);

  const isDone = entry.status === "completed" || entry.status === "Completed" || entry.status === "done";
  const assignees = entry.assignedMembers || [];
  const comments = entry.comments || [];
  const noteText = entry.reminderNote || entry.details?.primary || "";

  const handleToggleDone = () => {
    const updated = toggleReminderDone(entry.id, user);
    if (updated) {
      onEntryUpdated?.(updated as unknown as ActivityLogEntry);
      toast.success(updated.status === "completed" ? "Reminder marked as done" : "Reminder reopened");
    }
  };

  const handlePostComment = () => {
    const trimmed = commentText.trim();
    if (!trimmed) {
      toast.error("Please enter a comment");
      return;
    }
    const resolvedMentions = extractMentionedMembers(trimmed, teamMembers, commentMentions);
    const updated = addReminderComment(entry.id, trimmed, user, resolvedMentions);
    if (updated) {
      onEntryUpdated?.(updated as unknown as ActivityLogEntry);
      setCommentText("");
      setCommentMentions([]);
      toast.success("Comment added to reminder");
    }
  };

  return (
    <div className="mt-1 space-y-2.5">
      {/* Note body with blue @mentions */}
      <p
        className={`text-xs leading-relaxed whitespace-pre-wrap ${isDone ? "text-fg-muted-alt line-through" : "text-fg-soft-alt2 font-medium"
          }`}
        style={{ fontFamily: "Outfit, sans-serif" }}
      >
        {renderTextWithMentions(noteText, assignees, teamMembers)}
      </p>

      {/* Assigned members & creator row */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-fg-muted-alt">
        <div className="flex items-center gap-2 flex-wrap" style={{ fontFamily: "Outfit, sans-serif" }}>
          {assignees.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-fg-subtle-alt">For:</span>
              {assignees.map((m) => (
                <span key={String(m.id || m.name)} className="text-primary-fg-600 font-semibold">
                  @{m.name}
                </span>
              ))}
            </div>
          )}
          {entry.createdByName && (
            <span className="text-[10px] text-fg-subtle-alt">
              · Set by {entry.createdByName}
            </span>
          )}
        </div>

        {/* Mark Done button (only when pending) */}
        {!isDone && (
          <button
            type="button"
            onClick={handleToggleDone}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer active:scale-95 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis shadow-xs"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <Check className="w-3.5 h-3.5" />
            <span>Mark Done</span>
          </button>
        )}
      </div>

      {/* Comments thread */}
      <div className="pt-2 border-t border-line-subtle-alt space-y-2">
        {comments.length > 0 && (
          <div className="space-y-1.5">
            {comments.map((cmt) => (
              <div
                key={cmt.id}
                className="bg-surface-subtle/90 border border-line-subtle-alt rounded-lg px-2.5 py-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-fg-soft-alt2 truncate">
                    {cmt.authorName}
                  </span>
                  <span className="text-[10px] text-fg-subtle-alt whitespace-nowrap">
                    {formatTimestamp(cmt.createdAt)}
                  </span>
                </div>
                <p
                  className="text-xs text-fg-secondary-alt mt-0.5 leading-snug break-words"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {renderTextWithMentions(cmt.text, cmt.mentions || assignees, teamMembers)}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Inline comment input */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 min-w-0">
            <ReminderMentionInput
              value={commentText}
              onChange={setCommentText}
              teamMembers={teamMembers}
              currentUserId={user?.id}
              currentUserName={user?.name}
              onSelectMember={(member) => {
                setCommentMentions((prev) =>
                  prev.some((m) => String(m.id) === String(member.id)) ? prev : [...prev, member]
                );
              }}
              placeholder="Add a comment... (type @ to mention)"
              multiline={false}
              dropdownDirection="up"
              onSubmit={handlePostComment}
            />
          </div>
          <button
            type="button"
            onClick={handlePostComment}
            className="px-2.5 py-1.5 bg-surface hover:bg-surface-muted-alt border border-line-alt text-fg-soft-alt2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer shrink-0 flex items-center gap-1"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <Send className="w-3 h-3" />
            <span>Comment</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main card component ──────────────────────────────────────────────────────

interface ActivityCardProps {
  entry: ActivityLogEntry;
  isLast: boolean;
  onView: () => void;
  onOpenCallDetail?: (callId: string, entry?: ActivityLogEntry) => void;
  onCloseParentDrawer?: () => void;
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  clientEmail?: string;
  onAppendActivity: (entry: Omit<ActivityLogEntry, "id" | "timestamp"> & { id?: string; timestamp?: string }) => void;
  onOpenScheduleFollowUp: () => void;
  onOpenRescheduleAppointment?: () => void;
  onOpenComposePanel: (type: "whatsapp" | "sms" | "email") => void;
  onOpenThreadDrawer?: (conversationId: string, channel?: "whatsapp" | "sms" | "website") => void;
  onOpenEmailThreadDrawer?: (conversationId: string, subject?: string) => void;
  onFillWithAi?: (scribeData: {
    transcriptPreview?: string;
    diagnosis?: string;
    chiefComplaint?: string;
    extractedData?: any;
    scribeSessionId?: string;
  }) => void;
  onViewTranscript?: (sessionId: string) => void;
  onEntryUpdated?: (updated: ActivityLogEntry) => void;
  navigate: ReturnType<typeof useNavigate>;
}

function ActivityCard({
  entry,
  isLast,
  onView,
  onOpenCallDetail,
  onCloseParentDrawer,
  clientId,
  clientName,
  clientPhone,
  clientEmail,
  onAppendActivity,
  onOpenScheduleFollowUp,
  onOpenRescheduleAppointment,
  onOpenComposePanel,
  onOpenThreadDrawer,
  onOpenEmailThreadDrawer,
  onFillWithAi,
  onViewTranscript,
  onEntryUpdated,
  navigate,
}: ActivityCardProps) {
  const rawType = (entry as any).rawType || entry.type;
  const isFailed = entry.status === "failed" || entry.status === "Failed";
  const isPending = entry.status === "pending" || entry.status === "Pending";

  const session = rawType === "scribe" && entry.scribeSessionId ? getScribeSessionById(entry.scribeSessionId) : null;


  // Determine heading
  const heading = (() => {
    if (rawType === "call" || rawType === "outbound_call") {
      const dir = entry.direction === "inbound" ? "Inbound" : "Outbound";
      return `${dir} Call${entry.status === "completed" || entry.status === "Completed" ? " Completed" : entry.status === "failed" || entry.status === "Failed" ? " Failed" : ""}`;
    }
    if (rawType === "inbound_call") return "Inbound Call Received";
    if (rawType === "failed_call") return "Outbound Call Failed";
    if (rawType === "scribe") {
      const isUpload =
        (entry as any).audioInputMode === "upload" ||
        (entry as any).inputMode === "upload" ||
        (entry as any).audioMode === "upload" ||
        session?.audioInputMode === "upload";
      return isUpload ? "Scribe Uploaded" : "Scribe Recorded";
    }
    return HEADING_BY_TYPE[rawType] || HEADING_BY_TYPE[entry.type] || entry.title || "Activity";
  })();

  // Timestamp display
  const ts = entry.timestamp || (entry.date ? `${entry.date}${entry.time ? " " + entry.time : ""}` : "");
  const displayTs = ts ? formatTimestamp(ts) : "";

  // Background + border color for icon (follows active theme emphasis tokens)
  const iconBg = "var(--emphasis-soft-alt)";
  const iconBorder = isFailed ? "#EF4444" : isPending ? "var(--fg-muted)" : "var(--emphasis-muted-alt)";

  // Build kebab actions
  const { user } = useAuth();
  const kebabActions: MenuAction[] = [];

  const isCallType = rawType === "call" || rawType === "outbound_call" || rawType === "inbound_call" || rawType === "failed_call" || (entry as any).callId;
  const now = new Date().toISOString();

  if (isCallType) {
    kebabActions.push({
      label: "Schedule Follow-Up Call",
      icon: <CalendarClock className="w-3.5 h-3.5" />,
      onClick: onOpenScheduleFollowUp,
    });
    kebabActions.push({
      label: "Call Again",
      icon: <Phone className="w-3.5 h-3.5" />,
      onClick: () => {
        toast.success(`Initiating call to ${clientName || "client"}…`);
        onAppendActivity({
          type: "outbound_call" as any,
          clientId,
          processId: entry.processId,
          processName: entry.processName,
          direction: "outbound",
          status: "scheduled",
          callId: `CALL-${Date.now()}`,
          timestamp: now,
          details: { primary: "Call Again initiated", secondary: `Following up on ${heading}` },
        });
      },
    });
  }

  if (rawType === "whatsapp") {
    kebabActions.push({
      label: "Reply",
      icon: <MessageCircle className="w-3.5 h-3.5" />,
      onClick: () => {
        if (onOpenThreadDrawer) {
          onOpenThreadDrawer(entry.refId || entry.id, "whatsapp");
        } else {
          onOpenComposePanel("whatsapp");
        }
      },
    });
  }

  if (rawType === "sms") {
    kebabActions.push({
      label: "Reply",
      icon: <MessageSquare className="w-3.5 h-3.5" />,
      onClick: () => {
        if (onOpenThreadDrawer) {
          onOpenThreadDrawer(entry.refId || entry.id, "sms");
        } else {
          onOpenComposePanel("sms");
        }
      },
    });
  }

  if (rawType === "email") {
    kebabActions.push({
      label: "Reply",
      icon: <Mail className="w-3.5 h-3.5" />,
      onClick: () => {
        if (onOpenEmailThreadDrawer) {
          onOpenEmailThreadDrawer(entry.refId || entry.id, entry.subject || entry.details?.primary);
        } else {
          onOpenComposePanel("email");
        }
      },
    });
  }

  if (rawType === "appointment_booked") {
    kebabActions.push({
      label: "Reschedule",
      icon: <CalendarClock className="w-3.5 h-3.5" />,
      onClick: () => {
        if (onOpenRescheduleAppointment) {
          onOpenRescheduleAppointment();
        }
      },
    });
    kebabActions.push({
      label: "Cancel Appointment",
      icon: <X className="w-3.5 h-3.5" />,
      danger: true,
      onClick: () => {
        toast.success("Appointment cancelled");
        onAppendActivity({
          type: "appointment_booked" as any,
          clientId,
          processId: entry.processId,
          processName: entry.processName,
          status: "cancelled",
          date: entry.date || "",
          time: entry.time || "",
          timestamp: now,
          details: { primary: "Appointment cancelled", secondary: `Was: ${entry.date || ""} ${entry.time || ""}` },
        });
      },
    });
  }

  if (rawType === "form_submitted") {
    kebabActions.push({
      label: "Resend Form",
      icon: <Send className="w-3.5 h-3.5" />,
      onClick: () => {
        toast.success(`Form resent to ${clientName || "client"}`);
        onAppendActivity({
          type: "form_submitted" as any,
          clientId,
          processId: entry.processId,
          processName: entry.processName,
          formName: entry.formName || "Form",
          status: "pending",
          fieldsSummary: [],
          timestamp: now,
          details: { primary: `Form resent: ${entry.formName || "Form"}`, secondary: `Awaiting completion by ${clientName || "client"}` },
        });
      },
    });
  }

  if (rawType === "scribe") {
    if (onFillWithAi) {
      kebabActions.push({
        label: "Fill with AI",
        icon: <Sparkles className="w-3.5 h-3.5 text-warning-fg-500" />,
        onClick: () => {
          onFillWithAi({
            transcriptPreview: entry.transcriptPreview,
            diagnosis: entry.diagnosis || entry.extractedData?.assessment,
            chiefComplaint: entry.chiefComplaint || entry.extractedData?.chiefComplaint,
            extractedData: entry.extractedData,
            scribeSessionId: entry.scribeSessionId,
          });
          toast.success("Form fields filled from AI Scribe recording!");
        },
      });
    }
    if (entry.scribeSessionId && onViewTranscript) {
      kebabActions.push({
        label: "View Scribe",
        icon: <FileText className="w-3.5 h-3.5" />,
        onClick: () => onViewTranscript(entry.scribeSessionId!),
      });
    }
  }

  if (rawType === "reminder") {
    const isRemDone = entry.status === "completed" || entry.status === "Completed" || entry.status === "done";
    if (!isRemDone) {
      kebabActions.push({
        label: "Mark as Done",
        icon: <Check className="w-3.5 h-3.5" />,
        onClick: () => {
          const updated = toggleReminderDone(entry.id, user);
          if (updated) {
            onEntryUpdated?.(updated as unknown as ActivityLogEntry);
            toast.success("Reminder marked as done");
          }
        },
      });
    }
  }

  // Render type-specific content
  const renderContent = () => {
    const t = rawType || entry.type;
    if (t === "reminder")
      return <ReminderBlock entry={entry} onEntryUpdated={onEntryUpdated} />;
    if (t === "scribe")
      return (
        <ScribeBlock
          entry={entry}
          clientName={clientName}
          onFillWithAi={onFillWithAi}
          onViewTranscript={onViewTranscript}
        />
      );
    if (t === "call" || t === "outbound_call" || t === "inbound_call" || t === "failed_call")
      return <CallBlock entry={entry} />;
    if (t === "whatsapp" || t === "sms")
      return <WhatsAppSmsBlock entry={entry} onOpenThreadDrawer={onOpenThreadDrawer} />;
    if (t === "email")
      return <EmailBlock entry={entry} onOpenEmailThreadDrawer={onOpenEmailThreadDrawer} />;
    if (
      t === "appointment_booked" ||
      t === "appointment_rescheduled" ||
      t === "appointment_completed" ||
      t === "appointment_cancelled"
    )
      return <AppointmentBlock entry={entry} />;
    if (t === "form_submitted")
      return <FormBlock entry={entry} />;
    if (t === "stage_update" || t === "stage_change")
      return <StageBlock entry={entry} />;
    if (t === "field_update")
      return <FieldUpdateBlock entry={entry} />;
    // Website message — add link
    if (t === "website_message" || t === "website") {
      return (
        <div className="mt-1.5">
          <GenericBlock entry={entry} />
          <div className="mt-2">
            <span
              onClick={(e) => {
                e.stopPropagation();
                if (onCloseParentDrawer) onCloseParentDrawer();
                navigate("/chats", { state: { clientId, channel: "website" } });
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-accent-purple-fg-700 bg-accent-purple-50 hover:bg-accent-purple-100 border border-accent-purple-200 rounded-lg transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-accent-purple-fg-600" /> View Website Chat
            </span>
          </div>
        </div>
      );
    }
    return <GenericBlock entry={entry} />;
  };

  return (
    <div className="relative flex gap-3 pb-4 last:pb-0">
      {/* Timeline line */}
      {!isLast && (
        <div
          className="absolute left-[17px] top-9 bottom-0 w-[2px] z-0"
          style={{
            backgroundColor: isPending ? "transparent" : "var(--emphasis-soft-alt)",
            backgroundImage: isPending
              ? "repeating-linear-gradient(to bottom, var(--line-strong) 0 4px, transparent 4px 8px)"
              : undefined,
          }}
        />
      )}

      {/* Icon node */}
      <div
        className="relative z-10 w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 border-2"
        style={{ backgroundColor: iconBg, borderColor: iconBorder, boxShadow: "0 2px 6px rgba(0, 0, 0, 0.18)" }}
      >
        <ActivityIcon type={rawType || entry.type} direction={entry.direction} status={entry.status} />
      </div>

      {/* Card */}
      <div
        className="flex-1 p-3 rounded-xl border border-line-alt bg-surface hover:border-emphasis-soft-alt hover:shadow-md transition-all select-none"
      >
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <span
              className="text-sm font-bold text-fg-alt leading-tight"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              {heading}
            </span>
            {/* Status pill + source step */}
            <div className="flex items-center gap-1.5 flex-wrap mt-1">
              {rawType === "scribe" ? (
                <>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success-fg-700 bg-success-50 border border-success-200/70 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3 text-success-fg-600" />
                    Saved
                  </span>
                  {entry.sourceStepName && (
                    <span className="text-[10px] text-fg-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                      via {entry.sourceStepName}
                    </span>
                  )}
                </>
              ) : rawType === "reminder" ? (
                <>
                  <StatusPill
                    status={
                      entry.status === "completed" || entry.status === "Completed"
                        ? "done"
                        : isReminderOverdue(entry.reminderDate, entry.reminderTime, entry.status)
                          ? "overdue"
                          : "pending"
                    }
                  />
                  {entry.reminderDate && (
                    <span className="text-[10px] text-fg-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Due {formatReminderDateDisplay(entry.reminderDate, entry.reminderTime)}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <StatusPill status={entry.status || "completed"} />
                  {entry.sourceStepName && (
                    <span className="text-[10px] text-fg-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                      via {entry.sourceStepName}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <span
              className="text-[11px] text-fg-subtle-alt whitespace-nowrap"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {displayTs}
            </span>
            {!["process_entry", "stage_update", "stage_change", "process_completed", "scribe"].includes(rawType) && kebabActions.length > 0 && (
              <KebabMenu actions={kebabActions} />
            )}
          </div>
        </div>

        {/* Separator */}
        <div className="border-t border-line-subtle-alt my-2" />

        {/* Type-specific content + kebab spacer */}
        <div>
          {renderContent()}
        </div>
      </div>
    </div>
  );
}

// ─── Threaded card for WhatsApp / SMS conversations ─────────────────────────

export interface ThreadGroup {
  id: string;
  type: "whatsapp" | "sms";
  refId: string;
  phone: string;
  entries: ActivityLogEntry[]; // Ascending order: oldest -> newest
  latestTimestamp: string;
}

export type TimelineItem =
  | { isThread: false; entry: ActivityLogEntry }
  | { isThread: true; group: ThreadGroup };

function groupTimelineItems(displayedEntries: ActivityLogEntry[]): TimelineItem[] {
  const result: TimelineItem[] = [];
  let currentGroup: ThreadGroup | null = null;

  for (const entry of displayedEntries) {
    const rawType = (entry as any).rawType || entry.type;
    const isWpOrSms = rawType === "whatsapp" || rawType === "sms";

    if (isWpOrSms) {
      const refId = entry.refId || entry.phoneNumber || entry.clientId || "default";
      if (currentGroup && currentGroup.type === rawType && currentGroup.refId === refId) {
        currentGroup.entries.push(entry);
      } else {
        if (currentGroup) {
          result.push({ isThread: true, group: currentGroup });
        }
        currentGroup = {
          id: `group-${entry.id}`,
          type: rawType as "whatsapp" | "sms",
          refId,
          phone: entry.phoneNumber || "",
          entries: [entry],
          latestTimestamp: entry.timestamp || entry.date || "",
        };
      }
    } else {
      if (currentGroup) {
        result.push({ isThread: true, group: currentGroup });
        currentGroup = null;
      }
      result.push({ isThread: false, entry });
    }
  }

  if (currentGroup) {
    result.push({ isThread: true, group: currentGroup });
  }

  // Ensure entries inside each thread group are sorted ASCENDING (oldest -> newest)
  for (const item of result) {
    if (item.isThread) {
      item.group.entries.sort((a, b) => {
        const ta = new Date(a.timestamp || a.date || "").getTime();
        const tb = new Date(b.timestamp || b.date || "").getTime();
        if (ta !== tb) return ta - tb;
        return ((a as any).seq ?? 0) - ((b as any).seq ?? 0);
      });
    }
  }

  return result;
}

function ThreadedCard({
  group,
  isLast,
  onOpenComposePanel,
  onOpenThreadDrawer,
}: {
  group: ThreadGroup;
  isLast: boolean;
  onOpenComposePanel: (type: "whatsapp" | "sms" | "email") => void;
  onOpenThreadDrawer?: (convId: string, channel?: "whatsapp" | "sms" | "website") => void;
}) {
  const isWhatsapp = group.type === "whatsapp";
  const title = isWhatsapp ? "WhatsApp Conversation" : "SMS Conversation";
  const latestTs = formatTimestamp(group.latestTimestamp);
  const iconBg = isWhatsapp ? "#DCFCE7" : "#E0E7FF";

  const kebabActions: MenuAction[] = [
    {
      label: "Reply",
      icon: isWhatsapp ? <MessageCircle className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />,
      onClick: () => {
        if (onOpenThreadDrawer) {
          onOpenThreadDrawer(group.refId, group.type);
        } else {
          onOpenComposePanel(group.type);
        }
      },
    },
  ];

  return (
    <div className="relative flex gap-3 pb-4 last:pb-0">
      {!isLast && <div className="absolute left-[17px] top-9 bottom-0 w-[2px] z-0 bg-emphasis-soft-alt" />}
      <div className="relative z-10 w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 border-2" style={{ backgroundColor: "var(--emphasis-soft-alt)", borderColor: "var(--emphasis-muted-alt)", boxShadow: "0 2px 6px rgba(0, 0, 0, 0.18)" }}>
        {isWhatsapp ? <MessageCircle className="w-4 h-4 text-fg-on-emphasis" /> : <MessageSquare className="w-4 h-4 text-fg-on-emphasis" />}
      </div>

      <div className="flex-1 p-3 rounded-xl border border-line-alt bg-surface hover:border-emphasis-soft-alt hover:shadow-md transition-all select-none space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                {title}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-success-100 text-success-fg-800">
                {group.entries.length} {group.entries.length === 1 ? "message" : "messages"}
              </span>
            </div>
            {group.phone && <p className="text-[11px] text-fg-subtle-alt mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>{group.phone}</p>}
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <span className="text-[11px] text-fg-subtle-alt whitespace-nowrap" style={{ fontFamily: "Outfit, sans-serif" }}>{latestTs}</span>
            <KebabMenu actions={kebabActions} />
          </div>
        </div>

        <div className="border-t border-line-subtle-alt my-2" />

        {/* Threaded message list in ascending order */}
        <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
          {group.entries.map((entry) => {
            const dir = (entry.direction as "sent" | "received") || "sent";
            const text = entry.messageText || entry.details?.primary || "";
            const msgTs = formatTimestamp(entry.timestamp || entry.date || "");
            return (
              <div key={entry.id} className="space-y-1">
                <div className={`flex items-center justify-between text-[10px] text-fg-subtle-alt px-1`} style={{ fontFamily: "Outfit, sans-serif" }}>
                  <span>{dir === "sent" ? "Sent" : "Received"} · {msgTs}</span>
                  <StatusPill status={entry.status || "delivered"} />
                </div>
                <ChatBubble text={text} direction={dir} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface ActivityTabProps {
  activity: ActivityLogEntry[];
  onOpenActivity?: (entry: ActivityLogEntry) => void;
  onOpenCallDetail?: (callId: string, entry?: ActivityLogEntry) => void;
  clientId?: string;
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  processTabs?: { id: string; name: string }[];
  activeProcessTab?: string;
  onProcessTabChange?: (tabId: string) => void;
  onCloseParentDrawer?: () => void;
  emptyMessage?: string;
  hideActivityCards?: boolean;
  /** Called when user clicks "Create New Appointment" in the Appointment compose panel */
  onOpenScheduleAppointment?: () => void;
  processId?: string;
  processName?: string;
  appointmentId?: string;
  invoiceId?: string;
  claimId?: string;
  balanceDue?: number;
  availableDeposit?: number;
  onRecordPayment?: (payment: {
    amount: number;
    method: string;
    date: string;
    reference?: string;
    notes?: string;
  }) => void;
  onFillWithAi?: (scribeData: {
    transcriptPreview?: string;
    diagnosis?: string;
    chiefComplaint?: string;
    extractedData?: any;
    scribeSessionId?: string;
  }) => void;
}

// ─── Shared deduplicating merge helper ───────────────────────────────────────

export function mergeActivityEntries(
  existing: ActivityLogEntry[],
  incoming: ActivityLogEntry[]
): ActivityLogEntry[] {
  const existingById = new Map<string, ActivityLogEntry>();
  existing.forEach((e) => {
    if (e.id) existingById.set(e.id, e);
  });

  // Prefer whichever version of a matching entry is fresher (prevents stale parent props from reverting updates)
  const resolvedIncoming = incoming.map((inc) => {
    if (!inc.id) return inc;
    const prev = existingById.get(inc.id);
    if (!prev) return inc;
    const prevUpdated = prev.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
    const incUpdated = inc.updatedAt ? new Date(inc.updatedAt).getTime() : 0;
    if (prevUpdated > incUpdated) return prev;
    if (prevUpdated === incUpdated && (prev.comments?.length || 0) > (inc.comments?.length || 0)) {
      return prev;
    }
    return inc;
  });

  const incomingIds = new Set(resolvedIncoming.map((e) => e.id).filter(Boolean));
  const incomingActionIds = new Set(resolvedIncoming.map((e) => (e as any).clientActionId).filter(Boolean));

  const existingKeep = existing.filter((e) => {
    if (e.id && incomingIds.has(e.id)) return false;
    if ((e as any).clientActionId && incomingActionIds.has((e as any).clientActionId)) return false;
    const isDuplicate = resolvedIncoming.some((inc) => {
      if (inc.type !== e.type) return false;
      const tInc = new Date(inc.timestamp || inc.date || "").getTime();
      const tExist = new Date(e.timestamp || e.date || "").getTime();
      if (isNaN(tInc) || isNaN(tExist)) return false;
      if (Math.abs(tInc - tExist) > 2000) return false;
      return (inc.details?.primary || "") === (e.details?.primary || "");
    });
    return !isDuplicate;
  });

  return [...resolvedIncoming, ...existingKeep];
}

// ─── Main export ──────────────────────────────────────────────────────────────

export default function ActivityTab({
  activity = [],
  onOpenActivity,
  onOpenCallDetail,
  clientId,
  clientName,
  clientEmail,
  clientPhone,
  processTabs,
  activeProcessTab,
  onProcessTabChange,
  onCloseParentDrawer,
  emptyMessage = "No activity yet",
  hideActivityCards = false,
  onOpenScheduleAppointment,
  processId,
  processName,
  appointmentId,
  invoiceId,
  claimId,
  balanceDue,
  availableDeposit,
  onRecordPayment,
  onFillWithAi,
}: ActivityTabProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { teamMembers } = useTeamMembers();
  const { createTask } = useTasks();
  const { findOrCreateConversationForClient, sendMessage, sendTemplate } = useConversations();

  const normalizedClientId = clientId ? String(clientId) : "";

  // Scribe Modal & Transcript Drawer states
  const [showScribeModal, setShowScribeModal] = useState(false);
  const [showSessionNoteEditor, setShowSessionNoteEditor] = useState(false);
  const [showTranscriptDrawer, setShowTranscriptDrawer] = useState(false);
  const [selectedTranscriptSession, setSelectedTranscriptSession] = useState<ScribeSession | null>(null);

  useEffect(() => {
    if (!normalizedClientId) {
      console.warn("[ActivityTab] Warning: ActivityTab mounted with falsy clientId:", clientId);
    }
  }, [normalizedClientId, clientId]);

  const [activeActionTab, setActiveActionTab] = useState<string>("reminder");
  const [actionText, setActionText] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [paymentAmount, setPaymentAmount] = useState<string>(() =>
    balanceDue !== undefined && balanceDue > 0 ? String(Math.round(balanceDue * 100) / 100) : ""
  );
  const [paymentMethod, setPaymentMethod] = useState<string>("Bank Transfer");
  const [paymentType, setPaymentType] = useState<string>("Self-Pay");
  const [configuredMethods, setConfiguredMethods] = useState<PaymentOptionItem[]>(getActivePaymentMethods);
  const [configuredTypes, setConfiguredTypes] = useState<PaymentOptionItem[]>(getActivePaymentTypes);
  const [paymentSettingsOpen, setPaymentSettingsOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      setConfiguredMethods(getActivePaymentMethods());
      setConfiguredTypes(getActivePaymentTypes());
    };
    window.addEventListener(PAYMENT_SETTINGS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PAYMENT_SETTINGS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const [paymentDate, setPaymentDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [paymentReference, setPaymentReference] = useState<string>("");
  const [paymentNotes, setPaymentNotes] = useState<string>("");

  useEffect(() => {
    if (balanceDue !== undefined && balanceDue > 0) {
      setPaymentAmount(String(Math.round(balanceDue * 100) / 100));
    }
  }, [balanceDue]);

  // Activity (reminder) compose state
  const getTodayDateStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const getDefaultTimeStr = () => {
    const nextHour = (new Date().getHours() + 1) % 24;
    return `${String(nextHour).padStart(2, "0")}:00`;
  };
  const [reminderNote, setReminderNote] = useState("");
  const [reminderDate, setReminderDate] = useState<string>(() => getTodayDateStr());
  const [reminderTime, setReminderTime] = useState<string>(() => getDefaultTimeStr());
  const [reminderAssignees, setReminderAssignees] = useState<ReminderAssignee[]>([]);
  const [assigneePickerMode, setAssigneePickerMode] = useState<AssigneePickerMode>("user");
  const [selectedActivityDept, setSelectedActivityDept] = useState("");
  const [showMemberDropdown, setShowMemberDropdown] = useState(false);
  const memberDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showMemberDropdown) return;
    const handleOutside = (e: MouseEvent) => {
      if (memberDropdownRef.current && !memberDropdownRef.current.contains(e.target as Node)) {
        setShowMemberDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showMemberDropdown]);

  // Horizontal scroller state for Activity action pills
  const actionTabsScrollRef = useRef<HTMLDivElement>(null);
  const hoverScrollRafRef = useRef<number | null>(null);
  const hoverScrollDirRef = useRef<"left" | "right" | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateActionTabsScroll = () => {
    const el = actionTabsScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  const stopHoverScroll = () => {
    hoverScrollDirRef.current = null;
    if (hoverScrollRafRef.current !== null) {
      cancelAnimationFrame(hoverScrollRafRef.current);
      hoverScrollRafRef.current = null;
    }
  };

  const startHoverScroll = (direction: "left" | "right") => {
    if (hoverScrollDirRef.current === direction && hoverScrollRafRef.current !== null) return;
    stopHoverScroll();
    hoverScrollDirRef.current = direction;
    let lastTime = performance.now();

    const step = (now: number) => {
      const el = actionTabsScrollRef.current;
      if (!el || !hoverScrollDirRef.current) return;
      const dt = Math.min(32, now - lastTime) / 1000;
      lastTime = now;
      const delta = (hoverScrollDirRef.current === "right" ? 1 : -1) * 220 * dt;
      el.scrollLeft += delta;
      updateActionTabsScroll();

      const atEnd =
        (hoverScrollDirRef.current === "right" &&
          el.scrollLeft + el.clientWidth >= el.scrollWidth - 1) ||
        (hoverScrollDirRef.current === "left" && el.scrollLeft <= 1);
      if (atEnd) {
        stopHoverScroll();
        return;
      }
      hoverScrollRafRef.current = requestAnimationFrame(step);
    };

    hoverScrollRafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    updateActionTabsScroll();
    const el = actionTabsScrollRef.current;
    if (!el) return;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateActionTabsScroll) : null;
    ro?.observe(el);
    window.addEventListener("resize", updateActionTabsScroll);
    return () => {
      stopHoverScroll();
      ro?.disconnect();
      window.removeEventListener("resize", updateActionTabsScroll);
    };
  }, []);

  const scrollActionTabs = (direction: "left" | "right") => {
    const el = actionTabsScrollRef.current;
    if (!el) return;
    stopHoverScroll();
    el.scrollBy({ left: direction === "left" ? -160 : 160, behavior: "smooth" });
  };

  const handleActionTabsMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = actionTabsScrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 4) return;
    const rect = el.getBoundingClientRect();
    const edgeThreshold = 34;
    const x = e.clientX - rect.left;
    if (x >= rect.width - edgeThreshold && el.scrollLeft + el.clientWidth < el.scrollWidth - 2) {
      startHoverScroll("right");
    } else if (x <= edgeThreshold && el.scrollLeft > 2) {
      startHoverScroll("left");
    } else {
      stopHoverScroll();
    }
  };

  const handleActionTabsWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = actionTabsScrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 4) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      stopHoverScroll();
      el.scrollLeft += e.deltaY;
      updateActionTabsScroll();
    }
  };

  // Conversation Thread Drawer state
  const [showThreadDrawer, setShowThreadDrawer] = useState(false);
  const [threadDrawerConversationId, setThreadDrawerConversationId] = useState<string>("");
  const [threadDrawerChannel, setThreadDrawerChannel] = useState<"whatsapp" | "sms" | "website">("whatsapp");

  // Email Thread Drawer state
  const [showEmailThreadDrawer, setShowEmailThreadDrawer] = useState(false);
  const [emailThreadId, setEmailThreadId] = useState<string>("");
  const [emailThreadSubject, setEmailThreadSubject] = useState<string>("");

  // Live activity from engine (starts from prop, updates on appendActivity)
  const [liveActivity, setLiveActivity] = useState<ActivityLogEntry[]>(activity);

  // Compose panel override: allow kebab "Reply" actions to open the right panel
  const [forcedPanel, setForcedPanel] = useState<"whatsapp" | "sms" | "email" | null>(null);

  // WhatsApp gear and template state
  const [globalTemplates] = useWhatsappTemplates();
  const [showWpGearMenu, setShowWpGearMenu] = useState(false);
  const [showWpTemplateModal, setShowWpTemplateModal] = useState(false);
  const [wpSelectedTplId, setWpSelectedTplId] = useState("");

  const approvedTemplates = globalTemplates.filter((t) => t.approvalStatus === "approved" || !t.approvalStatus);

  // Schedule Call Drawer state
  const [showScheduleCallDrawer, setShowScheduleCallDrawer] = useState(false);
  const [scMode, setScMode] = useState<"schedule" | "reschedule">("schedule");
  const [scFormValues, setScFormValues] = useState<ScheduleCallFormValues>({
    client: null,
    clientSearch: "",
    process: "",
    stage: "",
    calendarMonth: new Date(),
    selectedDate: null,
    hour: new Date().getHours(),
    minute: new Date().getMinutes(),
  });
  const [scIsSaving, setScIsSaving] = useState(false);
  const [currentCallActionId, setCurrentCallActionId] = useState("");

  // Schedule Appointment Drawer state
  const [showScheduleApptDrawer, setShowScheduleApptDrawer] = useState(false);
  const [apptMode, setApptMode] = useState<"create" | "reschedule">("create");
  const [apptIsSaving, setApptIsSaving] = useState(false);
  const [currentApptActionId, setCurrentApptActionId] = useState("");
  const [apptFormValues, setApptFormValues] = useState<BookingFormValues>({
    title: "Follow-up Consultation",
    description: "",
    note: "",
    tags: "",
    processId: "Patient Intake",
    stageId: "Initial Contact",
    date: new Date().toISOString().split("T")[0],
    startHour: 10,
    startMinute: 0,
    sessionType: "video",
    client: {
      id: 1,
      name: clientName || "Client",
      email: clientEmail || "client@email.com",
      phone: clientPhone || "555-0100",
    },
    provider: { id: 1, name: "John Smith", email: "john.smith@healthcare.com" },
  });

  const processStagesMap: Record<string, string[]> = {
    "Patient Intake": ["Initial Contact", "Insurance Verify", "Schedule Appointment"],
    "Follow-up Calls": ["Post-Visit Check", "Medication Reminder", "Follow-up"],
    "Payment Reminder": ["Billing Inquiry", "Issue Resolution", "Payment Notice", "Payment Collected"],
    "Appointment Scheduling": ["Slot Selection", "Confirmation"],
    "Insurance Verification": ["Document Check", "Verification", "Approval"],
  };

  const lockedClientForTab: ScheduleCallClientOption = {
    id: clientId || "CL-001",
    name: clientName || "Client",
    email: clientEmail || "client@email.com",
    phone: clientPhone || "555-0100",
    countryCode: "+1",
    countryFlag: "🇺🇸",
    country: "US",
    status: "Active",
    processes: processTabs ? processTabs.filter((p) => p.id !== "all").map((p) => p.name) : ["Patient Intake", "Follow-up Calls"],
  };

  const handleOpenScheduleCall = (mode: "schedule" | "reschedule" = "schedule", entry?: ActivityLogEntry) => {
    setScMode(mode);
    setCurrentCallActionId(`act-call-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    const proc = entry?.processName || (processTabs && processTabs.length > 1 ? processTabs[1].name : "Patient Intake");
    const stg = proc && processStagesMap[proc] ? processStagesMap[proc][0] : "";
    setScFormValues({
      client: lockedClientForTab,
      clientSearch: "",
      process: proc,
      stage: stg,
      calendarMonth: new Date(),
      selectedDate: new Date(),
      hour: new Date().getHours() + 1,
      minute: 0,
    });
    setShowScheduleCallDrawer(true);
  };

  const handleScheduleCallSave = () => {
    if (!scFormValues.selectedDate || scIsSaving) return;
    setScIsSaving(true);
    setTimeout(() => {
      const dateStr = `${scFormValues.selectedDate!.getFullYear()}-${String(scFormValues.selectedDate!.getMonth() + 1).padStart(2, "0")}-${String(scFormValues.selectedDate!.getDate()).padStart(2, "0")}`;
      const timeStr = `${String(scFormValues.hour).padStart(2, "0")}:${String(scFormValues.minute).padStart(2, "0")}`;

      const created = handleAppend({
        clientActionId: currentCallActionId,
        type: "call" as any,
        clientId: normalizedClientId,
        processId: scFormValues.process,
        processName: scFormValues.process,
        direction: "outbound",
        status: "scheduled",
        callId: `CALL-${Date.now()}`,
        nextScheduledCall: { date: dateStr, time: timeStr },
        timestamp: new Date().toISOString(),
        details: {
          primary: `Follow-up call scheduled`,
          secondary: `Date: ${dateStr} at ${timeStr}${scFormValues.process ? ` · ${scFormValues.process}` : ""}`,
        },
      });

      if (!created) {
        toast.error("Couldn't save this activity — client context missing");
        setScIsSaving(false);
        return;
      }

      toast.success(`Call scheduled for ${scFormValues.client?.name || clientName || "client"} on ${dateStr} at ${timeStr}`);
      setScIsSaving(false);
      setShowScheduleCallDrawer(false);
    }, 400);
  };

  const handleOpenScheduleAppt = (mode: "create" | "reschedule" = "create") => {
    setApptMode(mode);
    setCurrentApptActionId(`act-appt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    setApptFormValues((prev) => ({
      ...prev,
      title: mode === "reschedule" ? "Rescheduled Appointment" : "Follow-up Consultation",
      client: {
        id: 1,
        name: clientName || "Client",
        email: clientEmail || "client@email.com",
        phone: clientPhone || "555-0100",
      },
    }));
    setShowScheduleApptDrawer(true);
  };

  const handleScheduleApptSave = () => {
    if (apptIsSaving) return;
    setApptIsSaving(true);
    const timeStr = `${String(apptFormValues.startHour).padStart(2, "0")}:${String(apptFormValues.startMinute).padStart(2, "0")}`;
    const created = handleAppend({
      clientActionId: currentApptActionId,
      type: "appointment_booked" as any,
      clientId: normalizedClientId,
      processId: apptFormValues.processId,
      processName: apptFormValues.processId,
      status: "scheduled",
      date: apptFormValues.date,
      time: timeStr,
      appointmentTitle: apptFormValues.title.trim() || "Appointment",
      location: apptFormValues.sessionType === "inPerson" ? "In-Person" : "Video Call",
      notes: apptFormValues.note || apptFormValues.description || "",
      timestamp: new Date().toISOString(),
      details: {
        primary: apptFormValues.title.trim() || "Appointment Booked",
        secondary: `${apptFormValues.date} at ${timeStr} · ${apptFormValues.provider?.name || "Provider"}`,
      },
    });

    try {
      appointmentService.createAppointment({
        clientName: apptFormValues.client?.name || clientName || "Client",
        clientEmail: apptFormValues.client?.email || clientEmail || "",
        clientPhone: apptFormValues.client?.phone || clientPhone || "",
        employeeId: apptFormValues.provider?.id || 1,
        serviceId: apptFormValues.serviceId ? Number(apptFormValues.serviceId) : 1,
        date: apptFormValues.date,
        time: timeStr,
        duration: 60,
        notes: apptFormValues.note || apptFormValues.description || undefined,
        title: apptFormValues.title.trim() || "Appointment",
        clientId: normalizedClientId,
        location: apptFormValues.sessionType === "inPerson" ? "In-Person" : "Video Call",
        sessionType: apptFormValues.sessionType,
        processId: apptFormValues.processId,
        stageId: apptFormValues.stageId,
        generateInvoice: apptFormValues.generateInvoice ?? hasAppointmentInvoiceAutomation(apptFormValues.processId),
        lineItems: apptFormValues.lineItems,
        discountAmount: apptFormValues.discountAmount,
        source: "screen",
      });
    } catch (e) {
      console.warn("[ActivityTab] Error calling createAppointment:", e);
    }

    if (!created) {
      toast.error("Couldn't save this activity — client context missing");
      setApptIsSaving(false);
      return;
    }

    toast.success(`Appointment ${apptMode === "reschedule" ? "rescheduled" : "booked"} successfully!`);
    setApptIsSaving(false);
    setShowScheduleApptDrawer(false);
  };

  // Keep liveActivity in sync with incoming prop without discarding local/engine entries
  useEffect(() => {
    setLiveActivity((prev) => mergeActivityEntries(prev, activity));
  }, [activity]);

  // Subscribe to engine events for this client
  useEffect(() => {
    if (!normalizedClientId) return;
    const unsub = subscribeToActivity(normalizedClientId, (entries) => {
      setLiveActivity((prev) => mergeActivityEntries(prev, entries as unknown as ActivityLogEntry[]));
    });
    return unsub;
  }, [normalizedClientId]);

  // When forced panel opens, also set the active action tab
  useEffect(() => {
    if (forcedPanel) {
      setActiveActionTab(forcedPanel);
    }
  }, [forcedPanel]);

  const getActiveProcessPayload = () => {
    if (!activeProcessTab || activeProcessTab === "all") return { processId: undefined, processName: undefined };
    const matched = processTabs?.find((p) => p.id === activeProcessTab);
    return {
      processId: activeProcessTab,
      processName: matched?.name || activeProcessTab,
    };
  };

  // Helper: append via engine (returns created entry or null on failure)
  const handleAppend = (
    entry: Omit<ActivityLogEntry, "id" | "timestamp"> & { id?: string; timestamp?: string }
  ): ActivityLogEntry | null => {
    if (!normalizedClientId) {
      console.error("[ActivityTab] appendActivity skipped: missing clientId", entry);
      return null;
    }
    const procPayload = getActiveProcessPayload();
    const enriched = {
      processId: entry.processId || procPayload.processId,
      processName: entry.processName || procPayload.processName,
      ...entry,
      clientId: normalizedClientId,
    } as any;

    const created = appendActivity(enriched) as unknown as ActivityLogEntry;
    if (created) {
      setLiveActivity((prev) => [created, ...prev]);
    }
    return created;
  };

  // Helper to deduplicate items by ID
  const deduplicateActivities = (entries: ActivityLogEntry[]): ActivityLogEntry[] => {
    const seenIds = new Set<string>();
    return entries.filter((e) => {
      if (e.id && seenIds.has(e.id)) return false;
      if (e.id) seenIds.add(e.id);
      return true;
    });
  };

  const sorted = deduplicateActivities([...liveActivity]).sort((a, b) => {
    const ta = new Date(a.timestamp || a.date || "").getTime();
    const tb = new Date(b.timestamp || b.date || "").getTime();
    if (ta !== tb) return tb - ta; // newest first
    return ((b as any).seq ?? 0) - ((a as any).seq ?? 0);
  });

  // Timeline shows all activities, filtered only by process if a specific process is selected
  const displayed = activeProcessTab && activeProcessTab !== "all"
    ? sorted.filter((e) => (e as any).processId === activeProcessTab || (e as any).processName === activeProcessTab || !(e as any).processId)
    : sorted;
  const timelineItems = groupTimelineItems(displayed);

  const handleCardView = (entry: ActivityLogEntry) => {
    const rawType = (entry as any).rawType || entry.type;
    const isCallType = ["call", "outbound_call", "inbound_call", "failed_call"].includes(rawType) ||
      ["call", "outbound_call", "inbound_call", "failed_call"].includes(entry.type) ||
      !!(entry as any).callId;

    if (isCallType) {
      const callId = (entry as any).callId || entry.refId || entry.id;
      if (onOpenCallDetail) onOpenCallDetail(callId, entry);
      if (onOpenActivity) onOpenActivity(entry);
      return;
    }
    if (rawType === "whatsapp" || entry.type === "whatsapp") {
      setThreadDrawerConversationId(entry.refId || entry.id);
      setThreadDrawerChannel("whatsapp");
      setShowThreadDrawer(true);
      return;
    }
    if (rawType === "sms" || entry.type === "sms") {
      setThreadDrawerConversationId(entry.refId || entry.id);
      setThreadDrawerChannel("sms");
      setShowThreadDrawer(true);
      return;
    }
    if (rawType === "email" || entry.type === "email") {
      if (onCloseParentDrawer) onCloseParentDrawer();
      navigate("/chats", { state: { clientId, channel: "email", emailId: entry.refId } });
      return;
    }
    if (rawType === "website_message" || rawType === "website") {
      if (onCloseParentDrawer) onCloseParentDrawer();
      navigate("/chats", { state: { clientId, channel: "website", threadId: entry.refId } });
      return;
    }
    if (onOpenActivity) onOpenActivity(entry);
  };

  const ACTION_TABS = [
    { id: "reminder", label: "Activity" },
    { id: "comment", label: "Comment" },
    ...(onRecordPayment ? [{ id: "payment", label: "Payment" }] : []),
    { id: "whatsapp", label: "WhatsApp" },
    { id: "call", label: "Call" },
    { id: "sms", label: "SMS" },
    { id: "email", label: "Email" },
    { id: "appointment", label: "Appointment" },
    { id: "session_note", label: "Note" },
    { id: "scribe", label: "Scribe" },
  ];

  const now = new Date().toISOString();

  return (
    <div>
      {/* Top Filter Bar */}
      <div className="flex items-center justify-start gap-2 mb-4 pb-3 border-b border-line-subtle-alt">
        <div
          className="relative flex-1 min-w-0 flex items-center group"
          onMouseMove={handleActionTabsMouseMove}
          onMouseLeave={stopHoverScroll}
        >
          {canScrollLeft && (
            <button
              type="button"
              onMouseEnter={() => startHoverScroll("left")}
              onMouseLeave={stopHoverScroll}
              onClick={() => scrollActionTabs("left")}
              className="absolute left-0 z-10 w-7 h-8 flex items-center justify-start pl-0.5 bg-gradient-to-r from-surface via-surface/95 to-transparent text-fg-muted-alt hover:text-fg-alt cursor-pointer transition-colors"
              aria-label="Scroll actions left"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <div
            ref={actionTabsScrollRef}
            onScroll={updateActionTabsScroll}
            onWheel={handleActionTabsWheel}
            className={`flex items-center gap-1.5 overflow-x-auto scrollbar-hide py-0.5 w-full ${canScrollLeft ? "pl-6" : ""
              } ${canScrollRight ? "pr-6" : ""}`}
          >
            {ACTION_TABS.map((tab) => {
              const isActive = activeActionTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id === "scribe") {
                      setShowScribeModal(true);
                      return;
                    }
                    if (tab.id === "session_note") {
                      setShowSessionNoteEditor(true);
                      return;
                    }
                    setForcedPanel(null);
                    setActiveActionTab(tab.id);
                  }}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${isActive ? "bg-emphasis-soft-alt text-fg-on-emphasis shadow-sm font-semibold" : "bg-surface-muted-alt text-fg-tertiary-alt hover:bg-surface-strong-alt hover:text-fg-alt"
                    }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          {canScrollRight && (
            <button
              type="button"
              onMouseEnter={() => startHoverScroll("right")}
              onMouseLeave={stopHoverScroll}
              onClick={() => scrollActionTabs("right")}
              className="absolute right-0 z-10 w-7 h-8 flex items-center justify-end pr-0.5 bg-gradient-to-l from-surface via-surface/95 to-transparent text-fg-muted-alt hover:text-fg-alt cursor-pointer transition-colors"
              aria-label="Scroll actions right"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ── Activity compose panel ── */}
      {activeActionTab === "reminder" && (
        <div className="mb-4 p-3.5 rounded-xl border border-line-alt bg-surface-subtle/70 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-fg-alt font-semibold text-xs uppercase tracking-wider">
              <BellRing className="w-4 h-4 text-fg-soft-alt3" />
              <span>Add Activity</span>
            </div>

            {/* Select team member dropdown */}
            <div ref={memberDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setShowMemberDropdown((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-surface border border-line-alt hover:border-line-strong-alt text-fg-secondary-alt shadow-2xs cursor-pointer transition-colors"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <Users className="w-3.5 h-3.5 text-fg-muted-alt" />
                <span className="max-w-[160px] truncate">
                  {reminderAssignees.length === 0
                    ? "Select team member"
                    : reminderAssignees.length === 1
                      ? reminderAssignees[0].name
                      : `${reminderAssignees[0].name} +${reminderAssignees.length - 1}`}
                </span>
                <ChevronDown className="w-3 h-3 text-fg-subtle-alt" />
              </button>

              {showMemberDropdown && (
                <div className="absolute right-0 top-full mt-1.5 z-[130]">
                  <TaskAssigneePicker
                    mode={assigneePickerMode}
                    onModeChange={setAssigneePickerMode}
                    teamMembers={teamMembers}
                    selectedMemberIds={reminderAssignees.map((a) => String(a.id))}
                    onToggleMember={(member) => {
                      setSelectedActivityDept("");
                      setReminderAssignees((prev) => {
                        const isSelected = prev.some(
                          (a) =>
                            String(a.id) === String(member.id) ||
                            (a.name && a.name.toLowerCase() === member.name.toLowerCase())
                        );
                        if (isSelected) {
                          return prev.filter((a) => String(a.id) !== String(member.id));
                        }
                        return [
                          ...prev,
                          {
                            id: String(member.id),
                            name: member.name,
                            email: member.email,
                            role: member.role,
                          },
                        ];
                      });
                    }}
                    selectedDepartment={selectedActivityDept}
                    onSelectDepartment={(deptName, membersInDept) => {
                      setSelectedActivityDept(deptName);
                      setReminderAssignees(
                        membersInDept.map((m) => ({
                          id: String(m.id),
                          name: m.name,
                          email: m.email,
                          role: m.role,
                        }))
                      );
                      setShowMemberDropdown(false);
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          <ReminderMentionInput
            value={reminderNote}
            onChange={(val) => {
              setReminderNote(val);
            }}
            teamMembers={teamMembers}
            currentUserId={user?.id}
            currentUserName={user?.name}
            onSelectMember={(member) => {
              setReminderAssignees((prev) =>
                prev.some((m) => String(m.id) === String(member.id)) ? prev : [...prev, member]
              );
            }}
            assignedMembers={reminderAssignees}
            onRemoveMember={(m) => {
              setReminderAssignees((prev) => prev.filter((item) => String(item.id) !== String(m.id)));
              setReminderNote((prev) =>
                prev.replace(new RegExp(`@${m.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s?`, "gi"), "").trimStart()
              );
            }}
            showInsideMentionButton={true}
            placeholder={`Things to do for ${clientName || "client"}...`}
            rows={2}
            multiline={true}
          />

          <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
            <DateTimePopoverPicker
              date={reminderDate}
              time={reminderTime}
              onChange={(nextDate, nextTime) => {
                setReminderDate(nextDate);
                setReminderTime(nextTime);
              }}
            />

            <button
              type="button"
              onClick={() => {
                if (!reminderNote.trim()) {
                  toast.error("Please enter activity notes");
                  return;
                }
                if (!reminderDate) {
                  toast.error("Please select a date");
                  return;
                }
                if (!reminderTime) {
                  toast.error("Please select a time");
                  return;
                }
                if (!normalizedClientId) {
                  toast.error("Couldn't save this activity — client context missing");
                  return;
                }
                const procPayload = getActiveProcessPayload();
                const mentionedInText = extractMentionedMembers(reminderNote, teamMembers);
                const assigneeMap = new Map<string, ReminderAssignee>();
                [...reminderAssignees, ...mentionedInText].forEach((m) => {
                  const key = String(m.id || m.email || m.name).toLowerCase();
                  if (!assigneeMap.has(key)) assigneeMap.set(key, m);
                });
                const resolvedAssignees = Array.from(assigneeMap.values());
                const created = createReminderActivity({
                  clientId: normalizedClientId,
                  clientName,
                  processId: procPayload.processId,
                  processName: procPayload.processName,
                  note: reminderNote,
                  date: reminderDate,
                  time: reminderTime || undefined,
                  assignedMembers: resolvedAssignees,
                  actor: user,
                });
                if (!created) {
                  toast.error("Couldn't save this activity — client context missing");
                  return;
                }
                setLiveActivity((prev) => [created as unknown as ActivityLogEntry, ...prev]);
                if (selectedActivityDept && resolvedAssignees.length > 0) {
                  resolvedAssignees.forEach((member) => {
                    createTask({
                      title: reminderNote.trim(),
                      description: clientName ? `Activity for ${clientName}` : "",
                      creator: {
                        id: user?.email || user?.id || "member-1",
                        name: user?.name || "Team Member",
                        role: user?.role || "Staff",
                      },
                      status: "pending",
                      stageName: "Task Created",
                      stageId: "task-stg-created",
                      workflowId: "process-task-default",
                      workflowName: "Task Workflow",
                      isImportant: false,
                      scopeLevel: "client",
                      assignee: {
                        scopeLevel: "org",
                        userId: String(member.id),
                        assigneeName: member.name,
                        clientId: normalizedClientId,
                        clientName,
                      },
                      responsiblePeople: [
                        {
                          id: String(member.id),
                          name: member.name,
                          role: member.role || "Team Member",
                          type: "member",
                        },
                      ],
                      responsibleType: "team",
                      studioItems: [],
                      deadlineDate: reminderDate,
                      deadlineTime: reminderTime || undefined,
                      checklists: [],
                      observers: [],
                      subtasks: [],
                      attachments: [],
                    });
                  });
                }
                const targetNames = (created.assignedMembers || []).map((m) => m.name).join(", ");
                toast.success(
                  selectedActivityDept
                    ? `Activity & ${resolvedAssignees.length} tasks created for ${selectedActivityDept}`
                    : targetNames
                      ? `Activity scheduled for ${targetNames}`
                      : "Activity added successfully"
                );
                setReminderNote("");
                setReminderAssignees([]);
                setSelectedActivityDept("");
                setAssigneePickerMode("user");
                setShowMemberDropdown(false);
                setReminderDate(getTodayDateStr());
                setReminderTime(getDefaultTimeStr());
              }}
              className="px-4 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <BellRing className="w-3.5 h-3.5" /> Save Activity
            </button>
          </div>
        </div>
      )}

      {/* ── Comment compose panel (Default action card) ── */}
      {activeActionTab === "comment" && (
        <div className="mb-4 p-3.5 rounded-xl border border-line-alt bg-surface-subtle/70 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-fg-alt font-semibold text-xs uppercase tracking-wider">
              <FileText className="w-4 h-4 text-fg-soft-alt3" />
              <span>Add Comment / Note</span>
            </div>
            <span className="text-xs text-fg-soft-alt2 font-medium bg-surface-strong-alt/80 px-2.5 py-0.5 rounded-full">
              {clientName || "Client"} · Internal Note
            </span>
          </div>

          <textarea
            rows={2}
            placeholder={`Add an internal comment or note for ${clientName || "client"}...`}
            value={actionText}
            onChange={(e) => setActionText(e.target.value)}
            className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt transition-all text-fg-soft-alt2"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (!actionText.trim()) {
                  toast.error("Please enter a comment or note");
                  return;
                }
                const noteText = actionText.trim();
                const created = handleAppend({
                  type: "note" as any,
                  notes: noteText,
                  timestamp: new Date().toISOString(),
                  details: {
                    primary: noteText,
                    secondary: "Comment by Clinician / Staff",
                  },
                });
                if (!created) {
                  toast.error("Couldn't save this activity — client context missing");
                  return;
                }
                toast.success("Comment added successfully");
                setActionText("");
              }}
              className="px-4 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <FileText className="w-3.5 h-3.5" /> Post Comment
            </button>
          </div>
        </div>
      )}

      {/* ── Payment compose panel (Invoice Activity only) ── */}
      {activeActionTab === "payment" && onRecordPayment && (
        <div className="mb-4 p-3.5 rounded-xl border border-line-alt bg-surface-subtle/70 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-fg-alt font-semibold text-xs uppercase tracking-wider">
              <CreditCard className="w-4 h-4 text-fg-soft-alt3" />
              <span>Record Payment</span>
            </div>
            {invoiceId && (
              <span className="text-xs text-fg-soft-alt2 font-medium bg-surface-strong-alt/80 px-2.5 py-0.5 rounded-full">
                {invoiceId}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-fg-subtle mb-1">
                Amount *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="w-full text-xs px-2.5 py-1.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt text-fg-soft-alt2"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-fg-subtle mb-1">
                Payment Method
              </label>
              <div className="flex items-center gap-1">
                <select
                  value={paymentMethod}
                  onChange={(e) => {
                    if (e.target.value === "__add_method__") {
                      setPaymentSettingsOpen(true);
                      return;
                    }
                    setPaymentMethod(e.target.value);
                  }}
                  className="flex-1 text-xs px-2.5 py-1.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt text-fg-soft-alt2"
                >
                  {configuredMethods.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                  <option value="__add_method__">+ Add / manage methods…</option>
                </select>
                <button
                  type="button"
                  onClick={() => setPaymentSettingsOpen(true)}
                  title="Manage payment methods"
                  className="p-1.5 rounded-lg border border-line-alt bg-surface hover:bg-surface-muted text-fg-muted hover:text-fg cursor-pointer shrink-0"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-fg-subtle mb-1">
                Payment Type
              </label>
              <select
                value={paymentType}
                onChange={(e) => {
                  if (e.target.value === "__add_type__") {
                    setPaymentSettingsOpen(true);
                    return;
                  }
                  setPaymentType(e.target.value);
                }}
                className="w-full text-xs px-2.5 py-1.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt text-fg-soft-alt2"
              >
                {configuredTypes.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
                <option value="__add_type__">+ Add / manage types…</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-fg-subtle mb-1">
                Payment Date
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full text-xs px-2.5 py-1.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt text-fg-soft-alt2"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-fg-subtle mb-1">
                Reference / Txn ID
              </label>
              <input
                type="text"
                placeholder="e.g. TXN-12345"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                className="w-full text-xs px-2.5 py-1.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt text-fg-soft-alt2"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wide text-fg-subtle mb-1">
              Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="Add payment notes..."
              value={paymentNotes}
              onChange={(e) => setPaymentNotes(e.target.value)}
              className="w-full text-xs px-2.5 py-1.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt text-fg-soft-alt2"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                const amt = parseFloat(paymentAmount);
                if (isNaN(amt) || amt <= 0) {
                  toast.error("Please enter a valid payment amount");
                  return;
                }
                if (paymentMethod === "Deposit" && availableDeposit !== undefined && amt > availableDeposit) {
                  toast.error(`Insufficient deposit balance (${availableDeposit.toFixed(2)} available)`);
                  return;
                }
                onRecordPayment({
                  amount: Math.round(amt * 100) / 100,
                  method: paymentMethod,
                  date: paymentDate,
                  reference: paymentReference.trim() || undefined,
                  notes: paymentNotes.trim() || undefined,
                });
                setPaymentReference("");
                setPaymentNotes("");
              }}
              className="px-4 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <CreditCard className="w-3.5 h-3.5" /> Record Payment
            </button>
          </div>
        </div>
      )}

      {/* ── Payment Settings Drawer (opened from inline Payment tab) ── */}
      {paymentSettingsOpen && (
        <PaymentSettingsDrawer
          isOpen={paymentSettingsOpen}
          onClose={() => setPaymentSettingsOpen(false)}
        />
      )}

      {/* ── WhatsApp compose panel ── */}
      {activeActionTab === "whatsapp" && (
        <div className="mb-4 p-3.5 rounded-xl border border-line-alt bg-surface-subtle/70 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-fg-alt font-semibold text-xs uppercase tracking-wider">
              <MessageCircle className="w-4 h-4 text-fg-soft-alt3" />
              <span>Send WhatsApp Message</span>
            </div>
            <span className="text-xs text-fg-soft-alt2 font-medium bg-surface-strong-alt/80 px-2.5 py-0.5 rounded-full">
              {clientPhone || clientEmail || "WhatsApp Direct"}
            </span>
          </div>

          <textarea
            rows={2}
            placeholder={`Type WhatsApp message for ${clientName || "client"}...`}
            value={actionText}
            onChange={(e) => setActionText(e.target.value)}
            className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt transition-all text-fg-soft-alt2"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />

          {/* Template inline selector when gear menu option toggled */}
          {showWpTemplateModal && (
            <div className="p-3 bg-surface border border-line-alt rounded-xl space-y-2 text-xs">
              <p className="font-semibold text-fg-alt">Select Approved WhatsApp Template</p>
              <div className="flex items-center gap-2">
                <select
                  value={wpSelectedTplId || (approvedTemplates[0]?.id || "")}
                  onChange={(e) => setWpSelectedTplId(e.target.value)}
                  className="flex-1 text-xs px-2.5 py-1.5 bg-surface-subtle border border-line-alt rounded-lg focus:outline-none"
                >
                  {approvedTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.category || "Utility"})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const conv = findOrCreateConversationForClient({
                      clientId: normalizedClientId,
                      phone: clientPhone,
                      name: clientName,
                      channel: "whatsapp",
                    });
                    const tpl = approvedTemplates.find((t) => t.id === (wpSelectedTplId || approvedTemplates[0]?.id)) || approvedTemplates[0];
                    if (tpl) {
                      const created = handleAppend({
                        type: "whatsapp" as any,
                        direction: "outbound" as any,
                        status: "delivered" as any,
                        messageText: `[Template: ${tpl.name}] ${tpl.bodyText || (tpl as any).body || ""}`,
                        phoneNumber: clientPhone || "+1 (555) 123-4567",
                        details: {
                          primary: `Template: ${tpl.name}`,
                          secondary: `To: ${clientName || "client"} (${clientPhone || "WhatsApp"})`,
                        },
                      });
                      if (!created) {
                        toast.error("Couldn't save this activity — client context missing");
                        return;
                      }
                      sendTemplate(conv.id, tpl);
                      toast.success(`Template "${tpl.name}" sent to ${clientName || "client"}`);
                      setShowWpTemplateModal(false);
                    }
                  }}
                  className="px-3 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis font-semibold rounded-lg shadow-sm"
                >
                  Send Template
                </button>
                <button
                  type="button"
                  onClick={() => setShowWpTemplateModal(false)}
                  className="px-2 py-1.5 text-fg-muted-alt hover:text-fg-secondary-alt"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 relative">
              {/* Paperclip attach button */}
              <label
                className="p-1.5 rounded-lg text-fg-secondary-alt hover:bg-surface-strong-alt transition-colors cursor-pointer"
                title="Attach Document / Link"
              >
                <Paperclip className="w-4 h-4" />
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setActionText((prev) => (prev ? `${prev} [Attachment: ${file.name}]` : `[Attachment: ${file.name}]`));
                      toast.success(`Attached ${file.name}`);
                    }
                  }}
                />
              </label>

              {/* Gear Settings menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowWpGearMenu(!showWpGearMenu)}
                  className="p-1.5 rounded-lg text-fg-secondary-alt hover:bg-surface-strong-alt transition-colors cursor-pointer flex items-center gap-1 text-xs"
                  title="WhatsApp Settings & Templates"
                >
                  <Settings className="w-4 h-4" />
                </button>

                {showWpGearMenu && (
                  <div className="absolute left-0 top-full mt-1 bg-surface rounded-xl border border-line-alt shadow-xl py-1 z-50 min-w-[200px]">
                    <button
                      type="button"
                      onClick={() => {
                        setShowWpGearMenu(false);
                        setShowWpTemplateModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-left text-fg-secondary-alt hover:bg-surface-subtle"
                    >
                      <FileText className="w-3.5 h-3.5 text-fg-secondary-alt" />
                      <span>Send WhatsApp Template</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowWpGearMenu(false);
                        const created = handleAppend({
                          type: "whatsapp" as any,
                          direction: "outbound" as any,
                          status: "delivered",
                          timestamp: new Date().toISOString(),
                          details: {
                            primary: "Enrolled in Intake Campaign",
                            secondary: `Triggered onboarding flow for ${clientName || "client"}`,
                          },
                        });
                        if (!created) {
                          toast.error("Couldn't save this activity — client context missing");
                          return;
                        }
                        toast.success(`Client ${clientName || ""} enrolled in Intake Onboarding Campaign`);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-left text-fg-secondary-alt hover:bg-surface-subtle"
                    >
                      <Zap className="w-3.5 h-3.5 text-fg-secondary-alt" />
                      <span>Enroll in Automation Campaign</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!actionText.trim()) { toast.error("Please enter a WhatsApp message"); return; }
                const msg = actionText.trim();
                const created = handleAppend({
                  type: "whatsapp" as any,
                  direction: "outbound" as any,
                  status: "delivered" as any,
                  messageText: msg,
                  phoneNumber: clientPhone || "+1 (555) 123-4567",
                  details: {
                    primary: msg,
                    secondary: `To: ${clientName || "client"} (${clientPhone || "WhatsApp"})`,
                  },
                });
                if (!created) {
                  toast.error("Couldn't save this activity — client context missing");
                  return;
                }
                const conv = findOrCreateConversationForClient({
                  clientId: normalizedClientId,
                  phone: clientPhone,
                  name: clientName,
                  channel: "whatsapp",
                });
                sendMessage(conv.id, msg);
                toast.success(`WhatsApp message sent to ${clientName || "client"}`);
                setActionText("");
              }}
              className="px-4 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <MessageCircle className="w-3.5 h-3.5" /> Send WhatsApp
            </button>
          </div>
        </div>
      )}

      {/* ── Call panel ── */}
      {activeActionTab === "call" && (
        <div className="mb-4 p-3.5 rounded-xl border border-line-alt bg-surface-subtle/70 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-fg-alt font-semibold text-xs uppercase tracking-wider">
              <Phone className="w-4 h-4 text-fg-soft-alt3" />
              <span>Outbound Call & AI Dialer</span>
            </div>
            <span className="text-xs text-fg-soft-alt2 font-medium bg-surface-strong-alt/80 px-2.5 py-0.5 rounded-full">
              {clientPhone || "+1 (555) 123-4567"}
            </span>
          </div>
          <p className="text-xs text-fg-tertiary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
            Schedule a follow-up call or initiate an immediate phone call with {clientName || "the client"}.
          </p>
          <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
            <button
              type="button"
              onClick={() => handleOpenScheduleCall("schedule")}
              className="px-3.5 py-1.5 bg-surface border border-line-strong-alt text-fg-secondary-alt hover:bg-surface-muted-alt rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <CalendarClock className="w-3.5 h-3.5" /> Schedule Call
            </button>
            <button
              type="button"
              onClick={() => {
                const created = handleAppend({
                  type: "outbound_call" as any,
                  direction: "outbound",
                  status: "scheduled",
                  callId: `CALL-${Date.now()}`,
                  timestamp: new Date().toISOString(),
                  details: { primary: "Outbound call initiated", secondary: `To: ${clientPhone || clientName || "client"}` },
                });
                if (!created) {
                  toast.error("Couldn't save this activity — client context missing");
                  return;
                }
                toast.success(`Outbound call initiated to ${clientName || "client"}`);
              }}
              className="px-4 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <Phone className="w-3.5 h-3.5" /> Trigger Call
            </button>
          </div>
        </div>
      )}

      {/* ── SMS compose panel ── */}
      {activeActionTab === "sms" && (
        <div className="mb-4 p-3.5 rounded-xl border border-line-alt bg-surface-subtle/70 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-fg-alt font-semibold text-xs uppercase tracking-wider">
              <MessageSquare className="w-4 h-4 text-fg-soft-alt3" />
              <span>Send SMS Message</span>
            </div>
            <span className="text-xs text-fg-soft-alt2 font-medium bg-surface-strong-alt/80 px-2.5 py-0.5 rounded-full">
              {clientPhone || "+1 (555) 123-4567"}
            </span>
          </div>
          <textarea
            rows={2}
            placeholder={`Type SMS message for ${clientName || "client"}...`}
            value={actionText}
            onChange={(e) => setActionText(e.target.value)}
            className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt transition-all text-fg-soft-alt2"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-fg-muted-alt font-mono">{actionText.length} / 160 chars</span>
            <button
              type="button"
              onClick={() => {
                if (!actionText.trim()) { toast.error("Please enter an SMS message"); return; }
                const msg = actionText.trim();
                const created = handleAppend({
                  type: "sms" as any,
                  direction: "outbound" as any,
                  status: "delivered" as any,
                  messageText: msg,
                  phoneNumber: clientPhone || "+1 (555) 123-4567",
                  details: {
                    primary: msg,
                    secondary: `To: ${clientName || "client"} (${clientPhone || "SMS"})`,
                  },
                });
                if (!created) {
                  toast.error("Couldn't save this activity — client context missing");
                  return;
                }
                const conv = findOrCreateConversationForClient({
                  clientId: normalizedClientId,
                  phone: clientPhone,
                  name: clientName,
                  channel: "sms",
                });
                sendMessage(conv.id, msg);
                toast.success(`SMS sent to ${clientName || "client"}`);
                setActionText("");
              }}
              className="px-4 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <MessageSquare className="w-3.5 h-3.5" /> Send SMS
            </button>
          </div>
        </div>
      )}

      {/* ── Email compose panel ── */}
      {activeActionTab === "email" && (
        <div className="mb-4 p-3.5 rounded-xl border border-line-alt bg-surface-subtle/70 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-fg-alt font-semibold text-xs uppercase tracking-wider">
              <Mail className="w-4 h-4 text-fg-soft-alt3" />
              <span>Compose Email</span>
            </div>
            <span className="text-xs text-fg-soft-alt2 font-medium bg-surface-strong-alt/80 px-2.5 py-0.5 rounded-full">
              {clientEmail || "client@email.com"}
            </span>
          </div>
          <input
            type="text"
            placeholder="Subject line..."
            value={emailSubject}
            onChange={(e) => setEmailSubject(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt transition-all text-fg-soft-alt2"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />
          <textarea
            rows={2}
            placeholder={`Type email content for ${clientName || "client"}...`}
            value={actionText}
            onChange={(e) => setActionText(e.target.value)}
            className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-lg focus:outline-none focus:ring-1 focus:ring-emphasis-soft-alt/10 focus:border-emphasis-soft-alt transition-all text-fg-soft-alt2"
            style={{ fontFamily: "Outfit, sans-serif" }}
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (!emailSubject.trim() && !actionText.trim()) {
                  toast.error("Please enter email subject or message body"); return;
                }
                const subj = emailSubject.trim();
                const body = actionText.trim();
                const created = handleAppend({
                  type: "email" as any,
                  direction: "outbound",
                  status: "delivered",
                  subject: subj || "(no subject)",
                  bodyPreview: body.slice(0, 200),
                  toOrFrom: clientEmail || "",
                  timestamp: new Date().toISOString(),
                  details: { primary: subj || body, secondary: `To: ${clientEmail || clientName || "client"}` },
                });
                if (!created) {
                  toast.error("Couldn't save this activity — client context missing");
                  return;
                }
                toast.success(`Email sent to ${clientEmail || clientName || "client"}`);
                setEmailSubject("");
                setActionText("");
              }}
              className="px-4 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <Mail className="w-3.5 h-3.5" /> Send Email
            </button>
          </div>
        </div>
      )}

      {/* ── Appointment panel — opens real drawer ── */}
      {activeActionTab === "appointment" && (
        <div className="mb-4 p-3.5 rounded-xl border border-line-alt bg-surface-subtle/70 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-fg-alt font-semibold text-xs uppercase tracking-wider">
              <Calendar className="w-4 h-4 text-fg-soft-alt3" />
              <span>Book Appointment</span>
            </div>
            <span className="text-xs text-fg-soft-alt2 font-medium bg-surface-strong-alt/80 px-2.5 py-0.5 rounded-full">
              {clientName || "Client"}
            </span>
          </div>
          <p className="text-xs text-fg-tertiary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
            Schedule a new appointment with {clientName || "the client"} using the full booking flow.
          </p>
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                if (onOpenScheduleAppointment) {
                  onOpenScheduleAppointment();
                } else {
                  handleOpenScheduleAppt("create");
                }
              }}
              className="px-5 py-2 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-2 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <Calendar className="w-3.5 h-3.5" /> Create New Appointment
            </button>
          </div>
        </div>
      )}

      {/* ── Timeline ── */}
      {!hideActivityCards && (
      <div className="relative p-2">
        {timelineItems.length === 0 ? (
          <div className="text-center py-10 text-fg-subtle-alt italic text-sm">{emptyMessage}</div>
        ) : (
          timelineItems.map((item, i) => {
            const isLast = i === timelineItems.length - 1;
            if (item.isThread === true) {
              return (
                <ThreadedCard
                  key={item.group.id}
                  group={item.group}
                  isLast={isLast}
                  onOpenComposePanel={(type) => {
                    setForcedPanel(type);
                    setActiveActionTab(type);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onOpenThreadDrawer={(convId, channel = "whatsapp") => {
                    setThreadDrawerConversationId(convId);
                    setThreadDrawerChannel(channel);
                    setShowThreadDrawer(true);
                  }}
                />
              );
            } else {
              const singleEntry = item.entry;
              return (
                <ActivityCard
                  key={singleEntry.id}
                  entry={singleEntry}
                  isLast={isLast}
                  onView={() => handleCardView(singleEntry)}
                  onOpenCallDetail={onOpenCallDetail}
                  onCloseParentDrawer={onCloseParentDrawer}
                  clientId={clientId}
                  clientName={clientName}
                  clientPhone={clientPhone}
                  clientEmail={clientEmail}
                  onAppendActivity={handleAppend}
                  onOpenScheduleFollowUp={() => handleOpenScheduleCall("schedule", singleEntry)}
                  onOpenRescheduleAppointment={() => handleOpenScheduleAppt("reschedule")}
                  onOpenComposePanel={(type) => {
                    setForcedPanel(type);
                    setActiveActionTab(type);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onOpenThreadDrawer={(convId, channel = "whatsapp") => {
                    setThreadDrawerConversationId(convId);
                    setThreadDrawerChannel(channel);
                    setShowThreadDrawer(true);
                  }}
                  onOpenEmailThreadDrawer={(convId, subject) => {
                    setEmailThreadId(convId);
                    setEmailThreadSubject(subject || "");
                    setShowEmailThreadDrawer(true);
                  }}
                  onFillWithAi={onFillWithAi}
                  onViewTranscript={(sessionId) => {
                    const sess = getScribeSessionById(sessionId);
                    if (sess) {
                      setSelectedTranscriptSession(sess);
                      setShowTranscriptDrawer(true);
                    } else {
                      toast.error("Transcript session details not found");
                    }
                  }}
                  onEntryUpdated={(updated) => {
                    setLiveActivity((prev) =>
                      prev.map((item) => (item.id === updated.id ? updated : item))
                    );
                  }}
                  navigate={navigate}
                />
              );
            }
          })
        )}
      </div>
      )}

      {/* ── Extracted Schedule Call Drawer ── */}
      <ScheduleCallDrawer
        isOpen={showScheduleCallDrawer}
        onClose={() => setShowScheduleCallDrawer(false)}
        mode={scMode}
        values={scFormValues}
        onChange={(patch) => setScFormValues((prev) => ({ ...prev, ...patch }))}
        onSave={handleScheduleCallSave}
        isSaving={scIsSaving}
        clients={[lockedClientForTab]}
        processStagesMap={processStagesMap}
        lockedClient={lockedClientForTab}
      />

      {/* ── Shared Schedule Appointment Drawer ── */}
      <ScheduleAppointmentDrawer
        isOpen={showScheduleApptDrawer}
        onClose={() => setShowScheduleApptDrawer(false)}
        mode={apptMode}
        values={apptFormValues}
        onChange={(patch) => setApptFormValues((prev) => ({ ...prev, ...patch }))}
        onSave={handleScheduleApptSave}
        isSaving={apptIsSaving}
        employees={[
          { id: 1, name: "John Smith", email: "john.smith@healthcare.com" },
          { id: 2, name: "Sarah Johnson", email: "sarah.j@healthcare.com" },
        ]}
        clients={[
          { id: 1, name: clientName || "Client", email: clientEmail || "client@email.com", phone: clientPhone || "555-0100" },
        ]}
        processStages={processStagesMap}
        customFields={[]}
        visibleCustomFieldKeys={[]}
        customFieldValues={{}}
        onCustomFieldChange={() => { }}
        onOpenSelectFields={() => { }}
        onOpenCreateField={() => { }}
      />

      {/* ── Conversation Thread Drawer (WhatsApp & SMS) ── */}
      <ConversationThreadDrawer
        isOpen={showThreadDrawer}
        onClose={() => setShowThreadDrawer(false)}
        conversationId={threadDrawerConversationId}
        channel={threadDrawerChannel}
        clientId={normalizedClientId}
        clientName={clientName}
        clientPhone={clientPhone}
      />

      {/* ── Email Thread Drawer ── */}
      <EmailThreadDrawer
        isOpen={showEmailThreadDrawer}
        onClose={() => setShowEmailThreadDrawer(false)}
        clientId={clientId}
        clientName={clientName}
        clientEmail={clientEmail}
        threadId={emailThreadId}
        initialSubject={emailThreadSubject}
      />

      {/* ── AI Scribe Drawer (Unified with Scribe Page) ── */}
      <NewConsultationDrawer
        isOpen={showScribeModal}
        onClose={() => setShowScribeModal(false)}
        initialClientId={normalizedClientId}
        initialClientName={clientName}
        initialStep="list"
        initialEntityType={
          appointmentId
            ? "appointment"
            : invoiceId
              ? "invoice"
              : "client"
        }
        initialProcessId={processId || (activeProcessTab && activeProcessTab !== "all" ? activeProcessTab : undefined)}
        initialProcessName={processName}
        initialRecordId={appointmentId || invoiceId || (processId ? `REC-${processId}` : undefined)}
        zIndex={700}
        onFillWithAi={onFillWithAi}
        onSessionCreated={(session, fillWithAi) => {
          setShowScribeModal(false);
          if (fillWithAi && onFillWithAi) {
            onFillWithAi({
              transcriptPreview: session.transcript?.fullText?.slice(0, 300),
              diagnosis: session.extractedData?.diagnosis,
              chiefComplaint: session.extractedData?.chiefComplaint,
              extractedData: session.extractedData,
              scribeSessionId: session.id,
            });
          }
        }}
        onViewTranscript={(newSession) => {
          setShowScribeModal(false);
          setSelectedTranscriptSession(newSession);
          setShowTranscriptDrawer(true);
        }}
      />

      {/* ── Transcript Detail Drawer ── */}
      <TranscriptDetailDrawer
        isOpen={showTranscriptDrawer}
        onClose={() => {
          setShowTranscriptDrawer(false);
          setSelectedTranscriptSession(null);
        }}
        session={selectedTranscriptSession}
        zIndex={750}
      />

      {/* ── Session Note Editor Drawer ── */}
      <SessionNoteEditorDrawer
        isOpen={showSessionNoteEditor}
        onClose={() => setShowSessionNoteEditor(false)}
        client={{
          id: normalizedClientId || "CL-001",
          name: clientName || "Client",
          email: clientEmail,
          phone: clientPhone,
        }}
        appointment={
          appointmentId
            ? { id: String(appointmentId), title: "Appointment Session" }
            : undefined
        }
        processId={processId}
        processName={processName}
        zIndex={740}
      />
    </div>
  );
}
