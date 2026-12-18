import { useState, useEffect, useMemo } from "react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { CustomSideDrawer } from "../components/ui/drawer";
import { toast } from "sonner";
import { HowItWorksModal, HowItWorksButton } from "../components/help/HowItWorksModal";
import { InfoTooltip } from "../components/help/InfoTooltip";
import {
  Calendar as CalendarIcon,
  Plus,
  Edit,
  Trash2,
  Search,
  Clock,
  User,
  Phone,
  Mail,
  Package,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Filter,
  CheckCircle,
  XCircle,
  AlertCircle,
  LayoutGrid,
  List,
  CalendarClock,
  Check,
  Settings,
  Mic,
  UserX,
  Upload,
  Download,
  FileText,
  Webhook,
  RefreshCw,
  X,
  Copy,
  Video,
  Building2,
  ExternalLink,
  Lock,
} from "lucide-react";
import NewConsultationDrawer from "../components/scribe/NewConsultationDrawer";
import WorkflowGearDropdown from "../components/workflow/WorkflowGearDropdown";
import {
  appointmentService,
  hasAppointmentAutomation,
  Appointment,
  isOnlineAppointment,
  getMeetingProviderLabel,
  getAppointmentPaymentLockState,
} from "../../lib/appointmentService";
import { hasInvoiceAutomation, hasAppointmentInvoiceAutomation } from "../../lib/invoiceService";
import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses, Process, Stage, isProcessMatchingOrg, PROCESS_STORE_EVENT } from "../../lib/useProcessStore";
import { AUTOMATION_STORE_EVENT } from "../../lib/useAutomationStore";
import { useOrganization } from "../context/OrganizationContext";
import { appendActivity } from "../../lib/activityEngine";
import { logStageMove } from "../../lib/useAutomationStore";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import { DataExportModal } from "../components/common/DataExportModal";
import ImportIntegrationsTab from "../components/common/ImportIntegrationsTab";

import TableComponent, { TableColumn, TableRowAction } from "../components/ui/TableComponent";
import { TableActivityCell } from "../components/activity/TableActivityCell";
import AppointmentDetailDrawer from "../components/appointments/AppointmentDetailDrawer";
import JoinTeleconsultModal from "../components/appointments/JoinTeleconsultModal";
import AppointmentCard from "../components/appointments/AppointmentCard";
import { SegmentedStageBar } from "../components/common/SegmentedStageBar";
import { useFieldRegistry, resolveVisibility } from "../context/FieldRegistryContext";
import { SelectFieldsModal, CreateFieldModal } from "../components/help/FieldManager";
import ScheduleAppointmentDrawer from "../components/appointments/ScheduleAppointmentDrawer";
import TeamAvailabilityTab from "../components/appointments/TeamAvailabilityTab";
import TargetUserLocationBar from "../components/appointments/TargetUserLocationBar";
import AppointmentCalendarView from "../components/appointments/AppointmentCalendarView";
import { useSearchParams, useNavigate, Link, useLocation } from "react-router";
import { useClients } from "../../lib/clientsStore";
import { useInvoices } from "../context/InvoiceContext";
import { initialClients } from "./ClientProfile";
import { useTeamMembers } from "../../lib/teamStore";
import RequiredFieldsModal from "../components/deals/RequiredFieldsModal";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../lib/processFieldValidation";


interface Employee {
  id: number | string;
  name: string;
  email: string;
  role?: string;
  locations?: string[];
}

interface Service {
  id: number;
  name: string;
  duration: number;
  price: number;
}

// Process → Stage mapping
const processStages: Record<string, string[]> = {
  "Patient Intake": ["Initial Contact", "Insurance Verification", "Intake Form", "Scheduled"],
  "Appointment Scheduling": ["Requested", "Provider Assigned", "Confirmed", "Reminder Sent"],
  "Follow-up Calls": ["Pending Call", "Called – No Answer", "Called – Reached", "Follow-up Complete"],
  "Billing Support": ["Invoice Sent", "Payment Pending", "Disputed", "Resolved"],
  "Insurance Verification": ["Submitted", "Under Review", "Approved", "Denied"],
};

export default function Appointments() {
  const navigate = useNavigate();
  const { invoices, createInvoiceFromAppointment, voidInvoice } = useInvoices();
  const { bookableMembers, teamMembers } = useTeamMembers();
  const { activeOrganization } = useOrganization();

  // Dynamic bookable employees list
  const employees: Employee[] = useMemo(() => {
    const list = (teamMembers && teamMembers.length > 0) ? teamMembers : bookableMembers;
    if (list && list.length > 0) {
      return list.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        role: m.role || m.department || "Staff",
        locations: m.locations || (m as any).availableLocations || [],
      }));
    }
    return [
      { id: 1, name: "John Smith", email: "john.smith@healthcare.com" },
      { id: 2, name: "Sarah Johnson", email: "sarah.j@healthcare.com" },
      { id: 4, name: "Emily Davis", email: "emily.d@healthcare.com" },
      { id: 5, name: "Dr. Robert Martinez", email: "robert.m@dentalcare.com" },
      { id: 6, name: "Lisa Anderson", email: "lisa.a@dentalcare.com" },
    ];
  }, [teamMembers, bookableMembers]);

  const services: Service[] = [
    { id: 1, name: "Initial Consultation", duration: 60, price: 150 },
    { id: 2, name: "Follow-up Visit", duration: 30, price: 75 },
    { id: 3, name: "Dental Cleaning", duration: 45, price: 120 },
    { id: 4, name: "X-Ray Imaging", duration: 20, price: 80 },
  ];

  const [appointments, setAppointments] = useState<Appointment[]>(() => appointmentService.getAppointments() as any);
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [showScribeModal, setShowScribeModal] = useState(false);

  useEffect(() => {
    return appointmentService.subscribe((updated) => {
      setAppointments(updated as any);
    });
  }, []);

  const [storeTick, setStoreTick] = useState(0);
  useEffect(() => {
    const handleStoreChange = () => {
      setStoreTick((t) => t + 1);
      setAppointments(appointmentService.getAppointments() as any);
    };
    window.addEventListener(AUTOMATION_STORE_EVENT, handleStoreChange);
    window.addEventListener(PROCESS_STORE_EVENT, handleStoreChange);
    window.addEventListener("storage", handleStoreChange);
    window.addEventListener("mantra_appointment_changed", handleStoreChange);
    window.addEventListener("mantra_appointments_changed", handleStoreChange);
    window.addEventListener("organizationChanged", handleStoreChange);
    window.addEventListener("mantra_organization_changed", handleStoreChange);
    return () => {
      window.removeEventListener(AUTOMATION_STORE_EVENT, handleStoreChange);
      window.removeEventListener(PROCESS_STORE_EVENT, handleStoreChange);
      window.removeEventListener("storage", handleStoreChange);
      window.removeEventListener("mantra_appointment_changed", handleStoreChange);
      window.removeEventListener("mantra_appointments_changed", handleStoreChange);
      window.removeEventListener("organizationChanged", handleStoreChange);
      window.removeEventListener("mantra_organization_changed", handleStoreChange);
    };
  }, []);

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<Date>(new Date());
  const [view, setView] = useState<"calendar" | "list" | "availability">("list");
  const [calendarViewMode, setCalendarViewMode] = useState<"day" | "week" | "month">("month");
  const [selectedUserId, setSelectedUserId] = useState<string | number>(() => employees[0]?.id || 1);
  const [selectedLocationId, setSelectedLocationId] = useState<string>("loc-1");
  const [availabilitySubTab, setAvailabilitySubTab] = useState<"slots" | "days-off">("slots");
  const [selectedEmployee, setSelectedEmployee] = useState<number | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [selectedAppointmentForDrawer, setSelectedAppointmentForDrawer] = useState<Appointment | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [detailInitialTab, setDetailInitialTab] = useState<"overview" | "session-notes" | "documents" | "invoices" | "calls">("overview");
  const [detailOpenScribe, setDetailOpenScribe] = useState(false);

  // Join Call popup & targeted Scribe session state
  const [joinPopupAppt, setJoinPopupAppt] = useState<Appointment | null>(null);
  const [scribeTargetAppt, setScribeTargetAppt] = useState<Appointment | null>(null);

  // Process filter state: selected specific appointment process (strictly specific processes, no "all processes")
  const [selectedProcessFilter, setSelectedProcessFilter] = useState<string>("");
  const [showProcessesDropdown, setShowProcessesDropdown] = useState<boolean>(false);

  // Dynamic scoped appointment processes based on client organization (category, industry, location)
  const appointmentProcesses: Process[] = useMemo(() => {
    const procs = getStoredProcesses();
    const apptProcs = procs.filter((p) => p.entityType === "appointment");
    if (activeOrganization) {
      const scoped = apptProcs.filter((p) => isProcessMatchingOrg(p, activeOrganization));
      if (scoped.length > 0) return scoped;
    }
    return apptProcs.length > 0 ? apptProcs : [DEFAULT_ENTITY_PROCESSES.appointment];
  }, [activeOrganization, storeTick]);

  const location = useLocation();

  const isProcessFixed = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return Boolean(params.get("process") || params.get("processName") || params.get("processId"));
  }, [location.search]);

  // Synchronize process filter with URL search params whenever location.search changes
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const procId = params.get("processId");
    const procName = params.get("process") || params.get("processName");
    if (procId && appointmentProcesses.some((p) => p.id === procId)) {
      setSelectedProcessFilter(procId);
    } else if (procName) {
      const found = appointmentProcesses.find(
        (p) => p.name.trim().toLowerCase() === procName.trim().toLowerCase()
      );
      if (found) setSelectedProcessFilter(found.id);
    } else if (!procId && !procName && appointmentProcesses.length > 0) {
      setSelectedProcessFilter(appointmentProcesses[0].id);
    }
  }, [location.search, appointmentProcesses]);

  // Keep selectedProcessFilter pointing to a specific appointment process
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const procId = params.get("processId");
    if (procId && appointmentProcesses.some((p) => p.id === procId)) return;

    if (appointmentProcesses.length > 0) {
      if (!selectedProcessFilter || !appointmentProcesses.some((p) => p.id === selectedProcessFilter)) {
        setSelectedProcessFilter(appointmentProcesses[0].id);
      }
    }
  }, [appointmentProcesses, selectedProcessFilter, location.search]);

  // Active appointment process for stages and execution
  const appointmentProcess: Process = useMemo(() => {
    if (selectedProcessFilter) {
      const found = appointmentProcesses.find((p) => p.id === selectedProcessFilter);
      if (found) return found;
    }
    return appointmentProcesses[0] || DEFAULT_ENTITY_PROCESSES.appointment;
  }, [appointmentProcesses, selectedProcessFilter, storeTick]);

  const appointmentWorkflowStages: Stage[] = useMemo(() => {
    return appointmentProcess.stages || DEFAULT_ENTITY_PROCESSES.appointment.stages;
  }, [appointmentProcess]);

  // Dynamic process stages map for ScheduleAppointmentDrawer
  const dynamicProcessStages = useMemo(() => {
    const map: Record<string, string[]> = {};
    appointmentProcesses.forEach((p) => {
      map[p.name] = (p.stages || []).map((s) => s.name);
    });
    return Object.keys(map).length > 0 ? map : processStages;
  }, [appointmentProcesses]);

  const [requiredFieldsModalState, setRequiredFieldsModalState] = useState<{
    isOpen: boolean;
    apt: Appointment | null;
    targetStage: Stage | null;
    missingFields: MissingRequiredField[];
    initialValues: Record<string, any>;
  }>({
    isOpen: false,
    apt: null,
    targetStage: null,
    missingFields: [],
    initialValues: {},
  });

  const executeQuickStageChange = (
    apt: Appointment,
    targetStage: Stage,
    additionalValues?: Record<string, any>
  ) => {
    let newStatus: Appointment["status"] = apt.status;
    if (targetStage.systemCategory === "completed") newStatus = "completed";
    else if (targetStage.systemCategory === "cancelled") newStatus = "cancelled";
    else if (targetStage.systemCategory === "rescheduled") newStatus = "rescheduled" as any;
    else if (targetStage.systemCategory === "booked") newStatus = "scheduled";

    const updated = {
      ...apt,
      ...(additionalValues || {}),
      processId: appointmentProcess.id,
      currentStageId: targetStage.id,
      statusLabel: targetStage.name,
      status: newStatus,
    };

    setAppointments((prev) => prev.map((a) => (a.id === apt.id ? updated : a)));
    appointmentService.saveAppointments(
      appointmentService.getAppointments().map((a) => (a.id === apt.id ? updated : a))
    );

    logStageMove({
      orgId: "default",
      recordType: "appointment",
      recordId: String(apt.id),
      fromStageId: apt.currentStageId,
      fromStageName: apt.statusLabel,
      toStageId: targetStage.id,
      toStageName: targetStage.name,
      processId: appointmentProcess.id,
      processName: appointmentProcess.name,
      cause: {
        type: "manual",
        ruleName: `Stage changed to ${targetStage.name} from appointments table`,
      },
    });

    const prevStage = appointmentWorkflowStages.find((s) => s.id === apt.stageId || s.id === apt.currentStageId);
    appendActivity({
      clientId: (apt as any).clientId || `APT-${apt.id}`,
      processId: appointmentProcess.id,
      processName: appointmentProcess.name,
      type: "stage_change",
      createdBy: "user",
      fromStage: prevStage?.name || "Initial Stage",
      toStage: targetStage.name,
      details: {
        primary: `Moved to stage "${targetStage.name}"`,
        secondary: `Appointment #${apt.id} for ${apt.clientName}`,
      },
    });

    toast.success(`Appointment moved to "${targetStage.name}"`);
  };

  const handleQuickStageChange = (apt: Appointment, targetStage: Stage) => {
    let savedFields: Record<string, any> = {};
    try {
      const raw = localStorage.getItem(`mantra_appt_fields_${apt.id}`);
      if (raw) savedFields = JSON.parse(raw);
    } catch {}
    const mergedValues = {
      ...savedFields,
      client_name: apt.clientName,
      email: apt.clientEmail,
      phone: apt.clientPhone,
      appointment_date: apt.date,
      appointment_time: apt.time,
      notes: apt.notes,
    };
    const allApptFields = getAllFields("appointment");
    const missing = getMissingRequiredProcessFields({
      module: "appointment",
      currentStageName: targetStage.name,
      allFields: allApptFields,
      fieldValues: mergedValues,
    });

    if (missing.length > 0) {
      setRequiredFieldsModalState({
        isOpen: true,
        apt,
        targetStage,
        missingFields: missing,
        initialValues: mergedValues,
      });
      return;
    }

    executeQuickStageChange(apt, targetStage);
  };

  const [listViewTab, setListViewTab] = useState<"upcoming" | "done" | "pending" | "all">("all");
  const [selectedRows, setSelectedRows] = useState<(string | number)[]>([]);
  const [editingRows, setEditingRows] = useState<{ [key: string | number]: Appointment }>({});
  const [confirmDelete, setConfirmDelete] = useState<string | number | null>(null);
  const [hoveredStageBox, setHoveredStageBox] = useState<{ aptId: string | number; stageIdx: number } | null>(null);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showProviderDropdown, setShowProviderDropdown] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [filterDate, setFilterDate] = useState<string>("This Week");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [appointmentFormData, setAppointmentFormData] = useState<{
    clientName: string;
    clientEmail: string;
    clientPhone: string;
    employeeId: number | string;
    serviceId: number | string;
    date: string;
    time: string;
    notes: string;
  }>({
    clientName: "",
    clientEmail: "",
    clientPhone: "",
    employeeId: 0,
    serviceId: 0,
    date: "",
    time: "",
    notes: "",
  });

  const [devUserRole, setDevUserRole] = useState<"admin" | "provider">("admin");
  const currentProviderUser: Employee = employees[0];
  const effectiveEmployeeFilter = devUserRole === "provider" ? currentProviderUser.id : selectedEmployee;
  const currentCalendarViewMode = calendarViewMode;

  // Field registry for appointment module
  const { getAllFields } = useFieldRegistry();
  const appointmentCustomFields = getAllFields("appointment").filter(f => f.source === "custom");

  // Custom field values for the currently-edited appointment
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({});

  // Modal state for appointment field picker/creator
  const [apptSelectFieldsOpen, setApptSelectFieldsOpen] = useState(false);
  const [apptCreateFieldOpen, setApptCreateFieldOpen] = useState(false);
  const [apptVisibleFieldKeys, setApptVisibleFieldKeys] = useState<string[]>(() => {
    const saved = sessionStorage.getItem("appointments_visibleFields");
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    try {
      if (appointments && appointments.length > 0) {
        sessionStorage.setItem("appointments_v1", JSON.stringify(appointments));
        localStorage.setItem("appointments_v1", JSON.stringify(appointments));
      }
    } catch {}
  }, [appointments]);

  const [searchParams] = useSearchParams();
  const linkedApptId = searchParams.get("id");

  useEffect(() => {
    if (linkedApptId) {
      setView("list");
      setListViewTab("all");
      const matched = appointments.find((a) => String(a.id) === String(linkedApptId));
      if (matched) {
        setSearchQuery(matched.clientName);
      } else {
        setSearchQuery(linkedApptId);
      }
    }
  }, [linkedApptId]);


  // Booking workflow state (single-page form)
  const [selectedClient, setSelectedClient] = useState<any | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<Employee | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [sessionType, setSessionType] = useState<"video" | "inPerson">("video");
  const [meetingProvider, setMeetingProvider] = useState<"google_meet" | "zoom" | "custom">("google_meet");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [meetingId, setMeetingId] = useState("");
  const [meetingPasscode, setMeetingPasscode] = useState("");
  const [paymentRequirement, setPaymentRequirement] = useState<"paid" | "require_before_join" | "bill_after_visit" | "waived" | undefined>(undefined);
  const [markPaidNow, setMarkPaidNow] = useState(false);
  // New flat form fields
  const [moduleDefaultProcess, setModuleDefaultProcess] = useState<string>(() => {
    try {
      return localStorage.getItem("ma_appointment_default_process") || "Appointment Scheduling";
    } catch {
      return "Appointment Scheduling";
    }
  });
  const [showProcessSettings, setShowProcessSettings] = useState(false);
  const [bookingTitle, setBookingTitle] = useState("");
  const [bookingDescription, setBookingDescription] = useState("");
  const [bookingNote, setBookingNote] = useState("");
  const [bookingTags, setBookingTags] = useState("");
  const [bookingProcessId, setBookingProcessId] = useState(() => {
    try {
      return localStorage.getItem("ma_appointment_default_process") || "Appointment Scheduling";
    } catch {
      return "Appointment Scheduling";
    }
  });
  const [bookingStageId, setBookingStageId] = useState("Confirmed");
  const [bookingStartHour, setBookingStartHour] = useState(9);
  const [bookingStartMinute, setBookingStartMinute] = useState(0);
  const [drawerMode, setDrawerMode] = useState<"create" | "reschedule">("create");
  const [bookingServiceId, setBookingServiceId] = useState("");
  const [bookingGenerateInvoice, setBookingGenerateInvoice] = useState(() => hasAppointmentInvoiceAutomation());
  const [bookingLineItems, setBookingLineItems] = useState<any[]>([]);
  const [bookingDiscountAmount, setBookingDiscountAmount] = useState(0);
  const [bookingLocation, setBookingLocation] = useState("Online");
  const [bookingSource, setBookingSource] = useState<string>("Inbound Call");
  const [bookingType, setBookingType] = useState<"service" | "specialist">("service");

  // Client search and filter state
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [showClientFilters, setShowClientFilters] = useState(false);
  const [clientStatusFilter, setClientStatusFilter] = useState<string>("all");
  const [clientProcessFilter, setClientProcessFilter] = useState<string[]>([]);
  const [clientResponsibleFilter, setClientResponsibleFilter] = useState<string>("all");

  // Provider search and filter state
  const [providerSearchQuery, setProviderSearchQuery] = useState("");
  const [showProviderFilters, setShowProviderFilters] = useState(false);
  const [providerAvailabilityFilter, setProviderAvailabilityFilter] = useState<string>("all");
  const [providerSpecialtyFilter, setProviderSpecialtyFilter] = useState<string>("all");
  const [providerLocationFilter, setProviderLocationFilter] = useState<string>("all");
  const [showExportModal, setShowExportModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importMethod, setImportMethod] = useState<"csv" | "webhook" | "integration">("csv");
  const [selectedImportFile, setSelectedImportFile] = useState<File | null>(null);
  const [isDraggingImport, setIsDraggingImport] = useState(false);
  const [copiedAptWebhook, setCopiedAptWebhook] = useState(false);
  const aptWebhookEndpoint = `https://api.mantraassist.com/v1/webhooks/appointments/${activeOrganization?.id || "default"}`;

  const handleDownloadAppointmentTemplate = () => {
    const csvHeader = "clientName,clientPhone,clientEmail,service,date,time,duration,notes\n";
    const sampleRow = "John Doe,+15551234567,john@example.com,Initial Consultation,2026-11-15,10:00 AM,60,Imported appointment\n";
    const blob = new Blob([csvHeader + sampleRow], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "appointments_import_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Template downloaded");
  };

  const handleImportAppointmentsCSV = async () => {
    if (!selectedImportFile) {
      toast.error("Please select a CSV file first");
      return;
    }
    try {
      const text = await selectedImportFile.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        toast.error("CSV file has no data rows");
        return;
      }
      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
      let importedCount = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",").map((c) => c.trim());
        const getCol = (key: string) => {
          const idx = headers.indexOf(key.toLowerCase());
          return idx >= 0 ? cols[idx] || "" : "";
        };
        const clientName = getCol("clientname") || cols[0];
        if (!clientName) continue;
        appointmentService.createAppointment({
          clientName,
          clientPhone: getCol("clientphone") || getCol("phone") || "",
          clientEmail: getCol("clientemail") || getCol("email") || "",
          employeeId: String(employees[0]?.id || 1),
          serviceId: services[0]?.id || 1,
          date: getCol("date") || new Date().toISOString().split("T")[0],
          time: getCol("time") || "10:00 AM",
          notes: getCol("notes") || "Imported via CSV",
          processId: appointmentProcess.id,
        });
        importedCount++;
      }
      setAppointments(appointmentService.getAppointments() as any);
      toast.success(`Imported ${importedCount} appointment(s)`);
      setShowImportModal(false);
      setSelectedImportFile(null);
      setImportMethod("csv");
    } catch {
      toast.error("Failed to parse CSV file");
    }
  };

  const { clients: liveClients } = useClients();

  useEffect(() => {
    const handleStorageUpdate = (e?: any) => {
      try {
        const rawApts = localStorage.getItem("appointments_v1") || sessionStorage.getItem("appointments_v1");
        if (rawApts) {
          const parsed = JSON.parse(rawApts);
          console.log('[Appointments] Received update event, new appointments count:', parsed.length, 'Latest client:', parsed[0]?.clientName);
          setAppointments(parsed);
        }
      } catch (err) {
        console.warn('Error reading appointments on storage update:', err);
      }
    };

    const handleVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        handleStorageUpdate();
      }
    };

    window.addEventListener("storage", handleStorageUpdate);
    window.addEventListener("mantra_appointments_updated", handleStorageUpdate);
    window.addEventListener("focus", handleStorageUpdate);
    document.addEventListener("visibilitychange", handleVisibility);

    let channel: BroadcastChannel | null = null;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel("mantra_appointments_broadcast_channel");
        channel.onmessage = handleStorageUpdate;
      } catch (e) {
        console.warn("Failed to create BroadcastChannel in Appointments:", e);
      }
    }

    return () => {
      window.removeEventListener("storage", handleStorageUpdate);
      window.removeEventListener("mantra_appointments_updated", handleStorageUpdate);
      window.removeEventListener("focus", handleStorageUpdate);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.close();
    };
  }, []);

  const clients = liveClients.map((c: any, idx: number) => ({
    id: c.id ?? idx + 1,
    name: c.name,
    email: c.email || "",
    phone: c.phone || "",
    specialty: Array.isArray(c.processes) ? c.processes[0] : (c.process || "General Consultation"),
    avatar: (c.name || "CL").split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2),
    availability: "Available",
    status: c.status || "Active",
    process: Array.isArray(c.processes) ? c.processes[0] : (c.process || "Patient Intake"),
    responsiblePerson: c.responsible || "John Smith",
  }));

  // Time slots
  const timeSlots = [
    "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
    "12:00", "12:30", "13:00", "13:30", "14:00", "14:30",
    "15:00", "15:30", "16:00", "16:30", "17:00"
  ];

  // Filter clients based on search and filters
  const filteredClients = clients.filter((client) => {
    // Search filter
    const searchLower = clientSearchQuery.toLowerCase();
    const matchesSearch = !clientSearchQuery ||
      client.name.toLowerCase().includes(searchLower) ||
      client.email.toLowerCase().includes(searchLower) ||
      client.phone.toLowerCase().includes(searchLower);

    // Status filter
    const matchesStatus = clientStatusFilter === "all" || client.status === clientStatusFilter;

    // Process filter
    const matchesProcess = clientProcessFilter.length === 0 || clientProcessFilter.includes(client.process);

    // Responsible person filter
    const matchesResponsible = clientResponsibleFilter === "all" || client.responsiblePerson === clientResponsibleFilter;

    return matchesSearch && matchesStatus && matchesProcess && matchesResponsible;
  });

  // Filter providers based on search and filters
  const filteredProviders = employees.filter((employee) => {
    // Search filter
    const searchLower = providerSearchQuery.toLowerCase();
    const matchesSearch = !providerSearchQuery ||
      employee.name.toLowerCase().includes(searchLower) ||
      employee.email.toLowerCase().includes(searchLower);

    // For now, we'll just use the search. Additional filters like availability, specialty, and location
    // would need corresponding data in the employee object
    return matchesSearch;
  });

  // Calendar helpers
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    return { daysInMonth, startingDayOfWeek, year, month };
  };

  const getAppointmentsForDate = (date: string) => {
    return appointments.filter((apt) => {
      const matchesDate = apt.date === date;
      const matchesEmployee = effectiveEmployeeFilter === "all" || String(apt.employeeId) === String(effectiveEmployeeFilter);
      return matchesDate && matchesEmployee;
    });
  };

  const formatDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const navigateMonth = (direction: "prev" | "next") => {
    const newDate = new Date(currentDate);
    if (direction === "prev") {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setMonth(newDate.getMonth() + 1);
    }
    setCurrentDate(newDate);
  };

  const navigateDay = (direction: "prev" | "next") => {
    const newDate = new Date(currentDate);
    if (direction === "prev") {
      newDate.setDate(newDate.getDate() - 1);
    } else {
      newDate.setDate(newDate.getDate() + 1);
    }
    setCurrentDate(newDate);
  };

  const navigateWeek = (direction: "prev" | "next") => {
    const newDate = new Date(currentDate);
    if (direction === "prev") {
      newDate.setDate(newDate.getDate() - 7);
    } else {
      newDate.setDate(newDate.getDate() + 7);
    }
    setCurrentDate(newDate);
  };

  const getWeekDates = (date: Date) => {
    const dayOfWeek = date.getDay();
    const startOfWeek = new Date(date);
    startOfWeek.setDate(date.getDate() - dayOfWeek);

    const weekDates = [];
    for (let i = 0; i < 7; i++) {
      const weekDate = new Date(startOfWeek);
      weekDate.setDate(startOfWeek.getDate() + i);
      weekDates.push(weekDate);
    }
    return weekDates;
  };

  const openBookingDrawerForReschedule = (apt: Appointment) => {
    setSelectedAppointment(apt);
    setDrawerMode("reschedule");

    setBookingTitle(apt.title || `Appointment with ${apt.clientName}`);
    setBookingDescription(apt.description || "");
    setBookingType((apt as any).bookingType || "specialist");

    const prov = employees.find((e) => String(e.id) === String(apt.employeeId)) || null;
    setSelectedProvider(prov);

    const cl = clients.find((c) => c.name === apt.clientName || c.email === apt.clientEmail) || {
      id: (Number(apt.id) || 1) * 1000,
      name: apt.clientName,
      email: apt.clientEmail,
      phone: apt.clientPhone,
    };
    setSelectedClient(cl);

    setBookingProcessId(apt.processId || "");
    setBookingStageId(apt.stageId || "");

    setSelectedDate(apt.date || formatDate(new Date()));
    if (apt.time) {
      const parts = apt.time.split(":");
      const hh = parseInt(parts[0], 10);
      const mm = parseInt(parts[1], 10);
      setBookingStartHour(isNaN(hh) ? 9 : hh);
      setBookingStartMinute(isNaN(mm) ? 0 : mm);
    } else {
      setBookingStartHour(9);
      setBookingStartMinute(0);
    }

    setBookingNote(apt.notes || "");
    setBookingTags(apt.tags ? apt.tags.join(", ") : "");
    const resolvedMode =
      apt.sessionType ||
      (apt.location?.toLowerCase().includes("online") || apt.location?.toLowerCase().includes("virtual")
        ? "video"
        : apt.notes?.toLowerCase().includes("in-person")
        ? "inPerson"
        : "video");
    setSessionType(resolvedMode);
    setBookingLocation(apt.location || (resolvedMode === "video" ? "Online" : "Main Clinic — Suite 400"));
    setMeetingProvider((apt as any).meetingProvider || "google_meet");
    setMeetingUrl((apt as any).meetingUrl || "");
    setMeetingId((apt as any).meetingId || "");
    setMeetingPasscode((apt as any).meetingPasscode || "");
    setBookingSource(apt.source || "Inbound Call");

    setShowAddModal(true);
  };

  const handleBookingComplete = () => {
    if (drawerMode !== "reschedule" && !hasAppointmentAutomation(bookingProcessId || (selectedProcessFilter !== "all" ? selectedProcessFilter : undefined))) {
      toast.error("Please build an automation first before booking appointments. Navigate to Automation to configure workflow rules.");
      navigate("/automation");
      return;
    }

    const finalTitle = (bookingTitle.trim() || `${selectedClient.name} — Appointment`).trim();

    if (!selectedClient || !selectedDate || !finalTitle) {
      toast.error("Please fill in all required fields");
      return;
    }

    const startHH = String(bookingStartHour).padStart(2, "0");
    const startMM = String(bookingStartMinute).padStart(2, "0");
    const timeStr = `${startHH}:${startMM}`;
    const parsedTags = bookingTags ? bookingTags.split(",").map((t) => t.trim()).filter(Boolean) : undefined;

    if (drawerMode === "reschedule" && selectedAppointment) {
      appointmentService.rescheduleAppointment(selectedAppointment.id, selectedDate, timeStr, bookingNote);
      setAppointments(appointmentService.getAppointments() as any);
      if (selectedAppointmentForDrawer && selectedAppointmentForDrawer.id === selectedAppointment.id) {
        const found = appointmentService.getAppointmentById(selectedAppointment.id);
        if (found) setSelectedAppointmentForDrawer(found);
      }
      toast.success("Appointment rescheduled successfully!");
    } else {
      // If service is assigned to a specific appointment workflow, auto-route to that workflow
      let assignedProc = null;
      if (bookingServiceId) {
        assignedProc = appointmentProcesses.find((p) => {
          const sIds = (p.assignedServiceIds || (p as any).assignedProductIds || []).map(String);
          return sIds.includes(String(bookingServiceId));
        });
      }

      const targetProc = assignedProc
        || (bookingProcessId
          ? appointmentProcesses.find((p) => p.id === bookingProcessId || p.name === bookingProcessId)
          : (appointmentProcess || appointmentProcesses[0]));

      const targetStage = targetProc?.stages?.find(
        (s) => s.id === bookingStageId || s.name === bookingStageId
      ) || targetProc?.stages?.[0];

      const res = appointmentService.createAppointment({
        clientName: selectedClient.name,
        clientEmail: selectedClient.email,
        clientPhone: selectedClient.phone,
        employeeId: selectedProvider?.id || "",
        serviceId: bookingServiceId ? Number(bookingServiceId) : 1,
        bookingType: selectedProvider && selectedProvider.id ? "specialist" : "service",
        date: selectedDate,
        time: timeStr,
        duration: 60,
        notes: bookingNote || `Session Type: ${sessionType === "video" ? "Video Call" : "In-Person"}`,
        title: finalTitle,
        description: bookingDescription.trim() || undefined,
        tags: parsedTags,
        clientId: selectedClient.id ? String(selectedClient.id) : undefined,
        location: bookingLocation,
        sessionType,
        meetingProvider: sessionType === "video" ? meetingProvider : undefined,
        meetingUrl: sessionType === "video" ? meetingUrl : undefined,
        meetingId: sessionType === "video" ? meetingId : undefined,
        meetingPasscode: sessionType === "video" ? meetingPasscode : undefined,
        paymentRequirement: sessionType === "video" ? paymentRequirement : undefined,
        markPaidNow: sessionType === "video" ? markPaidNow : false,
        processId: targetProc?.id || bookingProcessId,
        stageId: targetStage?.id || bookingStageId || undefined,
        generateInvoice: bookingGenerateInvoice ?? false,
        lineItems: bookingLineItems && bookingLineItems.length > 0 ? bookingLineItems : undefined,
        source: bookingSource || "Inbound Call",
      });

      if (res.appointment) {
        setAppointments(appointmentService.getAppointments() as any);
        if (targetProc?.id && selectedProcessFilter !== targetProc.id) {
          setSelectedProcessFilter(targetProc.id);
        }
        setStageFilter("all");
      }

      if (res.invoiceId) {
        toast.success(`Appointment scheduled — Invoice ${res.invoiceId} created!`);
      } else {
        toast.success("Appointment scheduled successfully!");
      }
    }

    setShowAddModal(false);
    resetBookingWorkflow();
  };

  const handleSetModuleDefaultProcess = (processName: string) => {
    setModuleDefaultProcess(processName);
    setBookingProcessId(processName);
    try {
      localStorage.setItem("ma_appointment_default_process", processName);
      window.dispatchEvent(new CustomEvent("ma_appointment_default_process_updated", { detail: processName }));
    } catch {}
    toast.success(`Default appointment process set to "${processName}"`);
    setShowProcessSettings(false);
  };

  const resetBookingWorkflow = () => {
    setDrawerMode("create");
    setSelectedAppointment(null);
    setSelectedClient(null);
    setSelectedProvider(devUserRole === "provider" ? currentProviderUser : null);
    setSelectedDate(formatDate(new Date()));
    setSessionType("video");
    setBookingTitle("");
    setBookingDescription("");
    setBookingNote("");
    setBookingTags("");
    setBookingProcessId(moduleDefaultProcess || "Appointment Scheduling");
    setBookingStageId("Confirmed");
    setBookingStartHour(9);
    setBookingStartMinute(0);
    setSessionType("video");
    setMeetingProvider("google_meet");
    setMeetingUrl("");
    setMeetingId("");
    setMeetingPasscode("");
    setPaymentRequirement(undefined);
    setMarkPaidNow(false);
    setBookingLocation("Online");
    setBookingType("service");
    setBookingGenerateInvoice(hasAppointmentInvoiceAutomation(selectedProcessFilter && selectedProcessFilter !== "all" ? selectedProcessFilter : undefined));
    setBookingLineItems([]);
    setBookingDiscountAmount(0);

    // Reset client filters and search
    setClientSearchQuery("");
    setShowClientFilters(false);
    setClientStatusFilter("all");
    setClientProcessFilter([]);
    setClientResponsibleFilter("all");

    // Reset provider filters and search
    setProviderSearchQuery("");
    setShowProviderFilters(false);
    setProviderAvailabilityFilter("all");
    setProviderSpecialtyFilter("all");
    setProviderLocationFilter("all");
  };

  const handleAddAppointment = () => {
    if (
      !appointmentFormData.clientName ||
      !appointmentFormData.employeeId ||
      !appointmentFormData.serviceId ||
      !appointmentFormData.date ||
      !appointmentFormData.time
    ) {
      toast.error("Please fill in all required fields");
      return;
    }

    const res = appointmentService.createAppointment({
      clientName: appointmentFormData.clientName,
      clientEmail: appointmentFormData.clientEmail,
      clientPhone: appointmentFormData.clientPhone,
      employeeId: String(appointmentFormData.employeeId),
      serviceId: Number(appointmentFormData.serviceId),
      date: appointmentFormData.date,
      time: appointmentFormData.time,
      notes: appointmentFormData.notes,
      processId: appointmentProcess.id,
    });

    if (res.appointment) {
      setAppointments(appointmentService.getAppointments() as any);
      setStageFilter("all");
    }
    toast.success("Appointment booked successfully");
    setShowAddModal(false);
    resetForm();
  };

  const handleEditAppointment = () => {
    if (!selectedAppointment) return;

    const service = services.find((s) => s.id === appointmentFormData.serviceId);
    setAppointments(
      appointments.map((a) =>
        a.id === selectedAppointment.id
          ? {
            ...a,
            ...appointmentFormData,
            employeeId: Number(appointmentFormData.employeeId),
            serviceId: Number(appointmentFormData.serviceId),
            duration: service?.duration || a.duration,
            ...customFieldValues,
          }
          : a
      )
    );
    toast.success("Appointment updated successfully");
    setShowEditModal(false);
    resetForm();
  };

  const handleDeleteAppointment = (appointmentId: number) => {
    appointmentService.cancelAppointment(appointmentId);
    toast.success("Appointment cancelled & invoice voided if unpaid");
  };

  const handleStatusChange = (appointmentId: number, status: Appointment["status"]) => {
    if (status === "cancelled") {
      appointmentService.cancelAppointment(appointmentId);
    } else if (status === "completed") {
      appointmentService.completeAppointment(appointmentId);
    } else {
      const targetStage = appointmentProcess.stages.find(s => s.systemCategory === status);
      if (targetStage) {
        appointmentService.moveToStage(appointmentId, targetStage.id);
      } else {
        appointmentService.updateAppointment(appointmentId, { status });
      }
    }
    toast.success("Appointment status updated");
  };

  const openEditModal = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setAppointmentFormData({
      clientName: appointment.clientName,
      clientEmail: appointment.clientEmail,
      clientPhone: appointment.clientPhone,
      employeeId: appointment.employeeId,
      serviceId: appointment.serviceId,
      date: appointment.date,
      time: appointment.time,
      notes: appointment.notes || "",
    });

    // Populate custom field values from the appointment object and auto-surface visible keys
    const values: Record<string, string> = {};
    const autoKeys: string[] = [];
    appointmentCustomFields.forEach(f => {
      const vis = resolveVisibility(f);
      const val = (appointment as any)[f.key];
      const hasValue = val !== undefined && val !== null && val !== "";

      if (hasValue) {
        values[f.key] = String(val);
      }

      if (vis === "all") {
        autoKeys.push(f.key);
      } else if (vis === "specific" && f.visibleToRecordIds?.includes(String(appointment.id))) {
        autoKeys.push(f.key);
      } else if (hasValue) {
        autoKeys.push(f.key);
      }
    });
    setCustomFieldValues(values);

    if (autoKeys.length > 0) {
      setApptVisibleFieldKeys(prev => {
        const set = new Set([...prev, ...autoKeys]);
        return Array.from(set);
      });
    }

    setShowEditModal(true);
  };

  const resetForm = () => {
    setAppointmentFormData({
      clientName: "",
      clientEmail: "",
      clientPhone: "",
      employeeId: 0,
      serviceId: 0,
      date: "",
      time: "",
      notes: "",
    });
    setCustomFieldValues({});
    setSelectedAppointment(null);
  };

  const filteredAppointments = appointments.filter((apt) => {
    const query = searchQuery.toLowerCase().trim();
    const apptIdStr = `apt-${apt.id}`;
    const matchesSearch =
      !query ||
      apptIdStr.includes(query) ||
      String(apt.id).includes(query) ||
      apt.clientName.toLowerCase().includes(query) ||
      apt.clientEmail.toLowerCase().includes(query) ||
      (apt.clientPhone && apt.clientPhone.toLowerCase().includes(query)) ||
      (apt.notes && apt.notes.toLowerCase().includes(query)) ||
      (apt.title && apt.title.toLowerCase().includes(query));
    const matchesEmployee = effectiveEmployeeFilter === "all" || apt.employeeId === effectiveEmployeeFilter;

    // Filter by status dropdown / list view tab
    let matchesTab = true;
    switch (listViewTab) {
      case "upcoming":
        matchesTab = apt.status === "scheduled";
        break;
      case "done":
        matchesTab = apt.status === "completed";
        break;
      case "pending":
        matchesTab = apt.status === "pending-accept";
        break;
      case "all":
        matchesTab = true;
        break;
    }
    const matchesStage =
      stageFilter === "all" ||
      apt.currentStageId === stageFilter ||
      (apt.statusLabel && apt.statusLabel.toLowerCase() === stageFilter.toLowerCase()) ||
      apt.status === stageFilter;

    const effectiveProcessId = (() => {
      // 1. If appointment's currentStageId belongs to any known appointment process, that process is authoritative
      if (apt.currentStageId || apt.stageId) {
        const sid = (apt.currentStageId || apt.stageId || "").trim().toLowerCase();
        for (const p of appointmentProcesses) {
          if (p.stages?.some((s) => s.id.toLowerCase() === sid)) {
            return p.id;
          }
        }
      }
      // 2. Otherwise match by apt.processId
      if (apt.processId) {
        const found = appointmentProcesses.find(
          (p) => p.id === apt.processId || p.name.toLowerCase() === apt.processId?.toLowerCase()
        );
        return found ? found.id : apt.processId;
      }
      return "";
    })();

    const matchesProcess =
      selectedProcessFilter === "all" ||
      effectiveProcessId === appointmentProcess.id ||
      effectiveProcessId === selectedProcessFilter ||
      (!effectiveProcessId && (!selectedProcessFilter || selectedProcessFilter === appointmentProcesses[0]?.id));

    return matchesSearch && matchesEmployee && matchesTab && matchesStage && matchesProcess;
  });

  const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentDate);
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

  const getStatusColor = (status: Appointment["status"]) => {
    switch (status) {
      case "scheduled":
        return "bg-primary-100 text-primary-fg-700 border-primary-200";
      case "completed":
        return "bg-accent-green-100 text-accent-green-fg-700 border-accent-green-200";
      case "cancelled":
        return "bg-danger-100 text-danger-fg-700 border-danger-200";
      case "no-show":
        return "bg-accent-orange-100 text-accent-orange-fg-700 border-accent-orange-200";
      default:
        return "bg-surface-muted-alt text-fg-secondary-alt border-line-alt";
    }
  };

  const getStatusIcon = (status: Appointment["status"]) => {
    switch (status) {
      case "scheduled":
        return <Clock className="w-3 h-3" />;
      case "completed":
        return <CheckCircle className="w-3 h-3" />;
      case "cancelled":
        return <XCircle className="w-3 h-3" />;
      case "no-show":
        return <AlertCircle className="w-3 h-3" />;
    }
  };

  const statsSource = devUserRole === "provider"
    ? appointments.filter((a) => a.employeeId === currentProviderUser.id)
    : appointments;

  const stats = {
    total: statsSource.length,
    scheduled: statsSource.filter((a) => a.status === "scheduled").length,
    completed: statsSource.filter((a) => a.status === "completed").length,
    cancelled: statsSource.filter((a) => a.status === "cancelled").length,
  };

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7">
        <PageHeader
          title={isProcessFixed && appointmentProcess.name ? appointmentProcess.name : "Appointments"}
          subtitle={isProcessFixed && appointmentProcess.name ? `Schedule and manage ${appointmentProcess.name}` : "Schedule and manage appointments with your clients"}
          badge={
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary-50 text-brand-fg border border-primary-200/60">
              Schedule
            </span>
          }
        >
          <div className="flex items-center gap-2">
            <HowItWorksButton label="How Appointments Works" onClick={() => setShowHelp(true)} />
          </div>
        </PageHeader>

        {!hasAppointmentAutomation(selectedProcessFilter) && (
          <div className="flex items-center justify-between px-4 py-2.5 bg-warning-50/90 border border-warning-200/90 rounded-xl text-xs font-medium text-warning-fg-800 shadow-2xs">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-warning-500 animate-pulse" />
              Automated Appointment Booking is locked — please build the automation first in Automation to enable booking appointments and stage workflows.
            </span>
            <Link to="/automation" className="text-primary-fg-600 hover:underline font-semibold text-xs ml-2">
              Build automation &rarr;
            </Link>
          </div>
        )}

        {/* Unified Search & Controls Toolbar powered by PageTopBar */}
        <PageTopBar
          leftElement={
            <div className="flex items-center gap-1.5">
              {/* Specific Appointment Process Selector / Fixed Badge */}
              <div className="relative shrink-0">
                {isProcessFixed ? (
                  <div
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-subtle border border-line-alt rounded-lg text-xs font-semibold text-fg-soft-alt2 select-none cursor-default"
                    style={{ fontFamily: 'Outfit, sans-serif' }}
                    title={`Fixed workflow: ${appointmentProcess.name}`}
                  >
                    <span className="truncate max-w-[160px] font-semibold text-fg-soft-alt2">
                      {appointmentProcess.name}
                    </span>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowProcessesDropdown(!showProcessesDropdown)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-subtle hover:bg-surface-muted-alt border border-line-alt rounded-lg text-xs font-medium text-fg-secondary-alt transition-colors cursor-pointer"
                      style={{ fontFamily: 'Outfit, sans-serif' }}
                      title="Select Appointment Process"
                    >
                      <span className="truncate max-w-[160px] font-semibold text-fg-soft-alt2">
                        {appointmentProcesses.find((p) => p.id === selectedProcessFilter)?.name || appointmentProcesses[0]?.name || "Appointment Flow"}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt shrink-0" />
                    </button>

                    {showProcessesDropdown && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setShowProcessesDropdown(false)}
                        />
                        <div className="absolute top-full left-0 mt-1.5 w-64 bg-surface border border-line-alt rounded-xl shadow-xl z-50 py-1.5 overflow-hidden">
                          {appointmentProcesses.map((proc) => (
                            <button
                              key={proc.id}
                              type="button"
                              onClick={() => {
                                setSelectedProcessFilter(proc.id);
                                setStageFilter("all");
                                setShowProcessesDropdown(false);
                              }}
                              className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${
                                selectedProcessFilter === proc.id ? "bg-primary-50/80 text-primary-fg-600 font-semibold" : "text-fg-secondary-alt hover:bg-surface-subtle"
                              }`}
                              style={{ fontFamily: 'Outfit, sans-serif' }}
                            >
                              <span className="truncate">{proc.name}</span>
                              {selectedProcessFilter === proc.id && (
                                <Check className="w-3.5 h-3.5 text-primary-fg-600 shrink-0 ml-2" />
                              )}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          }
          modes={[
            { id: "list", label: "List", icon: <List className="w-3.5 h-3.5" /> },
            { id: "calendar", label: "Calendar", icon: <CalendarIcon className="w-3.5 h-3.5" /> },
            { id: "availability", label: "Availability", icon: <CalendarClock className="w-3.5 h-3.5" /> },
          ]}
          activeMode={view}
          onModeChange={(m) => setView(m as typeof view)}
          searchQuery={view !== "availability" ? searchQuery : ""}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search appointments (client, email, notes)..."
          filterPresets={[
            {
              id: "all",
              label: "All",
              count: statsSource.length,
              isActive: stageFilter === "all",
              onClick: () => { setStageFilter("all"); setListViewTab("all"); },
            },
            ...appointmentProcess.stages.map((stg) => ({
              id: stg.id,
              label: stg.name,
              count: statsSource.filter((a) => a.currentStageId === stg.id || a.status === stg.systemCategory).length,
              isActive: stageFilter === stg.id,
              onClick: () => { setStageFilter(stg.id); },
            })),
          ]}
          filterFields={[
            ...(devUserRole !== "provider"
              ? [
                  {
                    id: "provider",
                    label: "Provider",
                    type: "select" as const,
                    options: [
                      { label: "All Providers", value: "all" },
                      ...employees.map((emp) => ({ label: emp.name, value: String(emp.id) })),
                    ],
                    value: String(selectedEmployee),
                    onChange: (v: string) => setSelectedEmployee(v === "all" ? "all" : Number(v)),
                  },
                ]
              : []),
          ]}
          onImport={() => setShowImportModal(true)}
          onExport={() => setShowExportModal(true)}
          primaryAction={{
            label: "Book Appointment",
            onClick: () => {
              if (!hasAppointmentAutomation(selectedProcessFilter)) {
                toast.error("Please build an automation first before booking appointments. Navigate to Automation to configure workflow rules.");
                navigate("/automation");
                return;
              }
              resetBookingWorkflow();
              setShowAddModal(true);
            },
          }}
          afterPrimaryAction={
            <WorkflowGearDropdown
              entityType="appointment"
              processId={selectedProcessFilter || appointmentProcess.id}
              processName={appointmentProcess.name}
              buttonClassName="p-2 h-[36px] w-[36px] flex items-center justify-center rounded-lg text-fg-muted-alt hover:text-fg-alt hover:bg-surface-muted-alt border border-border bg-surface transition-colors shrink-0 cursor-pointer shadow-2xs"
            />
          }
        />

        {/* Import Appointments Drawer */}
        {showImportModal && (
          <>
            <div
              className="fixed inset-0 bg-scrim/30 z-40 animate-fade-in"
              onClick={() => {
                setShowImportModal(false);
                setSelectedImportFile(null);
                setImportMethod("csv");
              }}
            />

            <div data-drawer-panel className="fixed right-0 top-0 h-full w-[540px] max-w-full bg-surface z-50 shadow-2xl flex flex-col animate-slide-in-right">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-line-subtle-alt">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-fg-600 flex items-center justify-center shrink-0">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-fg-alt leading-tight">Import Appointments</h2>
                    <p className="text-xs text-fg-muted-alt mt-0.5">Bulk CSV onboarding, webhooks, or integration sync</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowImportModal(false);
                    setSelectedImportFile(null);
                    setImportMethod("csv");
                  }}
                  className="w-7 h-7 rounded-full bg-danger-500-alt hover:bg-danger-600-alt flex items-center justify-center text-fg-on-emphasis transition-colors shadow-xs cursor-pointer"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {/* CSV / Webhook / Integration Pill Switcher */}
                <div className="inline-flex items-center p-1 bg-surface-muted rounded-full">
                  <button
                    type="button"
                    onClick={() => setImportMethod("csv")}
                    className={`rounded-full px-4 py-1.5 text-xs flex items-center gap-2 transition-all cursor-pointer ${
                      importMethod === "csv"
                        ? "bg-surface text-fg-soft shadow-xs border border-line/60 font-semibold"
                        : "text-fg-muted hover:text-fg-soft font-medium"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMethod("webhook")}
                    className={`rounded-full px-4 py-1.5 text-xs flex items-center gap-2 transition-all cursor-pointer ${
                      importMethod === "webhook"
                        ? "bg-surface text-fg-soft shadow-xs border border-line/60 font-semibold"
                        : "text-fg-muted hover:text-fg-soft font-medium"
                    }`}
                  >
                    <Webhook className="w-3.5 h-3.5" />
                    Webhook
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMethod("integration")}
                    className={`rounded-full px-4 py-1.5 text-xs flex items-center gap-2 transition-all cursor-pointer ${
                      importMethod === "integration"
                        ? "bg-surface text-fg-soft shadow-xs border border-line/60 font-semibold"
                        : "text-fg-muted hover:text-fg-soft font-medium"
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Integration
                  </button>
                </div>

                {/* CSV Tab */}
                {importMethod === "csv" && (
                  <div className="space-y-4">
                    <p className="text-xs text-fg-muted leading-relaxed">
                      Upload a CSV file to import appointments. Make sure your file follows the correct format.
                    </p>

                    <div className="p-4 bg-primary-50/50 border border-primary-100 rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-fg">Need a template?</p>
                        <p className="text-xs text-fg-muted mt-0.5">Download our sample CSV file</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={handleDownloadAppointmentTemplate} className="gap-1.5 bg-surface shadow-xs">
                        <Download className="w-3.5 h-3.5" />
                        Template
                      </Button>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-fg-secondary uppercase tracking-wider mb-2">
                        Upload CSV File
                      </label>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingImport(true);
                        }}
                        onDragLeave={() => setIsDraggingImport(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDraggingImport(false);
                          const file = e.dataTransfer.files?.[0];
                          if (file && file.name.endsWith(".csv")) {
                            setSelectedImportFile(file);
                          } else {
                            toast.error("Please drop a .csv file");
                          }
                        }}
                        className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
                          isDraggingImport
                            ? "border-primary-500 bg-primary-50/20"
                            : "border-line bg-surface-subtle/50 hover:bg-surface-subtle"
                        }`}
                      >
                        <input
                          type="file"
                          accept=".csv"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) setSelectedImportFile(file);
                          }}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          id="apt-csv-upload"
                        />
                        <div className="flex flex-col items-center gap-2">
                          <div className="w-10 h-10 rounded-full bg-surface-muted flex items-center justify-center text-fg-muted">
                            <Upload className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-fg-secondary">
                              <label htmlFor="apt-csv-upload" className="text-primary-fg-600 font-semibold cursor-pointer hover:underline">
                                Click to upload
                              </label>{" "}
                              or drag and drop
                            </p>
                            <p className="text-xs text-fg-subtle mt-1">CSV files only</p>
                          </div>
                        </div>
                      </div>
                      {selectedImportFile && (
                        <div className="mt-3 p-3 bg-surface-subtle border border-line rounded-xl flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-primary-fg-600" />
                            <span className="text-xs font-medium text-fg-soft">{selectedImportFile.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedImportFile(null)}
                            className="text-fg-subtle hover:text-danger-fg-500 transition-colors p-1"
                            title="Remove file"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Webhook Tab */}
                {importMethod === "webhook" && (
                  <div className="space-y-4">
                    <p className="text-xs text-fg-tertiary leading-relaxed">
                      Send POST requests with booking details to this endpoint to automatically create appointments.
                    </p>

                    <div className="p-4 rounded-xl border border-line bg-surface-subtle/70 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-fg-soft">Endpoint URL</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(aptWebhookEndpoint);
                            setCopiedAptWebhook(true);
                            setTimeout(() => setCopiedAptWebhook(false), 2000);
                            toast.success("Copied webhook URL");
                          }}
                          className="text-xs font-medium text-fg-secondary hover:text-fg flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-surface cursor-pointer"
                        >
                          {copiedAptWebhook ? <Check className="w-3.5 h-3.5 text-success-fg-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedAptWebhook ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                      <div className="p-2.5 bg-surface border border-line rounded-lg text-xs font-mono text-fg-secondary break-all select-all">
                        {aptWebhookEndpoint}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-line bg-surface space-y-2">
                      <span className="text-xs font-semibold text-fg-secondary">Sample Payload</span>
                      <pre className="p-3 bg-emphasis text-fg-on-emphasis-muted rounded-lg text-[11px] font-mono overflow-x-auto">
{`{
  "clientName": "Jane Doe",
  "clientPhone": "+447911123456",
  "service": "Initial Consultation",
  "date": "2026-11-15",
  "time": "10:00 AM"
}`}
                      </pre>
                    </div>
                  </div>
                )}

                {/* Integration Tab */}
                {importMethod === "integration" && (
                  <ImportIntegrationsTab
                    entityType="appointments"
                    onSynced={() => setAppointments(appointmentService.getAppointments() as any)}
                  />
                )}
              </div>

              {/* Footer */}
              <div className="border-t border-line-subtle-alt px-6 py-4 bg-surface-subtle/50 flex items-center justify-end gap-3">
                {importMethod === "csv" ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowImportModal(false);
                        setSelectedImportFile(null);
                        setImportMethod("csv");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button variant="primary" onClick={handleImportAppointmentsCSV}>
                      Import
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowImportModal(false);
                      setSelectedImportFile(null);
                      setImportMethod("csv");
                    }}
                  >
                    Close
                  </Button>
                )}
              </div>
            </div>
          </>
        )}

        {/* Unified DataExportModal */}
        <DataExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          title="Export Appointments"
          subtitle="Export scheduled, completed, and pending appointments with custom filters"
          data={appointments}
          filenamePrefix="appointments"
          dateFieldKey="date"
          dateLabel="Appointment Date"
          statusFieldKey="status"
          statusLabel="Appointment Status"
          statusOptions={[
            { label: "Scheduled", value: "scheduled" },
            { label: "Completed", value: "completed" },
            { label: "Cancelled", value: "cancelled" },
            { label: "No-Show", value: "no-show" },
            { label: "Pending Accept", value: "pending-accept" },
          ]}
          allFields={[
            { key: "id", label: "Appointment ID", getValue: (a) => `apt-${a.id}` },
            { key: "clientName", label: "Client Name", getValue: (a) => a.clientName },
            { key: "clientEmail", label: "Client Email", getValue: (a) => a.clientEmail || "" },
            { key: "clientPhone", label: "Client Phone", getValue: (a) => a.clientPhone || "" },
            { key: "date", label: "Date", getValue: (a) => a.date },
            { key: "time", label: "Time", getValue: (a) => a.time },
            { key: "duration", label: "Duration (mins)", getValue: (a) => a.duration || 30 },
            { key: "status", label: "Status", getValue: (a) => a.status },
            { key: "title", label: "Title / Service", getValue: (a) => a.title || a.serviceName || services.find((s) => s.id === a.serviceId)?.name || "" },
            { key: "employeeName", label: "Provider / Specialist", getValue: (a) => a.employeeName || employees.find((e) => String(e.id) === String(a.employeeId))?.name || "" },
            { key: "location", label: "Location", getValue: (a) => a.location || "" },
            { key: "notes", label: "Notes", getValue: (a) => a.notes || "" },
          ]}
        />

        {/* Calendar View */}
        {view === "calendar" && (
          <AppointmentCalendarView
            currentDate={currentDate}
            setCurrentDate={setCurrentDate}
            selectedCalendarDate={selectedCalendarDate}
            setSelectedCalendarDate={setSelectedCalendarDate}
            appointments={appointments}
            getAppointmentsForDate={getAppointmentsForDate}
            employees={employees}
            services={services}
            openBookingDrawerForReschedule={openBookingDrawerForReschedule}
            onSelectAppointment={(apt) => {
              setSelectedAppointmentForDrawer(apt);
              setDetailInitialTab("overview");
              setDetailOpenScribe(false);
              setIsDetailDrawerOpen(true);
            }}
            onOpenAiNote={(apt) => {
              setSelectedAppointmentForDrawer(apt);
              setDetailInitialTab("session-notes");
              setDetailOpenScribe(true);
              setIsDetailDrawerOpen(true);
            }}
            onJoinCall={(apt) => {
              setJoinPopupAppt(apt);
            }}
            onBookForDate={(dateStr) => {
              if (!hasAppointmentAutomation(selectedProcessFilter && selectedProcessFilter !== "all" ? selectedProcessFilter : undefined)) {
                toast.error("Please build an automation first before booking appointments. Navigate to Automation to configure workflow rules.");
                navigate("/automation");
                return;
              }
              resetBookingWorkflow();
              setSelectedDate(dateStr);
              setShowAddModal(true);
            }}
            formatDate={formatDate}
          />
        )}
        {/* List View (TableComponent) */}
        {view === "list" && (
          <div className="space-y-4">
            {/* TableComponent with sharp edges */}
            <TableComponent
              data={filteredAppointments}
              columns={[
                {
                  header: "Appointment ID",
                  accessorKey: "id",
                  align: "left",
                  width: 140,
                  render: (apt) => {
                    const formattedId = `APT-${String(apt.id).padStart(4, "0")}`;
                    return (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedAppointmentForDrawer(apt);
                          setIsDetailDrawerOpen(true);
                        }}
                        className="font-mono text-xs font-semibold text-brand-fg hover:text-primary-fg-700-alt hover:underline cursor-pointer tracking-tight"
                        style={{ fontFamily: "JetBrains Mono, monospace" }}
                        title="Open appointment details"
                      >
                        {formattedId}
                      </button>
                    );
                  },
                },
                {
                  header: "Title",
                  accessorKey: "title",
                  align: "left",
                  minWidth: 180,
                  render: (apt) => {
                    const clientName = apt.clientName || "Client";
                    const dateStr = apt.date || (apt.createdAt ? apt.createdAt.slice(0, 10) : "2026-10-15");
                    const titleStr = `${clientName}_Appointment_${dateStr}`;
                    return (
                      <span
                        className="font-medium text-xs text-fg-soft"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                        title={titleStr}
                      >
                        {titleStr}
                      </span>
                    );
                  },
                },
                {
                  header: "Stages",
                  accessorKey: "currentStageId",
                  align: "left",
                  minWidth: 160,
                  render: (apt) => {
                    const aptProc = appointmentProcesses.find((p) => p.id === apt.processId || p.name === apt.processId) || appointmentProcess;
                    const stages = aptProc.stages && aptProc.stages.length > 0 ? aptProc.stages : appointmentWorkflowStages;
                    const stageKey = (apt.currentStageId || apt.stageId || "").trim();
                    const matchedStage = stageKey
                      ? stages.find(
                          (s) =>
                            s.id.toLowerCase() === stageKey.toLowerCase() ||
                            s.name.toLowerCase() === stageKey.toLowerCase() ||
                            (apt.statusLabel && s.name.toLowerCase() === apt.statusLabel.toLowerCase())
                        )
                      : (stages.find((s) => apt.statusLabel && s.name.toLowerCase() === apt.statusLabel.toLowerCase()) || stages[0]);
                    const activeIdx = matchedStage ? stages.findIndex((s) => s.id === matchedStage.id) : -1;

                    if (!matchedStage || activeIdx === -1) {
                      return (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-warning-50 text-warning-fg-700 border border-warning-200/80 tracking-tight"
                            title="No stage marked — please build the automation first"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse" />
                            Please build the automation first
                          </span>
                        </div>
                      );
                    }

                    const isCurrentSuccess = matchedStage && (matchedStage.systemCategory === "completed" || matchedStage.systemCategory === "won" || matchedStage.name.toLowerCase().includes("completed") || matchedStage.name.toLowerCase().includes("won"));
                    const isCurrentLost = matchedStage && (matchedStage.isFinalStage || matchedStage.isFinal || matchedStage.systemCategory === "cancelled" || matchedStage.systemCategory === "lost" || matchedStage.name.toLowerCase().includes("cancel") || matchedStage.name.toLowerCase().includes("lost") || matchedStage.name.toLowerCase().includes("no-show"));
                    const isCurrentFinal = Boolean(isCurrentSuccess || isCurrentLost || matchedStage?.isFinalStage || matchedStage?.isFinal);

                    const lightenHex = (hex: string, percent: number = 75): string => {
                      if (!hex || typeof hex !== "string") return "#F1F5F9";
                      let c = hex.replace("#", "").trim();
                      if (c.length === 3) c = c.split("").map((ch) => ch + ch).join("");
                      const num = parseInt(c, 16);
                      if (isNaN(num)) return hex;
                      const factor = percent / 100;
                      const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 255) + (255 - ((num >> 16) & 255)) * factor)));
                      const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 255) + (255 - ((num >> 8) & 255)) * factor)));
                      const b = Math.max(0, Math.min(255, Math.round((num & 255) + (255 - (num & 255)) * factor)));
                      return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
                    };

                    return (
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <SegmentedStageBar
                          stages={stages}
                          currentStageName={matchedStage?.name || apt.status}
                          currentStageId={matchedStage?.id || apt.currentStageId}
                          onStageSelect={(stg) => handleQuickStageChange(apt, stg)}
                        />
                      </div>
                    );
                  },
                },
                {
                  header: "Client",
                  accessorKey: "clientName",
                  align: "left",
                  minWidth: 160,
                  render: (apt) => (
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAppointmentForDrawer(apt);
                        setIsDetailDrawerOpen(true);
                      }}
                      className="font-medium text-xs text-fg cursor-pointer hover:text-primary-fg-600 hover:underline"
                      style={{ fontFamily: "DM Sans, sans-serif" }}
                    >
                      {apt.clientName}
                    </span>
                  ),
                },
                {
                  header: "Date",
                  accessorKey: "date",
                  align: "left",
                  width: 130,
                  render: (apt) => {
                    let dateText = apt.date || "—";
                    try {
                      if (apt.date) {
                        const d = new Date(apt.date.includes("T") ? apt.date : `${apt.date}T00:00:00`);
                        if (!isNaN(d.getTime())) {
                          dateText = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                        }
                      }
                    } catch {
                      // ignore
                    }
                    return (
                      <span className="text-xs text-fg-soft font-medium" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        {dateText}
                      </span>
                    );
                  },
                },
                {
                  header: "Time",
                  accessorKey: "time",
                  align: "left",
                  width: 125,
                  render: (apt) => (
                    <span className="text-xs text-fg-tertiary tabular-nums" style={{ fontFamily: "DM Sans, sans-serif" }}>
                      {apt.time ? `${apt.time} (${apt.duration || 60}m)` : "—"}
                    </span>
                  ),
                },
                {
                  header: "Provider",
                  accessorKey: "employeeId",
                  align: "left",
                  width: 150,
                  render: (apt) => {
                    const emp = employees.find((e) => String(e.id) === String(apt.employeeId));
                    return (
                      <span className="text-xs text-fg-secondary font-medium truncate">
                        {emp?.name || "Unassigned"}
                      </span>
                    );
                  },
                },
                {
                  header: "Service",
                  accessorKey: "serviceId",
                  align: "left",
                  minWidth: 150,
                  render: (apt) => {
                    const svc = services.find((s) => s.id === apt.serviceId);
                    return (
                      <span className="text-xs font-semibold text-fg-soft truncate">
                        {svc?.name || apt.title || "Consultation"}
                      </span>
                    );
                  },
                },
                {
                  header: "Mode & Link",
                  accessorKey: "sessionType",
                  align: "left",
                  minWidth: 150,
                  render: (apt) => {
                    const online = isOnlineAppointment(apt);
                    return online ? (
                      <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setJoinPopupAppt(apt)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-primary-50 text-primary-fg-700 border border-primary-200/80 hover:bg-primary-100 hover:border-primary-300 transition-colors cursor-pointer"
                          title="Open teleconsultation join popup"
                        >
                          <Video className="w-3 h-3" />
                          <span>{getMeetingProviderLabel(apt.meetingProvider)}</span>
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface-muted text-fg-tertiary">
                        <Building2 className="w-3 h-3" />
                        <span>{apt.roomNumber ? `Room ${apt.roomNumber}` : apt.location || "In-Person"}</span>
                      </span>
                    );
                  },
                },
                {
                  header: "Activity",
                  accessorKey: "activity",
                  align: "left",
                  minWidth: 260,
                  render: (apt) => {
                    const emp = employees.find((e) => String(e.id) === String(apt.employeeId));
                    return (
                      <TableActivityCell
                        clientId={apt.clientId}
                        appointmentId={apt.id}
                        defaultAssignee={emp?.name}
                        onOpenActivity={() => {
                          setSelectedAppointmentForDrawer(apt);
                          setDetailInitialTab("overview");
                          setIsDetailDrawerOpen(true);
                        }}
                      />
                    );
                  },
                },
              ]}
                getRowId={(apt) => apt.id}
                onRowClick={(apt) => {
                  setSelectedAppointmentForDrawer(apt);
                  setIsDetailDrawerOpen(true);
                }}
                emptyMessage="No appointments found. Adjust your filters or book a new appointment."
                tableId="appointments-master-table"
                rowActions={[
                  {
                    label: "Join Call",
                    icon: <Video className="w-3.5 h-3.5 text-primary-fg-600" />,
                    hidden: (apt) => !isOnlineAppointment(apt) || !apt.meetingUrl,
                    onClick: (apt) => {
                      setJoinPopupAppt(apt);
                    },
                  },
                  {
                    label: "View Details",
                    icon: <CalendarIcon className="w-3.5 h-3.5 text-primary-fg-600" />,
                    onClick: (apt) => {
                      setSelectedAppointmentForDrawer(apt);
                      setIsDetailDrawerOpen(true);
                    },
                  },
                  {
                    label: "Edit Details",
                    icon: <Edit className="w-3.5 h-3.5 text-accent-indigo-fg-600" />,
                    onClick: (apt) => {
                      setSelectedAppointmentForDrawer(apt);
                      setIsDetailDrawerOpen(true);
                    },
                  },
                  {
                    label: "Reschedule",
                    icon: <Clock className="w-3.5 h-3.5 text-warning-fg-600" />,
                    onClick: (apt) => openBookingDrawerForReschedule(apt),
                  },
                  {
                    label: "Mark as Complete",
                    icon: <CheckCircle className="w-3.5 h-3.5 text-success-fg-600" />,
                    hidden: (apt) => apt.status === "completed",
                    onClick: (apt) => {
                      try {
                        appointmentService.completeAppointment(apt.id);
                        setAppointments(appointmentService.getAppointments() as any);
                        setStoreTick((t) => t + 1);
                        toast.success("Appointment marked as completed");
                      } catch (e) {
                        console.warn(e);
                      }
                    },
                  },
                  {
                    label: "No Show",
                    icon: <UserX className="w-3.5 h-3.5 text-fg-tertiary" />,
                    hidden: (apt) => apt.status === "no-show" || (apt.status as any) === "no_show" || apt.status === "cancelled",
                    onClick: (apt) => {
                      try {
                        appointmentService.markNoShow(apt.id);
                        setAppointments(appointmentService.getAppointments() as any);
                        setStoreTick((t) => t + 1);
                        toast.success("Appointment marked as No Show");
                      } catch (e) {
                        console.warn(e);
                      }
                    },
                  },
                  {
                    label: "Cancel / Delete",
                    icon: <Trash2 className="w-3.5 h-3.5 text-accent-rose-fg-600" />,
                    isDanger: true,
                    onClick: (apt) => {
                      try {
                        appointmentService.cancelAppointment(apt.id, "Cancelled by user");
                        setAppointments(appointmentService.getAppointments() as any);
                        toast.success("Appointment cancelled & invoice voided if unpaid");
                      } catch (e) {
                        console.warn(e);
                      }
                    },
                  },
                ]}
              />
          </div>
        )}

        {/* Availability & Days Off View */}
        {view === "availability" && (
          <TeamAvailabilityTab
            employees={employees}
            selectedUserId={selectedUserId}
            onSelectUser={setSelectedUserId}
            selectedLocationId={selectedLocationId}
            onSelectLocation={setSelectedLocationId}
            activeTab={availabilitySubTab}
            onTabChange={setAvailabilitySubTab}
          />
        )}
      </div>


      {/* Schedule Appointment Drawer */}
      <ScheduleAppointmentDrawer
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          resetBookingWorkflow();
        }}
        mode={drawerMode}
        values={{
          bookingType,
          title: bookingTitle,
          description: bookingDescription,
          note: bookingNote,
          tags: bookingTags,
          processId: bookingProcessId,
          stageId: bookingStageId,
          date: selectedDate,
          startHour: bookingStartHour,
          startMinute: bookingStartMinute,
          sessionType: sessionType,
          meetingProvider,
          meetingUrl,
          meetingId,
          meetingPasscode,
          paymentRequirement,
          markPaidNow,
          client: selectedClient,
          provider: selectedProvider,
          serviceId: bookingServiceId,
          generateInvoice: bookingGenerateInvoice,
          lineItems: bookingLineItems,
          discountAmount: bookingDiscountAmount,
          location: bookingLocation,
          source: bookingSource,
        }}
        onChange={(patch) => {
          if (patch.bookingType !== undefined) setBookingType(patch.bookingType);
          if (patch.title !== undefined) setBookingTitle(patch.title);
          if (patch.description !== undefined) setBookingDescription(patch.description);
          if (patch.note !== undefined) setBookingNote(patch.note);
          if (patch.tags !== undefined) setBookingTags(patch.tags);
          if (patch.processId !== undefined) setBookingProcessId(patch.processId);
          if (patch.stageId !== undefined) setBookingStageId(patch.stageId);
          if (patch.date !== undefined) setSelectedDate(patch.date);
          if (patch.startHour !== undefined) setBookingStartHour(patch.startHour);
          if (patch.startMinute !== undefined) setBookingStartMinute(patch.startMinute);
          if (patch.sessionType !== undefined) setSessionType(patch.sessionType);
          if (patch.meetingProvider !== undefined) setMeetingProvider(patch.meetingProvider);
          if (patch.meetingUrl !== undefined) setMeetingUrl(patch.meetingUrl);
          if (patch.meetingId !== undefined) setMeetingId(patch.meetingId);
          if (patch.meetingPasscode !== undefined) setMeetingPasscode(patch.meetingPasscode);
          if (patch.paymentRequirement !== undefined) setPaymentRequirement(patch.paymentRequirement);
          if (patch.markPaidNow !== undefined) setMarkPaidNow(patch.markPaidNow);
          if (patch.location !== undefined) setBookingLocation(patch.location);
          if (patch.client !== undefined) setSelectedClient(patch.client);
          if (patch.provider !== undefined) setSelectedProvider(patch.provider as any);
          if (patch.serviceId !== undefined) setBookingServiceId(patch.serviceId);
          if (patch.generateInvoice !== undefined) setBookingGenerateInvoice(patch.generateInvoice);
          if (patch.lineItems !== undefined) setBookingLineItems(patch.lineItems);
          if (patch.discountAmount !== undefined) setBookingDiscountAmount(patch.discountAmount);
          if (patch.source !== undefined) setBookingSource(patch.source);
        }}
        onSave={handleBookingComplete}
        employees={employees}
        clients={clients}
        processStages={dynamicProcessStages}
        customFields={appointmentCustomFields}
        visibleCustomFieldKeys={apptVisibleFieldKeys}
        customFieldValues={customFieldValues}
        onCustomFieldChange={(key, val) => setCustomFieldValues((prev) => ({ ...prev, [key]: val }))}
        onOpenSelectFields={() => setApptSelectFieldsOpen(true)}
        onOpenCreateField={() => setApptCreateFieldOpen(true)}
      />

      {/* Appointment Select Fields Modal */}
      {apptSelectFieldsOpen && (
        <SelectFieldsModal
          initiallySelected={apptVisibleFieldKeys}
          onlyModules={["appointment"]}
          onClose={() => setApptSelectFieldsOpen(false)}
          onApply={keys => setApptVisibleFieldKeys(keys)}
        />
      )}

      {/* Appointment Create Field Modal */}
      {apptCreateFieldOpen && (
        <CreateFieldModal
          lockModule="appointment"
          onClose={() => setApptCreateFieldOpen(false)}
          onCreated={field => {
            setApptVisibleFieldKeys(prev => [...prev, field.key]);
          }}
        />
      )}

      {/* Appointment Detail Drawer */}
      <AppointmentDetailDrawer
        isOpen={isDetailDrawerOpen && Boolean(selectedAppointmentForDrawer)}
        initialTab={detailInitialTab}
        openScribeOnOpen={detailOpenScribe}
        onClose={() => {
          setIsDetailDrawerOpen(false);
          setSelectedAppointmentForDrawer(null);
          setDetailInitialTab("overview");
          setDetailOpenScribe(false);
        }}
        appointment={
          selectedAppointmentForDrawer
            ? appointments.find((a) => String(a.id) === String(selectedAppointmentForDrawer.id)) || selectedAppointmentForDrawer
            : null
        }
        onUpdateAppointment={(updated) => {
          setAppointments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          setSelectedAppointmentForDrawer(updated);
        }}
        onReschedule={(apt) => {
          setIsDetailDrawerOpen(false);
          openBookingDrawerForReschedule(apt);
        }}
        onMarkComplete={(id) => {
          try {
            const completed = appointmentService.completeAppointment(id);
            setAppointments(appointmentService.getAppointments() as any);
            if (selectedAppointmentForDrawer && selectedAppointmentForDrawer.id === id) {
              setSelectedAppointmentForDrawer(completed);
            }
          } catch (e) {
            console.warn(e);
          }
        }}
        onMarkNoShow={(id) => {
          try {
            const noShow = appointmentService.markNoShow(id);
            setAppointments(appointmentService.getAppointments() as any);
            if (selectedAppointmentForDrawer && selectedAppointmentForDrawer.id === id) {
              setSelectedAppointmentForDrawer(noShow);
            }
          } catch (e) {
            console.warn(e);
          }
        }}
        onDelete={(id) => {
          try {
            appointmentService.cancelAppointment(id, "Cancelled from drawer");
            setAppointments(appointmentService.getAppointments() as any);
            setIsDetailDrawerOpen(false);
            setSelectedAppointmentForDrawer(null);
            toast.success("Appointment cancelled & invoice voided if unpaid");
          } catch (e) {
            console.warn(e);
          }
        }}
        employees={employees}
        services={services}
      />

      <HowItWorksModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How Appointments Works"
        summary="Appointments shows every upcoming, completed, and cancelled visit across your team. Switch between list and calendar views, and book new appointments in a few clicks."
        bullets={[
          "View appointments by provider or across the whole org",
          "Filter by status (Upcoming / Done / Pending)",
          "Book a new appointment via a guided 4-step flow",
          "Reschedule or cancel directly from a card",
        ]}
        guideUrl="/guide/appointments"
      />

      {/* Ambient AI Scribe Consultation Drawer */}
      <NewConsultationDrawer
        isOpen={showScribeModal}
        onClose={() => {
          setShowScribeModal(false);
          setScribeTargetAppt(null);
        }}
        initialClientId={scribeTargetAppt?.clientId ? String(scribeTargetAppt.clientId) : undefined}
        initialClientName={scribeTargetAppt?.clientName}
        initialEntityType="appointment"
        initialRecordId={scribeTargetAppt ? String(scribeTargetAppt.id) : undefined}
        initialAppointmentId={scribeTargetAppt ? String(scribeTargetAppt.id) : undefined}
        initialAppointmentDate={scribeTargetAppt?.date}
        initialAttendeeId={scribeTargetAppt?.employeeId ? String(scribeTargetAppt.employeeId) : undefined}
        initialAttendeeName={scribeTargetAppt?.employeeName}
        initialProcessId={scribeTargetAppt?.processId}
        zIndex={600}
        onSessionCreated={(session) => {
          setShowScribeModal(false);
          setScribeTargetAppt(null);
          toast.success(`AI Scribe consultation saved for ${session.clientName || "Appointment"}!`);
        }}
      />

      {/* Join Call — AI Scribe Confirm Popup */}
      <JoinTeleconsultModal
        appointment={joinPopupAppt}
        onClose={() => setJoinPopupAppt(null)}
        onConfirmJoin={(apt, withAiScribe) => {
          if (withAiScribe) {
            setScribeTargetAppt(apt as Appointment);
            setShowScribeModal(true);
          }
        }}
      />

      <RequiredFieldsModal
        isOpen={requiredFieldsModalState.isOpen}
        onClose={() => setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }))}
        clientName={requiredFieldsModalState.apt?.clientName || "Appointment"}
        clientId={String(requiredFieldsModalState.apt?.id || "")}
        processName={appointmentProcess.name}
        targetStageName={requiredFieldsModalState.targetStage?.name || ""}
        missingFields={requiredFieldsModalState.missingFields}
        allFields={getAllFields("appointment")}
        initialValues={requiredFieldsModalState.initialValues}
        onConfirm={(filledValues) => {
          if (requiredFieldsModalState.apt && requiredFieldsModalState.targetStage) {
            try {
              const currentSaved = localStorage.getItem(`mantra_appt_fields_${requiredFieldsModalState.apt.id}`);
              const existing = currentSaved ? JSON.parse(currentSaved) : {};
              localStorage.setItem(
                `mantra_appt_fields_${requiredFieldsModalState.apt.id}`,
                JSON.stringify({ ...existing, ...filledValues })
              );
            } catch {}
            executeQuickStageChange(
              requiredFieldsModalState.apt,
              requiredFieldsModalState.targetStage,
              filledValues
            );
          }
          setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }));
        }}
      />
    </div>
  );
}
