import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate, useLocation, useSearchParams, Outlet } from "react-router";
import { Search, Filter, Plus, Upload, Download, MoreVertical, Eye, Phone, Trash2, Settings as SettingsIcon, FileText, Calendar, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Mail, MapPin, Clock, MessageSquare, MessageCircle, Edit, PhoneOutgoing, PhoneIncoming, PhoneOff, Settings, User, CalendarClock, ArrowRight, List, Play, ChevronDown, ChevronUp, GripVertical, X, Building, Briefcase, Users, GitBranch, Globe, Copy, Shield, Info, AlertCircle, AlertTriangle, CheckCircle2, RefreshCw, FileSpreadsheet, Webhook, Send, UserCheck, Truck, Building2, ShieldCheck } from "lucide-react";
import { useDrag, useDrop } from "react-dnd";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { Drawer } from "../components/ui/drawer";
import { Tooltip } from "../components/ui/Tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { toast } from "sonner";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import { DataExportModal } from "../components/common/DataExportModal";
import ImportIntegrationsTab from "../components/common/ImportIntegrationsTab";
import { HowItWorksModal, HowItWorksButton } from "../components/help/HowItWorksModal";
import DrawerShell from "../components/ui/DrawerShell";
import UpgradeFeatureDrawer from "../components/billing/UpgradeFeatureDrawer";
import { InfoTooltip } from "../components/help/InfoTooltip";
import { StageProgressBar } from "../components/StageProgressBar";
import ProcessStageSelect, { availableProcesses, getStagesForProcess, combinedStages } from "../components/ui/ProcessStageSelect";
import { useFieldRegistry, isFieldMatchingOrg } from "../context/FieldRegistryContext";
import { useOrganization } from "../context/OrganizationContext";
import ProcessDetailDrawer, { ProcessDetailHistoryFilterState } from "../components/deals/ProcessDetailDrawer";
import NewConsultationDrawer from "../components/scribe/NewConsultationDrawer";
import { findClientsByPhone } from "../../lib/clientsStore";
import DuplicatePhoneModal from "../components/clients/DuplicatePhoneModal";
import { Mic } from "lucide-react";
import { getMissingRequiredProcessFields } from "../../lib/processFieldValidation";
import { addProcessCallLog } from "../../lib/processLogsStore";
export type { Client } from "../../lib/clientsStore";
export { initialClients } from "../../data/canonicalClients";
import { type Client, useClients, saveStoredClients, addOrUpdateClient, CLIENTS_STORE_EVENT } from "../../lib/clientsStore";
import { useTeamMembers } from "../../lib/teamStore";
import { useContactCategories, addContactCategory } from "../../lib/contactCategoriesStore";
import { TableComponent, TableColumn, TableRowAction, TableBulkAction } from "../components/ui/TableComponent";
import { TableActivityCell } from "../components/activity/TableActivityCell";
import ShareFormDrawer from "../components/webform/ShareFormDrawer";
import type { ShareChannel } from "../components/webform/shareTypes";

interface DraggableColumnHeaderProps {
  columnKey: string;
  index: number;
  label: string;
  moveColumn: (dragIndex: number, hoverIndex: number) => void;
}

const DraggableColumnHeader: React.FC<DraggableColumnHeaderProps> = ({ columnKey, index, label, moveColumn }) => {
  const ref = useRef<HTMLTableCellElement>(null);

  const [{ isDragging }, drag] = useDrag({
    type: 'COLUMN',
    item: { index, columnKey },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  });

  const [, drop] = useDrop({
    accept: 'COLUMN',
    hover: (item: { index: number; columnKey: string }, monitor) => {
      if (!ref.current) return;
      const dragIndex = item.index;
      const hoverIndex = index;
      if (dragIndex === hoverIndex) return;

      moveColumn(dragIndex, hoverIndex);
      item.index = hoverIndex;
    },
  });

  drag(drop(ref));

  return (
    <th
      ref={ref}
      className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap cursor-move"
      style={{
        color: 'var(--fg-on-emphasis)',
        fontFamily: 'Outfit, sans-serif',
        opacity: isDragging ? 0.5 : 1,
      }}
    >
      <div className="flex items-center gap-2">
        <GripVertical className="w-4 h-4 opacity-50" />
        {label}
      </div>
    </th>
  );
};

export default function Clients() {
  const navigate = useNavigate();
  const { getAllFields, getSectionsForOrg, getFieldsForOrg } = useFieldRegistry();
  const { activeOrganization } = useOrganization();

  const allRegistrySections = getSectionsForOrg("process", activeOrganization);
  const allRegistryProcessFields = getFieldsForOrg("process", activeOrganization);

  const [selectedProcessLogForDrawer, setSelectedProcessLogForDrawer] = useState<any | null>(null);
  const [showProcessDetailDrawer, setShowProcessDetailDrawer] = useState(false);
  const [showScribeModal, setShowScribeModal] = useState(false);
  const [processDrawerTab, setProcessDrawerTab] = useState<"general" | "history" | "documents" | "activity">("general");
  const [processHistoryFilters, setProcessHistoryFilters] = useState<ProcessDetailHistoryFilterState>({
    showPopup: false,
    quickFilter: null,
    eventTypeFilter: "Not specified",
    createdByFilter: "",
    dateFilter: "Any date",
    filtersActive: false,
    showAddFieldPopup: false,
    activeFilterFields: ["Event Type", "Created By", "Date"],
    selectedAddFields: ["Event Type", "Created By", "Date"],
  });

  const clientInfoFieldsList = Array.from(new Set([
    ...getAllFields("client")
      .filter(f => isFieldMatchingOrg(f, activeOrganization) && !["processes", "responsible"].includes(f.key))
      .map(f => f.label),
    "Company Size"
  ]));

  const allFilterFields = [
    ...clientInfoFieldsList,
    'Process', 'Responsible', 'Created On',
    'Last Contact: Today', 'Last Contact: Yesterday', 'Last Contact: Last 7 days', 'Last Contact: Last 30 days',
    'Last Call: Last 24 hours', 'Last Call: Last 7 days',
    'No activity in 7 days', 'No activity in 30 days',
    'Created: Today', 'Created: This week', 'Created: This month',
    'Overdue follow-up'
  ];

  const { clients, setClients } = useClients();

  const [modalProcess, setModalProcess] = useState("");
  const [modalStage, setModalStage] = useState("");

  const [searchParams] = useSearchParams();
  const pinnedCategory = (searchParams.get("category") || "").trim();

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategoryMode, setActiveCategoryMode] = useState<string>(() =>
    pinnedCategory ? pinnedCategory.toLowerCase() : "lead"
  );
  const contactCategories = useContactCategories();

  useEffect(() => {
    if (pinnedCategory) {
      setActiveCategoryMode(pinnedCategory.toLowerCase());
      setCurrentPage(1);
    }
  }, [pinnedCategory]);
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const categoryOptions = useMemo(() => {
    return contactCategories.map((cat) => ({
      id: cat.toLowerCase(),
      label: cat.toLowerCase().endsWith("s") ? cat : `${cat}s`,
      singular: cat,
      countKey: cat,
    }));
  }, [contactCategories]);

  const contactCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    contactCategories.forEach((cat) => {
      counts[cat] = 0;
    });
    clients.forEach((c) => {
      const rawType = (c.contact_type || c.contactType || "Lead").trim();
      const matched = contactCategories.find((cat) => cat.toLowerCase() === rawType.toLowerCase()) || "Lead";
      counts[matched] = (counts[matched] || 0) + 1;
    });
    return counts;
  }, [clients, contactCategories]);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showImportHowItWorks, setShowImportHowItWorks] = useState(false);
  const entityType = "clients";
  const entityLabel = "clients";
  const [importMethod, setImportMethod] = useState<"csv" | "webhook" | "integration">("csv");
  const [showWebhookInfo, setShowWebhookInfo] = useState(false);

  const [webhookSearchQuery, setWebhookSearchQuery] = useState("");
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState<"xlsx" | "csv">("xlsx");
  const [exportFieldsMode, setExportFieldsMode] = useState<"all" | "selected">("all");
  const allExportableFields = [
    "Name",
    "Email",
    "Phone",
    "Source",
    "Status",
    "Processes",
    "Stage",
    "Responsible",
    "Last Contact",
    "Created On",
    "Location",
    "Company",
    "Job Position",
  ];
  const [exportSelectedFields, setExportSelectedFields] = useState<string[]>([
    "Name",
    "Email",
    "Phone",
    "Source",
    "Status",
    "Processes",
    "Stage",
    "Responsible",
    "Last Contact",
    "Created On",
    "Location",
  ]);

  interface WebhookConfig {
    id: string;
    title: string;
    webhookLabel: string;
    selectedProcess?: string;
    selectedStage?: string;
    selectedFields: string[];
    fieldSearchQuery: string;
    fieldDropdownOpen: boolean;
    apiKey: { id: string; label: string; value: string } | null;
    apiKeyLabelInput: string;
    generated: boolean;
    requestMethod: "POST" | "GET";
    isExpanded: boolean;
  }

  const [webhookConfigs, setWebhookConfigs] = useState<WebhookConfig[]>([
    {
      id: crypto.randomUUID(),
      title: "Webhook 1",
      webhookLabel: "",
      selectedProcess: "",
      selectedStage: "",
      selectedFields: ["name", "phone"],
      fieldSearchQuery: "",
      fieldDropdownOpen: false,
      apiKey: { id: "default-key", label: "Production Key", value: "wh_a8833bf4_live_sec_9934" },
      apiKeyLabelInput: "",
      generated: true,
      requestMethod: "GET",
      isExpanded: true,
    },
  ]);

  const updateConfig = (id: string, patch: Partial<WebhookConfig>) => {
    setWebhookConfigs(prev => prev.map(c => c.id === id ? { ...c, ...patch } : c));
  };

  // Close webhook field picker dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      webhookConfigs.forEach(config => {
        if (config.fieldDropdownOpen && !target.closest(`.field-dropdown-${config.id}`)) {
          updateConfig(config.id, { fieldDropdownOpen: false });
        }
      });
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        webhookConfigs.forEach(config => {
          if (config.fieldDropdownOpen) {
            updateConfig(config.id, { fieldDropdownOpen: false });
          }
        });
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [webhookConfigs]);


  const getMergedClientFields = () => {
    const defaultClientWebhookFields = [
      { key: "name", label: "Name", source: "system", inputType: "text" },
      { key: "email", label: "Email", source: "system", inputType: "email" },
      { key: "phone", label: "Phone", source: "system", inputType: "tel" },
      { key: "country", label: "Country", source: "system", inputType: "text" },
      { key: "processes", label: "Processes", source: "system", inputType: "select" },
      { key: "stage", label: "Stage", source: "system", inputType: "text" },
      { key: "responsible", label: "Responsible Person", source: "system", inputType: "select" },
      { key: "status", label: "Status", source: "system", inputType: "select" },
    ];
    const registryFields = getAllFields("client");
    const mergedClientFields = [...defaultClientWebhookFields];
    registryFields.forEach(regField => {
      if (!mergedClientFields.some(f => f.key === regField.key)) {
        mergedClientFields.push({
          key: regField.key,
          label: regField.label,
          source: regField.source || "custom",
          inputType: regField.inputType || "text",
        });
      }
    });
    return mergedClientFields;
  };

  const fieldSampleValues: Record<string, any> = {
    name: "Sarah Johnson",
    email: "sarah.j@email.com",
    phone: "+1 5551234567",
    country: "US",
    processes: ["Patient Intake"],
    stage: "Initial Contact",
    responsible: "John Smith",
    status: "Active"
  };

  const getWebhookManualUrl = (apiKeyVal: string, selectedKeys: string[]) => {
    const apiKeyPart = apiKeyVal || "{YOUR_API_KEY}";
    const baseUrl = `https://app.mantraassist.com/api/webhooks/import/${entityType}?api_key=${apiKeyPart}`;
    const params = selectedKeys.map(key => {
      let val = `{${key.toUpperCase()}}`;
      if (key === "name") val = "{CLIENT_NAME}";
      if (key === "email") val = "{CLIENT_EMAIL}";
      if (key === "phone") val = "{CLIENT_PHONE}";
      if (key === "country") val = "{COUNTRY_CODE}";
      if (key === "processes") val = "{PROCESS_NAME}";
      if (key === "stage") val = "{STAGE_NAME}";
      if (key === "responsible") val = "{RESPONSIBLE_PERSON}";
      if (key === "status") val = "{STATUS}";
      return `&${key}=${val}`;
    }).join("");
    return baseUrl + params;
  };

  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showColumnToggle, setShowColumnToggle] = useState(false);
  const [newClient, setNewClient] = useState({
    name: "",
    contact_type: "Lead",
    email: "",
    phone: "",
    countryCode: "+1",
    countryFlag: "🇺🇸",
    stage: [] as string[],
    responsible: "",
    preferredCallingTime: "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    inquiryType: "",
    source: "",
    referring: "",
    companyName: "",
    jobPosition: "",
    numberOfEmployees: "",
  });
  const [showAdditionalDetails, setShowAdditionalDetails] = useState(false);
  const [duplicatePhoneMatches, setDuplicatePhoneMatches] = useState<Client[]>([]);
  const [showDuplicatePhoneModal, setShowDuplicatePhoneModal] = useState(false);
  const [shareContactsChannel, setShareContactsChannel] = useState<ShareChannel | null>(null);
  const [primaryPhoneRelation, setPrimaryPhoneRelation] = useState("Family Member");
  const [dateRange, setDateRange] = useState("Last 7 days");
  const [showBulkActionsDropdown, setShowBulkActionsDropdown] = useState(false);
  const [showBulkStageDropdown, setShowBulkStageDropdown] = useState(false);
  const [isBulkEditMode, setIsBulkEditMode] = useState(false);
  const [editedClients, setEditedClients] = useState<{ [key: string]: { name?: string, email?: string, phone?: string } }>({});

  // Schedule Call Modal
  const [showScheduleCallModal, setShowScheduleCallModal] = useState(false);
  const [selectedClientForScheduling, setSelectedClientForScheduling] = useState<Client | null>(null);
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // Client Profile Drawer
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const [selectedClientForProfile, setSelectedClientForProfile] = useState<Client | null>(null);
  const [editingProcesses, setEditingProcesses] = useState(false);
  const [processDropdownOpen, setProcessDropdownOpen] = useState(false);
  const [processSearchQuery, setProcessSearchQuery] = useState("");
  const [selectedProcesses, setSelectedProcesses] = useState<string[]>([]);
  const [drawerProcessStages, setDrawerProcessStages] = useState<Record<string, string>>({});
  const [hoveredStage, setHoveredStage] = useState<string | null>(null);

  // Hamburger menu state
  const [openMenuClientId, setOpenMenuClientId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Client Profile Action Modals
  const [showEditClientModal, setShowEditClientModal] = useState(false);
  const [showSendMessageModal, setShowSendMessageModal] = useState(false);
  const [showScheduleCallFromProfile, setShowScheduleCallFromProfile] = useState(false);
  const [showUpdateStageModal, setShowUpdateStageModal] = useState(false);

  // Edit Client Form State
  const [editClientForm, setEditClientForm] = useState({
    name: "",
    email: "",
    phone: "",
    location: "",
    status: "Active"
  });

  // Message Form State
  const [messageForm, setMessageForm] = useState({
    message: ""
  });

  const [selectedStage, setSelectedStage] = useState("");

  // Process Tab state for drawer activity
  const [activeProcessTabDrawer, setActiveProcessTabDrawer] = useState<string>("all");

  // Client Profile Drawer Tab state
  const [activeProfileTab, setActiveProfileTab] = useState<"overview" | "processes" | "activity" | "notes">("overview");

  // Inline editing state for Overview tab
  const [isEditingOverview, setIsEditingOverview] = useState(false);

  // Field Picker and Create Field states
  const [showFieldPicker, setShowFieldPicker] = useState(false);
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldType, setNewFieldType] = useState("");
  const [selectedFieldType, setSelectedFieldType] = useState<string | null>(null);
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldMultiple, setFieldMultiple] = useState(false);
  const [fieldShowAlways, setFieldShowAlways] = useState(true);
  const [fieldTooltip, setFieldTooltip] = useState(false);
  const [fieldVisibleToSelected, setFieldVisibleToSelected] = useState(false);
  const [fieldNameError, setFieldNameError] = useState(false);
  const [fieldTypeError, setFieldTypeError] = useState(false);

  // Select field modal states
  const [selectedFieldsForModal, setSelectedFieldsForModal] = useState<string[]>([]);
  const [fieldSearchQuery, setFieldSearchQuery] = useState("");

  // Process editing in Overview
  const [showProcessDropdownInOverview, setShowProcessDropdownInOverview] = useState(false);

  // Inline field editing
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editingFieldValue, setEditingFieldValue] = useState("");

  // Table scroll state
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [showScrollIndicator, setShowScrollIndicator] = useState(false);
  const [showScrollLeftIndicator, setShowScrollLeftIndicator] = useState(false);
  const scrollIntervalRef = useRef<number | null>(null);

  // Call Details Drawer (from Client Profile)
  const [showCallDetailsFromProfile, setShowCallDetailsFromProfile] = useState(false);
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isPlayingRecording, setIsPlayingRecording] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    name: true,
    email: true,
    phone: true,
    source: true,
    responsible: true,
    lastContact: true,
    status: true,
  });

  const [columnOrder, setColumnOrder] = useState<string[]>([
    'name',
    'email',
    'phone',
    'source',
    'responsible',
    'lastContact',
    'status',
  ]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const totalRecords = 5380; // Mock total for demonstration

  // Selection state
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());

  // Advanced Filter System State
  interface ActiveFilter {
    field: string;
    label: string;
    values: string[];
  }
  const [activeFilters, setActiveFilters] = useState<ActiveFilter[]>([]);
  const [filterDropdowns, setFilterDropdowns] = useState<{ [key: string]: boolean }>({});
  const [selectedName, setSelectedName] = useState<string[]>([]);
  const [nameSearch, setNameSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedProcess, setSelectedProcess] = useState<string[]>([]);
  const [selectedResponsible, setSelectedResponsible] = useState<string[]>([]);
  const [selectedLastContact, setSelectedLastContact] = useState("Any date");
  const [selectedCreatedOn, setSelectedCreatedOn] = useState("Any date");
  const [customDateStart, setCustomDateStart] = useState("");
  const [customDateEnd, setCustomDateEnd] = useState("");
  const [showFilterFieldSettings, setShowFilterFieldSettings] = useState(false);
  const [showAddFieldPopup, setShowAddFieldPopup] = useState(false);
  const [filterFieldCategories, setFilterFieldCategories] = useState({
    client: true,
    process: true,
    activity: true,
  });
  const [availableFilterFields, setAvailableFilterFields] = useState<string[]>([
    "Name", "Status", "Processes", "Responsible", "Created on", "Phone", "Email", "Location", "Company", "Role", "Last Contact Date", "Tags"
  ]);
  const [activeFilterFields, setActiveFilterFields] = useState<string[]>([
    "Name", "Status", "Processes", "Responsible", "Created on"
  ]);
  const [responsibleSearch, setResponsibleSearch] = useState("");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("All");


  // Bulk action modals
  const [showTriggerCallsModal, setShowTriggerCallsModal] = useState(false);
  const [scheduleOption, setScheduleOption] = useState<"immediate" | "scheduled">("immediate");
  const [triggerScheduledDate, setTriggerScheduledDate] = useState("");
  const [triggerScheduledTime, setTriggerScheduledTime] = useState("");

  // Process and Stage mapping
  const processStages: { [key: string]: string[] } = {
    "Patient Intake": ["Initial Contact", "Insurance Verify", "Schedule Appt", "Appointment"],
    "Follow-up Calls": ["Initial Contact", "Appointment", "Completed"],
    "Billing Support": ["Initial Contact", "Billing Inquiry", "Issue Resolution", "Payment Reminder"],
    "Appointment Scheduling": ["Initial Contact", "Slot Selection", "Confirmation", "Completed"],
    "Insurance Verification": ["Initial Contact", "Document Check", "Verification", "Approval"],
  };

  // Shared process/stage helpers imported from ProcessStageSelect

  // Team members / Employees list from store
  const { teamMembers: storedTeam } = useTeamMembers();
  const teamMembers = storedTeam && storedTeam.length > 0
    ? storedTeam.map((m) => m.name)
    : [
        "John Smith",
        "Sarah Johnson",
        "Michael Chen",
        "Emily Davis",
        "Robert Wilson",
        "Jessica Brown",
        "David Martinez",
        "Amanda Taylor",
      ];

  const countries = [
    { code: "+1", flag: "🇺🇸", name: "United States" },
    { code: "+1", flag: "🇨🇦", name: "Canada" },
    { code: "+91", flag: "🇮🇳", name: "India" },
    { code: "+44", flag: "🇬🇧", name: "United Kingdom" },
    { code: "+61", flag: "🇦🇺", name: "Australia" },
  ];

  // Close dropdown when clicking outside or pressing Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (processDropdownOpen && !target.closest('.process-dropdown-container')) {
        setProcessDropdownOpen(false);
      }
      if (showFieldPicker && !target.closest('.field-picker-container')) {
        setShowFieldPicker(false);
      }
      if (openMenuClientId && !target.closest('.hamburger-menu-container')) {
        setOpenMenuClientId(null);
      }
      // Close filter dropdowns when clicking outside
      if (Object.values(filterDropdowns).some(v => v)) {
        if (!target.closest('.filter-dropdown-container') && !target.closest('button')) {
          setFilterDropdowns({});
        }
      }
      // Close filter panel when clicking outside search bar and filter panel
      if (showFilterPanel) {
        if (!target.closest('.search-bar-container') && !target.closest('.filter-panel-container')) {
          setShowFilterPanel(false);
        }
      }
      // Close add field popup when clicking outside
      if (showAddFieldPopup && !target.closest('.add-field-popup-container') && !target.closest('.add-field-button')) {
        setShowAddFieldPopup(false);
      }
      // Close webhook info popover when clicking outside
      if (showWebhookInfo && !target.closest('.webhook-info-popover')) {
        setShowWebhookInfo(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowWebhookInfo(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [processDropdownOpen, showFieldPicker, filterDropdowns, showFilterPanel, showAddFieldPopup, showWebhookInfo]);

  // Check if table needs horizontal scroll
  useEffect(() => {
    const checkScroll = () => {
      if (tableScrollRef.current) {
        const { scrollWidth, clientWidth, scrollLeft } = tableScrollRef.current;
        const canScrollRight = scrollWidth > clientWidth && scrollLeft < (scrollWidth - clientWidth - 10);
        const canScrollLeft = scrollLeft > 10;
        setShowScrollIndicator(canScrollRight);
        setShowScrollLeftIndicator(canScrollLeft);
      }
    };

    checkScroll();
    window.addEventListener('resize', checkScroll);

    return () => {
      window.removeEventListener('resize', checkScroll);
      if (scrollIntervalRef.current) {
        cancelAnimationFrame(scrollIntervalRef.current);
      }
    };
  }, [clients]);

  const handleScrollRightMouseEnter = () => {
    let velocity = 0;
    const maxVelocity = 3;
    const acceleration = 0.15;

    const scroll = () => {
      if (tableScrollRef.current) {
        velocity = Math.min(velocity + acceleration, maxVelocity);
        tableScrollRef.current.scrollLeft += velocity;

        const { scrollWidth, clientWidth, scrollLeft } = tableScrollRef.current;
        if (scrollLeft >= scrollWidth - clientWidth) {
          if (scrollIntervalRef.current) {
            cancelAnimationFrame(scrollIntervalRef.current);
            scrollIntervalRef.current = null;
          }
          return;
        }

        scrollIntervalRef.current = requestAnimationFrame(scroll);
      }
    };

    scrollIntervalRef.current = requestAnimationFrame(scroll);
  };

  const handleScrollLeftMouseEnter = () => {
    let velocity = 0;
    const maxVelocity = 3;
    const acceleration = 0.15;

    const scroll = () => {
      if (tableScrollRef.current) {
        velocity = Math.min(velocity + acceleration, maxVelocity);
        tableScrollRef.current.scrollLeft -= velocity;

        if (tableScrollRef.current.scrollLeft <= 0) {
          if (scrollIntervalRef.current) {
            cancelAnimationFrame(scrollIntervalRef.current);
            scrollIntervalRef.current = null;
          }
          return;
        }

        scrollIntervalRef.current = requestAnimationFrame(scroll);
      }
    };

    scrollIntervalRef.current = requestAnimationFrame(scroll);
  };

  const handleScrollMouseLeave = () => {
    if (scrollIntervalRef.current) {
      cancelAnimationFrame(scrollIntervalRef.current);
      scrollIntervalRef.current = null;
    }
  };

  const moveClient = (dragIndex: number, hoverIndex: number) => {
    const draggedClient = paginatedClients[dragIndex];
    const updatedClients = [...paginatedClients];
    updatedClients.splice(dragIndex, 1);
    updatedClients.splice(hoverIndex, 0, draggedClient);

    // Update the main clients array
    const startIndex = (currentPage - 1) * rowsPerPage;
    const newClients = [...clients];
    const paginatedUpdated = updatedClients.map((c, idx) => {
      const globalIndex = startIndex + idx;
      return newClients[globalIndex];
    });

    updatedClients.forEach((client, idx) => {
      newClients[startIndex + idx] = client;
    });

    setClients(newClients);
  };

  const moveColumn = (dragIndex: number, hoverIndex: number) => {
    const newColumnOrder = [...columnOrder];
    const [draggedColumn] = newColumnOrder.splice(dragIndex, 1);
    newColumnOrder.splice(hoverIndex, 0, draggedColumn);
    setColumnOrder(newColumnOrder);
  };

  const renderCell = (columnKey: string, client: Client) => {
    switch (columnKey) {
      case 'name':
        return (
          <td key="name" className="px-3 py-1 whitespace-nowrap">
            {isBulkEditMode && selectedRows.has(client.id) ? (
              <input
                type="text"
                value={editedClients[client.id]?.name ?? client.name}
                onChange={(e) => handleEditClient(client.id, 'name', e.target.value)}
                className="w-full px-2.5 py-1 bg-input-background border-2 border-primary/50 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary"
                style={{ fontFamily: 'DM Sans, sans-serif' }}
              />
            ) : (
              <button
                onClick={() => { const targetId = client.id ? String(client.id).replace(/^#/, "") : `CL-${Date.now()}`; navigate(`/clients/${targetId}`); }}
                className="font-medium text-xs hover:underline cursor-pointer text-left"
                style={{
                  fontFamily: 'DM Sans, sans-serif',
                  color: 'var(--link-alt)',
                  fontWeight: 500
                }}
              >
                {client.name}
              </button>
            )}
          </td>
        );
      case 'email':
        return (
          <td key="email" className="px-3 py-1 whitespace-nowrap">
            {isBulkEditMode && selectedRows.has(client.id) ? (
              <input
                type="email"
                value={editedClients[client.id]?.email ?? client.email}
                onChange={(e) => handleEditClient(client.id, 'email', e.target.value)}
                className="w-full px-2.5 py-1 bg-input-background border-2 border-primary/50 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              />
            ) : (
              <span className="text-xs" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>{client.email}</span>
            )}
          </td>
        );
      case 'phone':
        return (
          <td key="phone" className="px-3 py-1 whitespace-nowrap">
            {isBulkEditMode && selectedRows.has(client.id) ? (
              <input
                type="tel"
                value={editedClients[client.id]?.phone ?? client.phone}
                onChange={(e) => handleEditClient(client.id, 'phone', e.target.value)}
                className="w-full px-2.5 py-1 bg-input-background border-2 border-primary/50 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              />
            ) : (
              <span className="text-xs" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>{client.phone}</span>
            )}
          </td>
        );
      case 'source':
        return (
          <td key="source" className="px-3 py-1 text-xs whitespace-nowrap" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
            {isBulkEditMode && selectedRows.has(client.id) ? (
              <select
                value={client.source || "Self Gen"}
                onChange={(e) => {
                  setClients(prev => prev.map(c =>
                    c.id === client.id ? { ...c, source: e.target.value } : c
                  ));
                }}
                className="text-xs px-2 py-0.5 border border-input rounded-lg bg-input-background"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                <option value="Bitirix">Bitirix</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Facebook">Facebook</option>
                <option value="Self Gen">Self Gen</option>
              </select>
            ) : (
              client.source || '—'
            )}
          </td>
        );
      case 'responsible':
        return (
          <td key="responsible" className="px-3 py-1 text-xs whitespace-nowrap" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
            {isBulkEditMode && selectedRows.has(client.id) ? (
              <select
                value={client.responsible}
                onChange={(e) => {
                  setClients(prev => prev.map(c =>
                    c.id === client.id ? { ...c, responsible: e.target.value } : c
                  ));
                }}
                className="text-xs px-2 py-0.5 border border-input rounded-lg bg-input-background"
                style={{ fontFamily: 'Outfit, sans-serif', minWidth: '140px' }}
              >
                <option value="John Smith">John Smith</option>
                <option value="Sarah Johnson">Sarah Johnson</option>
                <option value="Michael Chen">Michael Chen</option>
                <option value="Robert Wilson">Robert Wilson</option>
                <option value="Emily Davis">Emily Davis</option>
                <option value="Jessica Brown">Jessica Brown</option>
                <option value="David Martinez">David Martinez</option>
                <option value="Amanda Taylor">Amanda Taylor</option>
              </select>
            ) : (
              client.responsible || '-'
            )}
          </td>
        );
      case 'lastContact':
        return (
          <td key="lastContact" className="px-3 py-1 text-xs whitespace-nowrap" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
            {isBulkEditMode && selectedRows.has(client.id) ? (
              <input
                type="date"
                value={client.lastContact}
                onChange={(e) => {
                  setClients(prev => prev.map(c =>
                    c.id === client.id ? { ...c, lastContact: e.target.value } : c
                  ));
                }}
                className="text-xs px-2 py-0.5 border border-input rounded-lg bg-input-background"
                style={{ fontFamily: 'Outfit, sans-serif', minWidth: '130px' }}
              />
            ) : (
              client.lastContact
            )}
          </td>
        );
      case 'status':
        return (
          <td key="status" className="px-3 py-1 whitespace-nowrap">
            {isBulkEditMode && selectedRows.has(client.id) ? (
              <select
                value={client.status}
                onChange={(e) => {
                  setClients(prev => prev.map(c =>
                    c.id === client.id ? { ...c, status: e.target.value } : c
                  ));
                }}
                className="text-xs px-2 py-0.5 border border-input rounded-lg bg-input-background"
                style={{ fontFamily: 'Outfit, sans-serif', minWidth: '100px' }}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            ) : (
              <span
                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${client.status === "Active"
                  ? "bg-success-bg text-success"
                  : client.status === "Pending"
                    ? "bg-warning-bg text-warning"
                    : "bg-muted text-muted-foreground"
                  }`}
              >
                {client.status}
              </span>
            )}
          </td>
        );
      case 'contact_type':
      case 'category':
        return (
          <td key="contact_type" className="px-3 py-1 text-xs whitespace-nowrap text-foreground font-medium" style={{ fontFamily: 'Outfit, sans-serif' }}>
            {client.contact_type || client.contactType || "Lead"}
          </td>
        );
      default:
        return null;
    }
  };

  const handleAddClient = (forceCreate = false) => {
    // Validate required fields
    if (!newClient.name || !newClient.phone || newClient.stage.length === 0 || !newClient.responsible) {
      toast.error("Please fill in all required fields");
      return;
    }

    // Validate email format if provided
    if (newClient.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newClient.email)) {
      toast.error("Please enter a valid email address");
      return;
    }

    // Check for existing contact(s) sharing this phone number
    if (!forceCreate) {
      const fullPhone = `${newClient.countryCode} ${newClient.phone}`;
      const matches = findClientsByPhone(clients, fullPhone);
      if (matches.length > 0) {
        setDuplicatePhoneMatches(matches);
        setShowDuplicatePhoneModal(true);
        return;
      }
    }

    // Extract unique processes from selected stages
    const extractedProcesses = Array.from(
      new Set(
        newClient.stage.map((s) => (s.includes(":") ? s.split(":")[0].trim() : s.trim()))
      )
    );

    const generatedId = `CL-${String(Date.now()).slice(-4)}`;

    const client: Client = {
      id: generatedId,
      name: newClient.name,
      email: newClient.email,
      phone: `${newClient.countryCode} ${newClient.phone}`,
      country: "United States",
      countryCode: newClient.countryCode,
      countryFlag: newClient.countryFlag,
      processes: extractedProcesses.length > 0 ? extractedProcesses : ["Patient Intake"],
      stage: newClient.stage.join(", "),
      responsible: newClient.responsible,
      lastContact: new Date().toISOString().split("T")[0],
      status: "Active",
      source: newClient.source || "Self Gen",
      contactType: newClient.contact_type || "Lead",
      contact_type: newClient.contact_type || "Lead",
      companyName: newClient.companyName,
      jobPosition: newClient.jobPosition,
      numberOfEmployees: newClient.numberOfEmployees,
      ...(forceCreate
        ? {
            relatedToPrimaryPhone: true,
            primaryPhoneRelation: primaryPhoneRelation || "Family Member",
          }
        : {}),
    } as Client;

    const updatedClients = [client, ...clients];
    saveStoredClients(updatedClients);
    setShowDuplicatePhoneModal(false);
    setDuplicatePhoneMatches([]);

    // Automatically create process log entries for each assigned process & stage so it appears in /deals
    newClient.stage.forEach((selectedStage, idx) => {
      const parts = selectedStage.split(":");
      const pName = parts[0]?.trim() || "Client Intake";
      const sName = parts[1]?.trim() || parts[0]?.trim() || "Initial Contact";

      addProcessCallLog({
        clientId: client.id,
        clientName: client.name,
        processName: pName,
        stageName: sName,
      });

      // Also create a Deal entry so it shows up in Kanban/Deals view
      try {
        const rawDeals = sessionStorage.getItem("deals");
        const existingDeals: any[] = rawDeals ? JSON.parse(rawDeals) : [];
        const newDeal = {
          id: `DEAL-${client.id}-${idx + 1}`,
          dealName: `${client.name} - ${pName}`,
          clientName: client.name,
          amount: 0,
          currency: "₹",
          createdDate: new Date().toISOString().split("T")[0],
          status: "In Progress" as const,
          responsible: client.responsible || "Unassigned",
          stage: `${pName}: ${sName}`,
        };
        sessionStorage.setItem("deals", JSON.stringify([newDeal, ...existingDeals]));
        window.dispatchEvent(new Event("deals_updated"));
      } catch {}
    });

    // Reset form
    setNewClient({
      name: "",
      contact_type: "Lead",
      email: "",
      phone: "",
      countryCode: "+1",
      countryFlag: "🇺🇸",
      stage: [] as string[],
      responsible: "",
      preferredCallingTime: "",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      inquiryType: "",
      source: "",
      referring: "",
      companyName: "",
      jobPosition: "",
      numberOfEmployees: "",
    });
    setShowAdditionalDetails(false);
    setShowAddModal(false);

    toast.success("Contact added successfully");
  };

  const handleDeleteClient = (id: string) => {
    setClients(clients.filter((c) => c.id !== id));
    toast.success("Client deleted");
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleImport = () => {
    if (!selectedFile) {
      toast.error("Please select a file to import");
      return;
    }

    // Simulate import process
    toast.success(`Importing clients from ${selectedFile.name}...`);
    setShowImportModal(false);
    setSelectedFile(null);
  };

  const handleDownloadTemplate = () => {
    // In a real app, this would download an actual CSV file
    toast.success("Sample CSV template downloaded");
  };

  const handleEnterBulkEdit = () => {
    setIsBulkEditMode(true);
    setShowBulkActionsDropdown(false);
    // Initialize edited clients with current values
    const initialEdits: { [key: string]: { name?: string, email?: string, phone?: string } } = {};
    Array.from(selectedRows).forEach(id => {
      const client = clients.find(c => c.id === id);
      if (client) {
        initialEdits[id] = {
          name: client.name,
          email: client.email,
          phone: client.phone,
        };
      }
    });
    setEditedClients(initialEdits);
  };

  const handleSaveBulkEdit = () => {
    // Apply changes to clients
    const updatedClients = clients.map(client => {
      if (editedClients[client.id]) {
        return {
          ...client,
          name: editedClients[client.id].name || client.name,
          email: editedClients[client.id].email || client.email,
          phone: editedClients[client.id].phone || client.phone,
        };
      }
      return client;
    });
    setClients(updatedClients);
    setIsBulkEditMode(false);
    setEditedClients({});
    toast.success(`${selectedRows.size} client(s) updated successfully`);
  };

  const handleCancelBulkEdit = () => {
    setIsBulkEditMode(false);
    setEditedClients({});
  };

  const handleEditClient = (id: string, field: 'name' | 'email' | 'phone', value: string) => {
    setEditedClients(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value,
      }
    }));
  };

  const handleOpenScheduleModal = (client: Client) => {
    setSelectedClientForScheduling(client);
    // Set default date to today
    const today = new Date();
    setScheduledDate(today.toISOString().split("T")[0]);
    setScheduledTime("09:00");
    setSelectedMonth(today.getMonth());
    setSelectedYear(today.getFullYear());
    setShowScheduleCallModal(true);
  };

  const handleScheduleCall = () => {
    if (!selectedClientForScheduling || !scheduledDate || !scheduledTime) {
      toast.error("Please select date and time");
      return;
    }

    // In a real app, this would save to backend
    toast.success("Call scheduled successfully");
    setShowScheduleCallModal(false);
    setSelectedClientForScheduling(null);
    setScheduledDate("");
    setScheduledTime("");
  };

  const handleToggleProcess = (processName: string) => {
    setSelectedProcesses(prev =>
      prev.includes(processName)
        ? prev.filter(p => p !== processName)
        : [...prev, processName]
    );
  };

  const handleSaveProcesses = () => {
    if (!selectedClientForProfile) return;

    const updatedClients = clients.map(c =>
      c.id === selectedClientForProfile.id
        ? { ...c, processes: selectedProcesses }
        : c
    );

    setClients(updatedClients);
    setSelectedClientForProfile({
      ...selectedClientForProfile,
      processes: selectedProcesses
    });
    setEditingProcesses(false);
    setProcessDropdownOpen(false);
    toast.success("Processes updated successfully");
  };

  const handleStageClick = (stage: string, stageIndex: number) => {
    if (!selectedClientForProfile) return;

    const allStages = ["Patient Intake", "Follow-up Calls", "Billing Support", "Appointment Scheduling", "Insurance Verification"];

    // Set the primary process to the clicked stage
    const updatedProcesses = [stage];

    const updatedClients = clients.map(c =>
      c.id === selectedClientForProfile.id
        ? { ...c, processes: updatedProcesses }
        : c
    );

    setClients(updatedClients);
    setSelectedClientForProfile({
      ...selectedClientForProfile,
      processes: updatedProcesses
    });
    setSelectedProcesses(updatedProcesses);
    toast.success(`Process updated to ${stage}`);
  };

  const handleOpenEditClient = () => {
    if (!selectedClientForProfile) return;
    setEditClientForm({
      name: selectedClientForProfile.name,
      email: selectedClientForProfile.email,
      phone: selectedClientForProfile.phone,
      location: selectedClientForProfile.location || "",
      status: selectedClientForProfile.status
    });
    setShowEditClientModal(true);
  };

  const handleSaveEditClient = () => {
    if (!selectedClientForProfile) return;

    const updatedClients = clients.map(c =>
      c.id === selectedClientForProfile.id
        ? { ...c, name: editClientForm.name, email: editClientForm.email, phone: editClientForm.phone, location: editClientForm.location, status: editClientForm.status }
        : c
    );

    setClients(updatedClients);
    setSelectedClientForProfile({
      ...selectedClientForProfile,
      name: editClientForm.name,
      email: editClientForm.email,
      phone: editClientForm.phone,
      location: editClientForm.location,
      status: editClientForm.status
    });
    setShowEditClientModal(false);
    toast.success("Client information updated successfully");
  };

  const handleCallNow = () => {
    if (!selectedClientForProfile) return;
    toast.success(`Calling ${selectedClientForProfile.name}...`);
  };

  const handleSendMessage = () => {
    if (!selectedClientForProfile) return;
    setMessageForm({ message: "" });
    setShowSendMessageModal(true);
  };

  const handleSendMessageSubmit = () => {
    if (!messageForm.message.trim()) {
      toast.error("Please enter a message");
      return;
    }
    setShowSendMessageModal(false);
    toast.success("Message sent successfully");
    setMessageForm({ message: "" });
  };

  const handleOpenScheduleCallFromProfile = () => {
    if (!selectedClientForProfile) return;
    setSelectedClientForScheduling(selectedClientForProfile);
    setShowScheduleCallFromProfile(true);
    setScheduledDate("");
    setScheduledTime("");
  };

  const handleSaveScheduleCallFromProfile = () => {
    if (!scheduledDate || !scheduledTime) {
      toast.error("Please select both date and time");
      return;
    }
    setShowScheduleCallFromProfile(false);
    toast.success("Call scheduled successfully");
    setScheduledDate("");
    setScheduledTime("");
  };

  const handleOpenUpdateStage = () => {
    if (!selectedClientForProfile) return;
    setSelectedStage(selectedClientForProfile.stage);
    setShowUpdateStageModal(true);
  };

  const handleSaveUpdateStage = () => {
    if (!selectedClientForProfile || !selectedStage) return;

    const updatedClients = clients.map(c =>
      c.id === selectedClientForProfile.id
        ? { ...c, stage: selectedStage }
        : c
    );

    setClients(updatedClients);
    setSelectedClientForProfile({
      ...selectedClientForProfile,
      stage: selectedStage
    });
    setShowUpdateStageModal(false);
    toast.success("Stage updated successfully");
  };

  const handleViewCallDetails = (callId: string) => {
    setSelectedCallId(callId);
    setShowCallDetailsFromProfile(true);
  };

  // Mock data for drawer - Sarah Johnson's processes and activities
  const drawerClientProcesses = selectedClientForProfile ? (() => {
    // Extract unique headings from processes (part before colon)
    const headings = new Set<string>();
    selectedClientForProfile.processes.forEach((processName) => {
      const parts = processName.split(':');
      if (parts.length >= 1) {
        headings.add(parts[0].trim());
      }
    });

    return Array.from(headings).map((heading, idx) => ({
      id: `process-${idx + 1}`,
      name: heading,
      currentStage: idx === 0 ? "Insurance Verification" : "Billing Inquiry",
      lastActivity: "Apr 10, 2024",
      status: "In Progress" as "In Progress" | "Completed" | "Pending" | "On Hold",
      created: idx === 0 ? "2024-03-15 09:30" : "2024-04-01 14:20",
      responsible: idx === 0 ? "John Smith" : "Emily Davis"
    }));
  })() : [];

  const drawerActivityItems = selectedClientForProfile ? (() => {
    // Helper function to find process ID by heading
    const findProcessId = (heading: string) => {
      const process = drawerClientProcesses.find(p => p.name === heading);
      return process?.id || "process-1";
    };

    return [
      {
        id: "act-1",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        type: "outbound_call" as const,
        date: "Apr 10, 2024",
        time: "2:30 PM",
        title: "Outbound Call Completed",
        stage: "Insurance Verification",
        duration: "4:32",
        status: "Completed",
        callId: "CALL-001",
      },
      {
        id: "act-2",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        type: "stage_change" as const,
        date: "Apr 8, 2024",
        time: "10:15 AM",
        title: "Stage Changed",
        description: "Moved from Initial Contact → Insurance Verification",
      },
      {
        id: "act-3",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        type: "outbound_call" as const,
        date: "Apr 8, 2024",
        time: "9:30 AM",
        title: "Outbound Call Completed",
        stage: "Initial Contact",
        duration: "3:15",
        status: "Completed",
        callId: "CALL-002",
      },
      {
        id: "act-4",
        processId: findProcessId("Patient Intake"),
        processName: "Patient Intake",
        type: "failed_call" as const,
        date: "Apr 7, 2024",
        time: "5:20 PM",
        title: "Outbound Call Failed",
        stage: "Initial Contact",
        duration: "0:00",
        status: "Failed",
        callId: "CALL-003",
      },
      {
        id: "act-5",
        processId: findProcessId("Follow-up Calls"),
        processName: "Follow-up Calls",
        type: "inbound_call" as const,
        date: "Apr 10, 2024",
        time: "1:45 PM",
        title: "Inbound Call Received",
        stage: "Follow-up",
        duration: "5:05",
        status: "Completed",
        callId: "CALL-007",
      },
    ];
  })() : [];

  const getDrawerActivityCount = (processId: string) => {
    if (processId === "all") return drawerActivityItems.length;
    return drawerActivityItems.filter(item => item.processId === processId).length;
  };

  const filteredDrawerActivities = activeProcessTabDrawer === "all"
    ? drawerActivityItems
    : drawerActivityItems.filter(item => item.processId === activeProcessTabDrawer);

  const selectedDrawerProcess = drawerClientProcesses.find(p => p.id === activeProcessTabDrawer);

  const getDrawerActivityIcon = (type: string) => {
    switch (type) {
      case "outbound_call": return <PhoneOutgoing className="w-5 h-5" />;
      case "inbound_call": return <PhoneIncoming className="w-5 h-5" />;
      case "failed_call": return <PhoneOff className="w-5 h-5" />;
      case "stage_change": return <Settings className="w-5 h-5" />;
      case "call_scheduled": return <CalendarClock className="w-5 h-5" />;
      default: return <Clock className="w-5 h-5" />;
    }
  };

  const getDrawerActivityColor = (type: string) => {
    switch (type) {
      case "outbound_call":
      case "inbound_call":
        return "text-secondary bg-secondary/10";
      case "failed_call":
        return "text-destructive bg-destructive/10";
      case "stage_change":
        return "text-primary bg-primary/10";
      case "call_scheduled":
        return "text-warning bg-warning/10";
      default:
        return "text-muted-foreground bg-muted";
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === "text/csv" || file.name.endsWith('.csv')) {
        setSelectedFile(file);
      } else {
        toast.error("Please upload a CSV file");
      }
    }
  };

  const handleExport = () => {
    setIsExporting(true);
    toast.loading("Exporting data...");

    // Simulate export process
    setTimeout(() => {
      setIsExporting(false);
      toast.dismiss();
      toast.success("Clients data exported successfully");
      // In a real app, this would trigger a file download
    }, 2000);
  };

  // Selection handlers
  const handleSelectAll = () => {
    const currentPageClients = paginatedClients.map((c) => c.id);
    if (currentPageClients.every((id) => selectedRows.has(id))) {
      // Deselect all on current page
      setSelectedRows(new Set([...selectedRows].filter((id) => !currentPageClients.includes(id))));
    } else {
      // Select all on current page
      setSelectedRows(new Set([...selectedRows, ...currentPageClients]));
    }
  };

  const handleSelectRow = (id: string) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRows(newSelected);
  };

  const handleRowsPerPageChange = (newRowsPerPage: number) => {
    setRowsPerPage(newRowsPerPage);
    setCurrentPage(1); // Reset to first page
  };

  // Bulk actions
  const handleTriggerCalls = () => {
    const count = selectedRows.size;
    if (scheduleOption === "immediate") {
      toast.success(`${count} call${count > 1 ? 's' : ''} triggered successfully`);
    } else {
      toast.success(`${count} call${count > 1 ? 's' : ''} scheduled for ${triggerScheduledDate} at ${triggerScheduledTime}`);
    }
    setSelectedRows(new Set());
    setShowTriggerCallsModal(false);
    setScheduleOption("immediate");
    setTriggerScheduledDate("");
    setTriggerScheduledTime("");
  };

  const handleClearSelection = () => {
    setSelectedRows(new Set());
  };

  // Advanced Filtering Logic
  const filteredClients = clients.filter((client) => {
    // Mode switcher category filter
    const clientType = (client.contact_type || client.contactType || "Lead").toLowerCase();
    const matchesCategoryMode = clientType === activeCategoryMode.toLowerCase();
    if (!matchesCategoryMode) return false;

    // Text search filter
    const matchesSearch = searchQuery === "" ||
      client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      client.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      client.phone.includes(searchQuery) ||
      (client.contact_type && client.contact_type.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (client.companyName && client.companyName.toLowerCase().includes(searchQuery.toLowerCase()));

    // Name filter (from dropdown)
    const matchesName = selectedName.length === 0 || selectedName.includes(client.name);

    // Status filter
    const matchesStatus = selectedStatusFilter === 'All' || client.status === selectedStatusFilter;

    // Process filter (renamed to Processes)
    const matchesProcess = selectedProcess.length === 0 ||
      selectedProcess.some(process => client.processes?.includes(process));

    // Responsible filter
    const matchesResponsible = selectedResponsible.length === 0 ||
      (client.responsible && selectedResponsible.includes(client.responsible));

    // Last Contact date filter
    const matchesLastContact = selectedLastContact === "Any date" || (() => {
      const contactDate = new Date(client.lastContact);
      const today = new Date();

      switch (selectedLastContact) {
        case "Today":
          return contactDate.toDateString() === today.toDateString();
        case "Yesterday":
          const yesterday = new Date(today);
          yesterday.setDate(yesterday.getDate() - 1);
          return contactDate.toDateString() === yesterday.toDateString();
        case "Last 7 days":
          const sevenDaysAgo = new Date(today);
          sevenDaysAgo.setDate(today.getDate() - 7);
          return contactDate >= sevenDaysAgo;
        case "Last 30 days":
          const thirtyDaysAgo = new Date(today);
          thirtyDaysAgo.setDate(today.getDate() - 30);
          return contactDate >= thirtyDaysAgo;
        default:
          return true;
      }
    })();

    return matchesSearch && matchesName && matchesStatus && matchesProcess && matchesResponsible && matchesLastContact;
  });

  const totalPages = Math.ceil(totalRecords / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, totalRecords);
  const paginatedClients = filteredClients.slice(startIndex, endIndex);

  // Check if all rows on current page are selected
  const currentPageClientIds = paginatedClients.map((c) => c.id);
  const allSelected = currentPageClientIds.length > 0 && currentPageClientIds.every((id) => selectedRows.has(id));
  const someSelected = currentPageClientIds.some((id) => selectedRows.has(id)) && !allSelected;

  return (
    <>
      <div className="min-h-screen bg-canvas">
        <div className="px-10 sm:px-12 py-7.5 sm:py-8 w-full space-y-7">
          <PageHeader
            title={
              pinnedCategory
                ? categoryOptions.find((c) => c.id === activeCategoryMode)?.label || pinnedCategory
                : "Contacts"
            }
            subtitle="Manage your contact directory, leads, suppliers, vendors, and interactions with precision"
            badge={
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary-50 text-brand-fg border border-primary-200/60">
                Directory
              </span>
            }
          >
            <HowItWorksButton onClick={() => setShowHelp(true)} label="How Contacts Work" />
          </PageHeader>

          {/* Action Bar powered by PageTopBar */}
          <PageTopBar
            isBottomPanelAttached={showFilterPanel}
            leftElement={
              pinnedCategory ? undefined : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="h-[36px] px-3.5 bg-surface border border-input hover:border-line-strong-alt rounded-lg text-xs font-semibold text-foreground flex items-center justify-between gap-2.5 transition-all shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary min-w-[125px]"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <span>{categoryOptions.find((c) => c.id === activeCategoryMode)?.label || "Leads"}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-44 bg-surface shadow-lg rounded-xl border border-border p-1 z-50">
                  {categoryOptions.map((opt) => {
                    const isSelected = activeCategoryMode === opt.id;
                    return (
                      <DropdownMenuItem
                        key={opt.id}
                        onClick={() => {
                          setActiveCategoryMode(opt.id);
                          setCurrentPage(1);
                        }}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-primary/10 text-primary font-bold"
                            : "text-foreground hover:bg-muted font-medium"
                        }`}
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                            isSelected ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {contactCounts[opt.countKey] || 0}
                        </span>
                      </DropdownMenuItem>
                    );
                  })}
                  <div className="h-px bg-border my-1" />
                  <DropdownMenuItem
                    onClick={() => setIsAddCategoryModalOpen(true)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 hover:bg-primary-50/70 rounded-lg cursor-pointer transition-colors"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Category</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              )
            }
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={`Search ${(categoryOptions.find((c) => c.id === activeCategoryMode)?.label || "contacts").toLowerCase()}...`}
            activeFilters={activeFilters}
            onRemoveFilter={(index) => {
              const filter = activeFilters[index];
              const newFilters = activeFilters.filter((_, i) => i !== index);
              setActiveFilters(newFilters);
              if (filter.field === 'name') setSelectedName([]);
              if (filter.field === 'status') setSelectedStatus([]);
              if (filter.field === 'process') setSelectedProcess([]);
              if (filter.field === 'responsible') setSelectedResponsible([]);
            }}
            onClearAllFilters={() => {
              setActiveFilters([]);
              setSelectedName([]);
              setNameSearch("");
              setSelectedStatus([]);
              setSelectedProcess([]);
              setSelectedResponsible([]);
              setSelectedLastContact("Any date");
              setSelectedCreatedOn("Any date");
            }}
            resultsCount={filteredClients.length}
            showSearchModal={showSearchModal}
            onSearchModalToggle={setShowSearchModal}
            onImport={() => setShowImportModal(true)}
            onExport={() => setShowExportModal(true)}
            isExporting={isExporting}
            primaryAction={{
              label: `Add ${categoryOptions.find((c) => c.id === activeCategoryMode)?.singular || "Contact"}`,
              onClick: () => {
                navigate(`/clients/new?type=${activeCategoryMode}`);
              },
            }}
            customFilterModalContent={
              <div className="flex" style={{ maxHeight: '580px' }}>
                          {/* Left Sidebar - Preset Filters */}
                          <div className="w-56 border-r border-border p-5 overflow-y-auto bg-muted/20 flex-shrink-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-3 mb-3" style={{ fontFamily: 'Outfit, sans-serif' }}>Presets</p>
                            <div className="space-y-1.5">
                              <button
                                className={`w-full text-left px-4 py-3 text-sm rounded-lg transition-colors font-medium ${activeFilters.length === 0 && searchQuery === ''
                                  ? 'bg-primary/10 text-primary'
                                  : 'hover:bg-muted text-foreground'
                                  }`}
                                style={{ fontFamily: 'Outfit, sans-serif' }}
                                onClick={() => {
                                  setActiveFilters([]);
                                  setSelectedName([]);
                                  setNameSearch("");
                                  setSelectedStatus([]);
                                  setSelectedProcess([]);
                                  setSelectedResponsible([]);
                                  setSelectedLastContact("Any date");
                                  setSelectedCreatedOn("Any date");
                                  setSearchQuery("");
                                }}
                              >
                                All Contacts
                              </button>
                              <button
                                className={`w-full text-left px-4 py-3 text-sm rounded-lg transition-colors font-medium ${activeFilters.length === 1 && activeFilters[0]?.field === 'status' && activeFilters[0]?.values.length === 1 && activeFilters[0]?.values[0] === 'Active'
                                  ? 'bg-primary/10 text-primary'
                                  : 'hover:bg-muted text-foreground'
                                  }`}
                                style={{ fontFamily: 'Outfit, sans-serif' }}
                                onClick={() => {
                                  setSelectedStatus(['Active']);
                                  setSelectedName([]);
                                  setSelectedProcess([]);
                                  setSelectedResponsible([]);
                                  setSelectedLastContact("Any date");
                                  setSelectedCreatedOn("Any date");
                                  setSearchQuery("");
                                  setActiveFilters([{ field: 'status', label: 'Status', values: ['Active'] }]);
                                }}
                              >
                                Active Contacts
                              </button>
                              <button
                                className={`w-full text-left px-4 py-3 text-sm rounded-lg transition-colors font-medium ${activeFilters.length === 1 && activeFilters[0]?.field === 'status' && activeFilters[0]?.values.length === 1 && activeFilters[0]?.values[0] === 'Inactive'
                                  ? 'bg-primary/10 text-primary'
                                  : 'hover:bg-muted text-foreground'
                                  }`}
                                style={{ fontFamily: 'Outfit, sans-serif' }}
                                onClick={() => {
                                  setSelectedStatus(['Inactive']);
                                  setSelectedName([]);
                                  setSelectedProcess([]);
                                  setSelectedResponsible([]);
                                  setSelectedLastContact("Any date");
                                  setSelectedCreatedOn("Any date");
                                  setSearchQuery("");
                                  setActiveFilters([{ field: 'status', label: 'Status', values: ['Inactive'] }]);
                                }}
                              >
                                Inactive Contacts
                              </button>
                            </div>
                          </div>

                          {/* Right Side - Filter Fields */}
                          <div className="flex-1 p-6 overflow-y-auto">
                            <div className="space-y-5">

                              {/* Row 1: NAME and RESPONSIBLE PERSON */}
                              <div className="grid grid-cols-2 gap-4">
                                {/* Name — plain text input */}
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Name
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Filter by name..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  />
                                </div>

                                {/* Responsible person — multi-select dropdown with avatars */}
                                <div className="relative">
                                  <div className="flex items-center gap-1 mb-2">
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                      Responsible person
                                    </label>
                                    <InfoTooltip text="Show clients assigned to this team member." />
                                  </div>
                                  <div
                                    onClick={() => setFilterDropdowns(prev => ({ ...prev, responsible: !prev.responsible }))}
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm cursor-pointer bg-surface min-h-[42px] flex items-center flex-wrap gap-1.5"
                                  >
                                    {selectedResponsible.length === 0 ? (
                                      <span className="text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Select person(s)...</span>
                                    ) : (
                                      selectedResponsible.map((person) => (
                                        <span key={person} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary rounded-md text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                          {person}
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const next = selectedResponsible.filter(r => r !== person);
                                              setSelectedResponsible(next);
                                              if (next.length > 0) {
                                                setActiveFilters(prev => {
                                                  const exists = prev.find(f => f.field === 'responsible');
                                                  return exists
                                                    ? prev.map(f => f.field === 'responsible' ? { ...f, values: next } : f)
                                                    : [...prev, { field: 'responsible', label: 'Responsible', values: next }];
                                                });
                                              } else {
                                                setActiveFilters(prev => prev.filter(f => f.field !== 'responsible'));
                                              }
                                            }}
                                            className="hover:opacity-70"
                                          >&times;</button>
                                        </span>
                                      ))
                                    )}
                                  </div>
                                  {filterDropdowns.responsible && (
                                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-surface border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
                                      <div className="p-3 border-b border-border sticky top-0 bg-surface">
                                        <input
                                          type="text"
                                          placeholder="Search..."
                                          value={responsibleSearch}
                                          onChange={(e) => setResponsibleSearch(e.target.value)}
                                          className="w-full px-3 py-2 border border-border rounded-lg text-sm"
                                          style={{ fontFamily: 'Outfit, sans-serif' }}
                                        />
                                      </div>
                                      {teamMembers
                                        .filter(m => m.toLowerCase().includes(responsibleSearch.toLowerCase()))
                                        .map((member) => {
                                          const initials = member.split(' ').map(n => n[0]).join('');
                                          return (
                                            <label key={member} className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-muted cursor-pointer">
                                              <input
                                                type="checkbox"
                                                checked={selectedResponsible.includes(member)}
                                                onChange={(e) => {
                                                  const next = e.target.checked
                                                    ? [...selectedResponsible, member]
                                                    : selectedResponsible.filter(r => r !== member);
                                                  setSelectedResponsible(next);
                                                  if (next.length > 0) {
                                                    setActiveFilters(prev => {
                                                      const exists = prev.find(f => f.field === 'responsible');
                                                      return exists
                                                        ? prev.map(f => f.field === 'responsible' ? { ...f, values: next } : f)
                                                        : [...prev, { field: 'responsible', label: 'Responsible', values: next }];
                                                    });
                                                  } else {
                                                    setActiveFilters(prev => prev.filter(f => f.field !== 'responsible'));
                                                  }
                                                }}
                                                className="w-4 h-4"
                                              />
                                              <div
                                                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold text-fg-on-emphasis"
                                                style={{ backgroundColor: 'var(--link-alt)' }}
                                              >
                                                {initials}
                                              </div>
                                              <span className="text-sm" style={{ fontFamily: 'Outfit, sans-serif' }}>{member}</span>
                                            </label>
                                          );
                                        })}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Row 2: STATUS and CREATED ON */}
                              <div className="grid grid-cols-2 gap-4">
                                {/* Status — dropdown selector */}
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Status
                                  </label>
                                  <select
                                    value={selectedStatusFilter}
                                    onChange={(e) => {
                                      setSelectedStatusFilter(e.target.value);
                                      if (e.target.value !== 'All') {
                                        setActiveFilters(prev => {
                                          const exists = prev.find(f => f.field === 'status');
                                          return exists
                                            ? prev.map(f => f.field === 'status' ? { ...f, values: [e.target.value] } : f)
                                            : [...prev, { field: 'status', label: 'Status', values: [e.target.value] }];
                                        });
                                      } else {
                                        setActiveFilters(prev => prev.filter(f => f.field !== 'status'));
                                      }
                                    }}
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  >
                                    <option>All</option>
                                    <option>Active</option>
                                    <option>Inactive</option>
                                  </select>
                                </div>

                                {/* Created on — date select */}
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Created on
                                  </label>
                                  <select
                                    value={selectedCreatedOn}
                                    onChange={(e) => setSelectedCreatedOn(e.target.value)}
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  >
                                    <option>Any date</option>
                                    <option>Today</option>
                                    <option>Yesterday</option>
                                    <option>Last 7 days</option>
                                    <option>Last 30 days</option>
                                    <option>Custom range</option>
                                  </select>
                                  {selectedCreatedOn === "Custom range" && (
                                    <div className="mt-3 grid grid-cols-2 gap-3">
                                      <div>
                                        <label className="block text-xs font-medium mb-1.5 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>From</label>
                                        <input
                                          type="date"
                                          value={customDateStart}
                                          onChange={(e) => setCustomDateStart(e.target.value)}
                                          className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                          style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-xs font-medium mb-1.5 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>To</label>
                                        <input
                                          type="date"
                                          value={customDateEnd}
                                          onChange={(e) => setCustomDateEnd(e.target.value)}
                                          className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                          style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Row 3: PROCESSES and Add field button */}
                              <div className="grid grid-cols-2 gap-4">
                                {/* Processes — multi-select dropdown */}
                                <div className="relative">
                                  <div className="flex items-center gap-1 mb-2">
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                      Processes
                                    </label>
                                    <InfoTooltip text="Show clients enrolled in one or more of these workflows." />
                                  </div>
                                  <div
                                    onClick={() => setFilterDropdowns(prev => ({ ...prev, processes: !prev.processes }))}
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm cursor-pointer bg-surface min-h-[42px] flex items-center flex-wrap gap-1.5"
                                  >
                                    {selectedProcess.length === 0 ? (
                                      <span className="text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Select processes...</span>
                                    ) : (
                                      selectedProcess.map((process) => (
                                        <span key={process} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary rounded-md text-xs font-medium" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                          {process}
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const next = selectedProcess.filter(p => p !== process);
                                              setSelectedProcess(next);
                                              if (next.length > 0) {
                                                setActiveFilters(prev => {
                                                  const exists = prev.find(f => f.field === 'processes');
                                                  return exists
                                                    ? prev.map(f => f.field === 'processes' ? { ...f, values: next } : f)
                                                    : [...prev, { field: 'processes', label: 'Processes', values: next }];
                                                });
                                              } else {
                                                setActiveFilters(prev => prev.filter(f => f.field !== 'processes'));
                                              }
                                            }}
                                            className="hover:opacity-70"
                                          >&times;</button>
                                        </span>
                                      ))
                                    )}
                                  </div>
                                  {filterDropdowns.processes && (
                                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-surface border border-border rounded-lg shadow-lg z-50 max-h-64 overflow-y-auto">
                                      <div className="p-2">
                                        <label className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-muted cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={selectedProcess.length === availableProcesses.length}
                                            onChange={(e) => {
                                              const next = e.target.checked ? availableProcesses : [];
                                              setSelectedProcess(next);
                                              if (next.length > 0) {
                                                setActiveFilters(prev => {
                                                  const exists = prev.find(f => f.field === 'processes');
                                                  return exists
                                                    ? prev.map(f => f.field === 'processes' ? { ...f, values: next } : f)
                                                    : [...prev, { field: 'processes', label: 'Processes', values: next }];
                                                });
                                              } else {
                                                setActiveFilters(prev => prev.filter(f => f.field !== 'processes'));
                                              }
                                            }}
                                            className="w-4 h-4"
                                          />
                                          <span className="text-sm font-medium" style={{ fontFamily: 'Outfit, sans-serif' }}>Select all</span>
                                        </label>
                                        {availableProcesses.map((process) => (
                                          <label key={process} className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-muted cursor-pointer">
                                            <input
                                              type="checkbox"
                                              checked={selectedProcess.includes(process)}
                                              onChange={(e) => {
                                                const next = e.target.checked
                                                  ? [...selectedProcess, process]
                                                  : selectedProcess.filter(p => p !== process);
                                                setSelectedProcess(next);
                                                if (next.length > 0) {
                                                  setActiveFilters(prev => {
                                                    const exists = prev.find(f => f.field === 'processes');
                                                    return exists
                                                      ? prev.map(f => f.field === 'processes' ? { ...f, values: next } : f)
                                                      : [...prev, { field: 'processes', label: 'Processes', values: next }];
                                                  });
                                                } else {
                                                  setActiveFilters(prev => prev.filter(f => f.field !== 'processes'));
                                                }
                                              }}
                                              className="w-4 h-4"
                                            />
                                            <span className="text-sm" style={{ fontFamily: 'Outfit, sans-serif' }}>{process}</span>
                                          </label>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>

                                {/* Add field button */}
                                <div className="relative">
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground opacity-0">Spacer</label>
                                  <button
                                    onClick={() => setShowAddFieldPopup(!showAddFieldPopup)}
                                    className="w-full h-[42px] px-4 flex items-center gap-2 border border-dashed rounded-lg hover:bg-surface-subtle transition-colors add-field-button"
                                    style={{ borderColor: 'var(--link-alt)', color: 'var(--link-alt)', fontFamily: 'Outfit, sans-serif', fontSize: '14px' }}
                                  >
                                    <Plus className="w-4 h-4" />
                                    Add field
                                  </button>

                                  {/* Nested Add Field Popup */}
                                  {showAddFieldPopup && (
                                    <div
                                      className="absolute top-full left-0 mt-1.5 bg-surface border border-border rounded-lg shadow-lg z-50 add-field-popup-container"
                                      style={{
                                        width: '320px',
                                        maxHeight: '400px',
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                                      }}
                                    >
                                      <div className="p-4">
                                        <h3 className="font-semibold mb-3" style={{ fontFamily: 'Outfit, sans-serif', fontSize: '14px', color: 'var(--fg-soft-alt3)' }}>
                                          Add filter fields
                                        </h3>
                                        <div className="space-y-2 max-h-80 overflow-y-auto">
                                          {['Phone', 'Email', 'Location', 'Company', 'Role', 'Last Contact Date', 'Tags'].map((field) => (
                                            <label
                                              key={field}
                                              className="flex items-center gap-2 px-2 py-2 hover:bg-primary-50 rounded cursor-pointer"
                                            >
                                              <input
                                                type="checkbox"
                                                checked={activeFilterFields.includes(field)}
                                                onChange={(e) => {
                                                  if (e.target.checked) {
                                                    setActiveFilterFields([...activeFilterFields, field]);
                                                  } else {
                                                    setActiveFilterFields(activeFilterFields.filter(f => f !== field));
                                                  }
                                                }}
                                                className="w-4 h-4"
                                                style={{ accentColor: 'var(--link-alt)' }}
                                              />
                                              <span className="text-sm" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-secondary-alt2)' }}>
                                                {field}
                                              </span>
                                            </label>
                                          ))}
                                        </div>
                                        <div className="mt-4 pt-3 border-t border-border">
                                          <button
                                            onClick={() => setShowAddFieldPopup(false)}
                                            className="w-full px-4 py-2 rounded-md text-fg-on-emphasis text-sm font-medium hover:opacity-90 transition-opacity"
                                            style={{ backgroundColor: 'var(--link-alt)', fontFamily: 'Outfit, sans-serif' }}
                                          >
                                            Done
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Optional fields that can be added */}
                              {activeFilterFields.includes("Phone") && (
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Phone
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Enter phone number..."
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  />
                                </div>
                              )}

                              {activeFilterFields.includes("Email") && (
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Email
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Enter email..."
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  />
                                </div>
                              )}

                              {activeFilterFields.includes("Location") && (
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Location
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Enter location..."
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  />
                                </div>
                              )}

                              {activeFilterFields.includes("Company") && (
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Company
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Enter company..."
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  />
                                </div>
                              )}

                              {activeFilterFields.includes("Role") && (
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Role
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Enter role..."
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  />
                                </div>
                              )}

                              {activeFilterFields.includes("Last Contact Date") && (
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Last Contact Date
                                  </label>
                                  <select
                                    value={selectedLastContact}
                                    onChange={(e) => setSelectedLastContact(e.target.value)}
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  >
                                    <option>Any date</option>
                                    <option>Today</option>
                                    <option>Yesterday</option>
                                    <option>Last 7 days</option>
                                    <option>Last 30 days</option>
                                    <option>Custom range</option>
                                  </select>
                                </div>
                              )}

                              {activeFilterFields.includes("Tags") && (
                                <div>
                                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2 text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                                    Tags
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Enter tags..."
                                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-surface"
                                    style={{ fontFamily: 'Outfit, sans-serif', height: '42px' }}
                                  />
                                </div>
                              )}

                            </div>

                            {/* Footer actions */}
                            <div className="flex items-center justify-between mt-6 pt-5 border-t border-border">
                              <div className="flex items-center gap-4">
                                <button
                                  className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors"
                                  style={{ fontFamily: 'Outfit, sans-serif' }}
                                  onClick={() => {
                                    setActiveFilterFields(["Name", "Status", "Processes", "Responsible", "Created on"]);
                                  }}
                                >
                                  <span>&#8635;</span> Restore default fields
                                </button>
                              </div>
                              <button
                                className="text-sm text-primary hover:text-primary/80 flex items-center gap-1.5 font-medium transition-colors"
                                style={{ fontFamily: 'Outfit, sans-serif' }}
                              >
                                <span>+</span> Save filter
                              </button>
                            </div>
                </div>
              </div>
            }
          />


          {/* Filter Panel */}
          {showFilterPanel && (
            <div
              className="bg-surface border border-t-0 border-border rounded-b-xl shadow-lg p-4 mb-4 filter-panel-container"
              style={{
                borderColor: 'var(--line)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                animation: 'slideDown 200ms ease'
              }}
            >
              {/* Filter Fields Row 1 - NAME and RESPONSIBLE PERSON */}
              <div className="grid grid-cols-2 gap-3 mb-3">
                {/* Name Filter */}
                {activeFilterFields.includes("Name") && (
                  <div className="relative">
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      NAME
                    </label>
                    <button
                      onClick={() => setFilterDropdowns({ ...filterDropdowns, name: !filterDropdowns.name })}
                      className="w-full h-10 px-3 flex items-center justify-between bg-surface border rounded-md hover:bg-surface-subtle transition-colors"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif', fontSize: '13px' }}
                    >
                      <span className="text-muted-foreground">
                        {selectedName.length > 0 ? `${selectedName.length} selected` : 'Search by name...'}
                      </span>
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    </button>

                    {/* Name Dropdown */}
                    {filterDropdowns.name && (
                      <div className="absolute top-full left-0 mt-1 w-full bg-surface border rounded-lg shadow-lg z-50 filter-dropdown-container" style={{ borderColor: 'var(--line)' }}>
                        <div className="p-2 border-b" style={{ borderColor: 'var(--line)' }}>
                          <div className="relative">
                            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <input
                              type="text"
                              placeholder="Search by name..."
                              value={nameSearch}
                              onChange={(e) => setNameSearch(e.target.value)}
                              className="w-full pl-8 pr-3 py-2 border rounded text-sm"
                              style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif' }}
                            />
                          </div>
                        </div>
                        <div className="p-2 max-h-48 overflow-y-auto">
                          {clients
                            .map(c => c.name)
                            .filter((name, index, self) => self.indexOf(name) === index)
                            .filter(name => name.toLowerCase().includes(nameSearch.toLowerCase()))
                            .map((name) => (
                              <label key={name} className="flex items-center gap-2 px-3 py-2 hover:bg-primary-50 rounded cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={selectedName.includes(name)}
                                  onChange={(e) => {
                                    const newName = e.target.checked
                                      ? [...selectedName, name]
                                      : selectedName.filter(n => n !== name);
                                    setSelectedName(newName);
                                    // Update tags immediately
                                    if (newName.length > 0) {
                                      const existingFilter = activeFilters.find(f => f.field === 'name');
                                      if (existingFilter) {
                                        setActiveFilters(activeFilters.map(f =>
                                          f.field === 'name' ? { ...f, values: newName } : f
                                        ));
                                      } else {
                                        setActiveFilters([...activeFilters, { field: 'name', label: 'Name', values: newName }]);
                                      }
                                    } else {
                                      setActiveFilters(activeFilters.filter(f => f.field !== 'name'));
                                    }
                                  }}
                                  className="w-4 h-4"
                                  style={{ accentColor: 'var(--link-alt)' }}
                                />
                                <span className="text-sm" style={{ fontFamily: 'Outfit, sans-serif' }}>{name}</span>
                              </label>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Responsible Person Filter */}
                {activeFilterFields.includes("Responsible") && (
                  <div className="relative">
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      RESPONSIBLE PERSON
                    </label>
                    <button
                      onClick={() => setFilterDropdowns({ ...filterDropdowns, responsible: !filterDropdowns.responsible })}
                      className="w-full h-10 px-3 flex items-center justify-between bg-surface border rounded-md hover:bg-surface-subtle transition-colors"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif', fontSize: '13px' }}
                    >
                      <span className="text-muted-foreground">
                        {selectedResponsible.length > 0 ? `${selectedResponsible.length} selected` : 'Select responsible person'}
                      </span>
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    </button>

                    {/* Responsible Dropdown */}
                    {filterDropdowns.responsible && (
                      <div className="absolute top-full left-0 mt-1 w-full bg-surface border rounded-lg shadow-lg z-50 filter-dropdown-container" style={{ borderColor: 'var(--line)' }}>
                        <div className="p-2 border-b" style={{ borderColor: 'var(--line)' }}>
                          <div className="relative">
                            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <input
                              type="text"
                              placeholder="Search..."
                              value={responsibleSearch}
                              onChange={(e) => setResponsibleSearch(e.target.value)}
                              className="w-full pl-8 pr-3 py-2 border rounded text-sm"
                              style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif' }}
                            />
                          </div>
                        </div>
                        <div className="p-2 max-h-48 overflow-y-auto">
                          <label className="flex items-center gap-2 px-3 py-2 hover:bg-primary-50 rounded cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedResponsible.length === teamMembers.length}
                              onChange={(e) => {
                                const newResponsible = e.target.checked ? teamMembers : [];
                                setSelectedResponsible(newResponsible);
                                // Update tags immediately
                                if (newResponsible.length > 0) {
                                  const existingFilter = activeFilters.find(f => f.field === 'responsible');
                                  if (existingFilter) {
                                    setActiveFilters(activeFilters.map(f =>
                                      f.field === 'responsible' ? { ...f, values: newResponsible } : f
                                    ));
                                  } else {
                                    setActiveFilters([...activeFilters, { field: 'responsible', label: 'Responsible', values: newResponsible }]);
                                  }
                                } else {
                                  setActiveFilters(activeFilters.filter(f => f.field !== 'responsible'));
                                }
                              }}
                              className="w-4 h-4"
                              style={{ accentColor: 'var(--link-alt)' }}
                            />
                            <span className="text-sm font-medium" style={{ fontFamily: 'Outfit, sans-serif' }}>Select all</span>
                          </label>
                          {teamMembers
                            .filter(member => member.toLowerCase().includes(responsibleSearch.toLowerCase()))
                            .map((member) => {
                              const initials = member.split(' ').map(n => n[0]).join('');
                              return (
                                <label key={member} className="flex items-center gap-2 px-3 py-2 hover:bg-primary-50 rounded cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={selectedResponsible.includes(member)}
                                    onChange={(e) => {
                                      const newResponsible = e.target.checked
                                        ? [...selectedResponsible, member]
                                        : selectedResponsible.filter(m => m !== member);
                                      setSelectedResponsible(newResponsible);
                                      // Update tags immediately
                                      if (newResponsible.length > 0) {
                                        const existingFilter = activeFilters.find(f => f.field === 'responsible');
                                        if (existingFilter) {
                                          setActiveFilters(activeFilters.map(f =>
                                            f.field === 'responsible' ? { ...f, values: newResponsible } : f
                                          ));
                                        } else {
                                          setActiveFilters([...activeFilters, { field: 'responsible', label: 'Responsible', values: newResponsible }]);
                                        }
                                      } else {
                                        setActiveFilters(activeFilters.filter(f => f.field !== 'responsible'));
                                      }
                                    }}
                                    className="w-4 h-4"
                                    style={{ accentColor: 'var(--link-alt)' }}
                                  />
                                  <div className="flex items-center gap-2">
                                    <div
                                      className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold text-fg-on-emphasis"
                                      style={{ backgroundColor: 'var(--link-alt)' }}
                                    >
                                      {initials}
                                    </div>
                                    <span className="text-sm" style={{ fontFamily: 'Outfit, sans-serif' }}>{member}</span>
                                  </div>
                                </label>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Filter Fields Row 2 - STATUS and CREATED ON */}
              <div className="grid grid-cols-2 gap-3 mb-3">
                {/* Status Filter */}
                {activeFilterFields.includes("Status") && (
                  <div className="relative">
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      STATUS
                    </label>
                    <button
                      onClick={() => setFilterDropdowns({ ...filterDropdowns, status: !filterDropdowns.status })}
                      className="w-full h-10 px-3 flex items-center justify-between bg-surface border rounded-md hover:bg-surface-subtle transition-colors"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif', fontSize: '13px' }}
                    >
                      <span className="text-muted-foreground">
                        {selectedStatusFilter}
                      </span>
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    </button>

                    {/* Status Dropdown */}
                    {filterDropdowns.status && (
                      <div className="absolute top-full left-0 mt-1 w-full bg-surface border rounded-lg shadow-lg z-50 filter-dropdown-container" style={{ borderColor: 'var(--line)' }}>
                        <div className="p-2">
                          {['All', 'Active', 'Inactive'].map((status) => (
                            <button
                              key={status}
                              onClick={() => {
                                setSelectedStatusFilter(status);
                                setFilterDropdowns({ ...filterDropdowns, status: false });
                                // Update tags
                                if (status !== 'All') {
                                  const existingFilter = activeFilters.find(f => f.field === 'status');
                                  if (existingFilter) {
                                    setActiveFilters(activeFilters.map(f =>
                                      f.field === 'status' ? { ...f, values: [status] } : f
                                    ));
                                  } else {
                                    setActiveFilters([...activeFilters, { field: 'status', label: 'Status', values: [status] }]);
                                  }
                                } else {
                                  setActiveFilters(activeFilters.filter(f => f.field !== 'status'));
                                }
                              }}
                              className={`w-full px-3 py-2 text-left hover:bg-primary-50 rounded text-sm ${selectedStatusFilter === status ? 'bg-primary-50' : ''}`}
                              style={{ fontFamily: 'Outfit, sans-serif' }}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Created On Filter */}
                {activeFilterFields.includes("Created on") && (
                  <div className="relative">
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      CREATED ON
                    </label>
                    <button
                      onClick={() => setFilterDropdowns({ ...filterDropdowns, createdOn: !filterDropdowns.createdOn })}
                      className="w-full h-10 px-3 flex items-center justify-between bg-surface border rounded-md hover:bg-surface-subtle transition-colors"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif', fontSize: '13px' }}
                    >
                      <span className="text-muted-foreground">{selectedCreatedOn}</span>
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    </button>

                    {/* Created On Dropdown */}
                    {filterDropdowns.createdOn && (
                      <div className="absolute top-full left-0 mt-1 w-full bg-surface border rounded-lg shadow-lg z-50 filter-dropdown-container" style={{ borderColor: 'var(--line)' }}>
                        <div className="p-2">
                          {['Any date', 'Today', 'Yesterday', 'This week', 'Last 7 days', 'This month', 'Custom range'].map((option) => (
                            <button
                              key={option}
                              onClick={() => {
                                setSelectedCreatedOn(option);
                                if (option !== 'Custom range') {
                                  setFilterDropdowns({ ...filterDropdowns, createdOn: false });
                                  if (option !== 'Any date') {
                                    const existingFilter = activeFilters.find(f => f.field === 'createdOn');
                                    if (existingFilter) {
                                      setActiveFilters(activeFilters.map(f =>
                                        f.field === 'createdOn' ? { ...f, values: [option] } : f
                                      ));
                                    } else {
                                      setActiveFilters([...activeFilters, { field: 'createdOn', label: 'Created on', values: [option] }]);
                                    }
                                  }
                                }
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-primary-50 rounded text-sm"
                              style={{ fontFamily: 'Outfit, sans-serif' }}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Filter Fields Row 3 - PROCESSES and Add field */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                {/* Processes Filter */}
                {activeFilterFields.includes("Processes") && (
                  <div className="relative">
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      PROCESSES
                    </label>
                    <button
                      onClick={() => setFilterDropdowns({ ...filterDropdowns, processes: !filterDropdowns.processes })}
                      className="w-full h-10 px-3 flex items-center justify-between bg-surface border rounded-md hover:bg-surface-subtle transition-colors"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif', fontSize: '13px' }}
                    >
                      <span className="text-muted-foreground">
                        {selectedProcess.length > 0 ? `${selectedProcess.length} selected` : 'Select processes'}
                      </span>
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    </button>

                    {/* Processes Dropdown */}
                    {filterDropdowns.processes && (
                      <div className="absolute top-full left-0 mt-1 w-full bg-surface border rounded-lg shadow-lg z-50 filter-dropdown-container" style={{ borderColor: 'var(--line)' }}>
                        <div className="p-2 max-h-64 overflow-y-auto">
                          <label className="flex items-center gap-2 px-3 py-2 hover:bg-primary-50 rounded cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedProcess.length === availableProcesses.length}
                              onChange={(e) => {
                                const newProcess = e.target.checked ? availableProcesses : [];
                                setSelectedProcess(newProcess);
                                // Update tags immediately
                                if (newProcess.length > 0) {
                                  const existingFilter = activeFilters.find(f => f.field === 'processes');
                                  if (existingFilter) {
                                    setActiveFilters(activeFilters.map(f =>
                                      f.field === 'processes' ? { ...f, values: newProcess } : f
                                    ));
                                  } else {
                                    setActiveFilters([...activeFilters, { field: 'processes', label: 'Processes', values: newProcess }]);
                                  }
                                } else {
                                  setActiveFilters(activeFilters.filter(f => f.field !== 'processes'));
                                }
                              }}
                              className="w-4 h-4"
                              style={{ accentColor: 'var(--link-alt)' }}
                            />
                            <span className="text-sm font-medium" style={{ fontFamily: 'Outfit, sans-serif' }}>Select all</span>
                          </label>
                          {availableProcesses.map((process) => (
                            <label key={process} className="flex items-center gap-2 px-3 py-2 hover:bg-primary-50 rounded cursor-pointer">
                              <input
                                type="checkbox"
                                checked={selectedProcess.includes(process)}
                                onChange={(e) => {
                                  const newProcess = e.target.checked
                                    ? [...selectedProcess, process]
                                    : selectedProcess.filter(p => p !== process);
                                  setSelectedProcess(newProcess);
                                  // Update tags immediately
                                  if (newProcess.length > 0) {
                                    const existingFilter = activeFilters.find(f => f.field === 'processes');
                                    if (existingFilter) {
                                      setActiveFilters(activeFilters.map(f =>
                                        f.field === 'processes' ? { ...f, values: newProcess } : f
                                      ));
                                    } else {
                                      setActiveFilters([...activeFilters, { field: 'processes', label: 'Processes', values: newProcess }]);
                                    }
                                  } else {
                                    setActiveFilters(activeFilters.filter(f => f.field !== 'processes'));
                                  }
                                }}
                                className="w-4 h-4"
                                style={{ accentColor: 'var(--link-alt)' }}
                              />
                              <span className="text-sm" style={{ fontFamily: 'Outfit, sans-serif' }}>{process}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Add Field Button with Nested Popup */}
                <div className="relative">
                  <label className="block text-xs uppercase font-semibold mb-1.5 opacity-0">SPACER</label>
                  <button
                    onClick={() => setShowAddFieldPopup(!showAddFieldPopup)}
                    className="h-10 px-4 flex items-center gap-2 border border-dashed rounded-md hover:bg-surface-subtle transition-colors add-field-button"
                    style={{ borderColor: 'var(--link-alt)', color: 'var(--link-alt)', fontFamily: 'Outfit, sans-serif', fontSize: '13px' }}
                  >
                    <Plus className="w-4 h-4" />
                    Add field
                  </button>

                  {/* Nested Add Field Popup */}
                  {showAddFieldPopup && (
                    <div
                      className="absolute top-full left-0 mt-1 bg-surface border rounded-lg shadow-lg z-50 add-field-popup-container"
                      style={{
                        borderColor: 'var(--line)',
                        width: '320px',
                        maxHeight: '400px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                      }}
                    >
                      <div className="p-4">
                        <h3 className="font-semibold mb-3" style={{ fontFamily: 'Outfit, sans-serif', fontSize: '14px', color: 'var(--fg-soft-alt3)' }}>
                          Add filter fields
                        </h3>
                        <div className="space-y-2 max-h-80 overflow-y-auto">
                          {['Phone', 'Email', 'Location', 'Company', 'Role', 'Last Contact Date', 'Tags'].map((field) => (
                            <label
                              key={field}
                              className="flex items-center gap-2 px-2 py-2 hover:bg-primary-50 rounded cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={activeFilterFields.includes(field)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setActiveFilterFields([...activeFilterFields, field]);
                                  } else {
                                    setActiveFilterFields(activeFilterFields.filter(f => f !== field));
                                  }
                                }}
                                className="w-4 h-4"
                                style={{ accentColor: 'var(--link-alt)' }}
                              />
                              <span className="text-sm" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--fg-secondary-alt2)' }}>
                                {field}
                              </span>
                            </label>
                          ))}
                        </div>
                        <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--line)' }}>
                          <button
                            onClick={() => setShowAddFieldPopup(false)}
                            className="w-full px-4 py-2 rounded-md text-fg-on-emphasis text-sm font-medium hover:opacity-90 transition-opacity"
                            style={{ backgroundColor: 'var(--link-alt)', fontFamily: 'Outfit, sans-serif' }}
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Fields that can be added */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                {/* Last Contact Date Filter */}
                {activeFilterFields.includes("Last Contact Date") && (
                  <div className="relative">
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      LAST CONTACT DATE
                    </label>
                    <button
                      onClick={() => setFilterDropdowns({ ...filterDropdowns, lastContact: !filterDropdowns.lastContact })}
                      className="w-full h-10 px-3 flex items-center justify-between bg-surface border rounded-md hover:bg-surface-subtle transition-colors"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif', fontSize: '13px' }}
                    >
                      <span className="text-muted-foreground">{selectedLastContact}</span>
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    </button>

                    {/* Last Contact Dropdown */}
                    {filterDropdowns.lastContact && (
                      <div className="absolute top-full left-0 mt-1 w-full bg-surface border rounded-lg shadow-lg z-50 filter-dropdown-container" style={{ borderColor: 'var(--line)' }}>
                        <div className="p-2">
                          {['Any date', 'Today', 'Yesterday', 'Last 7 days', 'Last 30 days', 'Custom range'].map((option) => (
                            <button
                              key={option}
                              onClick={() => {
                                setSelectedLastContact(option);
                                if (option !== 'Custom range') {
                                  setFilterDropdowns({ ...filterDropdowns, lastContact: false });
                                  if (option !== 'Any date') {
                                    const existingFilter = activeFilters.find(f => f.field === 'lastContact');
                                    if (existingFilter) {
                                      setActiveFilters(activeFilters.map(f =>
                                        f.field === 'lastContact' ? { ...f, values: [option] } : f
                                      ));
                                    } else {
                                      setActiveFilters([...activeFilters, { field: 'lastContact', label: 'Last Contact', values: [option] }]);
                                    }
                                  }
                                }
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-primary-50 rounded text-sm"
                              style={{ fontFamily: 'Outfit, sans-serif' }}
                            >
                              {option}
                            </button>
                          ))}
                          {selectedLastContact === 'Custom range' && (
                            <div className="p-3 border-t" style={{ borderColor: 'var(--line)' }}>
                              <div className="space-y-2">
                                <input
                                  type="date"
                                  value={customDateStart}
                                  onChange={(e) => setCustomDateStart(e.target.value)}
                                  className="w-full px-3 py-2 border rounded text-sm"
                                  style={{ borderColor: 'var(--line)' }}
                                />
                                <input
                                  type="date"
                                  value={customDateEnd}
                                  onChange={(e) => setCustomDateEnd(e.target.value)}
                                  className="w-full px-3 py-2 border rounded text-sm"
                                  style={{ borderColor: 'var(--line)' }}
                                />
                                <Button
                                  variant="primary"
                                  size="sm"
                                  className="w-full"
                                  onClick={() => {
                                    setFilterDropdowns({ ...filterDropdowns, lastContact: false });
                                    const dateRange = `${customDateStart} - ${customDateEnd}`;
                                    const existingFilter = activeFilters.find(f => f.field === 'lastContact');
                                    if (existingFilter) {
                                      setActiveFilters(activeFilters.map(f =>
                                        f.field === 'lastContact' ? { ...f, values: [dateRange] } : f
                                      ));
                                    } else {
                                      setActiveFilters([...activeFilters, { field: 'lastContact', label: 'Last Contact', values: [dateRange] }]);
                                    }
                                  }}
                                  style={{ backgroundColor: 'var(--link-alt)', fontSize: '13px' }}
                                >
                                  Apply
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Phone Filter */}
                {activeFilterFields.includes("Phone") && (
                  <div>
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      PHONE
                    </label>
                    <input
                      type="text"
                      placeholder="Enter phone number..."
                      className="w-full h-10 px-3 bg-surface border rounded-md text-sm"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif' }}
                    />
                  </div>
                )}

                {/* Email Filter */}
                {activeFilterFields.includes("Email") && (
                  <div>
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      EMAIL
                    </label>
                    <input
                      type="text"
                      placeholder="Enter email..."
                      className="w-full h-10 px-3 bg-surface border rounded-md text-sm"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif' }}
                    />
                  </div>
                )}

                {/* Location Filter */}
                {activeFilterFields.includes("Location") && (
                  <div>
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      LOCATION
                    </label>
                    <input
                      type="text"
                      placeholder="Enter location..."
                      className="w-full h-10 px-3 bg-surface border rounded-md text-sm"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif' }}
                    />
                  </div>
                )}

                {/* Company Filter */}
                {activeFilterFields.includes("Company") && (
                  <div>
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      COMPANY
                    </label>
                    <input
                      type="text"
                      placeholder="Enter company..."
                      className="w-full h-10 px-3 bg-surface border rounded-md text-sm"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif' }}
                    />
                  </div>
                )}

                {/* Role Filter */}
                {activeFilterFields.includes("Role") && (
                  <div>
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      ROLE
                    </label>
                    <input
                      type="text"
                      placeholder="Enter role..."
                      className="w-full h-10 px-3 bg-surface border rounded-md text-sm"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif' }}
                    />
                  </div>
                )}

                {/* Tags Filter */}
                {activeFilterFields.includes("Tags") && (
                  <div>
                    <label className="block text-xs uppercase font-semibold mb-1.5" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                      TAGS
                    </label>
                    <input
                      type="text"
                      placeholder="Enter tags..."
                      className="w-full h-10 px-3 bg-surface border rounded-md text-sm"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif' }}
                    />
                  </div>
                )}
              </div>

              {/* Bottom Action Bar */}
              <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: 'var(--line)' }}>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => {
                      if (e.target.checked) {
                        const allIds = new Set(filteredClients.map(c => c.id));
                        setSelectedRows(allIds);
                      } else {
                        setSelectedRows(new Set());
                      }
                    }}
                    className="w-4 h-4"
                    style={{ accentColor: 'var(--link-alt)' }}
                  />
                  <span className="text-sm text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>select all</span>
                </label>

                <div className="flex items-center gap-3">
                  <Button
                    variant="primary"
                    onClick={() => {
                      setShowFilterPanel(false);
                      toast.success('Filters applied');
                    }}
                    style={{ backgroundColor: 'var(--link-alt)', height: '36px', borderRadius: '6px', fontFamily: 'Outfit, sans-serif' }}
                  >
                    <Search className="w-4 h-4" />
                    Search
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => {
                      setActiveFilters([]);
                      setSelectedName([]);
                      setNameSearch("");
                      setSelectedStatus([]);
                      setSelectedProcess([]);
                      setSelectedResponsible([]);
                      setResponsibleSearch("");
                      setSelectedLastContact("Any date");
                      setSelectedCreatedOn("Any date");
                      toast.info('Filters reset');
                    }}
                    style={{ fontFamily: 'Outfit, sans-serif' }}
                  >
                    Reset
                  </Button>

                  <button
                    className="text-sm hover:underline"
                    style={{ color: 'var(--link-alt)', fontFamily: 'Outfit, sans-serif' }}
                    onClick={() => toast.info('Save filter feature coming soon')}
                  >
                    Save filter
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Clients Table with TableComponent */}
          {(() => {
            const clientColumns: TableColumn<Client>[] = [
              {
                id: "name",
                header: "Name",
                render: (client) => (
                  <button
                    onClick={() => { const targetId = client.id ? String(client.id).replace(/^#/, "") : `CL-${Date.now()}`; navigate(`/clients/${targetId}`); }}
                    className="font-medium text-xs hover:underline cursor-pointer"
                    style={{
                      fontFamily: "DM Sans, sans-serif",
                      color: "var(--link-alt)",
                      fontWeight: 500,
                    }}
                  >
                    {client.name}
                  </button>
                ),
              },
              {
                id: "email",
                header: "Email",
                render: (client) => <span className="text-xs text-muted-foreground">{client.email}</span>,
              },
              {
                id: "phone",
                header: "Phone",
                render: (client) => {
                  const rawPhone = String(client.phone || "").trim();
                  const formatted = !rawPhone
                    ? "—"
                    : rawPhone.startsWith("+")
                    ? rawPhone
                    : `${client.countryCode ? `${client.countryCode} ` : ""}${rawPhone}`;
                  return (
                    <span className="text-xs font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                      {formatted}
                    </span>
                  );
                },
              },
              {
                id: "source",
                header: "Source",
                render: (client) => <span className="text-xs text-muted-foreground">{client.source || "—"}</span>,
              },
              {
                id: "responsible",
                header: "Responsible",
                render: (client) => <span className="text-xs text-foreground">{client.responsible || "—"}</span>,
              },
              {
                id: "lastContact",
                header: "Last Contact",
                render: (client) => <span className="text-xs text-muted-foreground">{client.lastContact || "—"}</span>,
              },
              {
                id: "activity",
                header: "Activity",
                render: (client) => (
                  <TableActivityCell
                    clientId={client.id}
                    defaultAssignee={client.responsible}
                    onOpenActivity={() => {
                      const targetId = client.id ? String(client.id).replace(/^#/, "") : `CL-${Date.now()}`;
                      navigate(`/clients/${targetId}`);
                    }}
                  />
                ),
              },
            ];

            const clientRowActions: TableRowAction<Client>[] = [
              {
                label: "View Contact",
                icon: <Eye className="w-3.5 h-3.5" />,
                onClick: (client) => { const targetId = client.id ? String(client.id).replace(/^#/, "") : `CL-${Date.now()}`; navigate(`/clients/${targetId}`); },
              },
              {
                label: "Send Invite",
                icon: <Send className="w-3.5 h-3.5 text-primary-fg-600" />,
                onClick: (client) => {
                  const origin = typeof window !== "undefined" ? window.location.origin : "";
                  const portalUrl = `${origin}/patient/login?clientId=${encodeURIComponent(client.id)}`;
                  window.open(portalUrl, "_blank");
                  toast.success(`Opening patient portal login for ${client.name}...`);
                },
              },
              {
                label: "Call",
                icon: <Phone className="w-3.5 h-3.5" />,
                onClick: (client) => handleOpenScheduleModal(client),
              },
              {
                label: "Delete",
                icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
                isDanger: true,
                onClick: (client) => handleDeleteClient(client.id),
              },
            ];

            const clientBulkActions: TableBulkAction[] = [
              {
                label: "WhatsApp",
                icon: <MessageCircle className="w-3.5 h-3.5" />,
                onClick: () => setShareContactsChannel("whatsapp"),
              },
              {
                label: "SMS",
                icon: <MessageSquare className="w-3.5 h-3.5" />,
                onClick: () => setShareContactsChannel("sms"),
              },
              {
                label: "Email",
                icon: <Mail className="w-3.5 h-3.5" />,
                onClick: () => setShareContactsChannel("email"),
              },
              {
                label: "Trigger Calls",
                icon: <Phone className="w-3.5 h-3.5" />,
                onClick: () => setShowTriggerCallsModal(true),
              },
              {
                label: "Delete Selected",
                icon: <Trash2 className="w-3.5 h-3.5" />,
                variant: "danger",
                onClick: () => {
                  if (confirm(`Are you sure you want to delete ${selectedRows.size} client(s)?`)) {
                    setClients((prev) => prev.filter((c) => !selectedRows.has(c.id)));
                    setSelectedRows(new Set());
                    toast.success("Clients deleted successfully");
                  }
                },
              },
            ];

            return (
              <TableComponent
                data={filteredClients}
                columns={clientColumns}
                getRowId={(c) => c.id}
                rowActions={clientRowActions}
                selectedIds={selectedRows}
                onSelectionChange={setSelectedRows}
                bulkActions={clientBulkActions}
                bulkActionsPosition="bottom"
                defaultRowsPerPage={20}
                emptyMessage="No clients found matching your filters."
              />
            );
          })()}

          {/* Add Contact Modal */}
          <Modal
            isOpen={showAddModal}
            onClose={() => {
              setShowAddModal(false);
              setShowAdditionalDetails(false);
            }}
            title="Add New Contact"
            footer={
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAddModal(false);
                    setShowAdditionalDetails(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={() => handleAddClient(false)}
                  disabled={!newClient.name || !newClient.phone || newClient.stage.length === 0 || !newClient.responsible}
                >
                  Add Contact
                </Button>
              </>
            }
          >
            <div className="space-y-6">
              {/* Section 1: Contact Information (Primary) */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <h3 className="text-base font-bold text-foreground" style={{ fontFamily: 'DM Sans, sans-serif' }}>Contact Information</h3>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                      Contact Name <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      value={newClient.name}
                      onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
                      placeholder="Enter contact name"
                      className="w-full px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                      style={{ fontFamily: 'Outfit, sans-serif' }}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                      Contact Type / Category <span className="text-destructive">*</span>
                    </label>
                    <select
                      value={newClient.contact_type || "Lead"}
                      onChange={(e) => setNewClient({ ...newClient, contact_type: e.target.value })}
                      className="w-full px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm cursor-pointer"
                      style={{ fontFamily: 'Outfit, sans-serif' }}
                    >
                      <option value="Lead">Lead</option>
                      <option value="Client">Client</option>
                      <option value="Supplier">Supplier</option>
                      <option value="Vendor">Vendor</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                      Phone Number <span className="text-destructive">*</span>
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={`${newClient.countryFlag}|${newClient.countryCode}`}
                        onChange={(e) => {
                          const [flag, code] = e.target.value.split("|");
                          setNewClient({ ...newClient, countryFlag: flag, countryCode: code });
                        }}
                        className="w-32 px-3 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                        style={{ fontFamily: 'Outfit, sans-serif' }}
                      >
                        {countries.map((country) => (
                          <option key={`${country.flag}-${country.code}`} value={`${country.flag}|${country.code}`}>
                            {country.flag} {country.code}
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        value={newClient.phone}
                        onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                        placeholder="5551234567"
                        className="flex-1 px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                        style={{ fontFamily: 'Outfit, sans-serif' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Email Address</label>
                    <input
                      type="email"
                      value={newClient.email}
                      onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
                      placeholder="client@email.com"
                      className="w-full px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                      style={{ fontFamily: 'Outfit, sans-serif' }}
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-border/50"></div>

              {/* Section 2: Process Details */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center">
                    <svg className="w-4 h-4 text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                    </svg>
                  </div>
                  <h3 className="text-base font-bold text-foreground" style={{ fontFamily: 'DM Sans, sans-serif' }}>Process Details</h3>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-3 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                    Stage <span className="text-destructive">*</span>
                  </label>

                  {/* Selected stages as capsules */}
                  {newClient.stage.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3 p-3 bg-muted/30 rounded-xl border border-border/50">
                      {newClient.stage.map((selectedStage) => (
                        <div
                          key={selectedStage}
                          className="inline-flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-primary/15 to-primary/10 text-primary rounded-lg text-sm font-medium border border-primary/30 shadow-sm hover:shadow-md transition-all"
                          style={{ fontFamily: 'Outfit, sans-serif' }}
                        >
                          <span>{selectedStage}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setNewClient({
                                ...newClient,
                                stage: newClient.stage.filter((s) => s !== selectedStage),
                              });
                            }}
                            className="hover:bg-primary/30 rounded-full p-1 transition-all hover:scale-110"
                          >
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Dropdown to add stages */}
                  <div className="p-4 bg-surface-subtle rounded-xl border border-line-alt">
                    <ProcessStageSelect
                      selectedProcess={modalProcess}
                      selectedStage={modalStage}
                      onProcessChange={setModalProcess}
                      onStageChange={(stage) => {
                        setModalStage(stage);
                        if (modalProcess && stage) {
                          const fullLabel = `${modalProcess}: ${stage}`;
                          if (!newClient.stage.includes(fullLabel)) {
                            setNewClient({
                              ...newClient,
                              stage: [...newClient.stage, fullLabel],
                            });
                          }
                          setModalStage("");
                        }
                      }}
                      theme="crm"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-border/50"></div>

              {/* Section 3: Responsible Person */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                  <h3 className="text-base font-bold text-foreground" style={{ fontFamily: 'DM Sans, sans-serif' }}>Assignment</h3>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-3 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>
                    Responsible <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <select
                      value={newClient.responsible}
                      onChange={(e) => setNewClient({ ...newClient, responsible: e.target.value })}
                      className="w-full pl-11 pr-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                      style={{ fontFamily: 'Outfit, sans-serif' }}
                    >
                      <option value="">Select team member...</option>
                      {teamMembers.map((member) => (
                        <option key={member} value={member}>
                          {member}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="border-t border-border/50"></div>

              {/* Progressive Disclosure Toggle */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowAdditionalDetails(!showAdditionalDetails)}
                  className="flex items-center justify-between w-full px-5 py-4 bg-gradient-to-r from-muted/40 to-muted/20 hover:from-muted/60 hover:to-muted/30 rounded-xl transition-all border border-border/50 hover:border-border shadow-sm hover:shadow"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${showAdditionalDetails ? "bg-primary/10" : "bg-muted/50"
                      }`}>
                      <svg className={`w-4 h-4 transition-colors ${showAdditionalDetails ? "text-primary" : "text-muted-foreground"
                        }`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                      </svg>
                    </div>
                    <span className="text-sm font-semibold text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Additional Details (Optional)</span>
                  </div>
                  <svg
                    className={`w-5 h-5 text-muted-foreground transition-transform duration-200 ${showAdditionalDetails ? "rotate-180" : ""
                      }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>

              {showAdditionalDetails && (
                <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-200 p-4 bg-muted/10 rounded-xl border border-border/30">
                  {/* Section 3: Call Preferences */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-7 h-7 rounded-lg bg-success/10 flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <h3 className="text-sm font-bold text-foreground" style={{ fontFamily: 'DM Sans, sans-serif' }}>Call Preferences</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Preferred Calling Time</label>
                        <input
                          type="time"
                          value={newClient.preferredCallingTime}
                          onChange={(e) => setNewClient({ ...newClient, preferredCallingTime: e.target.value })}
                          className="w-full px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                          style={{ fontFamily: 'Outfit, sans-serif' }}
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Timezone</label>
                        <select
                          value={newClient.timezone}
                          onChange={(e) => setNewClient({ ...newClient, timezone: e.target.value })}
                          className="w-full px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                          style={{ fontFamily: 'Outfit, sans-serif' }}
                        >
                          <option value="America/New_York">Eastern Time (ET)</option>
                          <option value="America/Chicago">Central Time (CT)</option>
                          <option value="America/Denver">Mountain Time (MT)</option>
                          <option value="America/Los_Angeles">Pacific Time (PT)</option>
                          <option value="America/Anchorage">Alaska Time (AKT)</option>
                          <option value="Pacific/Honolulu">Hawaii Time (HT)</option>
                          <option value="Asia/Kolkata">India Standard Time (IST)</option>
                          <option value="Europe/London">Greenwich Mean Time (GMT)</option>
                          <option value="Australia/Sydney">Australian Eastern Time (AET)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-border/50"></div>

                  {/* Section 4: Business / Context Info */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <h3 className="text-sm font-bold text-foreground" style={{ fontFamily: 'DM Sans, sans-serif' }}>Business & Context Info</h3>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Source</label>
                      <select
                        value={newClient.source}
                        onChange={(e) => setNewClient({ ...newClient, source: e.target.value })}
                        className="w-full px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm cursor-pointer"
                        style={{ fontFamily: 'Outfit, sans-serif' }}
                      >
                        <option value="">Select source...</option>
                        <option value="Bitirix">Bitirix</option>
                        <option value="WhatsApp">WhatsApp</option>
                        <option value="Facebook">Facebook</option>
                        <option value="Self Gen">Self Gen</option>
                      </select>
                    </div>
                  </div>

                  <div className="border-t border-border/50"></div>

                  {/* Section 5: Company Details */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-7 h-7 rounded-lg bg-secondary/10 flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                      </div>
                      <h3 className="text-sm font-bold text-foreground" style={{ fontFamily: 'DM Sans, sans-serif' }}>Company Details</h3>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Company Name</label>
                        <input
                          type="text"
                          value={newClient.companyName}
                          onChange={(e) => setNewClient({ ...newClient, companyName: e.target.value })}
                          placeholder="Company name"
                          className="w-full px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                          style={{ fontFamily: 'Outfit, sans-serif' }}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Job Position</label>
                          <input
                            type="text"
                            value={newClient.jobPosition}
                            onChange={(e) => setNewClient({ ...newClient, jobPosition: e.target.value })}
                            placeholder="Job title"
                            className="w-full px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                            style={{ fontFamily: 'Outfit, sans-serif' }}
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-semibold mb-2 text-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>Number of Employees</label>
                          <input
                            type="number"
                            value={newClient.numberOfEmployees}
                            onChange={(e) => setNewClient({ ...newClient, numberOfEmployees: e.target.value })}
                            placeholder="e.g., 50"
                            className="w-full px-4 py-3 bg-input-background border-2 border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
                            style={{ fontFamily: 'Outfit, sans-serif' }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </Modal>

          {/* Import Clients Drawer (DrawerShell with outside semi-capsule close & How It Works) */}
          <DrawerShell
            isOpen={showImportModal}
            onClose={() => {
              setShowImportModal(false);
              setSelectedFile(null);
              setImportMethod("csv");
            }}
            title="Import Clients"
            subtitle="Bulk CSV onboarding, webhooks, or integration sync"
            icon={<Upload className="w-4 h-4" />}
            width="max-w-[560px]"
            headerRight={
              <HowItWorksButton
                label="How it works"
                onClick={() => setShowImportHowItWorks(true)}
              />
            }
            tabs={
              <div className="flex items-center gap-6">
                {[
                  { id: "csv" as const, label: "CSV", icon: FileText },
                  { id: "webhook" as const, label: "Webhook", icon: Webhook },
                  { id: "integration" as const, label: "Integration", icon: RefreshCw },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = importMethod === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setImportMethod(tab.id)}
                      className={`pb-2.5 pt-1 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? "border-brand text-brand"
                          : "border-transparent text-fg-muted hover:text-fg"
                      }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            }
            bodyClassName="p-6 space-y-5"
            footer={
              <div className="flex items-center justify-end gap-3 w-full">
                {importMethod === "webhook" || importMethod === "integration" ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowImportModal(false);
                      setSelectedFile(null);
                      setImportMethod("csv");
                    }}
                  >
                    Close
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowImportModal(false);
                        setSelectedFile(null);
                        setImportMethod("csv");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button variant="primary" onClick={handleImport}>
                      Import
                    </Button>
                  </>
                )}
              </div>
            }
          >
            {/* CSV Content */}
            {importMethod === "csv" && (
                    <div className="space-y-4">
                      <p className="text-xs text-fg-muted leading-relaxed">
                        Upload a CSV file to import {entityLabel}. Make sure your file follows the correct format.
                      </p>

                      {/* Template Download Box */}
                      <div className="p-4 bg-primary-50/50 border border-primary-100 rounded-2xl flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-fg">Need a template?</p>
                          <p className="text-xs text-fg-muted mt-0.5">Download our sample CSV file</p>
                        </div>
                        <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="gap-1.5 bg-surface shadow-xs">
                          <Download className="w-3.5 h-3.5" />
                          Template
                        </Button>
                      </div>

                      {/* File Upload - Drag and Drop */}
                      <div>
                        <label className="block text-xs font-semibold text-fg-secondary uppercase tracking-wider mb-2">Upload CSV File</label>
                        <div
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                          className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
                            isDragging
                              ? "border-primary-500 bg-primary-50/20"
                              : "border-line bg-surface-subtle/50 hover:bg-surface-subtle"
                          }`}
                        >
                          <input
                            type="file"
                            accept=".csv"
                            onChange={handleFileSelect}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            id="file-upload"
                          />
                          <div className="flex flex-col items-center gap-2">
                            <div className="w-10 h-10 rounded-full bg-surface-muted flex items-center justify-center text-fg-muted">
                              <Upload className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-sm font-medium text-fg-secondary">
                                <label htmlFor="file-upload" className="text-primary-fg-600 font-semibold cursor-pointer hover:underline">
                                  Click to upload
                                </label>
                                {" "}or drag and drop
                              </p>
                              <p className="text-xs text-fg-subtle mt-1">CSV files only</p>
                            </div>
                          </div>
                        </div>
                        {selectedFile && (
                          <div className="mt-3 p-3 bg-surface-subtle border border-line rounded-xl flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <FileText className="w-4 h-4 text-primary-fg-600" />
                              <span className="text-xs font-medium text-fg-soft">{selectedFile.name}</span>
                            </div>
                            <button
                              onClick={() => setSelectedFile(null)}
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

                  {/* Webhook Content */}
                  {importMethod === "webhook" && (
                    <div className="space-y-4">
                      <p className="text-xs text-fg-tertiary leading-relaxed">
                        Use a webhook URL to automatically create single clients whenever an external system sends data to it.
                      </p>

                      {/* Search Bar */}
                      <div className="relative">
                        <Search className="absolute left-3 top-2.5 w-4 h-4 text-fg-subtle" />
                        <input
                          type="text"
                          placeholder="Search webhooks..."
                          value={webhookSearchQuery}
                          onChange={(e) => setWebhookSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-8 py-2 bg-surface border border-line rounded-xl text-xs text-fg-soft placeholder:text-fg-subtle focus:outline-none focus:ring-1 focus:ring-primary-500 shadow-2xs"
                        />
                        {webhookSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setWebhookSearchQuery("")}
                            className="absolute right-2.5 top-2.5 text-fg-subtle hover:text-fg-tertiary"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Webhook Cards */}
                      <div className="space-y-3">
                        {webhookConfigs
                          .filter((config) => {
                            if (!webhookSearchQuery.trim()) return true;
                            const q = webhookSearchQuery.toLowerCase();
                            return (
                              config.title.toLowerCase().includes(q) ||
                              config.webhookLabel.toLowerCase().includes(q)
                            );
                          })
                          .map((config) => {
                            const mergedClientFields = getMergedClientFields();
                            const filtered = mergedClientFields.filter(f =>
                              f.label.toLowerCase().includes(config.fieldSearchQuery.toLowerCase()) ||
                              f.key.toLowerCase().includes(config.fieldSearchQuery.toLowerCase())
                            );

                            const handleSelectAll = () => {
                              const keysToAdd = filtered.map(f => f.key);
                              updateConfig(config.id, { selectedFields: Array.from(new Set([...config.selectedFields, ...keysToAdd])) });
                            };
                            const handleClearAll = () => {
                              const keysToRemove = new Set(filtered.map(f => f.key));
                              updateConfig(config.id, { selectedFields: config.selectedFields.filter(k => !keysToRemove.has(k)) });
                            };

                            const availableStages = config.selectedProcess ? getStagesForProcess(config.selectedProcess) : [];

                            return (
                              <div
                                key={config.id}
                                className="border border-line rounded-2xl bg-surface shadow-xs overflow-hidden"
                              >
                                {/* Accordion Header */}
                                <div
                                  onClick={() => updateConfig(config.id, { isExpanded: !config.isExpanded })}
                                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-subtle/50 transition-colors"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-8 h-8 rounded-full bg-success-50 text-success-fg-600 border border-success-100 flex items-center justify-center shrink-0">
                                      <Plus className="w-4 h-4 stroke-[2.5]" />
                                    </div>
                                    <div className="min-w-0">
                                      <h3 className="text-sm font-bold text-fg-soft truncate leading-tight">
                                        {config.webhookLabel.trim() || config.title || "Add another webhook"}
                                      </h3>
                                      <span className="text-[10px] font-bold tracking-wider text-fg-subtle uppercase">
                                        CONFIGURE ENDPOINT
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {webhookConfigs.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setWebhookConfigs(prev => prev.filter(c => c.id !== config.id));
                                        }}
                                        className="p-1 rounded text-fg-subtle hover:text-danger-fg-500 hover:bg-danger-50 transition-colors"
                                        title="Delete webhook"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    <ChevronDown
                                      className={`w-4 h-4 text-fg-subtle transition-transform ${
                                        config.isExpanded ? "rotate-180" : ""
                                      }`}
                                    />
                                  </div>
                                </div>

                                {/* Accordion Body */}
                                {config.isExpanded && (
                                  <div className="p-5 pt-1 border-t border-line-subtle space-y-4">
                                    {/* Webhook Label */}
                                    <div className="space-y-1.5">
                                      <label className="text-[11px] font-bold uppercase tracking-wider text-fg-secondary">
                                        WEBHOOK LABEL <span className="text-danger-fg-500">*</span>
                                      </label>
                                      <input
                                        type="text"
                                        value={config.webhookLabel}
                                        onChange={(e) => updateConfig(config.id, { webhookLabel: e.target.value })}
                                        placeholder="e.g. CRM Sync, Zapier Import"
                                        className="w-full px-3.5 py-2.5 bg-surface border border-line rounded-xl text-xs text-fg-soft placeholder:text-fg-subtle focus:outline-none focus:ring-1 focus:ring-primary-500 shadow-2xs"
                                      />
                                    </div>

                                    {/* Process and Stage Dropdowns */}
                                    <div className="grid grid-cols-2 gap-3">
                                      <div className="space-y-1.5">
                                        <label className="text-[11px] font-bold uppercase tracking-wider text-fg-secondary">
                                          PROCESS <span className="text-[10px] font-normal text-fg-subtle lowercase">(optional)</span>
                                        </label>
                                        <select
                                          value={config.selectedProcess || ""}
                                          onChange={(e) => updateConfig(config.id, { selectedProcess: e.target.value, selectedStage: "" })}
                                          className="w-full px-3 py-2.5 bg-surface border border-line rounded-xl text-xs text-fg-secondary focus:outline-none focus:ring-1 focus:ring-primary-500 shadow-2xs"
                                        >
                                          <option value="">Select a process (optional)</option>
                                          {availableProcesses.map((proc) => (
                                            <option key={proc} value={proc}>{proc}</option>
                                          ))}
                                        </select>
                                      </div>

                                      <div className="space-y-1.5">
                                        <label className="text-[11px] font-bold uppercase tracking-wider text-fg-secondary">
                                          STAGE <span className="text-[10px] font-normal text-fg-subtle lowercase">(optional)</span>
                                        </label>
                                        <select
                                          value={config.selectedStage || ""}
                                          onChange={(e) => updateConfig(config.id, { selectedStage: e.target.value })}
                                          disabled={!config.selectedProcess}
                                          className="w-full px-3 py-2.5 bg-surface border border-line rounded-xl text-xs text-fg-secondary focus:outline-none focus:ring-1 focus:ring-primary-500 shadow-2xs disabled:bg-surface-subtle disabled:text-fg-subtle"
                                        >
                                          {!config.selectedProcess ? (
                                            <option value="">Select a process first</option>
                                          ) : (
                                            <>
                                              <option value="">Select a stage (optional)</option>
                                              {availableStages.map((stage) => (
                                                <option key={stage.id} value={stage.label}>{stage.label}</option>
                                              ))}
                                            </>
                                          )}
                                        </select>
                                      </div>
                                    </div>

                                    {/* Select Accepted Fields Multi-select */}
                                    <div className="space-y-1.5">
                                      <label className="text-[11px] font-bold uppercase tracking-wider text-fg-secondary">
                                        SELECT ACCEPTED FIELDS <span className="text-danger-fg-500">*</span>
                                      </label>
                                      <div className={`relative field-dropdown-${config.id}`}>
                                        <div
                                          onClick={() => updateConfig(config.id, { fieldDropdownOpen: !config.fieldDropdownOpen })}
                                          className="min-h-[42px] px-2.5 py-1.5 bg-surface border border-primary-400 rounded-xl flex items-center justify-between gap-2 cursor-pointer shadow-2xs"
                                        >
                                          <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                                            {config.selectedFields.length > 0 ? (
                                              config.selectedFields.map((fKey) => {
                                                const fieldDef = mergedClientFields.find(f => f.key === fKey);
                                                const label = fieldDef?.label || fKey;
                                                return (
                                                  <span
                                                    key={fKey}
                                                    className="bg-primary-50 text-primary-fg-600 border border-primary-200 rounded-lg px-2.5 py-0.5 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
                                                  >
                                                    {label}
                                                    <button
                                                      type="button"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        updateConfig(config.id, {
                                                          selectedFields: config.selectedFields.filter(k => k !== fKey),
                                                        });
                                                      }}
                                                      className="hover:bg-primary-100 rounded p-0.5 text-primary-fg-500 hover:text-primary-fg-700"
                                                    >
                                                      <X className="w-3 h-3" />
                                                    </button>
                                                  </span>
                                                );
                                              })
                                            ) : (
                                              <span className="text-fg-subtle text-xs">Select fields...</span>
                                            )}
                                          </div>
                                          <div className="flex items-center text-fg-subtle shrink-0">
                                            <ChevronDown className={`w-4 h-4 transition-transform ${config.fieldDropdownOpen ? "rotate-180" : ""}`} />
                                          </div>
                                        </div>

                                        {/* Dropdown Menu */}
                                        {config.fieldDropdownOpen && (
                                          <div className="absolute top-full left-0 mt-1 w-full bg-surface border border-line rounded-xl shadow-xl z-50 overflow-hidden flex flex-col max-h-60">
                                            <div className="p-2 border-b border-line-subtle bg-surface-subtle flex items-center gap-2">
                                              <Search className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                                              <input
                                                type="text"
                                                placeholder="Search fields..."
                                                value={config.fieldSearchQuery}
                                                onChange={(e) => updateConfig(config.id, { fieldSearchQuery: e.target.value })}
                                                className="bg-transparent text-xs w-full focus:outline-none"
                                              />
                                              {config.fieldSearchQuery && (
                                                <button type="button" onClick={() => updateConfig(config.id, { fieldSearchQuery: "" })}>
                                                  <X className="w-3 h-3 text-fg-subtle" />
                                                </button>
                                              )}
                                            </div>
                                            <div className="px-3 py-1.5 border-b border-line-subtle bg-surface-subtle/50 flex items-center justify-between text-xs">
                                              <span className="text-[11px] text-fg-muted font-medium">
                                                {filtered.length} fields
                                              </span>
                                              <div className="flex items-center gap-2">
                                                <button
                                                  type="button"
                                                  onClick={handleSelectAll}
                                                  className="text-primary-fg-600 hover:underline text-[11px] font-semibold"
                                                >
                                                  Select all
                                                </button>
                                                <span className="text-fg-faint">|</span>
                                                <button
                                                  type="button"
                                                  onClick={handleClearAll}
                                                  className="text-primary-fg-600 hover:underline text-[11px] font-semibold"
                                                >
                                                  Clear all
                                                </button>
                                              </div>
                                            </div>
                                            <div className="overflow-y-auto divide-y divide-line-subtle flex-1">
                                              {filtered.map(f => {
                                                const isChecked = config.selectedFields.includes(f.key);
                                                return (
                                                  <label
                                                    key={f.key}
                                                    className="flex items-center justify-between px-3 py-2 hover:bg-surface-subtle cursor-pointer text-xs"
                                                  >
                                                    <div className="flex items-center gap-2">
                                                      <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={(e) => {
                                                          if (e.target.checked) {
                                                            updateConfig(config.id, { selectedFields: [...config.selectedFields, f.key] });
                                                          } else {
                                                            updateConfig(config.id, { selectedFields: config.selectedFields.filter(k => k !== f.key) });
                                                          }
                                                        }}
                                                        className="rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 w-3.5 h-3.5"
                                                      />
                                                      <span className="font-medium text-fg-soft">{f.label}</span>
                                                    </div>
                                                    <span className="text-[10px] font-mono text-fg-subtle bg-surface-muted px-1.5 py-0.5 rounded">
                                                      {f.key}
                                                    </span>
                                                  </label>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {/* Generate Webhook Button */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updateConfig(config.id, {
                                          generated: true,
                                          apiKey: config.apiKey || {
                                            id: crypto.randomUUID(),
                                            label: "Production Key",
                                            value: `wh_a8833bf4_${Math.random().toString(36).slice(2, 10)}`,
                                          },
                                        });
                                        toast.success("Webhook endpoint generated!");
                                      }}
                                      className="w-full py-3 bg-neutral-solid-alt hover:bg-neutral-solid-strong-alt3 text-fg-on-emphasis font-medium text-sm rounded-xl transition-all shadow-xs flex items-center justify-center gap-2"
                                    >
                                      Generate Webhook
                                    </button>

                                    {/* Generated Request Box (POST / GET Toggle + Preview + Copy) */}
                                    {config.generated && (
                                      <div className="space-y-2 pt-2 animate-fade-in">
                                        <div className="flex items-center justify-between">
                                          <span className="text-xs font-bold tracking-wider text-fg-secondary uppercase">
                                            SAMPLE {config.requestMethod || "GET"} REQUEST
                                          </span>
                                          <div className="inline-flex items-center p-0.5 bg-surface-muted rounded-lg border border-line">
                                            <button
                                              type="button"
                                              onClick={() => updateConfig(config.id, { requestMethod: "POST" })}
                                              className={`px-3 py-1 text-[11px] rounded-md transition-colors ${
                                                config.requestMethod === "POST"
                                                  ? "bg-surface text-fg shadow-xs border border-line font-bold"
                                                  : "text-fg-muted hover:text-fg-soft font-semibold"
                                              }`}
                                            >
                                              POST
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => updateConfig(config.id, { requestMethod: "GET" })}
                                              className={`px-3 py-1 text-[11px] rounded-md transition-colors ${
                                                config.requestMethod === "GET"
                                                  ? "bg-surface text-fg shadow-xs border border-line font-bold"
                                                  : "text-fg-muted hover:text-fg-soft font-semibold"
                                              }`}
                                            >
                                              GET
                                            </button>
                                          </div>
                                        </div>

                                        {/* Code preview & copy */}
                                        <div className="bg-surface-subtle border border-line rounded-2xl p-4 flex items-start justify-between gap-3 font-mono text-xs text-fg-secondary break-all shadow-2xs">
                                          <div className="flex-1 whitespace-pre-wrap leading-relaxed select-all">
                                            {config.requestMethod === "POST" ? (
                                              JSON.stringify(
                                                {
                                                  url: "https://api.mantraassist.com/v1/webhooks/org-webhook/incoming",
                                                  method: "POST",
                                                  headers: {
                                                    "Content-Type": "application/json",
                                                    "x-api-key": config.apiKey?.value || "wh_a8833bf4_<YOUR_SECRET>",
                                                  },
                                                  body: {
                                                    event: "CLIENT_IMPORT",
                                                    ...(config.selectedProcess ? { process: config.selectedProcess } : {}),
                                                    ...(config.selectedStage ? { stage: config.selectedStage } : {}),
                                                    ...Object.fromEntries(
                                                      (config.selectedFields.length > 0 ? config.selectedFields : ["name", "phone"]).map(f => [f, "value"])
                                                    ),
                                                  },
                                                },
                                                null,
                                                2
                                              )
                                            ) : (
                                              `https://api.mantraassist.com/v1/webhooks/org-webhook/incoming?apiKey=${config.apiKey?.value || "wh_a8833bf4_<YOUR_SECRET>"}&event=CLIENT_IMPORT${config.selectedProcess ? `&process=${encodeURIComponent(config.selectedProcess)}` : ""}${config.selectedStage ? `&stage=${encodeURIComponent(config.selectedStage)}` : ""}${(config.selectedFields.length > 0 ? config.selectedFields : ["name", "phone"]).map(f => `&${f}=value`).join("")}`
                                            )}
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const textToCopy = config.requestMethod === "POST"
                                                ? JSON.stringify(
                                                    {
                                                      url: "https://api.mantraassist.com/v1/webhooks/org-webhook/incoming",
                                                      method: "POST",
                                                      headers: {
                                                        "Content-Type": "application/json",
                                                        "x-api-key": config.apiKey?.value || "wh_a8833bf4_<YOUR_SECRET>",
                                                      },
                                                      body: {
                                                        event: "CLIENT_IMPORT",
                                                        ...(config.selectedProcess ? { process: config.selectedProcess } : {}),
                                                        ...(config.selectedStage ? { stage: config.selectedStage } : {}),
                                                        ...Object.fromEntries(
                                                          (config.selectedFields.length > 0 ? config.selectedFields : ["name", "phone"]).map(f => [f, "value"])
                                                        ),
                                                      },
                                                    },
                                                    null,
                                                    2
                                                  )
                                                : `https://api.mantraassist.com/v1/webhooks/org-webhook/incoming?apiKey=${config.apiKey?.value || "wh_a8833bf4_<YOUR_SECRET>"}&event=CLIENT_IMPORT${config.selectedProcess ? `&process=${encodeURIComponent(config.selectedProcess)}` : ""}${config.selectedStage ? `&stage=${encodeURIComponent(config.selectedStage)}` : ""}${(config.selectedFields.length > 0 ? config.selectedFields : ["name", "phone"]).map(f => `&${f}=value`).join("")}`;
                                              navigator.clipboard.writeText(textToCopy);
                                              toast.success("Copied to clipboard");
                                            }}
                                            className="p-2.5 bg-surface border border-line rounded-xl hover:bg-surface-subtle text-fg-secondary shadow-xs shrink-0 transition-colors"
                                            title="Copy sample request"
                                          >
                                            <Copy className="w-4 h-4" />
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                      </div>

                      {/* Add Another Webhook Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setWebhookConfigs(prev => [
                            ...prev.map(c => ({ ...c, isExpanded: false })),
                            {
                              id: crypto.randomUUID(),
                              title: `Webhook ${prev.length + 1}`,
                              webhookLabel: "",
                              selectedProcess: "",
                              selectedStage: "",
                              selectedFields: ["name", "phone"],
                              fieldSearchQuery: "",
                              fieldDropdownOpen: false,
                              apiKey: { id: crypto.randomUUID(), label: `Key ${prev.length + 1}`, value: `wh_a8833bf4_${Math.random().toString(36).slice(2, 10)}` },
                              apiKeyLabelInput: "",
                              generated: false,
                              requestMethod: "GET",
                              isExpanded: true,
                            },
                          ]);
                        }}
                        className="w-full py-2.5 border border-dashed border-line-strong rounded-xl text-xs font-semibold text-fg-tertiary hover:border-primary-500 hover:text-primary-fg-600 transition-colors flex items-center justify-center gap-1.5 bg-surface-subtle/50"
                      >
                        <Plus className="w-4 h-4" />
                        Add another webhook
                      </button>
                    </div>
                  )}

                  {/* Integration Content */}
                  {importMethod === "integration" && (
                    <ImportIntegrationsTab entityType="clients" />
                  )}
          </DrawerShell>

          <UpgradeFeatureDrawer
            gate={
              showImportHowItWorks
                ? {
                    allowed: false,
                    moduleId: "clients-import",
                    moduleName: "Import Clients",
                    targetCategory: "CRM",
                    targetTier: "Included",
                  }
                : null
            }
            featureLabel="Import Clients (CSV, Webhook & Sync)"
            showUpgradeBanner={false}
            fallbackSummary="Bring contacts into MantraAssist in bulk via CSV upload, automated incoming webhooks, or two-way EHR/CRM integrations."
            fallbackBullets={[
              "CSV Import: Download the sample CSV template, map standard or custom fields, and upload up to thousands of contacts in one step.",
              "Webhook Import: Generate an API-key-protected endpoint and automatically route incoming leads into a chosen Process & Stage.",
              "Integration Sync: Connect Cliniko, Healthie, HubSpot, or Salesforce to keep contacts synced continuously.",
            ]}
            onClose={() => setShowImportHowItWorks(false)}
            onExplorePlans={() => setShowImportHowItWorks(false)}
          />

          {/* Unified DataExportModal */}
          <DataExportModal
            isOpen={showExportModal}
            onClose={() => setShowExportModal(false)}
            title="Export Clients"
            subtitle="Export client database records with selected fields"
            data={clients}
            filenamePrefix="clients"
            dateFieldKey="lastContact"
            allFields={[
              { key: "name", label: "Name", getValue: (c) => c.name },
              { key: "email", label: "Email", getValue: (c) => c.email },
              { key: "phone", label: "Phone", getValue: (c) => c.phone },
              { key: "status", label: "Status", getValue: (c) => c.status },
              { key: "processes", label: "Processes", getValue: (c) => (c.processes || []).join("; ") },
              { key: "stage", label: "Stage", getValue: (c) => c.stage },
              { key: "responsible", label: "Responsible", getValue: (c) => c.responsible || "" },
              { key: "lastContact", label: "Last Contact", getValue: (c) => c.lastContact || "" },
              { key: "location", label: "Location", getValue: (c) => c.location || "" },
              { key: "companyName", label: "Company", getValue: (c) => c.companyName || "" },
              { key: "jobPosition", label: "Job Position", getValue: (c) => c.jobPosition || "" },
              { key: "country", label: "Country", getValue: (c) => c.country || "" },
            ]}
          />

          {/* Schedule Call Drawer */}
          {showScheduleCallModal && (
            <>
              {/* Overlay */}
              <div
                className="fixed inset-0 bg-scrim/30 z-40"
                onClick={() => {
                  setShowScheduleCallModal(false);
                  setSelectedClientForScheduling(null);
                  setScheduledDate("");
                  setScheduledTime("");
                }}
              />

              {/* Drawer */}
              <div className="fixed right-0 top-0 h-full w-[440px] bg-surface z-50 shadow-xl flex flex-col animate-slide-in-right">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3.5 border-b border-line-alt">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-fg-secondary-alt" />
                    <h2 className="text-base font-bold text-fg-alt">Schedule Call</h2>
                  </div>
                  <button
                    onClick={() => {
                      setShowScheduleCallModal(false);
                      setSelectedClientForScheduling(null);
                      setScheduledDate("");
                      setScheduledTime("");
                    }}
                    className="w-7 h-7 rounded-full bg-danger-500 hover:bg-danger-600 flex items-center justify-center transition-colors"
                  >
                    <X className="w-4 h-4 text-fg-on-emphasis" />
                  </button>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
                  {selectedClientForScheduling && (
                    <>
                      {/* Section 1: Select Client */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <User className="w-4 h-4 text-fg-muted-alt" />
                          <h3 className="text-xs font-semibold text-fg-muted-alt uppercase tracking-wide">Select Client</h3>
                        </div>
                        <div className="relative p-4 bg-gradient-to-br from-primary-700 to-primary-600 rounded-lg">
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-full bg-primary-600 flex items-center justify-center flex-shrink-0">
                              <User className="w-5 h-5 text-fg-on-emphasis" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <p className="font-bold text-fg-on-emphasis text-[15px]">{selectedClientForScheduling.name}</p>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-fg-on-emphasis/20 text-fg-on-emphasis font-medium">
                                  LEAD
                                </span>
                              </div>
                              <p className="text-xs text-primary-fg-100">
                                • Since {selectedClientForScheduling.lastContact}
                              </p>
                            </div>
                            <button
                              onClick={() => {
                                setShowScheduleCallModal(false);
                                setSelectedClientForScheduling(null);
                              }}
                              className="text-[13px] text-fg-on-emphasis hover:underline"
                            >
                              Change
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Section 2: Contact Details */}
                      <div>
                        <h3 className="text-xs font-semibold text-fg-muted-alt uppercase tracking-wide mb-3">Contact Details</h3>
                        <div className="space-y-2">
                          <div className="flex items-center gap-3 px-3 py-2.5 border border-line-alt rounded-lg">
                            <Phone className="w-4 h-4 text-accent-green-fg-600" />
                            <span className="text-sm text-fg-alt">{selectedClientForScheduling.phone || "Not provided"}</span>
                          </div>
                          <div className="flex items-center gap-3 px-3 py-2.5 border border-line-alt rounded-lg">
                            <Mail className="w-4 h-4 text-danger-fg-500" />
                            <span className="text-sm text-fg-alt">{selectedClientForScheduling.email || "Not provided"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Section 3: Pipeline Info */}
                      <div>
                        <h3 className="text-xs font-semibold text-fg-muted-alt uppercase tracking-wide mb-3">Pipeline Info</h3>
                        <div className="border border-line-alt rounded-lg overflow-hidden">
                          <div className="p-3">
                            <p className="text-[11px] text-fg-muted-alt mb-1">Current Stage</p>
                            <div className="flex items-center gap-1.5">
                              <div className="w-2 h-2 rounded-full bg-primary-600"></div>
                              <p className="text-sm font-bold text-fg-alt">{selectedClientForScheduling.stage}</p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Section 4: Select Date & Time */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <Clock className="w-4 h-4 text-accent-teal-fg-600" />
                          <h3 className="text-xs font-semibold text-fg-muted-alt uppercase tracking-wide">Select Date & Time</h3>
                        </div>

                        <div className="border border-line-alt rounded-lg p-4">
                          {/* Month/Year Selector */}
                          <div className="flex items-center justify-between mb-4">
                            <select
                              value={selectedMonth}
                              onChange={(e) => setSelectedMonth(Number(e.target.value))}
                              className="text-sm font-bold text-fg-alt border-none bg-transparent focus:outline-none cursor-pointer"
                            >
                              {["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((month, idx) => (
                                <option key={idx} value={idx}>{month.substring(0, 3)}</option>
                              ))}
                            </select>
                            <span className="text-sm font-bold text-fg-alt">{selectedYear}</span>
                          </div>

                          {/* Calendar View */}
                          <div className="mb-4">
                            <div className="grid grid-cols-7 gap-1 mb-2">
                              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                                <div key={day} className="text-center text-xs text-fg-muted-alt py-1">
                                  {day}
                                </div>
                              ))}
                            </div>
                            <div className="grid grid-cols-7 gap-1">
                              {(() => {
                                const firstDay = new Date(selectedYear, selectedMonth, 1).getDay();
                                const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
                                const today = new Date();
                                const days = [];

                                // Empty cells for days before month starts
                                for (let i = 0; i < firstDay; i++) {
                                  days.push(
                                    <div key={`empty-${i}`} className="aspect-square"></div>
                                  );
                                }

                                // Days of the month
                                for (let day = 1; day <= daysInMonth; day++) {
                                  const date = new Date(selectedYear, selectedMonth, day);
                                  const dateString = date.toISOString().split("T")[0];
                                  const isSelected = scheduledDate === dateString;
                                  const isPast = date < new Date(today.getFullYear(), today.getMonth(), today.getDate());
                                  const isToday = date.toDateString() === today.toDateString();

                                  days.push(
                                    <button
                                      key={day}
                                      onClick={() => !isPast && setScheduledDate(dateString)}
                                      disabled={isPast}
                                      className={`aspect-square flex items-center justify-center text-[13px] transition-colors ${isSelected || isToday
                                        ? "bg-primary-600 text-fg-on-emphasis rounded-full font-semibold"
                                        : isPast
                                          ? "text-fg-faint-alt cursor-not-allowed"
                                          : "text-fg-secondary-alt hover:bg-primary-100 rounded-full"
                                        }`}
                                    >
                                      {day}
                                    </button>
                                  );
                                }

                                return days;
                              })()}
                            </div>
                          </div>

                          {/* Time Picker */}
                          <div className="border-t border-line-alt pt-4">
                            <p className="text-[11px] text-fg-muted-alt text-center font-semibold mb-3 tracking-wide">24H FORMAT</p>
                            <div className="flex items-center justify-center gap-2 mb-3">
                              <input
                                type="number"
                                min="0"
                                max="23"
                                value={scheduledTime ? scheduledTime.split(":")[0] : "14"}
                                onChange={(e) => {
                                  const hours = e.target.value.padStart(2, "0");
                                  const minutes = scheduledTime ? scheduledTime.split(":")[1] : "00";
                                  setScheduledTime(`${hours}:${minutes}`);
                                }}
                                className="w-14 h-11 text-center text-2xl font-bold text-fg-alt border border-line-alt rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                              />
                              <span className="text-2xl font-bold text-fg-subtle-alt">:</span>
                              <input
                                type="number"
                                min="0"
                                max="59"
                                value={scheduledTime ? scheduledTime.split(":")[1] : "00"}
                                onChange={(e) => {
                                  const hours = scheduledTime ? scheduledTime.split(":")[0] : "14";
                                  const minutes = e.target.value.padStart(2, "0");
                                  setScheduledTime(`${hours}:${minutes}`);
                                }}
                                className="w-14 h-11 text-center text-2xl font-bold text-fg-alt border border-line-alt rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                              />
                            </div>

                            {/* Selected Summary */}
                            {scheduledDate && scheduledTime && (
                              <p className="text-xs text-primary-fg-600 text-center">
                                {new Date(scheduledDate).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })} at {scheduledTime} IST
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* No Phone Warning */}
                      {!selectedClientForScheduling.phone && (
                        <div className="flex items-start gap-3 p-4 bg-danger-50 border border-danger-200 rounded-lg">
                          <svg
                            className="w-5 h-5 text-danger-fg-600 flex-shrink-0 mt-0.5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                            />
                          </svg>
                          <div>
                            <p className="text-sm font-medium text-danger-fg-900">No Phone Number</p>
                            <p className="text-sm text-fg-tertiary-alt mt-1">
                              This client doesn't have a phone number. Please add one before scheduling a call.
                            </p>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Fixed Footer */}
                <div className="border-t border-line-alt px-4 py-3.5 flex items-center justify-end gap-3">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowScheduleCallModal(false);
                      setSelectedClientForScheduling(null);
                      setScheduledDate("");
                      setScheduledTime("");
                    }}
                    className="border-line-strong-alt text-fg-secondary-alt px-5 py-2.5 rounded-lg text-sm"
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    onClick={handleScheduleCall}
                    disabled={!selectedClientForScheduling?.phone || !scheduledDate || !scheduledTime}
                    className="bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis px-6 py-2.5 rounded-lg text-sm font-semibold"
                  >
                    Schedule
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* Trigger Calls Modal */}
          <Modal
            isOpen={showTriggerCallsModal}
            onClose={() => {
              setShowTriggerCallsModal(false);
              setScheduleOption("immediate");
              setTriggerScheduledDate("");
              setTriggerScheduledTime("");
            }}
            title="Trigger Calls"
            footer={
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowTriggerCallsModal(false);
                    setScheduleOption("immediate");
                    setTriggerScheduledDate("");
                    setTriggerScheduledTime("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleTriggerCalls}
                  disabled={scheduleOption === "scheduled" && (!triggerScheduledDate || !triggerScheduledTime)}
                >
                  Confirm
                </Button>
              </>
            }
          >
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                You are about to trigger calls for <span className="font-semibold text-foreground">{selectedRows.size}</span> client{selectedRows.size > 1 ? 's' : ''}
              </p>

              <div className="space-y-3">
                <label className="flex items-center gap-3 p-4 border border-border rounded-xl cursor-pointer hover:bg-muted transition-colors">
                  <input
                    type="radio"
                    name="schedule"
                    checked={scheduleOption === "immediate"}
                    onChange={() => setScheduleOption("immediate")}
                    className="w-4 h-4"
                  />
                  <div>
                    <p className="font-medium">Start Immediately</p>
                    <p className="text-xs text-muted-foreground">Calls will be triggered right away</p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-4 border border-border rounded-xl cursor-pointer hover:bg-muted transition-colors">
                  <input
                    type="radio"
                    name="schedule"
                    checked={scheduleOption === "scheduled"}
                    onChange={() => setScheduleOption("scheduled")}
                    className="w-4 h-4"
                  />
                  <div className="flex-1">
                    <p className="font-medium">Schedule for Later</p>
                    <p className="text-xs text-muted-foreground mb-3">Choose a specific date and time</p>

                    {scheduleOption === "scheduled" && (
                      <div className="grid grid-cols-2 gap-3 mt-3">
                        <div>
                          <label className="block text-sm font-medium mb-2">Date</label>
                          <div className="relative">
                            <input
                              type="date"
                              value={triggerScheduledDate}
                              onChange={(e) => setTriggerScheduledDate(e.target.value)}
                              className="w-full pl-10 pr-3 py-2 bg-input-background border border-input rounded-xl text-sm"
                            />
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-2">Time</label>
                          <input
                            type="time"
                            value={triggerScheduledTime}
                            onChange={(e) => setTriggerScheduledTime(e.target.value)}
                            className="w-full px-3 py-2 bg-input-background border border-input rounded-xl text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </label>
              </div>
            </div>
          </Modal>





          {/* Edit Client Modal */}
          <Modal
            isOpen={showEditClientModal}
            onClose={() => setShowEditClientModal(false)}
            title="Edit Client Information"
            footer={
              <>
                <Button
                  variant="outline"
                  onClick={() => setShowEditClientModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleSaveEditClient}
                >
                  Save Changes
                </Button>
              </>
            }
          >
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Name</label>
                <Input
                  value={editClientForm.name}
                  onChange={(e) => setEditClientForm({ ...editClientForm, name: e.target.value })}
                  placeholder="Enter client name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Email</label>
                <Input
                  type="email"
                  value={editClientForm.email}
                  onChange={(e) => setEditClientForm({ ...editClientForm, email: e.target.value })}
                  placeholder="Enter email address"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Phone</label>
                <Input
                  value={editClientForm.phone}
                  onChange={(e) => setEditClientForm({ ...editClientForm, phone: e.target.value })}
                  placeholder="Enter phone number"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Location</label>
                <Input
                  value={editClientForm.location}
                  onChange={(e) => setEditClientForm({ ...editClientForm, location: e.target.value })}
                  placeholder="Enter location"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Status</label>
                <select
                  value={editClientForm.status}
                  onChange={(e) => setEditClientForm({ ...editClientForm, status: e.target.value })}
                  className="w-full px-4 py-2 bg-input-background border border-input rounded-xl"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>
            </div>
          </Modal>

          {/* Send Message Modal */}
          <Modal
            isOpen={showSendMessageModal}
            onClose={() => setShowSendMessageModal(false)}
            title={selectedClientForProfile ? `Send Message to ${selectedClientForProfile.name}` : "Send Message"}
            footer={
              <>
                <Button
                  variant="outline"
                  onClick={() => setShowSendMessageModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleSendMessageSubmit}
                >
                  Send
                </Button>
              </>
            }
          >
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Recipient</label>
                <Input
                  value={selectedClientForProfile?.name || ""}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Phone Number</label>
                <Input
                  value={selectedClientForProfile?.phone || ""}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Message</label>
                <textarea
                  value={messageForm.message}
                  onChange={(e) => setMessageForm({ message: e.target.value })}
                  placeholder="Type your message here..."
                  rows={5}
                  className="w-full px-4 py-2 bg-input-background border border-input rounded-xl resize-none"
                />
              </div>
            </div>
          </Modal>

          {/* Schedule Call From Profile Modal */}
          <Modal
            isOpen={showScheduleCallFromProfile}
            onClose={() => setShowScheduleCallFromProfile(false)}
            title={selectedClientForProfile ? `Schedule Call with ${selectedClientForProfile.name}` : "Schedule Call"}
            footer={
              <>
                <Button
                  variant="outline"
                  onClick={() => setShowScheduleCallFromProfile(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleSaveScheduleCallFromProfile}
                >
                  Schedule Call
                </Button>
              </>
            }
          >
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Client Name</label>
                <Input
                  value={selectedClientForProfile?.name || ""}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Date</label>
                <Input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Time</label>
                <Input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Notes (Optional)</label>
                <textarea
                  placeholder="Add any notes about this call..."
                  rows={3}
                  className="w-full px-4 py-2 bg-input-background border border-input rounded-xl resize-none"
                />
              </div>
            </div>
          </Modal>

          {/* Update Stage Modal */}
          <Modal
            isOpen={showUpdateStageModal}
            onClose={() => setShowUpdateStageModal(false)}
            title="Update Client Stage"
            footer={
              <>
                <Button
                  variant="outline"
                  onClick={() => setShowUpdateStageModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleSaveUpdateStage}
                >
                  Update Stage
                </Button>
              </>
            }
          >
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Client Name</label>
                <Input
                  value={selectedClientForProfile?.name || ""}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Select New Stage</label>
                <select
                  value={selectedStage}
                  onChange={(e) => setSelectedStage(e.target.value)}
                  className="w-full px-4 py-2 bg-input-background border border-input rounded-xl"
                >
                  <option value="">Select a stage</option>
                  {selectedClientForProfile && processStages[selectedClientForProfile.processes[0]]?.map((stage) => (
                    <option key={stage} value={stage}>{stage}</option>
                  ))}
                </select>
              </div>
              <div className="bg-muted/50 border border-border rounded-lg p-4">
                <p className="text-sm" style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}>
                  <strong>Current Stage:</strong> {selectedClientForProfile?.stage}
                </p>
              </div>
            </div>
          </Modal>

          {/* Filter Field Settings Modal */}
          {showFilterFieldSettings && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
              <div className="bg-surface rounded-xl w-full flex flex-col overflow-hidden" style={{ width: '560px', maxHeight: '70vh', boxShadow: '0 8px 32px rgba(0,0,0,0.16)' }}>
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b" style={{ borderColor: 'var(--line)' }}>
                  <h2 className="font-bold" style={{ color: 'var(--fg-soft-alt3)', fontFamily: 'DM Sans, sans-serif', fontSize: '18px' }}>
                    Filter field settings
                  </h2>
                  <button
                    onClick={() => setShowFilterFieldSettings(false)}
                    className="hover:bg-surface-muted-alt p-1 rounded transition-colors"
                  >
                    <X className="w-5 h-5" style={{ color: 'var(--fg-muted-alt4)' }} />
                  </button>
                </div>

                {/* Search */}
                <div className="px-6 pt-6 pb-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Find field..."
                      value={fieldSearchQuery}
                      onChange={(e) => setFieldSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border rounded-lg text-sm"
                      style={{ borderColor: 'var(--line)', fontFamily: 'Outfit, sans-serif' }}
                    />
                  </div>
                </div>

                {/* Pill Tabs */}
                <div className="px-6 pb-4 flex gap-2">
                  <button
                    onClick={() => setFilterFieldCategories({ ...filterFieldCategories, client: !filterFieldCategories.client })}
                    className="px-4 py-2 rounded-full border text-sm font-medium transition-all"
                    style={{
                      backgroundColor: filterFieldCategories.client ? '#E8F0FE' : 'white',
                      borderColor: filterFieldCategories.client ? 'var(--link-alt)' : '#E2E8F0',
                      color: filterFieldCategories.client ? 'var(--link-alt)' : '#6B7280',
                      fontFamily: 'Outfit, sans-serif',
                      borderRadius: '20px'
                    }}
                  >
                    Client {filterFieldCategories.client && '✓'}
                  </button>
                  <button
                    onClick={() => setFilterFieldCategories({ ...filterFieldCategories, process: !filterFieldCategories.process })}
                    className="px-4 py-2 rounded-full border text-sm font-medium transition-all"
                    style={{
                      backgroundColor: filterFieldCategories.process ? '#E8F0FE' : 'white',
                      borderColor: filterFieldCategories.process ? 'var(--link-alt)' : '#E2E8F0',
                      color: filterFieldCategories.process ? 'var(--link-alt)' : '#6B7280',
                      fontFamily: 'Outfit, sans-serif',
                      borderRadius: '20px'
                    }}
                  >
                    Process {filterFieldCategories.process && '✓'}
                  </button>
                  <button
                    onClick={() => setFilterFieldCategories({ ...filterFieldCategories, activity: !filterFieldCategories.activity })}
                    className="px-4 py-2 rounded-full border text-sm font-medium transition-all"
                    style={{
                      backgroundColor: filterFieldCategories.activity ? '#E8F0FE' : 'white',
                      borderColor: filterFieldCategories.activity ? 'var(--link-alt)' : '#E2E8F0',
                      color: filterFieldCategories.activity ? 'var(--link-alt)' : '#6B7280',
                      fontFamily: 'Outfit, sans-serif',
                      borderRadius: '20px'
                    }}
                  >
                    Activity {filterFieldCategories.activity && '✓'}
                  </button>
                </div>

                {/* Scrollable Content */}
                <div className="flex-1 overflow-y-auto px-6 pb-4">
                  {/* CLIENT INFO Section */}
                  <div style={{ marginTop: '16px' }}>
                    <h3 className="uppercase font-semibold mb-3" style={{ color: 'var(--fg-subtle-alt3)', fontFamily: 'Outfit, sans-serif', fontSize: '11px', letterSpacing: '0.08em' }}>
                      CLIENT INFO
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {clientInfoFieldsList
                        .filter(field => field.toLowerCase().includes(fieldSearchQuery.toLowerCase()))
                        .map((field) => (
                          <label
                            key={field}
                            className="flex items-center p-2 hover:bg-primary-50 rounded cursor-pointer"
                            style={{ gap: '8px' }}
                          >
                            <input
                              type="checkbox"
                              checked={availableFilterFields.includes(field)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setAvailableFilterFields([...availableFilterFields, field]);
                                } else {
                                  setAvailableFilterFields(availableFilterFields.filter(f => f !== field));
                                }
                              }}
                              className="flex-shrink-0"
                              style={{ accentColor: 'var(--link-alt)', width: '16px', height: '16px', borderRadius: '3px' }}
                            />
                            <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: '14px', color: 'var(--fg-secondary-alt2)' }}>{field}</span>
                          </label>
                        ))}
                    </div>
                  </div>

                  {/* PROCESS & ACTIVITY Section */}
                  <div style={{ marginTop: '16px' }}>
                    <h3 className="uppercase font-semibold mb-3" style={{ color: 'var(--fg-subtle-alt3)', fontFamily: 'Outfit, sans-serif', fontSize: '11px', letterSpacing: '0.08em' }}>
                      PROCESS & ACTIVITY
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {['Process', 'Responsible', 'Created On']
                        .filter(field => field.toLowerCase().includes(fieldSearchQuery.toLowerCase()))
                        .map((field) => (
                          <label
                            key={field}
                            className="flex items-center p-2 hover:bg-primary-50 rounded cursor-pointer"
                            style={{ gap: '8px' }}
                          >
                            <input
                              type="checkbox"
                              checked={availableFilterFields.includes(field)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setAvailableFilterFields([...availableFilterFields, field]);
                                } else {
                                  setAvailableFilterFields(availableFilterFields.filter(f => f !== field));
                                }
                              }}
                              className="flex-shrink-0"
                              style={{ accentColor: 'var(--link-alt)', width: '16px', height: '16px', borderRadius: '3px' }}
                            />
                            <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: '14px', color: 'var(--fg-secondary-alt2)' }}>{field}</span>
                          </label>
                        ))}
                    </div>
                  </div>

                  {/* SMART TIME FILTERS Section */}
                  <div style={{ marginTop: '16px' }}>
                    <h3 className="uppercase font-semibold mb-3" style={{ color: 'var(--fg-subtle-alt3)', fontFamily: 'Outfit, sans-serif', fontSize: '11px', letterSpacing: '0.08em' }}>
                      SMART TIME FILTERS
                    </h3>
                    <div className="flex flex-col">
                      {[
                        'Last Contact: Today',
                        'Last Contact: Yesterday',
                        'Last Contact: Last 7 days',
                        'Last Contact: Last 30 days',
                        'Last Call: Last 24 hours',
                        'Last Call: Last 7 days',
                        'No activity in 7 days',
                        'No activity in 30 days',
                        'Created: Today',
                        'Created: This week',
                        'Created: This month',
                        'Overdue follow-up'
                      ]
                        .filter(field => field.toLowerCase().includes(fieldSearchQuery.toLowerCase()))
                        .map((field) => (
                          <label
                            key={field}
                            className="flex items-center p-2 hover:bg-primary-50 rounded cursor-pointer"
                            style={{ gap: '8px', height: '36px' }}
                          >
                            <input
                              type="checkbox"
                              checked={availableFilterFields.includes(field)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setAvailableFilterFields([...availableFilterFields, field]);
                                } else {
                                  setAvailableFilterFields(availableFilterFields.filter(f => f !== field));
                                }
                              }}
                              className="flex-shrink-0"
                              style={{ accentColor: 'var(--link-alt)', width: '16px', height: '16px', borderRadius: '3px' }}
                            />
                            <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: '14px', color: 'var(--fg-secondary-alt2)' }}>{field}</span>
                          </label>
                        ))}
                    </div>
                  </div>
                </div>

                {/* Footer Actions - Fixed */}
                <div className="flex items-center justify-between p-4 border-t" style={{ borderColor: 'var(--line)' }}>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={availableFilterFields.length > 0 && availableFilterFields.length === allFilterFields.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setAvailableFilterFields(allFilterFields);
                        } else {
                          setAvailableFilterFields([]);
                        }
                      }}
                      className="w-4 h-4"
                      style={{ accentColor: 'var(--link-alt)' }}
                    />
                    <span className="text-sm text-muted-foreground" style={{ fontFamily: 'Outfit, sans-serif' }}>select all</span>
                  </label>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        setAvailableFilterFields(['Name', 'Status', 'Process', 'Responsible', 'Last Contact']);
                        setActiveFilterFields(['Name', 'Status', 'Process', 'Responsible', 'Last Contact']);
                        toast.info('Reset to default fields');
                      }}
                      className="text-sm hover:underline"
                      style={{ color: 'var(--fg-muted-alt4)', fontFamily: 'Outfit, sans-serif' }}
                    >
                      ↺ default
                    </button>

                    <Button
                      variant="outline"
                      onClick={() => setShowFilterFieldSettings(false)}
                      style={{ fontFamily: 'Outfit, sans-serif' }}
                    >
                      CANCEL
                    </Button>

                    <Button
                      variant="primary"
                      onClick={() => {
                        // Add smart time filters as tags immediately
                        const smartTimeFilters = availableFilterFields.filter(f =>
                          f.includes('Last Contact:') || f.includes('Last Call:') ||
                          f.includes('No activity') || f.includes('Created:') || f.includes('Overdue')
                        );

                        if (smartTimeFilters.length > 0) {
                          const newFilters = [...activeFilters];
                          smartTimeFilters.forEach(filter => {
                            if (!newFilters.find(f => f.label === filter)) {
                              newFilters.push({ field: filter.toLowerCase().replace(/[^a-z0-9]/g, '_'), label: filter, values: ['Active'] });
                            }
                          });
                          setActiveFilters(newFilters);
                        }

                        // Add other fields to filter panel dropdowns
                        const regularFields = availableFilterFields.filter(f =>
                          !f.includes('Last Contact:') && !f.includes('Last Call:') &&
                          !f.includes('No activity') && !f.includes('Created:') && !f.includes('Overdue')
                        );
                        setActiveFilterFields(regularFields);
                        setShowFilterFieldSettings(false);
                        toast.success('Filter fields updated');
                      }}
                      style={{ backgroundColor: 'var(--link-alt)', height: '40px', borderRadius: '6px', fontFamily: 'Outfit, sans-serif' }}
                    >
                      APPLY
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <Outlet />

      <HowItWorksModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How Clients Works"
        summary="Clients is your contact database. Store details, track communication history, and move contacts through processes — all from one place."
        bullets={[
          "Add clients manually or import via CSV",
          "Assign contacts to processes and stages",
          "Filter and search across all fields",
          "Click any client to open their full profile",
        ]}
        guideUrl="/guide/clients"
      />

      {showProcessDetailDrawer && selectedProcessLogForDrawer && (
        <ProcessDetailDrawer
          isOpen={showProcessDetailDrawer}
          onClose={() => setShowProcessDetailDrawer(false)}
          log={selectedProcessLogForDrawer}
          client={selectedClientForProfile || undefined}
          activeTab={processDrawerTab}
          onTabChange={setProcessDrawerTab}
          stageIdx={1}
          onStageChange={(newIdx) => {
            toast.success(`Stage updated to Stage ${newIdx}`);
          }}
          visibleFieldKeys={["client_name", "phone", "email", "source", "responsible", "created_at"]}
          onVisibleFieldKeysChange={() => {}}
          editedValues={{}}
          editingField={null}
          onStartEditingField={() => {}}
          onFieldSave={(key, val) => {
            if (selectedClientForProfile) {
              setClients(prev => prev.map(c => c.id === selectedClientForProfile.id ? { ...c, [key]: val } : c));
            }
          }}
          showResponsibleDropdown={false}
          onToggleResponsibleDropdown={() => {}}
          onOpenTeamMember={() => {}}
          isTeamMemberDrawerOpen={false}
          fieldManagerOpen={false}
          fieldManagerMode="select"
          onOpenFieldManager={() => {}}
          onCloseFieldManager={() => {}}
          teamMembersData={[]}
          dealFields={allRegistryProcessFields}
          historyFilters={processHistoryFilters}
          onHistoryFiltersChange={(patch) => setProcessHistoryFilters(prev => ({ ...prev, ...patch }))}
        />
      )}

      {/* Ambient AI Scribe Consultation Drawer */}
      <NewConsultationDrawer
        isOpen={showScribeModal}
        onClose={() => setShowScribeModal(false)}
        initialEntityType="client"
        zIndex={600}
        onSessionCreated={(session) => {
          setShowScribeModal(false);
          toast.success(`AI Scribe consultation saved for ${session.clientName || "Client"}!`);
        }}
      />

      {/* ── Add Category Modal ── */}
      {isAddCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/40 backdrop-blur-[2px]">
          <div className="bg-surface rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-border animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-bold text-foreground" style={{ fontFamily: "Outfit, sans-serif" }}>
                Add Contact Category
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsAddCategoryModalOpen(false);
                  setNewCategoryName("");
                }}
                className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
              Create a custom contact category (e.g. Partner, Distributor, Contractor) to segment your contacts.
            </p>
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="e.g. Partner, Contractor..."
              className="w-full px-3 py-2 border border-input rounded-lg text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-foreground bg-input-background"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && newCategoryName.trim()) {
                  const cat = newCategoryName.trim();
                  addContactCategory(cat);
                  setActiveCategoryMode(cat.toLowerCase());
                  setIsAddCategoryModalOpen(false);
                  setNewCategoryName("");
                  toast.success(`Category "${cat}" added successfully`);
                }
              }}
            />
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => {
                  setIsAddCategoryModalOpen(false);
                  setNewCategoryName("");
                }}
                className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newCategoryName.trim()) return;
                  const cat = newCategoryName.trim();
                  addContactCategory(cat);
                  setActiveCategoryMode(cat.toLowerCase());
                  setIsAddCategoryModalOpen(false);
                  setNewCategoryName("");
                  toast.success(`Category "${cat}" added successfully`);
                }}
                disabled={!newCategoryName.trim()}
                className="px-4 py-2 text-xs font-semibold text-primary-foreground bg-primary hover:bg-primary/90 disabled:opacity-50 rounded-lg transition-colors shadow-sm cursor-pointer"
              >
                Add Category
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Phone Number Confirmation Modal */}
      <DuplicatePhoneModal
        isOpen={showDuplicatePhoneModal}
        matches={duplicatePhoneMatches}
        relation={primaryPhoneRelation}
        onRelationChange={setPrimaryPhoneRelation}
        onClose={() => setShowDuplicatePhoneModal(false)}
        onConfirmAddNew={() => handleAddClient(true)}
      />

      <ShareFormDrawer
        target={
          shareContactsChannel
            ? {
                id: 0,
                name: `${selectedRows.size} Selected Contact${selectedRows.size === 1 ? "" : "s"}`,
                kind: "form",
                status: "live",
              }
            : null
        }
        onClose={() => setShareContactsChannel(null)}
        headerLabel="SHARE MESSAGE"
        hideLinkSection={true}
        lockChannel={true}
        initialChannel={shareContactsChannel || "whatsapp"}
        initialClients={clients
          .filter((c) => selectedRows.has(c.id))
          .map((c) => ({
            id: c.id,
            name: c.name,
            email: c.email || "",
            phone: c.phone || "",
          }))}
      />
    </>
  );
}
