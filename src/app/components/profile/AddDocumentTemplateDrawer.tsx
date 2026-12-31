import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  UploadCloud, FileText, CheckCircle2, Settings, AlertCircle, Loader2,
  LayoutTemplate, Layers, ChevronDown, ChevronRight, Check, Users, Hash, X, Search, Plus,
  Sparkles, RotateCcw, Code, Eye, Folder, Tag, Info, HelpCircle,
  User, Zap, Calendar, Receipt, SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import mammoth from "mammoth";
import {
  DocumentTemplate,
  DocumentTemplateFieldMapping,
  saveDocumentTemplate,
  extractTemplateFields,
  getStoredTemplateCategories,
  saveTemplateCategory,
  DOCUMENT_CATEGORIES_EVENT,
  TemplateEntity,
  ScopingRule,
} from "../../../lib/documentTemplatesStore";
import { AdminScopingRulesEditor } from "../../pages/admin/components/AdminScopingRulesEditor";
import { AdminControlAccordion } from "../../pages/admin/components/AdminControlAccordion";
import { useAbdm } from "../../../lib/abdm/useAbdm";
import {
  ABDM_RECORD_TYPES,
  findOwnerRecordType,
  getAbdmRecordTypeMapping,
  saveAbdmRecordTypeMapping,
  setTemplateAbdmRecordType,
  type AbdmRecordType,
} from "../../../lib/abdm/recordTypesMapping";
import { isFieldMatchingOrg } from "../../context/FieldRegistryContext";
import { CreateFieldModal } from "../help/FieldManager";
import {
  useFieldRegistry,
  FieldModule,
  ALL_MODULES,
  MODULE_NOUN,
} from "../../context/FieldRegistryContext";
import DrawerShell from "../ui/DrawerShell";

interface AddDocumentTemplateDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onTemplateCreated?: (template: DocumentTemplate) => void;
  initialTemplate?: DocumentTemplate | null;
  isAdminMode?: boolean;
}

const SYSTEM_FIELDS_BY_MODULE = [
  {
    module: "CLIENTS",
    fields: [
      { key: "name", label: "Client Full Name" },
      { key: "id", label: "Client ID / Patient ID" },
      { key: "age", label: "Age" },
      { key: "gender", label: "Gender" },
      { key: "document_number", label: "Voucher / Document Number" },
      { key: "status", label: "Client Status" },
      { key: "email", label: "Email Address" },
      { key: "phone", label: "Phone Number" },
      { key: "location", label: "Location / Address" },
      { key: "companyName", label: "Company Name" },
      { key: "jobPosition", label: "Job Position / Title" },
      { key: "role", label: "Role / Job Title" },
      { key: "language", label: "Language" },
      { key: "country", label: "Country" },
      { key: "responsible", label: "Responsible Staff Member" },
      { key: "consent_signature", label: "Consent / E-Signature" },
      { key: "allergies", label: "Clinical Allergies" },
      { key: "medical_notes", label: "Medical / Clinical Notes" },
      { key: "emergency_contact", label: "Emergency Contact" },
      { key: "notes", label: "Client Notes" },
    ],
  },
  {
    module: "PROCESSES & DEALS",
    fields: [
      { key: "process_name", label: "Process Name" },
      { key: "stage", label: "Process Stage" },
      { key: "deal_value", label: "Deal Value" },
    ],
  },
  {
    module: "APPOINTMENTS",
    fields: [
      { key: "appointment_date", label: "Appointment Date" },
      { key: "appointment_time", label: "Appointment Time" },
      { key: "appointment_type", label: "Appointment Type" },
      { key: "provider", label: "Provider / Specialist" },
    ],
  },
  {
    module: "CALLS",
    fields: [
      { key: "call_duration", label: "Call Duration" },
      { key: "call_sentiment", label: "Call Sentiment" },
    ],
  },
  {
    module: "SERVICES & PRODUCTS",
    fields: [
      { key: "service_name", label: "Service Offered" },
      { key: "price", label: "Service Price" },
      { key: "tax_rate", label: "Tax Rate (%)" },
    ],
  },
  {
    module: "ORGANIZATIONS",
    fields: [
      { key: "org_name", label: "Organization Name" },
      { key: "tax_id", label: "Tax ID / Registration" },
      { key: "payment_terms", label: "Payment Terms" },
    ],
  },
  {
    module: "INVOICES & BILLING",
    fields: [
      { key: "invoice_number", label: "Invoice Number" },
      { key: "due_date", label: "Invoice Due Date" },
      { key: "total_amount", label: "Invoice Total Amount" },
      { key: "subtotal", label: "Subtotal" },
      { key: "tax_amount", label: "Tax Amount" },
      { key: "payment_status", label: "Payment Status" },
      { key: "items", label: "Itemized Charges & Services" },
    ],
  },
  {
    module: "SYSTEM METADATA",
    fields: [
      { key: "date", label: "Current Date / Submission Date" },
    ],
  },
];

const SYSTEM_FIELDS_OPTIONS = SYSTEM_FIELDS_BY_MODULE.flatMap((group) =>
  group.fields.map((f) => ({ key: f.key, label: f.label, module: group.module }))
);

const AVAILABLE_WEBFORMS = [
  {
    id: "wf-1",
    title: "Client Intake & Consent WebForm",
    category: "Consent forms",
    fields: ["client_name", "email", "phone", "location", "consent_signature", "date"],
    sampleText: `CLIENT INTAKE & CONSENT WEBFORM

Client Details:
Full Name: {client_name}
Email Address: {email}
Phone Number: {phone}
Address / Location: {location}
Submission Date: {date}

Consent & Authorization:
I hereby confirm that I have reviewed and agreed to the services and terms outlined.
Client Signature: {consent_signature}
Assigned Staff: {responsible}`,
  },
  {
    id: "wf-2",
    title: "KYC & Identity Verification WebForm",
    category: "General",
    fields: ["client_name", "email", "phone", "company_name", "job_position", "id_number", "date"],
    sampleText: `KYC & IDENTITY VERIFICATION WEBFORM

Identity Information:
Client Name: {client_name}
Email: {email}
Phone: {phone}
Company Name: {company_name}
Job Title: {job_position}
Verification Date: {date}

Verification Details:
Document Verified By Officer: {responsible}
Status: Verified`,
  },
  {
    id: "wf-3",
    title: "Medical History Intake WebForm",
    category: "Patient Intake form",
    fields: ["client_name", "phone", "allergies", "medical_notes", "emergency_contact", "date"],
    sampleText: `MEDICAL HISTORY INTAKE WEBFORM

Patient Info:
Name: {client_name}
Phone: {phone}
Intake Date: {date}

Clinical History:
Allergies: {allergies}
Medical Notes: {medical_notes}
Emergency Contact: {emergency_contact}
Attending Specialist: {responsible}`,
  },
  {
    id: "wf-4",
    title: "Financial Clearance WebForm",
    category: "Financial",
    fields: ["client_name", "email", "company_name", "tax_id", "payment_terms", "date"],
    sampleText: `FINANCIAL CLEARANCE WEBFORM

Billing & Financial Info:
Client Name: {client_name}
Company Name: {company_name}
Email: {email}
Tax ID / Registration: {tax_id}
Payment Terms: {payment_terms}
Clearance Date: {date}
Financial Officer: {responsible}`,
  },
];

const TEMPLATE_MODE_OPTIONS = [
  {
    id: "device",
    title: "Import Word Doc",
    icon: UploadCloud,
  },
  {
    id: "webforms",
    title: "Import WebForm",
    icon: Layers,
  },
  {
    id: "canvas",
    title: "Use Template Builder",
    icon: LayoutTemplate,
  },
];

// MappedFieldSelector custom popover component for table rows with expandable categories
function MappedFieldSelector({
  value,
  onChange,
  availableGroups,
}: {
  value: string;
  onChange: (newKey: string) => void;
  availableGroups?: typeof SYSTEM_FIELDS_BY_MODULE;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const groupsToDisplay = availableGroups || SYSTEM_FIELDS_BY_MODULE;

  // Find currently selected option definition
  const selectedOpt = SYSTEM_FIELDS_OPTIONS.find((o) => o.key === value) || {
    key: value,
    label: value,
    module: "CLIENTS",
  };

  // State to track which module category is expanded. Default to the category of current value.
  const [expandedCategory, setExpandedCategory] = useState<string | null>(selectedOpt.module || "CLIENTS");

  // Keep expanded category synced when value changes or popover opens
  useEffect(() => {
    if (isOpen && selectedOpt.module) {
      setExpandedCategory(selectedOpt.module);
    }
  }, [isOpen, selectedOpt.module]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2 bg-surface border border-line rounded-xl text-left hover:border-line-stronger focus:outline-none transition-all cursor-pointer shadow-2xs"
        style={{ fontFamily: "Outfit, sans-serif" }}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="text-xs font-bold text-fg truncate">
            {selectedOpt.label}
          </span>
          <span className="text-[11px] font-mono text-fg-subtle font-medium shrink-0">
            ({selectedOpt.key})
          </span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-fg-subtle shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div
            className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-2xl shadow-2xl z-50 overflow-hidden text-left p-1.5 animate-in fade-in-50 zoom-in-95 duration-100 max-h-72 overflow-y-auto"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <div className="space-y-1">
              {groupsToDisplay.map((group) => {
                const isExpanded = expandedCategory === group.module;
                const hasSelected = group.fields.some((f) => f.key === value);

                return (
                  <div key={group.module} className="border border-line-subtle rounded-xl overflow-hidden">
                    {/* Category Header Button */}
                    <button
                      type="button"
                      onClick={() => setExpandedCategory(isExpanded ? null : group.module)}
                      className={`w-full px-2.5 py-2 flex items-center justify-between text-left transition-colors cursor-pointer ${isExpanded
                          ? "bg-surface-muted text-fg font-bold"
                          : hasSelected
                            ? "bg-surface-subtle text-fg-soft font-semibold hover:bg-surface-muted/80"
                            : "bg-surface text-fg-tertiary hover:bg-surface-subtle"
                        }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold tracking-wider uppercase">
                          {group.module}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-fg-subtle transition-transform duration-150 ${isExpanded ? "rotate-180 text-fg-secondary" : ""
                          }`}
                      />
                    </button>

                    {/* Fields List (ONLY shown when category is selected / expanded) */}
                    {isExpanded && (
                      <div className="p-1 space-y-0.5 bg-surface-subtle/50 border-t border-line-subtle animate-in fade-in-50 duration-100">
                        {group.fields.map((opt) => {
                          const isSelected = value === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => {
                                onChange(opt.key);
                                setIsOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-all flex items-center justify-between group cursor-pointer ${isSelected
                                  ? "bg-emphasis-soft-alt text-fg-on-emphasis font-bold shadow-xs"
                                  : "hover:bg-surface-strong/60 text-fg-soft"
                                }`}
                            >
                              <span className={`text-xs font-semibold ${isSelected ? "text-fg-on-emphasis" : "text-fg"}`}>
                                {opt.label}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span className={`text-[11px] font-mono ${isSelected ? "text-fg-faint" : "text-fg-subtle group-hover:text-fg-tertiary"}`}>
                                  ({opt.key})
                                </span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-success-fg-400 shrink-0" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function FieldTooltip({ text }: { text: string }) {
  const [visible, setVisible] = React.useState(false);
  const [pos, setPos] = React.useState({ top: 0, left: 0 });
  const iconRef = React.useRef<HTMLSpanElement>(null);

  const handleEnter = () => {
    if (iconRef.current) {
      const rect = iconRef.current.getBoundingClientRect();
      setPos({
        top: rect.bottom + 8,
        left: rect.left + rect.width / 2,
      });
    }
    setVisible(true);
  };

  return (
    <span
      ref={iconRef}
      className="inline-flex items-center ml-1.5 align-middle cursor-pointer"
      onMouseEnter={handleEnter}
      onMouseLeave={() => setVisible(false)}
    >
      <Info className="w-3.5 h-3.5 text-fg-subtle hover:text-fg-secondary" />
      {visible && (
        <span
          className="fixed -translate-x-1/2 w-56 p-2.5 bg-emphasis text-fg-on-emphasis text-[11px] font-normal rounded-xl shadow-2xl pointer-events-none text-center font-outfit leading-snug whitespace-normal border border-emphasis-muted/80"
          style={{ top: pos.top, left: pos.left, zIndex: 999999 }}
        >
          {text}
        </span>
      )}
    </span>
  );
}

export default function AddDocumentTemplateDrawer({
  isOpen,
  onClose,
  onTemplateCreated,
  initialTemplate,
  isAdminMode = false,
}: AddDocumentTemplateDrawerProps) {
  // Mode Selection: "device" | "webforms" | "canvas"
  const [templateMode, setTemplateMode] = useState<"device" | "webforms" | "canvas">("device");
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);

  const [templateName, setTemplateName] = useState("");
  const [templateText, setTemplateText] = useState("");
  const [fileName, setFileName] = useState("");
  const [rawDocxBase64, setRawDocxBase64] = useState<string | undefined>(undefined);
  const [fieldMappings, setFieldMappings] = useState<DocumentTemplateFieldMapping[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  // Admin Scoping Rules (Entity availability is configured per scope rule)
  const [scopingRules, setScopingRules] = useState<ScopingRule[]>([]);

  // Derived selected entities across active scope rules
  const selectedEntities: TemplateEntity[] = useMemo(() => {
    if (!scopingRules || scopingRules.length === 0) {
      return ["client", "process", "appointment", "invoice"];
    }
    const allEnts = scopingRules.flatMap((r) =>
      r.entities && r.entities.length > 0
        ? (r.entities as TemplateEntity[])
        : (["client", "process", "appointment", "invoice"] as TemplateEntity[])
    );
    const unique = Array.from(new Set(allEnts));
    return unique.length > 0 ? unique : ["client", "process", "appointment", "invoice"];
  }, [scopingRules]);

  // Category state
  const [categories, setCategories] = useState<string[]>(getStoredTemplateCategories);
  const [category, setCategory] = useState<string>("General");
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [categorySearchQuery, setCategorySearchQuery] = useState("");
  const abdmState = useAbdm();
  const [linkWithAbha, setLinkWithAbha] = useState(false);
  const [abhaRecordType, setAbhaRecordType] = useState<AbdmRecordType>("Prescription");

  useEffect(() => {
    const handleCatUpdate = () => setCategories(getStoredTemplateCategories());
    window.addEventListener(DOCUMENT_CATEGORIES_EVENT, handleCatUpdate);
    return () => window.removeEventListener(DOCUMENT_CATEGORIES_EVENT, handleCatUpdate);
  }, []);

  // Initialize or reset when opened
  useEffect(() => {
    if (isOpen) {
      if (initialTemplate) {
        setTemplateName(initialTemplate.name || "");
        setCategory(initialTemplate.category || "General");
        setTemplateText(initialTemplate.templateText || "");
        setFileName(initialTemplate.fileName || "");
        setRawDocxBase64(initialTemplate.rawDocxBase64);
        setFieldMappings(initialTemplate.fieldMappings || []);
        const rules = (initialTemplate.scopingRules || []).map((r) => ({
          ...r,
          entities: r.entities || initialTemplate.entities || ["client", "process", "appointment", "invoice"],
        }));
        setScopingRules(rules);
        const mapped = findOwnerRecordType(
          getAbdmRecordTypeMapping(abdmState.orgId),
          `doc:${initialTemplate.id}`
        );
        setLinkWithAbha(Boolean(mapped));
        setAbhaRecordType(mapped || "Prescription");
      } else {
        setTemplateName("");
        setCategory("General");
        setTemplateText("");
        setFileName("");
        setRawDocxBase64(undefined);
        setFieldMappings([]);
        setScopingRules([]);
        setLinkWithAbha(false);
        setAbhaRecordType("Prescription");
      }
    }
  }, [isOpen, initialTemplate, abdmState.orgId]);

  // Webform selection state
  const [selectedWebFormId, setSelectedWebFormId] = useState<string>("");
  const [webformDropdownOpen, setWebformDropdownOpen] = useState(false);

  // Select Fields Dropdown Popover State (Form Builder style)
  const [fieldDropdownOpen, setFieldDropdownOpen] = useState(false);
  const [fieldSearchQuery, setFieldSearchQuery] = useState("");
  const [selectedFieldsForDropdown, setSelectedFieldsForDropdown] = useState<string[]>([]);
  const [collapsedDropdownSections, setCollapsedDropdownSections] = useState<Record<string, boolean>>({});
  const [createFieldModalOpenFor, setCreateFieldModalOpenFor] = useState<FieldModule | null>(null);

  const { getAllFields } = useFieldRegistry();

  // Compile fields grouped by module based on selected entities & scope rule
  const targetModules: Exclude<FieldModule, "deal">[] = useMemo(() => {
    const modules: Exclude<FieldModule, "deal">[] = [];
    if (selectedEntities.includes("client")) modules.push("client");
    if (selectedEntities.includes("process")) modules.push("process");
    if (selectedEntities.includes("appointment")) modules.push("appointment");
    if (selectedEntities.includes("invoice")) {
      modules.push("service");
    }
    // If none selected, default to ALL_MODULES
    if (modules.length === 0) return ALL_MODULES;
    return modules;
  }, [selectedEntities]);

  const groupedFieldsList = useMemo(() => {
    return targetModules.map((module) => {
      let fields = getAllFields(module);
      // Filter custom fields by active scope rules if configured
      if (scopingRules && scopingRules.length > 0) {
        const firstRule = scopingRules[0];
        const scopeOrg = {
          industryCategory: firstRule.industryCategory,
          industry: firstRule.industries?.[0],
          location: firstRule.locations?.[0],
        };
        fields = fields.filter((f) => f.source !== "custom" || isFieldMatchingOrg(f, scopeOrg));
      }
      const filtered = fields.filter((f) =>
        f.label.toLowerCase().includes(fieldSearchQuery.toLowerCase()) ||
        f.key.toLowerCase().includes(fieldSearchQuery.toLowerCase())
      );
      return {
        module,
        label: MODULE_NOUN[module]?.plural.toUpperCase() || module.toUpperCase(),
        fields: filtered,
      };
    }).filter((g) => g.fields.length > 0);
  }, [targetModules, getAllFields, scopingRules, fieldSearchQuery]);

  const filteredSystemFieldsOptions = useMemo(() => {
    return SYSTEM_FIELDS_BY_MODULE.filter((group) => {
      if (group.module === "SYSTEM METADATA") return true;
      if (selectedEntities.includes("client") && group.module === "CLIENTS") return true;
      if (selectedEntities.includes("process") && group.module === "PROCESSES & DEALS") return true;
      if (selectedEntities.includes("appointment") && group.module === "APPOINTMENTS") return true;
      if (selectedEntities.includes("invoice") && (group.module === "INVOICES & BILLING" || group.module === "SERVICES & PRODUCTS")) return true;
      return false;
    }).flatMap((group) =>
      group.fields.map((f) => ({ key: f.key, label: f.label, module: group.module }))
    );
  }, [selectedEntities]);

  const totalFilteredCount = groupedFieldsList.reduce((acc, curr) => acc + curr.fields.length, 0);

  const toggleDropdownSection = (module: string) => {
    setCollapsedDropdownSections((prev) => ({
      ...prev,
      [module]: !prev[module],
    }));
  };

  // Template Builder Tab State: HTML vs Preview
  const [editorTab, setEditorTab] = useState<"html" | "preview">("html");
  const previewEditableRef = useRef<HTMLDivElement>(null);

  // Keep preview container in sync when switching tabs or external updates
  useEffect(() => {
    if (editorTab === "preview" && previewEditableRef.current) {
      if (previewEditableRef.current.innerHTML !== templateText) {
        previewEditableRef.current.innerHTML = templateText || "";
      }
    }
  }, [editorTab, templateText]);

  const handleApplyDropdownFields = () => {
    if (selectedFieldsForDropdown.length === 0) {
      setFieldDropdownOpen(false);
      return;
    }
    const variablesText = selectedFieldsForDropdown.map((k) => `{${k}}`).join(" ");
    setTemplateText((prev) => {
      const updated = prev ? `${prev} ${variablesText}` : variablesText;
      if (previewEditableRef.current && editorTab === "preview") {
        previewEditableRef.current.innerHTML = updated;
      }
      return updated;
    });
    toast.success(`Inserted ${selectedFieldsForDropdown.length} field placeholder${selectedFieldsForDropdown.length !== 1 ? "s" : ""}!`);
    setSelectedFieldsForDropdown([]);
    setFieldDropdownOpen(false);
  };

  // Advance Settings state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [usersSectionOpen, setUsersSectionOpen] = useState(false);
  const [autoNumberDrawerOpen, setAutoNumberDrawerOpen] = useState(false);

  // Template Users Settings
  const AVAILABLE_TEAM_ROLES = [
    "Admin", "Doctor", "Nurse", "Receptionist", "Finance Officer", "Case Manager", "All Staff"
  ];
  const [templateUsers, setTemplateUsers] = useState<string[]>(["All Staff"]);
  const [usersDropdownOpen, setUsersDropdownOpen] = useState(false);

  // Auto-Numbering Settings
  const NUMBER_FORMAT_TOKENS = [
    { id: "NUMBER", label: "Number", token: "{NUMBER}" },
    { id: "YEAR", label: "Year (YYYY)", token: "{YEAR}" },
    { id: "MONTH", label: "Month (MM)", token: "{MONTH}" },
    { id: "DAY", label: "Day (DD)", token: "{DAY}" },
    { id: "PREFIX", label: "Prefix (DOC)", token: "{PREFIX}" },
    { id: "CLIENT_ID", label: "Client ID", token: "{CLIENT_ID}" },
    { id: "COMPANY_ID", label: "Company ID", token: "{COMPANY_ID}" },
    { id: "RANDOM", label: "Random (4-digit)", token: "{RANDOM}" },
  ];
  const [numberFormat, setNumberFormat] = useState("DOC-{YEAR}-{NUMBER}");
  const [startNumber, setStartNumber] = useState("1");
  const [incrementBy, setIncrementBy] = useState("1");
  const [numberLength, setNumberLength] = useState("4");
  const [paddingChar, setPaddingChar] = useState("0");
  const [activityPeriod, setActivityPeriod] = useState("Continuously");
  const [crossCompany, setCrossCompany] = useState(false);

  const getSimulatedNumber = (format: string, start: string, len: string, pad: string) => {
    const numVal = parseInt(start, 10) || 1;
    const lengthVal = parseInt(len, 10) || 0;
    const padChar = pad || "0";
    const paddedNum = lengthVal > 0 ? String(numVal).padStart(lengthVal, padChar) : String(numVal);

    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    const fmt = format || "DOC-{YEAR}-{NUMBER}";

    return fmt
      .replace(/\{NUMBER\}/gi, paddedNum)
      .replace(/\{YEAR\}/gi, year)
      .replace(/\{MONTH\}/gi, month)
      .replace(/\{DAY\}/gi, day)
      .replace(/\{RANDOM\}/gi, "8429")
      .replace(/\{PREFIX\}/gi, "DOC")
      .replace(/\{ID\}/gi, "104")
      .replace(/\{COMPANY_ID\}/gi, "ORG")
      .replace(/\{CLIENT_ID\}/gi, "CL-902");
  };

  const handleInsertToken = (tokenStr: string) => {
    setNumberFormat((prev) => {
      if (!prev) return tokenStr;
      if (prev.endsWith("-") || prev.endsWith("_") || prev.endsWith("/")) {
        return `${prev}${tokenStr}`;
      }
      return `${prev}-${tokenStr}`;
    });
  };

  const toggleTemplateUser = (role: string) => {
    setTemplateUsers((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  // Extract fields automatically whenever templateText changes
  useEffect(() => {
    const extracted = extractTemplateFields(templateText);
    setFieldMappings((prev) => {
      return extracted.map((field) => {
        const existing = prev.find((p) => p.templateField === field);
        if (existing) return existing;

        const lower = field.toLowerCase().replace(/[^a-z0-9]/g, "");
        let defaultKey = "name";
        let defaultLabel = "Client Full Name";

        if (lower.includes("email") || lower.includes("mail")) {
          defaultKey = "email"; defaultLabel = "Email Address";
        } else if (lower.includes("phone") || lower.includes("mobile") || lower.includes("contact")) {
          defaultKey = "phone"; defaultLabel = "Phone Number";
        } else if (lower.includes("company") || lower.includes("org")) {
          defaultKey = "companyName"; defaultLabel = "Company Name";
        } else if (lower.includes("title") || lower.includes("position") || lower.includes("role")) {
          defaultKey = "jobPosition"; defaultLabel = "Job Position / Title";
        } else if (lower.includes("address") || lower.includes("location") || lower.includes("city") || lower.includes("delivery") || lower === "companyrequisitedeliveryaddresstext") {
          defaultKey = "location"; defaultLabel = "Location / Address";
        } else if (lower.includes("responsible") || lower.includes("agent") || lower.includes("officer") || lower.includes("doctor") || lower.includes("provider") || lower.includes("physician")) {
          defaultKey = "responsible"; defaultLabel = "Responsible Staff Member";
        } else if (lower.includes("status")) {
          defaultKey = "status"; defaultLabel = "Client Status";
        } else if (lower.includes("date") || lower.includes("time") || lower.includes("bill")) {
          defaultKey = "date"; defaultLabel = "Current Date";
        } else if (lower.includes("voucher") || lower.includes("docnum") || lower.includes("documentnumber") || lower.includes("invoicenum") || lower.includes("number")) {
          defaultKey = "document_number"; defaultLabel = "Voucher / Document Number";
        } else if (lower.includes("age")) {
          defaultKey = "age"; defaultLabel = "Age";
        } else if (lower.includes("gender") || lower.includes("sex")) {
          defaultKey = "gender"; defaultLabel = "Gender";
        } else if (lower.includes("id") || lower.includes("patientid") || lower.includes("companyid") || lower === "pcompanyid") {
          defaultKey = "id"; defaultLabel = "Client ID / Patient ID";
        }

        return {
          templateField: field,
          mappedFieldKey: defaultKey,
          label: defaultLabel,
        };
      });
    });
  }, [templateText]);

  if (!isOpen) return null;

  // File upload from device handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setFileError(null);
    if (!templateName) {
      setTemplateName(file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " "));
    }

    const isDocx = file.name.endsWith(".docx") || file.name.endsWith(".doc");

    if (isDocx) {
      setIsExtracting(true);

      // 1. Read as Data URL to store 100% authentic base64 of the original Word file
      const dataUrlReader = new FileReader();
      dataUrlReader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        if (dataUrl) {
          setRawDocxBase64(dataUrl);
        }
      };
      dataUrlReader.readAsDataURL(file);

      // 2. Read as ArrayBuffer for Mammoth HTML and field extraction
      const arrayBufferReader = new FileReader();
      arrayBufferReader.onload = async (evt) => {
        try {
          const arrayBuffer = evt.target?.result as ArrayBuffer;

          // Extract rich HTML to preserve tables, grid layouts, bold text, headings, and lists
          const htmlResult = await mammoth.convertToHtml({ arrayBuffer });
          let extractedContent = htmlResult.value;

          // Fallback to raw text if HTML is empty
          if (!extractedContent || !extractedContent.trim()) {
            const rawResult = await mammoth.extractRawText({ arrayBuffer });
            extractedContent = rawResult.value;
          }

          if (!extractedContent || !extractedContent.trim()) {
            setFileError("Word document contains no extractable content.");
            toast.error("Word document contains no content.");
          } else {
            setTemplateText(extractedContent);
            toast.success(`Imported document layout from "${file.name}"!`);
          }
        } catch (err) {
          console.error("Mammoth extraction error:", err);
          setFileError("Failed to extract content from Word document.");
          toast.error("Failed to parse Word document.");
        } finally {
          setIsExtracting(false);
        }
      };
      arrayBufferReader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target?.result as string;
        if (text) {
          setTemplateText(text);
          toast.success(`Loaded content from "${file.name}"!`);
        }
      };
      reader.readAsText(file);
    }
  };

  // Webform import handler
  const handleSelectWebform = (wfId: string) => {
    setSelectedWebFormId(wfId);
    const wf = AVAILABLE_WEBFORMS.find((w) => w.id === wfId);
    if (wf) {
      setTemplateText(wf.sampleText);
      if (!templateName) setTemplateName(wf.title);
      toast.success(`Loaded template content from "${wf.title}"!`);
    }
  };

  // Insert Rich Content Helpers into Canvas
  const insertCanvasElement = (snippet: string) => {
    setTemplateText((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
  };

  const handleMappingChange = (field: string, newMappedKey: string) => {
    const option = SYSTEM_FIELDS_OPTIONS.find((o) => o.key === newMappedKey);
    setFieldMappings((prev) =>
      prev.map((m) =>
        m.templateField === field
          ? {
            ...m,
            mappedFieldKey: newMappedKey,
            label: option ? option.label : newMappedKey,
          }
          : m
      )
    );
  };

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!templateName.trim()) {
      toast.error("Please enter a template name");
      return;
    }
    if (!templateText.trim()) {
      toast.error("Please enter template content or import a document");
      return;
    }

    const effectiveCategory =
      abdmState.on && linkWithAbha ? abhaRecordType : category.trim() || "General";

    const extracted = extractTemplateFields(templateText);
    const newTemplate: DocumentTemplate = {
      id: initialTemplate?.id || `tpl-${Date.now()}`,
      name: templateName.trim(),
      category: effectiveCategory,
      fileName: fileName || `${templateName.trim().toLowerCase().replace(/\s+/g, "_")}.docx`,
      templateText: templateText.trim(),
      extractedFields: extracted,
      fieldMappings,
      rawDocxBase64,
      createdAt: initialTemplate?.createdAt || new Date().toISOString().replace("T", " ").substring(0, 16),
      createdBy: initialTemplate?.createdBy || "Admin User",
      entities: selectedEntities.length > 0 ? selectedEntities : ["client"],
      scopingRules,
    };

    saveDocumentTemplate(newTemplate);
    if (abdmState.on) {
      const currentMapping = getAbdmRecordTypeMapping(abdmState.orgId);
      const nextMapping = setTemplateAbdmRecordType(
        currentMapping,
        `doc:${newTemplate.id}`,
        linkWithAbha ? abhaRecordType : null
      );
      saveAbdmRecordTypeMapping(abdmState.orgId, nextMapping);
    }
    toast.success(`Document Template "${newTemplate.name}" saved!`);
    if (onTemplateCreated) onTemplateCreated(newTemplate);
    onClose();
  };

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title="Add Document Template"
        icon={<FileText className="w-5 h-5 text-fg-secondary" />}
        width="max-w-3xl"
        zIndex={700}
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-line rounded-lg text-sm font-medium text-fg-tertiary hover:bg-surface-muted transition-colors"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSave()}
              className="flex items-center gap-1.5 px-4 py-2 bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis rounded-lg text-sm font-medium transition-colors shadow-xs cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save Template</span>
            </button>
          </>
        }
      >
        <div className="space-y-6">
          {/* Template Name */}
          <div>
            <div className="flex items-center gap-1 mb-1">
              <label className="block text-xs font-semibold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                Template Name *
              </label>
              <FieldTooltip text="Enter the official display name for this document template" />
            </div>
            <input
              type="text"
              required
              placeholder="e.g. Patient Onboarding Agreement"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              className="w-full px-3 py-2.5 border border-line rounded-lg text-sm focus:outline-none focus:border-line-max"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            />
          </div>

          {/* Admin Control (Scope Rules & Permissions) - Only visible in Admin Mode */}
          {isAdminMode && (
            <AdminControlAccordion
              scopingRules={scopingRules}
              onScopingRulesChange={setScopingRules}
              allowEntities={true}
              defaultAdminControlOpen={true}
              defaultScopeOpen={true}
              defaultPermissionsOpen={false}
              scopeTooltip="Define entity availability and restrict visibility by tenant industry category, industries, and locations."
              permissionsTooltip="Configure what tenant users are permitted to do with this document template."
            />
          )}

          {/* Assign Category Section */}
          <div>
            <div className="flex items-center gap-1 mb-1">
              <label className="block text-xs font-semibold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                Assign Category *
              </label>
              <FieldTooltip text="Select or type a custom category to group this template (e.g. Prescription, Session Notes, Consent forms, Patient Intake form)" />
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setCategoryDropdownOpen((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2 bg-surface border border-line rounded-xl text-left hover:border-line-stronger focus:outline-none transition-all cursor-pointer shadow-2xs"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <span className="text-xs font-bold text-fg">{category || "Select Category"}</span>
                <ChevronDown className={`w-4 h-4 text-fg-subtle transition-transform ${categoryDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {/* Custom Popover Dropdown Menu for Categories */}
              {categoryDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setCategoryDropdownOpen(false)} />
                  <div
                    className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-2xl shadow-2xl z-50 overflow-hidden p-1.5 animate-in fade-in-50 zoom-in-95 duration-100"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <div className="relative mb-1">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-fg-subtle" />
                      <input
                        type="text"
                        placeholder="Search or enter category name..."
                        value={categorySearchQuery}
                        onChange={(e) => setCategorySearchQuery(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 border border-line rounded-lg text-xs focus:outline-none focus:border-line-max"
                        autoFocus
                      />
                    </div>

                    <div className="max-h-52 overflow-y-auto space-y-0.5">
                      {categories
                        .filter((c) => c.toLowerCase().includes(categorySearchQuery.toLowerCase()))
                        .map((cat) => {
                          const isSelected = category.toLowerCase() === cat.toLowerCase();
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setCategory(cat);
                                setCategoryDropdownOpen(false);
                                setCategorySearchQuery("");
                              }}
                              className={`w-full text-left px-3 py-2 rounded-lg transition-all flex items-center justify-between group cursor-pointer ${
                                isSelected
                                  ? "bg-emphasis-soft-alt text-fg-on-emphasis font-bold shadow-xs"
                                  : "hover:bg-surface-muted text-fg-soft"
                              }`}
                            >
                              <span className={`text-xs ${isSelected ? "text-fg-on-emphasis font-bold" : "text-fg-soft font-medium"}`}>
                                {cat}
                              </span>
                              {isSelected && <Check className="w-4 h-4 text-success-fg-400 shrink-0" />}
                            </button>
                          );
                        })}

                      {/* If search query does not match any existing category, show + Add custom category */}
                      {categorySearchQuery.trim().length > 0 &&
                        !categories.some((c) => c.toLowerCase() === categorySearchQuery.trim().toLowerCase()) && (
                          <button
                            type="button"
                            onClick={() => {
                              const newCat = categorySearchQuery.trim();
                              if (newCat) {
                                saveTemplateCategory(newCat);
                                setCategory(newCat);
                                setCategorySearchQuery("");
                                setCategoryDropdownOpen(false);
                                toast.success(`Category "${newCat}" added!`);
                              }
                            }}
                            className="w-full text-left px-3 py-2 rounded-lg bg-surface-subtle hover:bg-surface-muted border border-dashed border-line-strong text-fg transition-all flex items-center gap-2 cursor-pointer mt-1"
                          >
                            <Plus className="w-3.5 h-3.5 text-fg-secondary" />
                            <span className="text-xs font-bold text-fg">
                              + Add "{categorySearchQuery.trim()}"
                            </span>
                          </button>
                        )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Custom Modern Dropdown for Template Source & Method */}
          <div>
            <div className="flex items-center gap-1 mb-1.5">
              <label className="block text-xs font-semibold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                Choose Template Source & Method
              </label>
              <FieldTooltip text="Choose how to create this template: Upload a Word doc, import a WebForm structure, or build using Canvas" />
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setModeDropdownOpen((v) => !v)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 bg-surface border border-line rounded-xl text-left hover:border-line-stronger focus:outline-none transition-all cursor-pointer shadow-2xs"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {(() => {
                  const currentOpt = TEMPLATE_MODE_OPTIONS.find((o) => o.id === templateMode) || TEMPLATE_MODE_OPTIONS[0];
                  const IconComp = currentOpt.icon;
                  return (
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg bg-surface-muted border border-line flex items-center justify-center shrink-0 text-fg-soft">
                        <IconComp className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs font-bold text-fg">{currentOpt.title}</span>
                    </div>
                  );
                })()}
                <ChevronDown className={`w-4 h-4 text-fg-subtle transition-transform ${modeDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {/* Custom Popover Dropdown Menu */}
              {modeDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setModeDropdownOpen(false)} />
                  <div
                    className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-2xl shadow-2xl z-50 overflow-hidden p-1.5 animate-in fade-in-50 zoom-in-95 duration-100"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <div className="space-y-1">
                      {TEMPLATE_MODE_OPTIONS.map((opt) => {
                        const IconComp = opt.icon;
                        const isSelected = templateMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setTemplateMode(opt.id as any);
                              setModeDropdownOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-center justify-between group cursor-pointer ${isSelected
                                ? "bg-emphasis text-fg-on-emphasis font-bold shadow-xs"
                                : "hover:bg-surface-muted text-fg-soft"
                              }`}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isSelected ? "bg-emphasis-soft text-fg-on-emphasis" : "bg-surface-muted text-fg-secondary group-hover:bg-surface"
                                  }`}
                              >
                                <IconComp className="w-3.5 h-3.5" />
                              </div>
                              <span className={`text-xs font-bold ${isSelected ? "text-fg-on-emphasis" : "text-fg"}`}>{opt.title}</span>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-success-fg-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* MODE 1: DEVICE UPLOAD (ONLY shown when templateMode === 'device') */}
          {templateMode === "device" && (
            <div>
              <div className="flex items-center gap-1 mb-1">
                <label className="block text-xs font-semibold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Upload Word / Text Document (.docx / .txt)
                </label>
                <FieldTooltip text="Upload .docx or .txt files. Placeholders like {client_name} are auto-extracted into fillable fields" />
              </div>
              <label className="p-5 border-2 border-dashed border-line hover:border-line-stronger rounded-xl bg-surface-subtle/60 hover:bg-surface-muted/50 flex flex-col items-center justify-center cursor-pointer transition-colors">
                {isExtracting ? (
                  <div className="flex flex-col items-center py-2 text-fg-secondary">
                    <Loader2 className="w-6 h-6 animate-spin mb-1 text-fg-soft" />
                    <span className="text-xs font-semibold">Extracting document content...</span>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="w-7 h-7 text-fg-secondary mb-1.5" />
                    <span className="text-xs font-bold text-fg">
                      {fileName ? `Loaded: ${fileName}` : "Click to browse or drop Word / Text file"}
                    </span>
                    <span className="text-[11px] text-fg-muted mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Extracts fillable {"{fields}"} automatically into template content
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept=".docx,.txt,.doc"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={isExtracting}
                />
              </label>
              {fileError && (
                <div className="mt-2 p-3 bg-accent-rose-50 border border-accent-rose-200 rounded-lg flex items-center gap-2 text-xs text-accent-rose-fg-700">
                  <AlertCircle className="w-4 h-4 shrink-0 text-accent-rose-fg-600" />
                  <span>{fileError}</span>
                </div>
              )}
            </div>
          )}

          {/* MODE 2: IMPORT FROM WEBFORMS (Custom Popover Selector) */}
          {templateMode === "webforms" && (
            <div className="p-4 bg-surface-subtle border border-line rounded-xl space-y-3">
              <div className="flex items-center gap-1">
                <label className="block text-xs font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Select Available WebForm
                </label>
                <FieldTooltip text="Import layout and fillable fields from one of your active WebForms" />
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setWebformDropdownOpen((v) => !v)}
                  className="w-full flex items-center justify-between p-3 bg-surface border border-line rounded-xl text-left hover:border-line-stronger focus:outline-none transition-all cursor-pointer shadow-2xs"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {(() => {
                    const selectedWf = AVAILABLE_WEBFORMS.find((w) => w.id === selectedWebFormId);
                    if (selectedWf) {
                      return (
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-surface-muted border border-line flex items-center justify-center shrink-0 text-fg-soft">
                            <Layers className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-fg">{selectedWf.title}</p>
                            <p className="text-[11px] text-fg-muted">{selectedWf.category} • {selectedWf.fields.length} fillable fields</p>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <span className="text-xs font-semibold text-fg-subtle">
                        Select a webform to generate document template...
                      </span>
                    );
                  })()}
                  <ChevronDown className={`w-4 h-4 text-fg-subtle transition-transform ${webformDropdownOpen ? "rotate-180" : ""}`} />
                </button>

                {/* Popover Dropdown Menu */}
                {webformDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setWebformDropdownOpen(false)} />
                    <div
                      className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-2xl shadow-2xl z-50 overflow-hidden p-1.5 animate-in fade-in-50 zoom-in-95 duration-100"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <div className="space-y-1">
                        {AVAILABLE_WEBFORMS.map((wf) => {
                          const isSelected = selectedWebFormId === wf.id;
                          return (
                            <button
                              key={wf.id}
                              type="button"
                              onClick={() => {
                                handleSelectWebform(wf.id);
                                setWebformDropdownOpen(false);
                              }}
                              className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between group cursor-pointer ${isSelected
                                  ? "bg-emphasis text-fg-on-emphasis font-bold shadow-xs"
                                  : "hover:bg-surface-muted text-fg-soft"
                                }`}
                            >
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isSelected ? "bg-emphasis-soft text-fg-on-emphasis" : "bg-surface-muted text-fg-secondary group-hover:bg-surface"
                                    }`}
                                >
                                  <Layers className="w-4 h-4" />
                                </div>
                                <div>
                                  <p className={`text-xs font-bold ${isSelected ? "text-fg-on-emphasis" : "text-fg"}`}>{wf.title}</p>
                                  <p className={`text-[11px] ${isSelected ? "text-fg-faint" : "text-fg-muted"}`}>
                                    {wf.category} • {wf.fields.length} fillable fields
                                  </p>
                                </div>
                              </div>
                              {isSelected && <Check className="w-4 h-4 text-success-fg-400 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Document Template Content — HTML / Preview Editor (Only visible when Canvas is selected) */}
          {templateMode === "canvas" && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <label className="block text-xs font-semibold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                    Document Template Content *
                  </label>

                  {/* Two Tabs: HTML and Preview */}
                  <div className="flex items-center p-0.5 bg-surface-muted border border-line/80 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setEditorTab("html")}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                        editorTab === "html"
                          ? "bg-surface text-fg shadow-xs"
                          : "text-fg-muted hover:text-fg-soft"
                      }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <Code className="w-3.5 h-3.5" />
                      <span>HTML</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditorTab("preview");
                        if (previewEditableRef.current) {
                          previewEditableRef.current.innerHTML = templateText || "";
                        }
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                        editorTab === "preview"
                          ? "bg-surface text-fg shadow-xs"
                          : "text-fg-muted hover:text-fg-soft"
                      }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                  </div>
                </div>

                {/* Toolbar: Select Fields Dropdown */}
                <div className="flex items-center gap-2">
                  <div className="relative inline-block">
                    <button
                      type="button"
                      onClick={() => setFieldDropdownOpen((v) => !v)}
                      className="px-2.5 py-1 bg-surface hover:bg-surface-subtle text-primary-fg-600 border border-line rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span className="font-mono text-primary-fg-600 font-bold">{"{ }"}</span>
                      <span>Select Fields</span>
                      <ChevronDown className={`w-3 h-3 text-primary-fg-600 transition-transform ${fieldDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {/* Form Builder Style Select Fields Dropdown Popover */}
                    {fieldDropdownOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setFieldDropdownOpen(false)} />
                        <div
                          className="absolute right-0 top-full mt-1.5 w-[460px] max-w-[85vw] bg-surface border border-line rounded-2xl shadow-2xl z-50 overflow-hidden text-left animate-in fade-in-50 zoom-in-95 duration-100 flex flex-col max-h-[480px]"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          {/* Dropdown Header */}
                          <div className="p-3.5 border-b border-line-subtle bg-surface-subtle/80 flex items-center justify-between flex-shrink-0">
                            <div>
                              <h4 className="font-bold text-xs text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                                Select Fields
                              </h4>
                              <p className="text-[10px] text-fg-muted">Insert placeholder variables into your HTML template</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setFieldDropdownOpen(false)}
                              className="text-fg-subtle hover:text-fg-secondary text-xs p-1 rounded hover:bg-surface-muted cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>

                          {/* Search Input */}
                          <div className="p-2.5 border-b border-line-subtle flex-shrink-0 bg-surface">
                            <div className="relative">
                              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-fg-subtle" />
                              <input
                                type="text"
                                value={fieldSearchQuery}
                                onChange={(e) => setFieldSearchQuery(e.target.value)}
                                placeholder="Search fields across all categories..."
                                className="w-full pl-8 pr-3 py-1.5 border border-line rounded-lg text-xs focus:outline-none focus:border-primary-500 bg-surface-subtle/50"
                                style={{ fontFamily: "DM Sans, sans-serif" }}
                              />
                            </div>
                          </div>

                          {/* Collapsible Modules List */}
                          <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-0 bg-canvas">
                            {groupedFieldsList.map((group) => {
                              const isCollapsed = !!collapsedDropdownSections[group.module];
                              return (
                                <div key={group.module} className="border border-line rounded-xl overflow-hidden shadow-2xs bg-surface">
                                  <button
                                    type="button"
                                    onClick={() => toggleDropdownSection(group.module)}
                                    className="w-full flex items-center justify-between px-3 py-2 bg-surface-subtle/70 hover:bg-surface-muted/70 transition-colors border-b border-line-subtle text-left cursor-pointer"
                                  >
                                    <span className="text-[11px] font-bold text-fg-secondary uppercase tracking-wider">
                                      {group.label} ({group.fields.length})
                                    </span>
                                    <ChevronDown className={`w-3.5 h-3.5 text-fg-subtle transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
                                  </button>

                                  {!isCollapsed && (
                                    <div className="p-2 space-y-1.5">
                                      <div className="grid grid-cols-2 gap-1.5">
                                        {group.fields.map((f) => {
                                          const isChecked = selectedFieldsForDropdown.includes(f.key);
                                          return (
                                            <label
                                              key={`${group.module}-${f.key}`}
                                              className={`flex items-center gap-2 p-1.5 rounded-lg cursor-pointer transition-colors border select-none ${
                                                isChecked ? "bg-primary-50/70 border-primary-200" : "hover:bg-surface-subtle border-transparent"
                                              }`}
                                            >
                                              <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={(e) => {
                                                  if (e.target.checked) {
                                                    setSelectedFieldsForDropdown((prev) => [...prev, f.key]);
                                                  } else {
                                                    setSelectedFieldsForDropdown((prev) => prev.filter((k) => k !== f.key));
                                                  }
                                                }}
                                                className="w-3.5 h-3.5 rounded text-primary-fg-600 accent-primary-600 cursor-pointer"
                                              />
                                              <div className="flex flex-col min-w-0 flex-1">
                                                <span className="text-[11px] font-semibold text-fg-soft truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>
                                                  {f.label}
                                                </span>
                                                <span className="text-[9px] text-fg-subtle font-mono">
                                                  {"{"}{f.key}{"}"}
                                                </span>
                                              </div>
                                            </label>
                                          );
                                        })}
                                      </div>

                                      <div className="pt-1.5 border-t border-line-subtle flex justify-end">
                                        <button
                                          type="button"
                                          onClick={() => setCreateFieldModalOpenFor(group.module as FieldModule)}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold text-primary-fg-600 hover:text-primary-fg-700 hover:bg-primary-50 rounded border border-dashed border-primary-200 transition-colors cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                          <span>Create Field</span>
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}

                            {totalFilteredCount === 0 && (
                              <div className="text-center py-6 text-xs text-fg-subtle">
                                No fields found matching your search.
                              </div>
                            )}
                          </div>

                          {/* Footer */}
                          <div className="p-3 border-t border-line bg-surface flex items-center justify-between flex-shrink-0">
                            <span className="text-xs text-fg-tertiary font-semibold" style={{ fontFamily: "DM Sans, sans-serif" }}>
                              {selectedFieldsForDropdown.length} selected
                            </span>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setFieldDropdownOpen(false)}
                                className="px-3 py-1.5 border border-line hover:bg-surface-muted rounded-lg text-xs font-semibold text-fg-tertiary transition-colors cursor-pointer"
                                style={{ fontFamily: "DM Sans, sans-serif" }}
                              >
                                CANCEL
                              </button>
                              <button
                                type="button"
                                onClick={handleApplyDropdownFields}
                                disabled={selectedFieldsForDropdown.length === 0}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                                  selectedFieldsForDropdown.length > 0
                                    ? "bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis cursor-pointer shadow-xs"
                                    : "bg-surface-strong text-fg-subtle cursor-not-allowed"
                                }`}
                                style={{ fontFamily: "DM Sans, sans-serif" }}
                              >
                                <span>APPLY</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Editor Block: HTML Tab vs Live Preview Tab */}
              <div className="rounded-xl border border-line overflow-hidden shadow-xs bg-surface">
                {editorTab === "html" ? (
                  <>
                    {/* Minimal label bar for HTML */}
                    <div className="flex items-center justify-between px-3.5 py-1.5 bg-surface-subtle border-b border-line">
                      <span className="text-[11px] font-semibold text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Write your HTML template source below
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-bold text-fg-muted bg-surface-strong rounded font-mono">HTML</span>
                    </div>
                    <textarea
                      rows={10}
                      required
                      placeholder={`<p>Dear <strong>{client_name}</strong>,</p>\n<p>Email: {email} | Phone: {phone}</p>\n<p>Date: {date}</p>`}
                      value={templateText}
                      onChange={(e) => setTemplateText(e.target.value)}
                      className="w-full px-4 py-3 bg-surface text-fg-soft text-xs font-mono focus:outline-none leading-relaxed resize-none"
                      spellCheck={false}
                    />
                  </>
                ) : (
                  <>
                    {/* Live Editable Preview */}
                    <div className="flex items-center justify-between px-3.5 py-1.5 bg-surface-subtle border-b border-line">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Live Editable Preview
                        </span>
                        <span className="text-[10px] text-fg-subtle font-normal">
                          (Click and edit text directly — changes sync to HTML)
                        </span>
                      </div>
                      <span className="px-2 py-0.5 text-[10px] font-bold text-success-fg-700 bg-success-100 rounded font-mono">
                        PREVIEW
                      </span>
                    </div>
                    <div
                      ref={previewEditableRef}
                      contentEditable
                      suppressContentEditableWarning
                      onInput={(e) => {
                        const html = e.currentTarget.innerHTML;
                        setTemplateText(html);
                      }}
                      onBlur={(e) => {
                        const html = e.currentTarget.innerHTML;
                        setTemplateText(html);
                      }}
                      className="w-full min-h-[220px] max-h-[380px] overflow-y-auto overflow-x-auto px-5 py-4 bg-surface text-fg text-sm focus:outline-none leading-relaxed font-sans cursor-text prose prose-slate max-w-full break-words [&_*]:max-w-full [&_table]:w-full [&_table]:table-auto [&_td]:break-all [&_th]:break-words [&_pre]:overflow-x-auto [&_code]:break-all"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    />
                  </>
                )}
              </div>
            </div>
          )}


          {/* Field Mapping Table (Only visible when Import from Device is selected) */}
          {templateMode === "device" && (
            <div className="space-y-3 pt-2 border-t border-line">
              <div>
                <div className="flex items-center gap-1">
                  <h3 className="font-bold text-sm text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Extracted Fillable Fields ({fieldMappings.length})
                  </h3>
                  <FieldTooltip text="Placeholders formatted with curly brackets {field_name} in the document. Map each to client profile fields" />
                </div>
                <p className="text-xs text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Map each extracted template field to system or custom client profile fields
                </p>
              </div>

              {fieldMappings.length === 0 ? (
                <div className="p-4 bg-surface-subtle border border-line rounded-xl flex items-center gap-2 text-xs text-fg-secondary">
                  <AlertCircle className="w-4 h-4 shrink-0 text-fg-muted" />
                  <span>No {"{fields}"} detected yet. Add <code className="bg-surface-strong px-1 rounded font-bold">{"{field_name}"}</code> placeholders in the template content above.</span>
                </div>
              ) : (
                <div className="border border-line rounded-xl overflow-hidden shadow-xs">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ backgroundColor: "var(--emphasis-soft-alt)", height: "40px" }} className="text-fg-on-emphasis">
                        <th className="px-3 py-2 text-left font-semibold" style={{ fontFamily: "Outfit, sans-serif" }}>
                          <div className="flex items-center gap-1">
                            <span>Extracted Placeholder</span>
                            <FieldTooltip text="The exact placeholder token found inside your template" />
                          </div>
                        </th>
                        <th className="px-3 py-2 text-left font-semibold" style={{ fontFamily: "Outfit, sans-serif" }}>
                          <div className="flex items-center gap-1">
                            <span>Mapped Client Field</span>
                            <FieldTooltip text="The client profile data source value to inject into this placeholder" />
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {fieldMappings.map((m, idx) => (
                        <tr key={m.templateField} className={idx % 2 === 0 ? "bg-surface" : "bg-surface-subtle/50"}>
                          <td className="px-3 py-2 font-mono text-fg font-bold">
                            {"{"}{m.templateField}{"}"}
                          </td>
                          <td className="px-3 py-2">
                            <MappedFieldSelector
                              value={m.mappedFieldKey}
                              onChange={(newKey) => handleMappingChange(m.templateField, newKey)}
                              availableGroups={SYSTEM_FIELDS_BY_MODULE.filter((group) => {
                                if (group.module === "SYSTEM METADATA") return true;
                                if (selectedEntities.includes("client") && group.module === "CLIENTS") return true;
                                if (selectedEntities.includes("process") && group.module === "PROCESSES & DEALS") return true;
                                if (selectedEntities.includes("appointment") && group.module === "APPOINTMENTS") return true;
                                if (selectedEntities.includes("invoice") && (group.module === "INVOICES & BILLING" || group.module === "SERVICES & PRODUCTS")) return true;
                                return false;
                              })}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ─── Advance Settings Section ─── */}
          <div className="border border-line rounded-2xl overflow-hidden bg-surface shadow-xs">
            {/* Main Advance Settings Header */}
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3.5 bg-surface-subtle hover:bg-surface-muted/70 transition-colors cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-emphasis-soft-alt flex items-center justify-center shadow-xs">
                  <Settings className="w-3.5 h-3.5 text-fg-on-emphasis" />
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1">
                    <p className="text-xs font-bold text-fg">Advance Settings</p>
                    <FieldTooltip text="Configure template security roles and automated sequence numbering" />
                  </div>
                  <p className="text-[11px] text-fg-muted">Configure template access permissions & document auto-numbering</p>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-fg-subtle transition-transform duration-200 ${settingsOpen ? "rotate-180" : ""}`}
              />
            </button>

            {/* Advance Settings Dropdown Content */}
            {settingsOpen && (
              <div className="p-4 space-y-3.5 border-t border-line bg-surface-subtle/50 animate-in fade-in-50 duration-150">
                {abdmState.on && (
                  <div className="border border-line rounded-xl bg-surface p-3.5 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Link with ABHA
                        </p>
                        <p className="text-[11px] text-fg-muted">
                          Map this template to an ABDM Health Information category (updates template category).
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={linkWithAbha}
                        onClick={() => {
                          const next = !linkWithAbha;
                          setLinkWithAbha(next);
                          if (next) {
                            const matched = ABDM_RECORD_TYPES.find(
                              (rt) => rt.toLowerCase() === category.trim().toLowerCase()
                            );
                            const nextRt = matched ?? abhaRecordType;
                            setAbhaRecordType(nextRt);
                            setCategory(nextRt);
                          }
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          linkWithAbha ? "bg-primary" : "bg-line-strong"
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            linkWithAbha ? "translate-x-4.5" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>

                    {linkWithAbha && (
                      <div className="space-y-1 pt-1 border-t border-line-subtle">
                        <label className="block text-[11px] font-semibold text-fg-secondary">
                          ABHA Category
                        </label>
                        <select
                          value={abhaRecordType}
                          onChange={(e) => {
                            const rt = e.target.value as AbdmRecordType;
                            setAbhaRecordType(rt);
                            setCategory(rt);
                          }}
                          className="w-full h-8 px-2.5 rounded-lg border border-line bg-surface text-xs font-medium text-fg focus:outline-none focus:border-primary"
                        >
                          {ABDM_RECORD_TYPES.map((rt) => (
                            <option key={rt} value={rt}>
                              {rt}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Auto-Numbering Settings (Opens small drawer) ── */}
                <div className="border border-line rounded-xl overflow-hidden bg-surface shadow-2xs">
                  <div
                    onClick={() => setAutoNumberDrawerOpen(true)}
                    className="w-full flex items-center justify-between p-3.5 bg-surface hover:bg-surface-subtle/80 transition-colors cursor-pointer select-none group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
                      <div className="w-7 h-7 rounded-lg bg-surface-muted border border-line/80 flex items-center justify-center shrink-0 text-fg-secondary group-hover:bg-emphasis-soft-alt group-hover:text-fg-on-emphasis transition-colors">
                        <Hash className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-left">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                            Auto-Numbering Settings
                          </p>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-surface-muted text-fg-secondary border border-line/60 truncate max-w-[120px]">
                            {numberFormat || "{NUMBER}"}
                          </span>
                        </div>
                        <p className="text-[11px] text-fg-muted truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Configure automated document numbering format, counters & rules
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-semibold text-fg-tertiary group-hover:text-fg hidden sm:inline-block" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Configure
                      </span>
                      <div className="w-6 h-6 rounded-lg bg-surface-subtle border border-line/80 flex items-center justify-center text-fg-subtle group-hover:text-fg-soft group-hover:bg-surface-muted transition-colors">
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            )}
          </div>
        </div>
      </DrawerShell>

      {/* ─── Auto-Numbering Settings Small Drawer ─── */}
      <DrawerShell
        isOpen={autoNumberDrawerOpen}
        onClose={() => setAutoNumberDrawerOpen(false)}
        title="Auto-Numbering Settings"
        subtitle="Configure sequential document numbering for this template"
        icon={<Hash className="w-5 h-5 text-fg-secondary" />}
        width="max-w-md"
        zIndex={800}
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setAutoNumberDrawerOpen(false)}
              className="px-4 py-2 text-xs font-medium text-fg-tertiary hover:text-fg hover:bg-surface-muted rounded-xl transition-colors cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoNumberDrawerOpen(false);
                toast.success("Auto-numbering settings applied");
              }}
              className="px-4 py-2 bg-emphasis hover:bg-emphasis-soft text-fg-on-emphasis text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Save Settings
            </button>
          </div>
        }
      >
        <div className="space-y-5" style={{ fontFamily: "Outfit, sans-serif" }}>
          
          {/* Subtle Output Preview Card */}
          <div className="p-4 bg-surface-subtle border border-line rounded-xl space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-fg-muted uppercase tracking-wide">
                Generated Number Preview
              </span>
              <span className="text-[10px] font-medium text-fg-subtle">
                Live Output
              </span>
            </div>
            <div className="font-mono text-sm font-semibold text-fg py-1 tracking-wide">
              {getSimulatedNumber(numberFormat, startNumber, numberLength, paddingChar)}
            </div>
            <p className="text-[11px] text-fg-muted">
              Next document created with this template will follow this format.
            </p>
          </div>

          {/* Number Format Pattern */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-fg-soft">
                Number Format Pattern
              </label>
              {numberFormat !== "DOC-{YEAR}-{NUMBER}" && (
                <button
                  type="button"
                  onClick={() => setNumberFormat("DOC-{YEAR}-{NUMBER}")}
                  className="text-[11px] text-fg-muted hover:text-fg-soft font-medium cursor-pointer"
                >
                  Reset to default
                </button>
              )}
            </div>

            <input
              type="text"
              value={numberFormat}
              onChange={(e) => setNumberFormat(e.target.value)}
              placeholder="DOC-{YEAR}-{NUMBER}"
              className="w-full px-3 py-2 border border-line rounded-xl text-xs font-mono focus:outline-none focus:border-line-stronger text-fg bg-surface shadow-2xs"
            />

            {/* Subtle Variable Badges */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] text-fg-muted font-medium block">
                Insert variables:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {NUMBER_FORMAT_TOKENS.map((token) => (
                  <button
                    key={token.id}
                    type="button"
                    onClick={() => handleInsertToken(token.token)}
                    className="px-2 py-1 bg-surface hover:bg-surface-subtle text-fg-tertiary hover:text-fg border border-line rounded-lg text-[11px] font-mono transition-colors cursor-pointer shadow-2xs"
                  >
                    + {token.token}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-fg-soft block">
              Format Presets
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Year + Number", format: "DOC-{YEAR}-{NUMBER}" },
                { label: "Sequential Only", format: "DOC-{NUMBER}" },
                { label: "Year & Month", format: "{YEAR}{MONTH}-{NUMBER}" },
                { label: "Client Code", format: "CL-{CLIENT_ID}-{NUMBER}" },
              ].map((preset) => {
                const isActive = numberFormat === preset.format;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setNumberFormat(preset.format)}
                    className={`px-3 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                      isActive
                        ? "bg-surface-muted border-line-stronger text-fg font-semibold"
                        : "bg-surface border-line text-fg-tertiary hover:bg-surface-subtle"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sequence & Step Counter */}
          <div className="space-y-3 pt-2 border-t border-line-subtle">
            <label className="text-xs font-semibold text-fg-soft block">
              Sequence & Digits
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[11px] text-fg-tertiary block">Start Number</span>
                <input
                  type="number"
                  min="0"
                  value={startNumber}
                  onChange={(e) => setStartNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs focus:outline-none focus:border-line-stronger text-fg bg-surface"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] text-fg-tertiary block">Increment By</span>
                <input
                  type="number"
                  min="1"
                  value={incrementBy}
                  onChange={(e) => setIncrementBy(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs focus:outline-none focus:border-line-stronger text-fg bg-surface"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[11px] text-fg-tertiary block">Minimum Digits (Padding)</span>
                <select
                  value={numberLength}
                  onChange={(e) => setNumberLength(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs focus:outline-none focus:border-line-stronger text-fg bg-surface cursor-pointer"
                >
                  <option value="0">No padding (1, 2...)</option>
                  <option value="3">3 digits (001, 002...)</option>
                  <option value="4">4 digits (0001, 0002...)</option>
                  <option value="5">5 digits (00001, 00002...)</option>
                  <option value="6">6 digits (000001, 000002...)</option>
                </select>
              </div>
              <div className="space-y-1">
                <span className="text-[11px] text-fg-tertiary block">Padding Character</span>
                <input
                  type="text"
                  maxLength={1}
                  value={paddingChar}
                  onChange={(e) => setPaddingChar(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs focus:outline-none focus:border-line-stronger text-fg bg-surface"
                />
              </div>
            </div>
          </div>

          {/* Reset Period & Scope */}
          <div className="space-y-3 pt-2 border-t border-line-subtle">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-fg-soft block">
                Reset Frequency
              </label>
              <select
                value={activityPeriod}
                onChange={(e) => setActivityPeriod(e.target.value)}
                className="w-full px-3 py-2 border border-line rounded-xl text-xs focus:outline-none focus:border-line-stronger text-fg bg-surface cursor-pointer"
              >
                <option value="Continuously">Continuously (Never reset sequence)</option>
                <option value="Daily">Daily (Reset each day)</option>
                <option value="Monthly">Monthly (Reset each month)</option>
                <option value="Yearly">Yearly (Reset each year)</option>
                <option value="Per Process">Per Process</option>
              </select>
            </div>

            <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={crossCompany}
                onChange={(e) => setCrossCompany(e.target.checked)}
                className="w-4 h-4 rounded border-line-strong accent-emphasis cursor-pointer shrink-0"
              />
              <span className="text-xs text-fg-secondary">
                Use continuous numbering across all my companies
              </span>
            </label>
          </div>

        </div>
      </DrawerShell>

      {createFieldModalOpenFor && (
        <CreateFieldModal
          lockModule={createFieldModalOpenFor}
          onClose={() => setCreateFieldModalOpenFor(null)}
          onCreated={(newField) => {
            setSelectedFieldsForDropdown((prev) => [...prev, newField.key]);
            setCreateFieldModalOpenFor(null);
            toast.success(`Created field "${newField.label}" ({${newField.key}})`);
          }}
        />
      )}
    </>
  );
}
