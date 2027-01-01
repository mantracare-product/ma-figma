import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import { appointmentService } from "../../../lib/appointmentService";
import { getEncounters } from "../../../lib/encountersStore";
import DrawerTabBar from "../ui/DrawerTabBar";
import PageTopBar from "../layout/PageTopBar";
import { TableComponent } from "../ui/TableComponent";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { getCurrencySymbol, getStoredServices, type Service } from "../../../lib/servicesStore";
import {
  getLinkedServiceIdsForProcess,
  getLinkedServicesForProcess,
  PROCESS_SERVICES_CHANGED_EVENT,
  setLinkedServicesForProcess,
} from "../../../lib/processServicesStore";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  ChevronDown,
  Settings as SettingsIcon,
  Search,
  Filter,
  Plus,
  Phone,
  MessageCircle,
  MessageSquare,
  Mail,
  GitBranch,
  Zap,
  Calendar,
  Pencil,
  ChevronRight,
  ChevronLeft,
  LogIn,
  ArrowRightCircle,
  CheckCircle2,
  Globe,
  FileText,
  FileSpreadsheet,
  FileImage,
  File,
  Download,
  Eye,
  Trash2,
  UploadCloud,
  Clock,
  XCircle,
  Check,
  ExternalLink,
  ShieldCheck,
  FileCheck,
  User,
  Building,
  Send,
  Copy,
  PhoneCall,
  Sparkles,
  Workflow,
  Layers,
  PhoneIncoming,
  PhoneOutgoing,
  AlertCircle,
  AlertTriangle,
  Activity,
  Mic,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import { toast } from "sonner";
import NewConsultationDrawer from "../scribe/NewConsultationDrawer";
import { SelectFieldsModal, CreateFieldModal } from "../help/FieldManager";
import ActivityTab, { ActivityLogEntry, ActivityType } from "../activity/ActivityTab";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import DraggableOverviewSections, { OverviewSection } from "../profile/DraggableOverviewSections";
import {
  useFieldRegistry,
  FieldDefinition,
  SectionDefinition,
  isSectionMatchingOrg,
  SECTION_REGISTRY_EVENT,
  LEGACY_SECTION_REGISTRY_EVENT,
  FIELD_REGISTRY_EVENT,
} from "../../context/FieldRegistryContext";
import { useOrganization } from "../../context/OrganizationContext";
import { getStoredProcesses, Process, PROCESS_STORE_EVENT } from "../../../lib/useProcessStore";
import { getStagesForProcess } from "../ui/ProcessStageSelect";
import DocumentsTab from "../profile/DocumentsTab";
import { ChevronStageRibbon, ChevronStage, CHEVRON_PALETTE } from "../common/ChevronStageRibbon";
import { getStoredClientDocuments } from "../../../lib/clientDocumentsStore";
import {
  appendActivity,
  getActivity,
  subscribeToActivity,
  formatTimestamp,
} from "../../../lib/activityEngine";
import { logStageMove } from "../../../lib/useAutomationStore";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../../lib/processFieldValidation";
import { updateProcessCallLogFields, updateProcessCallLogStage, getStoredCallLogs, PROCESS_LOGS_STORE_EVENT } from "../../../lib/processLogsStore";
import RequiredFieldsModal from "./RequiredFieldsModal";

export interface ProcessDocument {
  id: string;
  name: string;
  category: "Identification" | "Financial" | "Contract" | "Medical / Intake" | "General";
  fileType: "pdf" | "image" | "doc" | "sheet";
  fileSize: string;
  uploadedDate: string;
  uploadedBy: string;
  status: "Verified" | "Pending Review" | "Rejected";
  url?: string;
  notes?: string;
}

export const dealStageLabels = ["New", "Can't Contact", "Follow-up Later", "Interested", "Close Deal"];

export const getDealStageIndex = (stageName: string): number => {
  const index = dealStageLabels.findIndex((label) => label === stageName);
  if (index !== -1) {
    return index + 1;
  }
  const stageToPosition: Record<string, number> = {
    "Initial Contact": 1,
    "Insurance Verify": 2,
    "Schedule Appointment": 3,
    "Post-Visit Check": 4,
    "Medication Reminder": 5,
    "Billing Inquiry": 6,
    "Issue Resolution": 7,
    "Payment Notice": 8,
    "Payment Collected": 9,
    "Slot Selection": 11,
    "Confirmation": 12,
    "Document Check": 14,
    "Verification": 15,
  };
  const pos = stageToPosition[stageName] || 1;
  if (pos <= 3) return 1;
  if (pos <= 6) return 2;
  if (pos <= 9) return 3;
  if (pos <= 12) return 4;
  return 5;
};

export const getDealStageFromIndex = (idx: number): string => {
  return dealStageLabels[idx - 1] || dealStageLabels[0];
};

export interface CallLog {
  id: string;
  client: string;
  clientId: string;
  type: string;
  status: string;
  process: string;
  lastStage?: string;
  currentStage: string;
  duration: string;
  date: string;
  hasRecording: boolean;
  hasTranscript: boolean;
  hasScheduledCall: boolean;
  parentCallId?: string;
  childCallIds?: string[];
  relationshipReason?: "Call Trigger" | "Stage Change" | "Retry" | "Manual Trigger";
}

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
}

export interface TeamMember {
  name: string;
  role: string;
  email: string;
  phone: string;
}

export interface ProcessDetailHistoryFilterState {
  showPopup: boolean;
  quickFilter: string | null;
  eventTypeFilter: string;
  createdByFilter: string;
  dateFilter: string;
  filtersActive: boolean;
  showAddFieldPopup: boolean;
  activeFilterFields: string[];
  selectedAddFields: string[];
}

export type { ActivityLogEntry, ActivityType };

export interface ProcessDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;

  log: CallLog | null;
  client: Client | undefined; // mockClients[log.clientId], resolved by parent

  activeTab: "general" | "activity" | "history" | "documents" | "services";
  onTabChange: (tab: "general" | "activity" | "history" | "documents" | "services") => void;

  activity?: ActivityLogEntry[];
  onOpenActivity?: (entry: ActivityLogEntry) => void;

  // Stage pipeline
  stageIdx: number; // drawerStageIdx
  onStageChange: (idx: number) => void;

  // General tab — field rows
  visibleFieldKeys: string[];
  onVisibleFieldKeysChange: (keys: string[]) => void;
  editedValues: Record<string, string>;
  editingField: string | null;
  onStartEditingField: (key: string | null) => void;
  onFieldSave: (key: string, value: string) => void;

  showResponsibleDropdown: boolean;
  onToggleResponsibleDropdown: (open: boolean) => void;
  onOpenTeamMember: (personName: string) => void;
  isTeamMemberDrawerOpen: boolean;

  fieldManagerOpen: boolean;
  fieldManagerMode: "select" | "create";
  onOpenFieldManager: (mode: "select" | "create") => void;
  onCloseFieldManager: () => void;

  teamMembersData: TeamMember[];
  dealFields: FieldDefinition[];

  // History tab
  historyFilters: ProcessDetailHistoryFilterState;
  onHistoryFiltersChange: (patch: Partial<ProcessDetailHistoryFilterState>) => void;

  /** Bubbled from parent — opens ScheduleAppointmentDrawer */
  onOpenScheduleAppointment?: () => void;
  /** Admin workflow detail preview mode — cleans out mock client data, fake activities, and shows disclaimers for respective tab data */
  isAdminPreview?: boolean;
}

export default function ProcessDetailDrawer({
  isOpen,
  onClose,
  log,
  client,
  activeTab,
  onTabChange,
  activity = [],
  onOpenActivity = () => { },
  stageIdx,
  onStageChange,
  visibleFieldKeys,
  onVisibleFieldKeysChange,
  editedValues,
  editingField,
  onStartEditingField,
  onFieldSave,
  showResponsibleDropdown,
  onToggleResponsibleDropdown,
  onOpenTeamMember,
  isTeamMemberDrawerOpen,
  fieldManagerOpen,
  fieldManagerMode,
  onOpenFieldManager,
  onCloseFieldManager,
  teamMembersData,
  dealFields,
  historyFilters,
  onHistoryFiltersChange,
  onOpenScheduleAppointment,
  isAdminPreview = false,
}: ProcessDetailDrawerProps) {
  const navigate = useNavigate();
  const [draftText, setDraftText] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);

  const clientId = client?.id || log?.clientId || "";
  const [svcSearch, setSvcSearch] = useState("");
  const [svcTick, setSvcTick] = useState(0);
  const [linkSvcOpen, setLinkSvcOpen] = useState(false);
  const [linkSvcSearch, setLinkSvcSearch] = useState("");
  const [draftSvcIds, setDraftSvcIds] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setSvcTick((v) => v + 1);
    window.addEventListener(PROCESS_SERVICES_CHANGED_EVENT, sync);
    return () => window.removeEventListener(PROCESS_SERVICES_CHANGED_EVENT, sync);
  }, []);

  const linkedServices = useMemo<Service[]>(() => {
    if (!log?.id) return [];
    return getLinkedServicesForProcess(String(log.id));
  }, [log?.id, svcTick]);

  const filteredLinkedServices = useMemo(() => {
    const q = svcSearch.trim().toLowerCase();
    if (!q) return linkedServices;
    return linkedServices.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.cptCode || "").toLowerCase().includes(q) ||
        (s.category || "").toLowerCase().includes(q)
    );
  }, [linkedServices, svcSearch]);
  const clientName = client?.name || log?.client || "—";

  // Quick activity composer state in General tab
  const [noteContent, setNoteContent] = useState("");
  const [noteTag, setNoteTag] = useState<"activity" | "note" | "call" | "task">("activity");
  const [timelineFilter, setTimelineFilter] = useState<"all" | "stages" | "calls" | "messages">("all");
  const [liveActivities, setLiveActivities] = useState<any[]>([]);

  const DEFAULT_PROCESS_SECTIONS: OverviewSection[] = [
    {
      id: "sec-client-details",
      title: "Contact Details",
      fieldKeys: ["client_name", "contact_type", "phone", "email", "source"],
    },
  ];

  const { getSectionsForOrg, getFieldsForOrg, getCustomSections, getAllSections, getAllFields } = useFieldRegistry();
  const { activeOrganization } = useOrganization();

  const computeMergedProcessSections = (
    existingSections: OverviewSection[] | undefined,
    registryCustomSections: SectionDefinition[],
    registryAllFields: FieldDefinition[],
    visKeys?: string[]
  ): OverviewSection[] => {
    const baseSections: OverviewSection[] =
      existingSections && existingSections.length > 0
        ? existingSections.map((s) => ({ ...s, fieldKeys: [...s.fieldKeys] }))
        : JSON.parse(JSON.stringify(DEFAULT_PROCESS_SECTIONS));

    if (visKeys && Array.isArray(visKeys)) {
      const customKeys = visKeys.filter(
        (k) => !["client_name", "phone", "email", "source", "responsible", "created_at"].includes(k)
      );
      if (customKeys.length > 0) {
        const processInfoSec = baseSections.find((s) => s.id === "sec-process-info");
        if (processInfoSec) {
          const keySet = new Set(processInfoSec.fieldKeys);
          customKeys.forEach((k) => {
            if (!keySet.has(k)) {
              processInfoSec.fieldKeys.push(k);
              keySet.add(k);
            }
          });
        }
      }
    }

    const customSecs = registryCustomSections || [];
    const customSecIds = new Set(customSecs.map((s) => s.id));
    const SYSTEM_SEC_IDS = new Set(["sec-client-details"]);

    let allKnownProcessSecs: SectionDefinition[] = [];
    try {
      allKnownProcessSecs = getAllSections("process").filter((s) => s.source !== "system" || s.id.startsWith("oph_"));
    } catch {}
    const allKnownSecIds = new Set(allKnownProcessSecs.map((s) => s.id));

    let updatedSections = baseSections.filter((s) => {
      if (SYSTEM_SEC_IDS.has(s.id)) return true;
      if (s.id.startsWith("oph_")) return customSecIds.has(s.id);
      return customSecIds.has(s.id) || allKnownSecIds.has(s.id);
    });

    updatedSections = updatedSections.map((s) => {
      const regSec = customSecs.find((cs) => cs.id === s.id) || allKnownProcessSecs.find((cs) => cs.id === s.id);
      if (!regSec) return s;

      const assignedFromFields = registryAllFields
        .filter((f) => f.sectionId === regSec.id)
        .map((f) => f.key);
      const regKeys = Array.from(new Set([...(regSec.fieldKeys || []), ...assignedFromFields]));

      const existingKeySet = new Set(s.fieldKeys);
      const mergedKeys = [...s.fieldKeys];
      regKeys.forEach((k) => {
        if (!existingKeySet.has(k)) {
          mergedKeys.push(k);
          existingKeySet.add(k);
        }
      });

      return {
        ...s,
        title: regSec.title || s.title,
        description: regSec.description ?? s.description,
        iconName: (regSec.iconName as any) || s.iconName || "layers",
        isCustom: true,
        fieldKeys: mergedKeys,
        processIds: regSec.processIds || s.processIds,
        scopingRules: regSec.scopingRules || s.scopingRules,
        permissions: regSec.permissions || s.permissions,
        module: regSec.module || s.module,
      };
    });

    const existingSecIds = new Set(updatedSections.map((s) => s.id));
    const allMatchingSecs = [
      ...customSecs,
      ...allKnownProcessSecs.filter((s) => isSectionMatchingOrg(s, activeOrganization, currentProcessId)),
    ];
    allMatchingSecs.forEach((regSec) => {
      if (!existingSecIds.has(regSec.id)) {
        const assignedFromFields = registryAllFields
          .filter((f) => f.sectionId === regSec.id)
          .map((f) => f.key);
        const regKeys = Array.from(new Set([...(regSec.fieldKeys || []), ...assignedFromFields]));

        updatedSections.push({
          id: regSec.id,
          title: regSec.title,
          description: regSec.description,
          iconName: (regSec.iconName as any) || "layers",
          isCustom: true,
          fieldKeys: regKeys,
          processIds: regSec.processIds,
          scopingRules: regSec.scopingRules,
          permissions: regSec.permissions,
          module: regSec.module,
        });
        existingSecIds.add(regSec.id);
      }
    });

    const contactSec = updatedSections.find((s) => s.id === "sec-client-details");
    if (contactSec) {
      contactSec.title = "Contact Details";
      if (!contactSec.fieldKeys.includes("contact_type")) {
        contactSec.fieldKeys.splice(1, 0, "contact_type");
      }
    }

    return updatedSections;
  };

  const currentProcessName = (log as any)?.process || (log as any)?.processName || "";
  const currentProcessId = currentProcessName || (log as any)?.processTemplateId || (log as any)?.processId;

  // AI Scribe Consultation Drawer state (only available for appointment processes)
  const [showScribeModal, setShowScribeModal] = useState(false);

  const isAppointmentProcess = useMemo(() => {
    if (!currentProcessId) return false;
    const allProcs = getStoredProcesses();
    const matched = allProcs.find(
      (p) =>
        p.id === currentProcessId ||
        p.name?.toLowerCase() === String(currentProcessId).toLowerCase()
    );
    if (matched?.entityType === "appointment") return true;
    if (matched?.name?.toLowerCase().includes("appointment")) return true;
    if (String(currentProcessId).toLowerCase().includes("appointment")) return true;
    return false;
  }, [currentProcessId]);

  const [processSections, setProcessSections] = useState<OverviewSection[]>(() => {
    const customSecs = getSectionsForOrg("process", activeOrganization, currentProcessId).filter((s) => s.source !== "system" || s.id.startsWith("oph_"));
    const fields = getFieldsForOrg("process", activeOrganization, currentProcessId);
    return computeMergedProcessSections(
      undefined,
      customSecs,
      fields,
      visibleFieldKeys
    );
  });

  useEffect(() => {
    if (!isOpen) return;
    const customSecs = getSectionsForOrg("process", activeOrganization, currentProcessId).filter((s) => s.source !== "system" || s.id.startsWith("oph_"));
    const fields = getFieldsForOrg("process", activeOrganization, currentProcessId);
    setProcessSections((prev) =>
      computeMergedProcessSections(
        prev,
        customSecs,
        fields,
        visibleFieldKeys
      )
    );
  }, [isOpen, (log as any)?.id, currentProcessId, activeOrganization]);

  useEffect(() => {
    const handleSectionsUpdate = () => {
      const customSecs = getSectionsForOrg("process", activeOrganization, currentProcessId).filter((s) => s.source !== "system" || s.id.startsWith("oph_"));
      const fields = getFieldsForOrg("process", activeOrganization, currentProcessId);
      setProcessSections((prev) =>
        computeMergedProcessSections(
          prev,
          customSecs,
          fields,
          visibleFieldKeys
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
  }, [getSectionsForOrg, getFieldsForOrg, activeOrganization, currentProcessId, visibleFieldKeys]);

  const fields = React.useMemo(() => {
    return dealFields
      .filter((f) => visibleFieldKeys.includes(f.key))
      .map((f) => {
        let val = "";
        if (editedValues[f.key] !== undefined) {
          val = editedValues[f.key];
        } else if (
          log &&
          (log as any)[f.key] !== undefined &&
          (log as any)[f.key] !== null &&
          (log as any)[f.key] !== ""
        ) {
          val = (log as any)[f.key];
        } else {
          if (f.key === "client_name") val = log?.client || client?.name || "—";
          else if (f.key === "responsible") val = client?.responsible || "Unassigned";
          else if (f.key === "deal_type") val = "Organic";
          else if (f.key === "source")
            val = (client as any)?.source || (client?.email ? client.email.split("@")[1] || "—" : "WhatsApp");
          else if (f.key === "start_date")
            val = log?.date
              ? new Date(log.date).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })
              : "August 21, 2026";
          else if (f.key === "end_date") val = "—";
          else if (f.key === "email_id") val = client?.email || "—";
          else if (f.key === "country_code") val = client?.countryCode || "+1";
          else if (f.key === "country") val = client?.country || "United States";
          else if (f.key === "time_slot") val = "8AM – 8PM";
          else if (f.key === "comment") val = "";
          else if (f.key === "status" || f.key === "stage") val = log?.currentStage || log?.status || "—";
          else if (f.key === "process") val = log?.process || "—";
          else val = "—";
        }
        return {
          key: f.key,
          label: f.label,
          value: val,
          type: f.inputType === "select" ? "dropdown" : f.inputType,
          isClickable: f.key === "client_name",
          isAvatar: f.key === "responsible",
        };
      });
  }, [dealFields, visibleFieldKeys, editedValues, log, client]);

  const [localEditedValues, setLocalEditedValues] = useState<Record<string, any>>({});

  useEffect(() => {
    if (clientId && log?.process) {
      try {
        const currentLogs = getStoredCallLogs();
        const found = currentLogs.find(
          (l) =>
            (l.clientId === clientId || (l.client && clientId && l.client.toLowerCase() === clientId.toLowerCase())) &&
            l.process.toLowerCase() === log.process.toLowerCase()
        );
        if (found) {
          setLocalEditedValues((prev) => ({ ...prev, ...(found as any) }));
        }
      } catch {}
    }
  }, [clientId, log?.process]);

  useEffect(() => {
    const handleLogsUpdate = () => {
      if (clientId && log?.process) {
        try {
          const currentLogs = getStoredCallLogs();
          const found = currentLogs.find(
            (l) =>
              (l.clientId === clientId || (l.client && clientId && l.client.toLowerCase() === clientId.toLowerCase())) &&
              l.process.toLowerCase() === log.process.toLowerCase()
          );
          if (found) {
            setLocalEditedValues((prev) => ({ ...prev, ...(found as any) }));
          }
        } catch {}
      }
    };

    window.addEventListener(PROCESS_LOGS_STORE_EVENT, handleLogsUpdate);
    window.addEventListener("ma_record_data_changed", handleLogsUpdate);
    window.addEventListener("storage", handleLogsUpdate);
    return () => {
      window.removeEventListener(PROCESS_LOGS_STORE_EVENT, handleLogsUpdate);
      window.removeEventListener("ma_record_data_changed", handleLogsUpdate);
      window.removeEventListener("storage", handleLogsUpdate);
    };
  }, [clientId, log?.process]);

  const handleFieldChangeInternal = (key: string, value: any) => {
    setLocalEditedValues((prev) => ({ ...prev, [key]: value }));
    if (clientId && log?.process) {
      updateProcessCallLogFields(clientId, log.process, { [key]: value });
    }
    onFieldSave?.(key, value);
    try {
      window.dispatchEvent(new CustomEvent("ma_record_data_changed"));
    } catch {}
  };

  const processFieldValues = React.useMemo(() => {
    if (isAdminPreview) {
      const vals: Record<string, any> = {
        ...(log as any),
        client_name: "Client Data",
        phone: "Client Data",
        email: "Client Data",
        source: "Client Data",
        responsible: client?.responsible || (log as any)?.responsible || "Responsible Person",
        created_at: "Client Data",
      };
      if (fields && Array.isArray(fields)) {
        fields.forEach((f) => {
          if (f.key === "responsible") {
            vals[f.key] = client?.responsible || "Responsible Person";
          } else {
            vals[f.key] = "Client Data";
          }
        });
      }
      return vals;
    }

    const procName = log?.process || (log as any)?.processName || (log as any)?.process || "";
    const vals: Record<string, any> = {
      ...(log as any),
      name: clientName,
      client_name: clientName,
      process: procName,
      process_name: procName,
      contact_type: (() => {
        const rawCt = (client as any)?.contact_type || (client as any)?.contactType || (log as any)?.contact_type || (log as any)?.contactType || "Patient";
        return String(rawCt).trim().toLowerCase() === "client" ? "Patient" : rawCt;
      })(),
      phone: client?.phone || (log as any)?.phone || "9667283405",
      email: client?.email || "anshul@mantracare.com",
      source: (client as any)?.source || "Inbound Web / WhatsApp",
      responsible: client?.responsible || (log as any)?.responsible || "Unassigned",
      created_at: log?.date
        ? new Date(log.date).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
          })
        : "August 21, 2026",
    };
    if (fields && Array.isArray(fields)) {
      fields.forEach((f) => {
        if (f.value !== undefined && f.value !== "") {
          vals[f.key] = f.value;
        }
      });
    }
    // Directly merge all editedValues and local overrides so ANY field immediately updates and preserves its value
    if (editedValues && typeof editedValues === "object") {
      Object.entries(editedValues).forEach(([k, v]) => {
        if (v !== undefined) {
          vals[k] = v;
        }
      });
    }
    if (localEditedValues && typeof localEditedValues === "object") {
      Object.entries(localEditedValues).forEach(([k, v]) => {
        if (v !== undefined) {
          vals[k] = v;
        }
      });
    }
    return vals;
  }, [isAdminPreview, client, log, clientName, fields, editedValues, localEditedValues]);

  // Compute active stages
  const [storedProcesses, setStoredProcesses] = useState<Process[]>(getStoredProcesses);

  useEffect(() => {
    const handler = () => {
      try {
        setStoredProcesses(getStoredProcesses());
      } catch {}
    };
    window.addEventListener(PROCESS_STORE_EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(PROCESS_STORE_EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const matchedProc = useMemo(() => {
    if (!log?.process) return undefined;
    const cleanName = log.process.trim().toLowerCase();
    return storedProcesses.find(
      (p) => p.name.trim().toLowerCase() === cleanName || p.id === log.process
    );
  }, [storedProcesses, log?.process]);

  const activeStageList = useMemo(() => {
    if (matchedProc && matchedProc.stages && matchedProc.stages.length > 0) {
      return matchedProc.stages.map((s) => s.name);
    }
    if (log?.process) {
      const stages = getStagesForProcess(log.process);
      if (stages && stages.length > 0) {
        return stages.map((s) => s.label);
      }
    }
    return log?.currentStage ? [log.currentStage] : dealStageLabels;
  }, [log?.process, log?.currentStage, matchedProc]);

  const drawerStages: ChevronStage[] = useMemo(() => {
    if (matchedProc?.stages && matchedProc.stages.length > 0) {
      return matchedProc.stages.map((s, idx) => ({
        id: s.id,
        name: s.name,
        color: s.color || CHEVRON_PALETTE[idx % CHEVRON_PALETTE.length],
        isFinalStage: Boolean(s.isFinalStage || s.isFinal),
        isFinal: Boolean(s.isFinalStage || s.isFinal),
        systemCategory: s.systemCategory,
        stageCategory: s.stageCategory,
        stagePosition: s.stagePosition,
      }));
    }
    return activeStageList.map((label, idx) => {
      const lower = label.toLowerCase();
      const isWon = lower.includes("won");
      const isLost = lower.includes("lost") || lower.includes("abandon");
      return {
        id: `stage-${idx}`,
        name: label,
        color: isWon ? "#10B981" : isLost ? "#EF4444" : CHEVRON_PALETTE[idx % CHEVRON_PALETTE.length],
        isFinalStage: isWon || isLost || idx === activeStageList.length - 1,
        stageCategory: isWon ? ("success" as const) : isLost ? ("lost" as const) : ("in_progress" as const),
      };
    });
  }, [matchedProc, activeStageList]);

  const matchedIdx = log?.currentStage ? activeStageList.findIndex(
    (s) => s.toLowerCase() === log.currentStage.toLowerCase()
  ) : -1;
  const effectiveStageIdx = matchedIdx >= 0 ? matchedIdx + 1 : stageIdx;
  const currentStageName = log?.currentStage || activeStageList[effectiveStageIdx - 1] || "";

  const currentStageObj = useMemo(() => {
    if (!matchedProc || !matchedProc.stages) return null;
    return (
      matchedProc.stages.find(
        (s) => s.name.toLowerCase() === currentStageName.toLowerCase() || s.id === currentStageName
      ) || matchedProc.stages[effectiveStageIdx - 1] || null
    );
  }, [matchedProc, currentStageName, effectiveStageIdx]);

  const isCurrentStageFinal = Boolean(
    currentStageObj?.isFinalStage ||
    currentStageObj?.isFinal ||
    (matchedProc && matchedProc.stages && effectiveStageIdx === matchedProc.stages.length)
  );

  const currentStageTransitions = useMemo(() => {
    if (!currentStageObj) return [];
    return currentStageObj.nextProcessTransitions || [];
  }, [currentStageObj]);

  const allProcessTransitions = useMemo(() => {
    if (!matchedProc || !matchedProc.stages) return [];
    return matchedProc.stages.flatMap((s) =>
      (s.nextProcessTransitions || []).map((t) => ({
        ...t,
        sourceStageName: s.name,
      }))
    );
  }, [matchedProc]);

  const handleExecuteHandoff = (targetProcessName: string, targetStageName: string) => {
    if (!log || !clientId) return;
    updateProcessCallLogStage(clientId, targetProcessName, targetStageName);

    appendActivity({
      clientId,
      processId: targetProcessName,
      processName: targetProcessName,
      type: "process_entry",
      createdBy: "system",
      details: {
        primary: `Transferred across partition to ${targetProcessName}`,
        secondary: `Stage: ${targetStageName} · Handed off from ${log.process} (${currentStageName})`,
      },
    } as any);

    toast.success(`Contact transferred to "${targetProcessName}: ${targetStageName}" ✓`);
    onClose();
  };

  const allRegistrySections = useMemo(() => {
    return getSectionsForOrg("process", activeOrganization, currentProcessId);
  }, [getSectionsForOrg, activeOrganization, currentProcessId]);

  const allRegistryProcessFields = useMemo(() => {
    return getFieldsForOrg("process", activeOrganization, currentProcessId);
  }, [getFieldsForOrg, activeOrganization, currentProcessId]);

  const missingRequiredFields = useMemo(() => {
    if (!isOpen || !log) return [];
    return getMissingRequiredProcessFields({
      processId: currentProcessId,
      processName: log?.process,
      currentStageName,
      allFields: allRegistryProcessFields,
      allSections: allRegistrySections,
      fieldValues: processFieldValues,
    });
  }, [isOpen, log, currentProcessId, currentStageName, allRegistryProcessFields, allRegistrySections, processFieldValues]);

  const missingFieldKeys = useMemo(() => {
    return missingRequiredFields.map((f) => f.key);
  }, [missingRequiredFields]);

  const [requiredFieldsModalState, setRequiredFieldsModalState] = useState<{
    isOpen: boolean;
    targetStageName: string;
    targetStageIdx: number;
    missingFields: MissingRequiredField[];
  }>({
    isOpen: false,
    targetStageName: "",
    targetStageIdx: 1,
    missingFields: [],
  });

  const runStageAutomation = (targetStageName: string) => {
    if (!log) return;
    const procObj = storedProcesses.find(
      (p) => p.name.trim().toLowerCase() === (log.process || "").trim().toLowerCase() || p.id === log.process
    );
    const fromStageObj = procObj?.stages?.find(
      (s) => s.name.toLowerCase() === (currentStageName || "").toLowerCase() || s.id === currentStageName
    );
    const toStageObj = procObj?.stages?.find(
      (s) => s.name.toLowerCase() === targetStageName.toLowerCase() || s.id === targetStageName
    );

    const orgIdStr = typeof activeOrganization === "string" ? activeOrganization : (activeOrganization as any)?.id || "default";

    logStageMove({
      orgId: orgIdStr,
      recordType: (procObj?.entityType as any) || "client",
      recordId: clientId || log.id,
      fromStageId: fromStageObj?.id,
      fromStageName: fromStageObj?.name || currentStageName,
      toStageId: toStageObj?.id || targetStageName,
      toStageName: toStageObj?.name || targetStageName,
      processId: procObj?.id || log.process,
      processName: procObj?.name || log.process,
      cause: {
        type: "manual",
        ruleName: `Stage changed to ${targetStageName} in Process View`,
      },
    });

    appendActivity({
      clientId: clientId || log.id,
      processId: procObj?.id || log.process,
      processName: procObj?.name || log.process,
      type: "stage_change",
      fromStage: currentStageName || "Initial",
      toStage: targetStageName,
      createdBy: "user",
      details: {
        primary: `Stage moved to ${targetStageName}`,
        secondary: `From ${currentStageName || "Initial"} → ${targetStageName}`,
      },
    } as any);
  };

  const handleStageClick = (newStageIdx: number) => {
    const targetStageName = activeStageList[newStageIdx - 1] || "";
    const missingForTarget = getMissingRequiredProcessFields({
      processId: currentProcessId,
      processName: log?.process,
      currentStageName: targetStageName,
      allFields: allRegistryProcessFields,
      fieldValues: processFieldValues,
    });

    if (missingForTarget.length > 0) {
      setRequiredFieldsModalState({
        isOpen: true,
        targetStageName,
        targetStageIdx: newStageIdx,
        missingFields: missingForTarget,
      });
      return;
    }

    if (clientId && log?.process) {
      updateProcessCallLogStage(clientId, log.process, targetStageName);
    }
    runStageAutomation(targetStageName);
    onStageChange(newStageIdx);
  };

  // Subscribe to live activity engine
  useEffect(() => {
    if (clientId) {
      const load = () => {
        const entries = getActivity(clientId, log?.process);
        setLiveActivities(entries);
      };
      load();
      const unsub = subscribeToActivity(clientId, () => load());
      return unsub;
    }
  }, [clientId, log?.process]);

  const handleCopy = (text: string, label: string) => {
    if (!text || text === "—") return;
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    toast.success(`${label} copied to clipboard`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handlePostQuickActivity = () => {
    if (!noteContent.trim()) {
      toast.error("Please enter a note or activity description");
      return;
    }

    appendActivity({
      clientId,
      processId: log?.process || "general",
      processName: log?.process || "General Process",
      type: "process_entry",
      createdBy: "user",
      details: {
        primary: noteContent.trim(),
        secondary: `Posted by User · Tag: ${noteTag.toUpperCase()}`,
      },
    } as any);

    toast.success("Activity recorded successfully");
    setNoteContent("");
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
      ext.assessment ? `Diagnosis: ${ext.assessment}` : "",
      ext.symptoms?.length ? `Symptoms: ${ext.symptoms.join(", ")}` : "",
      ext.plan?.length ? `Plan: ${ext.plan.join("; ")}` : "",
    ].filter(Boolean).join("\n\n");

    if (notesSummary && onFieldSave) {
      onFieldSave("notes", notesSummary);
    }
    if ((ext.assessment || scribeData.diagnosis) && onFieldSave) {
      onFieldSave("diagnosis", ext.assessment || scribeData.diagnosis);
    }
    if ((ext.chiefComplaint || scribeData.chiefComplaint) && onFieldSave) {
      onFieldSave("chief_complaint", ext.chiefComplaint || scribeData.chiefComplaint);
    }
    toast.success("✨ Process fields populated with AI Scribe clinical data!");
  };

  const mockHistory = [
    {
      date: "26.05.2024 14:32",
      createdBy: client?.responsible || "System",
      eventType: "Stage changed" as const,
      description: `New → ${dealStageLabels[stageIdx - 1] || "Current Stage"}`,
    },
    {
      date: "25.05.2024 10:15",
      createdBy: client?.responsible || "System",
      eventType: "Activity created" as const,
      description: "Contact customer: Call for update",
    },
    { date: "24.05.2024 09:00", createdBy: "System", eventType: "View" as const, description: "Process viewed in CRM" },
    {
      date: "23.05.2024 16:45",
      createdBy: client?.responsible || "System",
      eventType: "Stage changed" as const,
      description: `New → Initial Contact`,
    },
    { date: "22.05.2024 11:20", createdBy: "System", eventType: "View" as const, description: "Process Initialized" },
  ];

  const filteredHistory = mockHistory.filter((h) => {
    if (
      historyFilters.createdByFilter &&
      !h.createdBy.toLowerCase().includes(historyFilters.createdByFilter.toLowerCase())
    )
      return false;
    if (
      historyFilters.eventTypeFilter !== "Not specified" &&
      h.eventType !== historyFilters.eventTypeFilter
    )
      return false;
    if (historyFilters.quickFilter === "Created by me" && h.createdBy === "System") return false;
    return true;
  });

  useEffect(() => {
    if (editingField) {
      const f = fields.find((fl) => fl.key === editingField);
      setDraftText(f ? String(f.value) : "");
    }
  }, [editingField, fields]);

  if (!isOpen || !log) return null;

  const docCount = getStoredClientDocuments(clientId).length;
  const totalActivityCount = (activity?.length || 0) + liveActivities.length;

  // Combined timeline items for General tab
  const timelineItems = [
    ...liveActivities.map((a) => ({
      id: a.id,
      title: a.details?.primary || "Activity Event",
      subtitle: a.details?.secondary || a.type,
      type: a.type,
      timestamp: formatTimestamp(a.timestamp),
      badge: a.type === "stage_change" || a.type === "stage_update" ? "STAGE PROGRESS" : "ACTIVITY",
    })),
    ...(activity || []).map((a) => ({
      id: a.id,
      title: a.details?.primary || a.title || "Process Update",
      subtitle: a.details?.secondary || a.sourceStepName || a.description || "",
      type: a.type,
      timestamp: a.timestamp || "Today",
      badge: a.type?.includes("stage") ? "STAGE PROGRESS" : "ACTIVITY",
    })),
  ];

  // Default fallback item if empty
  if (timelineItems.length === 0) {
    timelineItems.push({
      id: "init-stage-1",
      title: `Moved to ${log.currentStage} in ${log.process}`,
      subtitle: "Stage progression recorded automatically",
      type: "stage_change",
      timestamp: "10:05 AM",
      badge: "STAGE PROGRESS",
    });
  }

  const filteredTimelineItems = timelineItems.filter((item) => {
    if (timelineFilter === "stages") return item.badge === "STAGE PROGRESS" || item.type?.includes("stage");
    if (timelineFilter === "calls") return item.type?.includes("call");
    if (timelineFilter === "messages")
      return item.type === "whatsapp" || item.type === "sms" || item.type === "email";
    return true;
  });

  return (
    <>
      {/* Backdrop with smooth blur */}
      <div
        className="fixed inset-0 bg-emphasis/40 backdrop-blur-xs transition-opacity duration-300"
        style={{ zIndex: 500 }}
        onClick={onClose}
      />

      {/* Drawer Container */}
      <div
        className="fixed top-0 right-0 bottom-0 flex justify-end"
        style={{
          zIndex: 501,
          pointerEvents: isTeamMemberDrawerOpen ? "none" : "auto",
        }}
      >
        <div
          className="flex flex-col bg-surface-subtle text-fg-soft shadow-2xl h-screen transition-all duration-300 relative border-l border-line/80"
          style={{
            width: "68vw",
            minWidth: "780px",
            maxWidth: "1150px",
            animation: "drawerSlideIn 280ms cubic-bezier(0.16, 1, 0.3, 1)",
            overflow: "visible",
            pointerEvents: "auto",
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

          <style>{`
            @keyframes drawerSlideIn {
              from { transform: translateX(100%); }
              to { transform: translateX(0); }
            }
            .stage-chevron-active {
              background: #2563eb;
              color: white;
            }
            .stage-chevron-completed {
              background: #0f172a;
              color: #f8fafc;
            }
            .stage-chevron-pending {
              background: #ffffff;
              color: #64748b;
              border: 1px solid #e2e8f0;
            }
          `}</style>

          {/* Pearl-White Top Header */}
          <div className="flex-shrink-0 bg-surface-subtle-alt px-7 pt-5 pb-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h1
                className="text-[17px] font-bold text-fg tracking-tight truncate leading-snug"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {isAdminPreview
                  ? "Process Template Preview"
                  : (() => {
                      const rawTitle = ((log as any).title || (log as any).dealName || "").trim();
                      if (rawTitle && !rawTitle.includes("_—")) return rawTitle;
                      const procPart = log.process && log.process !== "—" ? log.process : "Process";
                      const datePart = log.date && log.date !== "—" ? log.date : "";
                      return [clientName, procPart, datePart].filter(Boolean).join("_");
                    })()}
              </h1>
              <p className="text-xs text-fg-subtle mt-0.5 truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                {isAdminPreview ? "Template Preview" : [log.process, `#${(log.id || clientId || "PROC-1").replace(/^#/, "")}`].filter(Boolean).join(" · ")}
              </p>
            </div>
            {!isAdminPreview && storedProcesses.length > 0 && (
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Process
                </span>
                <select
                  value={matchedProc?.id || currentProcessId || ""}
                  onChange={(e) => {
                    const nextProc = storedProcesses.find((p) => p.id === e.target.value);
                    if (!nextProc || !log) return;
                    (log as any).process = nextProc.name;
                    const customSecs = getSectionsForOrg("process", activeOrganization, nextProc.id).filter(
                      (s) => s.source !== "system" || s.id.startsWith("oph_")
                    );
                    const nextFields = getFieldsForOrg("process", activeOrganization, nextProc.id);
                    setProcessSections((prev) =>
                      computeMergedProcessSections(prev, customSecs, nextFields, visibleFieldKeys)
                    );
                  }}
                  className="h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg-soft outline-none focus:border-primary-500 cursor-pointer max-w-[230px]"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {storedProcesses
                    .filter((p) => !p.entityType || p.entityType === "client")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          {/* 3. Stage Pipeline - Chevron Stage Ribbon (identical to Process Tab) */}
          <div className="flex-shrink-0 px-7 py-2 bg-surface-subtle-alt">
            <ChevronStageRibbon
              stages={drawerStages}
              activeStageId={currentStageObj?.id}
              activeStageName={currentStageName}
              onStageClick={(stg, origIdx) => {
                const targetIdx = drawerStages.findIndex(
                  (s) => String(s.id) === String(stg.id) || s.name.toLowerCase() === stg.name.toLowerCase()
                );
                handleStageClick(targetIdx >= 0 ? targetIdx + 1 : origIdx + 1);
              }}
              showAddButton={true}
            />
          </div>

          {/* 4. Clean SaaS Tabs Bar (Overview, Products & Services, History, Documents) */}
          <DrawerTabBar
            drawerId="process-detail-drawer"
            activeTab={activeTab}
            onTabChange={(id) => onTabChange(id as any)}
            tabs={[
              { id: "general", label: "Overview" },
              { id: "services", label: "Products & Services", count: linkedServices.length },
              { id: "history", label: "History" },
              { id: "documents", label: "Documents", count: docCount },
            ]}
          />

          {/* 5. Scrollable Tab Content */}
          <div className="flex-1 overflow-y-auto bg-surface-subtle">
            {/* ─────────────────────────────────────────────────────────────
                TAB: PRODUCTS & SERVICES (same table + topbar, no coupons)
               ───────────────────────────────────────────────────────────── */}
            {activeTab === "services" && log && (
              <div className="p-6 space-y-4">
                <PageTopBar
                  searchQuery={svcSearch}
                  onSearchChange={setSvcSearch}
                  searchPlaceholder="Search product/services..."
                  primaryAction={{
                    label: "Add Product / Service",
                    icon: <Plus className="w-3.5 h-3.5" />,
                    onClick: () => {
                      setDraftSvcIds(getLinkedServiceIdsForProcess(String(log.id)));
                      setLinkSvcSearch("");
                      setLinkSvcOpen(true);
                    },
                  }}
                />
                <TableComponent<Service>
                  data={filteredLinkedServices}
                  getRowId={(s) => s.id}
                  enableSelection={false}
                  emptyMessage="No products or services linked yet."
                  columns={[
                    {
                      id: "name",
                      header: "Name",
                      render: (s) => <span className="text-xs font-semibold text-fg">{s.name}</span>,
                    },
                    {
                      id: "code",
                      header: "Code",
                      render: (s) => <span className="font-mono text-xs text-fg-muted">{s.cptCode || "—"}</span>,
                    },
                    {
                      id: "category",
                      header: "Category",
                      render: (s) => <span className="text-xs text-fg-secondary">{s.category || "General"}</span>,
                    },
                    {
                      id: "duration",
                      header: "Duration",
                      render: (s) => <span className="text-xs text-fg-muted">{s.duration ? `${s.duration} min` : "—"}</span>,
                    },
                    {
                      id: "price",
                      header: "Price",
                      render: (s) => (
                        <span className="text-xs font-semibold text-fg">
                          {getCurrencySymbol(s.currency)}
                          {Number(s.price || 0).toFixed(2)}
                        </span>
                      ),
                    },
                  ]}
                  rowActions={[
                    {
                      label: "Remove",
                      icon: <Trash2 className="w-3.5 h-3.5" />,
                      isDanger: true,
                      onClick: (s) => {
                        const next = getLinkedServiceIdsForProcess(String(log.id)).filter(
                          (id) => id !== String(s.id)
                        );
                        setLinkedServicesForProcess(String(log.id), next, clientId);
                        toast.success(`Removed "${s.name}"`);
                      },
                    },
                  ]}
                />

                <Modal
                  isOpen={linkSvcOpen}
                  onClose={() => setLinkSvcOpen(false)}
                  title="Link Products & Services"
                  footer={
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" onClick={() => setLinkSvcOpen(false)}>
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        onClick={() => {
                          setLinkedServicesForProcess(String(log.id), draftSvcIds, clientId);
                          setLinkSvcOpen(false);
                          toast.success("Products & services updated");
                        }}
                      >
                        Save
                      </Button>
                    </div>
                  }
                >
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={linkSvcSearch}
                      onChange={(e) => setLinkSvcSearch(e.target.value)}
                      placeholder="Search products & services..."
                      className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary-500"
                    />
                    <div className="max-h-72 overflow-y-auto space-y-1.5">
                      {getStoredServices()
                        .filter((s) => {
                          const q = linkSvcSearch.trim().toLowerCase();
                          return (
                            !q ||
                            s.name.toLowerCase().includes(q) ||
                            (s.cptCode || "").toLowerCase().includes(q) ||
                            (s.category || "").toLowerCase().includes(q)
                          );
                        })
                        .map((s) => {
                          const checked = draftSvcIds.includes(String(s.id));
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() =>
                                setDraftSvcIds((prev) =>
                                  prev.includes(String(s.id))
                                    ? prev.filter((x) => x !== String(s.id))
                                    : [...prev, String(s.id)]
                                )
                              }
                              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left cursor-pointer ${
                                checked
                                  ? "border-primary-300 bg-primary-50/70"
                                  : "border-line bg-surface hover:bg-surface-subtle"
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                    checked ? "bg-primary-600 border-primary-600 text-white" : "border-line-strong"
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3" />}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-fg truncate">{s.name}</div>
                                  <div className="text-[11px] text-fg-muted truncate">
                                    {[s.cptCode, s.category || "General"].filter(Boolean).join(" · ")}
                                  </div>
                                </div>
                              </div>
                              <span className="text-xs font-semibold text-fg shrink-0">
                                {getCurrencySymbol(s.currency)}
                                {Number(s.price || 0).toFixed(2)}
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                </Modal>
              </div>
            )}

            {/* ─────────────────────────────────────────────────────────────
                TAB 1: GENERAL (Animated Collapsible Activity Shutter)
               ───────────────────────────────────────────────────────────── */}
            {activeTab === "general" && (
              <div className="p-6">
                <div className="flex flex-col lg:flex-row gap-6 items-start relative">
                  {/* LEFT COLUMN: Draggable Contact Details & Process Information Sections */}
                  <motion.div
                    layout
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="flex-1 min-w-0 space-y-5 w-full"
                  >
                    <DraggableOverviewSections
                      mode="process"
                      client={client}
                      log={log}
                      sections={processSections}
                      onSectionsChange={setProcessSections}
                      fieldValues={processFieldValues}
                      onFieldValueChange={handleFieldChangeInternal}
                      onNavigateToClient={(cId) => {
                        onClose();
                        navigate(`/clients/${cId}`);
                      }}
                      customFieldsModule="process"
                      highlightRequiredKeys={missingFieldKeys}
                      pipelineStages={activeStageList}
                      columns={isActivityCollapsed ? 2 : 1}
                    />
                  </motion.div>

                  {/* RIGHT COLUMN: Animated Shutter Activity Section OR Collapsed Trigger Handle */}
                  <ActivitySidebarShell
                    isCollapsed={isActivityCollapsed}
                    onCollapsedChange={setIsActivityCollapsed}
                    activities={activity}
                    clientId={clientId}
                    clientName={clientName}
                    clientEmail={client?.email}
                    clientPhone={client?.phone}
                    processId={(log as any)?.processId || log?.process}
                    processName={log?.process}
                    exportFilenamePrefix={log?.process || clientName || "process"}
                    motionKeyPrefix="process"
                  >
                    {isAdminPreview ? (
                      <div className="w-full min-w-[360px] bg-surface rounded-xl border border-dashed border-line-strong p-10 text-center shadow-xs">
                        <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-fg-600 flex items-center justify-center mx-auto mb-3 shadow-2xs">
                          <Activity className="w-6 h-6" />
                        </div>
                        <h3 className="text-sm font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Client Activity & Timeline
                        </h3>
                        <p className="text-xs text-fg-muted mt-1 max-w-sm mx-auto leading-relaxed">
                          Respective activity and timeline data of the client will be shown here.
                        </p>
                      </div>
                    ) : (
                      <div className="w-full min-w-[360px] bg-surface rounded-xl border border-line p-5 shadow-xs">
                        <ActivityTab
                          activity={activity}
                          onOpenActivity={onOpenActivity}
                          onOpenCallDetail={(callId, entry) => {
                            if (onOpenActivity && entry) onOpenActivity(entry);
                          }}
                          clientId={clientId}
                          clientName={clientName}
                          clientEmail={client?.email}
                          clientPhone={client?.phone}
                          processId={(log as any)?.processId || log?.process}
                          processName={log?.process}
                          onFillWithAi={handleFillFromScribe}
                          onCloseParentDrawer={onClose}
                          emptyMessage="No activity yet for this process"
                          onOpenScheduleAppointment={onOpenScheduleAppointment}
                        />
                      </div>
                    )}
                  </ActivitySidebarShell>
                </div>

                {/* Modals for Field Manager */}
                {fieldManagerOpen && fieldManagerMode === "select" && (
                  <SelectFieldsModal
                    initiallySelected={visibleFieldKeys}
                    activeProcessId={matchedProc?.id}
                    activeProcessName={log?.process || matchedProc?.name}
                    processStages={
                      matchedProc?.stages
                        ? matchedProc.stages.map((s) => ({ id: s.name, name: s.name, color: s.color }))
                        : undefined
                    }
                    onClose={onCloseFieldManager}
                    onApply={(keys) => onVisibleFieldKeysChange(keys)}
                  />
                )}

                {fieldManagerOpen && fieldManagerMode === "create" && (
                  <CreateFieldModal
                    lockModule="process"
                    activeProcessId={matchedProc?.id}
                    activeProcessName={log?.process || matchedProc?.name}
                    processStages={
                      matchedProc?.stages
                        ? matchedProc.stages.map((s) => ({ id: s.name, name: s.name, color: s.color }))
                        : undefined
                    }
                    onClose={onCloseFieldManager}
                    onCreated={(newField) => {
                      onVisibleFieldKeysChange([...visibleFieldKeys, newField.key]);
                      toast.success(`Field "${newField.label}" created and added to view`);
                    }}
                  />
                )}
              </div>
            )}



            {/* ─────────────────────────────────────────────────────────────
                TAB 3: HISTORY
               ───────────────────────────────────────────────────────────── */}
            {activeTab === "history" && (
              <div className="p-6">
                {isAdminPreview ? (
                  <div className="bg-surface rounded-xl border border-dashed border-line-strong p-10 text-center shadow-xs">
                    <div className="w-12 h-12 rounded-xl bg-surface-muted text-fg-tertiary flex items-center justify-center mx-auto mb-3 shadow-2xs">
                      <Clock className="w-6 h-6" />
                    </div>
                    <h3 className="text-sm font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                      History & Audit Log
                    </h3>
                    <p className="text-xs text-fg-muted mt-1 max-w-sm mx-auto leading-relaxed">
                      Respective history and audit trail data of the client will be shown here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Search and Filters Toolbar */}
                    <div className="bg-surface rounded-xl border border-line p-3 shadow-xs flex items-center gap-3">
                      <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-subtle" />
                        <input
                          type="text"
                          placeholder="Search audit trail & history logs..."
                          className="w-full pl-9 pr-3 py-1.5 bg-surface-subtle border border-line rounded-lg text-xs text-fg-soft placeholder-fg-subtle focus:outline-none focus:bg-surface focus:border-primary-500"
                        />
                      </div>

                      <button
                        onClick={() =>
                          onHistoryFiltersChange({ showPopup: !historyFilters.showPopup })
                        }
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${historyFilters.filtersActive
                            ? "bg-primary-50 border-primary-200 text-primary-fg-700"
                            : "bg-surface border-line text-fg-tertiary hover:bg-surface-subtle"
                          }`}
                      >
                        <Filter className="w-3.5 h-3.5" />
                        <span>Filter</span>
                        {historyFilters.filtersActive && (
                          <span className="w-2 h-2 rounded-full bg-primary-600" />
                        )}
                      </button>
                    </div>

                    {/* History Table */}
                    <TableComponent
                      columns={[
                        {
                          id: "date",
                          key: "date",
                          header: "Date & Time",
                          accessorKey: "date",
                          render: (h) => (
                            <span className="font-medium text-fg-muted whitespace-nowrap text-xs">
                              {h.date}
                            </span>
                          ),
                        },
                        {
                          id: "createdBy",
                          key: "createdBy",
                          header: "User / Actor",
                          accessorKey: "createdBy",
                          render: (h) => (
                            <div className="flex items-center gap-2">
                              <div className="w-5 h-5 rounded-full bg-primary-100 text-primary-fg-700 font-bold flex items-center justify-center text-[10px]">
                                {h.createdBy.charAt(0)}
                              </div>
                              <span className="font-semibold text-fg-soft text-xs">{h.createdBy}</span>
                            </div>
                          ),
                        },
                        {
                          id: "eventType",
                          key: "eventType",
                          header: "Event Type",
                          accessorKey: "eventType",
                          render: (h) => (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                h.eventType === "Stage changed"
                                  ? "bg-primary-100 text-primary-fg-700"
                                  : h.eventType === "Activity created"
                                  ? "bg-success-100 text-success-fg-700"
                                  : "bg-surface-muted text-fg-tertiary"
                              }`}
                            >
                              {h.eventType}
                            </span>
                          ),
                        },
                        {
                          id: "description",
                          key: "description",
                          header: "Description",
                          accessorKey: "description",
                          render: (h) => (
                            <span className="font-medium text-fg-soft text-xs">{h.description}</span>
                          ),
                        },
                      ]}
                      data={filteredHistory}
                      getRowId={(h, idx) => `${h.date}-${idx}`}
                      emptyMessage="No history records found"
                      pagination={true}
                      defaultRowsPerPage={10}
                      enableSelection={false}
                      enableColumnCustomization={true}
                      tableId="deal-process-history"
                    />
                  </div>
                )}
              </div>
            )}

            {/* ───────────────────────────────────────────────────────
                TAB 4: DOCUMENTS
               ───────────────────────────────────────────────────────────── */}
            {activeTab === "documents" && (
              <div className="p-6">
                {isAdminPreview ? (
                  <div className="bg-surface rounded-xl border border-dashed border-line-strong p-10 text-center shadow-xs">
                    <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-fg-600 flex items-center justify-center mx-auto mb-3 shadow-2xs">
                      <FileCheck className="w-6 h-6" />
                    </div>
                    <h3 className="text-sm font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Client Documents
                    </h3>
                    <p className="text-xs text-fg-muted mt-1 max-w-sm mx-auto leading-relaxed">
                      Respective document data of the client will be shown here.
                    </p>
                  </div>
                ) : (
                  <div className="bg-surface rounded-xl border border-line p-5 shadow-xs">
                    {(() => {
                      const rawAppt =
                        editedValues?.appointmentId ??
                        editedValues?.appointment ??
                        (log as any)?.appointmentId ??
                        (log as any)?.appointment;
                      const appts = appointmentService.getAppointments();
                      const matchedByField = rawAppt
                        ? appts.find(
                            (a) =>
                              String(a.id) === String(rawAppt) ||
                              (a.title && a.title.toLowerCase() === String(rawAppt).trim().toLowerCase())
                          )
                        : undefined;
                      const encMatch =
                        !matchedByField && clientId
                          ? getEncounters().find((e) => e.clientId === clientId && e.appointmentId)
                          : undefined;
                      const resolvedApptId = matchedByField
                        ? String(matchedByField.id)
                        : encMatch?.appointmentId;
                      return (
                        <DocumentsTab
                          client={{
                            id: clientId,
                            name: clientName,
                            email: client?.email || "client@email.com",
                            phone: client?.phone || (log as any)?.phone || "—",
                            companyName: client?.companyName,
                            jobPosition: client?.jobPosition,
                            location: client?.location,
                            responsible: client?.responsible || (log as any)?.responsible,
                            status: client?.status || log?.status,
                            ...(client ? { abhaAddress: (client as any).abhaAddress } : {}),
                          } as any}
                          processName={log?.process}
                          entityType="process"
                          entityId={log?.id}
                          appointmentId={resolvedApptId}
                        />
                      );
                    })()}
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      </div>

      <RequiredFieldsModal
        isOpen={requiredFieldsModalState.isOpen}
        onClose={() => setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }))}
        clientName={clientName}
        clientId={clientId}
        processName={log?.process || ""}
        targetStageName={requiredFieldsModalState.targetStageName}
        missingFields={requiredFieldsModalState.missingFields}
        allFields={allRegistryProcessFields}
        initialValues={processFieldValues}
        onConfirm={(filledValues) => {
          setLocalEditedValues((prev) => ({ ...prev, ...filledValues }));
          if (clientId && log?.process) {
            updateProcessCallLogFields(clientId, log.process, filledValues);
            updateProcessCallLogStage(clientId, log.process, requiredFieldsModalState.targetStageName);
          }
          Object.entries(filledValues).forEach(([k, v]) => {
            onFieldSave?.(k, v);
          });
          try {
            window.dispatchEvent(new CustomEvent("ma_record_data_changed"));
          } catch {}
          runStageAutomation(requiredFieldsModalState.targetStageName);
          onStageChange(requiredFieldsModalState.targetStageIdx);
          setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }));
          toast.success(`Stage moved to ${requiredFieldsModalState.targetStageName} with required fields saved ✓`);
        }}
        zIndex={1000}
      />

      {/* AI Scribe Consultation Drawer for Process */}
      <NewConsultationDrawer
        isOpen={showScribeModal}
        onClose={() => setShowScribeModal(false)}
        initialClientId={clientId}
        initialClientName={clientName}
        initialEntityType={isAppointmentProcess ? "appointment" : "client"}
        initialRecordId={log?.id || (currentProcessId ? `REC-${currentProcessId}` : undefined)}
        initialProcessId={currentProcessId}
        initialProcessName={log?.process}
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
    </>
  );
}
