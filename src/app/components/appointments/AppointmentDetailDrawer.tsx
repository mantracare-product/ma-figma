import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  FileText,
  FileCheck,
  DollarSign,
  Plus,
  Search,
  Check,
  CheckCircle,
  AlertCircle,
  CheckCircle2,
  Trash2,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  Eye,
  Layers,
  Sparkles,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  MapPin,
  Video,
  Settings,
  XCircle,
  Mic,
  UserX,
  PanelRightClose,
  PanelRightOpen,
  Building2,
  Copy,
  RefreshCw,
  Lock,
  Unlock,
  CreditCard,
} from "lucide-react";
import { toast } from "sonner";
import NewConsultationDrawer from "../scribe/NewConsultationDrawer";
import JoinTeleconsultModal from "./JoinTeleconsultModal";
import SessionNotesPanel from "../clinical/SessionNotesPanel";
import { getSessionNotes, SESSION_NOTES_EVENT } from "../../../lib/sessionNotesStore";
import { TableComponent, TableColumn } from "../ui/TableComponent";
import DraggableOverviewSections, { OverviewSection } from "../profile/DraggableOverviewSections";
import { ChevronStageRibbon } from "../common/ChevronStageRibbon";
import ActivityTab, { ActivityLogEntry } from "../activity/ActivityTab";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import DocumentsTab from "../profile/DocumentsTab";
import { useInvoices } from "../../context/InvoiceContext";
import InvoiceDetailDrawer from "../invoices/InvoiceDetailDrawer";
import CreateInvoiceDrawer from "../invoices/CreateInvoiceDrawer";
import RecordPaymentModal from "../invoices/RecordPaymentModal";
import CallDetailDrawer from "../telephony/CallDetailDrawer";
import { SelectFieldsModal, CreateFieldModal } from "../help/FieldManager";
import { AdminSectionDrawer } from "../../pages/admin/components/AdminSectionDrawer";
import {
  useFieldRegistry,
  FieldDefinition,
  SectionDefinition,
  SECTION_REGISTRY_EVENT,
  FIELD_REGISTRY_EVENT,
} from "../../context/FieldRegistryContext";
import { useOrganization } from "../../context/OrganizationContext";
import { getStoredProcesses, DEFAULT_ENTITY_PROCESSES, Process, Stage } from "../../../lib/useProcessStore";
import {
  appointmentService,
  isOnlineAppointment,
  generateTeleconsultMeeting,
  getMeetingProviderLabel,
  getAppointmentChannelLabel,
  getAppointmentPaymentLockState,
  MeetingProvider,
} from "../../../lib/appointmentService";
import { getStoredCallLogs, CallLog } from "../../../lib/processLogsStore";
import { appendActivity, getActivity, subscribeToActivity } from "../../../lib/activityEngine";
import { logStageMove } from "../../../lib/useAutomationStore";
import { hasInvoiceAutomation } from "../../../lib/invoiceService";
import type { Appointment as ServiceAppointment } from "../../../lib/appointmentService";
import RequiredFieldsModal from "../deals/RequiredFieldsModal";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../../lib/processFieldValidation";

export interface AppointmentDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  appointment: any;
  initialTab?: "overview" | "session-notes" | "documents" | "invoices" | "calls";
  openScribeOnOpen?: boolean;
  onUpdateAppointment?: (updated: any) => void;
  onReschedule?: (appointment: any) => void;
  onMarkComplete?: (id: number | string) => void;
  onMarkNoShow?: (id: number | string) => void;
  onDelete?: (id: number | string) => void;
  /** Shared AppointmentDrawer: opens the same form in edit mode. */
  onEdit?: () => void;
  /** Shared AppointmentDrawer: read-only version of the booking sections, rendered at the top of Overview. */
  summarySlot?: (appointment: any) => React.ReactNode;
  employees: Array<{ id: number | string; name: string; email?: string; role?: string }>;
  services: Array<{ id: number | string; name: string; duration?: number; price?: number }>;
}

const DEFAULT_APPOINTMENT_SECTIONS: OverviewSection[] = [
  {
    id: "sec-appt-details",
    title: "Appointment Details",
    description: "Title, client, team member, and service",
    iconName: "calendar",
    fieldKeys: ["title", "description", "client_name", "provider", "service", "appointment_type"],
  },
  {
    id: "sec-appt-schedule",
    title: "Date & Slots",
    description: "Appointment date, time, duration, and time zone",
    iconName: "calendar",
    fieldKeys: ["appointment_date", "appointment_time", "duration", "timezone"],
  },
  {
    id: "sec-appt-location",
    title: "Location & Channel",
    description: "Clinic room or teleconsultation channel",
    iconName: "layers",
    fieldKeys: ["location", "room_number", "meeting_channel", "meeting_url"],
  },
  {
    id: "sec-appt-payment",
    title: "Payment",
    description: "Service price, advance, and balance",
    iconName: "layers",
    fieldKeys: ["payment_status", "service_price", "advance_amount", "balance_amount"],
  },
];

export default function AppointmentDetailDrawer({
  isOpen,
  onClose,
  appointment,
  initialTab = "overview",
  openScribeOnOpen = false,
  onUpdateAppointment,
  onReschedule,
  onMarkComplete,
  onMarkNoShow,
  onDelete,
  onEdit,
  summarySlot,
  employees = [],
  services = [],
}: AppointmentDetailDrawerProps) {
  const navigate = useNavigate();
  const { activeOrganization } = useOrganization();
  const { getSectionsForOrg, getFieldsForOrg, getAllFields, addCustomSection, updateCustomSection } = useFieldRegistry();
  const { invoices } = useInvoices();

  // Active Tab
  const [activeTab, setActiveTab] = useState<"overview" | "session-notes" | "documents" | "invoices" | "calls">("overview");
  const [sessionNotesTick, setSessionNotesTick] = useState(0);

  useEffect(() => {
    const onNotesUpdated = () => setSessionNotesTick((t) => t + 1);
    window.addEventListener(SESSION_NOTES_EVENT, onNotesUpdated);
    return () => window.removeEventListener(SESSION_NOTES_EVENT, onNotesUpdated);
  }, []);

  // Ensure requested tab (or Overview) is active when drawer opens or appointment changes
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab || "overview");
      if (openScribeOnOpen) {
        setShowScribeModal(true);
      }
    }
  }, [isOpen, appointment?.id, initialTab, openScribeOnOpen]);

  // Invoices Sub-drawers & State
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("all");
  const [selectedInvoiceForDrawer, setSelectedInvoiceForDrawer] = useState<any>(null);
  const [isInvoiceDrawerOpen, setIsInvoiceDrawerOpen] = useState(false);
  const [isCreateInvoiceDrawerOpen, setIsCreateInvoiceDrawerOpen] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<any>(null);

  // Calls Sub-drawer
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);

  // Field Management Modals
  const [fieldManagerOpen, setFieldManagerOpen] = useState(false);
  const [fieldManagerMode, setFieldManagerMode] = useState<"select" | "create">("select");
  const [sectionDrawerOpen, setSectionDrawerOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionDefinition | null>(null);

  // Field values
  const [fieldValues, setFieldValues] = useState<Record<string, any>>({});
  const [requiredFieldsModalState, setRequiredFieldsModalState] = useState<{
    isOpen: boolean;
    targetStage: Stage | null;
    missingFields: MissingRequiredField[];
  }>({
    isOpen: false,
    targetStage: null,
    missingFields: [],
  });

  // AI Scribe Consultation Drawer state
  const [showScribeModal, setShowScribeModal] = useState(false);

  // Join Call popup state (AI Scribe toggle before opening meeting)
  const [joinPopupAppt, setJoinPopupAppt] = useState<typeof appointment | null>(null);

  // Sync with appointmentService in real time
  const [liveAppointment, setLiveAppointment] = useState<ServiceAppointment | undefined>(appointment);
  useEffect(() => {
    setLiveAppointment(appointment);
  }, [appointment]);

  useEffect(() => {
    if (!appointment) return;
    return appointmentService.subscribe((all) => {
      const found = all.find((a) => String(a.id) === String(appointment.id));
      if (found) {
        setLiveAppointment(found);
      }
    });
  }, [appointment?.id]);

  const effectiveAppt = liveAppointment || appointment;
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);

  // Dynamic appointment process and workflow stages
  const appointmentProcess: Process = useMemo(() => {
    const procs = getStoredProcesses();
    const apptProcs = procs.filter((p) => p.entityType === "appointment");
    if (effectiveAppt?.processId) {
      const found = apptProcs.find((p) => p.id === effectiveAppt.processId || p.name === effectiveAppt.processId);
      if (found) return found;
    }
    if (effectiveAppt?.currentStageId) {
      const stgLower = String(effectiveAppt.currentStageId).toLowerCase();
      const foundByStage = apptProcs.find((p) =>
        p.stages?.some((s) => s.id.toLowerCase() === stgLower || s.name.toLowerCase() === stgLower)
      );
      if (foundByStage) return foundByStage;
    }
    return apptProcs[0] || DEFAULT_ENTITY_PROCESSES.appointment;
  }, [effectiveAppt?.processId, effectiveAppt?.currentStageId]);

  const stages: Stage[] = useMemo(() => {
    return appointmentProcess.stages || DEFAULT_ENTITY_PROCESSES.appointment.stages;
  }, [appointmentProcess]);

  // Current appointment stage with robust matching
  const currentStage: Stage | undefined = useMemo(() => {
    if (!effectiveAppt) return undefined;

    // 1. Match by currentStageId against stages
    if (effectiveAppt.currentStageId && String(effectiveAppt.currentStageId).trim() !== "") {
      const targetId = String(effectiveAppt.currentStageId).toLowerCase();
      const match = stages.find(
        (s) =>
          s.id.toLowerCase() === targetId ||
          s.name.toLowerCase() === targetId ||
          (effectiveAppt.statusLabel && s.name.toLowerCase() === String(effectiveAppt.statusLabel).toLowerCase())
      );
      if (match) return match;
    }

    // 2. Match by statusLabel
    if (effectiveAppt.statusLabel) {
      const matchLabel = stages.find((s) => s.name.toLowerCase() === String(effectiveAppt.statusLabel).toLowerCase());
      if (matchLabel) return matchLabel;
    }

    // 3. Fallback to status mapping
    if (effectiveAppt.status) {
      const sysCat = effectiveAppt.status === "scheduled" ? "booked" : effectiveAppt.status;
      const matchStatus = stages.find((s) => s.systemCategory === sysCat || s.systemCategory === effectiveAppt.status);
      if (matchStatus) return matchStatus;
    }

    return undefined;
  }, [effectiveAppt, stages]);

  // Appointment Formatted ID
  const formattedApptId = useMemo(() => {
    if (!appointment) return "APT-0000";
    if (appointment.appointmentId) return appointment.appointmentId;
    const num = Number(appointment.id);
    return !isNaN(num) ? `APT-${num.toString().padStart(4, "0")}` : `APT-${appointment.id}`;
  }, [appointment]);

  // Client identifier for documents/activity
  const effectiveClientId = useMemo(() => {
    if (!appointment) return "APT-0";
    return appointment.clientId || `APT-${appointment.id}`;
  }, [appointment]);

  // Initialize and sync field values when appointment changes
  useEffect(() => {
    if (!effectiveAppt) return;
    const providerObj = employees.find((e) => String(e.id) === String(effectiveAppt.employeeId));
    const serviceObj = services.find((s) => String(s.id) === String(effectiveAppt.serviceId));

    // Load any persisted custom fields for this appointment
    let storedCustom: Record<string, any> = {};
    try {
      const raw = localStorage.getItem(`mantra_appt_fields_${effectiveAppt.id}`);
      if (raw) storedCustom = JSON.parse(raw);
    } catch {}

    const pay = effectiveAppt.payment;
    setFieldValues({
      title: effectiveAppt.title || `${effectiveAppt.clientName || "Appointment"}`,
      description: effectiveAppt.description || "",
      appointment_date: effectiveAppt.date || "",
      appointment_time: effectiveAppt.time || "",
      duration: effectiveAppt.duration ? `${effectiveAppt.duration} mins` : "60 mins",
      timezone: effectiveAppt.timezone || "",
      service: effectiveAppt.serviceName || serviceObj?.name || (effectiveAppt.serviceId ? `Service #${effectiveAppt.serviceId}` : "General Consultation"),
      provider: effectiveAppt.employeeName || providerObj?.name || (effectiveAppt.employeeId ? `Staff #${effectiveAppt.employeeId}` : "Unassigned"),
      appointment_type: effectiveAppt.sessionType === "inPerson" ? "in-person" : "video",
      session_type: effectiveAppt.sessionType === "inPerson" ? "In-Person" : "Video Consultation",
      location: effectiveAppt.location || "Main Clinic",
      room_number: effectiveAppt.roomNumber || "",
      meeting_channel: isOnlineAppointment(effectiveAppt) ? getAppointmentChannelLabel(effectiveAppt) : "",
      meeting_url: effectiveAppt.meetingUrl || "",
      payment_status: pay ? (pay.status === "paid" ? "Paid" : pay.advanceEnabled ? "Advance Due" : "Pending") : "No payment required",
      service_price: pay?.total ?? serviceObj?.price ?? 0,
      advance_amount: pay?.advanceAmount ?? 0,
      balance_amount: pay ? (pay.status === "paid" ? 0 : pay.balanceDue ?? 0) : 0,
      rating: effectiveAppt.rating ? `${effectiveAppt.rating} / 5 ⭐` : "Not Rated",
      notes: effectiveAppt.notes || "",
      client_name: effectiveAppt.clientName || "",
      email: effectiveAppt.clientEmail || "",
      phone: effectiveAppt.clientPhone || "",
      status: effectiveAppt.status || "scheduled",
      stage: currentStage?.name || "Unassigned",
      ...storedCustom,
    });
  }, [effectiveAppt, employees, services, currentStage?.name]);

  // Sections State
  const storageSectionKey = `mantra_appt_sections_layout_v2`;
  const [appointmentSections, setAppointmentSections] = useState<OverviewSection[]>(() => {
    try {
      const raw = localStorage.getItem(storageSectionKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_APPOINTMENT_SECTIONS;
  });

  // Re-sync sections when custom sections are registered in FieldRegistry
  useEffect(() => {
    const handleSync = () => {
      try {
        const customSecs = getSectionsForOrg("appointment", activeOrganization).filter(
          (cs) => cs.id !== "sec-appt-details" && cs.id !== "sec-appt-client" && cs.id !== "sec-appt-custom"
        );
        const storedLayout = localStorage.getItem(storageSectionKey);
        const parsedBase: OverviewSection[] = storedLayout ? JSON.parse(storedLayout) : DEFAULT_APPOINTMENT_SECTIONS;
        const base = parsedBase.filter(
          (s) => s.id !== "sec-appt-details" && s.id !== "sec-appt-client" && s.id !== "sec-appt-custom"
        );

        const merged: OverviewSection[] = [...base];
        customSecs.forEach((cs) => {
          if (!merged.some((m) => m.id === cs.id)) {
            merged.push({
              id: cs.id,
              title: cs.title,
              description: cs.description,
              iconName: cs.iconName as any,
              fieldKeys: cs.fieldKeys || [],
              module: "appointment",
              isCustom: true,
            });
          }
        });
        setAppointmentSections(merged);
      } catch {}
    };

    window.addEventListener(SECTION_REGISTRY_EVENT, handleSync);
    window.addEventListener(FIELD_REGISTRY_EVENT, handleSync);
    return () => {
      window.removeEventListener(SECTION_REGISTRY_EVENT, handleSync);
      window.removeEventListener(FIELD_REGISTRY_EVENT, handleSync);
    };
  }, [getSectionsForOrg, activeOrganization]);

  const handleSectionsChange = (newSections: OverviewSection[]) => {
    setAppointmentSections(newSections);
    try {
      localStorage.setItem(storageSectionKey, JSON.stringify(newSections));
    } catch {}
  };

  const handleFieldValueChange = (key: string, value: any) => {
    setFieldValues((prev) => {
      const updated = { ...prev, [key]: value };
      if (appointment) {
        try {
          localStorage.setItem(`mantra_appt_fields_${appointment.id}`, JSON.stringify(updated));
        } catch {}
      }
      return updated;
    });

    // If core fields change, bubble update to appointment
    if (effectiveAppt && onUpdateAppointment) {
      let patch: any = {};
      if (key === "appointment_date") patch.date = value;
      if (key === "appointment_time") patch.time = value;
      if (key === "notes") patch.notes = value;
      if (key === "client_name") patch.clientName = value;
      if (key === "email") patch.clientEmail = value;
      if (key === "phone") patch.clientPhone = value;

      if (Object.keys(patch).length > 0) {
        if (key === "appointment_date" || key === "appointment_time") {
          try {
            const updatedDate = patch.date || effectiveAppt.date;
            const updatedTime = patch.time || effectiveAppt.time;
            const rescheduled = appointmentService.rescheduleAppointment(
              effectiveAppt.id,
              updatedDate,
              updatedTime,
              patch.notes || effectiveAppt.notes
            );
            setLiveAppointment(rescheduled);
            onUpdateAppointment(rescheduled);
            toast.success("Appointment rescheduled successfully");
          } catch (err: any) {
            console.warn(err);
          }
        } else {
          const updated = { ...effectiveAppt, ...patch };
          setLiveAppointment(updated);
          onUpdateAppointment(updated);
          appointmentService.saveAppointments(
            appointmentService.getAppointments().map((a) => (a.id === updated.id ? updated : a))
          );
        }
      }
    }
  };

  const handleFillFromScribe = (scribeData: {
    transcriptPreview?: string;
    diagnosis?: string;
    chiefComplaint?: string;
    extractedData?: any;
    scribeSessionId?: string;
  }) => {
    const ext = scribeData.extractedData || {};
    const symText = Array.isArray(ext.symptoms)
      ? ext.symptoms.map((s: any) => typeof s === "string" ? s : (s?.name || s?.symptom || "")).filter(Boolean).join(", ")
      : (typeof ext.symptoms === "string" ? ext.symptoms : "");

    const planText = Array.isArray(ext.plan)
      ? ext.plan.map((p: any) => typeof p === "string" ? p : (p?.action || p?.title || "")).filter(Boolean).join("; ")
      : (typeof ext.plan === "string" ? ext.plan : "");

    const medText = Array.isArray(ext.medications)
      ? ext.medications.map((m: any) => typeof m === "string" ? m : `${m?.drugName || m?.name || "Med"} ${m?.dosage || ""}`).filter(Boolean).join(", ")
      : (typeof ext.medications === "string" ? ext.medications : "");

    const rawComplaint = ext.chiefComplaint || scribeData.chiefComplaint;
    const complaintText = typeof rawComplaint === "string" ? rawComplaint : (rawComplaint?.complaint || "");

    const rawDiag = ext.assessment || scribeData.diagnosis;
    const diagText = typeof rawDiag === "string" ? rawDiag : (rawDiag?.summary || "");

    const notesSummary = [
      scribeData.transcriptPreview ? `Transcript: ${scribeData.transcriptPreview}` : "",
      complaintText ? `Chief Complaint: ${complaintText}` : "",
      diagText ? `Diagnosis / Impression: ${diagText}` : "",
      symText ? `Symptoms: ${symText}` : "",
      planText ? `Treatment Plan: ${planText}` : "",
      medText ? `Medications: ${medText}` : "",
    ].filter(Boolean).join("\n\n");

    const patch: Record<string, any> = {
      notes: notesSummary || fieldValues.notes || "",
      diagnosis: diagText || fieldValues.diagnosis || "",
      chief_complaint: complaintText || fieldValues.chief_complaint || "",
      symptoms: symText || fieldValues.symptoms || "",
      treatment_plan: planText || fieldValues.treatment_plan || "",
      clinical_impression: diagText || fieldValues.clinical_impression || "",
      recommendations: planText || fieldValues.recommendations || "",
    };

    setFieldValues((prev) => {
      const updated = { ...prev, ...patch };
      if (appointment) {
        try {
          localStorage.setItem(`mantra_appt_fields_${appointment.id}`, JSON.stringify(updated));
        } catch {}
      }
      return updated;
    });

    if (effectiveAppt) {
      const updatedNotes = notesSummary || effectiveAppt.notes;
      const updatedDesc = ext.assessment || scribeData.diagnosis || effectiveAppt.description;
      const updated = { ...effectiveAppt, notes: updatedNotes, description: updatedDesc };
      setLiveAppointment(updated);
      if (onUpdateAppointment) onUpdateAppointment(updated);
      try {
        appointmentService.saveAppointments(
          appointmentService.getAppointments().map((a) => (a.id === updated.id ? updated : a))
        );
      } catch (err) {
        console.warn("[AppointmentDetailDrawer] saveAppointments error:", err);
      }
    }

    toast.success("✨ Form fields filled with AI Scribe clinical data!");
  };

  const executeStageMove = (targetStage: Stage) => {
    if (!effectiveAppt) return;

    try {
      const moved = appointmentService.moveToStage(effectiveAppt.id, targetStage.id, {
        type: "manual",
        ruleName: `Stage changed to ${targetStage.name} from drawer`,
      });
      setLiveAppointment(moved);
      if (onUpdateAppointment) {
        onUpdateAppointment(moved);
      }

      // Log Stage Move
      logStageMove({
        orgId: "default",
        recordType: "appointment",
        recordId: String(effectiveAppt.id),
        fromStageId: currentStage?.id || "",
        fromStageName: currentStage?.name || "Unassigned",
        toStageId: targetStage.id,
        toStageName: targetStage.name,
        processId: appointmentProcess.id,
        processName: appointmentProcess.name,
        cause: {
          type: "manual",
          ruleName: `Stage changed to ${targetStage.name} by user`,
        },
      });

      // Record activity timeline entry
      appendActivity({
        clientId: effectiveClientId,
        processId: appointmentProcess.id,
        processName: appointmentProcess.name,
        type: "stage_change",
        createdBy: "user",
        fromStage: currentStage?.name || "Initial Stage",
        toStage: targetStage.name,
        details: {
          primary: `Moved to stage "${targetStage.name}"`,
          secondary: `Appointment #${formattedApptId} for ${effectiveAppt.clientName}`,
        },
      });

      toast.success(`Appointment moved to "${targetStage.name}"`);
    } catch (e) {
      console.warn("[AppointmentDetailDrawer] Failed to move stage:", e);
    }
  };

  // Stage Progression Handler with Required Fields Validation
  const handleStageSelect = (targetStage: Stage) => {
    if (!effectiveAppt || targetStage.id === currentStage?.id) return;

    const allApptFields = getAllFields("appointment");
    const mergedValues = {
      ...fieldValues,
      client_name: effectiveAppt.clientName,
      email: effectiveAppt.clientEmail,
      phone: effectiveAppt.clientPhone,
      appointment_date: effectiveAppt.date,
      appointment_time: effectiveAppt.time,
      notes: effectiveAppt.notes,
    };
    const missing = getMissingRequiredProcessFields({
      module: "appointment",
      currentStageName: targetStage.name,
      allFields: allApptFields,
      fieldValues: mergedValues,
    });

    if (missing.length > 0) {
      setRequiredFieldsModalState({
        isOpen: true,
        targetStage,
        missingFields: missing,
      });
      return;
    }

    executeStageMove(targetStage);
  };

  // Activity logs subscription
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);
  useEffect(() => {
    if (!effectiveAppt) return;

    const candidateClientIds = [
      effectiveAppt.clientId,
      effectiveClientId,
      `APT-${effectiveAppt.id}`,
      formattedApptId,
      String(effectiveAppt.id),
    ].filter(Boolean) as string[];

    const load = () => {
      let list = getActivity(candidateClientIds, undefined, {
        appointmentId: String(effectiveAppt.id),
      });

      // Backfill initial booking & stage activity logs if empty for this existing appointment
      if (list.length === 0 && effectiveAppt.date) {
        const primaryId = effectiveAppt.clientId || formattedApptId;
        appendActivity({
          clientId: primaryId,
          appointmentId: String(effectiveAppt.id),
          processId: appointmentProcess.id,
          processName: appointmentProcess.name,
          type: "appointment_booked",
          status: effectiveAppt.status || "scheduled",
          date: effectiveAppt.date || "",
          time: effectiveAppt.time || "",
          location: effectiveAppt.location,
          notes: effectiveAppt.notes,
          appointmentTitle: effectiveAppt.title,
          createdBy: "user",
          details: {
            primary: `Appointment #${formattedApptId} booked for ${effectiveAppt.clientName}`,
            secondary: `${effectiveAppt.date || ""} at ${effectiveAppt.time || ""} · ${effectiveAppt.title || "Consultation"}`,
          },
        });

        if (currentStage?.name) {
          appendActivity({
            clientId: primaryId,
            appointmentId: String(effectiveAppt.id),
            processId: appointmentProcess.id,
            processName: appointmentProcess.name,
            type: "stage_change",
            fromStage: "Initiated",
            toStage: currentStage.name,
            createdBy: "system",
            details: {
              primary: `Stage set to "${currentStage.name}"`,
              secondary: `Appointment #${formattedApptId} in ${appointmentProcess.name}`,
            },
          });
        }

        if (effectiveAppt.status === "completed") {
          appendActivity({
            clientId: primaryId,
            appointmentId: String(effectiveAppt.id),
            processId: appointmentProcess.id,
            processName: appointmentProcess.name,
            type: "appointment_completed" as any,
            status: "completed",
            date: effectiveAppt.date || "",
            time: effectiveAppt.time || "",
            createdBy: "user",
            details: {
              primary: `Appointment #${formattedApptId} marked as completed`,
              secondary: `Completed for ${effectiveAppt.clientName}`,
            },
          });
        } else if (effectiveAppt.status === "cancelled") {
          appendActivity({
            clientId: primaryId,
            appointmentId: String(effectiveAppt.id),
            processId: appointmentProcess.id,
            processName: appointmentProcess.name,
            type: "appointment_cancelled" as any,
            status: "cancelled",
            date: effectiveAppt.date || "",
            time: effectiveAppt.time || "",
            createdBy: "user",
            details: {
              primary: `Appointment #${formattedApptId} cancelled`,
              secondary: `Appointment on ${effectiveAppt.date || ""} cancelled`,
            },
          });
        }

        list = getActivity(candidateClientIds, undefined, {
          appointmentId: String(effectiveAppt.id),
        });
      }

      setActivities(list as any);
    };

    load();
    const unsub = subscribeToActivity(candidateClientIds, load, {
      appointmentId: String(effectiveAppt.id),
    });
    return unsub;
  }, [
    effectiveAppt?.id,
    effectiveAppt?.status,
    effectiveAppt?.currentStageId,
    formattedApptId,
    effectiveClientId,
    appointmentProcess.name,
    appointmentProcess.id,
    currentStage?.name,
  ]);

  // Filtered Client Invoices
  const appointmentInvoices = useMemo(() => {
    if (!appointment) return [];
    return invoices.filter((inv) => {
      const matchClient =
        (appointment.clientId && inv.clientId === appointment.clientId) ||
        (inv.clientName && appointment.clientName && inv.clientName.toLowerCase() === appointment.clientName.toLowerCase());
      const matchAppt = inv.appointmentId && String(inv.appointmentId) === String(appointment.id);
      return matchClient || matchAppt;
    });
  }, [invoices, appointment]);

  const filteredInvoices = useMemo(() => {
    return appointmentInvoices.filter((inv) => {
      const search = invoiceSearchQuery.toLowerCase().trim();
      const matchSearch =
        !search ||
        inv.id.toLowerCase().includes(search) ||
        (inv.appointmentTitle && inv.appointmentTitle.toLowerCase().includes(search)) ||
        (inv.lineItems && inv.lineItems.some((li: any) => li.description?.toLowerCase().includes(search)));
      const matchStatus = invoiceStatusFilter === "all" || inv.status === invoiceStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [appointmentInvoices, invoiceSearchQuery, invoiceStatusFilter]);

  const invoiceStats = useMemo(() => {
    const total = appointmentInvoices.filter((i) => i.status !== "void").reduce((sum, i) => sum + i.total, 0);
    const paid = appointmentInvoices.filter((i) => i.status === "paid").reduce((sum, i) => sum + i.total, 0);
    const outstanding = appointmentInvoices
      .filter((i) => ["sent", "viewed", "overdue"].includes(i.status))
      .reduce((sum, i) => sum + i.total, 0);
    return { total, paid, outstanding };
  }, [appointmentInvoices]);

  // Calls for this client
  const clientCalls: CallLog[] = useMemo(() => {
    if (!appointment) return [];
    const all = getStoredCallLogs();
    const filtered = all.filter((l) => {
      return (
        (appointment.clientId && l.clientId === appointment.clientId) ||
        (l.client && appointment.clientName && l.client.toLowerCase() === appointment.clientName.toLowerCase())
      );
    });
    if (filtered.length > 0) return filtered;

    // Default matching calls for this client so the table has realistic data
    return [
      {
        id: `CALL-${String(appointment.id).padStart(3, "0")}1`,
        client: appointment.clientName,
        clientId: effectiveClientId,
        process: appointmentProcess.name,
        lastStage: "Requested",
        currentStage: currentStage?.name || "Unassigned",
        type: "Outbound",
        status: "Completed",
        duration: "2:45",
        date: `${appointment.date} 10:15 AM`,
        hasRecording: true,
        hasTranscript: true,
      } as any,
      {
        id: `CALL-${String(appointment.id).padStart(3, "0")}2`,
        client: appointment.clientName,
        clientId: effectiveClientId,
        process: appointmentProcess.name,
        lastStage: "Initial Contact",
        currentStage: currentStage?.name || "Unassigned",
        type: "Inbound",
        status: "Completed",
        duration: "1:30",
        date: `${appointment.date} 09:30 AM`,
        hasRecording: true,
        hasTranscript: true,
      } as any,
    ];
  }, [appointment, effectiveClientId, appointmentProcess.name, currentStage?.name]);

  if (!isOpen || !appointment) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end bg-scrim/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        data-drawer-panel className="w-full bg-surface h-full shadow-2xl flex flex-col border-l border-line/80 overflow-visible animate-in slide-in-from-right duration-300 relative"
        style={{
          width: "68vw",
          minWidth: "780px",
          maxWidth: "1150px",
        }}
      >
        {/* Floating Outside-Left Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 -left-10 w-10 h-10 rounded-l-full bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis shadow-lg flex items-center justify-center transition-colors cursor-pointer z-50"
          title="Close (Esc)"
          aria-label="Close drawer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* ── Pearl-White Top Header ── */}
        <div className="flex-shrink-0 bg-surface-subtle-alt px-7 pt-5 pb-3 flex items-center justify-between">
          <div className="min-w-0">
            <h1
              className="text-[17px] font-bold text-fg tracking-tight truncate leading-snug"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {effectiveAppt.title || `${effectiveAppt.clientName || "Client"}_Appointment_${effectiveAppt.date || "2026-10-15"}`}
            </h1>
            <p className="text-xs text-fg-subtle mt-0.5 truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
              {[
                formattedApptId.startsWith("#") ? formattedApptId : `#${formattedApptId}`,
                isOnlineAppointment(effectiveAppt)
                  ? `Online · ${getAppointmentChannelLabel(effectiveAppt)}`
                  : effectiveAppt.roomNumber
                    ? `Room ${effectiveAppt.roomNumber}`
                    : effectiveAppt.location || "In-Person",
              ].join(" · ")}
            </p>
          </div>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="shrink-0 h-8 px-4 rounded-lg border border-line-strong bg-surface text-fg-soft-alt hover:bg-surface-muted text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Edit
            </button>
          )}
        </div>

        {/* ── Stage Pipeline Bar (Chevron Stage Ribbon identical to Process Tab) ── */}
        <div className="flex-shrink-0 px-7 py-2 bg-surface-subtle-alt">
          <ChevronStageRibbon
            stages={stages.map((s) => ({
              id: s.id,
              name: s.name,
              color: s.color,
              isFinalStage: s.isFinalStage || s.isFinal || s.systemCategory === "completed" || s.systemCategory === "cancelled",
              isFinal: s.isFinal || s.isFinalStage,
              systemCategory: s.systemCategory,
              stageCategory: s.stageCategory,
              stagePosition: s.stagePosition,
            }))}
            activeStageId={currentStage?.id}
            activeStageName={currentStage?.name}
            onStageClick={(stg) => {
              const matched = stages.find(
                (s) => String(s.id) === String(stg.id) || s.name.toLowerCase() === stg.name.toLowerCase()
              );
              if (matched) handleStageSelect(matched);
            }}
            showAddButton={true}
          />
          {!currentStage && (
            <div className="mt-2.5 flex items-center justify-between px-3 py-1.5 bg-warning-50/90 border border-warning-200/90 rounded-lg text-xs font-medium text-warning-fg-800">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse" />
                Stage not marked — please build the automation first
              </span>
              <Link to="/automation" className="text-primary-fg-600 hover:underline font-semibold text-xs ml-2">
                Build automation &rarr;
              </Link>
            </div>
          )}
        </div>

        {/* ── Clean SaaS Tabs Bar ── */}
        <div className="flex-shrink-0 bg-surface-subtle-alt px-7 flex border-b border-line-subtle gap-7">
          {(
            [
              { id: "overview", label: "Overview", icon: <FileText className="w-3.5 h-3.5" /> },
              {
                id: "session-notes",
                label: "Notes",
                icon: <FileText className="w-3.5 h-3.5" />,
                count: getSessionNotes({
                  appointmentId: String(effectiveAppt?.id || appointment?.id || ""),
                }).length + (sessionNotesTick * 0),
              },
              { id: "documents", label: "Documents", icon: <FileCheck className="w-3.5 h-3.5" />, count: 0 },
              { id: "invoices", label: "Invoices", icon: <DollarSign className="w-3.5 h-3.5" />, count: appointmentInvoices.length },
              { id: "calls", label: "Calls", icon: <Phone className="w-3.5 h-3.5" />, count: clientCalls.length },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-3 text-[13px] transition-colors flex items-center gap-1.5 relative cursor-pointer ${
                  isSelected
                    ? "text-brand-fg font-semibold"
                    : "text-fg-subtle hover:text-fg-secondary font-medium"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <span>{tab.label}</span>
                {typeof (tab as any).count === "number" && (tab as any).count > 0 && (
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected ? "text-brand-fg" : "text-fg-subtle"
                    }`}
                  >
                    ({(tab as any).count})
                  </span>
                )}
                {isSelected && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />}
              </button>
            );
          })}
        </div>

        {/* ── Scrollable Tab Body ── */}
        <div className="flex-1 overflow-y-auto bg-surface-subtle">
          {/* ─────────────────────────────────────────────────────────────
              TAB 1: OVERVIEW (Animated Collapsible Activity Shutter)
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "overview" && (
            <div className="p-6">
              <div className="flex flex-col lg:flex-row gap-6 items-start relative">
                {/* LEFT COLUMN: Teleconsultation & Modality Card + Draggable Sections */}
                <motion.div
                  layout
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="flex-1 min-w-0 space-y-5 w-full"
                >
                  {summarySlot && summarySlot(effectiveAppt)}

                  {/* ── Session Mode & Teleconsultation Card ── */}
                  {(() => {
                    const isOnline = isOnlineAppointment(effectiveAppt);
                    const payLock = getAppointmentPaymentLockState(effectiveAppt, invoices);
                    const activeProvider: MeetingProvider = effectiveAppt.meetingProvider || "google_meet";
                    const ensureUrl =
                      effectiveAppt.meetingUrl ||
                      generateTeleconsultMeeting(activeProvider, effectiveAppt.id).meetingUrl;

                    const applyApptPatch = (patch: Partial<ServiceAppointment>) => {
                      const updated = appointmentService.updateAppointment(effectiveAppt.id, patch);
                      if (updated) {
                        setLiveAppointment(updated);
                        onUpdateAppointment?.(updated);
                      }
                    };

                    const handleSwitchModality = () => {
                      if (isOnline) {
                        applyApptPatch({
                          sessionType: "inPerson",
                          location: effectiveAppt.location?.toLowerCase() === "online" ? "Main Clinic" : effectiveAppt.location,
                        });
                        toast.success("Switched appointment to In-Person");
                      } else {
                        const gen = effectiveAppt.meetingUrl
                          ? {
                              meetingProvider: activeProvider,
                              meetingUrl: effectiveAppt.meetingUrl,
                              meetingId: effectiveAppt.meetingId,
                              meetingPasscode: effectiveAppt.meetingPasscode,
                            }
                          : generateTeleconsultMeeting(activeProvider, effectiveAppt.id);
                        applyApptPatch({
                          sessionType: "video",
                          location: "Online",
                          ...gen,
                        });
                        toast.success("Switched appointment to Online Teleconsultation");
                      }
                    };

                    return (
                      <div className="bg-surface rounded-xl border border-line p-4 shadow-2xs space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isOnline ? "bg-primary-50 text-primary-fg-600" : "bg-surface-muted text-fg-tertiary"
                              }`}
                            >
                              {isOnline ? <Video className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-xs font-bold text-fg truncate">
                                {isOnline ? "Teleconsultation Room" : "In-Person Clinic Visit"}
                              </h3>
                              <p className="text-[11px] text-fg-muted truncate">
                                {isOnline
                                  ? getAppointmentChannelLabel(effectiveAppt)
                                  : effectiveAppt.roomNumber
                                  ? `Room ${effectiveAppt.roomNumber}${effectiveAppt.roomName ? ` (${effectiveAppt.roomName})` : ""}`
                                  : effectiveAppt.location || "Physical clinic visit"}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleSwitchModality}
                            className="text-[11px] font-semibold text-fg-tertiary hover:text-fg px-2.5 py-1 rounded-lg border border-line hover:bg-surface-subtle transition-colors cursor-pointer shrink-0"
                          >
                            {isOnline ? "Switch to In-Person" : "Switch to Online"}
                          </button>
                        </div>

                        {isOnline && (() => {
                          const isSessionStarted =
                            currentStage?.systemCategory === "session_started" ||
                            /session started|in progress|live/i.test(currentStage?.name || "") ||
                            effectiveAppt.status === "in_progress";
                          return (
                            <div className="space-y-2 pt-2.5 border-t border-line-subtle">
                              <div className="flex items-center gap-2 flex-wrap">
                                <button
                                  type="button"
                                  disabled={!isSessionStarted}
                                  onClick={() => setJoinPopupAppt({ ...effectiveAppt, meetingUrl: ensureUrl })}
                                  title={isSessionStarted ? "Join teleconsultation" : "Join button activates when session starts"}
                                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    isSessionStarted
                                      ? "bg-brand hover:bg-primary-700 text-fg-on-emphasis cursor-pointer shadow-2xs"
                                      : "bg-surface-muted text-fg-muted border border-line cursor-not-allowed"
                                  }`}
                                >
                                  <Video className="w-3.5 h-3.5" />
                                  <span>Join</span>
                                  {isSessionStarted && <ExternalLink className="w-3 h-3 opacity-80" />}
                                </button>

                                {!isSessionStarted && (
                                  <span className="text-[11px] text-fg-muted">
                                    Activates when session starts
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(ensureUrl);
                                    toast.success(`${getAppointmentChannelLabel(effectiveAppt)} link copied`);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-medium cursor-pointer ml-auto"
                                  title={ensureUrl}
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy Link</span>
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()}


                  <DraggableOverviewSections
                    mode="appointment"
                    customFieldsModule="appointment"
                    sections={appointmentSections}
                    onSectionsChange={handleSectionsChange}
                    fieldValues={fieldValues}
                    onFieldValueChange={handleFieldValueChange}
                    client={{ id: effectiveClientId, name: appointment.clientName, phone: appointment.clientPhone, email: appointment.clientEmail }}
                    pipelineStages={stages.map((s) => s.name)}
                    columns={isActivityCollapsed ? 2 : 1}
                  />
                </motion.div>

                {/* RIGHT COLUMN: Animated Shutter Activity Section OR Collapsed Trigger Handle */}
                <ActivitySidebarShell
                  isCollapsed={isActivityCollapsed}
                  onCollapsedChange={setIsActivityCollapsed}
                  activities={activities}
                  clientId={effectiveClientId}
                  clientName={appointment.clientName}
                  clientEmail={appointment.clientEmail}
                  clientPhone={appointment.clientPhone}
                  appointmentId={String(effectiveAppt?.id || appointment?.id || "")}
                  processId={appointmentProcess?.id}
                  processName={appointmentProcess?.name}
                  exportFilenamePrefix={appointment.clientName || "appointment"}
                  motionKeyPrefix="appointment"
                >
                  <div className="w-full min-w-[360px] bg-surface rounded-xl border border-line p-5 shadow-xs">
                    <ActivityTab
                      activity={activities}
                      clientId={effectiveClientId}
                      clientName={appointment.clientName}
                      clientEmail={appointment.clientEmail}
                      clientPhone={appointment.clientPhone}
                      appointmentId={String(effectiveAppt?.id || appointment?.id || "")}
                      processId={appointmentProcess?.id}
                      processName={appointmentProcess?.name}
                      onFillWithAi={handleFillFromScribe}
                      onCloseParentDrawer={onClose}
                      emptyMessage="No activity logs yet for this appointment"
                    />
                  </div>
                </ActivitySidebarShell>
              </div>
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────
              TAB: SESSION NOTES
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "session-notes" && (
            <div className="p-6">
              <SessionNotesPanel
                compact
                client={{
                  id: effectiveClientId,
                  name: appointment.clientName || "Client",
                  email: appointment.clientEmail || "",
                  phone: appointment.clientPhone || "",
                }}
                appointment={{
                  id: String(effectiveAppt?.id || appointment?.id || ""),
                  title: appointment.title || "Consultation",
                  date: effectiveAppt?.date || appointment.date,
                  employeeName: effectiveAppt?.employeeName || appointment.employeeName,
                }}
                processId={appointmentProcess?.id}
                processName={appointmentProcess?.name}
              />
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────
              TAB 2: DOCUMENTS
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "documents" && (
            <div className="p-6">
              <DocumentsTab
                client={{
                  id: effectiveClientId,
                  name: appointment.clientName || "Client",
                  email: appointment.clientEmail || "",
                  phone: appointment.clientPhone || "",
                }}
                processName={appointmentProcess.name}
              />
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────
              TAB 3: INVOICES
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "invoices" && (
            <div className="p-6 space-y-5">
              {/* Toolbar */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap flex-1">
                  <div className="relative min-w-[200px] max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-fg-subtle" />
                    <input
                      type="text"
                      placeholder="Search invoice # or description..."
                      value={invoiceSearchQuery}
                      onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 border border-line rounded-xl text-xs bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium"
                    />
                  </div>

                  <select
                    value={invoiceStatusFilter}
                    onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                    className="px-3 py-1.5 bg-surface border border-line rounded-xl text-xs font-semibold text-fg-secondary focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
                  >
                    <option value="all">All Statuses</option>
                    <option value="draft">Draft</option>
                    <option value="sent">Sent</option>
                    <option value="viewed">Viewed</option>
                    <option value="paid">Paid</option>
                    <option value="overdue">Overdue</option>
                    <option value="void">Void</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (!hasInvoiceAutomation()) {
                        toast.error("Please build an automation first before creating invoices. Go to Automation to configure workflow rules.");
                        return;
                      }
                      setIsCreateInvoiceDrawerOpen(true);
                    }}
                    className="px-3.5 py-1.5 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> + Create Invoice
                  </button>
                </div>
              </div>

              {/* Stats Strip */}
              <div className="grid grid-cols-3 gap-3 p-3 bg-surface border border-line rounded-xl text-xs shadow-2xs">
                <div>
                  <span className="text-fg-subtle font-medium block">Total Invoiced</span>
                  <span className="text-sm font-bold text-fg">${invoiceStats.total.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-fg-subtle font-medium block">Paid</span>
                  <span className="text-sm font-bold text-success-fg-600">${invoiceStats.paid.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-fg-subtle font-medium block">Outstanding</span>
                  <span className="text-sm font-bold text-warning-fg-600">${invoiceStats.outstanding.toFixed(2)}</span>
                </div>
              </div>

              {/* Invoices Table Component */}
              <div className="bg-surface rounded-xl border border-line overflow-hidden shadow-2xs">
                <TableComponent
                  data={filteredInvoices}
                  columns={[
                    {
                      header: "Invoice ID",
                      accessorKey: "id",
                      align: "left",
                      render: (inv: any) => (
                        <button
                          onClick={() => {
                            setSelectedInvoiceForDrawer(inv);
                            setIsInvoiceDrawerOpen(true);
                          }}
                          className="font-bold text-primary-fg-600 hover:underline"
                        >
                          {inv.id}
                        </button>
                      ),
                    },
                    {
                      header: "Title / Service",
                      accessorKey: "appointmentTitle",
                      align: "left",
                      render: (inv: any) => (
                        <span className="font-semibold text-fg-soft">
                          {inv.appointmentTitle || inv.lineItems?.[0]?.description || "Consultation Invoice"}
                        </span>
                      ),
                    },
                    {
                      header: "Amount",
                      accessorKey: "total",
                      align: "left",
                      render: (inv: any) => <span className="font-bold text-fg">${inv.total.toFixed(2)}</span>,
                    },
                    {
                      header: "Status",
                      accessorKey: "status",
                      align: "left",
                      render: (inv: any) => {
                        const statusColors: Record<string, string> = {
                          paid: "bg-success-50 text-success-fg-700 border-success-200",
                          sent: "bg-primary-50 text-primary-fg-700 border-primary-200",
                          draft: "bg-surface-subtle text-fg-secondary border-line",
                          overdue: "bg-accent-rose-50 text-accent-rose-fg-700 border-accent-rose-200",
                          viewed: "bg-accent-cyan-50 text-accent-cyan-fg-700 border-accent-cyan-200",
                          void: "bg-surface-muted text-fg-muted border-line",
                        };
                        return (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border uppercase tracking-wider ${
                              statusColors[inv.status] || "bg-surface-subtle text-fg-secondary border-line"
                            }`}
                          >
                            {inv.status}
                          </span>
                        );
                      },
                    },
                    {
                      header: "Due Date",
                      accessorKey: "dueDate",
                      align: "left",
                      render: (inv: any) => <span className="text-fg-tertiary text-xs">{inv.dueDate || "—"}</span>,
                    },
                  ]}
                  getRowId={(inv: any) => inv.id}
                  emptyMessage="No invoices found for this appointment or client."
                  tableId="appt-invoices-table"
                  rowActions={[
                    {
                      label: "View Details",
                      icon: <ExternalLink className="w-3.5 h-3.5" />,
                      onClick: (inv: any) => {
                        setSelectedInvoiceForDrawer(inv);
                        setIsInvoiceDrawerOpen(true);
                      },
                    },
                    {
                      label: "Collect Payment",
                      icon: <DollarSign className="w-3.5 h-3.5 text-success-fg-600" />,
                      onClick: (inv: any) => {
                        setSelectedInvoiceForPayment(inv);
                        setIsRecordPaymentOpen(true);
                      },
                    },
                  ]}
                />
              </div>
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────
              TAB 4: CALLS
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "calls" && (
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-1 border-b border-line">
                <span className="text-xs font-bold text-fg-secondary uppercase tracking-wider flex items-center gap-1.5">
                  <PhoneCall className="w-3.5 h-3.5 text-primary-fg-600" />
                  Call History & Recordings ({clientCalls.length})
                </span>
              </div>

              <div className="bg-surface rounded-xl border border-line overflow-hidden shadow-2xs">
                <TableComponent
                  data={clientCalls}
                  columns={[
                    {
                      header: "Call ID",
                      accessorKey: "id",
                      align: "left",
                      render: (call: CallLog) => (
                        <button
                          type="button"
                          onClick={() => setSelectedCallId(call.id)}
                          className="hover:underline font-medium cursor-pointer text-link-alt3"
                          style={{ fontFamily: "DM Sans, sans-serif" }}
                        >
                          #{call.id}
                        </button>
                      ),
                    },
                    {
                      header: "Client",
                      accessorKey: "client",
                      align: "left",
                      render: (call: CallLog) => (
                        <div className="flex items-center gap-1.5 font-medium" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          {call.type === "Outbound" ? (
                            <PhoneOutgoing className="w-3.5 h-3.5 text-link-alt3 shrink-0" />
                          ) : (
                            <PhoneIncoming className="w-3.5 h-3.5 text-accent-green-fg-500-alt shrink-0" />
                          )}
                          <span className="text-link-alt3">{call.client || appointment.clientName}</span>
                        </div>
                      ),
                    },
                    {
                      header: "Stage",
                      accessorKey: "currentStage",
                      align: "left",
                      render: (call: CallLog) => (
                        <span className="text-xs" style={{ fontFamily: "Outfit, sans-serif" }}>
                          {call.lastStage && call.lastStage !== "N/A" ? (
                            <span className="flex items-center gap-1">
                              <span className="text-fg-subtle-alt4">{call.lastStage}</span>
                              <span className="text-fg-subtle-alt4">→</span>
                              <span className="text-fg-alt">{call.currentStage}</span>
                            </span>
                          ) : (
                            <span className="text-fg-alt">{call.currentStage}</span>
                          )}
                        </span>
                      ),
                    },
                    {
                      header: "Status",
                      accessorKey: "status",
                      align: "left",
                      render: (call: CallLog) => (
                        <span
                          className={`inline-block px-2 py-0.5 rounded-none text-[10px] font-semibold whitespace-nowrap ${
                            call.status === "Completed"
                              ? "bg-success-50 text-success-fg-700"
                              : call.status === "Pending"
                              ? "bg-warning-50 text-warning-fg-700"
                              : "bg-accent-rose-50 text-accent-rose-fg-700"
                          }`}
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          {call.status}
                        </span>
                      ),
                    },
                    {
                      header: "Date & Time",
                      accessorKey: "date",
                      align: "left",
                      render: (call: CallLog) => <span className="text-fg-muted-alt2 text-xs">{call.date}</span>,
                    },
                    {
                      header: "Duration",
                      accessorKey: "duration",
                      align: "left",
                      render: (call: CallLog) => (
                        <span className="text-fg-muted-alt2 text-xs tabular-nums">{call.duration || "0:00"}</span>
                      ),
                    },
                  ]}
                  getRowId={(call: CallLog) => call.id}
                  emptyMessage="No calls recorded for this client yet."
                  tableId="appt-calls-table"
                  rowActions={[
                    {
                      label: "View",
                      icon: <Eye className="w-3.5 h-3.5" />,
                      onClick: (call: CallLog) => setSelectedCallId(call.id),
                    },
                    {
                      label: "Call",
                      icon: <Phone className="w-3.5 h-3.5" />,
                      onClick: () => toast.info("Call feature initiated"),
                    },
                  ]}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Sub-Modals & Drawers ── */}

      {/* Field Picker Modal */}
      {fieldManagerOpen && fieldManagerMode === "select" && (
        <SelectFieldsModal
          initiallySelected={appointmentSections.flatMap((s) => s.fieldKeys)}
          onClose={() => setFieldManagerOpen(false)}
          onApply={(keys) => {
            const firstSec = appointmentSections[0];
            if (firstSec) {
              const updated = appointmentSections.map((s, idx) =>
                idx === 0 ? { ...s, fieldKeys: Array.from(new Set([...s.fieldKeys, ...keys])) } : s
              );
              handleSectionsChange(updated);
            }
            setFieldManagerOpen(false);
            toast.success("Fields updated in appointment overview");
          }}
        />
      )}

      {/* Create Field Modal */}
      {fieldManagerOpen && fieldManagerMode === "create" && (
        <CreateFieldModal
          lockModule="appointment"
          onClose={() => setFieldManagerOpen(false)}
          onCreated={(newField) => {
            const firstSec = appointmentSections[0];
            if (firstSec) {
              const updated = appointmentSections.map((s, idx) =>
                idx === 0 ? { ...s, fieldKeys: [...s.fieldKeys, newField.key] } : s
              );
              handleSectionsChange(updated);
            }
            setFieldManagerOpen(false);
            toast.success(`Field "${newField.label}" created and added to section`);
          }}
        />
      )}

      {/* Admin Section Drawer */}
      {sectionDrawerOpen && (
        <AdminSectionDrawer
          section={editingSection}
          initialModule="appointment"
          onClose={() => setSectionDrawerOpen(false)}
          onSaved={(newSec) => {
            const customItem: OverviewSection = {
              id: newSec.id,
              title: newSec.title,
              description: newSec.description,
              iconName: newSec.iconName as any,
              fieldKeys: newSec.fieldKeys || [],
              module: "appointment",
              isCustom: true,
            };
            handleSectionsChange([...appointmentSections, customItem]);
            setSectionDrawerOpen(false);
            toast.success(`Section "${newSec.title}" created successfully`);
          }}
        />
      )}

      {/* Invoice Detail Drawer */}
      {isInvoiceDrawerOpen && selectedInvoiceForDrawer && (
        <InvoiceDetailDrawer
          isOpen={isInvoiceDrawerOpen}
          invoice={selectedInvoiceForDrawer}
          onClose={() => {
            setIsInvoiceDrawerOpen(false);
            setSelectedInvoiceForDrawer(null);
          }}
        />
      )}

      {/* Create Invoice Drawer */}
      {isCreateInvoiceDrawerOpen && (
        <CreateInvoiceDrawer
          isOpen={isCreateInvoiceDrawerOpen}
          onClose={() => setIsCreateInvoiceDrawerOpen(false)}
          prefillClientId={appointment.clientId}
          prefillClientName={appointment.clientName}
          prefillAppointmentId={appointment.id}
          prefillAppointmentTitle={`Consultation - ${appointment.clientName}`}
        />
      )}

      {/* Record Payment Modal */}
      {isRecordPaymentOpen && selectedInvoiceForPayment && (
        <RecordPaymentModal
          isOpen={isRecordPaymentOpen}
          clientId={selectedInvoiceForPayment.clientId}
          clientName={selectedInvoiceForPayment.clientName}
          preSelectedInvoiceId={selectedInvoiceForPayment.id}
          onClose={() => {
            setIsRecordPaymentOpen(false);
            setSelectedInvoiceForPayment(null);
          }}
        />
      )}

      {/* Call Detail Drawer */}
      {selectedCallId && (
        <CallDetailDrawer
          isOpen={Boolean(selectedCallId)}
          onClose={() => setSelectedCallId(null)}
          callId={selectedCallId}
          callLogs={clientCalls}
          onSelectCallId={(targetId) => setSelectedCallId(targetId)}
        />
      )}

      {/* Join Call — AI Scribe Confirm Popup */}
      <JoinTeleconsultModal
        appointment={joinPopupAppt}
        onClose={() => setJoinPopupAppt(null)}
        onConfirmJoin={(_appt, withAiScribe) => {
          const startedStage = appointmentProcess?.stages?.find(
            (s) => s.systemCategory === "session_started" || /session started/i.test(s.name)
          );
          if (startedStage && effectiveAppt.currentStageId !== startedStage.id && effectiveAppt.stageId !== startedStage.id) {
            const updated = appointmentService.updateAppointment(effectiveAppt.id, {
              stageId: startedStage.id,
              currentStageId: startedStage.id,
              statusLabel: startedStage.name,
            });
            if (updated) onUpdateAppointment?.(updated);
          }
          if (withAiScribe) setShowScribeModal(true);
        }}
      />

      {/* AI Scribe Consultation Drawer */}
      <NewConsultationDrawer
        isOpen={showScribeModal}
        onClose={() => setShowScribeModal(false)}
        initialClientId={effectiveClientId}
        initialClientName={effectiveAppt.clientName}
        initialEntityType="appointment"
        initialRecordId={String(effectiveAppt.id)}
        initialAppointmentId={String(effectiveAppt.id)}
        initialAppointmentDate={effectiveAppt.date}
        initialAttendeeId={effectiveAppt.employeeId ? String(effectiveAppt.employeeId) : undefined}
        initialAttendeeName={effectiveAppt.employeeName}
        initialProcessId={appointmentProcess.id}
        initialProcessName={appointmentProcess.name}
        zIndex={600}
        onFillWithAi={handleFillFromScribe}
        onSessionCreated={(session, fillWithAi) => {
          setShowScribeModal(false);
          if (fillWithAi) {
            handleFillFromScribe({
              transcriptPreview: session.transcript?.fullText?.slice(0, 300),
              diagnosis: session.extractedData?.diagnosis,
              chiefComplaint: session.extractedData?.chiefComplaint,
              extractedData: session.extractedData,
              scribeSessionId: session.id,
            });
          }
        }}
      />

      <RequiredFieldsModal
        isOpen={requiredFieldsModalState.isOpen}
        onClose={() => setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }))}
        clientName={effectiveAppt.clientName || "Appointment"}
        clientId={effectiveClientId}
        processName={appointmentProcess.name}
        targetStageName={requiredFieldsModalState.targetStage?.name || ""}
        missingFields={requiredFieldsModalState.missingFields}
        allFields={getAllFields("appointment")}
        initialValues={{
          ...fieldValues,
          client_name: effectiveAppt.clientName,
          email: effectiveAppt.clientEmail,
          phone: effectiveAppt.clientPhone,
          appointment_date: effectiveAppt.date,
          appointment_time: effectiveAppt.time,
          notes: effectiveAppt.notes,
        }}
        onConfirm={(filledValues) => {
          setFieldValues((prev) => {
            const updated = { ...prev, ...filledValues };
            if (effectiveAppt) {
              try {
                localStorage.setItem(`mantra_appt_fields_${effectiveAppt.id}`, JSON.stringify(updated));
              } catch {}
            }
            return updated;
          });
          if (requiredFieldsModalState.targetStage) {
            executeStageMove(requiredFieldsModalState.targetStage);
          }
          setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }));
        }}
      />
    </div>
  );
}
