import UnlinkedBanner from "../components/payments/UnlinkedBanner";
import { ClientInsuranceCard, ClientDefaultsCards, ClientCallsTab } from "../components/client/ClientInsuranceCards";
import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  Search, Plus, X, FileText, Calendar, ChevronLeft, ChevronRight, Mail, MapPin, Clock,
  MessageSquare, MessageCircle, LogIn, ArrowRightCircle, PhoneOutgoing, PhoneIncoming, PhoneOff, Settings, CalendarClock,
  Play, ChevronDown, Download, ArrowLeft, Check, Globe, FileSpreadsheet, FileImage, UploadCloud, CheckCircle2, XCircle, Trash2, Eye, CheckCircle,
  Briefcase, ToggleLeft, ToggleRight, DollarSign, User, Wallet, CreditCard, AlertTriangle, Pencil, LayoutGrid, List, Workflow, Layers, Mic,
  GripVertical, MoreVertical, Settings as SettingsIcon, Share2, Send, Stethoscope, Video,
  Tag, ShieldCheck, UserPlus, Info, UserX, PanelRightClose, PanelRightOpen, Lock, Upload,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { Tooltip } from "../components/ui/Tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { toast } from "sonner";
import { Form, INITIAL_FORMS } from "../../data/forms";
import { loadClientSubmissions } from "../../data/submissionsStore";
import { INITIAL_FLOWS, IntakeFlow, FormFlow, FlowStep, getStoredFlows } from "../../data/intakeFlows";
import {
  useFieldRegistry,
  FieldDefinition,
  resolveVisibility,
  SectionDefinition,
  SECTION_REGISTRY_EVENT,
  LEGACY_SECTION_REGISTRY_EVENT,
  FIELD_REGISTRY_EVENT,
  isFieldMatchingOrg,
  isSectionMatchingOrg,
} from "../context/FieldRegistryContext";
import { useOrganization } from "../context/OrganizationContext";
import { getStoredCallLogs, CallLog, updateProcessCallLogFields, updateProcessCallLogStage, addProcessCallLog, PROCESS_LOGS_STORE_EVENT } from "../../lib/processLogsStore";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../lib/processFieldValidation";
import RequiredFieldsModal from "../components/deals/RequiredFieldsModal";
import CallDetailDrawer from "../components/telephony/CallDetailDrawer";
import ActivityTab from "../components/activity/ActivityTab";
import ActivitySidebarShell from "../components/activity/ActivitySidebarShell";
import ProcessDetailDrawer, { ProcessDetailHistoryFilterState } from "../components/deals/ProcessDetailDrawer";
import ScheduleAppointmentDrawer, { BookingFormValues } from "../components/appointments/ScheduleAppointmentDrawer";
import JoinTeleconsultModal from "../components/appointments/JoinTeleconsultModal";
import { appendActivity } from "../../lib/activityEngine";
import { getActivityForProcess, getActivityForClient } from "../../lib/activityLog";
import { ACTIVITY_ENGINE_EVENT } from "../../lib/activityEngine";
import { CLIENTS_STORE_EVENT, ClientProcessStage } from "../../lib/clientProcessState";
import { useClients, getStoredClients, saveStoredClients, findClientsByPhone } from "../../lib/clientsStore";
import { saveClientDocument } from "../../lib/clientDocumentsStore";
import { useAbdm } from "../../lib/abdm/useAbdm";
import AbhaSection, { ABHA_LOCKED_KEYS, useAbhaLink } from "../components/abdm/AbhaSection";
import AbhaModal from "../components/abdm/AbhaModal";
import { abdm, ABDM_CATEGORIES_EVENT, getAbdmTargetCategories, nextPatientId, type PatientPrefill } from "../../lib/abdm";
import DuplicatePhoneModal from "../components/clients/DuplicatePhoneModal";
import { useInvoices } from "../context/InvoiceContext";
import InvoiceDetailDrawer from "../components/invoices/InvoiceDetailDrawer";
import CreateInvoiceDrawer from "../components/invoices/CreateInvoiceDrawer";
import RecordPaymentModal from "../components/invoices/RecordPaymentModal";
import { ClientInvoice } from "../types/invoiceTypes";
import { invoiceService, hasInvoiceAutomation, hasAppointmentInvoiceAutomation } from "../../lib/invoiceService";
import { appointmentService, hasAppointmentAutomation, isOnlineAppointment, getMeetingProviderLabel } from "../../lib/appointmentService";
import { AUTOMATION_STORE_EVENT } from "../../lib/useAutomationStore";
import { PROCESS_STORE_EVENT, getStoredProcesses, Process } from "../../lib/useProcessStore";
import DocumentsTab from "../components/profile/DocumentsTab";
import ContactTasksTab from "../components/profile/ContactTasksTab";
import { ClientClaimsCard } from "../components/claims/ClaimsLinks";
import ClientInsuranceTab from "../components/client/ClientInsuranceTab";
import CreateClaimDrawer from "../components/claims/CreateClaimDrawer";
import { getPoliciesForClient, CLIENT_INSURANCE_CHANGED_EVENT } from "../../lib/clientInsuranceStore";
import { getStoredClaims, CLAIMS_CHANGED_EVENT } from "../../lib/claimsStore";
import InvoiceProgressBar from "../components/invoices/InvoiceProgressBar";
import { CHEVRON_PALETTE } from "../components/common/ChevronStageRibbon";
import { SegmentedStageBar } from "../components/common/SegmentedStageBar";
import { DEFAULT_ENTITY_PROCESSES } from "../../lib/useProcessStore";
import TableComponent, { TableColumn, TableRowAction } from "../components/ui/TableComponent";
import PageTopBar from "../components/layout/PageTopBar";
import { getContactCategories } from "../../lib/contactCategoriesStore";
import { Modal } from "../components/ui/Modal";
import NewConsultationDrawer from "../components/scribe/NewConsultationDrawer";
import TranscriptDetailDrawer from "../components/scribe/TranscriptDetailDrawer";
import SessionNotesPanel from "../components/clinical/SessionNotesPanel";
import {
  ScribeSession,
  getScribeSessions,
  saveScribeSession,
  deleteScribeSession,
  issuePrescriptionDocument,
  SCRIBE_EVENT,
  PRESET_SCENARIOS,
} from "../../lib/scribeSessionStore";

import DrawerShell from "../components/ui/DrawerShell";
import CPTCodeInput from "../components/ui/CPTCodeInput";
import DraggableOverviewSections, { OverviewSection } from "../components/profile/DraggableOverviewSections";
import {
  Service, EMPLOYEES as SVC_EMPLOYEES, CURRENCIES as SVC_CURRENCIES, INIT_FORM as SVC_INIT_FORM,
  getCurrencySymbol, getStoredServices, addService, onServicesChanged,
  getClientProducts, assignProductToClient, unassignProductFromClient,
} from "../../lib/servicesStore";
import { eventBus } from "../../lib/eventBus";
import { MOCK_SERVICES } from "../../lib/mockServicesData";

const HARDCODED_KEYS = new Set(["name", "contact_type", "contactType", "email", "phone", "status", "processes", "company", "role", "location", "country"]);

const CHRONO_RANK: Record<string, number> = {
  process_entry: 0,
  whatsapp: 1,
  sms: 1,
  email: 1,
  webhook_trigger: 1,
  field_update: 1,
  appointment_booked: 1,
  call: 2,
  outbound_call: 2,
  inbound_call: 2,
  failed_call: 2,
  stage_update: 3,
  stage_change: 3,
  process_completed: 4,
};

const ACTIVITY_ICON_BG: Record<string, string> = {
  process_entry: "#1F2937",
  call: "#1F2937",
  whatsapp: "#1F2937",
  sms: "#1F2937",
  email: "#1F2937",
  stage_update: "#1F2937",
  stage_change: "#1F2937",
  webhook_trigger: "#1F2937",
  appointment_booked: "#1F2937",
  field_update: "#1F2937",
  process_completed: "#1F2937",
  website_message: "#1F2937",
  website: "#1F2937",
  outbound_call: "#1F2937",
  inbound_call: "#1F2937",
  failed_call: "#1F2937",
};

const HEADING_BY_TYPE: Record<string, string> = {
  process_entry: "Process Entered",
  stage_update: "Stage Updated",
  stage_change: "Stage Changed",
  call: "Outbound Call Triggered",
  outbound_call: "Outbound Call Completed",
  inbound_call: "Inbound Call Received",
  failed_call: "Outbound Call Failed",
  whatsapp: "WhatsApp Message Triggered",
  sms: "SMS Triggered",
  email: "Email Triggered",
  webhook_trigger: "Webhook Triggered",
  field_update: "Field Updated",
  appointment_booked: "Appointment Booked",
  process_completed: "Process Completed",
  website_message: "Website Message Received",
  receptionist_checkin: "AI Receptionist Check-in",
  receptionist_onboarding_completed: "AI Receptionist Walk-in Onboarding Completed",
  process_assigned: "Process Assigned via Receptionist Rule",
  receptionist_face_enrolled: "Biometric Face Check-in Enrolled",
  receptionist_face_deleted: "Biometric Face Data Deleted",
  kiosk_checkin: "AI Receptionist Check-in",
  kiosk_onboarding_completed: "AI Receptionist Walk-in Onboarding Completed",
  kiosk_face_enrolled: "Biometric Face Check-in Enrolled",
  kiosk_face_deleted: "Biometric Face Data Deleted",
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  countryCode: string;
  countryFlag: string;
  processes: string[];
  stage: string;
  responsible?: string;
  lastContact: string;
  status: string;
  companyName?: string;
  jobPosition?: string;
  numberOfEmployees?: string;
  location?: string;
  visibleFieldKeys?: string[];
  customSections?: OverviewSection[];
  [key: string]: any;
}

// ─── Data ─────────────────────────────────────────────────────────────────────

export const initialClients: Client[] = [
  { id: "CL-001", name: "Sarah Johnson", email: "sarah.j@email.com", phone: "5551234567", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Patient Intake", "Follow-up Calls"], stage: "Insurance Verification", responsible: "John Smith", lastContact: "2024-04-10", status: "Active", companyName: "TechCorp Inc.", jobPosition: "Senior Manager", numberOfEmployees: "101-250", location: "New York, NY" },
  { id: "CL-002", name: "Michael Chen", email: "mchen@email.com", phone: "5552345678", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Patient Intake"], stage: "Initial Contact", responsible: "Sarah Johnson", lastContact: "2024-04-09", status: "Active", companyName: "Innovate Solutions", jobPosition: "Product Manager", numberOfEmployees: "51-100", location: "San Francisco, CA" },
  { id: "CL-003", name: "Emily Davis", email: "emily.d@email.com", phone: "5553456789", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Follow-up Calls", "Billing Support"], stage: "Billing Inquiry", responsible: "Michael Chen", lastContact: "2024-04-11", status: "Active", companyName: "Healthcare Plus", jobPosition: "Director of Operations", numberOfEmployees: "251-500", location: "Chicago, IL" },
  { id: "CL-004", name: "Robert Wilson", email: "rwilson@email.com", phone: "5554567890", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Appointment Scheduling"], stage: "Slot Selection", responsible: "Emily Davis", lastContact: "2024-04-08", status: "Active", location: "Houston, TX" },
  { id: "CL-005", name: "Jessica Brown", email: "jbrown@email.com", phone: "5555678901", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Patient Intake", "Insurance Verification"], stage: "Document Check", responsible: "Robert Wilson", lastContact: "2024-03-28", status: "Inactive", location: "Phoenix, AZ" },
  { id: "CL-006", name: "David Martinez", email: "d.martinez@email.com", phone: "5556789012", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Follow-up Calls"], stage: "Follow-up", responsible: "Jessica Brown", lastContact: "2024-04-12", status: "Active", location: "Los Angeles, CA" },
  { id: "CL-007", name: "Lisa Anderson", email: "l.anderson@email.com", phone: "5557890123", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Billing Support", "Follow-up Calls"], stage: "Payment Reminder", responsible: "David Martinez", lastContact: "2024-04-10", status: "Active", companyName: "MediCare Group", jobPosition: "CFO", numberOfEmployees: "501-1000", location: "Seattle, WA" },
  { id: "CL-008", name: "James Taylor", email: "jtaylor@email.com", phone: "5558901234", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Patient Intake"], stage: "Schedule Appointment", responsible: "Amanda Taylor", lastContact: "2024-04-11", status: "Active", location: "Boston, MA" },
  { id: "CL-009", name: "Amanda Clark", email: "a.clark@email.com", phone: "5559012345", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Appointment Scheduling", "Follow-up Calls"], stage: "Confirmation", responsible: "John Smith", lastContact: "2024-04-09", status: "Active", location: "Miami, FL" },
  { id: "CL-010", name: "Christopher Lee", email: "c.lee@email.com", phone: "5550123456", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Patient Intake"], stage: "Insurance Verification", responsible: "Sarah Johnson", lastContact: "2024-04-07", status: "Inactive", location: "Denver, CO" },
  { id: "CL-011", name: "Jennifer White", email: "j.white@email.com", phone: "5551234568", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Follow-up Calls", "Billing Support", "Patient Intake"], stage: "Initial Contact", responsible: "Michael Chen", lastContact: "2024-04-13", status: "Active", location: "Atlanta, GA" },
  { id: "CL-012", name: "Matthew Lewis", email: "m.lewis@email.com", phone: "5552345679", country: "US", countryCode: "+1", countryFlag: "🇺🇸", processes: ["Insurance Verification"], stage: "Approval", responsible: "Emily Davis", lastContact: "2024-04-06", status: "Active", location: "Dallas, TX" },
  { id: "CL-013", name: "Priya Sharma", email: "priya.sharma@email.com", phone: "9820172818", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Patient Intake", "Follow-up Calls"], stage: "Insurance Verification", responsible: "Robert Wilson", lastContact: "2024-04-12", status: "Active", location: "Mumbai, India" },
  { id: "CL-014", name: "Rahul Patel", email: "rahul.p@email.com", phone: "9876543210", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Follow-up Calls"], stage: "Follow-up", responsible: "Jessica Brown", lastContact: "2024-04-11", status: "Active", location: "Ahmedabad, India" },
  { id: "CL-015", name: "Ananya Reddy", email: "ananya.r@email.com", phone: "9123456789", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Billing Support", "Patient Intake"], stage: "Issue Resolution", responsible: "David Martinez", lastContact: "2024-04-10", status: "Active", location: "Hyderabad, India" },
  { id: "CL-016", name: "Vikram Singh", email: "vikram.s@email.com", phone: "9234567890", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Appointment Scheduling"], stage: "Slot Selection", responsible: "Amanda Taylor", lastContact: "2024-04-09", status: "Active", location: "Delhi, India" },
  { id: "CL-017", name: "Sneha Gupta", email: "sneha.g@email.com", phone: "9345678901", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Patient Intake"], stage: "Initial Contact", responsible: "John Smith", lastContact: "2024-03-25", status: "Inactive", location: "Pune, India" },
  { id: "CL-018", name: "Arjun Desai", email: "arjun.d@email.com", phone: "9456789012", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Follow-up Calls", "Billing Support"], stage: "Billing Inquiry", responsible: "Sarah Johnson", lastContact: "2024-04-13", status: "Active", location: "Surat, India" },
  { id: "CL-019", name: "Kavya Iyer", email: "kavya.i@email.com", phone: "9567890123", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Insurance Verification", "Patient Intake"], stage: "Document Check", responsible: "Michael Chen", lastContact: "2024-04-11", status: "Active", location: "Chennai, India" },
  { id: "CL-020", name: "Rohan Kumar", email: "rohan.k@email.com", phone: "9678901234", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Patient Intake"], stage: "Schedule Appointment", responsible: "Emily Davis", lastContact: "2024-04-08", status: "Active", location: "Bengaluru, India" },
  { id: "CL-021", name: "Deepika Nair", email: "deepika.n@email.com", phone: "9789012345", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Appointment Scheduling", "Follow-up Calls"], stage: "Confirmation", responsible: "Robert Wilson", lastContact: "2024-04-12", status: "Active", location: "Kochi, India" },
  { id: "CL-022", name: "Aditya Mehta", email: "aditya.m@email.com", phone: "9890123456", country: "IN", countryCode: "+91", countryFlag: "🇮🇳", processes: ["Follow-up Calls"], stage: "Follow-up", responsible: "Jessica Brown", lastContact: "2024-03-30", status: "Inactive", location: "Jaipur, India" },
  { id: "CL-023", name: "Ahmed Al-Mansoori", email: "ahmed.am@email.com", phone: "501234567", country: "AE", countryCode: "+971", countryFlag: "🇦🇪", processes: ["Patient Intake", "Insurance Verification"], stage: "Insurance Verification", responsible: "David Martinez", lastContact: "2024-04-13", status: "Active", location: "Dubai, UAE" },
  { id: "CL-024", name: "Fatima Hassan", email: "fatima.h@email.com", phone: "502345678", country: "AE", countryCode: "+971", countryFlag: "🇦🇪", processes: ["Follow-up Calls", "Billing Support"], stage: "Billing Inquiry", responsible: "Amanda Taylor", lastContact: "2024-04-10", status: "Active", location: "Abu Dhabi, UAE" },
  { id: "CL-025", name: "Omar Al-Rashid", email: "omar.ar@email.com", phone: "503456789", country: "AE", countryCode: "+971", countryFlag: "🇦🇪", processes: ["Appointment Scheduling"], stage: "Slot Selection", responsible: "John Smith", lastContact: "2024-04-11", status: "Active", location: "Sharjah, UAE" },
  { id: "CL-026", name: "Layla Khalifa", email: "layla.k@email.com", phone: "504567890", country: "AE", countryCode: "+971", countryFlag: "🇦🇪", processes: ["Patient Intake"], stage: "Initial Contact", responsible: "Sarah Johnson", lastContact: "2024-03-20", status: "Inactive", location: "Ajman, UAE" },
  { id: "CL-027", name: "Youssef Said", email: "youssef.s@email.com", phone: "505678901", country: "AE", countryCode: "+971", countryFlag: "🇦🇪", processes: ["Follow-up Calls", "Patient Intake", "Billing Support"], stage: "Follow-up", responsible: "Michael Chen", lastContact: "2024-04-12", status: "Active", location: "Dubai, UAE" },
  { id: "CL-028", name: "Oliver Thompson", email: "oliver.t@email.com", phone: "7412345678", country: "GB", countryCode: "+44", countryFlag: "🇬🇧", processes: ["Patient Intake", "Follow-up Calls"], stage: "Schedule Appointment", responsible: "Emily Davis", lastContact: "2024-04-09", status: "Active", location: "London, UK" },
  { id: "CL-029", name: "Charlotte Evans", email: "charlotte.e@email.com", phone: "7423456789", country: "GB", countryCode: "+44", countryFlag: "🇬🇧", processes: ["Insurance Verification"], stage: "Approval", responsible: "Robert Wilson", lastContact: "2024-04-13", status: "Active", location: "Manchester, UK" },
  { id: "CL-030", name: "William Davies", email: "william.d@email.com", phone: "7434567890", country: "GB", countryCode: "+44", countryFlag: "🇬🇧", processes: ["Billing Support", "Follow-up Calls"], stage: "Payment Reminder", responsible: "Jessica Brown", lastContact: "2024-03-18", status: "Inactive", location: "Birmingham, UK" },
];

const processStages: { [key: string]: string[] } = {
  "Patient Intake": ["Initial Contact", "Insurance Verify", "Schedule Appt", "Appointment"],
  "Follow-up Calls": ["Initial Contact", "Appointment", "Completed"],
  "Billing Support": ["Initial Contact", "Billing Inquiry", "Issue Resolution", "Payment Reminder"],
  "Appointment Scheduling": ["Initial Contact", "Slot Selection", "Confirmation", "Completed"],
  "Insurance Verification": ["Initial Contact", "Document Check", "Verification", "Approval"],
};

const getAvailableProcessesList = () => {
  const stored = getStoredProcesses();
  const names = stored.map((p) => p.name).filter(Boolean);
  const defaults = [
    "Patient Intake",
    "Client Intake",
    "Client Reactivation",
    "Patient Encounter",
    "Follow-up Calls",
    "Billing Support",
    "Appointment Scheduling",
    "Insurance Verification",
  ];
  return Array.from(new Set([...names, ...defaults]));
};

const getStagesForProcess = (processName: string) => {
  if (!processName) return [];
  const storedProcesses = getStoredProcesses();
  const matched = storedProcesses.find(
    (p) => p.name?.toLowerCase() === processName.toLowerCase() || p.id === processName
  );
  if (matched && matched.stages && matched.stages.length > 0) {
    return matched.stages.map((s, idx) => ({
      id: s.id || String(idx + 1),
      label: s.name,
      fullLabel: `${matched.name}: ${s.name}`,
      category: matched.name,
    }));
  }

  const stageMapping: { [key: string]: Array<{ id: string; label: string; fullLabel?: string; category: string }> } = {
    "Patient Intake": [
      { id: "1", label: "Initial Contact", fullLabel: "Patient Intake: Initial Contact", category: "Patient Intake" },
      { id: "2", label: "Insurance Verification", fullLabel: "Patient Intake: Insurance Verification", category: "Patient Intake" },
      { id: "3", label: "Appointment Scheduled", fullLabel: "Patient Intake: Appointment Scheduled", category: "Patient Intake" },
      { id: "4", label: "Completed", fullLabel: "Patient Intake: Completed", category: "Patient Intake" },
    ],
    "Follow-up Calls": [
      { id: "1", label: "Initial Contact", fullLabel: "Follow-up Calls: Initial Contact", category: "Follow-up Calls" },
      { id: "2", label: "Post-Visit Check", fullLabel: "Follow-up Calls: Post-Visit Check", category: "Follow-up Calls" },
      { id: "3", label: "Medication Reminder", fullLabel: "Follow-up Calls: Medication Reminder", category: "Follow-up Calls" },
      { id: "4", label: "Completed", fullLabel: "Follow-up Calls: Completed", category: "Follow-up Calls" },
    ],
    "Billing Support": [
      { id: "1", label: "Initial Contact", fullLabel: "Billing Support: Initial Contact", category: "Billing Support" },
      { id: "2", label: "Billing Inquiry", fullLabel: "Billing Support: Billing Inquiry", category: "Billing Support" },
      { id: "3", label: "Issue Resolution", fullLabel: "Billing Support: Issue Resolution", category: "Billing Support" },
      { id: "4", label: "Payment Reminder", fullLabel: "Billing Support: Payment Reminder", category: "Billing Support" },
    ],
    "Appointment Scheduling": [
      { id: "1", label: "Initial Contact", fullLabel: "Appointment Scheduling: Initial Contact", category: "Appointment Scheduling" },
      { id: "2", label: "Slot Selection", fullLabel: "Appointment Scheduling: Slot Selection", category: "Appointment Scheduling" },
      { id: "3", label: "Confirmation", fullLabel: "Appointment Scheduling: Confirmation", category: "Appointment Scheduling" },
      { id: "4", label: "Completed", fullLabel: "Appointment Scheduling: Completed", category: "Appointment Scheduling" },
    ],
    "Insurance Verification": [
      { id: "1", label: "Initial Contact", fullLabel: "Insurance Verification: Initial Contact", category: "Insurance Verification" },
      { id: "2", label: "Document Check", fullLabel: "Insurance Verification: Document Check", category: "Insurance Verification" },
      { id: "3", label: "Verification", fullLabel: "Insurance Verification: Verification", category: "Insurance Verification" },
      { id: "4", label: "Approval", fullLabel: "Insurance Verification: Approval", category: "Insurance Verification" },
    ],
  };
  return stageMapping[processName] || stageMapping["Patient Intake"];
};

const combinedStages = [
  "Patient Intake: Initial Contact",
  "Patient Intake: Insurance Verify",
  "Patient Intake: Schedule Appointment",
  "Follow-up Calls: Post-Visit Check",
  "Follow-up Calls: Medication Reminder",
  "Billing Support: Initial Contact",
  "Billing Support: Billing Inquiry",
  "Billing Support: Issue Resolution",
  "Billing Support: Payment Reminder",
  "Appointment Scheduling: Initial Contact",
  "Appointment Scheduling: Slot Selection",
  "Appointment Scheduling: Confirmation",
  "Insurance Verification: Initial Contact",
  "Insurance Verification: Document Check",
  "Insurance Verification: Verification",
];

const teamMembers = [
  "John Smith",
  "Sarah Johnson",
  "Michael Chen",
  "Emily Davis",
  "Robert Wilson",
  "Jessica Brown",
  "David Martinez",
  "Amanda Taylor",
];

interface Deal {
  id: string;
  dealName: string;
  clientName: string;
  amount: number;
  currency: string;
  createdDate: string;
  status: "In Progress" | "Won" | "Lost";
  responsible: string;
  stage: string;
}

const initialDeals: Deal[] = [
  { id: "DEAL-001", dealName: "Patient Intake Package", clientName: "Sarah Johnson", amount: 25000, currency: "₹", createdDate: "2024-05-18", status: "In Progress", responsible: "John Smith", stage: "Patient Intake: Initial Contact" },
  { id: "DEAL-002", dealName: "Insurance Verification Bundle", clientName: "Michael Chen", amount: 0, currency: "₹", createdDate: "2024-05-17", status: "In Progress", responsible: "Emily Davis", stage: "Patient Intake: Initial Contact" },
  { id: "DEAL-003", dealName: "Wellness Program", clientName: "Priya Sharma", amount: 15000, currency: "₹", createdDate: "2024-05-16", status: "In Progress", responsible: "Sarah Johnson", stage: "Patient Intake: Initial Contact" },
  { id: "DEAL-004", dealName: "Billing Support Plan", clientName: "Emily Davis", amount: 8500, currency: "₹", createdDate: "2024-05-15", status: "In Progress", responsible: "Robert Wilson", stage: "Patient Intake: Schedule Appointment" },
  { id: "DEAL-005", dealName: "Follow-up Package", clientName: "Robert Wilson", amount: 12000, currency: "₹", createdDate: "2024-05-14", status: "In Progress", responsible: "Michael Chen", stage: "Patient Intake: Schedule Appointment" },
  { id: "DEAL-006", dealName: "Annual Health Check", clientName: "James Taylor", amount: 32000, currency: "₹", createdDate: "2024-05-13", status: "In Progress", responsible: "Amanda Taylor", stage: "Payment Reminder: Billing Inquiry" },
  { id: "DEAL-007", dealName: "Medication Management", clientName: "Rahul Patel", amount: 7500, currency: "₹", createdDate: "2024-05-12", status: "In Progress", responsible: "David Martinez", stage: "Payment Reminder: Issue Resolution" },
  { id: "DEAL-008", dealName: "Post-Op Care Plan", clientName: "Amanda Clark", amount: 18000, currency: "₹", createdDate: "2024-05-11", status: "In Progress", responsible: "Jessica Brown", stage: "Payment Reminder: Payment Notice" },
  { id: "DEAL-009", dealName: "Corporate Wellness", clientName: "Lisa Anderson", amount: 85000, currency: "₹", createdDate: "2024-05-10", status: "In Progress", responsible: "John Smith", stage: "Appointment Scheduling: Slot Selection" },
  { id: "DEAL-010", dealName: "Dental Care Package", clientName: "David Martinez", amount: 22000, currency: "₹", createdDate: "2024-05-09", status: "In Progress", responsible: "Emily Davis", stage: "Appointment Scheduling: Slot Selection" },
  { id: "DEAL-011", dealName: "Physiotherapy Bundle", clientName: "Arjun Desai", amount: 35000, currency: "₹", createdDate: "2024-05-08", status: "In Progress", responsible: "Michael Chen", stage: "Appointment Scheduling: Confirmation" },
  { id: "DEAL-012", dealName: "Enterprise Health Plan", clientName: "Vikram Singh", amount: 150000, currency: "₹", createdDate: "2024-05-07", status: "In Progress", responsible: "Robert Wilson", stage: "Insurance Verification: Document Check" },
  { id: "DEAL-013", dealName: "Mental Health Support", clientName: "Deepika Nair", amount: 45000, currency: "₹", createdDate: "2024-05-06", status: "In Progress", responsible: "Sarah Johnson", stage: "Insurance Verification: Document Check" },
  { id: "DEAL-014", dealName: "Premium Care Plan", clientName: "Charlotte Evans", amount: 95000, currency: "₹", createdDate: "2024-05-05", status: "Won", responsible: "Amanda Taylor", stage: "Appointment Scheduling: Confirmation" },
  { id: "DEAL-015", dealName: "Specialist Consultation", clientName: "Oliver Thompson", amount: 28000, currency: "₹", createdDate: "2024-05-04", status: "Won", responsible: "David Martinez", stage: "Payment Reminder: Issue Resolution" },
  { id: "DEAL-016", dealName: "Lab Test Bundle", clientName: "Kavya Iyer", amount: 12500, currency: "₹", createdDate: "2024-05-03", status: "Won", responsible: "John Smith", stage: "Follow-up Calls: Post-Visit Check" },
  { id: "DEAL-017", dealName: "Ortho Care Package", clientName: "Fatima Hassan", amount: 55000, currency: "₹", createdDate: "2024-05-02", status: "Lost", responsible: "Emily Davis", stage: "Insurance Verification: Verification" },
  { id: "DEAL-018", dealName: "Nutrition Counseling", clientName: "Youssef Said", amount: 9000, currency: "₹", createdDate: "2024-05-01", status: "Lost", responsible: "Michael Chen", stage: "Follow-up Calls: Medication Reminder" },
];

const getProcessFromDealStage = (stage: string): string => {
  const parts = stage.split(":");
  const mainStage = parts[0].trim();
  const subStage = parts.length > 1 ? parts[1].trim() : "";

  const standardProcesses = ["Patient Intake", "Follow-up Calls", "Billing Support", "Appointment Scheduling", "Insurance Verification"];
  if (standardProcesses.includes(mainStage)) {
    return mainStage;
  }
  if (mainStage === "Payment Reminder") {
    return "Billing Support";
  }

  const subStageMap: Record<string, string> = {
    'Initial Contact': 'Patient Intake',
    'Insurance Verification': 'Patient Intake',
    'Insurance Verify': 'Patient Intake',
    'Schedule Appointment': 'Patient Intake',
    'Follow-up': 'Follow-up Calls',
    'Post-Visit Check': 'Follow-up Calls',
    'Medication Reminder': 'Follow-up Calls',
    'Billing Inquiry': 'Billing Support',
    'Issue Resolution': 'Billing Support',
    'Payment Reminder': 'Billing Support',
    'Slot Selection': 'Appointment Scheduling',
    'Confirmation': 'Appointment Scheduling',
    'Document Check': 'Insurance Verification',
    'Verification': 'Insurance Verification',
    'Approval': 'Insurance Verification',
  };
  if (subStage && subStageMap[subStage]) {
    return subStageMap[subStage];
  }
  if (subStageMap[mainStage]) {
    return subStageMap[mainStage];
  }
  return mainStage;
};

interface ClientProfileProps {
  clientIdProp?: string;
  initialCategoryProp?: string;
  onCloseOverride?: () => void;
  initialOpenState?: { openFormsTab: boolean; formId: number; submissionDate?: string };
  initialPatientPrefill?: PatientPrefill;
}

export default function ClientProfile({ clientIdProp, initialCategoryProp, onCloseOverride, initialOpenState, initialPatientPrefill }: ClientProfileProps = {}) {
  const { id: routeId } = useParams<{ id: string }>();
  const id = clientIdProp ?? routeId;
  const navigate = useNavigate();
  const location = useLocation();

  // Reactive client store hook (synced with localStorage, sessionStorage, and BroadcastChannel)
  const { clients, setClients } = useClients();
  const isNewClient = id === "new";
  const initialTarget = isNewClient
    ? null
    : (clients.find((c) => {
      const cleanId = String(id || "").trim().toLowerCase().replace(/^#/, "");
      const cId = String(c.id || "").trim().toLowerCase().replace(/^#/, "");
      return cId === cleanId;
    }) ??
      getStoredClients().find((c) => {
        const cleanId = String(id || "").trim().toLowerCase().replace(/^#/, "");
        const cId = String(c.id || "").trim().toLowerCase().replace(/^#/, "");
        return cId === cleanId;
      }) ??
      null);

  // Custom field and section definitions from shared context (same ones Settings.tsx & Admin manage)
  const { getAllFields, addCustomField, getCustomSections, getAllSections } = useFieldRegistry();
  const { activeOrganization } = useOrganization();

  const handleClose = () => {
    if (onCloseOverride) onCloseOverride();
    else navigate("/clients");
  };

  const DEFAULT_CLIENT_SECTIONS: OverviewSection[] = [
    {
      id: "sec-client-details",
      title: "Contact Details",
      fieldKeys: ["name", "contact_type", "email", "phone", "location", "country"],
    },
    {
      id: "sec-company-details",
      title: "Company & Professional",
      fieldKeys: ["company", "role"],
    },
  ];

  const DEFAULT_PATIENT_SECTIONS: OverviewSection[] = [
    {
      id: "sec-patient-general",
      title: "General Information",
      fieldKeys: [
        "name",
        "contact_type",
        "date_of_birth",
        "age",
        "gender",
        "height",
        "weight",
        "sexual_orientation",
        "primary_care_provider",
        "referral_source",
      ],
    },
    {
      id: "sec-patient-responsible",
      title: "Responsible Parties",
      fieldKeys: ["financial_guarantor_group", "related_persons_group", "emergency_contact_group"],
    },
    {
      id: "sec-patient-insurance",
      title: "Insurance Providers",
      fieldKeys: ["active_insurances_group", "archived_insurances_group"],
    },
    {
      id: "sec-patient-history",
      title: "Medical & Social History",
      fieldKeys: [
        "hx_medical",
        "hx_diabetes",
        "hx_medications",
        "hx_social",
        "hx_ocular",
        "hx_ocular_notes",
        "hx_eye_surgeries",
        "hx_contact_lens",
        "hx_nkda",
        "hx_allergies",
        "hx_family_ocular",
        "hx_ros",
      ],
    },
    {
      id: "sec-patient-pharmacy",
      title: "Preferred Pharmacy",
      fieldKeys: ["preferred_pharmacy_group"],
    },
  ];

  const SYSTEM_FIELD_KEYS = new Set([
    "name", "contact_type", "contactType", "email", "phone", "location", "country",
    "company", "role", "status", "processes", "stage",
    "responsible", "lastContact", "companyName", "jobPosition",
    "date_of_birth", "age", "gender", "height", "weight",
    "primary_care_provider", "referral_source", "sexual_orientation",
    "preferred_pharmacy_group", "emergency_contact_group", "financial_guarantor_group", "related_persons_group", "active_insurances_group", "archived_insurances_group",
    "hx_medical", "hx_diabetes", "hx_medications", "hx_social", "hx_ocular", "hx_ocular_notes", "hx_eye_surgeries", "hx_contact_lens", "hx_nkda", "hx_allergies", "hx_family_ocular", "hx_ros"
  ]);

  const computeMergedClientSections = (
    existingSections: OverviewSection[] | undefined,
    registryCustomSections: SectionDefinition[],
    registryAllFields: FieldDefinition[],
    org?: any,
    clientVisibleKeys?: string[],
    contactType?: string
  ): OverviewSection[] => {
    const isPatientCat =
      contactType?.trim().toLowerCase() === "patient" ||
      contactType?.trim().toLowerCase() === "client";

    // 1. Only include registry sections that match the organization's scope
    const matchingCustomSecs = (registryCustomSections || []).filter((s) => isSectionMatchingOrg(s, org));
    const matchingCustomSecIds = new Set(matchingCustomSecs.map((s) => s.id));

    // 2. Only include registry fields that match the organization's scope
    const matchingFields = (registryAllFields || []).filter((f) => isFieldMatchingOrg(f, org));
    const allowedFieldKeys = new Set(matchingFields.map((f) => f.key));

    // Start with default template or localStorage overrides if no existing sections
    let fallbackSections = isPatientCat ? DEFAULT_PATIENT_SECTIONS : DEFAULT_CLIENT_SECTIONS;
    if (!isPatientCat) {
      try {
        const globalSaved = localStorage.getItem("ma_client_overview_sections");
        if (globalSaved) {
          const parsed = JSON.parse(globalSaved);
          if (Array.isArray(parsed) && parsed.length > 0) fallbackSections = parsed;
        }
      } catch { }
    }

    const GENERIC_DEFAULT_IDS = new Set([
      "sec-client-details",
      "sec-company-details",
      "sec-general-info",
      "sec-company-role",
    ]);
    const PATIENT_SEC_IDS = new Set([
      "sec-patient-general",
      "sec-patient-pharmacy",
      "sec-patient-emergency",
      "sec-patient-responsible",
      "sec-patient-insurance",
      "sec-patient-history",
    ]);

    const shouldUsePatientDefaults =
      isPatientCat &&
      (!existingSections ||
        existingSections.length === 0 ||
        !existingSections.some((s) => PATIENT_SEC_IDS.has(s.id)));

    const shouldUseGenericDefaults =
      !isPatientCat &&
      existingSections &&
      existingSections.length > 0 &&
      existingSections.some((s) => PATIENT_SEC_IDS.has(s.id));

    const baseSections: OverviewSection[] = shouldUsePatientDefaults
      ? JSON.parse(JSON.stringify(DEFAULT_PATIENT_SECTIONS))
      : shouldUseGenericDefaults
        ? JSON.parse(JSON.stringify(DEFAULT_CLIENT_SECTIONS))
        : existingSections && existingSections.length > 0
          ? existingSections.map((s) => ({ ...s, fieldKeys: [...s.fieldKeys] }))
          : JSON.parse(JSON.stringify(fallbackSections));

    // System section IDs that should never be deleted
    const SYSTEM_SEC_IDS = new Set([
      "sec-client-details",
      "sec-general-info",
      "sec-company-details",
      "sec-company-role",
      "sec-patient-general",
      "sec-patient-pharmacy",
      "sec-patient-responsible",
      "sec-patient-insurance",
      "sec-patient-history",
    ]);

    // Filter out hardcoded sec-custom-fields and sec-process-pipeline, and any custom section that does NOT match current org scope
    let updatedSections = baseSections.filter((s) => {
      if (s.id === "sec-custom-fields" || s.id === "sec-process-pipeline") return false;
      if (isPatientCat && (s.id === "sec-company-details" || s.id === "sec-company-role")) return false;
      if (!isPatientCat && PATIENT_SEC_IDS.has(s.id)) return false;
      if (SYSTEM_SEC_IDS.has(s.id) || !s.isCustom) return true;
      return matchingCustomSecIds.has(s.id);
    });

    // Update existing custom sections with latest title/description/icon and merge/filter fields
    const registryKeySet = new Set((registryAllFields || []).map((f) => f.key));
    updatedSections = updatedSections.map((s) => {
      const regSec = matchingCustomSecs.find((cs) => cs.id === s.id);

      let mergedKeys = [...s.fieldKeys];
      if (regSec) {
        const assignedFromFields = matchingFields
          .filter((f) => f.sectionId === regSec.id)
          .map((f) => f.key);
        const regKeys = Array.from(new Set([...(regSec.fieldKeys || []), ...assignedFromFields]));

        const existingKeySet = new Set(s.fieldKeys);
        regKeys.forEach((k) => {
          if (!existingKeySet.has(k)) {
            mergedKeys.push(k);
            existingKeySet.add(k);
          }
        });
      }

      // Preserve all fields that are system fields, org fields, already assigned to this section, or in the registry
      const scopedFieldKeys = mergedKeys.filter(
        (k) => SYSTEM_FIELD_KEYS.has(k) || allowedFieldKeys.has(k) || s.fieldKeys.includes(k) || registryKeySet.has(k)
      );

      return {
        ...s,
        title: regSec?.title || s.title,
        description: regSec ? (regSec.description ?? s.description) : s.description,
        iconName: (regSec?.iconName as any) || s.iconName || "layers",
        isCustom: Boolean(s.isCustom || regSec),
        fieldKeys: scopedFieldKeys,
      };
    });

    // Insert any matching registry custom sections that are not yet in updatedSections
    const existingSecIds = new Set(updatedSections.map((s) => s.id));

    matchingCustomSecs.forEach((regSec) => {
      if (!existingSecIds.has(regSec.id)) {
        const assignedFromFields = matchingFields
          .filter((f) => f.sectionId === regSec.id)
          .map((f) => f.key);
        const regKeys = Array.from(new Set([...(regSec.fieldKeys || []), ...assignedFromFields]))
          .filter((k) => SYSTEM_FIELD_KEYS.has(k) || allowedFieldKeys.has(k));

        const newSection: OverviewSection = {
          id: regSec.id,
          title: regSec.title,
          description: regSec.description,
          iconName: (regSec.iconName as any) || "layers",
          isCustom: true,
          fieldKeys: regKeys,
        };

        updatedSections.push(newSection);
        existingSecIds.add(regSec.id);
      }
    });

    // Ensure sec-client-details has title Contact Details and includes contact_type (for non-Patient contacts)
    if (!isPatientCat) {
      const contactDetailsSec = updatedSections.find((s) => s.id === "sec-client-details" || s.id === "sec-general-info");
      if (contactDetailsSec) {
        contactDetailsSec.title = "Contact Details";
        if (!contactDetailsSec.fieldKeys.includes("contact_type")) {
          contactDetailsSec.fieldKeys.splice(1, 0, "contact_type");
        }
      }
    }

    // Emergency Contact is part of Responsible Parties, not a section of its own
    const responsible = updatedSections.find((s) => s.id === "sec-patient-responsible");
    if (responsible && !responsible.fieldKeys.includes("emergency_contact_group")) {
      responsible.fieldKeys.push("emergency_contact_group");
    }

    // Patient insurance now lives in the Insurance tab (clientInsuranceStore). The old rows stay on the contact, hidden here.
    return updatedSections.filter((sec) => sec.id !== "sec-patient-insurance" && sec.id !== "sec-patient-emergency");
  };

  const queryParamType = initialCategoryProp || new URLSearchParams(location.search).get("type");
  const defaultCategoryFromUrl = useMemo(() => {
    if (!queryParamType) return "Lead";
    const normalizedQuery =
      queryParamType.trim().toLowerCase() === "client" ? "Patient" : queryParamType.trim();
    const available = getContactCategories();
    const found = available.find(
      (c) => c.toLowerCase() === normalizedQuery.toLowerCase()
    );
    if (found) return found;
    return normalizedQuery.charAt(0).toUpperCase() + normalizedQuery.slice(1);
  }, [queryParamType]);

  const normalizeContactType = (raw?: string) => {
    if (!raw) return defaultCategoryFromUrl;
    return raw.trim().toLowerCase() === "client" ? "Patient" : raw;
  };

  const [abhaPrefill, setAbhaPrefill] = useState<PatientPrefill | undefined>(initialPatientPrefill);
  const [clientName, setClientName] = useState(initialPatientPrefill?.name || initialTarget?.name || "");
  const [clientContactType, setClientContactType] = useState<string>(
    normalizeContactType(initialTarget?.contact_type || initialTarget?.contactType)
  );
  const [clientEmail, setClientEmail] = useState(initialTarget?.email || "");
  const [clientPhone, setClientPhone] = useState(initialPatientPrefill?.phone || initialTarget?.phone || "");
  const [clientCompany, setClientCompany] = useState(initialTarget?.companyName || "");
  const [clientRole, setClientRole] = useState(initialTarget?.jobPosition || "");
  const [clientStatus, setClientStatus] = useState(initialTarget?.status || "Active");
  const [clientLocation, setClientLocation] = useState(initialTarget?.location || "");
  const [clientCountry, setClientCountry] = useState(initialTarget?.country || "");
  const [selectedProcesses, setSelectedProcesses] = useState<string[]>(initialTarget?.processes ?? []);
  const [dynamicFieldValues, setDynamicFieldValues] = useState<Record<string, any>>(() =>
    initialPatientPrefill
      ? {
          ...(initialPatientPrefill.gender ? { gender: initialPatientPrefill.gender } : {}),
          ...(initialPatientPrefill.dateOfBirth ? { dateOfBirth: initialPatientPrefill.dateOfBirth } : {}),
          ...(initialPatientPrefill.address ? { address: initialPatientPrefill.address } : {}),
          ...(initialPatientPrefill.district ? { district: initialPatientPrefill.district } : {}),
          ...(initialPatientPrefill.state ? { state: initialPatientPrefill.state } : {}),
          ...(initialPatientPrefill.pinCode ? { pinCode: initialPatientPrefill.pinCode } : {}),
        }
      : {}
  );

  // Keep form fields synced whenever id route changes or client is selected
  useEffect(() => {
    if (id === "new") {
      const qType = new URLSearchParams(location.search).get("type");
      if (qType) {
        const available = getContactCategories();
        const found = available.find(
          (c) => c.toLowerCase() === qType.trim().toLowerCase()
        );
        const cat = found || (qType.trim().charAt(0).toUpperCase() + qType.trim().slice(1));
        setClientContactType(cat);
      }
      return;
    }
    if (id && id !== "new") {
      const cleanId = String(id).trim().toLowerCase().replace(/^#/, "");
      const all = [...clients, ...getStoredClients()];
      const target = all.find((c) => {
        const cId = String(c.id || "").trim().toLowerCase().replace(/^#/, "");
        return cId === cleanId;
      });
      if (target) {
        setClientName(target.name || "");
        setClientContactType(target.contact_type || target.contactType || "Lead");
        setClientEmail(target.email || "");
        setClientPhone(target.phone || "");
        setClientCompany(target.companyName || "");
        setClientRole(target.jobPosition || "");
        setClientStatus(target.status || "Active");
        setClientLocation(target.location || "");
        setClientCountry(target.country || "");
        setSelectedProcesses(target.processes ?? []);
        setSelectedDealProcessFilter("All Processes");
        if ((target as any).customSections) {
          setClientSections((target as any).customSections);
        }
        const dyn: Record<string, any> = {};
        Object.keys(target).forEach((k) => {
          if (!HARDCODED_KEYS.has(k)) {
            dyn[k] = (target as any)[k];
          }
        });
        setDynamicFieldValues(dyn);
      }
    }
  }, [id]);

  const client: Client | null = useMemo(() => {
    if (isNewClient) {
      return {
        id: "new",
        name: clientName || "New Contact",
        contact_type: clientContactType || "Lead",
        contactType: clientContactType || "Lead",
        email: clientEmail || "",
        phone: clientPhone || "",
        country: clientCountry || "US",
        countryCode: "+1",
        countryFlag: "🇺🇸",
        processes: selectedProcesses || [],
        stage: selectedProcesses.length > 0 ? "Initial Contact" : "Unassigned",
        responsible: "Unassigned",
        lastContact: new Date().toISOString().split("T")[0],
        status: clientStatus || "Active",
        location: clientLocation || "",
        companyName: clientCompany || "",
        jobPosition: clientRole || "",
      };
    }

    if (!id) return null;
    const cleanId = String(id).trim().toLowerCase().replace(/^#/, "");
    const all = [...clients, ...getStoredClients()];
    const matched = all.find((c) => {
      const cId = String(c.id || "").trim().toLowerCase().replace(/^#/, "");
      return cId === cleanId;
    });

    return matched || initialTarget || null;
  }, [id, isNewClient, clients, initialTarget, clientName, clientContactType, clientEmail, clientPhone, clientCountry, selectedProcesses, clientStatus, clientLocation, clientCompany, clientRole]);

  const [clientSections, setClientSections] = useState<OverviewSection[]>(() => {
    let savedSections = (initialTarget as any)?.customSections;
    if (!savedSections) {
      try {
        const globalSaved = localStorage.getItem("ma_client_overview_sections");
        if (globalSaved) savedSections = JSON.parse(globalSaved);
      } catch { }
    }
    return computeMergedClientSections(
      savedSections,
      getCustomSections("client"),
      getAllFields("client"),
      activeOrganization,
      initialTarget?.visibleFieldKeys,
      clientContactType
    );
  });

  // Re-sync sections when clientContactType changes (e.g. switching between Lead and Patient)
  useEffect(() => {
    setClientSections((prev) =>
      computeMergedClientSections(
        prev,
        getCustomSections("client"),
        getAllFields("client"),
        activeOrganization,
        client?.visibleFieldKeys,
        clientContactType
      )
    );
  }, [clientContactType]);

  // Live-sync custom sections & fields from FieldRegistry (e.g. created/updated in Admin or Settings)
  useEffect(() => {
    const handleSectionsUpdate = (e?: any) => {
      if (e?.key && !e.key.includes("section") && !e.key.includes("field") && !e.key.includes("organization")) {
        return;
      }
      setClientSections((prev) =>
        computeMergedClientSections(
          prev,
          getCustomSections("client"),
          getAllFields("client"),
          activeOrganization,
          client?.visibleFieldKeys,
          clientContactType
        )
      );
    };

    window.addEventListener(SECTION_REGISTRY_EVENT, handleSectionsUpdate);
    window.addEventListener(LEGACY_SECTION_REGISTRY_EVENT, handleSectionsUpdate);
    window.addEventListener(FIELD_REGISTRY_EVENT, handleSectionsUpdate);
    window.addEventListener("storage", handleSectionsUpdate);
    return () => {
      window.removeEventListener(SECTION_REGISTRY_EVENT, handleSectionsUpdate);
      window.removeEventListener(LEGACY_SECTION_REGISTRY_EVENT, handleSectionsUpdate);
      window.removeEventListener(FIELD_REGISTRY_EVENT, handleSectionsUpdate);
      window.removeEventListener("storage", handleSectionsUpdate);
    };
  }, [getCustomSections, getAllFields, activeOrganization, client?.visibleFieldKeys]);

  useEffect(() => {
    if (client) {
      const isPatientMode =
        clientContactType?.trim().toLowerCase() === "patient" ||
        clientContactType?.trim().toLowerCase() === "client";
      const storageKey = isPatientMode ? "ma_patient_overview_sections" : "ma_client_overview_sections";
      let savedSections = (client as any).customSections;
      if (!savedSections) {
        try {
          const globalSaved = localStorage.getItem(storageKey);
          if (globalSaved) savedSections = JSON.parse(globalSaved);
        } catch { }
      }
      const merged = computeMergedClientSections(
        savedSections,
        getCustomSections("client"),
        getAllFields("client"),
        activeOrganization,
        client.visibleFieldKeys,
        clientContactType
      );
      setClientSections(merged);
    }
  }, [client?.id, clientContactType, getCustomSections, getAllFields]);

  // Keep patient portal synced to the client currently viewed on dashboard
  useEffect(() => {
    if (client?.id && client.id !== "new") {
      const cid = String(client.id);
      const current = localStorage.getItem("patient_portal_active_client_id");
      if (current !== cid) {
        localStorage.setItem("patient_portal_active_client_id", cid);
        sessionStorage.setItem("patient_portal_active_client_id", cid);
        window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: cid }));
      }
    }
  }, [client?.id]);

  const abdmState = useAbdm();
  const [abdmTargetCats, setAbdmTargetCats] = useState<string[]>(() => getAbdmTargetCategories(abdmState.orgId));
  useEffect(() => {
    const sync = () => setAbdmTargetCats(getAbdmTargetCategories(abdmState.orgId));
    sync();
    window.addEventListener(ABDM_CATEGORIES_EVENT, sync);
    return () => window.removeEventListener(ABDM_CATEGORIES_EVENT, sync);
  }, [abdmState.orgId]);
  const matchesAbdmCategory = abdmTargetCats.some((c) => {
    const norm = (v: string) => {
      const s = v.trim().toLowerCase();
      return s === "client" || s === "clients" || s === "patients" ? "patient" : s;
    };
    return norm(c) === norm(clientContactType || "Patient");
  });

  const abhaLink = useAbhaLink(abdmState.on, abdmState.orgId, client?.id);
  const [abhaCardUrl, setAbhaCardUrl] = useState<string>("");
  useEffect(() => {
    const profile = abhaLink?.profile || abhaPrefill?.abhaChoice?.profile;
    if (!abdmState.on || !profile) {
      setAbhaCardUrl("");
      return;
    }
    let live = true;
    abdm
      .getCard(abdmState.orgId, profile)
      .then((res) => {
        if (live) setAbhaCardUrl(res.dataUrl);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [abdmState.on, abdmState.orgId, abhaLink?.abhaNumber, abhaPrefill?.abhaChoice?.profile?.abhaNumber]);

  // Date of birth and age come from ABHA once an ABHA is linked or chosen, and are locked.
  const abhaDob: string =
    abhaLink?.profile.dateOfBirth ||
    abhaPrefill?.abhaChoice?.profile?.dateOfBirth ||
    abhaPrefill?.dateOfBirth ||
    dynamicFieldValues.dateOfBirth ||
    dynamicFieldValues.date_of_birth ||
    (client as any)?.dateOfBirth ||
    "";
  const abhaDobValues = useMemo(() => {
    if (!abhaDob) return {};
    const born = new Date(abhaDob);
    let age = "";
    if (!Number.isNaN(born.getTime())) {
      const today = new Date();
      let years = today.getFullYear() - born.getFullYear();
      if (today.getMonth() < born.getMonth() || (today.getMonth() === born.getMonth() && today.getDate() < born.getDate())) years -= 1;
      age = String(Math.max(0, years));
    }
    return { date_of_birth: abhaDob, dateOfBirth: abhaDob, ...(age ? { age } : {}) };
  }, [abhaDob]);

  const fieldValues = useMemo(() => {
    const primaryProc = (selectedProcesses && selectedProcesses.length > 0) ? selectedProcesses[0] : "";
    const attr = client.leadAttribution;
    const attrValues = attr
      ? {
        ad_platform: `${attr.platform} (${attr.organicOrPaid})`,
        ad_form_name: attr.formName || "",
        ad_campaign: attr.campaign || "",
        ad_set: attr.adSet || "",
        ad_name: attr.ad || "",
        ad_consent: attr.consent ? "Opted in" : attr.consentLabel || "No consent mapped",
        ad_form_answers: (attr.formAnswers || [])
          .map((a) => `${a.question}: ${a.answer}`)
          .join("\n"),
      }
      : {};
    return {
      name: clientName,
      client_name: clientName,
      process: primaryProc,
      process_name: primaryProc,
      contact_type: clientContactType,
      contactType: clientContactType,
      email: clientEmail,
      phone: clientPhone,
      company: clientCompany,
      role: clientRole,
      status: clientStatus,
      location: clientLocation,
      country: clientCountry,
      processes: selectedProcesses,
      abha_number: abhaLink?.abhaNumber || abhaPrefill?.abhaChoice?.profile?.abhaNumber || (client as any)?.abhaNumber || "",
      abha_address: abhaLink?.preferredAddress || abhaPrefill?.abhaChoice?.profile?.abhaAddress || (client as any)?.abhaAddress || "",
      abha_status: abhaLink || abhaPrefill?.abhaChoice ? "Verified" : (abhaPrefill?.abhaVerifyLater || (client as any)?.abhaVerifyLater) ? "Verify later" : "Not linked",
      abha_verified_at: abhaLink?.verifiedAt ? new Date(abhaLink.verifiedAt).toLocaleDateString() : abhaPrefill?.abhaChoice ? new Date().toLocaleDateString() : "",
      patient_address: dynamicFieldValues.address ?? (client as any)?.address ?? "",
      patient_district: dynamicFieldValues.district ?? (client as any)?.district ?? "",
      patient_state: dynamicFieldValues.state ?? (client as any)?.state ?? "",
      patient_pin_code: dynamicFieldValues.pinCode ?? (client as any)?.pinCode ?? "",
      abha_card: abhaLink || abhaPrefill?.abhaChoice ? "ABHA card available" : "",
      ...attrValues,
      ...dynamicFieldValues,
      ...abhaDobValues,
    };
  }, [
    client.leadAttribution,
    abhaLink,
    abhaDobValues,
    abhaPrefill,
    clientName,
    clientContactType,
    clientEmail,
    clientPhone,
    clientCompany,
    clientRole,
    clientStatus,
    clientLocation,
    clientCountry,
    selectedProcesses,
    dynamicFieldValues,
  ]);

  const showAbha = abdmState.on && !!client && client.id !== "new" && matchesAbdmCategory;
  const [showAbhaFlowPopup, setShowAbhaFlowPopup] = useState(false);
  const [abhaModalMode, setAbhaModalMode] = useState<"create" | "verify">("create");
  const [abhaPopupResolved, setAbhaPopupResolved] = useState(Boolean(initialPatientPrefill));

  const syncAbhaDocuments = async (
    patientId: string,
    profile: { abhaNumber: string; abhaAddress: string; name: string },
    method: string
  ) => {
    try {
      const card = await abdm.getCard(abdmState.orgId, profile as any);
      const today = new Date().toISOString().split("T")[0];
      saveClientDocument({
        id: `doc-abha-card-${patientId}`,
        clientId: patientId,
        entityId: patientId,
        entityType: "client",
        name: "ABHA Card",
        category: "ABDM / ABHA",
        fileType: "image",
        fileSize: "12 KB",
        uploadedDate: today,
        uploadedBy: "ABDM",
        status: "Verified",
        notes: `${profile.abhaNumber} · ${profile.abhaAddress}`,
        pdfBase64: card.dataUrl,
        pdfBlobUrl: card.dataUrl,
        showToPatient: true,
      });
      if (method === "aadhaar_enrolment" || method === "aadhaar") {
        saveClientDocument({
          id: `doc-aadhaar-card-${patientId}`,
          clientId: patientId,
          entityId: patientId,
          entityType: "client",
          name: "Aadhaar Card",
          category: "Identity / KYC",
          fileType: "pdf",
          fileSize: "Verified",
          uploadedDate: today,
          uploadedBy: "ABDM",
          status: "Verified",
          notes: "Verified via ABDM Aadhaar OTP (number not stored)",
          showToPatient: false,
        });
      }
    } catch {}
  };

  // ABHA linking writes to the store, so bring the values this page holds up to date.
  const refreshFromAbha = () => {
    const fresh: any = getStoredClients().find((c) => c.id === client?.id);
    if (!fresh) return;
    setClientName(fresh.name || "");
    setClientPhone(fresh.phone || "");
    setDynamicFieldValues((prev) => {
      const next = { ...prev };
      ["gender", "dateOfBirth", "address", "district", "state", "pinCode", "abhaVerifyLater"].forEach((k) => {
        if (fresh[k] !== undefined) next[k] = fresh[k];
      });
      return next;
    });
    if (client?.id) {
      abdm.getLink(abdmState.orgId, client.id).then((lnk) => {
        if (lnk) syncAbhaDocuments(client.id, lnk.profile, lnk.method);
      });
    }
  };

  const showNewAbha = abdmState.on && isNewClient && matchesAbdmCategory;
  const abhaLocked = !!abhaLink || (showNewAbha && Boolean(abhaPrefill?.abhaChoice));

  const handleFieldValueChange = (rawKey: string, val: any) => {
    const key = ({ patient_address: "address", patient_district: "district", patient_state: "state", patient_pin_code: "pinCode" } as Record<string, string>)[rawKey] ?? rawKey;
    if (abhaLocked && ABHA_LOCKED_KEYS.includes(key)) return;
    if (key === "name") setClientName(val);
    else if (key === "contact_type" || key === "contactType") setClientContactType(val);
    else if (key === "email") setClientEmail(val);
    else if (key === "phone") setClientPhone(val);
    else if (key === "company") setClientCompany(val);
    else if (key === "role") setClientRole(val);
    else if (key === "status") setClientStatus(val);
    else if (key === "location") setClientLocation(val);
    else if (key === "country") setClientCountry(val);
    else if (key === "processes") setSelectedProcesses(Array.isArray(val) ? val : [val]);
    else {
      setDynamicFieldValues((prev) => ({ ...prev, [key]: val }));
    }

    if (client) {
      setClients((prev) => {
        const nextClients = prev.map((c) => {
          if (c.id !== client.id) return c;
          const updated: any = { ...c };
          if (key === "name") updated.name = val;
          else if (key === "contact_type" || key === "contactType") {
            updated.contact_type = val;
            updated.contactType = val;
          }
          else if (key === "email") updated.email = val;
          else if (key === "phone") updated.phone = val;
          else if (key === "company") updated.companyName = val;
          else if (key === "role") updated.jobPosition = val;
          else if (key === "status") updated.status = val;
          else if (key === "location") updated.location = val;
          else if (key === "country") updated.country = val;
          else if (key === "processes") {
            const nextProcs = Array.isArray(val) ? val : [val];
            updated.processes = nextProcs;
            nextProcs.forEach((pName) => {
              if (pName) {
                addProcessCallLog({
                  clientId: String(client.id),
                  clientName: client.name,
                  processName: pName,
                  stageName: (client as any)?.processStagesMap?.[pName] || client.stage || "Client Checked In",
                });
              }
            });
          }
          else {
            updated[key] = val;
          }
          return updated;
        });
        saveStoredClients(nextClients);
        return nextClients;
      });

      // Emit hot update event for Rule Engine & automations
      const clientId = String(client.id);
      const updatedClientData: Record<string, any> = {
        ...client,
        clientId,
        clientName: key === "name" ? val : (clientName || client.name),
        name: key === "name" ? val : (clientName || client.name),
        email: key === "email" ? val : (clientEmail || client.email),
        phone: key === "phone" ? val : (clientPhone || client.phone),
        company: key === "company" ? val : (clientCompany || client.companyName),
        companyName: key === "company" ? val : (clientCompany || client.companyName),
        role: key === "role" ? val : (clientRole || client.jobPosition),
        jobPosition: key === "role" ? val : (clientRole || client.jobPosition),
        status: key === "status" ? val : (clientStatus || client.status),
        location: key === "location" ? val : (clientLocation || client.location),
        country: key === "country" ? val : (clientCountry || client.country),
        ...dynamicFieldValues,
        [key]: val,
        fieldKey: key,
        updatedField: key,
        updatedFields: [key],
        updatedValue: val,
      };

      try {
        eventBus.emit("field.updated", "client", clientId, updatedClientData);
        eventBus.emit("client.field_updated", "client", clientId, updatedClientData);
        eventBus.emit("client.updated", "client", clientId, updatedClientData);
      } catch (e) {
        console.warn("[ClientProfile] Failed to emit field.updated:", e);
      }
    }

    try {
      window.dispatchEvent(new CustomEvent("ma_record_data_changed"));
    } catch { }
  };

  const handleFillFromScribe = (scribeData: {
    transcriptPreview?: string;
    diagnosis?: string;
    chiefComplaint?: string;
    extractedData?: any;
    scribeSessionId?: string;
  }) => {
    const ext = scribeData.extractedData || {};
    const notesSummary = [
      scribeData.transcriptPreview ? `Transcript: ${scribeData.transcriptPreview}` : "",
      ext.chiefComplaint ? `Chief Complaint: ${ext.chiefComplaint}` : "",
      ext.assessment ? `Diagnosis / Assessment: ${ext.assessment}` : "",
      ext.symptoms?.length ? `Symptoms: ${ext.symptoms.join(", ")}` : "",
      ext.plan?.length ? `Treatment Plan: ${ext.plan.join("; ")}` : "",
      ext.medications?.length ? `Medications: ${ext.medications.join(", ")}` : "",
    ].filter(Boolean).join("\n\n");

    handleFieldValueChange("notes", notesSummary);
    if (ext.assessment || scribeData.diagnosis) {
      handleFieldValueChange("diagnosis", ext.assessment || scribeData.diagnosis);
    }
    if (ext.chiefComplaint || scribeData.chiefComplaint) {
      handleFieldValueChange("chief_complaint", ext.chiefComplaint || scribeData.chiefComplaint);
    }
    if (ext.symptoms?.length) {
      handleFieldValueChange("symptoms", ext.symptoms.join(", "));
    }
    toast.success("✨ Client fields populated with AI Scribe clinical data!");
  };

  const handleSectionsChange = (newSections: OverviewSection[]) => {
    setClientSections(newSections);
    try {
      const isPatientMode =
        clientContactType?.trim().toLowerCase() === "patient" ||
        clientContactType?.trim().toLowerCase() === "client";
      localStorage.setItem(
        isPatientMode ? "ma_patient_overview_sections" : "ma_client_overview_sections",
        JSON.stringify(newSections)
      );
    } catch { }
    if (client) {
      const allAssignedKeys = newSections.flatMap((s) => s.fieldKeys);
      setClients((prev) => {
        const updated = prev.map((c) => {
          if (c.id !== client.id) return c;
          return {
            ...c,
            customSections: newSections,
            visibleFieldKeys: allAssignedKeys,
          } as any;
        });
        try {
          sessionStorage.setItem("clients", JSON.stringify(updated));
        } catch { }
        return updated;
      });
      try {
        window.dispatchEvent(new CustomEvent(CLIENTS_STORE_EVENT));
        window.dispatchEvent(new CustomEvent("ma_record_data_changed"));
      } catch { }
    }
  };

  const { payments: allContextPayments, getInvoicesByClient, updateInvoiceStatus, deleteInvoice, voidInvoice, simulatePayment } = useInvoices();
  const [selectedDealProcessFilter, setSelectedDealProcessFilter] = useState<string>("All Processes");
  const [showDealProcessesDropdown, setShowDealProcessesDropdown] = useState<boolean>(false);
  const [hoveredDealStageSegment, setHoveredDealStageSegment] = useState<{ logId: string; segIdx: number } | null>(null);

  const [selectedApptProcessFilter, setSelectedApptProcessFilter] = useState<string>("");
  const [showApptProcessesDropdown, setShowApptProcessesDropdown] = useState<boolean>(false);
  const [hoveredApptStageBox, setHoveredApptStageBox] = useState<{ aptId: any; stageIdx: number } | null>(null);
  const [selectedInvoiceForDrawer, setSelectedInvoiceForDrawer] = useState<ClientInvoice | null>(null);
  const [isInvoiceDrawerOpen, setIsInvoiceDrawerOpen] = useState(false);
  const [isCreateInvoiceDrawerOpen, setIsCreateInvoiceDrawerOpen] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState("");
  const [invoiceWorkflowFilter, setInvoiceWorkflowFilter] = useState("all");
  const [appointmentWorkflowFilter, setAppointmentWorkflowFilter] = useState("all");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>("all");
  const [showScribeModal, setShowScribeModal] = useState(false);
  const [joinPopupAppt, setJoinPopupAppt] = useState<any | null>(null);
  const [scribeInitialStep, setScribeInitialStep] = useState<"list" | "record">("record");


  // All state variables verbatim from Clients.tsx drawer
  const [insuranceClaimOpen, setInsuranceClaimOpen] = useState(false);
  const [activeProfileTab, setActiveProfileTab] = useState<"overview" | "processes" | "activity" | "forms" | "appointments" | "session-notes" | "billing" | "documents" | "products" | "calls" | "tasks">("overview");
  const [billingMode, setBillingMode] = useState<"invoices" | "claims" | "payments" | "payers">("invoices");
  const [billingSearchQuery, setBillingSearchQuery] = useState("");
  const [addPayerTrigger, setAddPayerTrigger] = useState(0);
  const [billingStoreTick, setBillingStoreTick] = useState(0);
  useEffect(() => {
    const bump = () => setBillingStoreTick((t) => t + 1);
    window.addEventListener(CLIENT_INSURANCE_CHANGED_EVENT, bump);
    window.addEventListener(CLAIMS_CHANGED_EVENT, bump);
    return () => {
      window.removeEventListener(CLIENT_INSURANCE_CHANGED_EVENT, bump);
      window.removeEventListener(CLAIMS_CHANGED_EVENT, bump);
    };
  }, []);
  const getInitialActivityCollapseCfg = () => {
    try {
      const raw = localStorage.getItem("ma_activity_collapsible_config");
      if (raw) return JSON.parse(raw) as { locked?: boolean; defaultCollapsed?: boolean };
    } catch { }
    return { locked: false, defaultCollapsed: false };
  };
  const [isActivityCollapseLocked, setIsActivityCollapseLocked] = useState<boolean>(
    () => Boolean(getInitialActivityCollapseCfg().locked)
  );
  const [defaultActivityCollapsed, setDefaultActivityCollapsed] = useState<boolean>(
    () => Boolean(getInitialActivityCollapseCfg().defaultCollapsed)
  );
  const [isActivityCollapsed, setIsActivityCollapsed] = useState<boolean>(
    () => Boolean(getInitialActivityCollapseCfg().defaultCollapsed)
  );
  const [showActivityConfigModal, setShowActivityConfigModal] = useState(false);
  const [draftLockCollapse, setDraftLockCollapse] = useState(false);
  const [draftDefaultCollapsed, setDraftDefaultCollapsed] = useState(false);

  // Assign Process Multi-select & Stage state
  const [isAssignProcessOpen, setIsAssignProcessOpen] = useState(false);
  const [selectedAssignProcess, setSelectedAssignProcess] = useState("");
  const [selectedAssignStage, setSelectedAssignStage] = useState("");
  const [selectedMultiProcesses, setSelectedMultiProcesses] = useState<Record<string, string>>({});
  const [processSearchFilter, setProcessSearchFilter] = useState("");
  const [processLogsVersion, setProcessLogsVersion] = useState(0);

  const isProcessConnectedToPortal = (processName: string): boolean => {
    const allProcs = getStoredProcesses();
    const matched = allProcs.find(
      (p) => p.name?.toLowerCase() === processName.toLowerCase() || p.id === processName
    );
    if (!matched) return false;
    return Boolean(
      matched.connectedToPatientPortal ||
      matched.connectedToAiReceptionist ||
      matched.stages?.some(
        (s) =>
          s.connectedToPatientPortal ||
          s.portalReceptionSettings?.enabledPortal ||
          s.portalReceptionSettings?.enabled
      )
    );
  };

  useEffect(() => {
    const handleLogsUpdate = () => {
      setProcessLogsVersion((v) => v + 1);
    };
    window.addEventListener(PROCESS_LOGS_STORE_EVENT, handleLogsUpdate);
    window.addEventListener("deals_updated", handleLogsUpdate);
    window.addEventListener("storage", handleLogsUpdate);
    return () => {
      window.removeEventListener(PROCESS_LOGS_STORE_EVENT, handleLogsUpdate);
      window.removeEventListener("deals_updated", handleLogsUpdate);
      window.removeEventListener("storage", handleLogsUpdate);
    };
  }, []);

  const [duplicatePhoneMatches, setDuplicatePhoneMatches] = useState<Client[]>([]);
  const [showDuplicatePhoneModal, setShowDuplicatePhoneModal] = useState(false);
  const [primaryPhoneRelation, setPrimaryPhoneRelation] = useState("Family Member");

  const handleSaveNewClient = (forceCreate = false, linkedContact?: Client, _abhaResolvedOverride = false) => {
    if (!clientName.trim()) {
      toast.error("Please enter a client name");
      return;
    }
    if (!forceCreate && clientPhone.trim()) {
      const matches = findClientsByPhone(clients, clientPhone);
      if (matches.length > 0) {
        setDuplicatePhoneMatches(matches);
        setShowDuplicatePhoneModal(true);
        return;
      }
    }
    // An ABHA link depends on the ID being unique, so ABDM organizations number records in order.
    const newId = abdmState.on ? nextPatientId(clients) : `CL-${String(Math.floor(100 + Math.random() * 900))}`;
    const now = new Date();
    const allAssignedKeys = clientSections.flatMap((s) => s.fieldKeys);
    const createdClient: Client = {
      id: newId,
      name: clientName.trim(),
      contact_type: clientContactType || "Lead",
      contactType: clientContactType || "Lead",
      email: clientEmail.trim(),
      phone: clientPhone.trim(),
      country: clientCountry || "US",
      countryCode: "+1",
      countryFlag: "🇺🇸",
      processes: selectedProcesses,
      stage: selectedProcesses.length > 0 ? "Initial Contact" : "Unassigned",
      responsible: "Unassigned",
      lastContact: now.toISOString().split("T")[0],
      status: clientStatus || "Active",
      location: clientLocation || "",
      companyName: clientCompany || "",
      jobPosition: clientRole || "",
      customSections: clientSections,
      visibleFieldKeys: allAssignedKeys,
      ...dynamicFieldValues,
      ...(abhaPrefill
        ? {
            gender: abhaPrefill.gender || undefined,
            dateOfBirth: abhaPrefill.dateOfBirth || undefined,
            // Staff may edit these after ABHA fills them in, so an edited value wins.
            address: dynamicFieldValues.address ?? (abhaPrefill.address || undefined),
            district: dynamicFieldValues.district ?? (abhaPrefill.district || undefined),
            state: dynamicFieldValues.state ?? (abhaPrefill.state || undefined),
            pinCode: dynamicFieldValues.pinCode ?? (abhaPrefill.pinCode || undefined),
            abhaPhoto: abhaPrefill.photo || undefined,
            abhaVerifyLater: abhaPrefill.abhaVerifyLater || undefined,
          }
        : {}),
      ...(forceCreate
        ? {
          relatedToPrimaryPhone: true,
          primaryPhoneRelation: primaryPhoneRelation || "Family Member",
          ...(linkedContact
            ? {
              linkedContactIds: [linkedContact.id],
              linkedContacts: [{ id: linkedContact.id, name: linkedContact.name }],
            }
            : {}),
        }
        : {}),
    };

    appendActivity({
      clientId: newId,
      processId: "system",
      processName: "Client Onboarding",
      type: "status_change",
      status: "completed",
      sourceStepName: "Client Onboarding",
      details: {
        primary: "Client got created",
        secondary: "Client profile created via drawer",
      },
    } as any);

    try {
      const isPatientMode =
        clientContactType?.trim().toLowerCase() === "patient" ||
        clientContactType?.trim().toLowerCase() === "client";
      localStorage.setItem(
        isPatientMode ? "ma_patient_overview_sections" : "ma_client_overview_sections",
        JSON.stringify(clientSections)
      );
    } catch { }

    const baseClients = linkedContact
      ? clients.map((c) =>
        c.id === linkedContact.id
          ? {
            ...c,
            linkedContactIds: Array.from(
              new Set([...(((c as any).linkedContactIds as string[]) || []), newId])
            ),
            linkedContacts: [
              ...((((c as any).linkedContacts as Array<{ id: string; name: string }>) || []).filter(
                (lc) => lc.id !== newId
              )),
              { id: newId, name: createdClient.name },
            ],
          }
          : c
      )
      : clients;
    const updated = [createdClient, ...baseClients];
    setClients(updated);
    sessionStorage.setItem("clients", JSON.stringify(updated));
    setShowDuplicatePhoneModal(false);
    setDuplicatePhoneMatches([]);
    try {
      window.dispatchEvent(new CustomEvent(CLIENTS_STORE_EVENT));
      window.dispatchEvent(new CustomEvent("ma_record_data_changed"));
    } catch { }
    if (abhaPrefill?.abhaChoice) {
      abdm
        .linkAbha(
          abdmState.orgId,
          newId,
          abhaPrefill.abhaChoice.profile,
          abhaPrefill.abhaChoice.method,
          "Staff"
        )
        .then(async () => {
          if (abhaPrefill.consentId) await abdm.linkConsent(abdmState.orgId, abhaPrefill.consentId, newId);
          syncAbhaDocuments(
            newId,
            abhaPrefill.abhaChoice!.profile,
            abhaPrefill.abhaChoice!.method
          );
        })
        .catch(() => {});
    }
    toast.success("Client created successfully!");
    setAbhaPopupResolved(false);
    setShowAbhaFlowPopup(false);
    navigate(`/clients/${newId}`);
  };

  const handleConfirmAssignProcess = () => {
    if (!selectedAssignProcess || !client) return;
    const procName = selectedAssignProcess;
    const stageName = selectedAssignStage || getStagesForProcess(procName)[0]?.label || "Client Checked In";

    // 1. Update client processes list (ensuring no duplicates)
    const currentProcs = Array.isArray(client.processes) ? [...client.processes] : [];
    const updatedProcs = Array.from(new Set([...currentProcs, procName]));

    // 2. Update local state
    setSelectedProcesses(updatedProcs);
    setDrawerProcessStages((prev) => ({
      ...prev,
      [procName]: stageName,
    }));
    setSelectedDealProcessFilter("All Processes");

    const clientIdStr = String(client.id);

    // 3. Create/update call log in processLogsStore
    addProcessCallLog({
      clientId: clientIdStr,
      clientName: client.name,
      processName: procName,
      stageName: stageName,
    });
    updateProcessCallLogStage(clientIdStr, procName, stageName);

    // 4. Update Client in global Clients store and persistent storage
    const stored = getStoredClients();
    const nextClients = stored.map((c) => {
      if (String(c.id).toLowerCase() !== clientIdStr.toLowerCase()) return c;
      const existingStages = (c as any).processStagesMap || {};
      return {
        ...c,
        processes: updatedProcs,
        stage: stageName,
        processStagesMap: { ...existingStages, [procName]: stageName },
      };
    });
    saveStoredClients(nextClients);
    setClients(nextClients);

    // 5. Save to Deals store for Kanban view
    try {
      const rawDeals = localStorage.getItem("deals") || sessionStorage.getItem("deals");
      const existingDeals: any[] = rawDeals ? JSON.parse(rawDeals) : [];
      const dealStageStr = `${procName}: ${stageName}`;
      const existingDealIndex = existingDeals.findIndex(
        (d) =>
          (d.clientName?.toLowerCase() === client.name.toLowerCase() || d.clientId === clientIdStr) &&
          (d.stage?.toLowerCase().startsWith(`${procName.toLowerCase()}:`) || d.dealName?.toLowerCase().includes(procName.toLowerCase()))
      );

      if (existingDealIndex >= 0) {
        existingDeals[existingDealIndex] = {
          ...existingDeals[existingDealIndex],
          stage: dealStageStr,
        };
      } else {
        const newDeal = {
          id: `DEAL-${clientIdStr}-${Date.now().toString().slice(-4)}`,
          dealName: `${client.name} - ${procName}`,
          clientName: client.name,
          clientId: clientIdStr,
          amount: 0,
          currency: "₹",
          createdDate: new Date().toISOString().split("T")[0],
          status: "In Progress" as const,
          responsible: (client as any).responsible || "Unassigned",
          stage: dealStageStr,
        };
        existingDeals.unshift(newDeal);
      }

      localStorage.setItem("deals", JSON.stringify(existingDeals));
      sessionStorage.setItem("deals", JSON.stringify(existingDeals));
      const signupOrgId = localStorage.getItem("signup_org_id") || "signup";
      localStorage.setItem(`deals_${signupOrgId}`, JSON.stringify(existingDeals));
      sessionStorage.setItem(`deals_${signupOrgId}`, JSON.stringify(existingDeals));
      window.dispatchEvent(new Event("deals_updated"));
    } catch (e) {
      console.warn("Could not save to deals store:", e);
    }

    try {
      localStorage.setItem("patient_portal_active_client_id", clientIdStr);
      sessionStorage.setItem("patient_portal_active_client_id", clientIdStr);
      window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: clientIdStr }));
      window.dispatchEvent(new CustomEvent(CLIENTS_STORE_EVENT, { detail: nextClients }));
      window.dispatchEvent(new CustomEvent("ma_record_data_changed"));
    } catch { }

    setProcessLogsVersion((v) => v + 1);
    setIsAssignProcessOpen(false);
    setSelectedAssignProcess("");
    setSelectedAssignStage("");
    toast.success(`Process ${procName} assigned successfully!`);
  };

  // ── Transcripts Tab State ──
  const [scribeSessions, setScribeSessions] = useState<ScribeSession[]>(getScribeSessions());
  const [selectedTranscriptSession, setSelectedTranscriptSession] = useState<ScribeSession | null>(null);
  const [isTranscriptDrawerOpen, setIsTranscriptDrawerOpen] = useState(false);
  const [transcriptSearchQuery, setTranscriptSearchQuery] = useState("");
  const [showTranscriptWhatsAppModal, setShowTranscriptWhatsAppModal] = useState(false);
  const [transcriptWhatsAppTarget, setTranscriptWhatsAppTarget] = useState<ScribeSession | null>(null);
  const [transcriptSelectedRows, setTranscriptSelectedRows] = useState<Set<string>>(new Set());
  const [transcriptOpenMenuId, setTranscriptOpenMenuId] = useState<string | null>(null);

  // Close transcript kebab menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".transcript-kebab-container")) {
        setTranscriptOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Sync Scribe Sessions from store
  useEffect(() => {
    const handleUpdate = () => {
      setScribeSessions(getScribeSessions());
    };
    window.addEventListener(SCRIBE_EVENT, handleUpdate);
    return () => window.removeEventListener(SCRIBE_EVENT, handleUpdate);
  }, []);

  // ── Products tab state ──
  const [clientProductList, setClientProductList] = useState<Service[]>([]);
  const [globalServiceList, setGlobalServiceList] = useState<Service[]>(getStoredServices());
  const [productSearchQuery, setProductSearchQuery] = useState("");
  const [showAssignDropdown, setShowAssignDropdown] = useState(false);
  const [assignSearch, setAssignSearch] = useState("");
  const [showNewProductDrawer, setShowNewProductDrawer] = useState(false);
  const [newProductForm, setNewProductForm] = useState({ ...SVC_INIT_FORM });
  const [showEmpDropProduct, setShowEmpDropProduct] = useState(false);
  const [empSearchProduct, setEmpSearchProduct] = useState("");
  const [expandedSubmissionId, setExpandedSubmissionId] = useState<string | null>(null);
  const [selectedSubmissionForView, setSelectedSubmissionForView] = useState<any | null>(null);
  const [formsTabMode, setFormsTabMode] = useState<"forms" | "flows">("forms");
  const [formSearchQuery, setFormSearchQuery] = useState("");
  const [expandedFlowStepId, setExpandedFlowStepId] = useState<string | null>(null);
  const [expandedFlowId, setExpandedFlowId] = useState<number | null>(null);
  const [expandedFormGroupId, setExpandedFormGroupId] = useState<number | null>(null);
  const [activeProcessTabDrawer, setActiveProcessTabDrawer] = useState<string>("all");
  const [editingProcesses, setEditingProcesses] = useState(false);
  const [processDropdownOpen, setProcessDropdownOpen] = useState(false);
  const [drawerProcessStages, setDrawerProcessStages] = useState<Record<string, string>>({});
  const [hoveredStage, setHoveredStage] = useState<string | null>(null);
  const [showFieldPicker, setShowFieldPicker] = useState(false);

  // ── Sync product assignments when clientId changes ──
  useEffect(() => {
    if (!client) return;
    setClientProductList(getClientProducts(client.id));
    const unsub = onServicesChanged(() => {
      setGlobalServiceList(getStoredServices());
      setClientProductList(getClientProducts(client.id));
    });
    return unsub;
  }, [client?.id]);



  // Documents initialization & action handlers with clientDocumentsStore sync


  // appointments tab
  const [appointments, setAppointments] = useState<any[]>([]);
  const [showCallDetailsFromProfile, setShowCallDetailsFromProfile] = useState(false);
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  // ── Appointments Tab State ──
  const [appointmentSearchQuery, setAppointmentSearchQuery] = useState("");
  const [appointmentStatusFilter, setAppointmentStatusFilter] = useState<string>("all");
  const [appointmentRefreshKey, setAppointmentRefreshKey] = useState(0);
  const [automationVersion, setAutomationVersion] = useState(0);
  const availableProcesses = useMemo(() => {
    return getAvailableProcessesList();
  }, [automationVersion]);

  useEffect(() => {
    const handleUpdate = () => setAutomationVersion((v) => v + 1);
    window.addEventListener(AUTOMATION_STORE_EVENT, handleUpdate);
    window.addEventListener(PROCESS_STORE_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(AUTOMATION_STORE_EVENT, handleUpdate);
      window.removeEventListener(PROCESS_STORE_EVENT, handleUpdate);
    };
  }, []);

  const handleUpdateApptStatus = (apptId: any, newStatus: string) => {
    try {
      if (newStatus === "completed") {
        appointmentService.completeAppointment(apptId);
      } else if (newStatus === "cancelled") {
        appointmentService.cancelAppointment(apptId);
      } else {
        appointmentService.updateAppointment(apptId, { status: newStatus as any });
      }
    } catch { }
    setAppointmentRefreshKey((k) => k + 1);
    toast.success(`Appointment marked as ${newStatus}`);
  };

  const handleDeleteAppt = (apptId: any) => {
    const stored = sessionStorage.getItem("appointments_v1");
    const all: any[] = stored ? JSON.parse(stored) : [];
    const updated = all.filter((a: any) => String(a.id) !== String(apptId));
    sessionStorage.setItem("appointments_v1", JSON.stringify(updated));
    setAppointmentRefreshKey((k) => k + 1);
    toast.success("Appointment deleted");
  };

  // Schedule appointment from Activity tab
  const [showScheduleApptFromActivity, setShowScheduleApptFromActivity] = useState(false);
  const [activityBookingValues, setActivityBookingValues] = useState<BookingFormValues>({
    title: "",
    description: "",
    note: "",
    tags: "",
    processId: "",
    stageId: "",
    date: new Date().toISOString().split("T")[0],
    startHour: 9,
    startMinute: 0,
    sessionType: "video",
    client: client ? {
      id: 0,
      name: client.name,
      email: client.email,
      phone: client.phone,
    } : null,
    provider: null,
  });

  const handleActivityBookingComplete = () => {
    if (!activityBookingValues.client || !activityBookingValues.provider || !activityBookingValues.date || !activityBookingValues.title.trim()) {
      toast.error("Please fill in all required fields");
      return;
    }
    const hh = String(activityBookingValues.startHour).padStart(2, "0");
    const mm = String(activityBookingValues.startMinute).padStart(2, "0");
    const timeStr = `${hh}:${mm}`;
    const dateFormatted = new Date(activityBookingValues.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    // Save via canonical appointmentService
    appointmentService.createAppointment({
      clientName: activityBookingValues.client.name,
      clientEmail: activityBookingValues.client.email,
      clientPhone: activityBookingValues.client.phone,
      employeeId: activityBookingValues.provider.id,
      serviceId: activityBookingValues.serviceId ? Number(activityBookingValues.serviceId) : 1,
      date: activityBookingValues.date,
      time: timeStr,
      duration: 60,
      notes: activityBookingValues.note || activityBookingValues.description || undefined,
      title: activityBookingValues.title.trim(),
      clientId: String(client.id),
      location: activityBookingValues.sessionType === "inPerson" ? (activityBookingValues.location || "In-Person") : (activityBookingValues.location || "Online"),
      sessionType: activityBookingValues.sessionType,
      meetingProvider: activityBookingValues.sessionType === "video" ? activityBookingValues.meetingProvider : undefined,
      meetingUrl: activityBookingValues.sessionType === "video" ? activityBookingValues.meetingUrl : undefined,
      meetingId: activityBookingValues.sessionType === "video" ? activityBookingValues.meetingId : undefined,
      meetingPasscode: activityBookingValues.sessionType === "video" ? activityBookingValues.meetingPasscode : undefined,
      paymentRequirement: activityBookingValues.sessionType === "video" ? activityBookingValues.paymentRequirement : undefined,
      markPaidNow: activityBookingValues.sessionType === "video" ? activityBookingValues.markPaidNow : false,
      processId: activityBookingValues.processId,
      stageId: activityBookingValues.stageId,
      generateInvoice: activityBookingValues.generateInvoice ?? hasAppointmentInvoiceAutomation(activityBookingValues.processId || client.processes?.[0]),
      lineItems: activityBookingValues.lineItems,
      discountAmount: activityBookingValues.discountAmount,
      source: "screen",
    });
    setAppointmentRefreshKey((k) => k + 1);
    // Append activity entry
    if (client) {
      const pId = activityBookingValues.processId;
      appendActivity({
        type: "appointment_booked",
        clientId: String(client.id),
        processId: pId,
        processName: pId,
        timestamp: new Date().toISOString(),
        status: "scheduled",
        date: dateFormatted,
        time: timeStr,
        appointmentTitle: activityBookingValues.title.trim(),
        location: activityBookingValues.sessionType === "inPerson" ? "In-Person" : "Video Call",
        notes: activityBookingValues.note || undefined,
        details: {
          primary: activityBookingValues.title.trim(),
          secondary: `${dateFormatted} at ${timeStr} · ${activityBookingValues.provider.name}`,
        },
      });
    }
    toast.success("Appointment scheduled successfully!");
    setShowScheduleApptFromActivity(false);
  };
  const getDealStageObjectsForProcess = (processName: string, currentStageName?: string): Array<{
    id: string;
    name: string;
    color: string;
    isFinalStage?: boolean;
    isInitial?: boolean;
    stageCategory?: "in_progress" | "success" | "lost";
    stagePosition?: "initial" | "intermediate" | "final" | null;
    intentTrigger?: string;
  }> => {
    if (!processName) {
      return currentStageName
        ? [{ id: "1", name: currentStageName, color: CHEVRON_PALETTE[0] }]
        : [];
    }
    const cleanName = processName.trim().toLowerCase();
    const storedProcs = getStoredProcesses();
    const foundProc = storedProcs.find(
      (p) => p.name.trim().toLowerCase() === cleanName || p.id === processName
    );
    if (foundProc && foundProc.stages && foundProc.stages.length > 0) {
      return foundProc.stages.map((s, idx) => ({
        id: s.id || `stg-${idx}`,
        name: s.name,
        color: s.color || CHEVRON_PALETTE[idx % CHEVRON_PALETTE.length],
        isFinalStage: Boolean(s.isFinalStage || s.isFinal),
        isInitial: s.isInitial,
        stageCategory: (s as any).stageCategory || s.systemCategory,
        stagePosition: s.stagePosition,
        intentTrigger: (s as any).intentTrigger,
      }));
    }
    const options = getStagesForProcess(processName);
    if (options && options.length > 0) {
      return options.map((o, idx) => ({
        id: `stg-${idx}`,
        name: o.label,
        color: CHEVRON_PALETTE[idx % CHEVRON_PALETTE.length],
        isFinalStage: idx === options.length - 1,
      }));
    }
    if (currentStageName) {
      const clean = currentStageName.includes(":") ? currentStageName.split(":")[1].trim() : currentStageName.trim();
      return [{ id: "1", name: clean, color: CHEVRON_PALETTE[0] }];
    }
    return [];
  };

  const getDealStageIndexForProcess = (processName: string, currentStageName: string): number => {
    const objs = getDealStageObjectsForProcess(processName, currentStageName);
    const cleanCurrent = (currentStageName || "").includes(":")
      ? currentStageName.split(":")[1].trim().toLowerCase()
      : (currentStageName || "").trim().toLowerCase();
    const idx = objs.findIndex((o) => o.name.trim().toLowerCase() === cleanCurrent);
    return idx >= 0 ? idx + 1 : 1;
  };

  const lightenHex = (hex: string, percent: number = 75): string => {
    if (!hex || typeof hex !== "string") return "#F1F5F9";
    let col = hex.replace("#", "").trim();
    if (col.length === 3) col = col.split("").map((ch) => ch + ch).join("");
    const num = parseInt(col, 16);
    if (isNaN(num)) return hex;
    const factor = percent / 100;
    const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 255) + (255 - ((num >> 16) & 255)) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 255) + (255 - ((num >> 8) & 255)) * factor)));
    const b = Math.max(0, Math.min(255, Math.round((num & 255) + (255 - (num & 255)) * factor)));
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  };

  const handleUpdateLogStage = (log: any, stageName: string) => {
    if (!client) return;
    const cid = String(client.id);
    const procName = log.process;

    setDrawerProcessStages((prev) => ({ ...prev, [procName]: stageName }));

    // 1. Update Client in global Clients store and persistent storage
    const stored = getStoredClients();
    const nextClients = stored.map((c) => {
      if (String(c.id).toLowerCase() !== cid.toLowerCase() && c.name?.toLowerCase() !== client.name.toLowerCase()) return c;
      const existingStages = (c as any).processStagesMap || {};
      return {
        ...c,
        stage: stageName,
        lastUpdatedProcess: procName,
        processStagesMap: { ...existingStages, [procName]: stageName },
      };
    });
    saveStoredClients(nextClients);
    setClients(nextClients);

    // 2. Update call logs in processLogsStore & deals
    updateProcessCallLogStage(cid, procName, stageName);

    // 3. Ensure patient portal active client is set
    try {
      localStorage.setItem("patient_portal_active_client_id", cid);
      sessionStorage.setItem("patient_portal_active_client_id", cid);
      window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: cid }));
      window.dispatchEvent(new CustomEvent(CLIENTS_STORE_EVENT, { detail: nextClients }));
      window.dispatchEvent(new CustomEvent("ma_record_data_changed"));
    } catch { }

    setProcessLogsVersion((v) => v + 1);
    toast.success(`Stage updated to ${stageName}`);
  };

  const appointmentProcesses: Process[] = useMemo(() => {
    const procs = getStoredProcesses();
    const apptProcs = procs.filter((p) => p.entityType === "appointment");
    return apptProcs.length > 0 ? apptProcs : [DEFAULT_ENTITY_PROCESSES.appointment];
  }, [automationVersion]);

  useEffect(() => {
    if (appointmentProcesses.length > 0) {
      if (!selectedApptProcessFilter || !appointmentProcesses.some((p) => p.id === selectedApptProcessFilter)) {
        setSelectedApptProcessFilter(appointmentProcesses[0].id);
      }
    }
  }, [appointmentProcesses, selectedApptProcessFilter]);

  const selectedApptProc: Process = useMemo(() => {
    return appointmentProcesses.find((p) => p.id === selectedApptProcessFilter) || appointmentProcesses[0];
  }, [appointmentProcesses, selectedApptProcessFilter]);

  const handleQuickApptStageChange = (apt: any, stage: any) => {
    const stored = sessionStorage.getItem("appointments_v1");
    const all: any[] = stored ? JSON.parse(stored) : [];
    const updated = all.map((a: any) =>
      String(a.id) === String(apt.id)
        ? {
          ...a,
          currentStageId: stage.id,
          stageId: stage.id,
          statusLabel: stage.name,
          status: stage.systemCategory === "completed" || stage.name.toLowerCase().includes("completed") ? "completed" : a.status
        }
        : a
    );
    sessionStorage.setItem("appointments_v1", JSON.stringify(updated));
    setAppointmentRefreshKey((k) => k + 1);
    toast.success(`Appointment moved to ${stage.name} ✓`);
  };

  const invoiceProcess: Process = useMemo(() => {
    const procs = getStoredProcesses();
    return procs.find((p) => p.entityType === "invoice") || DEFAULT_ENTITY_PROCESSES.invoice;
  }, [automationVersion]);

  const getInvoiceActivityText = (inv: ClientInvoice) => {
    switch (inv.status) {
      case "paid":
        return `Payment received (${inv.total.toFixed(2)}) - ${inv.paidAt?.split("T")[0] || "Completed"}`;
      case "viewed":
        return "Viewed by client online";
      case "sent":
        return "Sent via WhatsApp & Email";
      case "overdue":
        return "Payment past due - Overdue notice sent";
      case "void":
        return "Invoice voided";
      default:
        return "Draft created";
    }
  };

  const handleUpdateInvoiceStatus = (invoiceId: string, newStatusOrStageId: any) => {
    const stage = invoiceProcess.stages.find((s) => s.id === newStatusOrStageId || s.systemCategory === newStatusOrStageId);
    if (stage) {
      invoiceService.moveToStage(invoiceId, stage.id, { type: "manual", ruleName: `Stage changed to ${stage.name}` });
      toast.success(`Invoice moved to ${stage.name} ✓`);
    } else {
      updateInvoiceStatus(invoiceId, newStatusOrStageId);
    }
  };

  const [selectedProcessIds, setSelectedProcessIds] = useState<string[]>([]);
  const [processSearchQuery, setProcessSearchQuery] = useState("");

  const [showProcessDetailDrawer, setShowProcessDetailDrawer] = useState(false);
  const [selectedProcessLog, setSelectedProcessLog] = useState<CallLog | null>(null);
  const [processDetailTab, setProcessDetailTab] = useState<"general" | "activity" | "history" | "documents" | "services">("general");
  const [drawerVisibleFields, setDrawerVisibleFields] = useState<string[]>([
    "currentStage",
    "status",
    "responsible",
    "dealType",
    "source",
    "created",
  ]);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [editingField, setEditingField] = useState<string | null>(null);
  const [showResponsibleDropdown, setShowResponsibleDropdown] = useState(false);
  const [processFieldManagerOpen, setProcessFieldManagerOpen] = useState(false);
  const [processFieldManagerMode, setProcessFieldManagerMode] = useState<"select" | "create">("select");
  const [historyFilters, setHistoryFilters] = useState<ProcessDetailHistoryFilterState>({
    showPopup: false,
    quickFilter: null,
    eventTypeFilter: "all",
    createdByFilter: "all",
    dateFilter: "all",
    filtersActive: false,
    showAddFieldPopup: false,
    activeFilterFields: [],
    selectedAddFields: [],
  });

  const [clientProfileRequiredModal, setClientProfileRequiredModal] = useState<{
    isOpen: boolean;
    processId: string;
    processName: string;
    targetStageName: string;
    missingFields: MissingRequiredField[];
    initialValues: Record<string, any>;
  }>({
    isOpen: false,
    processId: "",
    processName: "",
    targetStageName: "",
    missingFields: [],
    initialValues: {},
  });

  const handleProcessTableStageClick = (proc: { id: string; name: string }, targetStageLabel: string) => {
    if (!client) return;
    const allLogs = getStoredCallLogs();
    const matchingLog = allLogs.find(
      (l) => (l.clientId === client.id || (l.client && l.client.toLowerCase() === client.name.toLowerCase())) &&
        (l.process.toLowerCase() === proc.name.toLowerCase())
    );
    const procFieldValues: Record<string, any> = {
      ...(matchingLog || {}),
      ...editedValues,
      client_name: client.name,
      email: client.email,
      phone: client.phone,
    };
    const allProcFields = getAllFields("process");
    const missing = getMissingRequiredProcessFields({
      processId: proc.id,
      processName: proc.name,
      currentStageName: targetStageLabel,
      allFields: allProcFields,
      fieldValues: procFieldValues,
    });

    if (missing.length > 0) {
      setClientProfileRequiredModal({
        isOpen: true,
        processId: proc.id,
        processName: proc.name,
        targetStageName: targetStageLabel,
        missingFields: missing,
        initialValues: procFieldValues,
      });
      return;
    }

    setDrawerProcessStages((prev) => ({ ...prev, [proc.id]: targetStageLabel }));
    updateProcessCallLogStage(String(client.id), proc.name, targetStageLabel);
    toast.success(`Stage updated to ${targetStageLabel}`);
  };

  // Initialize selectedProcesses and drawerProcessStages from client
  useEffect(() => {
    if (client) {
      setSelectedProcesses(client.processes);
      const initialStages: Record<string, string> = {};
      const headings = new Set<string>();
      client.processes.forEach((processName) => {
        const parts = processName.split(":");
        if (parts.length >= 1) headings.add(parts[0].trim());
      });
      const clientDeals = initialDeals.filter((d) => d.clientName === client.name);
      Array.from(headings).forEach((heading, idx) => {
        const matchingDeal = clientDeals.find((d) => getProcessFromDealStage(d.stage) === heading);
        const processId = matchingDeal ? matchingDeal.id : `process-${idx + 1}`;
        if (matchingDeal) {
          const parts = matchingDeal.stage.split(":");
          const stageLabel = parts.length > 1 ? parts[1].trim() : parts[0].trim();
          initialStages[processId] = stageLabel;
        } else {
          initialStages[processId] = idx === 0 ? "Insurance Verification" : "Billing Inquiry";
        }
      });
      setDrawerProcessStages(initialStages);
    }
  }, [id]);

  // Close field picker on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (processDropdownOpen && !target.closest(".process-dropdown-container")) {
        setProcessDropdownOpen(false);
      }
      if (showFieldPicker && !target.closest(".field-picker-container")) {
        setShowFieldPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [processDropdownOpen, showFieldPicker]);

  // ─── Derived data (verbatim from Clients.tsx) ─────────────────────────────

  const drawerClientProcesses = useMemo(() => {
    if (!client) return [];
    const storedCallLogs = getStoredCallLogs().filter(
      (l) =>
        (l.clientId === client.id && (!l.client || l.client.toLowerCase() === client.name.toLowerCase())) ||
        l.client.toLowerCase() === client.name.toLowerCase()
    );
    const realStages: ClientProcessStage[] = (client as any).processStages ?? [];
    const headings = new Set<string>();

    storedCallLogs.forEach((l) => headings.add(l.process));
    (client.processes || []).forEach((processName) => {
      const parts = processName.split(":");
      if (parts.length >= 1) headings.add(parts[0].trim());
    });
    (selectedProcesses || []).forEach((processName) => {
      const parts = processName.split(":");
      if (parts.length >= 1) headings.add(parts[0].trim());
    });

    const clientDeals = initialDeals.filter((d) => d.clientName === client.name);
    const emailDomain = client.email ? client.email.split("@")[1] || "—" : "—";

    return Array.from(headings).map((heading, idx): {
      id: string;
      name: string;
      currentStage: string;
      lastActivity: string;
      status: "Completed" | "In Progress" | "Pending" | "On Hold";
      created: string;
      responsible: string;
      dealType: string;
      source: string;
    } => {
      const matchingStoredLog = storedCallLogs.find(
        (l) => l.process === heading || l.process.toLowerCase() === heading.toLowerCase()
      );
      const matchingRealStage = realStages.find(
        (s) => s.processName === heading || s.processName.toLowerCase() === heading.toLowerCase()
      );
      const matchingDeal = clientDeals.find((d) => getProcessFromDealStage(d.stage) === heading);

      if (matchingStoredLog) {
        let statusVal: "Completed" | "In Progress" | "Pending" | "On Hold" = "In Progress";
        if (matchingStoredLog.status === "Completed") statusVal = "Completed";
        else if (matchingStoredLog.status === "Failed") statusVal = "On Hold";
        else if (matchingStoredLog.status === "Pending") statusVal = "Pending";

        return {
          id: matchingStoredLog.id,
          name: heading,
          currentStage: matchingStoredLog.currentStage,
          lastActivity: matchingStoredLog.date ? `Last contact - ${matchingStoredLog.date.split(" ")[0]}` : "—",
          status: statusVal,
          created: matchingStoredLog.date || "—",
          responsible: (client as any).responsible || "Unassigned",
          dealType: "Organic",
          source: (client as any).source ?? emailDomain,
        };
      }

      if (matchingRealStage) {
        return {
          id: matchingDeal?.id ?? `process-${idx + 1}`,
          name: heading,
          currentStage: matchingRealStage.stageName,
          lastActivity: "—",
          status: "In Progress" as const,
          created: matchingDeal?.createdDate ? matchingDeal.createdDate + " 00:00" : "—",
          responsible: matchingDeal?.responsible ?? (client as any).responsible ?? "Unassigned",
          dealType: "Organic",
          source: (client as any).source ?? emailDomain,
        };
      }

      if (matchingDeal) {
        const parts = matchingDeal.stage.split(":");
        const stageLabel = parts.length > 1 ? parts[1].trim() : parts[0].trim();
        let statusVal: "Completed" | "In Progress" | "Pending" | "On Hold" = "In Progress";
        if (matchingDeal.status === "Won") statusVal = "Completed";
        else if (matchingDeal.status === "Lost") statusVal = "On Hold";
        return {
          id: matchingDeal.id, name: heading, currentStage: stageLabel, lastActivity: "Apr 10, 2024",
          status: statusVal, created: matchingDeal.createdDate + " 00:00", responsible: matchingDeal.responsible,
          dealType: "Organic", source: emailDomain,
        };
      }

      return {
        id: `process-${idx + 1}`,
        name: heading,
        currentStage: (client as any).stage || "Initial Contact",
        lastActivity: "—",
        status: "Pending" as const,
        created: "—",
        responsible: (client as any).responsible ?? "Unassigned",
        dealType: "Organic",
        source: (client as any).source ?? emailDomain,
      };
    });
  }, [client, selectedProcesses, drawerProcessStages, processLogsVersion]);

  const [activityVersion, setActivityVersion] = useState(0);

  useEffect(() => {
    const bump = () => setActivityVersion((v) => v + 1);
    window.addEventListener(ACTIVITY_ENGINE_EVENT, bump);
    window.addEventListener("storage", bump);
    let bc: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        bc = new BroadcastChannel("mantra_activity_channel");
        bc.onmessage = bump;
      }
    } catch { }
    return () => {
      window.removeEventListener(ACTIVITY_ENGINE_EVENT, bump);
      window.removeEventListener("storage", bump);
      try {
        bc?.close();
      } catch { }
    };
  }, []);

  const drawerActivityItems = useMemo(() => {
    if (!client || client.id === "new") return [];
    const findProcessId = (heading: string) => {
      const process = drawerClientProcesses.find((p) => p.name === heading);
      return process?.id || "process-1";
    };
    const mockItems = [
      {
        id: "act-created-initial",
        processId: "system",
        processName: "Client Creation",
        clientId: client.id,
        type: "status_change" as const,
        timestamp: "2024-04-01T09:00:00",
        date: "Apr 1, 2024",
        time: "9:00 AM",
        status: "completed",
        sourceStepName: "Client Onboarding",
        details: {
          primary: "Client got created",
          secondary: "Client record registered",
        },
      },
      {
        id: "act-1",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        clientId: client.id,
        type: "process_completed" as const,
        timestamp: "2024-04-13T14:30:00",
        date: "Apr 13, 2024",
        time: "2:30 PM",
        title: "Process Completed",
        status: "completed",
        sourceStepName: "Deal Closed",
        details: {
          primary: "Final Stage: Insurance Verification",
          secondary: "Process: Patient Intake",
        },
      },
      {
        id: "act-2",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        clientId: client.id,
        type: "appointment_booked" as const,
        timestamp: "2024-04-12T15:00:00",
        date: "Apr 12, 2024",
        time: "10:00 AM",
        status: "confirmed",
        sourceStepName: "Schedule Appointment Step",
        appointmentTitle: "Initial Consultation",
        location: "Main Clinic, Room 3",
        notes: "First appointment – bring insurance card",
        details: {
          primary: "Apr 12, 2024 · 10:00 AM",
          secondary: "Location: Main Clinic",
        },
      },
      {
        id: "act-3",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        clientId: client.id,
        type: "email" as const,
        timestamp: "2024-04-12T09:30:00",
        date: "Apr 12, 2024",
        time: "9:30 AM",
        status: "delivered",
        direction: "sent" as const,
        subject: "Welcome to Patient Intake — Next Steps",
        bodyPreview: "Hi there! We're excited to have you in the Patient Intake program. Please review the attached documents and complete your intake form before your first appointment.",
        toOrFrom: client.email || "client@email.com",
        sourceStepName: "Welcome Email Campaign",
        details: {
          primary: "Welcome to Patient Intake — Next Steps",
          secondary: `To: ${client.email || "client"}`,
        },
      },
      {
        id: "act-4",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        clientId: client.id,
        type: "stage_update" as const,
        timestamp: "2024-04-11T14:00:00",
        date: "Apr 11, 2024",
        time: "2:00 PM",
        status: "completed",
        sourceStepName: "Pipeline Automation",
        fromStage: "Initial Contact",
        toStage: "Insurance Verification",
        details: {
          primary: "Moved to Insurance Verification",
          secondary: "Process: Patient Intake",
        },
      },
      {
        id: "act-5",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        clientId: client.id,
        type: "outbound_call" as const,
        timestamp: "2024-04-10T11:30:00",
        date: "Apr 10, 2024",
        time: "11:30 AM",
        status: "completed",
        direction: "outbound" as const,
        callId: "CALL-001",
        durationSeconds: 272,
        outcomeSummary: "Client confirmed insurance details and appointment time.",
        sourceStepName: "Outbound Call Step",
        details: {
          primary: "Duration 4:32",
          secondary: "Status: Completed",
        },
      },
      {
        id: "act-6",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        clientId: client.id,
        type: "whatsapp" as const,
        refId: "conv-1",
        timestamp: "2024-04-09T10:15:00",
        date: "Apr 9, 2024",
        time: "10:15 AM",
        status: "delivered",
        direction: "sent" as const,
        messageText: "Hi! Your appointment for Apr 12 at 10:00 AM has been confirmed at Main Clinic. Please bring your insurance card. See you then! 😊",
        phoneNumber: client.phone || "+1 (555) 123-4567",
        sourceStepName: "Onboarding Flow",
        details: {
          primary: "Appointment reminder sent",
          secondary: `To: ${client.phone || "phone"}`,
        },
      },
      {
        id: "act-sms-1",
        processId: findProcessId("Follow-up Calls"),
        processName: "Follow-up Calls",
        clientId: client.id,
        type: "sms" as const,
        refId: "conv-sms-1",
        timestamp: "2024-04-09T08:30:00",
        date: "Apr 9, 2024",
        time: "8:30 AM",
        status: "delivered",
        direction: "sent" as const,
        messageText: "Hi! This is an SMS reminder regarding your upcoming appointment. Reply YES to confirm or call us if you need to reschedule.",
        phoneNumber: client.phone || "+1 (555) 123-4567",
        sourceStepName: "SMS Automation",
        details: {
          primary: "Hi! This is an SMS reminder regarding your upcoming appointment. Reply YES to confirm or call us if you need to reschedule.",
          secondary: `To: ${client.phone || "phone"}`,
        },
      },
      {
        id: "act-7",
        processId: findProcessId("Follow-up Calls"),
        processName: "Follow-up Calls",
        clientId: client.id,
        type: "failed_call" as const,
        timestamp: "2024-04-08T16:45:00",
        date: "Apr 8, 2024",
        time: "4:45 PM",
        status: "no_answer",
        direction: "outbound" as const,
        callId: "CALL-010",
        durationSeconds: 0,
        sourceStepName: "Follow-up Dialer",
        details: {
          primary: "Duration 0:00",
          secondary: "No answer from recipient",
        },
      },
      {
        id: "act-8",
        processId: findProcessId("Follow-up Calls"),
        processName: "Follow-up Calls",
        clientId: client.id,
        type: "inbound_call" as const,
        timestamp: "2024-04-08T11:20:00",
        date: "Apr 8, 2024",
        time: "11:20 AM",
        status: "completed",
        direction: "inbound" as const,
        callId: "CALL-007",
        durationSeconds: 235,
        outcomeSummary: "Client called to ask about insurance documentation requirements.",
        sourceStepName: "Inbound Hotline",
        details: {
          primary: "Duration 3:55",
          secondary: "Status: Completed",
        },
      },
    ];

    // Use real activity log when available; fall back to mock for demo clients
    const realActivity = getActivityForClient(String(client.id)).map((r: any) => ({
      ...r,
      id: r.id,
      processId: r.processId || drawerClientProcesses.find((p) => p.name === r.processName)?.id || "process-1",
      processName: r.processName,
      type: r.type,
      rawType: r.type,
      refId: r.refId,
      timestamp: r.timestamp,
      rawTimestamp: r.timestamp,
      fullTimestamp: new Date(r.timestamp).toLocaleString(),
      date: new Date(r.timestamp).toLocaleDateString(),
      time: new Date(r.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      title: r.details?.primary || r.messageText || r.appointmentTitle || "Activity",
      description: r.details?.secondary,
      details: r.details || { primary: r.messageText || "Activity" },
      sourceStepName: r.sourceStepName || r.details?.secondary,
      status: r.status === "success" ? "Completed" : r.status,
    }));

    const isSeedClient = ["CL-001", "CL-002", "CL-003", "CL-004", "CL-005", "CL-006", "CL-007", "CL-008", "CL-009", "CL-010", "CL-011", "CL-012"].includes(String(client.id));
    const rawList = realActivity.length > 0 ? realActivity : (isSeedClient ? mockItems : []);

    const toChronologicalOrder = (entries: typeof rawList) =>
      [...entries].sort((a, b) => {
        const timeA = (a as any).rawTimestamp ? new Date((a as any).rawTimestamp).getTime() : new Date(a.date).getTime();
        const timeB = (b as any).rawTimestamp ? new Date((b as any).rawTimestamp).getTime() : new Date(b.date).getTime();
        const diff = timeA - timeB;
        if (diff !== 0) return diff;
        const rankA = CHRONO_RANK[(a as any).rawType] ?? CHRONO_RANK[a.type] ?? 1;
        const rankB = CHRONO_RANK[(b as any).rawType] ?? CHRONO_RANK[b.type] ?? 1;
        return rankA - rankB;
      });

    return [...toChronologicalOrder(rawList)].reverse();
  }, [client?.id, drawerClientProcesses, isNewClient, activityVersion]);

  const getDrawerActivityCount = (processId: string) => {
    if (processId === "all") return drawerActivityItems.length;
    return drawerActivityItems.filter((item) => item.processId === processId).length;
  };

  const selectedDrawerProcess = useMemo(() => {
    return drawerClientProcesses.find((p) => p.id === activeProcessTabDrawer);
  }, [drawerClientProcesses, activeProcessTabDrawer]);

  const activityCsvInputRef = useRef<HTMLInputElement>(null);
  const [showActivityImportModal, setShowActivityImportModal] = useState(false);

  const sampleActivityCsvRows: Array<{
    timestamp: string;
    type: string;
    title: string;
    details: string;
    process: string;
    status: string;
    createdBy: string;
  }> = [
      { timestamp: "2026-12-01T09:00:00.000Z", type: "call", title: "Follow-up Consultation Call", details: "Discussed pre-op checklist and answered questions (4m 12s)", process: "Patient Intake", status: "completed", createdBy: "user" },
      { timestamp: "2026-12-01T09:15:00.000Z", type: "whatsapp", title: "WhatsApp Reminder Sent", details: "Hi! Confirming your appointment for tomorrow at 10:00 AM.", process: "Patient Intake", status: "delivered", createdBy: "user" },
      { timestamp: "2026-12-01T09:30:00.000Z", type: "sms", title: "SMS Confirmation", details: "Your lab report is ready for pickup at Reception.", process: "Patient Intake", status: "delivered", createdBy: "system" },
      { timestamp: "2026-12-01T09:45:00.000Z", type: "email", title: "Welcome & Intake Packet", details: "Sent pre-visit instructions and consent forms via email.", process: "Patient Intake", status: "opened", createdBy: "user" },
      { timestamp: "2026-12-01T10:00:00.000Z", type: "appointment_booked", title: "Initial Evaluation Booked", details: "Main Clinic · Room 3 · 10:00 AM", process: "Patient Intake", status: "confirmed", createdBy: "user" },
      { timestamp: "2026-12-01T10:15:00.000Z", type: "appointment_rescheduled", title: "Follow-up Rescheduled", details: "Moved to Dec 5 at 2:30 PM per patient request", process: "Patient Intake", status: "rescheduled", createdBy: "user" },
      { timestamp: "2026-12-01T10:30:00.000Z", type: "appointment_completed", title: "Vision Screening Completed", details: "Completed comprehensive eye exam with Dr. Sharma", process: "Patient Intake", status: "completed", createdBy: "user" },
      { timestamp: "2026-12-01T10:45:00.000Z", type: "appointment_cancelled", title: "Evening Slot Cancelled", details: "Patient cancelled due to travel conflict", process: "Patient Intake", status: "cancelled", createdBy: "user" },
      { timestamp: "2026-12-01T11:00:00.000Z", type: "form_submitted", title: "Medical History Intake Form", details: "Allergy & medication sections completed", process: "Patient Intake", status: "completed", createdBy: "system" },
      { timestamp: "2026-12-01T11:15:00.000Z", type: "stage_update", title: "Stage Moved: Screening → Consultation", details: "Advanced after intake form verification", process: "Patient Intake", status: "completed", createdBy: "user" },
      { timestamp: "2026-12-01T11:30:00.000Z", type: "field_update", title: "Updated Insurance Provider", details: "Changed from Self-Pay to BlueCross PPO", process: "Patient Intake", status: "completed", createdBy: "user" },
      { timestamp: "2026-12-01T11:45:00.000Z", type: "note", title: "Internal Care Note", details: "Patient prefers morning appointments and SMS updates.", process: "Patient Intake", status: "completed", createdBy: "user" },
      { timestamp: "2026-12-01T12:00:00.000Z", type: "reminder", title: "Verify Insurance Pre-Auth", details: "Check pre-authorization approval before surgery date", process: "Patient Intake", status: "pending", createdBy: "user" },
      { timestamp: "2026-12-01T12:15:00.000Z", type: "scribe", title: "AI Scribe Consultation Note", details: "Chief Complaint: Blurred distance vision · Plan: Refraction test", process: "Patient Intake", status: "completed", createdBy: "ai" },
      { timestamp: "2026-12-01T12:30:00.000Z", type: "process_entry", title: "Entered Process: Patient Intake", details: "Added via front-desk registration", process: "Patient Intake", status: "completed", createdBy: "system" },
      { timestamp: "2026-12-01T12:45:00.000Z", type: "process_completed", title: "Process Completed", details: "All required stages and forms finalized", process: "Patient Intake", status: "completed", createdBy: "system" },
      { timestamp: "2026-12-01T13:00:00.000Z", type: "webhook_trigger", title: "EHR Sync Webhook Triggered", details: "Synced patient demographics to external EHR", process: "Patient Intake", status: "completed", createdBy: "system" },
      { timestamp: "2026-12-01T13:15:00.000Z", type: "website_message", title: "Website Chat Inquiry", details: "Asked about weekend clinic hours and parking", process: "Patient Intake", status: "completed", createdBy: "system" },
    ];

  const handleDownloadSampleActivityCsv = () => {
    const escapeCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const headers = ["Timestamp", "Type", "Title", "Details", "Process", "Status", "Created By"];
    const lines = [
      headers.join(","),
      ...sampleActivityCsvRows.map((r) =>
        [r.timestamp, r.type, r.title, r.details, r.process, r.status, r.createdBy].map(escapeCsv).join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "activity-logs-sample.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Downloaded sample CSV with all activity log types");
  };

  const handleExportActivityCsv = () => {
    const rows = filteredDrawerActivities || [];
    if (rows.length === 0) {
      toast.info("No activity logs to export");
      return;
    }
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? "");
      return `"${str.replace(/"/g, '""')}"`;
    };
    const headers = ["Timestamp", "Type", "Title", "Details", "Process", "Status", "Created By"];
    const lines = [
      headers.join(","),
      ...rows.map((r: any) =>
        [
          r.timestamp || r.date || "",
          r.type || "",
          r.details?.primary || r.title || r.reminderNote || "",
          r.details?.secondary || r.description || "",
          r.processName || "",
          r.status || "",
          r.createdByName || r.createdBy || "",
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(client?.name || "contact").toLowerCase().replace(/\s+/g, "-")}-activity-logs.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} activity log${rows.length === 1 ? "" : "s"}`);
  };

  const importActivityCsvFile = (file: File) => {
    if (!file || !client) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const parseCsvLine = (line: string): string[] => {
        const out: string[] = [];
        let cur = "";
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
              cur += '"';
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (ch === "," && !inQuotes) {
            out.push(cur);
            cur = "";
          } else {
            cur += ch;
          }
        }
        out.push(cur);
        return out.map((s) => s.trim());
      };

      const rawLines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (rawLines.length === 0) {
        toast.error("CSV file is empty");
        return;
      }

      const firstCols = parseCsvLine(rawLines[0]).map((c) => c.toLowerCase());
      const hasHeader =
        firstCols.includes("type") ||
        firstCols.includes("title") ||
        firstCols.includes("timestamp") ||
        firstCols.includes("details");
      const dataLines = hasHeader ? rawLines.slice(1) : rawLines;

      let importedCount = 0;
      dataLines.forEach((line) => {
        const cols = parseCsvLine(line);
        if (cols.every((c) => !c)) return;
        const idx = (name: string, fallback: number) => {
          if (!hasHeader) return fallback;
          const found = firstCols.indexOf(name);
          return found >= 0 ? found : fallback;
        };
        const timestamp = cols[idx("timestamp", 0)] || new Date().toISOString();
        const type = cols[idx("type", 1)] || "note";
        const primary = cols[idx("title", 2)] || cols[idx("details", 3)] || "Imported activity";
        const secondary = cols[idx("details", 3)] || "";
        const processName = cols[idx("process", 4)] || selectedDrawerProcess?.name || undefined;
        const status = cols[idx("status", 5)] || "completed";
        const rawCreatedBy = (cols[idx("created by", 6)] || "user").toLowerCase();
        const createdBy: "user" | "system" | "ai" =
          rawCreatedBy === "system" || rawCreatedBy === "ai" ? rawCreatedBy : "user";

        const dateOnly = timestamp.slice(0, 10);
        const typeExtras: Record<string, any> =
          type === "note"
            ? { noteText: secondary || primary }
            : type === "reminder"
              ? { reminderNote: primary, reminderDate: dateOnly, assignedMembers: [] }
              : type === "whatsapp" || type === "sms"
                ? { direction: "sent", messageText: secondary || primary, phoneNumber: client.phone || "" }
                : type === "email"
                  ? { direction: "sent", subject: primary, bodyPreview: secondary, toOrFrom: client.email || "" }
                  : type.startsWith("appointment_")
                    ? { appointmentTitle: primary, date: dateOnly, time: "10:00 AM", notes: secondary }
                    : type === "form_submitted"
                      ? { formName: primary, fieldsSummary: secondary ? [{ label: "Summary", value: secondary }] : [] }
                      : type === "stage_update" || type === "stage_change"
                        ? { fromStage: "Previous", toStage: primary }
                        : type === "field_update"
                          ? { fieldLabel: primary, newValue: secondary || "Updated" }
                          : type === "call" || type === "inbound_call" || type === "outbound_call" || type === "failed_call"
                            ? { callId: `csv-call-${Date.now()}-${importedCount}`, direction: type === "inbound_call" ? "inbound" : "outbound", outcomeSummary: secondary || primary }
                            : type === "scribe"
                              ? { scribeSessionId: `csv-scribe-${Date.now()}-${importedCount}`, chiefComplaint: primary, transcriptPreview: secondary }
                              : {};

        appendActivity({
          type: type as any,
          clientId: client.id,
          clientName: client.name,
          processId: activeProcessTabDrawer !== "all" ? activeProcessTabDrawer : undefined,
          processName,
          status,
          timestamp,
          createdBy,
          details: {
            primary,
            ...(secondary ? { secondary } : {}),
          },
          ...typeExtras,
        });
        importedCount++;
      });

      if (importedCount > 0) {
        setShowActivityImportModal(false);
        toast.success(`Imported ${importedCount} activity log${importedCount === 1 ? "" : "s"}`);
      } else {
        toast.error("No valid activity rows found in CSV");
      }
    };
    reader.readAsText(file);
  };

  const handleImportActivityCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) importActivityCsvFile(file);
    e.target.value = "";
  };

  const filteredDrawerActivities = useMemo(() => {
    if (activeProcessTabDrawer === "all") return drawerActivityItems;
    return drawerActivityItems.filter(
      (item: any) => item.processId === activeProcessTabDrawer || item.processName === selectedDrawerProcess?.name
    );
  }, [drawerActivityItems, activeProcessTabDrawer, selectedDrawerProcess]);

  const allSubmissions = loadClientSubmissions();

  // Load forms dynamically from sessionStorage (falls back to static seed) so
  // forms created/edited in the Form Builder are visible here too.
  const allForms: Form[] = (() => {
    try {
      const saved = sessionStorage.getItem("webForms");
      return saved ? JSON.parse(saved) : INITIAL_FORMS;
    } catch {
      return INITIAL_FORMS;
    }
  })();

  const clientSubmissions = client ? allSubmissions.filter(s => s.clientId === client.id) : [];
  const groupedSubmissions = allForms.map(form => {
    const subs = clientSubmissions.filter(s => s.formId === form.id);
    return { form, subs };
  }).filter(group => group.subs.length > 0);

  type FormSubmissionRow = {
    id: string;
    templateId: string;
    formName: string;
    formId: number;
    status: string;
    sentAt: string;
    submittedAt: string;
    submission: (typeof clientSubmissions)[number];
  };

  const formSubmissionRows: FormSubmissionRow[] = useMemo(() => {
    return clientSubmissions.map((sub) => {
      const form = allForms.find((f) => f.id === sub.formId);
      return {
        id: sub.id,
        templateId: `TPL-${String(sub.formId).padStart(3, "0")}`,
        formName: form?.name || `Form #${sub.formId}`,
        formId: sub.formId,
        status: sub.status,
        sentAt: sub.sentAt || "—",
        submittedAt: sub.submittedAt || "—",
        submission: sub,
      };
    });
  }, [clientSubmissions, allForms]);

  const filteredFormSubmissionRows = useMemo(() => {
    if (!formSearchQuery.trim()) return formSubmissionRows;
    const q = formSearchQuery.toLowerCase();
    return formSubmissionRows.filter(r =>
      r.templateId.toLowerCase().includes(q) ||
      r.formName.toLowerCase().includes(q) ||
      r.status.toLowerCase().includes(q)
    );
  }, [formSubmissionRows, formSearchQuery]);

  const formColumns: TableColumn<FormSubmissionRow>[] = [
    {
      id: "templateId",
      header: "Template ID",
      render: (row) => (
        <span
          className="font-mono text-xs font-semibold text-brand-fg hover:underline cursor-pointer tracking-tight"
          onClick={() => setSelectedSubmissionForView(row.submission)}
        >
          {row.templateId}
        </span>
      ),
    },
    {
      id: "formName",
      header: "Form Name",
      render: (row) => (
        <span
          className="font-medium text-fg-soft text-xs hover:underline cursor-pointer"
          style={{ fontFamily: "DM Sans, sans-serif" }}
          onClick={() => setSelectedSubmissionForView(row.submission)}
        >
          {row.formName}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      render: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold w-fit ${row.status === "completed"
            ? "bg-accent-green-100 text-accent-green-fg-700"
            : row.status === "pending"
              ? "bg-warning-100 text-warning-fg-700"
              : "bg-danger-100 text-danger-fg-700"
            }`}
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          {row.status.charAt(0).toUpperCase() + row.status.slice(1)}
        </span>
      ),
    },
    {
      id: "sentAt",
      header: "Sent",
      render: (row) => (
        <span className="text-xs text-fg-muted-alt4" style={{ fontFamily: "Outfit, sans-serif" }}>
          {row.sentAt}
        </span>
      ),
    },
    {
      id: "submittedAt",
      header: "Submitted",
      render: (row) => (
        <span className="text-xs text-fg-soft-alt3 font-medium" style={{ fontFamily: "Outfit, sans-serif" }}>
          {row.submittedAt}
        </span>
      ),
    },
  ];

  const formRowActions: TableRowAction<FormSubmissionRow>[] = [
    {
      label: "View Submission",
      icon: <Eye className="w-3.5 h-3.5 text-primary-fg-600" />,
      onClick: (row) => {
        setSelectedSubmissionForView(row.submission);
      },
    },
  ];

  type FlowStepProgress = {
    step: FlowStep;
    form: Form | undefined;
    done: boolean;
    completedOn?: string;
    submission?: ReturnType<typeof loadClientSubmissions>[number];
  };

  type ClientFlowProgress = {
    flow: IntakeFlow;
    steps: FlowStepProgress[];
    status: "completed" | "in_progress";
    requiredDone: number;
    requiredTotal: number;
  };

  const clientFlowProgress: ClientFlowProgress[] = getStoredFlows().map(flow => {
    const steps: FlowStepProgress[] = flow.steps.map(step => {
      const form = allForms.find(f => f.id === step.formId);
      const subsForStep = clientSubmissions.filter(s => s.formId === step.formId);
      const sorted = subsForStep
        .slice()
        .sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime());
      const submission = sorted[0];
      const done = !!submission;
      return { step, form, done, completedOn: submission?.submittedAt, submission };
    });

    const requiredSteps = steps.filter(s => s.step.required);
    const requiredDone = requiredSteps.filter(s => s.done).length;
    const status: "completed" | "in_progress" =
      requiredSteps.length > 0 && requiredDone === requiredSteps.length ? "completed" : "in_progress";

    return { flow, steps, status, requiredDone, requiredTotal: requiredSteps.length };
  }).filter(progress => progress.steps.some(s => s.done));

  const filteredClientFlowProgress = useMemo(() => {
    if (!formSearchQuery.trim()) return clientFlowProgress;
    const q = formSearchQuery.toLowerCase();
    return clientFlowProgress.filter(p =>
      p.flow.name.toLowerCase().includes(q) ||
      p.status.toLowerCase().includes(q)
    );
  }, [clientFlowProgress, formSearchQuery]);

  useEffect(() => {
    const routeState = location.state as { openFormsTab?: boolean; formId?: number; submissionDate?: string } | null;
    const state = initialOpenState ?? routeState;
    if (state?.openFormsTab && state.formId) {
      setActiveProfileTab("forms");
      setFormsTabMode("forms");
      setExpandedFormGroupId(state.formId);

      const matchingSub = allSubmissions.find(
        s => s.clientId === id && s.formId === state.formId && (!state.submissionDate || s.submittedAt === state.submissionDate)
      );
      if (matchingSub) {
        setExpandedSubmissionId(matchingSub.id);
      }
      if (routeState) window.history.replaceState({}, "");
    }
  }, [location.state, initialOpenState, id]);

  const getDrawerActivityIcon = (type: string) => {
    switch (type) {
      case "whatsapp": return <MessageCircle className="w-5 h-5 text-success-fg-600" />;
      case "sms": return <MessageSquare className="w-5 h-5 text-accent-indigo-fg-600" />;
      case "email": return <Mail className="w-5 h-5 text-warning-fg-600" />;
      case "website_message":
      case "website": return <Globe className="w-5 h-5 text-accent-purple-fg-600" />;
      case "process_entry": return <LogIn className="w-5 h-5 text-primary-fg-600" />;
      case "stage_update":
      case "stage_change": return <ArrowRightCircle className="w-5 h-5 text-accent-purple-fg-600" />;
      case "outbound_call":
      case "call": return <PhoneOutgoing className="w-5 h-5 text-primary-fg-600" />;
      case "inbound_call": return <PhoneIncoming className="w-5 h-5 text-primary-fg-600" />;
      case "failed_call": return <PhoneOff className="w-5 h-5 text-danger-fg-600" />;
      case "call_scheduled": return <CalendarClock className="w-5 h-5" />;
      default: return <Clock className="w-5 h-5" />;
    }
  };

  const getDrawerActivityColor = (type: string) => {
    switch (type) {
      case "whatsapp":
        return "text-success-fg-700 bg-success-50 border border-success-200";
      case "sms":
        return "text-accent-indigo-fg-700 bg-accent-indigo-50 border border-accent-indigo-200";
      case "email":
        return "text-warning-fg-700 bg-warning-50 border border-warning-200";
      case "website_message":
      case "website":
        return "text-accent-purple-fg-700 bg-accent-purple-50 border border-accent-purple-200";
      case "process_entry":
        return "text-primary-fg-700 bg-primary-50 border border-primary-200";
      case "stage_update":
      case "stage_change":
        return "text-accent-purple-fg-700 bg-accent-purple-50 border border-accent-purple-200";
      case "outbound_call":
      case "inbound_call":
      case "call":
        return "text-primary-fg-700 bg-primary-50 border border-primary-200";
      case "failed_call":
        return "text-destructive bg-destructive/10 border border-danger-200";
      case "call_scheduled":
        return "text-warning bg-warning/10";
      default:
        return "text-muted-foreground bg-muted";
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  if (!client) {
    return (
      <div className="min-h-screen bg-surface-subtle flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-semibold" style={{ color: "var(--fg-soft-alt3)", fontFamily: "DM Sans, sans-serif" }}>
            Client not found
          </p>
          <button
            onClick={handleClose}
            className="mt-4 text-sm"
            style={{ color: "#4F8EF7", fontFamily: "Outfit, sans-serif" }}
          >
            ← Back to Clients
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-scrim/30 z-40"
        onClick={handleClose}
      />

      {/* Drawer panel */}
      <div data-drawer-panel className="fixed right-0 top-0 h-full w-[92vw] lg:w-[84vw] xl:w-[76vw] max-w-[1340px] min-w-[780px] bg-surface-subtle z-50 shadow-2xl flex flex-col overflow-visible border-l border-line/80">
        {/* Floating Outside-Left Action Rail */}
        <div className="absolute top-4 -left-10 z-50 flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="w-10 h-10 rounded-l-full bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis shadow-lg flex items-center justify-center transition-colors cursor-pointer"
            title="Close (Esc)"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
          {isNewClient ? (
            <button
              type="button"
              onClick={() => handleSaveNewClient(false)}
              className="w-10 h-10 rounded-l-full bg-brand hover:bg-primary-800-alt text-fg-on-emphasis shadow-md flex items-center justify-center transition-colors cursor-pointer"
              title="Save Contact"
              aria-label="Save Contact"
            >
              <Check className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                const origin = typeof window !== "undefined" ? window.location.origin : "";
                const portalUrl = `${origin}/patient/login?clientId=${encodeURIComponent(client.id)}`;
                window.open(portalUrl, "_blank");
                toast.success(`Opening patient portal login for ${client.name}...`);
              }}
              className="w-10 h-10 rounded-l-full bg-surface hover:bg-surface-subtle text-brand-fg border border-r-0 border-line shadow-md flex items-center justify-center transition-colors cursor-pointer"
              title="Send Patient Portal Invite"
              aria-label="Send Patient Portal Invite"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Pearl-White Header: client identity */}
        <div className="px-7 pt-5 pb-3 flex-shrink-0 bg-surface-subtle-alt">
          <div className="flex items-center gap-4">
            <div
              className="w-12 h-12 bg-gradient-to-br from-brand to-primary-800-alt5 text-fg-on-emphasis rounded-full flex items-center justify-center text-base font-bold flex-shrink-0 shadow-sm"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              {client.name.split(" ").map((n) => n[0]).join("").toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-[17px] font-bold text-fg truncate leading-snug" style={{ fontFamily: "DM Sans, sans-serif" }}>
                {isNewClient ? (clientName || `Add New ${clientContactType || "Contact"}`) : client.name}
              </h2>
              <p className="text-xs text-fg-subtle mt-0.5 truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                {isNewClient
                  ? `New ${clientContactType || "Contact"}`
                  : [client.email, client.phone].filter(Boolean).join(" · ") || client.status}
              </p>
            </div>
          </div>
        </div>

        {/* Clean SaaS Tab Navigation */}
        <div className="border-b border-line-subtle overflow-x-auto flex-shrink-0 bg-surface-subtle-alt px-7">
          <div className="flex items-center gap-7">
            {(
              [
                { id: "overview" as const, label: "Overview" },
                { id: "processes" as const, label: "Processes" },
                { id: "forms" as const, label: "Forms" },
                { id: "appointments" as const, label: "Appointments" },
                { id: "session-notes" as const, label: "Notes" },
                { id: "billing" as const, label: "Billing" },
                { id: "tasks" as const, label: "Tasks" },
                { id: "calls" as const, label: "Calls" },
                { id: "documents" as const, label: "Documents" },
                { id: "products" as const, label: "Product/Services" },
              ] as const
            ).map((tab) => {
              const isSelected = activeProfileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveProfileTab(tab.id)}
                  className={`py-3 text-[13px] whitespace-nowrap transition-colors relative cursor-pointer ${isSelected
                    ? "text-brand-fg font-semibold"
                    : "text-fg-subtle hover:text-fg-secondary font-medium"
                    }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {tab.label}
                  {isSelected && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-6 relative flex-1 overflow-y-auto bg-surface-subtle">

          {/* ── Overview Tab (Animated Collapsible Activity Shutter) ── */}
          {activeProfileTab === "overview" && (
            <div className="flex flex-col lg:flex-row gap-6 items-start relative">
              {/* LEFT COLUMN: Draggable Structured Information Sections */}
              <div className="flex-1 min-w-0 space-y-5 w-full transition-all duration-300">
                <DraggableOverviewSections
                  readOnlyKeys={(() => {
                    const baseAbha = ["abha_number", "abha_address", "abha_status", "abha_verified_at", "abha_card"];
                    if (showNewAbha && !abhaPrefill?.abhaChoice && !abhaPopupResolved) {
                      const allKeys = clientSections.flatMap((s) => s.fieldKeys || []);
                      return Array.from(
                        new Set([
                          ...baseAbha,
                          ...ABHA_LOCKED_KEYS,
                          "patient_address",
                          "patient_district",
                          "patient_state",
                          "patient_pin_code",
                          ...allKeys,
                        ])
                      );
                    }
                    return abhaLocked ? [...ABHA_LOCKED_KEYS, ...baseAbha] : baseAbha;
                  })()}
                  mode="client"
                  client={client}
                  sections={(() => {
                    if (!(showAbha || showNewAbha)) {
                      return clientSections.filter((s) => s.id !== "sec-abha-details");
                    }
                    const existingAbha = clientSections.find((s) => s.id === "sec-abha-details");
                    const abhaSec = existingAbha || {
                      id: "sec-abha-details",
                      title: "ABDM / ABHA Details",
                      description: "Ayushman Bharat Health Account verification and details",
                      fieldKeys: [
                        "abha_number",
                        "abha_address",
                        "abha_status",
                        "abha_verified_at",
                        "abha_card",
                        "patient_address",
                        "patient_district",
                        "patient_state",
                        "patient_pin_code",
                      ],
                    };
                    return [abhaSec, ...clientSections.filter((s) => s.id !== "sec-abha-details")];
                  })()}
                  renderSectionTop={(sec) => {
                    if (sec.id !== "sec-abha-details") return null;
                    if (showAbha) {
                      return (
                        <AbhaSection
                          compact
                          orgId={abdmState.orgId}
                          patient={client as any}
                          records={clients}
                          verifyLater={!!(client as any).abhaVerifyLater}
                          onRecordChanged={refreshFromAbha}
                        />
                      );
                    }
                    if (!showNewAbha) return null;
                    if (abhaPrefill?.abhaChoice) {
                      return (
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <span className="text-xs font-medium text-[#065f46]">
                            <b>ABHA verified</b> · {abhaPrefill.abhaChoice.profile.abhaNumber} ·{" "}
                            {abhaPrefill.abhaChoice.profile.abhaAddress}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <span className="text-xs text-fg-muted">
                          {abhaPrefill?.abhaVerifyLater
                            ? "Continuing without ABHA (verify later)"
                            : "ABHA: Not linked"}
                        </span>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setAbhaModalMode("create");
                              setShowAbhaFlowPopup(true);
                            }}
                            className="h-8 px-3.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg cursor-pointer"
                          >
                            Create ABHA
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAbhaModalMode("verify");
                              setShowAbhaFlowPopup(true);
                            }}
                            className="h-8 px-3.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg cursor-pointer"
                          >
                            Verify ABHA
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAbhaPopupResolved(true);
                              setAbhaPrefill((prev) => ({ ...(prev || {}), abhaVerifyLater: true }));
                              toast.info("Continuing without ABHA");
                            }}
                            className="h-8 px-3.5 rounded-lg border border-line bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-fg-secondary cursor-pointer"
                          >
                            Continue without ABHA
                          </button>
                        </div>
                      </div>
                    );
                  }}
                  contactCategory={clientContactType}
                  onSectionsChange={handleSectionsChange}
                  fieldValues={fieldValues}
                  onFieldValueChange={handleFieldValueChange}
                  selectedProcesses={selectedProcesses}
                  onSelectedProcessesChange={(procs) => {
                    setSelectedProcesses(procs);
                    const clientIdStr = String(client.id);
                    const stored = getStoredClients();
                    const nextClients = stored.map((c) => {
                      if (String(c.id).toLowerCase() !== clientIdStr.toLowerCase()) return c;
                      return { ...c, processes: procs };
                    });
                    saveStoredClients(nextClients);
                    setClients(nextClients);
                    try {
                      window.dispatchEvent(new CustomEvent(CLIENTS_STORE_EVENT, { detail: nextClients }));
                      window.dispatchEvent(new CustomEvent("ma_record_data_changed"));
                      window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: clientIdStr }));
                    } catch { }
                  }}
                  availableProcesses={availableProcesses}
                  customFieldsModule="client"
                  columns={isActivityCollapsed ? 2 : 1}
                />
              </div>

              {/* RIGHT COLUMN: Animated Shutter Activity Section OR Collapsed Trigger Handle */}
              <ActivitySidebarShell
                isCollapsed={isActivityCollapsed}
                onCollapsedChange={setIsActivityCollapsed}
                activities={filteredDrawerActivities as any[]}
                clientId={client?.id ? String(client.id) : "CL-001"}
                clientName={client.name}
                clientEmail={client.email}
                clientPhone={client.phone}
                processId={activeProcessTabDrawer !== "all" ? activeProcessTabDrawer : undefined}
                processName={selectedDrawerProcess?.name}
                exportFilenamePrefix={client.name}
                motionKeyPrefix="client"
              >
                <div className="w-full min-w-[360px] bg-surface rounded-xl border border-line p-5 shadow-xs">
                  <ActivityTab
                    activity={filteredDrawerActivities as any}
                    processTabs={[
                      { id: "all", name: "All" },
                      ...drawerClientProcesses.map((p) => ({ id: p.id, name: p.name })),
                    ]}
                    activeProcessTab={activeProcessTabDrawer}
                    onProcessTabChange={(tabId) => {
                      setActiveProcessTabDrawer(tabId);
                      setShowCallDetailsFromProfile(false);
                    }}
                    onOpenCallDetail={(callId) => {
                      setSelectedCallId(callId);
                      setShowCallDetailsFromProfile(true);
                    }}
                    clientId={client?.id ? String(client.id) : "CL-001"}
                    clientName={client.name}
                    clientEmail={client.email}
                    clientPhone={client.phone}
                    processId={activeProcessTabDrawer !== "all" ? activeProcessTabDrawer : undefined}
                    processName={activeProcessTabDrawer !== "all" ? activeProcessTabDrawer : undefined}
                    onFillWithAi={handleFillFromScribe}
                    emptyMessage="No activity for this client yet"
                    onOpenScheduleAppointment={() => {
                      setActivityBookingValues((prev) => ({
                        ...prev,
                        client: {
                          id: 0,
                          name: client.name,
                          email: client.email,
                          phone: client.phone,
                        },
                      }));
                      setShowScheduleApptFromActivity(true);
                    }}
                  />
                </div>
              </ActivitySidebarShell>
            </div>
          )}

          {/* ── Processes Tab ── */}
          {activeProfileTab === "processes" && (
            <div className="space-y-4">
              {(() => {
                const storedLogs = getStoredCallLogs().filter(
                  (l) =>
                    (l.clientId === client.id && (!l.client || l.client.toLowerCase() === client.name.toLowerCase())) ||
                    (l.client && l.client.toLowerCase() === client.name.toLowerCase())
                );

                const clientProcesses = Array.from(
                  new Set([
                    ...(Array.isArray(client.processes) ? client.processes : []),
                    ...(Array.isArray(selectedProcesses) ? selectedProcesses : []),
                  ])
                );

                // Map of process name -> existing CallLog
                const processLogsMap = new Map<string, any>();
                storedLogs.forEach((l) => {
                  if (l.process) {
                    processLogsMap.set(l.process.trim().toLowerCase(), l);
                  }
                });

                // Generate full list of effective logs for each assigned process
                const allClientLogs: any[] = [];
                const seenProcesses = new Set<string>();

                clientProcesses.forEach((pName) => {
                  if (!pName) return;
                  const key = pName.trim().toLowerCase();
                  seenProcesses.add(key);
                  const existing = processLogsMap.get(key);
                  if (existing) {
                    allClientLogs.push(existing);
                  } else {
                    const fallbackStage =
                      drawerProcessStages[pName] ||
                      (client as any)?.processStagesMap?.[pName] ||
                      (client.stage && getStagesForProcess(pName).some((s) => s.label.toLowerCase() === client.stage.toLowerCase()) ? client.stage : null) ||
                      getStagesForProcess(pName)[0]?.label ||
                      "Client Checked In";

                    const cleanCId = String(client.id).startsWith("CL-") ? String(client.id) : `CL-${String(client.id).replace(/^cl-?/i, "")}`;
                    const canonicalId = `PRC-${cleanCId}`;

                    allClientLogs.push({
                      id: canonicalId,
                      processId: canonicalId,
                      client: client.name,
                      clientId: client.id,
                      type: "Inbound",
                      status: "In Progress",
                      process: pName,
                      currentStage: fallbackStage,
                      duration: "0:00",
                      date: new Date().toISOString().replace("T", " ").substring(0, 16),
                      hasRecording: false,
                      hasTranscript: true,
                      hasScheduledCall: false,
                      responsible: (client as any).responsible || "Unassigned",
                    });
                  }
                });

                // Include any other stored logs for this client not already processed
                storedLogs.forEach((l) => {
                  if (l.process && !seenProcesses.has(l.process.trim().toLowerCase())) {
                    seenProcesses.add(l.process.trim().toLowerCase());
                    allClientLogs.push(l);
                  }
                });

                const matchingLogs =
                  selectedDealProcessFilter && selectedDealProcessFilter !== "All Processes"
                    ? allClientLogs.filter(
                      (l) => l.process && l.process.trim().toLowerCase() === selectedDealProcessFilter.trim().toLowerCase()
                    )
                    : allClientLogs;

                const effectiveLogs = matchingLogs.length > 0 ? matchingLogs : allClientLogs;

                const searchLower = processSearchQuery.toLowerCase().trim();
                const filteredClientDealLogs = effectiveLogs.filter((log) => {
                  if (!searchLower) return true;
                  return (
                    log.id.toLowerCase().includes(searchLower) ||
                    log.process.toLowerCase().includes(searchLower) ||
                    log.currentStage.toLowerCase().includes(searchLower)
                  );
                });

                const dealColumns: TableColumn<CallLog>[] = [
                  {
                    key: "id",
                    header: "Process ID",
                    render: (log) => {
                      const rawId = (log as any).processId || log.id || "";
                      const clMatch = rawId.match(/CL-\d+/i) || (log.clientId ? String(log.clientId).match(/CL-\d+/i) : null);
                      const formattedId = clMatch
                        ? `PRC-${clMatch[0].toUpperCase()}`
                        : rawId.startsWith("CALL-")
                          ? `PRC-${rawId.replace("CALL-", "")}`
                          : (rawId.startsWith("PRC-") ? rawId : `PRC-${rawId}`);
                      return (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedProcessLog(log);
                            setProcessDetailTab("general");
                            setShowProcessDetailDrawer(true);
                          }}
                          className="font-mono text-xs font-semibold text-brand-fg hover:text-primary-fg-700-alt hover:underline cursor-pointer tracking-tight"
                          style={{ fontFamily: "JetBrains Mono, monospace" }}
                          title="Open process details"
                        >
                          {formattedId}
                        </button>
                      );
                    },
                  },
                  {
                    key: "title",
                    header: "Title",
                    render: (log) => {
                      const clientName = log.client || client.name || "Client";
                      const dateStr = log.date || (log as any).timestamp?.slice(0, 10) || "2026-10-15";
                      const titleStr = `${clientName}_Process_${dateStr}`;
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
                    key: "currentStage",
                    header: "Stage",
                    render: (log) => {
                      const stageObjs = getDealStageObjectsForProcess(log.process, log.currentStage);
                      return (
                        <SegmentedStageBar
                          stages={stageObjs}
                          currentStageName={log.currentStage}
                          onStageSelect={(stg) => handleUpdateLogStage(log, stg.name)}
                        />
                      );
                    },
                  },
                  {
                    key: "client",
                    header: "Client",
                    render: (log) => (
                      <span
                        className="cursor-pointer hover:underline font-semibold text-xs"
                        style={{ color: "#1A73E8", fontFamily: "DM Sans, sans-serif" }}
                      >
                        {log.client || client.name}
                      </span>
                    ),
                  },
                  {
                    key: "date",
                    header: "Created",
                    render: (log) => (
                      <span className="text-xs text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
                        {log.date || "2024-04-13 14:30"}
                      </span>
                    ),
                  },
                  {
                    key: "activity",
                    header: "Activity",
                    render: (log) => (
                      <div className="flex items-center justify-start gap-1.5 text-xs whitespace-nowrap">
                        <span style={{ color: log.status === "Pending" ? "#DC2626" : "#64748B", fontFamily: "Outfit, sans-serif" }}>
                          {log.status === "Pending" ? "Scheduled call" : "Last contact"} - {log.date ? new Date(log.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Apr 13"}
                        </span>
                        <span className="text-fg-faint">•</span>
                        <span className="truncate max-w-[140px]" style={{ color: "var(--fg-subtle-alt3)", fontFamily: "Outfit, sans-serif" }}>
                          {log.status === "Pending" ? "Follow up needed" : log.currentStage}
                        </span>
                      </div>
                    ),
                  },
                  {
                    key: "responsible",
                    header: "Responsible",
                    render: (log) => (
                      <span className="text-xs text-fg-soft-alt2" style={{ fontFamily: "Outfit, sans-serif" }}>
                        {(client as any).responsible || (log as any).responsible || "Unassigned"}
                      </span>
                    ),
                  },
                  {
                    key: "alert",
                    header: "Alert",
                    render: () => <span className="text-xs font-medium text-fg-subtle">—</span>,
                  },
                ];

                return (
                  <div className="space-y-3">
                    {/* Topbar powered by PageTopBar component matching /deal */}
                    <div className="relative">
                      <PageTopBar
                        leftElement={
                          <div className="flex items-center gap-1.5">
                            {/* Process Filter Dropdown matching Deals.tsx */}
                            <div className="relative shrink-0">
                              <button
                                type="button"
                                onClick={() => setShowDealProcessesDropdown(!showDealProcessesDropdown)}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-subtle hover:bg-surface-muted-alt border border-line-alt rounded-lg text-xs font-medium text-fg-secondary-alt transition-colors cursor-pointer"
                                style={{ fontFamily: "Outfit, sans-serif" }}
                              >
                                <span className="truncate max-w-[160px] font-semibold text-fg-soft-alt2">
                                  {selectedDealProcessFilter}
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt shrink-0" />
                              </button>

                              {showDealProcessesDropdown && (
                                <>
                                  <div
                                    className="fixed inset-0 z-40"
                                    onClick={() => setShowDealProcessesDropdown(false)}
                                  />
                                  <div className="absolute top-full left-0 mt-1.5 w-64 bg-surface border border-border rounded-xl shadow-xl z-50 py-1.5 overflow-hidden">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedDealProcessFilter("All Processes");
                                        setShowDealProcessesDropdown(false);
                                      }}
                                      className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${selectedDealProcessFilter === "All Processes"
                                        ? "bg-primary/10 text-primary font-semibold"
                                        : "text-fg-secondary-alt hover:bg-muted"
                                        }`}
                                      style={{ fontFamily: "Outfit, sans-serif" }}
                                    >
                                      <div className="flex items-center gap-2">
                                        <span className="font-semibold">All Processes</span>
                                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-surface-muted text-fg-tertiary font-bold">
                                          {allClientLogs.length}
                                        </span>
                                      </div>
                                      {selectedDealProcessFilter === "All Processes" && (
                                        <Check className="w-3.5 h-3.5 text-primary shrink-0 ml-2" />
                                      )}
                                    </button>
                                    <div className="h-px bg-surface-muted-alt my-1" />
                                    {availableProcesses.map((process) => {
                                      const isEnrolled = clientProcesses.some((cp) => cp.toLowerCase() === process.toLowerCase());
                                      return (
                                        <button
                                          key={process}
                                          type="button"
                                          onClick={() => {
                                            setSelectedDealProcessFilter(process);
                                            setShowDealProcessesDropdown(false);
                                          }}
                                          className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${selectedDealProcessFilter === process
                                            ? "bg-primary/10 text-primary font-semibold"
                                            : "text-fg-secondary-alt hover:bg-muted"
                                            }`}
                                          style={{ fontFamily: "Outfit, sans-serif" }}
                                        >
                                          <div className="flex items-center gap-1.5 truncate">
                                            <span className="truncate">{process}</span>
                                            {isEnrolled && (
                                              <span className="w-1.5 h-1.5 rounded-full bg-primary-500 shrink-0" title="Enrolled" />
                                            )}
                                          </div>
                                          {selectedDealProcessFilter === process && (
                                            <Check className="w-3.5 h-3.5 text-primary shrink-0 ml-2" />
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        }
                        searchQuery={processSearchQuery}
                        onSearchChange={setProcessSearchQuery}
                        searchPlaceholder="Search processes..."
                        resultsCount={filteredClientDealLogs.length}
                        primaryAction={{
                          label: "Assign Process",
                          onClick: () => setIsAssignProcessOpen((prev) => !prev),
                          icon: <Plus className="w-4 h-4" />,
                          className: "bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis cursor-pointer shadow-xs",
                        }}
                      />

                      {/* Assign Process Popover */}
                      {isAssignProcessOpen && (
                        <div
                          className="absolute right-0 top-full mt-2 w-80 bg-surface rounded-2xl shadow-xl border border-line-alt p-4 z-30 animate-in fade-in zoom-in-95 duration-150"
                          style={{ fontFamily: "DM Sans, sans-serif" }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between pb-2.5 border-b border-line-subtle-alt mb-3">
                            <h4 className="text-sm font-bold text-fg-alt">Assign Process</h4>
                            <button
                              type="button"
                              onClick={() => setIsAssignProcessOpen(false)}
                              className="p-1 hover:bg-surface-muted-alt rounded-lg text-fg-subtle-alt hover:text-fg-tertiary-alt transition-colors cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="space-y-3">
                            <div>
                              <label className="block text-xs font-semibold text-fg-secondary-alt mb-1">Process</label>
                              <select
                                value={selectedAssignProcess}
                                onChange={(e) => {
                                  const proc = e.target.value;
                                  setSelectedAssignProcess(proc);
                                  const stgs = getStagesForProcess(proc);
                                  setSelectedAssignStage(stgs[0]?.label || "");
                                }}
                                className="w-full px-3 py-2 bg-surface-subtle border border-line-alt rounded-xl text-xs font-medium text-fg-soft-alt2 focus:outline-none focus:border-primary-500 cursor-pointer"
                              >
                                <option value="">Select a process...</option>
                                {availableProcesses.map((p) => (
                                  <option key={p} value={p}>{p}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-fg-secondary-alt mb-1">Stage</label>
                              <select
                                value={selectedAssignStage}
                                onChange={(e) => setSelectedAssignStage(e.target.value)}
                                disabled={!selectedAssignProcess}
                                className="w-full px-3 py-2 bg-surface-subtle border border-line-alt rounded-xl text-xs font-medium text-fg-soft-alt2 focus:outline-none focus:border-primary-500 disabled:opacity-50 cursor-pointer"
                              >
                                <option value="">Select a stage...</option>
                                {getStagesForProcess(selectedAssignProcess).map((s) => (
                                  <option key={s.id || s.label} value={s.label}>{s.label}</option>
                                ))}
                              </select>
                            </div>
                            <div className="pt-2 flex justify-end gap-2 border-t border-line-subtle-alt">
                              <button
                                type="button"
                                onClick={() => setIsAssignProcessOpen(false)}
                                className="px-3 py-1.5 border border-line-alt rounded-xl text-xs font-medium text-fg-tertiary-alt hover:bg-surface-subtle cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={handleConfirmAssignProcess}
                                disabled={!selectedAssignProcess}
                                className="px-3.5 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-fg-on-emphasis rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                              >
                                Assign
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Table View matching Deals.tsx exactly */}
                    <TableComponent
                      columns={dealColumns}
                      data={filteredClientDealLogs}
                      getRowId={(log) => log.id}
                      emptyMessage="No deals or processes found for this client in the selected workflow."
                      onRowClick={(log) => {
                        setSelectedProcessLog(log);
                        setProcessDetailTab("general");
                        setShowProcessDetailDrawer(true);
                      }}
                      rowActions={[
                        {
                          label: "View",
                          icon: <Eye className="w-3.5 h-3.5" />,
                          onClick: (log) => {
                            setSelectedProcessLog(log);
                            setProcessDetailTab("general");
                            setShowProcessDetailDrawer(true);
                          },
                        },
                        {
                          label: "Edit",
                          icon: <Pencil className="w-3.5 h-3.5" />,
                          onClick: () => {
                            toast.info("Edit coming soon");
                          },
                        },
                        {
                          label: "Delete",
                          icon: <Trash2 className="w-3.5 h-3.5 text-accent-rose-fg-500" />,
                          isDanger: true,
                          onClick: () => {
                            toast.info("Process entry removed");
                          },
                        },
                      ]}
                    />
                  </div>
                );
              })()}
            </div>
          )}

          {/* ── Forms Tab ── */}
          {activeProfileTab === "forms" && (
            <div className="space-y-4">
              <PageTopBar
                modes={[
                  { id: "forms", label: "Forms", badge: formSubmissionRows.length },
                  { id: "flows", label: "Form Flows", badge: clientFlowProgress.length },
                ]}
                activeMode={formsTabMode}
                onModeChange={(mode) => setFormsTabMode(mode as "forms" | "flows")}
                searchQuery={formSearchQuery}
                onSearchChange={setFormSearchQuery}
                searchPlaceholder={formsTabMode === "forms" ? "Search forms..." : "Search form flows..."}
              />

              {/* ── Forms mode ── */}
              {formsTabMode === "forms" && (
                <div className="bg-surface rounded-xl border border-border shadow-xs overflow-hidden">
                  <TableComponent
                    data={filteredFormSubmissionRows}
                    columns={formColumns}
                    getRowId={(row) => row.id}
                    rowActions={formRowActions}
                    onRowClick={(row) => setSelectedSubmissionForView(row.submission)}
                    enableSelection={false}
                    enableColumnCustomization={true}
                    pagination={filteredFormSubmissionRows.length > 20}
                    defaultRowsPerPage={20}
                    emptyMessage={formSearchQuery ? "No matching forms found." : "No forms submitted by this client yet."}
                  />
                </div>
              )}

              {/* ── Form Flows mode ── */}
              {formsTabMode === "flows" && (
                filteredClientFlowProgress.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-sm" style={{ color: "var(--fg-muted-alt4)", fontFamily: "Outfit, sans-serif" }}>
                      {formSearchQuery ? "No matching form flows found." : "This client hasn't started any form flow yet."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {filteredClientFlowProgress.map(({ flow, steps, status, requiredDone, requiredTotal }) => {
                      const isFlowExpanded = expandedFlowId === flow.id;
                      return (
                        <div key={flow.id} className="p-5 border border-border rounded-xl bg-surface space-y-3 shadow-sm">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <h3 className="font-bold text-[16px] text-fg-soft-alt3 truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>
                                {flow.name}
                              </h3>
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${status === "completed" ? "bg-accent-green-100 text-accent-green-fg-700" : "bg-warning-100 text-warning-fg-700"
                                  }`}
                                style={{ fontFamily: "Outfit, sans-serif" }}
                              >
                                {status === "completed" ? "Completed" : "In Progress"}
                              </span>
                            </div>

                            <button
                              onClick={() => setExpandedFlowId(isFlowExpanded ? null : flow.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-border hover:bg-surface-subtle transition-colors shrink-0"
                              style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-soft-alt3)" }}
                            >
                              View
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isFlowExpanded ? "rotate-180" : ""}`} />
                            </button>
                          </div>

                          {isFlowExpanded && (
                            <>
                              <p className="text-xs" style={{ color: "var(--fg-subtle-alt3)", fontFamily: "Outfit, sans-serif" }}>
                                {requiredDone} of {requiredTotal} required steps complete
                              </p>

                              <div className="space-y-0">
                                {steps.map(({ step, form, done, completedOn, submission }, idx) => {
                                  const stepKey = `${flow.id}-${step.formId}-${idx}`;
                                  const isStepExpanded = expandedFlowStepId === stepKey;
                                  return (
                                    <div key={stepKey} className="flex gap-3">
                                      <div className="flex flex-col items-center w-6 shrink-0">
                                        <div
                                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${done ? "bg-accent-green-100 text-accent-green-fg-700" : "bg-surface-muted-alt text-fg-subtle-alt"
                                            }`}
                                          style={{ fontFamily: "DM Sans, sans-serif" }}
                                        >
                                          {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                                        </div>
                                        {idx < steps.length - 1 && <div className="w-px flex-1 bg-surface-strong-alt mt-1 mb-1" />}
                                      </div>

                                      <div className="flex-1 py-2.5 px-4 mb-2 bg-surface-subtle rounded-xl border border-border">
                                        <div className="flex items-center justify-between gap-3">
                                          <div>
                                            <p className="text-sm font-semibold" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-soft-alt3)" }}>
                                              {form?.name ?? `Form #${step.formId}`}
                                            </p>
                                            <p className="text-xs mt-0.5" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt3)" }}>
                                              {step.required ? "Required" : "Optional"}
                                              {done && <span className="ml-2" style={{ color: "var(--fg-muted-alt4)" }}>· Completed {completedOn}</span>}
                                            </p>
                                          </div>

                                          {done && (
                                            <button
                                              onClick={() => setExpandedFlowStepId(isStepExpanded ? null : stepKey)}
                                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-border hover:bg-surface transition-colors shrink-0"
                                              style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-soft-alt3)" }}
                                            >
                                              View
                                              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isStepExpanded ? "rotate-180" : ""}`} />
                                            </button>
                                          )}
                                        </div>

                                        {isStepExpanded && submission && (
                                          <div className="mt-3 space-y-3 pt-3 border-t border-border">
                                            {Object.entries(submission.fields).map(([label, value]: [string, string]) => (
                                              <div key={label} className="bg-surface rounded-xl p-4 border border-border/60">
                                                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-subtle-alt4)" }}>
                                                  {label}
                                                </p>
                                                {typeof value === "string" && value.startsWith("data:image") ? (
                                                  <div className="border border-line rounded-lg p-2 bg-surface-subtle flex items-center justify-center max-w-xs">
                                                    <img src={value} alt={label} className="max-h-20 object-contain" />
                                                  </div>
                                                ) : (
                                                  <p className="text-sm" style={{ fontFamily: "Outfit, sans-serif", color: "var(--fg-soft-alt3)" }}>
                                                    {value}
                                                  </p>
                                                )}
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          )}

          {/* ── Appointments Tab ── */}
          {activeProfileTab === "appointments" && (() => {
            const stored = sessionStorage.getItem("appointments_v1");
            const all: any[] = stored ? JSON.parse(stored) : [];
            const clientAppts = all.filter((a: any) =>
              (client?.email && a.clientEmail && a.clientEmail.toLowerCase() === client.email.toLowerCase()) ||
              (client?.phone && a.clientPhone && a.clientPhone.replace(/\D/g, "") === client.phone.replace(/\D/g, "")) ||
              (client?.name && a.clientName && a.clientName.toLowerCase() === client.name.toLowerCase()) ||
              String(a.clientId) === String(client?.id)
            );

            const getResolvedServiceName = (appt: any) => {
              if (appt.service && appt.service !== "—") return appt.service;
              if (appt.serviceName) return appt.serviceName;
              if (appt.serviceId !== undefined && appt.serviceId !== null) {
                const fromStore = getStoredServices().find((s) => String(s.id) === String(appt.serviceId));
                if (fromStore) return fromStore.name;
              }
              if (appt.title) return appt.title;
              return "Consultation";
            };

            const searchLower = appointmentSearchQuery.toLowerCase().trim();
            const filteredAppts = clientAppts.filter((appt: any) => {
              const srvName = getResolvedServiceName(appt).toLowerCase();
              const matchesSearch =
                !searchLower ||
                (appt.title && appt.title.toLowerCase().includes(searchLower)) ||
                (appt.service && appt.service.toLowerCase().includes(searchLower)) ||
                srvName.includes(searchLower) ||
                (appt.date && appt.date.toLowerCase().includes(searchLower));
              const matchesProc =
                !selectedApptProcessFilter ||
                appt.processId === selectedApptProcessFilter ||
                appt.processName === selectedApptProc?.name ||
                !appt.processId;
              return matchesSearch && matchesProc;
            });

            const formatApptDateTime = (dateStr: string) => {
              if (!dateStr) return "—";
              try {
                const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
                if (!isNaN(d.getTime())) {
                  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                }
              } catch { }
              return dateStr;
            };

            const ALL_EMPLOYEES_MAP: Record<string, string> = {
              "1": "John Smith",
              "2": "Sarah Johnson",
              "4": "Emily Davis",
              "5": "Dr. Robert Martinez",
              "6": "Lisa Anderson",
            };

            const apptColumns: TableColumn<any>[] = [
              {
                header: "Appointment ID",
                accessorKey: "id",
                align: "left",
                render: (apt) => {
                  const formattedId = `APT-${String(apt.id).padStart(4, "0")}`;
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivityBookingValues({
                          title: apt.title || "Consultation",
                          description: apt.notes || "",
                          note: apt.notes || "",
                          tags: "",
                          processId: apt.processId || selectedApptProc.id || "",
                          stageId: apt.currentStageId || "",
                          date: apt.date || new Date().toISOString().split("T")[0],
                          startHour: 10,
                          startMinute: 0,
                          sessionType: apt.location?.toLowerCase().includes("person") ? "inPerson" : "video",
                          client: { id: client.id, name: client.name, email: client.email || "", phone: client.phone || "" },
                          provider: { id: apt.employeeId || 1, name: ALL_EMPLOYEES_MAP[String(apt.employeeId)] || "John Smith", email: "provider@healthcare.com" },
                          generateInvoice: false,
                        });
                        setShowScheduleApptFromActivity(true);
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
                  const clientName = apt.clientName || client.name || "Client";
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
                  const aptProc = appointmentProcesses.find((p) => p.id === apt.processId || p.name === apt.processId) || selectedApptProc;
                  const stages = aptProc.stages && aptProc.stages.length > 0 ? aptProc.stages : [
                    { id: "stg-1", name: "Scheduled", color: "#3B82F6" },
                    { id: "stg-2", name: "In Progress", color: "#F59E0B" },
                    { id: "stg-3", name: "Completed", color: "#10B981" },
                  ];
                  const stageKey = (apt.currentStageId || apt.stageId || "").trim();
                  const matchedStage = stageKey
                    ? stages.find(
                      (s) =>
                        s.id.toLowerCase() === stageKey.toLowerCase() ||
                        s.name.toLowerCase() === stageKey.toLowerCase() ||
                        (apt.statusLabel && s.name.toLowerCase() === apt.statusLabel.toLowerCase())
                    )
                    : (stages.find((s) => apt.statusLabel && s.name.toLowerCase() === apt.statusLabel.toLowerCase()) || stages[0]);
                  const activeIdx = matchedStage ? stages.findIndex((s) => s.id === matchedStage.id) : 0;

                  return (
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <SegmentedStageBar
                        stages={stages}
                        currentStageName={matchedStage?.name || apt.statusLabel}
                        currentStageId={matchedStage?.id || apt.currentStageId}
                        onStageSelect={(stg) => handleQuickApptStageChange(apt, stg)}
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
                    className="font-medium text-xs text-fg cursor-pointer hover:text-primary-fg-600 hover:underline"
                    style={{ fontFamily: "DM Sans, sans-serif" }}
                  >
                    {apt.clientName || client.name}
                  </span>
                ),
              },
              {
                header: "Date",
                accessorKey: "date",
                align: "left",
                render: (apt) => (
                  <span className="text-xs text-fg-soft font-medium" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    {formatApptDateTime(apt.date)}
                  </span>
                ),
              },
              {
                header: "Time",
                accessorKey: "time",
                align: "left",
                render: (apt) => (
                  <span className="text-xs text-fg-tertiary tabular-nums" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    {apt.time ? `${apt.time} (${apt.duration || 60}m)` : "10:00 AM (60m)"}
                  </span>
                ),
              },
              {
                header: "Provider",
                accessorKey: "employeeId",
                align: "left",
                render: (apt) => (
                  <span className="text-xs text-fg-secondary font-medium truncate">
                    {ALL_EMPLOYEES_MAP[String(apt.employeeId)] || apt.provider?.name || "John Smith"}
                  </span>
                ),
              },
              {
                header: "Service",
                accessorKey: "serviceId",
                align: "left",
                render: (apt) => (
                  <span className="text-xs font-semibold text-fg-soft truncate">
                    {getResolvedServiceName(apt)}
                  </span>
                ),
              },
              {
                header: "Mode",
                accessorKey: "sessionType",
                align: "left",
                render: (apt) => {
                  const online = isOnlineAppointment(apt);
                  return online ? (
                    <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setJoinPopupAppt(apt)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-primary-50 text-primary-fg-700 border border-primary-200/70 hover:bg-primary-100 cursor-pointer transition-colors"
                      >
                        <Video className="w-3 h-3" />
                        <span>{getMeetingProviderLabel(apt.meetingProvider)}</span>
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface-muted text-fg-tertiary">
                      <MapPin className="w-3 h-3" />
                      <span>{apt.roomNumber ? `Room ${apt.roomNumber}` : apt.location || "In-Person"}</span>
                    </span>
                  );
                },
              },
            ];

            return (
              <div className="space-y-4" key={appointmentRefreshKey}>
                {/* TopBar matching Appointments.tsx exactly */}
                <PageTopBar
                  leftElement={
                    <div className="flex items-center gap-1.5">
                      {/* Workflow selection - ONLY appointment workflows, NO 'all' */}
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowApptProcessesDropdown(!showApptProcessesDropdown)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-subtle hover:bg-surface-muted-alt border border-line-alt rounded-lg text-xs font-medium text-fg-secondary-alt transition-colors cursor-pointer"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                          title="Select Workflow"
                        >
                          <span className="truncate max-w-[160px] font-semibold text-fg-soft-alt2">
                            {selectedApptProc?.name || "Appointment Scheduling"}
                          </span>
                          <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt shrink-0" />
                        </button>

                        {showApptProcessesDropdown && (
                          <>
                            <div
                              className="fixed inset-0 z-40"
                              onClick={() => setShowApptProcessesDropdown(false)}
                            />
                            <div className="absolute top-full left-0 mt-1.5 w-64 bg-surface border border-line-alt rounded-xl shadow-xl z-50 py-1.5 overflow-hidden">
                              {appointmentProcesses.map((proc) => (
                                <button
                                  key={proc.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedApptProcessFilter(proc.id);
                                    setShowApptProcessesDropdown(false);
                                  }}
                                  className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${selectedApptProcessFilter === proc.id
                                    ? "bg-primary-50/80 text-primary-fg-600 font-semibold"
                                    : "text-fg-secondary-alt hover:bg-surface-subtle"
                                    }`}
                                  style={{ fontFamily: "Outfit, sans-serif" }}
                                >
                                  <span className="truncate">{proc.name}</span>
                                  {selectedApptProcessFilter === proc.id && (
                                    <Check className="w-3.5 h-3.5 text-primary-fg-600 shrink-0 ml-2" />
                                  )}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  }
                  searchQuery={appointmentSearchQuery}
                  onSearchChange={setAppointmentSearchQuery}
                  searchPlaceholder="Search appointments (client, email, notes)..."
                  resultsCount={filteredAppts.length}
                  primaryAction={{
                    label: "Book Appointment",
                    onClick: () => {
                      if (!hasAppointmentAutomation(selectedApptProc.id)) {
                        toast.error("Please build an automation first before booking appointments. Navigate to Automation to configure workflow rules.");
                        return;
                      }
                      setActivityBookingValues({
                        title: "Consultation Appointment",
                        description: "",
                        note: "",
                        tags: "",
                        processId: selectedApptProc.id || "",
                        stageId: "",
                        date: new Date().toISOString().split("T")[0],
                        startHour: 10,
                        startMinute: 0,
                        sessionType: "video",
                        client: { id: client.id, name: client.name, email: client.email || "", phone: client.phone || "" },
                        provider: { id: 1, name: "John Smith", email: "john.smith@healthcare.com" },
                        generateInvoice: hasAppointmentInvoiceAutomation(selectedApptProc.id),
                      });
                      setShowScheduleApptFromActivity(true);
                    },
                    icon: <Plus className="w-4 h-4" />,
                    className: "bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis",
                  }}
                />

                {!hasAppointmentAutomation(selectedApptProc.id) && (
                  <div className="mb-4 px-4 py-2.5 bg-warning-50/90 border border-warning-200/90 rounded-xl text-xs font-medium text-warning-fg-800 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-warning-500 animate-pulse" />
                      Appointment booking is locked — please build the automation first in the Automation page.
                    </span>
                    <Link to="/automation" className="text-primary-fg-600 hover:underline font-semibold text-xs ml-2">
                      Build automation &rarr;
                    </Link>
                  </div>
                )}

                {/* TableComponent matching Appointments.tsx */}
                <TableComponent
                  columns={apptColumns}
                  data={filteredAppts}
                  getRowId={(apt) => apt.id}
                  emptyMessage={clientAppts.length === 0 ? "No appointments yet for this client." : "No appointments match your search."}
                  rowActions={[
                    {
                      label: "Join Call",
                      icon: <Video className="w-3.5 h-3.5 text-primary-fg-600" />,
                      hidden: (apt: any) => !isOnlineAppointment(apt) || !apt.meetingUrl,
                      onClick: (apt) => {
                        setJoinPopupAppt(apt);
                      },
                    },
                    {
                      label: "View Details",
                      icon: <Calendar className="w-3.5 h-3.5 text-primary-fg-600" />,
                      onClick: (apt) => {
                        setActivityBookingValues({
                          title: apt.title || "Consultation",
                          description: apt.notes || "",
                          note: apt.notes || "",
                          tags: "",
                          processId: apt.processId || selectedApptProc.id || "",
                          stageId: apt.currentStageId || "",
                          date: apt.date || new Date().toISOString().split("T")[0],
                          startHour: 10,
                          startMinute: 0,
                          sessionType: "video",
                          client: { id: client.id, name: client.name, email: client.email || "", phone: client.phone || "" },
                          provider: { id: apt.employeeId || 1, name: ALL_EMPLOYEES_MAP[String(apt.employeeId)] || "John Smith", email: "provider@healthcare.com" },
                          generateInvoice: false,
                        });
                        setShowScheduleApptFromActivity(true);
                      },
                    },
                    {
                      label: "Edit Details",
                      icon: <Pencil className="w-3.5 h-3.5 text-accent-indigo-fg-600" />,
                      onClick: (apt) => {
                        setActivityBookingValues({
                          title: apt.title || "Consultation",
                          description: apt.notes || "",
                          note: apt.notes || "",
                          tags: "",
                          processId: apt.processId || selectedApptProc.id || "",
                          stageId: apt.currentStageId || "",
                          date: apt.date || new Date().toISOString().split("T")[0],
                          startHour: 10,
                          startMinute: 0,
                          sessionType: "video",
                          client: { id: client.id, name: client.name, email: client.email || "", phone: client.phone || "" },
                          provider: { id: apt.employeeId || 1, name: ALL_EMPLOYEES_MAP[String(apt.employeeId)] || "John Smith", email: "provider@healthcare.com" },
                          generateInvoice: false,
                        });
                        setShowScheduleApptFromActivity(true);
                      },
                    },
                    {
                      label: "Mark as Complete",
                      icon: <CheckCircle className="w-3.5 h-3.5 text-success-fg-600" />,
                      hidden: (apt: any) => apt.status === "completed",
                      onClick: (apt) => {
                        handleUpdateApptStatus(apt.id, "completed");
                      },
                    },
                    {
                      label: "No Show",
                      icon: <UserX className="w-3.5 h-3.5 text-fg-tertiary" />,
                      hidden: (apt: any) => apt.status === "no-show" || apt.status === "no_show" || apt.status === "cancelled",
                      onClick: (apt) => {
                        try {
                          appointmentService.markNoShow(apt.id);
                          setAppointmentRefreshKey((k) => k + 1);
                          toast.success("Appointment marked as No Show");
                        } catch {
                          handleUpdateApptStatus(apt.id, "no-show");
                        }
                      },
                    },
                    {
                      label: "Cancel / Delete",
                      icon: <Trash2 className="w-3.5 h-3.5 text-accent-rose-fg-600" />,
                      isDanger: true,
                      onClick: (apt) => handleDeleteAppt(apt.id),
                    },
                  ]}
                />
              </div>
            );
          })()}

          {/* ── Billing Tab (Invoices, Claims, Payments, Payers) ── */}
          {activeProfileTab === "billing" && (() => {
            const isNonPatientContact = ["lead", "supplier", "vendor"].includes((clientContactType || "").trim().toLowerCase());
            const showInsuranceModes = !isNonPatientContact && !isNewClient;
            const effectiveBillingMode: "invoices" | "claims" | "payments" | "payers" =
              !showInsuranceModes && (billingMode === "claims" || billingMode === "payers")
                ? "invoices"
                : billingMode;

            const allClientInvoices = getInvoicesByClient(client.id);
            const clientPoliciesCount = showInsuranceModes
              ? getPoliciesForClient(String(client.id)).length
              : 0;
            const clientClaimsCount = showInsuranceModes
              ? getStoredClaims().filter((c) =>
                  c.clientId ? String(c.clientId) === String(client.id) : String(c.patientId) === String(client.id)
                ).length
              : 0;

            const clientInvoiceIds = new Set(allClientInvoices.map((inv) => inv.id));
            const clientPaymentRows = (allContextPayments || [])
              .filter((p: any) => !p.paymentEntityId && (String(p.clientId) === String(client.id) || (p.invoiceId && clientInvoiceIds.has(p.invoiceId))))
              .map((p: any, idx: number) => {
                const matchedInv = allClientInvoices.find((inv) => inv.id === p.invoiceId);
                const shortId = /^pay_\d+$/.test(String(p.id)) ? String(p.id) : `pay_${idx + 1}`;
                const amt = Number(p.amount) || 0;
                const isRefundRow = amt < 0 || String(p.paymentType || "").toLowerCase() === "refund";
                const isUnlinkedRow = !isRefundRow && (!p.invoiceId || p.invoiceId === "UNLINKED" || Boolean(p.isUnlinked));
                const entityTypeLabel = isRefundRow ? "Refund" : isUnlinkedRow ? "Deposit" : "Invoice";
                const date =
                  p.date ||
                  (p.paidAt ? String(p.paidAt).slice(0, 10) : "") ||
                  (p.createdAt ? String(p.createdAt).slice(0, 10) : "") ||
                  "—";
                const refId =
                  entityTypeLabel === "Refund"
                    ? p.reference || "—"
                    : matchedInv?.invoiceNumber || (p.invoiceId && p.invoiceId !== "UNLINKED" ? p.invoiceId : "Unlinked");
                return {
                  ...p,
                  shortId,
                  amt,
                  isRefundRow,
                  entityTypeLabel,
                  date,
                  refId,
                  matchedInv,
                };
              });

            const paymentSearchLower = billingSearchQuery.toLowerCase().trim();
            const filteredPaymentRows = clientPaymentRows.filter((row: any) => {
              if (!paymentSearchLower) return true;
              return `${row.shortId} ${row.refId} ${row.method || ""} ${row.paymentType || ""} ${row.entityTypeLabel}`
                .toLowerCase()
                .includes(paymentSearchLower);
            });

            const filteredInvoices = allClientInvoices.filter((inv) => {
              const searchLower = invoiceSearchQuery.toLowerCase().trim();
              const matchesSearch =
                !searchLower ||
                inv.id.toLowerCase().includes(searchLower) ||
                (inv.appointmentTitle && inv.appointmentTitle.toLowerCase().includes(searchLower)) ||
                (inv.lineItems && inv.lineItems.some((li: any) => li.description?.toLowerCase().includes(searchLower)));

              let matchesStatus = true;
              if (invoiceStatusFilter !== "all") {
                matchesStatus = inv.status === invoiceStatusFilter;
              }

              return matchesSearch && matchesStatus;
            });

            const paymentColumns: TableColumn<any>[] = [
              {
                id: "paymentId",
                header: "Payment ID",
                align: "left",
                render: (row) => (
                  <span className="font-mono font-bold text-xs text-fg-secondary">{row.shortId}</span>
                ),
              },
              {
                id: "date",
                header: "Date",
                align: "left",
                render: (row) => (
                  <span className="text-xs text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {row.date}
                  </span>
                ),
              },
              {
                id: "type",
                header: "Type",
                align: "left",
                render: (row) => (
                  <span className="inline-flex rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-bold text-fg-secondary">
                    {row.entityTypeLabel}
                  </span>
                ),
              },
              {
                id: "reference",
                header: "Reference",
                align: "left",
                render: (row) =>
                  row.matchedInv ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedInvoiceForDrawer(row.matchedInv);
                        setIsInvoiceDrawerOpen(true);
                      }}
                      className="font-mono text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer"
                    >
                      {row.refId}
                    </button>
                  ) : (
                    <span className="font-mono text-xs text-fg-secondary">{row.refId}</span>
                  ),
              },
              {
                id: "method",
                header: "Method",
                align: "left",
                render: (row) => (
                  <span className="text-xs text-fg-secondary">{row.method || "—"}</span>
                ),
              },
              {
                id: "paymentType",
                header: "Payment Type",
                align: "left",
                render: (row) => (
                  <span className="text-xs text-fg-secondary">{row.paymentType || "Self-Pay"}</span>
                ),
              },
              {
                id: "amount",
                header: "Amount",
                align: "right",
                render: (row) => {
                  const absVal = Math.abs(row.amt);
                  return (
                    <span
                      className={`text-xs font-semibold font-mono tabular-nums ${
                        row.isRefundRow ? "text-rose-600" : "text-fg"
                      }`}
                    >
                      {row.isRefundRow ? `-$${absVal.toFixed(2)}` : `$${absVal.toFixed(2)}`}
                    </span>
                  );
                },
              },
            ];

            const invoiceColumns: TableColumn<ClientInvoice>[] = [
              {
                id: "invoiceId",
                header: "Invoice ID",
                align: "left",
                render: (inv) => (
                  <button
                    onClick={() => {
                      setSelectedInvoiceForDrawer(inv);
                      setIsInvoiceDrawerOpen(true);
                    }}
                    className="hover:underline hover:text-primary-fg-600 transition-colors text-left font-mono font-bold text-xs text-fg-secondary cursor-pointer"
                  >
                    {inv.id}
                  </button>
                ),
              },
              {
                id: "processId",
                header: "Process ID",
                align: "left",
                render: (inv) => {
                  const procId = inv.processId || invoiceProcess.id || "PROC-INV-01";
                  return (
                    <span
                      className="font-mono text-xs font-semibold text-fg-tertiary bg-surface-muted/80 px-2 py-0.5 rounded border border-line/60"
                      style={{ fontFamily: "JetBrains Mono, monospace" }}
                    >
                      {procId}
                    </span>
                  );
                },
              },
              {
                id: "title",
                header: "Title",
                align: "left",
                render: (inv) => {
                  const clientName = inv.clientName || client.name || "Client";
                  const dateStr = inv.issueDate || (inv.createdAt ? inv.createdAt.slice(0, 10) : "2026-10-15");
                  const titleStr = `${clientName}_Invoice_${dateStr}`;
                  return (
                    <span
                      className="font-medium text-xs text-fg-soft truncate max-w-[200px] inline-block"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                      title={titleStr}
                    >
                      {titleStr}
                    </span>
                  );
                },
              },
              {
                id: "client",
                header: "Client",
                align: "left",
                render: (inv) => (
                  <span
                    className="text-left font-bold text-xs text-[#1A73E8]"
                    style={{ fontFamily: "DM Sans, sans-serif" }}
                  >
                    {inv.clientName || client.name}
                  </span>
                ),
              },
              {
                id: "amount",
                header: "Amount",
                align: "center",
                render: (inv) => (
                  <span className="font-bold text-xs text-fg font-mono">
                    ${inv.total.toFixed(2)}
                  </span>
                ),
              },
              {
                id: "balance",
                header: "Balance",
                align: "center",
                render: (inv) => (
                  <span className="font-bold text-xs text-fg-secondary font-mono">
                    ${(inv.status === "paid" || inv.status === "void" ? 0 : Math.max(0, inv.total - (inv.amountPaid || 0))).toFixed(2)}
                  </span>
                ),
              },
              {
                id: "stage",
                header: "Stage",
                align: "center",
                render: (inv) => {
                  return (
                    <div className="flex items-center justify-center">
                      <InvoiceProgressBar
                        status={inv.status}
                        currentStageId={inv.currentStageId}
                        stages={invoiceProcess.stages}
                        onStatusChange={(newSt) => handleUpdateInvoiceStatus(inv.id, newSt)}
                        interactive={true}
                        logId={inv.id}
                      />
                    </div>
                  );
                },
              },
              {
                id: "dueDate",
                header: "Due Date",
                align: "left",
                render: (inv) => (
                  <span
                    className="text-xs font-semibold"
                    style={{ color: inv.status === "overdue" ? "#DC2626" : "#475569", fontFamily: "Outfit, sans-serif" }}
                  >
                    {inv.dueDate || "—"}
                  </span>
                ),
              },
              {
                id: "created",
                header: "Created",
                align: "left",
                render: (inv) => (
                  <span className="text-[11px] text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {(inv.createdAt || new Date().toISOString()).replace("T", " ").substring(0, 16)}
                  </span>
                ),
              },
              {
                id: "lastActivity",
                header: "Last Activity",
                align: "left",
                render: (inv) => (
                  <span
                    className="text-xs font-medium"
                    style={{ color: inv.status === "overdue" ? "#DC2626" : "#475569", fontFamily: "Outfit, sans-serif" }}
                  >
                    {getInvoiceActivityText(inv)}
                  </span>
                ),
              },
              {
                id: "responsible",
                header: "Responsible",
                align: "left",
                render: (inv) => (
                  <span className="text-xs font-medium text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {inv.createdBy === "system" ? "Automated Flow" : (inv.createdBy || "John Smith")}
                  </span>
                ),
              },
            ];

            return (
              <div className="space-y-4">
                <UnlinkedBanner clientId={client.id} clientName={client.name} card />
                {/* PageTopBar for Billing (Invoices, Claims, Payments, Payers) */}
                <PageTopBar
                  modes={[
                    { id: "invoices", label: "Invoices", badge: allClientInvoices.length },
                    ...(showInsuranceModes ? [{ id: "claims", label: "Claims", badge: clientClaimsCount }] : []),
                    { id: "payments", label: "Payments", badge: clientPaymentRows.length },
                    ...(showInsuranceModes ? [{ id: "payers", label: "Payers", badge: clientPoliciesCount }] : []),
                  ]}
                  activeMode={effectiveBillingMode}
                  onModeChange={(m) => {
                    setBillingMode(m as "invoices" | "claims" | "payments" | "payers");
                    setBillingSearchQuery("");
                  }}
                  searchQuery={effectiveBillingMode === "invoices" ? invoiceSearchQuery : billingSearchQuery}
                  onSearchChange={(q) =>
                    effectiveBillingMode === "invoices"
                      ? setInvoiceSearchQuery(q)
                      : setBillingSearchQuery(q)
                  }
                  searchPlaceholder={
                    effectiveBillingMode === "invoices"
                      ? "Search invoices..."
                      : effectiveBillingMode === "claims"
                      ? "Search claims..."
                      : effectiveBillingMode === "payments"
                      ? "Search payments..."
                      : "Search payers..."
                  }
                  filterPresets={
                    effectiveBillingMode === "invoices"
                      ? [
                          {
                            id: "all",
                            label: "All Invoices",
                            count: allClientInvoices.length,
                            isActive: invoiceStatusFilter === "all" && !invoiceSearchQuery,
                            onClick: () => {
                              setInvoiceStatusFilter("all");
                              setInvoiceSearchQuery("");
                            },
                          },
                          {
                            id: "paid",
                            label: "Paid Invoices",
                            count: allClientInvoices.filter((i) => i.status === "paid").length,
                            isActive: invoiceStatusFilter === "paid",
                            onClick: () => setInvoiceStatusFilter("paid"),
                          },
                          {
                            id: "overdue",
                            label: "Overdue Invoices",
                            count: allClientInvoices.filter((i) => i.status === "overdue").length,
                            isActive: invoiceStatusFilter === "overdue",
                            onClick: () => setInvoiceStatusFilter("overdue"),
                          },
                          {
                            id: "draft",
                            label: "Draft Invoices",
                            count: allClientInvoices.filter((i) => i.status === "draft").length,
                            isActive: invoiceStatusFilter === "draft",
                            onClick: () => setInvoiceStatusFilter("draft"),
                          },
                        ]
                      : undefined
                  }
                  secondaryActions={
                    effectiveBillingMode === "invoices" ? (
                      <button
                        type="button"
                        onClick={() => setIsRecordPaymentOpen(true)}
                        className="px-3.5 h-[36px] bg-surface hover:bg-surface-subtle text-fg-secondary border border-border rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shadow-2xs shrink-0 cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                        title="Add payment"
                      >
                        <Wallet className="w-3.5 h-3.5 text-fg-tertiary" />
                        <span>Add payment</span>
                      </button>
                    ) : undefined
                  }
                  primaryAction={
                    effectiveBillingMode === "invoices"
                      ? {
                          label: "Create Invoice",
                          icon: <Plus className="w-3.5 h-3.5" />,
                          onClick: () => {
                            if (!hasInvoiceAutomation(selectedDealProcessFilter)) {
                              toast.error("Please build an automation first before creating invoices. Navigate to Automation to configure workflow rules.");
                              return;
                            }
                            setIsCreateInvoiceDrawerOpen(true);
                          },
                          className: "bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis",
                        }
                      : effectiveBillingMode === "claims"
                      ? {
                          label: "New Claim",
                          icon: <Plus className="w-3.5 h-3.5" />,
                          onClick: () => setInsuranceClaimOpen(true),
                          className: "bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis",
                        }
                      : effectiveBillingMode === "payments"
                      ? {
                          label: "Add Payment",
                          icon: <Plus className="w-3.5 h-3.5" />,
                          onClick: () => setIsRecordPaymentOpen(true),
                          className: "bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis",
                        }
                      : {
                          label: "Add Payer",
                          icon: <Plus className="w-3.5 h-3.5" />,
                          onClick: () => setAddPayerTrigger((v) => v + 1),
                          className: "bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis",
                        }
                  }
                />

                {effectiveBillingMode === "invoices" && (
                  <TableComponent
                    columns={invoiceColumns}
                    data={filteredInvoices}
                    getRowId={(inv) => inv.id}
                    onRowClick={(inv) => {
                      setSelectedInvoiceForDrawer(inv);
                      setIsInvoiceDrawerOpen(true);
                    }}
                    rowActions={[
                      {
                        label: "Add Payment",
                        icon: <CreditCard className="w-3.5 h-3.5 text-success-fg-600" />,
                        onClick: (inv) => {
                          if (inv.status !== "paid" && inv.status !== "void") {
                            setSelectedInvoiceForDrawer(inv);
                            setIsRecordPaymentOpen(true);
                          } else {
                            toast.error("Invoice is already paid or void");
                          }
                        },
                      },
                      {
                        label: "View Invoice",
                        icon: <Eye className="w-3.5 h-3.5 text-primary-fg-600" />,
                        onClick: (inv) => {
                          setSelectedInvoiceForDrawer(inv);
                          setIsInvoiceDrawerOpen(true);
                        },
                      },
                      {
                        label: "Delete / Void",
                        icon: <Trash2 className="w-3.5 h-3.5 text-accent-rose-fg-600" />,
                        isDanger: true,
                        onClick: (inv) => {
                          if (inv.status === "draft") {
                            deleteInvoice(inv.id);
                            toast.success(`Draft invoice ${inv.id} deleted`);
                          } else {
                            voidInvoice(inv.id);
                            toast.success(`Invoice ${inv.id} voided`);
                          }
                        },
                      },
                    ]}
                    emptyMessage={allClientInvoices.length === 0 ? "No invoices found for this client." : "No invoices match your filter."}
                  />
                )}

                {effectiveBillingMode === "payments" && (
                  <TableComponent
                    columns={paymentColumns}
                    data={filteredPaymentRows}
                    getRowId={(row) => String(row.id || row.shortId)}
                    onRowClick={(row) => {
                      if (row.matchedInv) {
                        setSelectedInvoiceForDrawer(row.matchedInv);
                        setIsInvoiceDrawerOpen(true);
                      }
                    }}
                    emptyMessage={clientPaymentRows.length === 0 ? "No payments recorded for this client yet." : "No payments match your search."}
                  />
                )}

                {(effectiveBillingMode === "claims" || effectiveBillingMode === "payers") && showInsuranceModes && (
                  <>
                    <ClientInsuranceTab
                      clientId={String(client.id)}
                      client={client}
                      onNewClaim={() => setInsuranceClaimOpen(true)}
                      externalMode={effectiveBillingMode}
                      externalSearch={billingSearchQuery}
                      hideTopBar
                      addPayerTrigger={addPayerTrigger}
                    />
                    {insuranceClaimOpen && (
                      <CreateClaimDrawer
                        isOpen
                        onClose={() => setInsuranceClaimOpen(false)}
                        initialClientId={String(client.id)}
                        onClaimCreated={() => setInsuranceClaimOpen(false)}
                      />
                    )}
                  </>
                )}
              </div>
            );
          })()}

          {activeProfileTab === "calls" && <ClientCallsTab clientId={String(client.id)} clientName={client.name} />}

          {activeProfileTab === "tasks" && <ContactTasksTab clientId={String(client.id)} clientName={client.name} />}

          {activeProfileTab === "documents" && (
            <DocumentsTab client={client} entityType="client" />
          )}

          {/* ── Session Notes (EHR Chart) Tab ── */}
          {activeProfileTab === "session-notes" && (
            <SessionNotesPanel
              client={{
                id: String(client.id),
                name: client.name,
                email: client.email,
                phone: client.phone,
              }}
            />
          )}

          {/* ── Transcripts Tab (Matches AI Scribe Page Table Layout) ── */}
          {activeProfileTab === "products" && (() => {
            const assignedIds = new Set(clientProductList.map((p) => p.id));
            const unassignedServices = globalServiceList.filter(
              (s) => !assignedIds.has(s.id) &&
                (s.name.toLowerCase().includes(assignSearch.toLowerCase()) ||
                  s.description.toLowerCase().includes(assignSearch.toLowerCase()) ||
                  (s.cptCode && s.cptCode.toLowerCase().includes(assignSearch.toLowerCase())))
            );
            const filteredClientProducts = clientProductList.filter(
              (p) =>
                p.name.toLowerCase().includes(productSearchQuery.toLowerCase()) ||
                p.description.toLowerCase().includes(productSearchQuery.toLowerCase()) ||
                (p.cptCode && p.cptCode.toLowerCase().includes(productSearchQuery.toLowerCase()))
            );
            const filteredEmpsProduct = SVC_EMPLOYEES.filter((e) =>
              e.name.toLowerCase().includes(empSearchProduct.toLowerCase())
            );
            const toggleEmpProduct = (id: number | string) =>
              setNewProductForm((f) => ({
                ...f,
                assignedEmployeeIds: f.assignedEmployeeIds.includes(id as any)
                  ? f.assignedEmployeeIds.filter((e) => e !== id)
                  : [...f.assignedEmployeeIds, id as any],
              }));

            return (
              <div className="space-y-4">
                {/* Toolbar */}
                <div className="flex items-center gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-subtle-alt" />
                    <input
                      type="text"
                      placeholder="Search assigned products..."
                      value={productSearchQuery}
                      onChange={(e) => setProductSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-line-alt rounded-xl text-sm bg-surface focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 transition-all"
                      style={{ fontFamily: "DM Sans, sans-serif" }}
                    />
                  </div>
                  {/* Assign Product Dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => { setShowAssignDropdown(!showAssignDropdown); setAssignSearch(""); }}
                      className="flex items-center gap-2 px-4 py-2 border border-line-alt rounded-xl text-sm font-semibold text-fg-secondary-alt bg-surface hover:bg-surface-subtle transition-colors shadow-xs cursor-pointer"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <Plus className="w-4 h-4" /> Assign Product
                    </button>
                    {showAssignDropdown && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => { setShowAssignDropdown(false); setAssignSearch(""); }} />
                        <div
                          className="absolute right-0 mt-2 z-50 bg-surface border border-line-alt rounded-2xl shadow-xl overflow-hidden"
                          style={{ width: "320px" }}
                        >
                          {/* Dropdown header */}
                          <div className="px-4 pt-3 pb-2 border-b border-line-subtle-alt">
                            <p className="text-xs font-semibold text-fg-muted-alt uppercase tracking-wider mb-2" style={{ fontFamily: "Outfit, sans-serif" }}>Assign Existing Product</p>
                            <div className="relative">
                              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-fg-subtle-alt" />
                              <input
                                type="text"
                                placeholder="Search products..."
                                value={assignSearch}
                                onChange={(e) => setAssignSearch(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                className="w-full pl-8 pr-3 py-1.5 border border-line-alt rounded-lg text-xs bg-surface-subtle focus:outline-none focus:border-primary-400 transition-all"
                                style={{ fontFamily: "DM Sans, sans-serif" }}
                                autoFocus
                              />
                            </div>
                          </div>
                          {/* Service list */}
                          <div className="max-h-52 overflow-y-auto py-1">
                            {unassignedServices.length === 0 ? (
                              <p className="text-center text-xs text-fg-subtle-alt py-6" style={{ fontFamily: "Outfit, sans-serif" }}>
                                {globalServiceList.length === assignedIds.size ? "All products already assigned" : "No results"}
                              </p>
                            ) : (
                              unassignedServices.map((svc) => (
                                <button
                                  key={svc.id}
                                  onClick={() => {
                                    if (!client) return;
                                    assignProductToClient(client.id, svc.id);
                                    setClientProductList(getClientProducts(client.id));
                                    setShowAssignDropdown(false);
                                    setAssignSearch("");
                                    // Trigger event for automations (e.g. invoice generation)
                                    eventBus.emit("client.product_assigned", "client", String(client.id), {
                                      clientId: String(client.id),
                                      clientName: client.name,
                                      clientEmail: client.email,
                                      clientPhone: client.phone,
                                      productId: svc.id,
                                      productName: svc.name,
                                      productPrice: svc.price,
                                      currency: svc.currency,
                                      product: svc,
                                    });
                                    appendActivity({
                                      type: "field_update",
                                      clientId: String(client.id),
                                      processId: "services",
                                      processName: "Client Services",
                                      timestamp: new Date().toISOString(),
                                      fieldLabel: "Product / Service",
                                      newValue: svc.name,
                                      details: {
                                        primary: `Product assigned: ${svc.name}`,
                                        secondary: `${getCurrencySymbol(svc.currency)}${svc.price} · ${svc.duration}m`,
                                      },
                                    });
                                    toast.success(`"${svc.name}" assigned to ${client.name}`);
                                  }}
                                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-primary-50 transition-colors text-left cursor-pointer"
                                >
                                  <div className="w-8 h-8 rounded-lg bg-primary-50 border border-primary-100 flex items-center justify-center flex-shrink-0">
                                    <Briefcase className="w-4 h-4 text-primary-fg-600" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <p className="text-sm font-semibold text-fg-soft-alt2 truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>{svc.name}</p>
                                      {svc.cptCode && (
                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-accent-cyan-50 text-accent-cyan-fg-800 border border-accent-cyan-200/80 shrink-0">
                                          CPT {svc.cptCode}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-fg-muted-alt truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                                      {getCurrencySymbol(svc.currency)}{svc.price} · {svc.duration} min
                                    </p>
                                  </div>
                                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${svc.isActive ? "bg-success-50 text-success-fg-700" : "bg-surface-muted-alt text-fg-muted-alt"}`}>
                                    {svc.isActive ? "Active" : "Inactive"}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                          {/* Create new */}
                          <div className="border-t border-line-subtle-alt p-2">
                            <button
                              onClick={() => {
                                setShowAssignDropdown(false);
                                setNewProductForm({ ...SVC_INIT_FORM });
                                setShowNewProductDrawer(true);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-primary-fg-600 hover:bg-primary-50 transition-colors cursor-pointer"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <Plus className="w-4 h-4" /> Create New Product
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Assigned Products Table */}
                {(() => {
                  const productColumns: TableColumn<any>[] = [
                    {
                      header: "Product / Service",
                      accessorKey: "name",
                      align: "left",
                      render: (product) => (
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary-50 border border-primary-100 flex items-center justify-center flex-shrink-0">
                            <Briefcase className="w-4 h-4 text-primary-fg-600" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-fg-alt truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>{product.name}</p>
                              {product.cptCode && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-accent-cyan-50 text-accent-cyan-fg-800 border border-accent-cyan-200/80 shrink-0" title="CPT / Claim Service Code">
                                  CPT: {product.cptCode}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-fg-muted-alt line-clamp-1 mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>{product.description || "No description"}</p>
                          </div>
                        </div>
                      ),
                    },
                    {
                      header: "Duration",
                      accessorKey: "duration",
                      align: "center",
                      render: (product) => (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-surface-subtle border border-line-alt rounded-lg">
                          <Clock className="w-3.5 h-3.5 text-fg-subtle-alt" />
                          <span className="text-xs font-semibold text-fg-secondary-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>{product.duration} min</span>
                        </div>
                      ),
                    },
                    {
                      header: "Price",
                      accessorKey: "price",
                      align: "center",
                      render: (product) => (
                        <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-surface-subtle border border-line-alt rounded-lg">
                          <span className="text-xs font-bold text-fg-tertiary-alt">{getCurrencySymbol(product.currency)}</span>
                          <span className="text-xs font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>{product.price}</span>
                        </div>
                      ),
                    },
                    {
                      header: "Status",
                      accessorKey: "isActive",
                      align: "center",
                      render: (product) => (
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${product.isActive ? "bg-success-50 text-success-fg-700 border border-success-200" : "bg-surface-muted-alt text-fg-tertiary-alt border border-line-alt"}`} style={{ fontFamily: "Outfit, sans-serif" }}>
                          <span className={`w-1.5 h-1.5 rounded-full ${product.isActive ? "bg-success-500" : "bg-neutral-solid-muted-alt"}`} />
                          {product.isActive ? "Active" : "Inactive"}
                        </span>
                      ),
                    },
                  ];

                  if (filteredClientProducts.length === 0 && !productSearchQuery) {
                    return (
                      <div className="text-center py-16 bg-surface rounded-2xl border-2 border-dashed border-line-alt">
                        <div className="w-14 h-14 bg-surface-muted-alt rounded-2xl flex items-center justify-center mx-auto mb-3">
                          <Briefcase className="w-7 h-7 text-fg-subtle-alt" />
                        </div>
                        <h3 className="text-sm font-bold text-fg-secondary-alt mb-1" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          No products assigned
                        </h3>
                        <p className="text-xs text-fg-muted-alt mb-4" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Assign a product or create a new one for this client
                        </p>
                        <button
                          onClick={() => { setNewProductForm({ ...SVC_INIT_FORM }); setShowNewProductDrawer(true); }}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <Plus className="w-4 h-4" /> Create New Product
                        </button>
                      </div>
                    );
                  }

                  return (
                    <TableComponent
                      columns={productColumns}
                      data={filteredClientProducts}
                      getRowId={(product) => product.id}
                      rowActions={[
                        {
                          label: "Remove Assignment",
                          icon: <X className="w-3.5 h-3.5 text-accent-rose-fg-500" />,
                          isDanger: true,
                          onClick: (product) => {
                            if (!client) return;
                            unassignProductFromClient(client.id, product.id);
                            setClientProductList(getClientProducts(client.id));
                            toast.success(`"${product.name}" removed from ${client.name}`);
                          },
                        },
                      ]}
                      emptyMessage="No matching products"
                    />
                  );
                })()}

                {/* Create New Product Drawer — same form as Products & Services page */}
                <DrawerShell
                  isOpen={showNewProductDrawer}
                  onClose={() => { setShowNewProductDrawer(false); setNewProductForm({ ...SVC_INIT_FORM }); setEmpSearchProduct(""); setShowEmpDropProduct(false); }}
                  title="Create New Product"
                  subtitle="New product will be added globally and assigned to this client"
                  icon={<Plus className="w-4 h-4 text-primary-fg-600" />}
                  width="max-w-lg"
                  zIndex={700}
                  footer={
                    <div className="flex items-center gap-2 w-full justify-end">
                      <button
                        onClick={() => { setShowNewProductDrawer(false); setNewProductForm({ ...SVC_INIT_FORM }); }}
                        className="px-4 py-2 border border-line-alt rounded-lg text-sm font-medium text-fg-tertiary-alt hover:bg-surface-muted-alt transition-colors cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          if (!newProductForm.name.trim()) { toast.error("Product name is required"); return; }
                          if (!newProductForm.currency) { toast.error("Please select a currency"); return; }
                          if (!client) return;
                          const created = addService({
                            name: newProductForm.name.trim(),
                            description: newProductForm.description,
                            cptCode: newProductForm.cptCode?.trim() || undefined,
                            duration: newProductForm.duration,
                            price: newProductForm.price,
                            currency: newProductForm.currency,
                            isActive: newProductForm.isActive,
                            assignedEmployees: newProductForm.assignedEmployeeIds,
                          });
                          assignProductToClient(client.id, created.id);
                          setGlobalServiceList(getStoredServices());
                          setClientProductList(getClientProducts(client.id));
                          // Trigger event for automations (e.g. invoice generation)
                          eventBus.emit("client.product_assigned", "client", String(client.id), {
                            clientId: String(client.id),
                            clientName: client.name,
                            clientEmail: client.email,
                            clientPhone: client.phone,
                            productId: created.id,
                            productName: created.name,
                            productPrice: created.price,
                            currency: created.currency,
                            product: created,
                          });
                          appendActivity({
                            type: "field_update",
                            clientId: String(client.id),
                            processId: "services",
                            processName: "Client Services",
                            timestamp: new Date().toISOString(),
                            fieldLabel: "Product / Service",
                            newValue: created.name,
                            details: {
                              primary: `Created & Assigned Product: ${created.name}`,
                              secondary: `${getCurrencySymbol(created.currency)}${created.price} · Duration: ${created.duration}m`,
                            },
                          });
                          toast.success(`"${created.name}" created and assigned to ${client.name}`);
                          setShowNewProductDrawer(false);
                          setNewProductForm({ ...SVC_INIT_FORM });
                          setEmpSearchProduct("");
                          setShowEmpDropProduct(false);
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-lg text-sm font-medium transition-colors cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <Plus className="w-4 h-4" /> Create & Assign
                      </button>
                    </div>
                  }
                >
                  {/* Service Form — identical to Services.tsx */}
                  <div className="space-y-5">
                    <div>
                      <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>Product Name *</label>
                      <input type="text" placeholder="e.g. Initial Consultation" value={newProductForm.name} onChange={(e) => setNewProductForm({ ...newProductForm, name: e.target.value })} className="w-full px-3 py-2.5 border border-line-alt rounded-lg text-sm focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 transition-all" style={{ fontFamily: "DM Sans, sans-serif" }} />
                    </div>

                    {/* CPT / Service Code (Optional for claim submission) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-fg-secondary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                          CPT / Service Code <span className="text-fg-subtle-alt font-normal">(Optional)</span>
                        </label>
                        <span className="text-[11px] text-fg-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>For insurance & claims</span>
                      </div>
                      <CPTCodeInput
                        value={newProductForm.cptCode || ""}
                        onChange={(code, suggestion) => {
                          setNewProductForm((prev) => ({
                            ...prev,
                            cptCode: code,
                            duration: (!prev.duration || prev.duration === 30) && suggestion?.typicalDuration ? suggestion.typicalDuration : prev.duration,
                          }));
                        }}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>Description</label>
                      <textarea rows={3} placeholder="Brief description..." value={newProductForm.description} onChange={(e) => setNewProductForm({ ...newProductForm, description: e.target.value })} className="w-full px-3 py-2.5 border border-line-alt rounded-lg text-sm focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 transition-all resize-none" style={{ fontFamily: "DM Sans, sans-serif" }} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>Duration (min) *</label>
                        <div className="relative">
                          <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-fg-subtle-alt" />
                          <input type="number" min={5} value={newProductForm.duration} onChange={(e) => setNewProductForm({ ...newProductForm, duration: parseInt(e.target.value) || 0 })} className="w-full pl-9 pr-3 py-2.5 border border-line-alt rounded-lg text-sm focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 transition-all" style={{ fontFamily: "DM Sans, sans-serif" }} />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>Pricing & Currency *</label>
                        <div className="flex gap-2">
                          <select value={newProductForm.currency} onChange={(e) => setNewProductForm({ ...newProductForm, currency: e.target.value })} className="w-28 px-2.5 py-2.5 border border-line-alt rounded-lg text-xs font-semibold text-fg-soft-alt2 bg-surface-subtle focus:outline-none focus:border-primary-500 transition-all cursor-pointer" style={{ fontFamily: "Outfit, sans-serif" }}>
                            <option value="">Currency</option>
                            {SVC_CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>)}
                          </select>
                          <div className="relative flex-1">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-fg-muted-alt">{newProductForm.currency ? getCurrencySymbol(newProductForm.currency) : "#"}</span>
                            <input type="number" min={0} placeholder="0" value={newProductForm.price} onChange={(e) => setNewProductForm({ ...newProductForm, price: parseFloat(e.target.value) || 0 })} className="w-full pl-8 pr-3 py-2.5 border border-line-alt rounded-lg text-sm focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 transition-all" style={{ fontFamily: "DM Sans, sans-serif" }} />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>Assigned Employees</label>
                      {newProductForm.assignedEmployeeIds.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {newProductForm.assignedEmployeeIds.map((eid) => {
                            const emp = SVC_EMPLOYEES.find((e) => e.id === eid); if (!emp) return null; return (
                              <span key={eid} onClick={() => toggleEmpProduct(eid)} title="Click to remove" className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-fg-on-emphasis cursor-pointer hover:opacity-80 transition-opacity" style={{ backgroundColor: "var(--emphasis-soft-alt)", fontFamily: "Outfit, sans-serif" }}>{emp.initials} <span className="opacity-70">x</span></span>
                            );
                          })}
                        </div>
                      )}
                      <div className="relative">
                        <button type="button" onClick={() => setShowEmpDropProduct(!showEmpDropProduct)} className="w-full px-3 py-2.5 border border-line-alt rounded-lg text-sm flex items-center justify-between focus:outline-none focus:border-primary-500 transition-all bg-surface cursor-pointer" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          <span className="text-fg-subtle-alt">{newProductForm.assignedEmployeeIds.length === 0 ? "Select employees..." : `${newProductForm.assignedEmployeeIds.length} selected`}</span>
                          <ChevronDown className={`w-4 h-4 text-fg-subtle-alt transition-transform ${showEmpDropProduct ? "rotate-180" : ""}`} />
                        </button>
                        {showEmpDropProduct && (
                          <>
                            <div className="fixed inset-0 z-[5]" onClick={() => { setShowEmpDropProduct(false); setEmpSearchProduct(""); }} />
                            <div className="absolute left-0 right-0 mt-1 z-10 bg-surface border border-line-alt rounded-xl shadow-lg overflow-hidden">
                              <div className="border-b border-line-subtle-alt bg-surface-subtle"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-fg-subtle-alt" /><input type="text" placeholder="Search..." value={empSearchProduct} onChange={(e) => setEmpSearchProduct(e.target.value)} onClick={(e) => e.stopPropagation()} className="w-full h-9 pl-9 pr-3 bg-transparent text-xs placeholder:text-fg-subtle-alt focus:outline-none" /></div></div>
                              <div className="max-h-48 overflow-y-auto">
                                {filteredEmpsProduct.map((emp) => (
                                  <button key={emp.id} type="button" onClick={(e) => { e.stopPropagation(); toggleEmpProduct(emp.id); }} className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${newProductForm.assignedEmployeeIds.includes(emp.id) ? "bg-primary-50" : "hover:bg-surface-subtle"}`}>
                                    <div className="w-7 h-7 rounded-full flex items-center justify-center text-fg-on-emphasis text-[11px] font-bold flex-shrink-0" style={{ backgroundColor: "var(--emphasis-soft-alt)" }}>{emp.initials}</div>
                                    <div className="flex-1 min-w-0"><p className="text-xs font-semibold text-fg-soft-alt2 truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>{emp.name}</p><p className="text-[11px] text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>{emp.role}</p></div>
                                    {newProductForm.assignedEmployeeIds.includes(emp.id) && <Check className="w-3.5 h-3.5 text-primary-fg-600 flex-shrink-0" />}
                                  </button>
                                ))}
                                {filteredEmpsProduct.length === 0 && <p className="text-center text-xs text-fg-subtle-alt py-5">No employees found</p>}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3.5 bg-surface-subtle border border-line-alt rounded-xl">
                      <div><p className="text-sm font-semibold text-fg-soft-alt2" style={{ fontFamily: "DM Sans, sans-serif" }}>Active Product</p><p className="text-xs text-fg-muted-alt mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>Available for scheduling and booking</p></div>
                      <button type="button" onClick={() => setNewProductForm({ ...newProductForm, isActive: !newProductForm.isActive })} className="cursor-pointer hover:opacity-80 transition-opacity">{newProductForm.isActive ? <ToggleRight className="w-9 h-9 text-primary-fg-600" /> : <ToggleLeft className="w-9 h-9 text-fg-subtle-alt" />}</button>
                    </div>
                  </div>
                </DrawerShell>
              </div>
            );
          })()}

          {/* Invoice Detail Drawer */}
          <InvoiceDetailDrawer
            isOpen={isInvoiceDrawerOpen}
            onClose={() => setIsInvoiceDrawerOpen(false)}
            invoice={selectedInvoiceForDrawer}
          />
          {/* Create Invoice Drawer */}
          <CreateInvoiceDrawer
            isOpen={isCreateInvoiceDrawerOpen}
            onClose={() => setIsCreateInvoiceDrawerOpen(false)}
          />
          {/* Record Payment Modal */}
          {isRecordPaymentOpen && (
            <RecordPaymentModal
              isOpen={isRecordPaymentOpen}
              onClose={() => setIsRecordPaymentOpen(false)}
              clientId={client.id}
              clientName={client.name}
            />
          )}


          {/* Schedule Appointment from Activity tab */}
          {showScheduleApptFromActivity && (
            <ScheduleAppointmentDrawer
              isOpen={showScheduleApptFromActivity}
              onClose={() => setShowScheduleApptFromActivity(false)}
              mode="create"
              values={activityBookingValues}
              onChange={(patch) => setActivityBookingValues((prev) => ({ ...prev, ...patch }))}
              onSave={handleActivityBookingComplete}
              employees={[
                { id: 1, name: "John Smith", email: "john.smith@healthcare.com" },
                { id: 2, name: "Sarah Johnson", email: "sarah.j@healthcare.com" },
                { id: 4, name: "Emily Davis", email: "emily.d@healthcare.com" },
              ]}
              clients={[
                { id: 0, name: client.name, email: client.email, phone: client.phone },
              ]}
              processStages={{
                "Patient Intake": ["Initial Contact", "Insurance Verification", "Scheduled"],
                "Follow-up Calls": ["Post-Visit Check", "Medication Reminder", "Completed"],
                "Appointment Scheduling": ["Slot Selection", "Confirmation", "Completed"],
              }}
              customFields={[]}
              visibleCustomFieldKeys={[]}
              customFieldValues={{}}
              onCustomFieldChange={() => { }}
              onOpenSelectFields={() => { }}
              onOpenCreateField={() => { }}
            />
          )}

          {/* Process Detail Drawer Component */}
          <ProcessDetailDrawer
            isOpen={showProcessDetailDrawer && selectedProcessLog !== null}
            onClose={() => setShowProcessDetailDrawer(false)}
            log={selectedProcessLog}
            client={client}
            activeTab={processDetailTab}
            onTabChange={(tab) => setProcessDetailTab(tab)}
            activity={(() => {
              if (!selectedProcessLog || !client) return [];
              const realEntries = getActivityForProcess(client.id, selectedProcessLog.process).map((r) => ({
                id: r.id,
                type: r.type,
                timestamp: new Date(r.timestamp).toLocaleString(),
                status: r.status,
                refId: r.refId,
                direction: r.direction,
                sourceStepName: r.details.secondary,
                details: r.details,
              }));
              if (realEntries.length > 0) return realEntries;
              return [
                {
                  id: `act-entry-${selectedProcessLog.id}`,
                  type: "process_entry",
                  timestamp: "2024-04-08 09:00",
                  status: "success",
                  sourceStepName: "Process Intake",
                  refId: selectedProcessLog.id,
                  details: {
                    primary: `Enrolled in "${selectedProcessLog.process}"`,
                    secondary: `Initial Stage: ${selectedProcessLog.currentStage || "New"}`,
                  },
                },
                {
                  id: `act-stage-${selectedProcessLog.id}`,
                  type: "stage_update",
                  timestamp: "2024-04-10 14:00",
                  status: "success",
                  sourceStepName: "Pipeline Automation",
                  refId: selectedProcessLog.id,
                  details: {
                    primary: `Moved to ${selectedProcessLog.currentStage || "Insurance Verification"}`,
                    secondary: `Process: ${selectedProcessLog.process}`,
                  },
                },
              ];
            })()}
            onOpenActivity={(entry) => {
              if (entry.callId || entry.refId) {
                setSelectedCallId(entry.callId || entry.refId);
                setShowCallDetailsFromProfile(true);
              }
            }}
            stageIdx={(() => {
              if (!selectedProcessLog) return 0;
              const stages = getStagesForProcess(selectedProcessLog.process);
              const idx = stages.findIndex((s) => s.label === selectedProcessLog.currentStage);
              return idx !== -1 ? idx + 1 : 1;
            })()}
            onStageChange={(idx) => {
              if (selectedProcessLog) {
                const stages = getStagesForProcess(selectedProcessLog.process);
                const newStageLabel = stages[idx - 1]?.label || selectedProcessLog.currentStage;
                setSelectedProcessLog({ ...selectedProcessLog, currentStage: newStageLabel });
                setDrawerProcessStages((prev) => ({ ...prev, [selectedProcessLog.id]: newStageLabel }));
                toast.success(`Stage updated to ${newStageLabel}`);
              }
            }}
            visibleFieldKeys={drawerVisibleFields}
            onVisibleFieldKeysChange={setDrawerVisibleFields}
            editedValues={editedValues}
            editingField={editingField}
            onStartEditingField={setEditingField}
            onFieldSave={(key, value) => {
              setEditedValues((prev) => ({ ...prev, [key]: value }));
              toast.success("Field saved");
            }}
            showResponsibleDropdown={showResponsibleDropdown}
            onToggleResponsibleDropdown={setShowResponsibleDropdown}
            onOpenTeamMember={() => { }}
            isTeamMemberDrawerOpen={false}
            fieldManagerOpen={processFieldManagerOpen}
            fieldManagerMode={processFieldManagerMode}
            onOpenFieldManager={(mode) => {
              setProcessFieldManagerMode(mode);
              setProcessFieldManagerOpen(true);
            }}
            onCloseFieldManager={() => setProcessFieldManagerOpen(false)}
            teamMembersData={[]}
            dealFields={getAllFields("deal")}
            historyFilters={historyFilters}
            onHistoryFiltersChange={(patch) => setHistoryFilters((prev) => ({ ...prev, ...patch }))}
            onOpenScheduleAppointment={() => {
              setActivityBookingValues((prev) => ({
                ...prev,
                client: {
                  id: 0,
                  name: client.name,
                  email: client.email,
                  phone: client.phone,
                },
              }));
              setShowScheduleApptFromActivity(true);
            }}
          />

          {/* Call Details Drawer Component */}
          <CallDetailDrawer
            isOpen={showCallDetailsFromProfile}
            onClose={() => {
              setShowCallDetailsFromProfile(false);
              setSelectedCallId(null);
            }}
            callId={selectedCallId}
            callLogs={getStoredCallLogs()}
            onSelectCallId={(targetId) => {
              setSelectedCallId(targetId);
            }}
          />

          {/* Join Call — AI Scribe Confirm Popup */}
          <JoinTeleconsultModal
            appointment={joinPopupAppt}
            onClose={() => setJoinPopupAppt(null)}
            onConfirmJoin={(_apt, withAiScribe) => {
              if (withAiScribe) {
                setScribeInitialStep("record");
                setShowScribeModal(true);
              }
            }}
          />

          {/* AI Scribe Drawer (Unified with Scribe Page) */}
          <NewConsultationDrawer
            isOpen={showScribeModal}
            onClose={() => setShowScribeModal(false)}
            initialClientId={String(client.id)}
            initialClientName={client.name}
            initialEntityType="client"
            initialStep={scribeInitialStep}
            zIndex={700}
            onFillWithAi={handleFillFromScribe}
            onSessionCreated={(session, fillWithAi) => {
              setShowScribeModal(false);
              setScribeSessions(getScribeSessions());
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
            onViewTranscript={(newSession) => {
              setShowScribeModal(false);
              setScribeSessions(getScribeSessions());
              setSelectedTranscriptSession(newSession);
              setIsTranscriptDrawerOpen(true);
            }}
          />

          {/* Transcript Detail Inspection Drawer */}
          <TranscriptDetailDrawer
            isOpen={isTranscriptDrawerOpen}
            onClose={() => {
              setIsTranscriptDrawerOpen(false);
              setSelectedTranscriptSession(null);
            }}
            session={selectedTranscriptSession}
            client={client}
            onOpenWhatsApp={(session) => {
              setTranscriptWhatsAppTarget(session);
              setShowTranscriptWhatsAppModal(true);
            }}
          />

          {/* WhatsApp Direct Share Modal for Transcripts */}
          {showTranscriptWhatsAppModal && transcriptWhatsAppTarget && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-scrim/40 backdrop-blur-xs p-4">
              <div className="w-full max-w-md rounded-2xl bg-surface p-5 shadow-xl border border-border">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2" style={{ fontFamily: "Outfit, sans-serif" }}>
                    <Share2 className="h-4 w-4 text-success-fg-600" />
                    Send Prescription via WhatsApp
                  </h3>
                  <button onClick={() => setShowTranscriptWhatsAppModal(false)} className="text-fg-subtle hover:text-fg-tertiary">
                    ✕
                  </button>
                </div>

                <div className="my-4 text-xs text-muted-foreground">
                  <p className="mb-2">Dispatch digital prescription link to:</p>
                  <div className="rounded-lg bg-surface-subtle p-2.5 border border-border font-mono text-xs font-bold text-foreground">
                    {transcriptWhatsAppTarget.clientName}
                  </div>
                  <div className="mt-3 rounded-lg bg-success-50 p-2.5 text-[11px] text-success-fg-800 border border-success-200">
                    "Hello {transcriptWhatsAppTarget.clientName}, your prescription from {transcriptWhatsAppTarget.doctorName} for{" "}
                    {transcriptWhatsAppTarget.extractedData?.diagnosis || "consultation"} is ready to download: https://crm.mantracare.com/rx/doc89421"
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={() => setShowTranscriptWhatsAppModal(false)}
                    className="rounded-lg px-3.5 py-1.5 text-xs text-muted-foreground hover:bg-surface-muted"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setShowTranscriptWhatsAppModal(false);
                      toast.success(`WhatsApp message sent to ${transcriptWhatsAppTarget.clientName}!`);
                    }}
                    className="rounded-lg bg-success-600 hover:bg-success-700 px-4 py-1.5 text-xs font-semibold text-fg-on-emphasis shadow-xs flex items-center gap-1.5"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <Send className="h-3.5 w-3.5" /> Send Message Now
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Form Submission Details Modal */}
          {selectedSubmissionForView && (
            <Modal
              isOpen={Boolean(selectedSubmissionForView)}
              onClose={() => setSelectedSubmissionForView(null)}
              title={
                <div>
                  <h3 className="text-base font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    {allForms.find((f) => f.id === selectedSubmissionForView.formId)?.name || "Form Submission Details"}
                  </h3>
                  <p className="text-xs text-fg-muted font-mono mt-0.5">
                    Template ID: TPL-{String(selectedSubmissionForView.formId).padStart(3, "0")} • Submitted: {selectedSubmissionForView.submittedAt || "Recent"}
                  </p>
                </div>
              }
              maxWidth="lg"
            >
              <div className="space-y-3.5 max-h-[70vh] overflow-y-auto pr-1">
                {Object.entries(selectedSubmissionForView.fields || {}).map(([label, value]) => (
                  <div key={label} className="bg-surface-subtle border border-line-subtle rounded-xl p-3.5 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle" style={{ fontFamily: "Outfit, sans-serif" }}>
                      {label}
                    </p>
                    {typeof value === "string" && value.startsWith("data:image") ? (
                      <div className="border border-line rounded-lg p-2 bg-surface flex items-center justify-center max-w-xs mt-1">
                        <img src={value} alt={label} className="max-h-24 object-contain" />
                      </div>
                    ) : (
                      <p className="text-sm text-fg-soft font-medium" style={{ fontFamily: "Outfit, sans-serif" }}>
                        {value ? String(value) : "—"}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </Modal>
          )}

          {/* Configure Activity Collapsible View Modal */}
          {showActivityConfigModal && (
            <Modal
              isOpen={true}
              onClose={() => setShowActivityConfigModal(false)}
              title="Configure Collapsible View"
              maxWidth="md"
              footer={
                <div className="flex items-center justify-end gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => setShowActivityConfigModal(false)}
                    className="px-4 py-2 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsActivityCollapseLocked(draftLockCollapse);
                      setDefaultActivityCollapsed(draftDefaultCollapsed);
                      if (draftDefaultCollapsed) {
                        setIsActivityCollapsed(true);
                      }
                      try {
                        localStorage.setItem(
                          "ma_activity_collapsible_config",
                          JSON.stringify({
                            locked: draftLockCollapse,
                            defaultCollapsed: draftDefaultCollapsed,
                          })
                        );
                      } catch { }
                      setShowActivityConfigModal(false);
                      toast.success("Collapsible view settings saved");
                    }}
                    className="px-4 py-2 rounded-lg bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    Save Settings
                  </button>
                </div>
              }
            >
              <div className="space-y-3">
                <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-line bg-surface-subtle/50 cursor-pointer">
                  <div>
                    <span className="block text-xs sm:text-sm font-bold text-fg">
                      Lock collapsible view
                    </span>
                    <span className="block text-xs text-fg-muted mt-0.5">
                      Prevent expanding or collapsing the activity panel
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftLockCollapse}
                    onChange={(e) => setDraftLockCollapse(e.target.checked)}
                    className="w-4 h-4 rounded border-line-strong text-brand-fg focus:ring-brand cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-line bg-surface-subtle/50 cursor-pointer">
                  <div>
                    <span className="block text-xs sm:text-sm font-bold text-fg">
                      Set as default collapsed
                    </span>
                    <span className="block text-xs text-fg-muted mt-0.5">
                      Always start with the activity panel collapsed when opening a contact
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftDefaultCollapsed}
                    onChange={(e) => setDraftDefaultCollapsed(e.target.checked)}
                    className="w-4 h-4 rounded border-line-strong text-brand-fg focus:ring-brand cursor-pointer"
                  />
                </label>
              </div>
            </Modal>
          )}

          <input
            ref={activityCsvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleImportActivityCsv}
          />

          {/* Import Activity Logs (CSV) Modal */}
          {showActivityImportModal && (
            <Modal
              isOpen={true}
              onClose={() => setShowActivityImportModal(false)}
              title="Import Activity Logs"
              maxWidth="lg"
            >
              <div className="space-y-5">
                <p className="text-xs sm:text-sm text-fg-tertiary">
                  Upload a CSV file to import activity logs. Make sure your file follows the correct format.
                </p>

                <div className="rounded-2xl border border-line bg-surface px-5 py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-fg">Need a template?</p>
                    <p className="text-xs text-fg-muted mt-0.5">
                      Download our sample CSV file (all {sampleActivityCsvRows.length} activity log types)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadSampleActivityCsv}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-soft shadow-2xs cursor-pointer transition-colors shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-fg-tertiary" />
                    Template
                  </button>
                </div>

                <div className="space-y-2.5">
                  <label className="block text-[11px] font-bold tracking-wider text-fg-secondary uppercase">
                    UPLOAD CSV FILE
                  </label>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => activityCsvInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        activityCsvInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const file = e.dataTransfer.files?.[0];
                      if (file) importActivityCsvFile(file);
                    }}
                    className="border-2 border-dashed border-line hover:border-primary-400 hover:bg-primary-50/20 rounded-2xl px-6 py-10 flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-surface-muted text-fg-muted flex items-center justify-center mb-3">
                      <Upload className="w-4 h-4" />
                    </div>
                    <p className="text-xs sm:text-sm text-fg-tertiary">
                      <span className="font-semibold text-brand-fg">Click to upload</span>{" "}
                      or drag and drop
                    </p>
                    <p className="text-xs text-fg-subtle mt-1">CSV files only</p>
                  </div>
                </div>
              </div>
            </Modal>
          )}
        </div>

        {(showAbha || showNewAbha) && (
          <div className="flex-shrink-0 border-t border-line-subtle bg-surface px-7 py-3 flex items-center justify-between gap-3">
            {showAbha ? (
              <AbhaSection
                compact
                orgId={abdmState.orgId}
                patient={client as any}
                records={clients}
                verifyLater={!!(client as any).abhaVerifyLater}
                onRecordChanged={refreshFromAbha}
              />
            ) : abhaPrefill?.abhaChoice ? (
              <div className="w-full flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs font-medium text-[#065f46]">
                  <b>ABHA verified</b> · {abhaPrefill.abhaChoice.profile.abhaNumber} · {abhaPrefill.abhaChoice.profile.abhaAddress}
                </span>
                <button
                  type="button"
                  onClick={() => handleSaveNewClient(false)}
                  className="h-8 px-4 rounded-lg bg-primary hover:bg-primary/90 text-xs font-semibold text-fg-on-emphasis cursor-pointer"
                >
                  Save Patient
                </button>
              </div>
            ) : (
              <div className="w-full flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs text-fg-muted">ABHA: Not linked</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAbhaModalMode("create");
                      setShowAbhaFlowPopup(true);
                    }}
                    className="h-8 px-3.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg cursor-pointer"
                  >
                    Create ABHA
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAbhaModalMode("verify");
                      setShowAbhaFlowPopup(true);
                    }}
                    className="h-8 px-3.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg cursor-pointer"
                  >
                    Verify ABHA
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAbhaPopupResolved(true);
                      setAbhaPrefill((prev) => ({ ...(prev || {}), abhaVerifyLater: true }));
                      toast.info("Continuing without ABHA");
                    }}
                    className="h-8 px-3.5 rounded-lg border border-line bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-fg-secondary cursor-pointer"
                  >
                    Continue without ABHA
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <DuplicatePhoneModal
        isOpen={showDuplicatePhoneModal}
        matches={duplicatePhoneMatches}
        relation={primaryPhoneRelation}
        onRelationChange={setPrimaryPhoneRelation}
        onClose={() => setShowDuplicatePhoneModal(false)}
        onConfirmAddNew={(linked) => handleSaveNewClient(true, linked)}
      />

      <AbhaModal
        open={showAbhaFlowPopup && showNewAbha}
        initialMode={abhaModalMode}
        onClose={() => setShowAbhaFlowPopup(false)}
        initialPatientName={clientName}
        onSkip={() => {
          setAbhaPopupResolved(true);
          setShowAbhaFlowPopup(false);
          handleSaveNewClient(false, undefined, true);
        }}
        onComplete={(prefill) => {
          setAbhaPrefill(prefill);
          setClientName(prefill.name);
          if (prefill.phone && !clientPhone.trim()) setClientPhone(prefill.phone);
          setDynamicFieldValues((prev) => ({
            ...prev,
            ...(prefill.gender ? { gender: prefill.gender } : {}),
            ...(prefill.dateOfBirth ? { dateOfBirth: prefill.dateOfBirth } : {}),
            ...(prefill.address ? { address: prefill.address } : {}),
            ...(prefill.district ? { district: prefill.district } : {}),
            ...(prefill.state ? { state: prefill.state } : {}),
            ...(prefill.pinCode ? { pinCode: prefill.pinCode } : {}),
          }));
          setAbhaPopupResolved(true);
          setShowAbhaFlowPopup(false);
        }}
        onOpenExistingPatient={(patientId) => {
          setShowAbhaFlowPopup(false);
          handleClose();
          navigate(`/clients/${patientId}`);
        }}
      />
    </>
  );
}

export { ClientProfile as ContactDetailDrawer };

