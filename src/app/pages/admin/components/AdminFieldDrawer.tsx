import { CRM_MODULE_COLUMNS } from "../../../context/FieldRegistryContext";
/**
 * AdminFieldDrawer.tsx
 * Path: src/app/pages/admin/components/AdminFieldDrawer.tsx
 *
 * Slide-in right-panel for creating or editing a custom FieldDefinition.
 * Rendered by AdminCustomFields.tsx, reachable at /admin/custom-fields.
 * Also rendered in edit mode on client records via DraggableOverviewSections.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  ChevronDown,
  Check,
  Plus,
  Trash2,
  Lock,
  AlertCircle,
  Settings2,
  Globe,
  Shield,
  Link2,
  Star,
  Database,
  Type,
  Calendar,
  Hash,
  Paperclip,
  Phone,
  FileText,
  AlignLeft,
  Sparkles,
  ArrowUpDown,
  Search,
  Copy,
  ChevronUp,
  EyeOff,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  HelpCircle,
  Layers,
  PlusCircle,
  MoreVertical,
} from "lucide-react";
import type {
  FieldDefinition,
  FieldInputType,
  FieldModule,
  FieldOption,
  OptionValueType,
  ListValueType,
  SectionDefinition,
  TableColumnConfig,
  ScopingRule,
  FieldPermissions,
  CrmBindModule,  FormulaTerm, FormulaConfig, GroupBindingConfig, GroupBindingRule,
  SubFieldConfig,
  SubFieldInputType,
  ListBindConfig,
  ListFieldConfig,
  NewListConfig,
  NewListSourceMode,
  OptionListConfig,
  OptionListColumnConfig,
} from "../../../context/FieldRegistryContext";
import {
  useFieldRegistry,
  normalizeLegacyColumn,
  CURRENCY_SYMBOLS,
  getSuggestedPlaceholderForType,
  resolveColumnsOrSubFields,
} from "../../../context/FieldRegistryContext";
import { AdminScopingRulesEditor } from "./AdminScopingRulesEditor";
import { AdminControlAccordion } from "./AdminControlAccordion";
import { summarizeOptionScope } from "../../../../lib/optionScope";
import { getStoredProcesses, Process, PROCESS_STORE_EVENT, getWorkflowsForModule } from "../../../../lib/useProcessStore";
import { getStoredTeamMembers, TeamMember, TEAM_STORE_EVENT } from "../../../../lib/teamStore";
import { getStoredDepartments } from "../../../../lib/departmentStore";
import { InfoTooltip } from "../../../components/help/InfoTooltip";
import { FieldInputRenderer } from "../../../components/fields/FieldInputRenderer";
import { AdminSelect } from "../../../components/ui/AdminSelect";
import { Popover, PopoverContent, PopoverTrigger } from "../../../components/ui/popover";
import { MediaFormatDropdown } from "./MediaFormatDropdown";
import {
  getAllMediaFormats,
  DEFAULT_MEDIA_PRESETS,
  MediaCategory,
} from "../../../../lib/mediaFormatsStore";
import {
  AdvanceListDefinition,
  AdvanceListColumn,
  AdvanceListRow,
  getStoredAdvanceLists,
  getStoredAdvanceListById,
  ADVANCE_LIST_STORE_EVENT,
  generateSampleCsvContent,
  downloadCsvFile,
} from "../../../../lib/advanceListStore";
import { AdvanceListDrawer } from "./AdvanceListDrawer";
import { toast } from "sonner";
import { getContactCategories, addContactCategory, useContactCategories } from "../../../../lib/contactCategoriesStore";

// MODULE_OPTIONS values must EXACTLY match normalizeModuleKey() recognised strings.
export const MODULE_OPTIONS: { label: string; value: Exclude<FieldModule, "deal"> }[] = [
  { label: "Contact",      value: "client" },
  { label: "Process",      value: "process" },
  { label: "Appointment",  value: "appointment" },
  { label: "Call Log",     value: "call" },
  { label: "Service",      value: "service" },
  { label: "Invoice",      value: "invoice" },
  { label: "Insurance & Claims", value: "claim" },
  { label: "Payment",      value: "payment" },
  { label: "Organization", value: "organization" },
  { label: "Team Member",  value: "teamMember" },
];

export type PrimaryFieldTypeCategory =
  | "text"
  | "string"
  | "number"
  | "date_time"
  | "money"
  | "tel"
  | "email"
  | "link"
  | "whatsapp_link"
  | "list"
  | "new_list"
  | "yes_no"
  | "rating"
  | "composite"
  | "crm_bind"
  | "media"
  | "signature"
  | "chart"
  | "user";

const CONSOLIDATED_FIELD_TYPES: {
  category: string;
  items: {
    id: PrimaryFieldTypeCategory;
    label: string;
    description: string;
  }[];
}[] = [
  {
    category: "Text & Content",
    items: [
      { id: "text", label: "Text", description: "Short text inputs or formatted multiline paragraphs" },
      { id: "string", label: "String", description: "Dynamic field concatenation using custom separators" },
      { id: "tel", label: "Phone Number", description: "Phone number with country codes and formatting" },
      { id: "email", label: "Email", description: "Standard email address input" },
      { id: "link", label: "Link / URL", description: "Web links and external URLs" },
    ],
  },
  {
    category: "Numbers & Dates",
    items: [
      { id: "number", label: "Number", description: "Integer counts or bounded numeric range sliders" },
      { id: "money", label: "Money / Currency", description: "Financial values with currency denomination" },
      { id: "date_time", label: "Date & Time", description: "Date capture, time capture, or combined timestamp" },
      { id: "rating", label: "Rating / Score", description: "Star ratings and score assessments" },
    ],
  },
  {
    category: "Options & Logic",
    items: [
      { id: "new_list", label: "List", description: "Basic (single column) or Advance List (Multi Column) with row overrides" },
      { id: "yes_no", label: "Yes / No", description: "Binary boolean toggle" },
    ],
  },
  {
    category: "Advanced & Media",
    items: [
      { id: "composite", label: "Group Field", description: "Multi-field records presented as Table View or Group View" },
      { id: "crm_bind", label: "Link to Mantra Entities", description: "Dynamically link to team members, clients, or services" },
      { id: "media", label: "Media Attach", description: "Image, document, or audio upload attachments" },
      { id: "signature", label: "Digital Signature", description: "Interactive touchscreen drawing signature pad" },
      { id: "chart", label: "Charts", description: "Upload an image and mark it up on an open canvas (body charts, EHR diagrams)" },
    ],
  },
];

const COMMON_DATE_FORMATS = [
  { value: "DD/MM/YYYY", label: "DD/MM/YYYY (e.g. 24/08/2026)" },
  { value: "MM/DD/YYYY", label: "MM/DD/YYYY (e.g. 08/24/2026)" },
  { value: "YYYY-MM-DD", label: "YYYY-MM-DD (e.g. 2026-08-24)" },
  { value: "D MMMM YYYY", label: "D MMMM YYYY (e.g. 24 August 2026)" },
  { value: "MMM D, YYYY", label: "MMM D, YYYY (e.g. Aug 24, 2026)" },
];

const COMMON_PHONE_FORMATS = [
  { value: "(XXX) XXX-XXXX", label: "(XXX) XXX-XXXX (e.g. (555) 123-4567)" },
  { value: "XXX-XXX-XXXX", label: "XXX-XXX-XXXX (e.g. 555-123-4567)" },
  { value: "XXXXX XXXXX", label: "XXXXX XXXXX (e.g. 98765 43210)" },
  { value: "XXX XXX XXXX", label: "XXX XXX XXXX (e.g. 123 456 7890)" },
  { value: "XXXXXXXXXX", label: "XXXXXXXXXX (e.g. 1234567890)" },
];

const COMMON_TIMEZONES = [
  { value: "Local", label: "Local User Timezone" },
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST +5:30)" },
  { value: "America/New_York", label: "America/New_York (EST/EDT)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (PST/PDT)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST +4:00)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT +8:00)" },
];

const MEDIA_PRESET_FORMATS: Record<"image" | "document" | "audio", string[]> = {
  image: DEFAULT_MEDIA_PRESETS.image,
  document: DEFAULT_MEDIA_PRESETS.document,
  audio: DEFAULT_MEDIA_PRESETS.audio,
};

const LIST_OPTION_VALUE_TYPES: { value: ListValueType; label: string; category: string }[] = CONSOLIDATED_FIELD_TYPES.flatMap((grp) =>
  grp.items
    .filter((i) => i.id !== "list")
    .map((i) => ({
      value: i.id as ListValueType,
      label: i.label,
      category: grp.category,
    }))
);

function OptionRowMenu({
  isDefault,
  onToggleDefault,
  onDelete,
  disabled = false,
  scopingRules,
  onScopingRulesChange,
  parentRules,
}: {
  isDefault?: boolean;
  onToggleDefault: () => void;
  onDelete: () => void;
  disabled?: boolean;
  /** Option-level admin scope (industries + countries), limited to the field's scope */
  scopingRules?: ScopingRule[];
  onScopingRulesChange?: (rules: ScopingRule[]) => void;
  parentRules?: ScopingRule[];
}) {
  const [open, setOpen] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom + 4,
        right: Math.max(12, window.innerWidth - rect.right),
      });
      setOpen(true);
    }
  };

  useEffect(() => {
    if (!open) return;
    const handleClose = (e: MouseEvent) => {
      if (buttonRef.current && buttonRef.current.contains(e.target as Node)) {
        return;
      }
      setOpen(false);
    };
    const handleScrollOrResize = () => {
      setOpen(false);
    };
    window.addEventListener("click", handleClose);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("click", handleClose);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open]);

  if (disabled) return null;

  return (
    <>
      {scopingRules && scopingRules.length > 0 && (
        <button
          type="button"
          onClick={() => setScopeOpen(true)}
          title={summarizeOptionScope(scopingRules)}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-accent-indigo-50 text-accent-indigo-fg-600 border border-accent-indigo-200 shrink-0 cursor-pointer"
        >
          <Globe className="w-2.5 h-2.5" />
          <span>{scopingRules.length} scope{scopingRules.length > 1 ? "s" : ""}</span>
        </button>
      )}
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleMenu}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
          open
            ? "bg-surface-muted text-fg-soft"
            : "text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted"
        }`}
        title="More actions"
      >
        <MoreVertical className="w-3.5 h-3.5" />
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            style={{
              position: "fixed",
              top: menuPos.top,
              right: menuPos.right,
              zIndex: 100050,
            }}
            className="w-40 p-1.5 bg-surface border border-line rounded-xl shadow-2xl animate-in fade-in zoom-in-95 duration-100"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                onToggleDefault();
                setOpen(false);
              }}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer ${
                isDefault
                  ? "text-warning-fg-700 bg-warning-50 hover:bg-warning-100/80 font-semibold"
                  : "text-fg-secondary hover:bg-surface-muted"
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 shrink-0 ${
                  isDefault ? "fill-warning-fg-500 text-warning-fg-500" : "text-fg-subtle"
                }`}
              />
              <span>{isDefault ? "Remove Default" : "Set as Default"}</span>
            </button>
            {onScopingRulesChange && (
              <button
                type="button"
                onClick={() => {
                  setScopeOpen(true);
                  setOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-fg-secondary hover:bg-surface-muted transition-colors cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 shrink-0 text-fg-subtle" />
                <span>Option Scope{scopingRules && scopingRules.length > 0 ? ` (${scopingRules.length})` : ""}</span>
              </button>
            )}
            <div className="my-1 border-t border-line-subtle" />
            <button
              type="button"
              onClick={() => {
                onDelete();
                setOpen(false);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-danger-fg-600 hover:bg-danger-50 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Delete Option</span>
            </button>
          </div>,
          document.body
        )}

      {scopeOpen && onScopingRulesChange && (
        <OptionScopeModal
          scopingRules={scopingRules}
          parentRules={parentRules}
          onChange={onScopingRulesChange}
          onClose={() => setScopeOpen(false)}
        />
      )}
    </>
  );
}

function OptionScopeModal({
  scopingRules,
  parentRules,
  onChange,
  onClose,
}: {
  scopingRules?: ScopingRule[];
  parentRules?: ScopingRule[];
  onChange: (rules: ScopingRule[]) => void;
  onClose: () => void;
}) {
  return createPortal(
          <div
            className="fixed inset-0 z-[100060] flex items-center justify-center bg-black/40 p-4"
            onClick={() => onClose()}
          >
            <div
              className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-surface border border-line rounded-2xl shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-line flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-fg">Option Scope</p>
                  <p className="text-xs text-fg-muted">
                    Show this option only for the industries and countries below. Limited to the field&apos;s admin scope; leave empty to inherit it.
                  </p>
                </div>
                <button type="button" onClick={() => onClose()} className="p-1 text-fg-subtle hover:text-fg cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4">
                <AdminScopingRulesEditor
                  rules={scopingRules || []}
                  onChange={onChange}
                  parentRules={parentRules}
                />
              </div>
              <div className="px-4 py-3 border-t border-line flex justify-end">
                <button
                  type="button"
                  onClick={() => onClose()}
                  className="px-3 py-1.5 text-xs font-semibold text-fg-on-emphasis bg-primary-600 hover:bg-primary-700 rounded-lg cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>,
    document.body
  );
}

/** Compact icon button + modal for table-style option rows. */
function OptionScopeButton({
  scopingRules,
  parentRules,
  onChange,
}: {
  scopingRules?: ScopingRule[];
  parentRules?: ScopingRule[];
  onChange: (rules: ScopingRule[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const count = scopingRules?.length || 0;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={count ? summarizeOptionScope(scopingRules) : "Set option scope (industries & countries)"}
        className={`p-1 rounded cursor-pointer transition-colors ${count ? "text-accent-indigo-fg-600 bg-accent-indigo-50" : "text-fg-faint hover:text-fg-muted"}`}
      >
        <Globe className="w-3.5 h-3.5" />
      </button>
      {open && <OptionScopeModal scopingRules={scopingRules} parentRules={parentRules} onChange={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}

export function formatCompositePreview(val: any): string {
  if (val === undefined || val === null || val === "") return "";
  if (Array.isArray(val)) {
    return val.filter((v) => v !== undefined && v !== null && String(v).trim() !== "").join(", ");
  }
  if (typeof val === "object") {
    return Object.values(val).filter((v) => v !== undefined && v !== null && String(v).trim() !== "").join(", ");
  }
  const str = String(val);
  return str.split(",").map((s) => s.trim()).filter(Boolean).join(", ");
}

/**
 * Escapes a cell string for safe RFC 4180 CSV serialization
 */
function escapeCsvCell(val: any): string {
  if (val === undefined || val === null) return "";
  const str = String(val);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates and triggers browser download of a sample CSV template for composite columns,
 * strictly matching each column's data type, constraints (min/max), and available options.
 */
export function generateSampleCsvForComposite(
  columns: SubFieldConfig[],
  compositeName: string = "composite_options"
): void {
  if (!columns || columns.length === 0) {
    toast.error("No columns found in selected group field to generate sample CSV.");
    return;
  }

  const headers = columns.map((c) => c.name || c.id);

  // Generate 3 sample rows that adhere to field types and validation rules
  const row1: string[] = [];
  const row2: string[] = [];
  const row3: string[] = [];

  columns.forEach((col) => {
    const type = (col.inputType || "text").toLowerCase();
    const colName = (col.name || "").toLowerCase();

    if (type === "number") {
      const min = col.numberConfig?.min ?? 10;
      const max = col.numberConfig?.max ?? 100;
      const mid = Math.round((min + max) / 2);
      row1.push(String(min));
      row2.push(String(mid));
      row3.push(String(max));
    } else if (type === "money") {
      row1.push("150.00");
      row2.push("499.50");
      row3.push("1250.00");
    } else if (type === "date") {
      row1.push("2026-10-01");
      row2.push("2026-10-15");
      row3.push("2026-11-01");
    } else if (type === "time") {
      row1.push("09:30 AM");
      row2.push("02:15 PM");
      row3.push("05:00 PM");
    } else if (type === "date_time") {
      row1.push("2026-10-01 09:30");
      row2.push("2026-10-15 14:00");
      row3.push("2026-11-01 16:30");
    } else if (type === "yes_no") {
      row1.push("Yes");
      row2.push("No");
      row3.push("Yes");
    } else if (type === "email") {
      row1.push("contact@example.com");
      row2.push("support@example.com");
      row3.push("billing@example.com");
    } else if (type === "tel") {
      row1.push("+1 555-0144");
      row2.push("+1 555-0182");
      row3.push("+1 555-0199");
    } else if (type === "link" || type === "whatsapp_link") {
      row1.push("https://example.com/docs");
      row2.push("https://example.com/item");
      row3.push("https://example.com/ref");
    } else if (type === "rating") {
      const maxR = col.maxRating || 5;
      row1.push(String(maxR));
      row2.push(String(Math.max(1, maxR - 1)));
      row3.push(String(Math.max(1, maxR - 2)));
    } else if (type === "list_select" || type === "select" || type === "list") {
      if (col.options && col.options.length > 0) {
        row1.push(col.options[0]?.label || col.options[0]?.value || "Option 1");
        row2.push(col.options[1]?.label || col.options[0]?.label || "Option 2");
        row3.push(col.options[2]?.label || col.options[0]?.label || "Option 3");
      } else {
        row1.push("Active");
        row2.push("Pending");
        row3.push("Completed");
      }
    } else if (type === "multiselect") {
      if (col.options && col.options.length > 0) {
        const optLabels = col.options.map((o) => o.label || o.value);
        row1.push(optLabels.slice(0, 2).join(", ") || optLabels[0] || "Item A, Item B");
        row2.push(optLabels[0] || "Item A");
        row3.push(optLabels.slice(1, 3).join(", ") || optLabels[0] || "Item B, Item C");
      } else {
        row1.push("Tag A, Tag B");
        row2.push("Tag C");
        row3.push("Tag A, Tag C");
      }
    } else if (type === "textarea" || type === "richtext") {
      row1.push("Standard dosage: Take once daily after meals.");
      row2.push("High priority: Verify patient tolerance before dispensing.");
      row3.push("Requires medical supervisor review within 14 days.");
    } else if (type === "crm_bind") {
      row1.push("Dr. Sarah Johnson");
      row2.push("Michael Chen");
      row3.push("Emily Davis");
    } else {
      // Context-aware text sample
      if (colName.includes("medicine") || colName.includes("drug") || colName.includes("item")) {
        row1.push("Amoxicillin 500mg");
        row2.push("Paracetamol 650mg");
        row3.push("Ibuprofen 400mg");
      } else if (colName.includes("code") || colName.includes("sku") || colName.includes("id")) {
        row1.push("MED-101");
        row2.push("MED-102");
        row3.push("MED-103");
      } else if (colName.includes("unit") || colName.includes("pack") || colName.includes("dose") || colName.includes("qty")) {
        row1.push("10 Tablets / Strip");
        row2.push("1 Bottle (100ml)");
        row3.push("1 Box (50 Caps)");
      } else if (colName.includes("category") || colName.includes("type")) {
        row1.push("Antibiotics");
        row2.push("Analgesics");
        row3.push("Antipyretics");
      } else {
        row1.push(`${col.name} Example 1`);
        row2.push(`${col.name} Example 2`);
        row3.push(`${col.name} Example 3`);
      }
    }
  });

  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    row1.map(escapeCsvCell).join(","),
    row2.map(escapeCsvCell).join(","),
    row3.map(escapeCsvCell).join(","),
  ];

  const csvContent = "\uFEFF" + csvLines.join("\r\n"); // Include UTF-8 BOM for Excel compatibility
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const sanitizedName = (compositeName || "composite_options").toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
  link.setAttribute("href", url);
  link.setAttribute("download", `${sanitizedName}_sample_template.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast.success(`Downloaded sample CSV template (${headers.length} columns)`);
}

/**
 * Parses raw CSV text into header names and data row arrays
 */
export function parseCsvText(csvText: string): { headers: string[]; rows: string[][] } {
  const cleanText = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let insideQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentCell += '"';
        i++; // skip escaped quote
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === "," && !insideQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if (char === "\n" && !insideQuotes) {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += char;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c.length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length === 0) {
    return { headers: [], rows: [] };
  }

  const rawHeaders = rows[0].map((h) => h.replace(/^\uFEFF/, "").trim());
  const dataRows = rows.slice(1);

  return { headers: rawHeaders, rows: dataRows };
}

/**
 * Converts parsed CSV rows into structured FieldOption records mapped against composite columns
 */
export function convertCsvRowsToOptions(
  csvData: { headers: string[]; rows: string[][] },
  columns: SubFieldConfig[],
  primaryColumnId?: string
): { options: FieldOption[]; errors: string[]; warnings: string[] } {
  const { headers, rows } = csvData;
  const warnings: string[] = [];
  const errors: string[] = [];

  if (headers.length === 0 || rows.length === 0) {
    errors.push("The CSV file does not contain any data rows.");
    return { options: [], errors, warnings };
  }

  // Create header to column mapping
  const colIndexMap: Map<number, SubFieldConfig> = new Map();
  const unmappedHeaders: string[] = [];

  headers.forEach((h, idx) => {
    const normH = h.toLowerCase().trim().replace(/[\s_-]+/g, "");
    const matchedCol = columns.find((col) => {
      const normColName = (col.name || "").toLowerCase().trim().replace(/[\s_-]+/g, "");
      const normColId = (col.id || "").toLowerCase().trim().replace(/[\s_-]+/g, "");
      return normH === normColName || normH === normColId;
    });

    if (matchedCol) {
      colIndexMap.set(idx, matchedCol);
    } else {
      unmappedHeaders.push(h);
    }
  });

  if (colIndexMap.size === 0) {
    if (columns.length === 1) {
      colIndexMap.set(0, columns[0]);
    } else {
      errors.push(
        `Could not match any CSV headers (${headers.join(", ")}) to columns (${columns.map((c) => c.name).join(", ")}).`
      );
      return { options: [], errors, warnings };
    }
  }

  if (unmappedHeaders.length > 0 && columns.length > 1) {
    warnings.push(`Ignored ${unmappedHeaders.length} unmapped column(s): ${unmappedHeaders.join(", ")}`);
  }

  const resolvedPrimaryId = primaryColumnId || columns[0]?.id;
  const primaryMapped = Array.from(colIndexMap.values()).some((c) => c.id === resolvedPrimaryId);
  if (!primaryMapped && columns.length > 0) {
    warnings.push(
      `Primary column "${columns.find((c) => c.id === resolvedPrimaryId)?.name || resolvedPrimaryId}" was not found in CSV. Row labels will fallback to first available column.`
    );
  }

  const generatedOptions: FieldOption[] = [];
  const isSingleColumn = columns.length === 1;

  rows.forEach((row, rowIdx) => {
    if (row.length === 0 || row.every((c) => !c || c.trim() === "")) return;

    const rowVals: Record<string, any> = {};
    columns.forEach((c) => {
      rowVals[c.id] = "";
    });

    row.forEach((cellVal, colIdx) => {
      const col = colIndexMap.get(colIdx);
      if (!col) return;

      const type = (col.inputType || "text").toLowerCase();
      let parsedVal: any = cellVal.trim();

      if (type === "number") {
        const num = parseFloat(parsedVal.replace(/,/g, ""));
        if (!isNaN(num)) {
          let clamped = num;
          if (col.numberConfig?.min !== undefined && clamped < col.numberConfig.min) {
            clamped = col.numberConfig.min;
          }
          if (col.numberConfig?.max !== undefined && clamped > col.numberConfig.max) {
            clamped = col.numberConfig.max;
          }
          parsedVal = clamped;
        } else {
          parsedVal = "";
        }
      } else if (type === "money") {
        const cleanMoney = parsedVal.replace(/[$€£₹,\s]/g, "");
        const num = parseFloat(cleanMoney);
        parsedVal = !isNaN(num) ? cleanMoney : parsedVal;
      } else if (type === "yes_no") {
        const lower = parsedVal.toLowerCase();
        if (["yes", "true", "1", "y"].includes(lower)) parsedVal = "Yes";
        else if (["no", "false", "0", "n"].includes(lower)) parsedVal = "No";
      } else if (type === "multiselect") {
        parsedVal = parsedVal
          .split(/[,;]/)
          .map((s: string) => s.trim())
          .filter(Boolean);
      }

      rowVals[col.id] = parsedVal;
    });

    // Primary column value for the option label
    const primaryVal = rowVals[resolvedPrimaryId];
    let label = "";
    if (primaryVal !== undefined && primaryVal !== null && String(primaryVal).trim() !== "") {
      label = Array.isArray(primaryVal) ? primaryVal.join(", ") : String(primaryVal);
    } else {
      const firstNonEmpty = Object.values(rowVals).find((v) => v !== undefined && v !== null && String(v).trim() !== "");
      label = firstNonEmpty ? (Array.isArray(firstNonEmpty) ? firstNonEmpty.join(", ") : String(firstNonEmpty)) : `Option ${rowIdx + 1}`;
    }

    generatedOptions.push({
      id: Date.now() + rowIdx + Math.floor(Math.random() * 10000),
      label: label.trim(),
      value: isSingleColumn ? label.trim() : rowVals,
      index: rowIdx + 1,
    });
  });

  return { options: generatedOptions, errors, warnings };
}

/**
 * Modal dialog for uploading a CSV, previewing parsed rows, and importing into Option List
 */
interface CsvOptionListImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  compositeName: string;
  columns: SubFieldConfig[];
  primaryColumnId?: string;
  currentOptionsCount: number;
  onImport: (newOptions: FieldOption[], mode: "append" | "replace") => void;
  zIndex?: number;
}

function CsvOptionListImportModal({
  isOpen,
  onClose,
  compositeName,
  columns,
  primaryColumnId,
  currentOptionsCount,
  onImport,
}: CsvOptionListImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [importMode, setImportMode] = useState<"append" | "replace">("append");
  const [isDragging, setIsDragging] = useState(false);
  const [previewOptions, setPreviewOptions] = useState<FieldOption[]>([]);
  const [, setCsvHeaders] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setFile(null);
      setPreviewOptions([]);
      setCsvHeaders([]);
      setErrors([]);
      setWarnings([]);
      setImportMode("append");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const processFile = (selectedFile: File) => {
    if (!selectedFile.name.toLowerCase().endsWith(".csv") && selectedFile.type !== "text/csv") {
      setErrors(["Please upload a valid CSV (.csv) file."]);
      setFile(null);
      setPreviewOptions([]);
      return;
    }

    setFile(selectedFile);
    setErrors([]);
    setWarnings([]);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        if (!text || !text.trim()) {
          setErrors(["The selected CSV file is empty."]);
          setPreviewOptions([]);
          return;
        }

        const parsed = parseCsvText(text);
        setCsvHeaders(parsed.headers);

        const converted = convertCsvRowsToOptions(parsed, columns, primaryColumnId);
        setErrors(converted.errors);
        setWarnings(converted.warnings);
        setPreviewOptions(converted.options);
      } catch (err: any) {
        setErrors([`Failed to parse CSV: ${err?.message || "Unknown error"}`]);
        setPreviewOptions([]);
      }
    };
    reader.onerror = () => {
      setErrors(["Error reading file. Please try again."]);
    };
    reader.readAsText(selectedFile);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleConfirm = () => {
    if (previewOptions.length === 0) {
      toast.error("No valid options to import.");
      return;
    }
    onImport(previewOptions, importMode);
    toast.success(
      `Successfully imported ${previewOptions.length} option row(s) (${importMode === "replace" ? "Replaced all" : "Appended to existing"})`
    );
    onClose();
  };

  const columnNamesStr = columns.map((c) => c.name || c.id).join(", ");

  return (
    <div className="absolute inset-0 z-50 bg-surface flex flex-col animate-in fade-in duration-150">
      {/* Header — Matching Reference Image */}
      <div className="px-6 py-5 border-b border-line-subtle flex items-start justify-between bg-surface flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary-50 text-primary-fg-600-alt flex items-center justify-center border border-primary-100 shrink-0">
            <Upload className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h3 className="text-base font-bold text-fg">Import Option Rows</h3>
            <p className="text-xs text-fg-muted mt-0.5">
              Bulk CSV onboarding for <strong className="text-fg-secondary font-semibold">{compositeName}</strong>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-6 h-6 rounded-full bg-danger-500-alt hover:bg-danger-600-alt text-fg-on-emphasis flex items-center justify-center transition-colors cursor-pointer shadow-xs shrink-0"
          title="Close"
        >
          <X className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {/* CSV Tab Badge */}
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface border border-line rounded-xl text-xs font-semibold text-fg-soft shadow-2xs">
            <FileSpreadsheet className="w-3.5 h-3.5 text-fg-tertiary" />
            <span>CSV</span>
          </div>
        </div>

        {/* Guidance Text */}
        <p className="text-xs text-fg-tertiary leading-relaxed">
          Upload a CSV file to import options. Make sure your file follows the correct format.
        </p>

        {/* "Need a template?" Card — Exact Match to Reference Image */}
        <div className="p-3.5 bg-primary-50 border border-line-alt6 rounded-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-fg-600-alt flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-fg">Need a template?</div>
              <button
                type="button"
                onClick={() => generateSampleCsvForComposite(columns, compositeName)}
                className="text-[11px] text-primary-fg-600-alt font-medium hover:underline cursor-pointer block text-left"
              >
                Download our sample CSV file
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => generateSampleCsvForComposite(columns, compositeName)}
            className="px-3.5 py-1.5 bg-surface text-primary-fg-600-alt hover:bg-primary-50 border border-primary-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 stroke-[2.2]" />
            <span>Download</span>
          </button>
        </div>

        {/* Upload Dropzone — Matching Reference Image */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                processFile(e.target.files[0]);
              }
            }}
          />
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all ${
              isDragging
                ? "border-primary-500 bg-primary-50/50"
                : file
                ? "border-success-400 bg-success-50/30"
                : "border-line hover:border-primary-400 bg-surface hover:bg-surface-subtle/50"
            }`}
          >
            {file ? (
              <div className="space-y-1">
                <div className="w-10 h-10 rounded-full bg-success-100 text-success-fg-600 flex items-center justify-center mx-auto mb-2">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-fg-soft">{file.name}</p>
                <p className="text-[11px] text-fg-muted">
                  {(file.size / 1024).toFixed(1)} KB • {previewOptions.length} valid row(s) parsed
                </p>
                <p className="text-[10px] text-primary-fg-600 font-semibold pt-1">Click to choose a different file</p>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="w-11 h-11 rounded-full bg-surface-muted text-fg-muted-alt2 flex items-center justify-center mx-auto mb-2">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-xs font-semibold text-fg-secondary">Drag & drop your CSV file here</p>
                <p className="text-xs text-fg-subtle">
                  or <span className="text-primary-fg-600-alt font-semibold">click to browse</span>
                </p>
                <p className="text-[10px] text-fg-subtle pt-1">Maximum file size: 5MB</p>
              </div>
            )}
          </div>
        </div>

        {/* CSV Columns Box — Matching Reference Image */}
        <div>
          <label className="block text-xs font-semibold text-fg-secondary mb-1.5">CSV columns:</label>
          <div className="bg-surface-subtle border border-line rounded-xl px-3.5 py-2.5 text-xs font-mono text-fg-tertiary overflow-x-auto whitespace-nowrap select-all shadow-2xs">
            {columnNamesStr}
          </div>
        </div>

        {/* Errors Banner */}
        {errors.length > 0 && (
          <div className="p-3 bg-danger-50 border border-danger-200 rounded-xl space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-danger-fg-800">
              <AlertCircle className="w-4 h-4 text-danger-fg-600" />
              <span>Import Errors</span>
            </div>
            <ul className="list-disc list-inside text-xs text-danger-fg-700 pl-1">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Warnings Banner */}
        {warnings.length > 0 && (
          <div className="p-3 bg-warning-50 border border-warning-200 rounded-xl space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-warning-fg-800">
              <AlertCircle className="w-4 h-4 text-warning-fg-600" />
              <span>Import Warnings</span>
            </div>
            <ul className="list-disc list-inside text-xs text-warning-fg-700 pl-1">
              {warnings.map((warn, i) => (
                <li key={i}>{warn}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Import Mode Selector if file selected */}
        {previewOptions.length > 0 && (
          <div className="p-3 bg-surface-subtle border border-line rounded-xl space-y-2">
            <span className="text-[11px] font-bold text-fg-secondary uppercase tracking-wider block">
              Import Destination Mode
            </span>
            <div className="grid grid-cols-2 gap-2">
              <label
                className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs transition-all ${
                  importMode === "append"
                    ? "bg-surface border-primary-500 ring-1 ring-primary-500 text-primary-fg-900 font-semibold"
                    : "bg-surface border-line text-fg-secondary"
                }`}
              >
                <input
                  type="radio"
                  name="csvModeInDrawer"
                  checked={importMode === "append"}
                  onChange={() => setImportMode("append")}
                  className="w-3.5 h-3.5 text-primary-fg-600 accent-primary-600"
                />
                <div>
                  <div>Append</div>
                  <div className="text-[10px] text-fg-muted font-normal">
                    Keep {currentOptionsCount} + Add {previewOptions.length}
                  </div>
                </div>
              </label>
              <label
                className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs transition-all ${
                  importMode === "replace"
                    ? "bg-surface border-accent-rose-500 ring-1 ring-accent-rose-500 text-accent-rose-fg-900 font-semibold"
                    : "bg-surface border-line text-fg-secondary"
                }`}
              >
                <input
                  type="radio"
                  name="csvModeInDrawer"
                  checked={importMode === "replace"}
                  onChange={() => setImportMode("replace")}
                  className="w-3.5 h-3.5 text-accent-rose-fg-600 accent-accent-rose-600"
                />
                <div>
                  <div>Replace All</div>
                  <div className="text-[10px] text-fg-muted font-normal">
                    Overwrite with {previewOptions.length}
                  </div>
                </div>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Footer — Matching Reference Image */}
      <div className="px-6 py-4 border-t border-line-subtle flex items-center justify-end gap-3 bg-surface flex-shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold text-fg-tertiary hover:text-fg-soft px-3 py-2 cursor-pointer transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={previewOptions.length === 0 || errors.length > 0}
          className={`inline-flex items-center gap-1.5 px-5 py-2.5 font-semibold text-xs rounded-xl shadow-2xs transition-colors ${
            previewOptions.length > 0 && errors.length === 0
              ? "bg-primary-600-alt hover:bg-primary-700-alt text-fg-on-emphasis cursor-pointer"
              : "bg-neutral-solid-muted-alt2 text-fg-on-emphasis cursor-not-allowed opacity-80"
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Import Options</span>
        </button>
      </div>
    </div>
  );
}

export interface StringFormulaItem {
  id: string;
  type: "placeholder" | "value";
  fieldKey?: string;
  value?: string;
  separator?: string;
}

export function computeTemplateFromStringItems(items: StringFormulaItem[]): string {
  if (!items || items.length === 0) return "";
  return items
    .map((item, idx) => {
      const part = item.type === "placeholder" ? (item.fieldKey ? `{${item.fieldKey}}` : "") : (item.value || "");
      const isLast = idx === items.length - 1;
      const sep = !isLast ? (item.separator !== undefined ? item.separator : "") : "";
      return part + sep;
    })
    .join("");
}

export function parseTemplateToStringItems(template: string, defaultFieldKey: string = ""): StringFormulaItem[] {
  if (!template) {
    return [
      { id: "s-1", type: "placeholder", fieldKey: defaultFieldKey, separator: "" },
      { id: "s-2", type: "value", value: "_hi", separator: "" },
    ];
  }

  const items: StringFormulaItem[] = [];
  const regex = /({[a-zA-Z0-9_]+})/g;
  const parts = template.split(regex).filter(Boolean);

  parts.forEach((p, idx) => {
    if (p.startsWith("{") && p.endsWith("}")) {
      const fieldKey = p.slice(1, -1);
      items.push({
        id: `s-${idx + 1}-${Date.now()}`,
        type: "placeholder",
        fieldKey,
        separator: "",
      });
    } else {
      items.push({
        id: `s-${idx + 1}-${Date.now()}`,
        type: "value",
        value: p,
        separator: "",
      });
    }
  });

  return items.length > 0
    ? items
    : [
        { id: "s-1", type: "placeholder", fieldKey: defaultFieldKey, separator: "" },
        { id: "s-2", type: "value", value: "_hi", separator: "" },
      ];
}

interface FieldFormState {
  label: string;
  key: string;
  module: Exclude<FieldModule, "deal">;
  selectedModules: Exclude<FieldModule, "deal">[];
  primaryCategory: PrimaryFieldTypeCategory;
  placeholder: string;
  tooltip: string;
  required: boolean;
  requiredStages: string[];
  showAlways: boolean;
  userVisibility: boolean;
  visibleToUserIds: string[];
  visibleToDepartmentIds: string[];
  visibilityType?: "all" | "department" | "user";
  sectionId: string;
  scopingRules: ScopingRule[];
  contactCategories: string[];
  processIds: string[];
  permissions: FieldPermissions;

  // Text configuration
  textMode: "short" | "paragraph";
  maxChars?: number;
  richText: boolean;

  // Date & Time configuration
  dateTimeIsRange: boolean;
  dateTimeCapture: "date" | "time" | "both";
  dateFormat: string;
  timeFormat: "12h" | "24h";
  timezone: string;
  minDate?: string;
  maxDate?: string;

  // Composite field configuration
  compositeDisplayMode: "table" | "group";
  tableColumns: TableColumnConfig[];
  primarySubFieldId?: string;
  minEntries?: number;
  maxEntries?: number;

  // Media configuration
  mediaType: "document" | "image" | "audio" | "video" | "any";
  acceptedFormats: string[];
  maxFileSizeMB: number;
  allowMultipleFiles: boolean;
  maxFiles?: number;

  // Chart configuration
  chartType: "blank" | "image";
  chartImageUrl?: string;

  // Number configuration
  numberMode?: "single" | "range";
  maxCap?: number;
  minRange?: number;
  maxRange?: number;

  // Phone configuration
  phoneShowCountryCode: boolean;
  phoneCountryDisplay?: "name" | "code";
  phoneShowFlags: boolean;
  phoneFormat: string;

  // Rating / Currency
  currency: string;
  maxRating: number;

  // List Redesign configuration
  listValueType: ListValueType;
  inheritedFieldKey: string;
  liveSync: boolean;
  options: FieldOption[];
  selectionMode: "single" | "multiple";
  allowSearch: boolean;
  sortOrder: "manual" | "alphabetical_asc" | "alphabetical_desc" | "recent";
  liveLinkedFieldKey: string;

  // New List configuration
  newListSourceMode: NewListSourceMode;
  newListManualType: "single" | "multiple";
  newListSourceCompositeKey: string;
  newListColumnConfigs: OptionListColumnConfig[];
  advanceListId: string;
  allowCustomOptions?: boolean;

  // CRM Bind configuration
  crmBindModule: CrmBindModule;
  crmBindSelectionMode: "single" | "multiple";
  crmBindDisplayField?: string;
  crmBindPrimaryKeyField?: string;
  crmBindIsPrimaryLookup?: boolean;

  // Formula & Static for number and money
  numberValueMode?: "static" | "formula";
  formulaTerms?: FormulaTerm[];
  formulaTemplate?: string;
  stringFormulaItems?: StringFormulaItem[];
  staticNumberValue?: number | "";

  // Group binding configuration
  groupBindingEnabled?: boolean;
  groupBindingPrimarySubFieldId?: string;
  groupBindingSecondarySubFieldId?: string;
  groupBindingRules?: GroupBindingRule[];

  // Default value
  defaultValue?: any;
}

function resolvePrimaryCategory(f: FieldDefinition): PrimaryFieldTypeCategory {
  const t = f.inputType;
  if (t === "new_list" || f.newListConfig !== undefined) return "new_list";
  if (
    f.compositeDisplayMode !== undefined ||
    t === "table" ||
    t === "group" ||
    t === "group_repeatable" ||
    (t === "list_open" && (f.listEntryType === "structured" || (f.subFields && f.subFields.length > 0))) ||
    (f.tableColumns && f.tableColumns.length > 0 && t !== "list_select" && t !== "multiselect" && !f.listConfig) ||
    (f.subFields && f.subFields.length > 0 && t !== "list_select" && t !== "multiselect" && !f.listConfig)
  ) {
    return "composite";
  }
  if (t === "text" || t === "textarea" || t === "richtext") return "text";
  if ((t as any) === "string") return "string";
  if (t === "number") return "number";
  if (t === "date" || t === "date_time" || t === "time") return "date_time";
  if (t === "money") return "money";
  if (t === "tel") return "tel";
  if (t === "email") return "email";
  if (t === "link") return "link";
  if (t === "whatsapp_link") return "whatsapp_link";
  if (t === "yes_no") return "yes_no";
  if (t === "rating") return "rating";
  if (t === "crm_bind") return "crm_bind";
  if (t === "file") return "media";
  if (t === "signature" || t === "drawing") return "signature";
  if (t === "chart") return "chart";
  if (t === "user") return "user";
  if (t === "list_select" || t === "list_open" || t === "select" || t === "multiselect" || t === "list") return "list";
  return "text";
}

function defaultForm(module: Exclude<FieldModule, "deal">, initialCategory: PrimaryFieldTypeCategory = "text"): FieldFormState {
  return {
    label: "",
    key: "",
    module,
    selectedModules: [module],
    primaryCategory: initialCategory,
    placeholder: "",
    tooltip: "",
    required: false,
    requiredStages: [],
    showAlways: true,
    userVisibility: true,
    visibleToUserIds: [],
    visibleToDepartmentIds: [],
    visibilityType: "all",
    sectionId: "",
    scopingRules: [],
    contactCategories: [],
    processIds: [],
    permissions: {
      canHide: true,
      canEdit: true,
      canAddOptions: true,
      canDelete: true,
    },
    // Text
    textMode: "short",
    maxChars: undefined,
    richText: false,
    // Date
    dateTimeIsRange: false,
    dateTimeCapture: "date",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "12h",
    timezone: "Local",
    minDate: undefined,
    maxDate: undefined,
    // Composite
    compositeDisplayMode: "table",
    tableColumns: [],
    minEntries: undefined,
    maxEntries: undefined,
    // Media
    mediaType: "document",
    acceptedFormats: getAllMediaFormats("document"),
    maxFileSizeMB: 10,
    allowMultipleFiles: false,
    maxFiles: undefined,
    // Chart
    chartType: "blank",
    chartImageUrl: undefined,
    // Number
    numberMode: "single",
    maxCap: undefined,
    minRange: undefined,
    maxRange: undefined,
    // Phone
    phoneShowCountryCode: true,
    phoneCountryDisplay: "code",
    phoneShowFlags: true,
    phoneFormat: "(XXX) XXX-XXXX",
    // Rating / Currency
    currency: "INR",
    maxRating: 5,
    // List Redesign
    listValueType: "text",
    inheritedFieldKey: "",
    liveSync: false,
    options: [],
    selectionMode: "single",
    allowSearch: true,
    sortOrder: "manual",
    liveLinkedFieldKey: "",
    allowCustomOptions: false,
    // New List
    newListSourceMode: "manual",
    newListManualType: "single",
    newListSourceCompositeKey: "",
    newListColumnConfigs: [],
    advanceListId: "",
    // CRM Bind
    crmBindModule: "teamMember",
    crmBindSelectionMode: "single",
    crmBindDisplayField: "",
    crmBindPrimaryKeyField: "",
    crmBindIsPrimaryLookup: false,
    defaultValue: undefined,
    numberValueMode: "static",
    formulaTerms: [],
    formulaTemplate: "",
    stringFormulaItems: [
      { id: "s-1", type: "placeholder", fieldKey: "", separator: "" },
      { id: "s-2", type: "value", value: "_hi", separator: "" },
    ],
    staticNumberValue: "",
  };
}

export function initFormFromField(f: FieldDefinition): FieldFormState {
  let rules: ScopingRule[] = f.scopingRules ? [...f.scopingRules] : [];
  if (rules.length === 0 && (f.industryCategory || f.industry || (f.locations && f.locations.length > 0))) {
    rules = [
      {
        id: `rule_legacy_${Date.now()}`,
        industryCategory: f.industryCategory || "All",
        industries: f.industry && f.industry !== "All" ? [f.industry] : [],
        locations: f.locations && f.locations.length > 0 && !f.locations.includes("All") ? f.locations : [],
      },
    ];
  }

  const primaryCategory = resolvePrimaryCategory(f);
  const rawModules: Exclude<FieldModule, "deal">[] = [
    f.module as Exclude<FieldModule, "deal">,
    ...((f.reusableModules as Exclude<FieldModule, "deal">[]) || []),
  ];
  const selectedModules = Array.from(new Set(rawModules)).filter(Boolean);

  const isMultiSelect = f.inputType === "multiselect" || f.selectionMode === "multiple";

  const rawOptions = f.options ?? [];

  const typedOptions: FieldOption[] = rawOptions.map((opt, idx) => ({
    id: opt.id || idx + 1,
    label: opt.label,
    value: opt.value,
    index: opt.index ?? idx + 1,
  }));

  const tableColumns: TableColumnConfig[] = f.tableColumns
    ? f.tableColumns.map((col) => ({ ...col, placeholder: col.placeholder ?? "" }))
    : f.subFields
    ? f.subFields.map((sf) => ({
        id: sf.id,
        name: sf.name,
        type: sf.inputType === "list_select" ? "Select" : sf.inputType === "money" ? "Money" : sf.inputType === "number" ? "Number" : sf.inputType === "date" ? "Date" : sf.inputType === "date_time" ? "Date & Time" : sf.inputType === "textarea" ? "Long Text" : sf.inputType === "yes_no" ? "Yes / No" : sf.inputType === "email" ? "Email" : sf.inputType === "tel" ? "Phone" : sf.inputType === "link" ? "Link" : sf.inputType === "rating" ? "Rating" : sf.inputType === "crm_bind" ? "Link to Mantra Entities" : "Text",
        inputType: sf.inputType,
        placeholder: sf.placeholder ?? "",
        options: sf.options,
        currency: sf.currency,
        selectionMode: sf.selectionMode || "single",
        crmBindConfig: sf.crmBindConfig,
        maxRating: sf.maxRating || 5,
        listBindConfig: sf.listBindConfig,
        defaultValue: sf.defaultValue,
      }))
    : [
        { id: "col_1", name: "Item Name", type: "Text", placeholder: "e.g. Consulting Hours" },
        { id: "col_2", name: "Quantity", type: "Number", placeholder: "e.g. 1" },
        { id: "col_3", name: "Unit Price", type: "Money", currency: "INR", placeholder: "e.g. 500.00" },
      ];

  return {
    label: f.label,
    key: f.key,
    module: f.module as Exclude<FieldModule, "deal">,
    selectedModules: selectedModules.length > 0 ? selectedModules : [f.module as Exclude<FieldModule, "deal">],
    primaryCategory,
    placeholder: f.placeholder ?? "",
    tooltip: f.tooltip || (f as any).helpText || "",
    required: Boolean(f.required),
    requiredStages: f.requiredStages ? [...f.requiredStages] : [],
    showAlways: f.showAlways !== false,
    userVisibility: f.userVisibility !== false,
    visibleToUserIds: f.visibleToUserIds ? f.visibleToUserIds.map(String) : [],
    visibleToDepartmentIds: f.visibleToDepartmentIds ? f.visibleToDepartmentIds.map(String) : [],
    visibilityType: f.visibilityType || "all",
    sectionId: f.sectionId ?? "",
    scopingRules: rules,
    contactCategories: f.contactCategories ? [...f.contactCategories] : [],
    processIds: f.processIds ? [...f.processIds] : [],
    permissions: {
      canHide: f.permissions?.canHide !== false,
      canEdit: f.permissions?.canEdit !== false,
      canAddOptions: f.permissions?.canAddOptions !== false,
      canDelete: f.permissions?.canDelete !== false,
    },
    // Text
    textMode: f.textConfig?.textMode || (f.inputType === "textarea" || f.inputType === "richtext" ? "paragraph" : "short"),
    maxChars: f.textConfig?.maxChars,
    richText: f.textConfig?.richText ?? (f.inputType === "richtext"),
    // Date
    dateTimeIsRange: Boolean(f.dateConfig?.isRange),
    dateTimeCapture: f.dateConfig?.capture || (f.inputType === "time" ? "time" : f.inputType === "date_time" ? "both" : "date"),
    dateFormat: f.dateConfig?.dateFormat || "DD/MM/YYYY",
    timeFormat: f.dateConfig?.timeFormat || "12h",
    timezone: f.dateConfig?.timezone || "Local",
    minDate: f.dateConfig?.minDate,
    maxDate: f.dateConfig?.maxDate,
    // Composite
    compositeDisplayMode: f.compositeDisplayMode || (f.inputType === "group" || f.inputType === "group_repeatable" ? "group" : "table"),
    tableColumns,
    minEntries: f.minEntries,
    maxEntries: f.maxEntries,
    // Media
    mediaType: f.mediaConfig?.mediaType || "document",
    acceptedFormats: f.mediaConfig?.acceptedFormats || getAllMediaFormats((f.mediaConfig?.mediaType || "document") as MediaCategory),
    maxFileSizeMB: f.mediaConfig?.maxFileSizeMB || 10,
    allowMultipleFiles: Boolean(f.mediaConfig?.allowMultiple),
    maxFiles: f.mediaConfig?.maxFiles,
    // Chart
    chartType: f.chartConfig?.chartType || "blank",
    chartImageUrl: f.chartConfig?.imageUrl,
    // Number
    numberMode: f.numberConfig?.numberMode === "range" ? "range" : "single",
    maxCap: f.numberConfig?.numberMode === "integer" ? f.numberConfig?.max : undefined,
    minRange: f.numberConfig?.min,
    maxRange: f.numberConfig?.max,
    // Phone
    phoneShowCountryCode: f.phoneConfig?.showCountryCode !== false,
    phoneCountryDisplay: f.phoneConfig?.countryCodeDisplay || "code",
    phoneShowFlags: f.phoneConfig?.showFlags ?? true,
    phoneFormat: f.phoneConfig?.numberFormat || "(XXX) XXX-XXXX",
    // Rating / Currency
    currency: f.currency || "INR",
    maxRating: f.maxRating || 5,
    // List Redesign
    listValueType: (f.listConfig?.valueType as ListValueType) || "text",
    inheritedFieldKey: f.listConfig?.inheritedFieldKey || "",
    liveSync: Boolean(f.listConfig?.liveLinkedFieldKey),
    options: typedOptions,
    selectionMode: isMultiSelect ? "multiple" : "single",
    allowSearch: f.listConfig?.allowSearch !== false && f.newListConfig?.allowSearch !== false,
    sortOrder: f.listConfig?.sortOrder || f.newListConfig?.sortOrder || "manual",
    liveLinkedFieldKey: f.listConfig?.liveLinkedFieldKey || "",
    allowCustomOptions: Boolean(f.newListConfig?.allowCustomOptions ?? f.listConfig?.allowCustomOptions),
    // New List
    newListSourceMode: f.newListConfig?.sourceMode || (f.newListConfig?.optionList?.sourceCompositeFieldKey ? "option_list" : "manual"),
    newListManualType: f.newListConfig?.manualType || (isMultiSelect ? "multiple" : "single"),
    newListSourceCompositeKey: f.newListConfig?.optionList?.sourceCompositeFieldKey || "",
    newListColumnConfigs: f.newListConfig?.optionList?.columns || [],
    advanceListId: f.newListConfig?.advanceListId || "",
    // CRM Bind
    crmBindModule: f.crmBindConfig?.sourceModule || "client",
    crmBindSelectionMode: f.crmBindConfig?.selectionMode || "single",
    crmBindDisplayField: f.crmBindConfig?.displayField || "",
    crmBindPrimaryKeyField: f.crmBindConfig?.primaryKeyField || "",
    crmBindIsPrimaryLookup: Boolean(f.crmBindConfig?.isPrimaryLookup),
    defaultValue: f.defaultValue,
    // Formula / Static for Number and Money
    numberValueMode: (f.formulaConfig?.mode as ("static" | "formula")) || "static",
    formulaTerms: f.formulaConfig?.terms || [],
    formulaTemplate: f.formulaConfig?.template || (
      f.formulaConfig?.terms && f.formulaConfig.terms.length > 0
        ? f.formulaConfig.terms.map(t => `{${t.fieldKey}}${t.operator !== undefined ? t.operator : ""}`).join("")
        : ""
    ),
    stringFormulaItems: (f.formulaConfig as any)?.stringTerms && Array.isArray((f.formulaConfig as any).stringTerms) && (f.formulaConfig as any).stringTerms.length > 0
      ? (f.formulaConfig as any).stringTerms
      : parseTemplateToStringItems(f.formulaConfig?.template || ""),
    staticNumberValue: f.formulaConfig?.staticValue ?? "",
    // Group Binding
    primarySubFieldId: f.primarySubFieldId || f.primaryColumnId || (f.tableColumns?.[0]?.id ?? f.subFields?.[0]?.id ?? ""),
    groupBindingEnabled: Boolean(f.groupBindingConfig?.enabled),
    groupBindingPrimarySubFieldId: f.groupBindingConfig?.primarySubFieldId || "",
    groupBindingSecondarySubFieldId: f.groupBindingConfig?.secondarySubFieldId || "",
    groupBindingRules:
      f.groupBindingConfig?.rules && f.groupBindingConfig.rules.length > 0
        ? f.groupBindingConfig.rules.map((r) => ({
            ...r,
            secondarySubFieldIds:
              r.secondarySubFieldIds && r.secondarySubFieldIds.length > 0
                ? r.secondarySubFieldIds
                : r.secondarySubFieldId
                ? [r.secondarySubFieldId]
                : [],
          }))
        : f.groupBindingConfig?.primarySubFieldId || f.groupBindingConfig?.secondarySubFieldId
        ? [
            {
              id: `bind-legacy-0`,
              primarySubFieldId: f.groupBindingConfig.primarySubFieldId || "",
              secondarySubFieldId: f.groupBindingConfig.secondarySubFieldId || "",
              secondarySubFieldIds: f.groupBindingConfig.secondarySubFieldId
                ? [f.groupBindingConfig.secondarySubFieldId]
                : [],
              bindingType: f.groupBindingConfig.bindingType || "options_filter",
            },
          ]
        : [],
  };
}

export const fieldToForm = initFormFromField;

export interface AdminFieldDrawerProps {
  field: FieldDefinition | null;
  initialModule: Exclude<FieldModule, "deal">;
  sections?: SectionDefinition[];
  isScribeSeed?: boolean;
  isAdmin?: boolean;
  hideAdminControls?: boolean;
  /** True only on the /admin fields page: shows Admin Control (scope + permissions). Client-side modals never show it. */
  adminRoute?: boolean;
  lockModule?: boolean;
  lockCategory?: boolean;
  initialCategory?: PrimaryFieldTypeCategory;
  initialContactCategory?: string;
  zIndex?: number;
  activeProcessId?: string;
  activeProcessName?: string;
  processStages?: Array<{ id: string; name: string; color?: string }>;
  onClose: () => void;
  onSaved?: (field: FieldDefinition) => void;
  onHide?: (field: FieldDefinition) => void;
}

function extractTermsFromTemplate(template?: string): FormulaTerm[] {
  if (!template) return [];
  const matches = template.match(/{([a-zA-Z0-9_]+)}/g);
  if (!matches) return [];
  return matches.map((m) => ({ fieldKey: m.slice(1, -1) }));
}

export function AdminFieldDrawer({
  field,
  initialModule,
  sections = [],
  isScribeSeed = false,
  isAdmin = true,
  hideAdminControls = false,
  adminRoute = false,
  lockModule = false,
  lockCategory = false,
  initialCategory,
  initialContactCategory,
  zIndex = 10001,
  activeProcessId,
  activeProcessName,
  processStages,
  onClose,
  onSaved,
  onHide,
}: AdminFieldDrawerProps) {
  const { addCustomField, updateCustomField, deleteCustomField, getAllFields } = useFieldRegistry();
  const availableContactCategories = useContactCategories();
  const [newCustomCategoryInput, setNewCustomCategoryInput] = useState("");
  const [showAddCustomCategoryBox, setShowAddCustomCategoryBox] = useState(false);
  const isEdit = field !== null;
  const isClientReadOnly = !isAdmin && isEdit && field?.permissions?.canEdit === false;
  const isReadOnly = isScribeSeed || isClientReadOnly;
  const canClientDelete = isEdit && field && (isAdmin || field.permissions?.canDelete !== false);
  const canClientHide = isEdit && field && (isAdmin || field.permissions?.canHide !== false);
  const canClientAddOptions = isAdmin || field?.permissions?.canAddOptions !== false;

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(() => getStoredTeamMembers());
  const [teamPickerOpen, setTeamPickerOpen] = useState(false);
  const teamPickerRef = useRef<HTMLDivElement>(null);
  const formulaInputRef = useRef<HTMLInputElement>(null);

  const insertFieldIntoFormula = (fieldKey: string) => {
    if (!fieldKey) return;
    const token = `{${fieldKey}}`;
    const input = formulaInputRef.current;
    if (!input) {
      setForm((p) => ({
        ...p,
        formulaTemplate: (p.formulaTemplate || "") + token,
      }));
      return;
    }

    const currentVal = form.formulaTemplate || "";
    const start = input.selectionStart ?? currentVal.length;
    const end = input.selectionEnd ?? currentVal.length;
    const nextVal = currentVal.substring(0, start) + token + currentVal.substring(end);

    setForm((p) => ({
      ...p,
      formulaTemplate: nextVal,
    }));

    setTimeout(() => {
      input.focus();
      input.setSelectionRange(start + token.length, start + token.length);
    }, 10);
  };

  const hasActiveProcessContext = Boolean(
    activeProcessId || activeProcessName || (processStages && processStages.length > 0)
  );

  const [form, setForm] = useState<FieldFormState>(() => {
    const stored = getStoredProcesses();
    const targetProc = stored.find(
      (p) =>
        (activeProcessId && (p.id === activeProcessId || p.name === activeProcessId)) ||
        (activeProcessName &&
          (p.name.toLowerCase() === activeProcessName.toLowerCase() || p.id === activeProcessName))
    );

    let inheritedRules: ScopingRule[] = [];
    if (targetProc) {
      if (targetProc.scopingRules && targetProc.scopingRules.length > 0) {
        inheritedRules = targetProc.scopingRules.map((r, i) => ({
          id: `rule_inherited_${i}_${Date.now()}`,
          industryCategory: r.industryCategory || "All",
          industries: r.industries || [],
          locations: r.locations || [],
        }));
      } else if (targetProc.industryCategory || targetProc.industry || (targetProc.locations && targetProc.locations.length > 0)) {
        inheritedRules = [{
          id: `rule_inherited_${Date.now()}`,
          industryCategory: targetProc.industryCategory || "All",
          industries: targetProc.industry && targetProc.industry !== "All" ? [targetProc.industry] : [],
          locations: targetProc.locations && !targetProc.locations.includes("All") ? targetProc.locations : [],
        }];
      }
    }

    if (isEdit) {
      const init = initFormFromField(field!);
      const finalCats = init.contactCategories && init.contactCategories.length > 0
        ? init.contactCategories
        : (initialContactCategory ? [initialContactCategory] : (init.module === "client" ? ["Lead"] : []));
      const finalProcessIds = activeProcessId && (!init.processIds || init.processIds.length === 0)
        ? [activeProcessId]
        : (targetProc && (!init.processIds || init.processIds.length === 0) ? [targetProc.id] : init.processIds);
      const finalRules = (!init.scopingRules || init.scopingRules.length === 0) && inheritedRules.length > 0
        ? inheritedRules
        : init.scopingRules;
      return { ...init, contactCategories: finalCats, processIds: finalProcessIds, scopingRules: finalRules };
    }

    const def = defaultForm(initialModule, initialCategory || "text");
    const initialCats = initialContactCategory
      ? [initialContactCategory]
      : (initialModule === "client" ? ["Lead"] : []);
    const resolvedProcessIds = activeProcessId ? [activeProcessId] : (targetProc ? [targetProc.id] : def.processIds);
    return {
      ...def,
      contactCategories: def.contactCategories.length > 0 ? def.contactCategories : initialCats,
      processIds: resolvedProcessIds,
      scopingRules: inheritedRules.length > 0 ? inheritedRules : def.scopingRules,
    };
  });

  const [typePickerOpen, setTypePickerOpen] = useState(false);
  const [modulePickerOpen, setModulePickerOpen] = useState(false);
  const [processPickerOpen, setProcessPickerOpen] = useState(false);
  const [existingFieldPickerOpen, setExistingFieldPickerOpen] = useState(false);
  const [fieldSettingsOpen, setFieldSettingsOpen] = useState(false);
  const [scopeDropdownOpen, setScopeDropdownOpen] = useState(false);
  const [permissionsDropdownOpen, setPermissionsDropdownOpen] = useState(false);
  const [csvImportModalOpen, setCsvImportModalOpen] = useState(false);
  const [allProcesses, setAllProcesses] = useState<Process[]>(getStoredProcesses);
  const [errors, setErrors] = useState<{ label?: string }>({});

  // Advance List 2 State & Store Listener
  const [advanceLists, setAdvanceLists] = useState<AdvanceListDefinition[]>(() => getStoredAdvanceLists());
  const [advanceListDrawerOpen, setAdvanceListDrawerOpen] = useState(false);
  const [advanceListEditingDef, setAdvanceListEditingDef] = useState<AdvanceListDefinition | null>(null);

  useEffect(() => {
    const handler = (e: any) => {
      if (e?.detail && Array.isArray(e.detail)) {
        setAdvanceLists(e.detail);
      } else {
        setAdvanceLists(getStoredAdvanceLists());
      }
    };
    window.addEventListener(ADVANCE_LIST_STORE_EVENT, handler);
    return () => window.removeEventListener(ADVANCE_LIST_STORE_EVENT, handler);
  }, []);

  const selectedAdvanceListDef = useMemo(() => {
    if (!form.advanceListId) return undefined;
    return advanceLists.find((l) => l.id === form.advanceListId);
  }, [advanceLists, form.advanceListId]);

  const handleSelectAdvanceList = (listId: string, customListPool?: AdvanceListDefinition[]) => {
    const pool = customListPool && customListPool.length > 0
      ? customListPool
      : advanceLists.length > 0
      ? advanceLists
      : getStoredAdvanceLists();
    const targetList = pool.find((l) => l.id === listId) || getStoredAdvanceLists().find((l) => l.id === listId);
    if (!targetList) {
      setForm((p) => ({
        ...p,
        advanceListId: "",
        options: [],
      }));
      return;
    }

    const primaryCol = targetList.columns.find((c) => c.isPrimary) || targetList.columns[0];
    const listOptions: FieldOption[] = (targetList.rows || []).map((row, idx) => {
      const primaryVal = row.values[primaryCol?.id || ""];
      const label = primaryVal !== undefined && primaryVal !== null && String(primaryVal).trim() !== ""
        ? String(primaryVal)
        : row.label || `Item #${idx + 1}`;

      return {
        id: row.id || Date.now() + idx,
        label,
        value: row.values,
        index: idx + 1,
        isDefault: Boolean(row.isDefault),
      };
    });

    setForm((p) => ({
      ...p,
      advanceListId: listId,
      options: listOptions,
    }));
  };

  const typePickerRef = useRef<HTMLDivElement>(null);
  const modulePickerRef = useRef<HTMLDivElement>(null);
  const processPickerRef = useRef<HTMLDivElement>(null);
  const existingFieldPickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleUpdate = () => setAllProcesses(getStoredProcesses());
    const handleTeamUpdate = () => setTeamMembers(getStoredTeamMembers());
    window.addEventListener(PROCESS_STORE_EVENT, handleUpdate);
    window.addEventListener(TEAM_STORE_EVENT, handleTeamUpdate);
    window.addEventListener("storage", handleUpdate);
    window.addEventListener("storage", handleTeamUpdate);
    return () => {
      window.removeEventListener(PROCESS_STORE_EVENT, handleUpdate);
      window.removeEventListener(TEAM_STORE_EVENT, handleTeamUpdate);
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("storage", handleTeamUpdate);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (typePickerRef.current && !typePickerRef.current.contains(e.target as Node)) {
        setTypePickerOpen(false);
      }
      if (modulePickerRef.current && !modulePickerRef.current.contains(e.target as Node)) {
        setModulePickerOpen(false);
      }
      if (processPickerRef.current && !processPickerRef.current.contains(e.target as Node)) {
        setProcessPickerOpen(false);
      }
      if (existingFieldPickerRef.current && !existingFieldPickerRef.current.contains(e.target as Node)) {
        setExistingFieldPickerOpen(false);
      }
      if (teamPickerRef.current && !teamPickerRef.current.contains(e.target as Node)) {
        setTeamPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const availableProcesses = useMemo(() => {
    if (!form.scopingRules || form.scopingRules.length === 0) return allProcesses;
    return allProcesses.filter((proc) => {
      return form.scopingRules.some((rule) => {
        const rCat = rule.industryCategory?.trim();
        const rInds = (rule.industries || []).map((i) => i.trim()).filter((i) => i && i !== "All" && i !== "*");
        const rLocs = (rule.locations || []).map((l) => l.trim()).filter((l) => l && l !== "All" && l !== "*");
        const hasCat = Boolean(rCat && rCat !== "All" && rCat !== "*");
        const hasInd = rInds.length > 0;
        const hasLoc = rLocs.length > 0;
        if (!hasCat && !hasInd && !hasLoc) return true;
        if (hasCat && proc.industryCategory && proc.industryCategory !== "All") {
          if (proc.industryCategory.toLowerCase() !== rCat!.toLowerCase()) return false;
        }
        if (hasInd && proc.industry && proc.industry !== "All") {
          if (!rInds.some((ind) => ind.toLowerCase() === proc.industry!.toLowerCase())) return false;
        }
        if (hasLoc && proc.locations && proc.locations.length > 0 && !proc.locations.includes("All")) {
          const hasLocationOverlap = proc.locations.some((pl) =>
            rLocs.some((rl) => rl.toLowerCase() === pl.toLowerCase())
          );
          if (!hasLocationOverlap) return false;
        }
        return true;
      });
    });
  }, [allProcesses, form.scopingRules]);

  const availableStagesForProcess = useMemo(() => {
    if (!form.selectedModules.includes("process") && form.module !== "process") return [];

    // 1. Explicit processStages passed directly
    if (processStages && processStages.length > 0) {
      return processStages.map((s) => ({ id: s.name, name: s.name, color: s.color }));
    }

    // 2. Explicit active process context (by ID or name)
    if (activeProcessId || activeProcessName) {
      const targetProc = allProcesses.find(
        (p) =>
          (activeProcessId && (p.id === activeProcessId || p.name === activeProcessId)) ||
          (activeProcessName &&
            (p.name.toLowerCase() === activeProcessName.toLowerCase() || p.id === activeProcessName))
      );
      if (targetProc && targetProc.stages && targetProc.stages.length > 0) {
        return targetProc.stages.map((st) => ({ id: st.name, name: st.name, color: st.color }));
      }
    }

    // 3. Fallback to scoped processIds if selected
    const targetProcesses = form.processIds.length > 0
      ? availableProcesses.filter((p) => form.processIds.includes(p.id) || form.processIds.includes(p.name))
      : availableProcesses;

    const stageMap = new Map<string, string>();
    targetProcesses.forEach((p) => {
      (p.stages || []).forEach((st) => {
        if (st.name && !stageMap.has(st.name)) {
          stageMap.set(st.name, st.name);
        }
      });
    });
    return Array.from(stageMap.keys()).map((name) => ({ id: name, name }));
  }, [form.selectedModules, form.module, form.processIds, availableProcesses, processStages, activeProcessId, activeProcessName, allProcesses]);

  const targetProcessesForRequirement = useMemo(() => {
    // 1. Explicit processStages passed directly (e.g. from client overview or record view)
    if (processStages && processStages.length > 0) {
      return [{
        id: activeProcessId || "active_proc",
        name: activeProcessName || "Active Process",
        stages: processStages.map((st) => ({ id: st.id || st.name, name: st.name, color: st.color })),
        assignedToUserId: 0,
        description: "",
        aiSettings: {} as any,
      }];
    }

    // 2. Explicit active process context by ID or name
    if (activeProcessId || activeProcessName) {
      const target = allProcesses.find(
        (p) =>
          (activeProcessId && (p.id === activeProcessId || p.name === activeProcessId)) ||
          (activeProcessName &&
            (p.name.toLowerCase() === activeProcessName.toLowerCase() || p.id === activeProcessName))
      );
      if (target) return [target];
    }

    // 3. Scoped processIds if specified
    if (form.processIds && form.processIds.length > 0 && !form.processIds.includes("all")) {
      const filtered = availableProcesses.filter((p) => form.processIds.includes(p.id) || form.processIds.includes(p.name));
      if (filtered.length > 0) return filtered;
    }

    return availableProcesses.length > 0 ? availableProcesses : (allProcesses.length > 0 ? [allProcesses[0]] : []);
  }, [form.processIds, availableProcesses, allProcesses, activeProcessId, activeProcessName, processStages]);

  // Existing fields in current primary module
  const allFieldsInPrimaryModule = useMemo(() => {
    try {
      return getAllFields(form.module);
    } catch {
      return [];
    }
  }, [getAllFields, form.module]);

  const availableFieldsForComposite = useMemo(() => {
    return allFieldsInPrimaryModule.filter(
      (f) =>
        f.key !== form.key &&
        f.inputType !== "table" &&
        f.inputType !== "group" &&
        f.inputType !== "group_repeatable"
    );
  }, [allFieldsInPrimaryModule, form.key]);

  // Existing List fields in this module for Mode 2 (Copy options) and Live Link Option
  const availableListFieldsInModule = useMemo(() => {
    return allFieldsInPrimaryModule.filter(
      (f) =>
        f.key !== form.key &&
        (f.inputType === "list_select" ||
          f.inputType === "select" ||
          f.inputType === "multiselect" ||
          f.inputType === "list" ||
          (f.options && f.options.length > 0))
    );
  }, [allFieldsInPrimaryModule, form.key]);

  // Existing Composite fields in this module for "New List" Mode 2 (Option List)
  const availableCompositeFieldsInModule = useMemo(() => {
    return allFieldsInPrimaryModule.filter(
      (f) =>
        f.key !== form.key &&
        (f.inputType === "table" ||
          f.inputType === "group" ||
          f.inputType === "group_repeatable" ||
          (f.tableColumns && f.tableColumns.length > 0) ||
          (f.subFields && f.subFields.length > 0) ||
          f.compositeDisplayMode !== undefined)
    );
  }, [allFieldsInPrimaryModule, form.key]);

  const selectedCompositeDef = useMemo(() => {
    if (!form.newListSourceCompositeKey) return undefined;
    return allFieldsInPrimaryModule.find((f) => f.key === form.newListSourceCompositeKey);
  }, [allFieldsInPrimaryModule, form.newListSourceCompositeKey]);

  const selectedCompositeColumns: SubFieldConfig[] = useMemo(() => {
    if (!selectedCompositeDef) return [];
    const baseCols = resolveColumnsOrSubFields(selectedCompositeDef);
    return baseCols.map((col): SubFieldConfig => {
      const matchedField = allFieldsInPrimaryModule.find((f) => 
        f.key === col.id || 
        col.id.startsWith(`col_${f.key}_`) || 
        col.id.startsWith(`col_${f.key}__`) || 
        f.label.toLowerCase() === col.name.toLowerCase()
      );
      if (matchedField) {
        const isMulti = matchedField.inputType === "multiselect" || matchedField.selectionMode === "multiple";
        const finalType: SubFieldInputType = isMulti ? "multiselect" : (col.inputType || (matchedField.inputType as SubFieldInputType) || "text");
        const allowCustom = Boolean(matchedField.allowCustomOptions ?? matchedField.listConfig?.allowCustomOptions ?? matchedField.newListConfig?.allowCustomOptions ?? col.allowCustomOptions);
        return {
          ...col,
          inputType: finalType,
          options: (matchedField.options && matchedField.options.length > 0) ? matchedField.options : col.options,
          selectionMode: isMulti ? "multiple" : (matchedField.selectionMode || col.selectionMode),
          currency: col.currency || matchedField.currency,
          crmBindConfig: col.crmBindConfig || matchedField.crmBindConfig,
          listBindConfig: col.listBindConfig || matchedField.listBindConfig,
          allowCustomOptions: allowCustom,
          allowSearch: matchedField.allowSearch ?? matchedField.listConfig?.allowSearch ?? col.allowSearch,
        };
      }
      return col;
    });
  }, [selectedCompositeDef, allFieldsInPrimaryModule]);

  const handleSelectCompositeForNewList = (compositeKey: string) => {
    const targetComp = allFieldsInPrimaryModule.find((f) => f.key === compositeKey);
    const cols = resolveColumnsOrSubFields(targetComp);
    const initialConfigs: OptionListColumnConfig[] = cols.map((c, i) => ({
      columnId: c.id,
      columnName: c.name,
      columnType: c.inputType,
      isPrimary: i === 0,
      isDisable: false,
      isEditable: i !== 0,
    }));
    setForm((p) => ({
      ...p,
      newListSourceCompositeKey: compositeKey,
      newListColumnConfigs: initialConfigs,
    }));
  };

  const buildColumnFromExistingField = (f: FieldDefinition, idxOffset = 0): TableColumnConfig => {
    let colType = "Text";
    let subInputType: SubFieldInputType = "text";
    const isMulti = f.inputType === "multiselect" || f.selectionMode === "multiple";

    if (f.inputType === "number") { colType = "Number"; subInputType = "number"; }
    else if (f.inputType === "money") { colType = "Money"; subInputType = "money"; }
    else if (f.inputType === "list_select" || f.inputType === "select" || f.inputType === "multiselect" || f.inputType === "list" || f.inputType === "new_list") {
      colType = isMulti ? "Multi Select" : "Select";
      subInputType = isMulti ? "multiselect" : "list_select";
    }
    else if (f.inputType === "date") { colType = "Date"; subInputType = "date"; }
    else if (f.inputType === "time") { colType = "Time"; subInputType = "time"; }
    else if (f.inputType === "date_time") { colType = "Date & Time"; subInputType = "date_time"; }
    else if (f.inputType === "textarea" || f.inputType === "richtext") { colType = "Long Text"; subInputType = "textarea"; }
    else if (f.inputType === "yes_no") { colType = "Yes / No"; subInputType = "yes_no"; }
    else if (f.inputType === "email") { colType = "Email"; subInputType = "email"; }
    else if (f.inputType === "tel") { colType = "Phone"; subInputType = "tel"; }
    else if (f.inputType === "link" || f.inputType === "whatsapp_link") { colType = "Link"; subInputType = "link"; }
    else if (f.inputType === "rating") { colType = "Rating"; subInputType = "rating"; }
    else if (f.inputType === "crm_bind") { colType = "crm_bind"; subInputType = "crm_bind"; }

    return {
      id: `col_${f.key}_${Date.now()}_${idxOffset}`,
      name: f.label,
      type: colType,
      inputType: subInputType,
      placeholder: f.placeholder || getSuggestedPlaceholderForType(f.inputType, f.label),
      options: f.options ? [...f.options] : undefined,
      currency: f.currency || (f.inputType === "money" ? "INR" : undefined),
      selectionMode: isMulti ? "multiple" : (f.selectionMode || "single"),
      crmBindConfig: f.crmBindConfig ? { ...f.crmBindConfig } : undefined,
      maxRating: f.maxRating,
      allowCustomOptions: f.allowCustomOptions ?? f.listConfig?.allowCustomOptions ?? f.newListConfig?.allowCustomOptions,
    };
  };

  const importExistingFieldToColumn = (f: FieldDefinition) => {
    const newCol = buildColumnFromExistingField(f, 0);
    setForm((p) => ({
      ...p,
      tableColumns: [...p.tableColumns, newCol],
    }));
  };

  const [selectedExistingFieldKeys, setSelectedExistingFieldKeys] = useState<string[]>([]);
  const [openBindingDropdownRuleId, setOpenBindingDropdownRuleId] = useState<string | null>(null);

  const handleConfirmMultiExistingFields = () => {
    if (selectedExistingFieldKeys.length === 0) return;
    const keySet = new Set(selectedExistingFieldKeys);
    const toAdd = availableFieldsForComposite.filter((f) => keySet.has(f.key));
    if (toAdd.length > 0) {
      const newCols = toAdd.map((f, idx) => buildColumnFromExistingField(f, idx));
      setForm((p) => ({
        ...p,
        tableColumns: [...p.tableColumns, ...newCols],
      }));
    }
    setSelectedExistingFieldKeys([]);
    setExistingFieldPickerOpen(false);
  };

  const [nestedDrawerOpen, setNestedDrawerOpen] = useState(false);
  const [nestedDrawerCategory, setNestedDrawerCategory] = useState<PrimaryFieldTypeCategory>("text");

  // Matching fields in this module for type inheritance
  const matchingFieldsInModule = useMemo(() => {
    return allFieldsInPrimaryModule.filter((f) => {
      if (f.key === form.key) return false;
      const cat = resolvePrimaryCategory(f);
      return cat === form.listValueType;
    });
  }, [allFieldsInPrimaryModule, form.key, form.listValueType]);

  // Inherited Field definition used for rendering option value inputs
  const inheritedFieldDef = useMemo(() => {
    if (form.inheritedFieldKey) {
      const found = allFieldsInPrimaryModule.find((f) => f.key === form.inheritedFieldKey);
      if (found) return found;
    }
    // Fallback synthetic FieldDefinition
    return {
      id: "synthetic_opt_field",
      key: "option_val",
      label: "Option Value",
      module: form.module,
      source: "custom",
      createdAt: new Date().toISOString(),
      inputType: form.listValueType === "date_time" ? "date_time" :
                 form.listValueType === "composite" ? "table" :
                 form.listValueType === "tel" ? "tel" :
                 form.listValueType === "money" ? "money" :
                 form.listValueType === "number" ? "number" :
                 form.listValueType === "yes_no" ? "yes_no" :
                 form.listValueType === "link" ? "link" :
                 form.listValueType === "whatsapp_link" ? "whatsapp_link" :
                 form.listValueType === "email" ? "email" :
                 form.listValueType === "rating" ? "rating" :
                 form.listValueType === "signature" ? "signature" :
                 form.listValueType === "chart" ? "chart" :
                 form.listValueType === "media" ? "file" :
                 form.listValueType === "user" ? "user" :
                 form.listValueType === "crm_bind" ? "crm_bind" :
                 "text",
      currency: form.currency || "INR",
      dateFormat: form.dateFormat,
      timeFormat: form.timeFormat,
      phoneConfig: {
        showCountryCode: form.phoneShowCountryCode,
        showFlags: form.phoneShowFlags,
        numberFormat: form.phoneFormat,
      },
      tableColumns: form.tableColumns,
      crmBindConfig: {
        sourceModule: form.crmBindModule || "teamMember",
        displayField: "name",
        selectionMode: form.crmBindSelectionMode || "single",
      },
      mediaConfig: {
        mediaType: form.mediaType,
        acceptedFormats: form.acceptedFormats,
        maxFileSizeMB: form.maxFileSizeMB,
        allowMultiple: form.allowMultipleFiles,
      },
    } as unknown as FieldDefinition;
  }, [
    form.inheritedFieldKey,
    form.listValueType,
    form.module,
    allFieldsInPrimaryModule,
    form.currency,
    form.dateFormat,
    form.timeFormat,
    form.phoneFormat,
    form.phoneShowCountryCode,
    form.phoneShowFlags,
    form.tableColumns,
    form.crmBindModule,
    form.crmBindSelectionMode,
    form.mediaType,
    form.acceptedFormats,
    form.maxFileSizeMB,
    form.allowMultipleFiles,
  ]);

  const inheritedCompositeSubFields = useMemo(() => {
    if (!inheritedFieldDef) return [];
    return resolveColumnsOrSubFields(inheritedFieldDef);
  }, [inheritedFieldDef]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (typePickerRef.current && !typePickerRef.current.contains(e.target as Node)) setTypePickerOpen(false);
      if (modulePickerRef.current && !modulePickerRef.current.contains(e.target as Node)) setModulePickerOpen(false);
      if (processPickerRef.current && !processPickerRef.current.contains(e.target as Node)) setProcessPickerOpen(false);
      if (existingFieldPickerRef.current && !existingFieldPickerRef.current.contains(e.target as Node)) setExistingFieldPickerOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  const handleLabelChange = useCallback((value: string) => {
    setForm((prev) => ({
      ...prev,
      label: value,
      key: isEdit ? prev.key : value.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, ""),
    }));
  }, [isEdit]);

  const toggleModuleSelection = (modVal: Exclude<FieldModule, "deal">) => {
    if (isReadOnly || lockModule) return;
    setForm((p) => {
      const isAlreadySelected = p.selectedModules.includes(modVal);
      if (isAlreadySelected) {
        if (p.selectedModules.length === 1) return p;
        const nextSelected = p.selectedModules.filter((m) => m !== modVal);
        return {
          ...p,
          selectedModules: nextSelected,
          module: p.module === modVal ? nextSelected[0] : p.module,
        };
      } else {
        return {
          ...p,
          selectedModules: [...p.selectedModules, modVal],
        };
      }
    });
  };

  const validate = (): boolean => {
    const errs: { label?: string } = {};
    if (!form.label.trim()) errs.label = "Field name is required";
    if (form.primaryCategory === "number") {
      if (form.minRange !== undefined && form.maxRange !== undefined && form.minRange > form.maxRange) {
        toast.error("Min Value cannot be greater than Max Value");
        return false;
      }
      if (form.defaultValue !== undefined && form.defaultValue !== "") {
        const val = Number(form.defaultValue);
        if (!isNaN(val)) {
          if (form.minRange !== undefined && val < form.minRange) {
            toast.error(`Default value (${val}) cannot be less than Min Value (${form.minRange})`);
            return false;
          }
          if (form.maxRange !== undefined && val > form.maxRange) {
            toast.error(`Default value (${val}) cannot exceed Max Value (${form.maxRange})`);
            return false;
          }
        }
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const computeEffectiveInputType = (): FieldInputType => {
    switch (form.primaryCategory) {
      case "text":
        if (form.textMode === "paragraph") {
          return form.richText ? "richtext" : "textarea";
        }
        return "text";
      case "string":
        return "string";
      case "number":
        return "number";
      case "date_time":
        if (form.dateTimeCapture === "date") return "date";
        if (form.dateTimeCapture === "time") return "time";
        return "date_time";
      case "money":
        return "money";
      case "tel":
        return "tel";
      case "email":
        return "email";
      case "link":
        return "link";
      case "whatsapp_link":
        return "whatsapp_link";
      case "yes_no":
        return "yes_no";
      case "rating":
        return "rating";
      case "composite":
        return form.compositeDisplayMode === "table" ? "table" : "group_repeatable";
      case "crm_bind":
        return "crm_bind";
      case "media":
        return "file";
      case "signature":
        return "signature";
      case "chart":
        return "chart";
      case "user":
        return "user";
      case "list":
        return form.selectionMode === "multiple" ? "multiselect" : "list_select";
      case "new_list":
        return "new_list";
      default:
        return "text";
    }
  };

  const handleSave = () => {
    if (isReadOnly || !validate()) return;

    const primaryModule = form.selectedModules[0] || form.module;
    const additionalModules = form.selectedModules.filter((m) => m !== primaryModule);
    const effectiveInputType = computeEffectiveInputType();
    const targetKey = form.key.trim() || form.label.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");

    const firstRule = form.scopingRules[0];
    const legacyCategory = firstRule?.industryCategory && firstRule.industryCategory !== "All" ? firstRule.industryCategory : undefined;
    const legacyIndustry = firstRule?.industries && firstRule.industries.length > 0 ? firstRule.industries[0] : undefined;
    const legacyLocations = firstRule?.locations && firstRule.locations.length > 0 ? firstRule.locations : undefined;

    const targetSource: "template" | "custom" = isAdmin ? "template" : "custom";
    const targetCreatedIn: "admin" | "client" = isAdmin ? "admin" : "client";

    const payload: Omit<FieldDefinition, "id" | "createdAt"> & { source: "system" | "custom" | "template"; createdIn?: "admin" | "client" } = {
      label: form.label.trim(),
      key: targetKey,
      module: primaryModule,
      source: isEdit && field ? field.source : targetSource,
      createdIn: isEdit && field ? field.createdIn : targetCreatedIn,
      inputType: effectiveInputType,
      placeholder: form.placeholder.trim() || getSuggestedPlaceholderForType(effectiveInputType, form.label),
      tooltip: form.tooltip.trim() || undefined,
      required: form.required,
      requiredStages: form.required && form.requiredStages && form.requiredStages.length > 0 ? form.requiredStages : undefined,
      showAlways: form.showAlways,
      userVisibility: form.userVisibility,
      visibleToUserIds: form.userVisibility !== false && form.visibilityType === "user" && form.visibleToUserIds.length > 0
        ? form.visibleToUserIds
        : undefined,
      visibleToDepartmentIds: form.userVisibility !== false && form.visibilityType === "department" && (form.visibleToDepartmentIds?.length || 0) > 0
        ? form.visibleToDepartmentIds
        : undefined,
      visibilityType: form.userVisibility === false ? "all" : (form.visibilityType || "all"),
      sectionId: form.sectionId || undefined,
      scopingRules: form.scopingRules.length > 0 ? form.scopingRules : undefined,
      contactCategories: (form.selectedModules.includes("client") || form.module === "client") && form.contactCategories.length > 0
        ? form.contactCategories
        : undefined,
      processIds: (form.selectedModules.includes("process") || form.module === "process")
        ? (form.processIds && form.processIds.length > 0
            ? form.processIds
            : (activeProcessId ? [activeProcessId] : (activeProcessName ? [activeProcessName] : undefined)))
        : undefined,
      isReusable: additionalModules.length > 0,
      reusableModules: additionalModules.length > 0 ? additionalModules : undefined,
      permissions: form.permissions,
      industryCategory: legacyCategory,
      industry: legacyIndustry,
      locations: legacyLocations,

      // Text Config
      textConfig: (form.primaryCategory === "text" || form.primaryCategory === "string") ? {
        textMode: form.primaryCategory === "string" ? "short" : form.textMode,
        maxChars: form.primaryCategory === "string" ? form.maxChars : (form.textMode === "short" ? form.maxChars : undefined),
        richText: form.primaryCategory === "text" && form.textMode === "paragraph" ? form.richText : undefined,
      } : undefined,

      // Date Config
      dateConfig: form.primaryCategory === "date_time" ? {
        capture: form.dateTimeCapture,
        isRange: false,
        dateFormat: form.dateTimeCapture !== "time" ? form.dateFormat : undefined,
        timeFormat: form.dateTimeCapture !== "date" ? form.timeFormat : undefined,
        timezone: form.dateTimeCapture !== "date" ? form.timezone : undefined,
        minDate: form.minDate?.trim() || undefined,
        maxDate: form.maxDate?.trim() || undefined,
      } : undefined,

      // Composite Field Config
      compositeDisplayMode: form.primaryCategory === "composite" ? form.compositeDisplayMode : undefined,
      minEntries: form.primaryCategory === "composite" ? (form.minEntries !== undefined && !isNaN(form.minEntries) ? form.minEntries : undefined) : undefined,
      maxEntries: form.primaryCategory === "composite" ? (form.maxEntries !== undefined && !isNaN(form.maxEntries) ? form.maxEntries : undefined) : undefined,
      tableColumns: form.primaryCategory === "composite" ? form.tableColumns : undefined,
      subFields: form.primaryCategory === "composite" && form.tableColumns.length > 0
        ? form.tableColumns.map(normalizeLegacyColumn).filter((c): c is SubFieldConfig => c !== null)
        : undefined,

      // Media Config
      mediaConfig: form.primaryCategory === "media" ? {
        mediaType: form.mediaType,
        acceptedFormats: form.acceptedFormats,
        maxFileSizeMB: form.maxFileSizeMB,
        allowMultiple: form.allowMultipleFiles,
        maxFiles: form.allowMultipleFiles ? form.maxFiles : undefined,
      } : undefined,

      // Chart Config
      chartConfig: form.primaryCategory === "chart" ? {
        chartType: form.chartType,
        imageUrl: form.chartType === "image" ? form.chartImageUrl : undefined,
      } : undefined,

      // Number Config
      numberConfig: form.primaryCategory === "number" ? {
        numberMode: "single",
        min: form.minRange !== undefined && !isNaN(form.minRange) ? form.minRange : undefined,
        max: form.maxRange !== undefined && !isNaN(form.maxRange) ? form.maxRange : (form.maxCap !== undefined && !isNaN(form.maxCap) ? form.maxCap : undefined),
      } : undefined,

      // Phone Config
      phoneConfig: form.primaryCategory === "tel" ? {
        showCountryCode: form.phoneShowCountryCode,
        showFlags: form.phoneShowFlags,
        numberFormat: form.phoneFormat,
      } : undefined,

      // Options Config
      options: (form.primaryCategory === "list" || form.primaryCategory === "new_list")
        ? form.options.map((opt, i) => ({ ...opt, index: i + 1 }))
        : undefined,
      selectionMode: form.primaryCategory === "crm_bind"
        ? form.crmBindSelectionMode
        : (form.primaryCategory === "list" || form.primaryCategory === "new_list")
        ? form.selectionMode
        : undefined,
      listConfig: form.primaryCategory === "list" ? {
        valueType: form.listValueType,
        inheritedFieldKey: form.inheritedFieldKey.trim() || undefined,
        allowSearch: form.allowSearch,
        sortOrder: form.sortOrder,
        allowCustomOptions: Boolean(form.allowCustomOptions),
        selectionMode: form.selectionMode,
        liveLinkedFieldKey: (form.liveSync && (form.liveLinkedFieldKey.trim() || form.inheritedFieldKey.trim()))
          ? (form.liveLinkedFieldKey.trim() || form.inheritedFieldKey.trim())
          : undefined,
      } : undefined,

      // New List Config
      newListConfig: form.primaryCategory === "new_list" ? {
        sourceMode: form.newListSourceMode,
        advanceListId: form.newListSourceMode === "advance_2" ? form.advanceListId : undefined,
        manualType: form.selectionMode,
        selectionMode: form.selectionMode,
        allowSearch: form.allowSearch,
        sortOrder: form.sortOrder,
        allowCustomOptions: Boolean(form.allowCustomOptions),
        optionList: form.newListSourceMode === "option_list" ? {
          sourceCompositeFieldKey: form.newListSourceCompositeKey,
          columns: form.newListColumnConfigs,
        } : undefined,
      } : undefined,

      // CRM Bind
      crmBindConfig: form.primaryCategory === "crm_bind" ? {
        sourceModule: form.crmBindModule || "client",
        displayField: form.crmBindDisplayField || CRM_MODULE_COLUMNS[form.crmBindModule]?.[0]?.key || "name",
        selectionMode: form.crmBindSelectionMode || "single",
        primaryKeyField: form.crmBindPrimaryKeyField || form.crmBindDisplayField || CRM_MODULE_COLUMNS[form.crmBindModule]?.[0]?.key || "name",
        isPrimaryLookup: Boolean(form.crmBindIsPrimaryLookup),
      } : undefined,

      formulaConfig: (form.primaryCategory === "number" || form.primaryCategory === "money") && form.numberValueMode === "formula" ? {
        mode: "formula",
        terms: form.formulaTerms || [],
      } : form.primaryCategory === "string" ? {
        mode: "formula",
        template: computeTemplateFromStringItems(form.stringFormulaItems || []) || form.formulaTemplate || "",
        stringTerms: form.stringFormulaItems || [],
        terms: extractTermsFromTemplate(computeTemplateFromStringItems(form.stringFormulaItems || []) || form.formulaTemplate || ""),
      } : undefined,

      primarySubFieldId: form.primaryCategory === "composite" ? (form.primarySubFieldId || form.tableColumns[0]?.id || undefined) : undefined,
      primaryColumnId: form.primaryCategory === "composite" ? (form.primarySubFieldId || form.tableColumns[0]?.id || undefined) : undefined,

      groupBindingConfig: form.primaryCategory === "composite" && form.groupBindingEnabled ? (() => {
        const cleanRules = (form.groupBindingRules || [])
          .map((r) => {
            const ids =
              r.secondarySubFieldIds && r.secondarySubFieldIds.length > 0
                ? r.secondarySubFieldIds
                : r.secondarySubFieldId
                ? [r.secondarySubFieldId]
                : [];
            return {
              ...r,
              secondarySubFieldIds: ids,
              secondarySubFieldId: ids[0] || "",
            };
          })
          .filter((r) => r.primarySubFieldId || (r.secondarySubFieldIds?.length || 0) > 0);
        return {
          enabled: true,
          primarySubFieldId: cleanRules[0]?.primarySubFieldId || form.groupBindingPrimarySubFieldId || "",
          secondarySubFieldId: cleanRules[0]?.secondarySubFieldId || form.groupBindingSecondarySubFieldId || "",
          bindingType: "options_filter" as const,
          rules: cleanRules,
        };
      })() : undefined,

      currency: form.primaryCategory === "money" ? (form.currency || "INR") : undefined,
      maxRating: form.primaryCategory === "rating" ? (form.maxRating || 5) : undefined,
      defaultValue: form.defaultValue !== undefined && form.defaultValue !== "" ? form.defaultValue : undefined,
    };

    if (isEdit && field) {
      updateCustomField(form.module, field.id, payload);
      onSaved?.({ ...field, ...payload });
    } else {
      const created = addCustomField(primaryModule, payload);
      onSaved?.(created);
    }
    onClose();
  };

  // Add option (starts blank without pre-seeded placeholder values)
  const addOption = () => {
    if (!form.inheritedFieldKey) return;
    const newIdx = form.options.length + 1;
    const initialVal = form.listValueType === "composite" ? {} : "";
    setForm((p) => ({
      ...p,
      options: [
        ...p.options,
        {
          id: Date.now(),
          label: "",
          value: initialVal,
          index: newIdx,
        },
      ],
    }));
  };

  const updateOption = (idx: number, patch: Partial<FieldOption>) => {
    setForm((p) => ({
      ...p,
      options: p.options.map((o, i) => {
        if (i !== idx) return o;
        const updated = { ...o, ...patch };
        if (p.listValueType !== "composite" && patch.label !== undefined && patch.value === undefined && (!o.value || o.value === o.label.toLowerCase().replace(/\s+/g, "_"))) {
          updated.value = patch.label.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
        }
        return updated;
      }),
    }));
  };

  const moveOption = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= form.options.length) return;
    setForm((p) => {
      const copy = [...p.options];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return {
        ...p,
        options: copy.map((o, i) => ({ ...o, index: i + 1 })),
      };
    });
  };

  const removeOption = (idx: number) => {
    setForm((p) => ({
      ...p,
      options: p.options.filter((_, i) => i !== idx).map((o, i) => ({ ...o, index: i + 1 })),
    }));
  };

  const addColumn = () => setForm((p) => ({
    ...p,
    tableColumns: [
      ...p.tableColumns,
      {
        id: `col_${Date.now()}`,
        name: `Sub-field ${p.tableColumns.length + 1}`,
        type: "Text",
        placeholder: "",
      },
    ],
  }));
  const updateColumn = (idx: number, patch: Partial<TableColumnConfig>) => setForm((p) => ({ ...p, tableColumns: p.tableColumns.map((c, i) => i === idx ? { ...c, ...patch } : c) }));
  const removeColumn = (idx: number) => setForm((p) => ({ ...p, tableColumns: p.tableColumns.filter((_, i) => i !== idx) }));
  const moveColumn = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= form.tableColumns.length) return;
    setForm((p) => {
      const copy = [...p.tableColumns];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return { ...p, tableColumns: copy };
    });
  };

  const selectedTypeItem = useMemo(() => {
    for (const grp of CONSOLIDATED_FIELD_TYPES) {
      const found = grp.items.find((i) => i.id === form.primaryCategory);
      if (found) return found;
    }
    return CONSOLIDATED_FIELD_TYPES[0].items[0];
  }, [form.primaryCategory]);

  const isCompositeOptionList =
    form.primaryCategory === "new_list" &&
    form.newListSourceMode === "option_list" &&
    selectedCompositeColumns.length > 0;

  const isAdvance2OptionList =
    form.primaryCategory === "new_list" &&
    form.newListSourceMode === "advance_2" &&
    Boolean(selectedAdvanceListDef && selectedAdvanceListDef.columns.length > 0);

  const csvColumns: SubFieldConfig[] = useMemo(() => {
    if (isCompositeOptionList) {
      return selectedCompositeColumns;
    }
    if (isAdvance2OptionList && selectedAdvanceListDef) {
      return selectedAdvanceListDef.columns.map((c) => ({
        id: c.id,
        name: c.name,
        inputType: c.type === "number" ? "number" : "text",
        placeholder: c.name,
      }));
    }
    return [
      {
        id: "option",
        name: "Option",
        inputType: "text",
        placeholder: "e.g. Option 1",
      },
    ];
  }, [isCompositeOptionList, selectedCompositeColumns, isAdvance2OptionList, selectedAdvanceListDef]);

  const csvModalTitle = useMemo(() => {
    if (isCompositeOptionList) {
      return selectedCompositeDef?.label || form.label || "Composite Options";
    }
    if (isAdvance2OptionList && selectedAdvanceListDef) {
      return selectedAdvanceListDef.name || form.label || "Advance List 2 Options";
    }
    return form.label ? `${form.label} Options` : "List Options";
  }, [isCompositeOptionList, selectedCompositeDef, isAdvance2OptionList, selectedAdvanceListDef, form.label]);

  const inputCls = (err?: string) => `w-full px-3.5 py-2.5 bg-surface border rounded-xl text-xs font-medium text-fg-soft transition-all ${err ? "border-danger-300 focus:ring-2 focus:ring-danger-500/20 focus:border-danger-500" : "border-line hover:border-line-strong focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"}`;
  const roCls = "border-line-subtle bg-surface-subtle text-fg-subtle cursor-not-allowed";

  return (
    <div className="fixed inset-0 flex" style={{ pointerEvents: "none", zIndex }}>
      <style>{`@keyframes slideInFromRight { from { transform: translateX(100%); } to { transform: translateX(0); } }`}</style>
      <div className="flex-1 bg-scrim/40 backdrop-blur-[1px]" style={{ pointerEvents: "auto" }} onClick={onClose} />
      <div className="flex flex-col bg-surface relative overflow-visible border-l border-line/80" style={{ width: 540, maxWidth: "100%", height: "100vh", boxShadow: "-4px 0 40px rgba(0,0,0,0.14)", animation: "slideInFromRight 220ms cubic-bezier(0.16,1,0.3,1)", pointerEvents: "auto" }}>
        {/* Floating Outside-Left Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 -left-10 w-10 h-10 rounded-l-full bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis shadow-lg flex items-center justify-center transition-colors cursor-pointer z-50"
          title="Close (Esc)"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Pearl-White Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line-subtle flex-shrink-0 bg-surface-subtle-alt">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold text-fg truncate">
              {isReadOnly ? "System Field" : isEdit ? "Edit Field" : "New Field"}
            </h2>
            {isReadOnly && (
              <p className="text-xs text-fg-subtle mt-0.5">System · Non-deletable</p>
            )}
          </div>
        </div>

        {/* Scribe seed warning */}
        {isReadOnly && (
          <div className="mx-6 mt-4 flex items-start gap-2.5 px-3.5 py-3 bg-warning-50 border border-warning-200 rounded-xl flex-shrink-0">
            <AlertCircle className="w-4 h-4 text-warning-fg-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-warning-fg-800 leading-relaxed">
              <strong>System Protected Field:</strong> Scribe seed fields are required by default workflows and re-injected automatically. Deletion is disabled to prevent silent data loss.
            </p>
          </div>
        )}

        {/* Body — Vertical hierarchy */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 space-y-5">

          {/* 1. Module Multi-Select Dropdown */}
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label className="block text-xs font-semibold text-fg-secondary">
                Module <span className="text-danger-fg-500">*</span>
              </label>
              <InfoTooltip text="Select the CRM entity modules this field belongs to. Selecting multiple modules shares this field across them." size="sm" />
            </div>

            <div className="relative" ref={modulePickerRef}>
              <button
                type="button"
                disabled={isReadOnly || lockModule}
                onClick={() => !isReadOnly && !lockModule && setModulePickerOpen((v) => !v)}
                className={`w-full px-3.5 py-2.5 bg-surface border rounded-xl text-xs font-medium flex items-center justify-between transition-all select-none min-h-[40px] ${
                  isReadOnly || lockModule
                    ? "border-line bg-surface-subtle text-fg-subtle cursor-not-allowed"
                    : "border-line hover:border-line-strong focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer shadow-2xs"
                }`}
              >
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  {form.selectedModules.map((m) => {
                    const opt = MODULE_OPTIONS.find((o) => o.value === m);
                    return (
                      <span key={m} className="inline-flex items-center px-2 py-0.5 rounded-md bg-primary-50 border border-primary-200/80 text-primary-fg-700 text-[11px] font-semibold">
                        {opt?.label || m}
                      </span>
                    );
                  })}
                  {form.selectedModules.length > 1 && (
                    <span className="text-[10px] text-fg-subtle font-medium ml-1">
                      (Shared across {form.selectedModules.length} modules)
                    </span>
                  )}
                </div>
                {!isReadOnly && !lockModule && (
                  <ChevronDown className={`w-3.5 h-3.5 text-fg-subtle transition-transform duration-200 shrink-0 ml-2 ${modulePickerOpen ? "rotate-180" : ""}`} />
                )}
              </button>

              {modulePickerOpen && !isReadOnly && !lockModule && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-surface border border-line rounded-xl shadow-xl z-50 overflow-hidden p-1.5">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-fg-subtle bg-surface-subtle/80 rounded-md mb-1">
                    Select Target Modules
                  </div>
                  <div className="space-y-0.5">
                    {MODULE_OPTIONS.map((opt) => {
                      const isChecked = form.selectedModules.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleModuleSelection(opt.value)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer select-none ${
                            isChecked ? "bg-primary-50/80 text-primary-fg-900 font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                          }`}
                        >
                          <span>{opt.label}</span>
                          <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                            isChecked ? "bg-primary-600 border-primary-600 text-fg-on-emphasis" : "border-line-strong bg-surface"
                          }`}>
                            {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 1B. Workflow Selector (shown for workflow modules: process, appointment, invoice, claim) */}
          {(() => {
            const isWfModule = ["process", "appointment", "invoice", "claim", "payment"].some(
              (m) => form.selectedModules.includes(m as any) || form.module === m
            );
            if (!isWfModule) return null;

            const targetWfModule = form.module === "process"
              ? "process"
              : form.module === "appointment"
              ? "appointment"
              : form.module === "invoice"
              ? "invoice"
              : form.module === "claim"
              ? "claim"
              : form.module === "payment"
              ? "payment"
              : (form.selectedModules.find((m) => ["process", "appointment", "invoice", "claim", "payment"].includes(m)) || "process");

            const workflowNoun = targetWfModule === "process"
              ? "Process"
              : targetWfModule === "appointment"
              ? "Appointment"
              : targetWfModule === "invoice"
              ? "Invoice"
              : targetWfModule === "payment"
              ? "Payment"
              : "Claim";

            const entityWorkflows = getWorkflowsForModule(targetWfModule, allProcesses);
            const activeProcessList = entityWorkflows.length > 0 ? entityWorkflows : (availableProcesses.length > 0 ? availableProcesses : allProcesses);
            const allSelected = activeProcessList.length > 0 && activeProcessList.every((p) => form.processIds?.includes(p.id));
            const noneSelected = !form.processIds || form.processIds.length === 0;

            const toggleSelectAllProcesses = () => {
              if (allSelected) {
                setForm((p) => ({ ...p, processIds: [] }));
              } else {
                setForm((p) => ({ ...p, processIds: activeProcessList.map((proc) => proc.id) }));
              }
            };

            return (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">
                      {workflowNoun} Workflow
                    </label>
                    <InfoTooltip text={`Select the ${workflowNoun.toLowerCase()} workflows this field applies to.`} size="sm" />
                  </div>
                  {activeProcessList.length > 1 && !isReadOnly && (
                    <button
                      type="button"
                      onClick={toggleSelectAllProcesses}
                      className="text-[11px] font-semibold text-primary-fg-600 hover:text-primary-fg-700 cursor-pointer"
                    >
                      {allSelected ? "Deselect All" : "Select All"}
                    </button>
                  )}
                </div>

                <div className="relative" ref={processPickerRef}>
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => !isReadOnly && setProcessPickerOpen((v) => !v)}
                    className={`w-full px-3.5 py-2.5 bg-surface border rounded-xl text-xs font-medium flex items-center justify-between transition-all select-none min-h-[40px] ${
                      isReadOnly
                        ? "border-line bg-surface-subtle text-fg-subtle cursor-not-allowed"
                        : "border-line hover:border-line-strong focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer shadow-2xs"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      {noneSelected ? (
                        <span className="text-fg-subtle text-xs">
                          Select {workflowNoun.toLowerCase()} workflows...
                        </span>
                      ) : allSelected ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary-50 border border-primary-200/80 text-primary-fg-700 text-[11px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary-600" />
                          <span>All ({activeProcessList.length}) Workflows Selected</span>
                        </span>
                      ) : (
                        form.processIds.map((pId) => {
                          const proc = allProcesses.find((p) => p.id === pId);
                          return (
                            <span key={pId} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary-50 border border-primary-200/80 text-primary-fg-700 text-[11px] font-semibold">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary-600" />
                              <span className="truncate max-w-[150px]">{proc?.name || `Workflow #${pId}`}</span>
                            </span>
                          );
                        })
                      )}
                    </div>
                    {!isReadOnly && (
                      <ChevronDown className={`w-3.5 h-3.5 text-fg-subtle transition-transform duration-200 shrink-0 ml-2 ${processPickerOpen ? "rotate-180" : ""}`} />
                    )}
                  </button>

                  {processPickerOpen && !isReadOnly && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-surface border border-line rounded-xl shadow-xl z-50 overflow-hidden p-1.5 max-h-60 overflow-y-auto">
                      <button
                        type="button"
                        onClick={toggleSelectAllProcesses}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer select-none font-semibold ${
                          allSelected ? "bg-primary-50 text-primary-fg-900" : "text-fg-secondary hover:bg-surface-subtle"
                        }`}
                      >
                        <span>Select All Workflows ({activeProcessList.length})</span>
                        <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                          allSelected ? "bg-primary-600 border-primary-600 text-fg-on-emphasis" : "border-line-strong bg-surface"
                        }`}>
                          {allSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </button>

                      <div className="my-1 border-t border-line-subtle" />

                      <div className="space-y-0.5">
                        {activeProcessList.map((proc) => {
                          const isChecked = form.processIds && form.processIds.includes(proc.id);
                          return (
                            <button
                              key={proc.id}
                              type="button"
                              onClick={() => {
                                setForm((p) => {
                                  const current = p.processIds || [];
                                  const exists = current.includes(proc.id);
                                  const next = exists
                                    ? current.filter((id) => id !== proc.id)
                                    : [...current, proc.id];
                                  return { ...p, processIds: next };
                                });
                              }}
                              className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer select-none ${
                                isChecked ? "bg-primary-50/80 text-primary-fg-900 font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                              }`}
                            >
                              <span className="truncate pr-2">{proc.name}</span>
                              <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                                isChecked ? "bg-primary-600 border-primary-600 text-fg-on-emphasis" : "border-line-strong bg-surface"
                              }`}>
                                {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Contact Category Selector (ONLY for module 'client') */}
          {(form.selectedModules.includes("client") || form.module === "client") && (() => {
            const currentCat = form.contactCategories?.[0] || initialContactCategory || "Lead";
            const dropdownCats = Array.from(
              new Set([...availableContactCategories, ...(form.contactCategories || [])])
            ).filter(Boolean);

            return (
              <div className="space-y-2 p-3 bg-surface-subtle/80 border border-line rounded-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">
                      Contact Category
                    </label>
                    <InfoTooltip text="Assign this field to a specific contact category (Lead, Client, Supplier, Vendor, or custom)." size="sm" />
                  </div>
                </div>

                <div className="relative border border-line rounded-xl bg-surface px-3 py-2 flex items-center">
                  <select
                    disabled={isReadOnly}
                    value={currentCat}
                    onChange={(e) => {
                      if (e.target.value === "__add_new__") {
                        setShowAddCustomCategoryBox(true);
                      } else {
                        setShowAddCustomCategoryBox(false);
                        setForm((p) => ({ ...p, contactCategories: [e.target.value] }));
                      }
                    }}
                    className="w-full bg-transparent text-xs font-semibold text-fg-soft pr-6 outline-none cursor-pointer appearance-none disabled:cursor-not-allowed"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    {dropdownCats.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    {!isReadOnly && (
                      <option value="__add_new__">+ Add Category...</option>
                    )}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-subtle absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {showAddCustomCategoryBox && !isReadOnly && (
                  <div className="flex items-center gap-2 pt-1 animate-in fade-in duration-150">
                    <input
                      type="text"
                      value={newCustomCategoryInput}
                      onChange={(e) => setNewCustomCategoryInput(e.target.value)}
                      placeholder="New contact category name..."
                      className="flex-1 px-3 py-1.5 text-xs border border-line-strong rounded-lg outline-none focus:ring-1 focus:ring-primary-500 bg-surface"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newCustomCategoryInput.trim()) {
                          const added = newCustomCategoryInput.trim();
                          addContactCategory(added);
                          setForm((p) => ({ ...p, contactCategories: [added] }));
                          setNewCustomCategoryInput("");
                          setShowAddCustomCategoryBox(false);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newCustomCategoryInput.trim()) {
                          const added = newCustomCategoryInput.trim();
                          addContactCategory(added);
                          setForm((p) => ({ ...p, contactCategories: [added] }));
                          setNewCustomCategoryInput("");
                          setShowAddCustomCategoryBox(false);
                        }
                      }}
                      className="px-3 py-1.5 bg-primary-600 text-fg-on-emphasis text-xs font-semibold rounded-lg hover:bg-primary-700 cursor-pointer shadow-xs"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddCustomCategoryBox(false);
                        setNewCustomCategoryInput("");
                      }}
                      className="px-3 py-1.5 border border-line text-fg-tertiary text-xs font-semibold rounded-lg hover:bg-surface-muted cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Admin Control: only on the /admin fields route (scope = which organisations get this field) */}
          {adminRoute && (
            <div>
              <AdminControlAccordion
                scopingRules={form.scopingRules}
                onScopingRulesChange={(rules) => setForm((p) => ({ ...p, scopingRules: rules }))}
                isReadOnly={isReadOnly}
                scopeTooltip="Define which tenant organizations get this field, by industry category, industries and countries."
                permissions={{
                  canHide: form.permissions.canHide !== false,
                  canEdit: form.permissions.canEdit !== false,
                  canAdd: form.permissions.canAddOptions !== false,
                  canDelete: form.permissions.canDelete !== false,
                }}
                onPermissionsChange={(pm) =>
                  setForm((p) => ({
                    ...p,
                    permissions: { ...p.permissions, ...pm, canAddOptions: pm.canAdd !== false, canAdd: pm.canAdd !== false },
                  }))
                }
              />
            </div>
          )}

          {/* 2. Field Name */}
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label className="block text-xs font-semibold text-fg-secondary">
                Field Name <span className="text-danger-fg-500">*</span>
              </label>
              <InfoTooltip text="User-facing label displayed across client records, tables, and forms." size="sm" />
            </div>
            <input
              type="text"
              value={form.label}
              readOnly={isReadOnly}
              onChange={(e) => handleLabelChange(e.target.value)}
              placeholder="e.g. Policy Coverage"
              className={isReadOnly ? `${inputCls()} ${roCls}` : inputCls(errors.label)}
            />
            {errors.label && <p className="text-[11px] text-danger-fg-500 mt-1">{errors.label}</p>}
          </div>

          {/* 3. Field Type Picker */}
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label className="block text-xs font-semibold text-fg-secondary">
                Field Type <span className="text-danger-fg-500">*</span>
              </label>
              <InfoTooltip text="Select the data type and format for this field." size="sm" />
            </div>

            <div className="relative" ref={typePickerRef}>
              <button
                type="button"
                disabled={isReadOnly || lockCategory}
                onClick={() => !isReadOnly && !lockCategory && setTypePickerOpen((v) => !v)}
                className={`w-full px-3.5 py-2.5 bg-surface border rounded-xl text-xs font-medium flex items-center justify-between transition-all select-none min-h-[40px] ${
                  isReadOnly || lockCategory
                    ? "border-line bg-surface-subtle text-fg-subtle cursor-not-allowed"
                    : "border-line hover:border-line-strong focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer shadow-2xs"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-fg">{selectedTypeItem.label}</span>
                </div>
                {!isReadOnly && !lockCategory && <ChevronDown className={`w-3.5 h-3.5 text-fg-subtle transition-transform duration-200 ${typePickerOpen ? "rotate-180" : ""}`} />}
              </button>

              {typePickerOpen && !isReadOnly && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-surface border border-line rounded-xl shadow-xl z-50 overflow-y-auto p-1.5" style={{ maxHeight: 320 }}>
                  {CONSOLIDATED_FIELD_TYPES.map((grp) => (
                    <div key={grp.category} className="mb-1.5 last:mb-0">
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-fg-subtle bg-surface-subtle/80 rounded-md mb-0.5">
                        {grp.category}
                      </div>
                      {grp.items.map((item) => {
                        const isItemActive = form.primaryCategory === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setForm((p) => ({
                                ...p,
                                primaryCategory: item.id,
                                placeholder: p.placeholder || getSuggestedPlaceholderForType(item.id, p.label),
                              }));
                              setTypePickerOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer select-none ${
                              isItemActive ? "bg-primary-50/90 text-primary-fg-900 font-semibold" : "text-fg-secondary hover:bg-surface-subtle hover:text-fg"
                            }`}
                          >
                            <div>
                              <div className="font-semibold">{item.label}</div>
                            </div>
                            {isItemActive && <Check className="w-3.5 h-3.5 text-primary-fg-600 stroke-[2.5]" />}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* TYPE-SPECIFIC FIELD CONFIGURATION PANELS */}
          {/* ═══════════════════════════════════════════════════════════ */}

          {/* 3A. Text Configuration (Short Text vs Paragraph) - No formula */}
          {form.primaryCategory === "chart" && (
            <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-3">
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                    Chart Type
                  </label>
                  <InfoTooltip text="Choose a blank canvas or upload a base chart image for users to view and annotate." size="sm" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => setForm((p) => ({ ...p, chartType: "blank" }))}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      form.chartType === "blank"
                        ? "bg-surface border-primary-500 text-primary-fg-700 shadow-2xs"
                        : "bg-surface/60 border-line text-fg-tertiary hover:bg-surface"
                    }`}
                  >
                    Blank
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => setForm((p) => ({ ...p, chartType: "image" }))}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      form.chartType === "image"
                        ? "bg-surface border-primary-500 text-primary-fg-700 shadow-2xs"
                        : "bg-surface/60 border-line text-fg-tertiary hover:bg-surface"
                    }`}
                  >
                    Upload image
                  </button>
                </div>
              </div>

              {form.chartType === "image" && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-fg-secondary">
                    Chart Image
                  </label>
                  {form.chartImageUrl ? (
                    <div className="border border-line rounded-xl bg-surface overflow-hidden">
                      <div className="bg-white flex items-center justify-center max-h-44 overflow-hidden p-2">
                        <img src={form.chartImageUrl} alt="Chart preview" className="max-h-40 w-auto object-contain" />
                      </div>
                      {!isReadOnly && (
                        <div className="flex items-center justify-between px-3 py-2 border-t border-line-subtle bg-surface-subtle">
                          <label className="text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer">
                            Change image
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const r = new FileReader();
                                r.onload = () => setForm((p) => ({ ...p, chartImageUrl: String(r.result || "") }));
                                r.readAsDataURL(file);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setForm((p) => ({ ...p, chartImageUrl: undefined }))}
                            className="text-xs font-medium text-danger-fg-600 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center gap-1.5 py-5 px-4 border-2 border-dashed border-line-strong rounded-xl bg-surface hover:bg-surface-subtle cursor-pointer transition-colors">
                      <Upload className="w-5 h-5 text-fg-muted" />
                      <span className="text-xs font-semibold text-fg-secondary">Click to upload chart image</span>
                      <span className="text-[11px] text-fg-subtle">PNG, JPG, WebP or SVG</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isReadOnly}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const r = new FileReader();
                          r.onload = () => setForm((p) => ({ ...p, chartImageUrl: String(r.result || "") }));
                          r.readAsDataURL(file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          )}

          {form.primaryCategory === "text" && (
            <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-3">
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                    Text Format
                  </label>
                  <InfoTooltip text="Choose between single-line short text or multiline paragraph." size="sm" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => setForm((p) => ({ ...p, textMode: "short" }))}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      form.textMode === "short"
                        ? "bg-surface border-primary-500 text-primary-fg-700 shadow-2xs"
                        : "bg-surface/60 border-line text-fg-tertiary hover:bg-surface"
                    }`}
                  >
                    Short Text (Single Line)
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => setForm((p) => ({ ...p, textMode: "paragraph" }))}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      form.textMode === "paragraph"
                        ? "bg-surface border-primary-500 text-primary-fg-700 shadow-2xs"
                        : "bg-surface/60 border-line text-fg-tertiary hover:bg-surface"
                    }`}
                  >
                    Paragraph (Multiline)
                  </button>
                </div>
              </div>

              {form.textMode === "short" && (
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">
                      Max Characters (Optional)
                    </label>
                    <InfoTooltip text="Limit the maximum number of characters allowed in this text field. Leave blank for unlimited." size="sm" />
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={form.maxChars || ""}
                    disabled={isReadOnly}
                    onChange={(e) => setForm((p) => ({ ...p, maxChars: e.target.value ? Number(e.target.value) : undefined }))}
                    placeholder="e.g. 255"
                    className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500"
                  />
                </div>
              )}

              {form.textMode === "paragraph" && (
                <div className="pt-2 border-t border-line/80">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <label className="text-xs font-semibold text-fg-secondary">
                        Rich Text Editor
                      </label>
                      <InfoTooltip text="Enable rich text formatting toolbar (bold, lists, links) on client-facing records." size="sm" />
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={form.richText}
                        disabled={isReadOnly}
                        onChange={(e) => setForm((p) => ({ ...p, richText: e.target.checked }))}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3A-2. String Configuration (String Structure Builder: Placeholder / Value & Separator) */}
          {form.primaryCategory === "string" && (() => {
            const availFields = getAllFields(form.module).filter(
              (f) => f.key !== form.key
            );

            const currentItems = form.stringFormulaItems && form.stringFormulaItems.length > 0
              ? form.stringFormulaItems
              : [
                  { id: "s-1", type: "placeholder" as const, fieldKey: availFields[0]?.key || "name", separator: "" },
                  { id: "s-2", type: "value" as const, value: "_hi", separator: "" },
                ];

            const computedPattern = computeTemplateFromStringItems(currentItems);

            const previewResult = computedPattern ? computedPattern.replace(/{([a-zA-Z0-9_]+)}/g, (_, fKey) => {
              const matchF = availFields.find(f => f.key === fKey);
              return matchF ? matchF.label : fKey.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
            }) : "";

            return (
              <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-semibold text-fg-secondary">String Structure</label>
                    <InfoTooltip text="Construct this string by combining field placeholders, custom text values, and separators." size="sm" />
                  </div>
                  <span className="text-[11px] text-fg-subtle font-medium">
                    Placeholder / Value &amp; Separator
                  </span>
                </div>

                {/* Formula Items List */}
                <div className="space-y-2">
                  {currentItems.map((item, idx) => {
                    const isLast = idx === currentItems.length - 1;

                    return (
                      <div key={item.id || idx} className="flex items-center gap-1.5 flex-nowrap">
                        {/* Sequence number */}
                        <span className="w-5 h-5 flex items-center justify-center rounded-full bg-surface-strong/80 text-[10px] font-bold text-fg-tertiary shrink-0">
                          {idx + 1}
                        </span>

                        {/* Type selector: Placeholder or Value */}
                        <select
                          value={item.type}
                          disabled={isReadOnly}
                          onChange={(e) => {
                            const nextType = e.target.value as "placeholder" | "value";
                            const updated = currentItems.map((it, i) =>
                              i === idx
                                ? {
                                    ...it,
                                    type: nextType,
                                    fieldKey: nextType === "placeholder" ? it.fieldKey || availFields[0]?.key || "" : undefined,
                                    value: nextType === "value" ? it.value ?? "_hi" : undefined,
                                  }
                                : it
                            );
                            setForm((p) => ({
                              ...p,
                              stringFormulaItems: updated,
                              formulaTemplate: computeTemplateFromStringItems(updated),
                            }));
                          }}
                          className="w-28 sm:w-32 h-8 px-2 bg-surface border border-line rounded-lg text-xs font-semibold text-fg-secondary outline-none focus:border-primary-500 cursor-pointer shrink-0 shadow-2xs"
                        >
                          <option value="placeholder">Placeholder</option>
                          <option value="value">Value</option>
                        </select>

                        {/* If placeholder: fields dropdown */}
                        {item.type === "placeholder" ? (
                          <select
                            value={item.fieldKey || ""}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              const selectedKey = e.target.value;
                              const updated = currentItems.map((it, i) =>
                                i === idx ? { ...it, fieldKey: selectedKey } : it
                              );
                              setForm((p) => ({
                                ...p,
                                stringFormulaItems: updated,
                                formulaTemplate: computeTemplateFromStringItems(updated),
                              }));
                            }}
                            className="flex-1 min-w-[120px] h-8 px-2 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500 cursor-pointer shadow-2xs"
                          >
                            <option value="">Select field...</option>
                            {availFields.map((f) => (
                              <option key={f.key} value={f.key}>
                                {f.label} ({f.inputType})
                              </option>
                            ))}
                          </select>
                        ) : (
                          /* If value: custom text input */
                          <input
                            type="text"
                            value={item.value ?? ""}
                            disabled={isReadOnly}
                            placeholder="Enter text (e.g. _hi)"
                            onChange={(e) => {
                              const textVal = e.target.value;
                              const updated = currentItems.map((it, i) =>
                                i === idx ? { ...it, value: textVal } : it
                              );
                              setForm((p) => ({
                                ...p,
                                stringFormulaItems: updated,
                                formulaTemplate: computeTemplateFromStringItems(updated),
                              }));
                            }}
                            className="flex-1 min-w-[120px] h-8 px-2.5 bg-surface border border-line rounded-lg text-xs font-mono text-fg outline-none focus:border-primary-500 shadow-2xs"
                          />
                        )}

                        {/* Separator selector (shown if not last, or to define joiner with next) */}
                        {!isLast ? (
                          <select
                            value={item.separator !== undefined ? item.separator : ""}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              const sep = e.target.value;
                              const updated = currentItems.map((it, i) =>
                                i === idx ? { ...it, separator: sep } : it
                              );
                              setForm((p) => ({
                                ...p,
                                stringFormulaItems: updated,
                                formulaTemplate: computeTemplateFromStringItems(updated),
                              }));
                            }}
                            className="w-24 sm:w-28 h-8 px-1.5 bg-surface border border-line rounded-lg text-xs font-semibold text-primary-fg-700 outline-none focus:border-primary-500 cursor-pointer shrink-0 shadow-2xs"
                            title="Separator between this item and next"
                          >
                            <option value="">No gap</option>
                            <option value="_">_ (Underscore)</option>
                            <option value="-">- (Hyphen)</option>
                            <option value=" ">Space</option>
                            <option value=", ">, (Comma)</option>
                            <option value="/">/ (Slash)</option>
                          </select>
                        ) : (
                          <div className="w-24 sm:w-28 shrink-0 text-center text-[10px] text-fg-subtle font-medium select-none">
                            (End)
                          </div>
                        )}

                        {/* Remove item button */}
                        {!isReadOnly && currentItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const filtered = currentItems.filter((_, i) => i !== idx);
                              setForm((p) => ({
                                ...p,
                                stringFormulaItems: filtered,
                                formulaTemplate: computeTemplateFromStringItems(filtered),
                              }));
                            }}
                            className="p-1.5 text-fg-subtle hover:text-danger-fg-500 transition-colors cursor-pointer shrink-0 rounded hover:bg-surface-muted"
                            title="Remove item"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add Item Button */}
                {!isReadOnly && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const newItem: StringFormulaItem = {
                          id: `s-${Date.now()}`,
                          type: "placeholder",
                          fieldKey: availFields[0]?.key || "",
                          separator: "",
                        };
                        const updated = [...currentItems, newItem];
                        setForm((p) => ({
                          ...p,
                          stringFormulaItems: updated,
                          formulaTemplate: computeTemplateFromStringItems(updated),
                        }));
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-line hover:border-primary-400 hover:bg-primary-50/50 rounded-lg text-xs font-semibold text-primary-fg-600 transition-colors cursor-pointer shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5 text-primary-fg-500" />
                      <span>Add</span>
                    </button>
                  </div>
                )}

                {/* Live Preview Box */}
                <div className="p-3 bg-primary-50/70 border border-primary-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between text-primary-fg-900 font-semibold text-xs">
                    <span className="flex items-center gap-1.5 text-primary-fg-800">
                      <Sparkles className="w-3.5 h-3.5 text-primary-fg-600" />
                      Live Preview:
                    </span>
                    <span className="text-[11px] text-primary-fg-600 font-normal">
                      Evaluated String
                    </span>
                  </div>
                  <div className="p-2 bg-surface border border-primary-100 rounded-lg text-xs font-mono text-fg break-all font-semibold">
                    {previewResult || <span className="text-fg-subtle font-normal italic">e.g. {"{name}"}_hi</span>}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 3B. Number & Currency / Money Configuration */}
          {(form.primaryCategory === "number" || form.primaryCategory === "money") && (
            <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-3">
              {/* Currency Selector (for Money / Currency fields) */}
              {form.primaryCategory === "money" && (
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">Currency</label>
                    <InfoTooltip text="Select the currency denomination displayed alongside monetary amounts." size="sm" />
                  </div>
                  <AdminSelect
                    value={form.currency || "INR"}
                    disabled={isReadOnly}
                    onChange={(val) => setForm((p) => ({ ...p, currency: val }))}
                    options={Object.entries(CURRENCY_SYMBOLS).map(([code, symbol]) => ({
                      value: code,
                      label: `${code} (${symbol})`,
                      badge: symbol,
                    }))}
                  />
                </div>
              )}

              {/* Min & Max Bounds Configuration for numbers & currency */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">Min Value (Optional)</label>
                    <InfoTooltip text="Optional minimum allowed value." size="sm" />
                  </div>
                  <input
                    type="number"
                    value={form.minRange ?? ""}
                    disabled={isReadOnly}
                    onChange={(e) => setForm((p) => ({ ...p, minRange: e.target.value !== "" ? Number(e.target.value) : undefined }))}
                    placeholder="e.g. 0"
                    className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">Max Value (Optional)</label>
                    <InfoTooltip text="Optional maximum allowed value." size="sm" />
                  </div>
                  <input
                    type="number"
                    value={form.maxRange ?? ""}
                    disabled={isReadOnly}
                    onChange={(e) => setForm((p) => ({ ...p, maxRange: e.target.value !== "" ? Number(e.target.value) : undefined }))}
                    placeholder="e.g. 100"
                    className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              {/* Apply Formula Toggle (Positioned below Min Value / Max Value) */}
              <div className="flex items-center justify-between pt-2.5 border-t border-line">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-semibold text-fg-secondary">Apply Formula</label>
                  <InfoTooltip text="Automatically calculate this field value using a mathematical formula from other numeric/currency fields." size="sm" />
                </div>
                <label className="relative inline-flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.numberValueMode === "formula"}
                    disabled={isReadOnly}
                    onChange={(e) => {
                      const isFormula = e.target.checked;
                      if (isFormula) {
                        const avail = getAllFields(form.module).filter(
                          (f) => (f.inputType === "number" || f.inputType === "money") && f.key !== form.key
                        );
                        setForm((p) => ({
                          ...p,
                          numberValueMode: "formula",
                          formulaTerms: p.formulaTerms && p.formulaTerms.length > 0 ? p.formulaTerms : [
                            { fieldKey: avail[0]?.key || "", operator: "+" },
                            { fieldKey: avail[1]?.key || avail[0]?.key || "", operator: undefined }
                          ]
                        }));
                      } else {
                        setForm((p) => ({
                          ...p,
                          numberValueMode: "static"
                        }));
                      }
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                </label>
              </div>

              {/* Formula applying functionality shown only if toggle is enabled (in same row with reduced width) */}
              {form.numberValueMode === "formula" && (
                <div className="space-y-3 pt-2 border-t border-line">
                  {/* Select number fields and operators in the same row */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(form.formulaTerms || []).map((term, tIdx) => {
                      const availFields = getAllFields(form.module).filter(
                        (f) => (f.inputType === "number" || f.inputType === "money") && f.key !== form.key
                      );
                      const isLast = tIdx === (form.formulaTerms || []).length - 1;

                      return (
                        <div key={tIdx} className="flex items-center gap-1.5">
                          <div className="w-[145px] sm:w-[165px]">
                            <select
                              value={term.fieldKey}
                              disabled={isReadOnly}
                              onChange={(e) => {
                                const val = e.target.value;
                                setForm((p) => ({
                                  ...p,
                                  formulaTerms: (p.formulaTerms || []).map((tm, idx) => idx === tIdx ? { ...tm, fieldKey: val } : tm)
                                }));
                              }}
                              className="w-full px-2 py-1.5 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500"
                            >
                              <option value="">Select field...</option>
                              {availFields.map((f) => (
                                <option key={f.key} value={f.key}>{f.label} ({f.inputType})</option>
                              ))}
                            </select>
                          </div>

                          {!isLast && (
                            <select
                              value={term.operator || "+"}
                              disabled={isReadOnly}
                              onChange={(e) => {
                                const op = e.target.value as "+" | "-" | "*" | "/";
                                setForm((p) => ({
                                  ...p,
                                  formulaTerms: (p.formulaTerms || []).map((tm, idx) => idx === tIdx ? { ...tm, operator: op } : tm)
                                }));
                              }}
                              className="w-11 px-1 py-1.5 bg-surface border border-line rounded-lg text-xs font-bold text-primary-fg-600 text-center outline-none focus:border-primary-500 cursor-pointer"
                            >
                              <option value="+">+</option>
                              <option value="-">−</option>
                              <option value="*">×</option>
                              <option value="/">÷</option>
                            </select>
                          )}

                          {!isReadOnly && (form.formulaTerms || []).length > 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                setForm((p) => {
                                  const filtered = (p.formulaTerms || []).filter((_, idx) => idx !== tIdx);
                                  const normalized = filtered.map((item, idx) => idx === filtered.length - 1 ? { ...item, operator: undefined } : item);
                                  return { ...p, formulaTerms: normalized };
                                });
                              }}
                              className="p-1 text-fg-subtle hover:text-danger-fg-500 cursor-pointer"
                              title="Remove operand"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        const avail = getAllFields(form.module).filter(
                          (f) => (f.inputType === "number" || f.inputType === "money") && f.key !== form.key
                        );
                        setForm((p) => {
                          const current = p.formulaTerms || [];
                          const updated = current.map((tm, idx) => idx === current.length - 1 ? { ...tm, operator: tm.operator || "+" } : tm);
                          return {
                            ...p,
                            formulaTerms: [...updated, { fieldKey: avail[0]?.key || "", operator: undefined }]
                          };
                        });
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Operand / Field</span>
                    </button>
                  )}

                  {/* Formula Preview Box */}
                  <div className="p-2.5 bg-primary-50/70 border border-primary-200 rounded-xl text-xs text-primary-fg-900 font-mono flex items-center gap-2">
                    <span className="font-bold text-primary-fg-700">Formula:</span>
                    <span className="font-semibold">
                      {(form.formulaTerms || []).map((t) => `${t.fieldKey || "?"} ${t.operator ? `${t.operator} ` : ""}`).join("")}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3C. Date & Time Configuration */}
          {form.primaryCategory === "date_time" && (
            <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-3">
              {/* Capture Format */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                    Capture Format
                  </label>
                  <InfoTooltip text="Choose whether to capture Date only, Time only, or Both Date & Time." size="sm" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["date", "time", "both"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => setForm((p) => ({ ...p, dateTimeCapture: mode }))}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        form.dateTimeCapture === mode
                          ? "bg-surface border-primary-500 text-primary-fg-700 shadow-2xs"
                          : "bg-surface/60 border-line text-fg-tertiary hover:bg-surface"
                      }`}
                    >
                      {mode === "date" ? "Date only" : mode === "time" ? "Time only" : "Both (Date & Time)"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date Format (when capture is date or both) */}
              {form.dateTimeCapture !== "time" && (
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">
                      Date Format
                    </label>
                    <InfoTooltip text="Standard date display format on client records and views." size="sm" />
                  </div>
                  <AdminSelect
                    value={form.dateFormat}
                    disabled={isReadOnly}
                    onChange={(val) => setForm((p) => ({ ...p, dateFormat: val }))}
                    options={COMMON_DATE_FORMATS}
                  />
                </div>
              )}

              {/* Time Format & Timezone (when capture is time or both) */}
              {form.dateTimeCapture !== "date" && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <label className="block text-xs font-semibold text-fg-secondary">
                        Time Format
                      </label>
                      <InfoTooltip text="Choose 12-hour or 24-hour clock display." size="sm" />
                    </div>
                    <AdminSelect
                      value={form.timeFormat}
                      disabled={isReadOnly}
                      onChange={(val) => setForm((p) => ({ ...p, timeFormat: val as "12h" | "24h" }))}
                      options={[
                        { value: "12h", label: "12-hour (1:30 PM)" },
                        { value: "24h", label: "24-hour (13:30)" },
                      ]}
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <label className="block text-xs font-semibold text-fg-secondary">
                        Timezone
                      </label>
                      <InfoTooltip text="Reference timezone for time formatting." size="sm" />
                    </div>
                    <AdminSelect
                      value={form.timezone}
                      disabled={isReadOnly}
                      onChange={(val) => setForm((p) => ({ ...p, timezone: val }))}
                      options={COMMON_TIMEZONES}
                    />
                  </div>
                </div>
              )}

              {/* Min & Max Date/Time Bounds (Optional) — Positioned below formats */}
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-line/60">
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">
                      Min {form.dateTimeCapture === "time" ? "Time" : "Date"} (Optional)
                    </label>
                    <InfoTooltip text="Earliest selectable date or time constraint." size="sm" />
                  </div>
                  <input
                    type={form.dateTimeCapture === "time" ? "time" : form.dateTimeCapture === "date" ? "date" : "datetime-local"}
                    value={form.minDate || ""}
                    disabled={isReadOnly}
                    onChange={(e) => setForm((p) => ({ ...p, minDate: e.target.value || undefined }))}
                    className="w-full px-3 py-1.5 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">
                      Max {form.dateTimeCapture === "time" ? "Time" : "Date"} (Optional)
                    </label>
                    <InfoTooltip text="Latest selectable date or time constraint." size="sm" />
                  </div>
                  <input
                    type={form.dateTimeCapture === "time" ? "time" : form.dateTimeCapture === "date" ? "date" : "datetime-local"}
                    value={form.maxDate || ""}
                    disabled={isReadOnly}
                    onChange={(e) => setForm((p) => ({ ...p, maxDate: e.target.value || undefined }))}
                    className="w-full px-3 py-1.5 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3D. Group Field (Group of Existing Fields) */}
          {form.primaryCategory === "composite" && (
            <div className="space-y-3.5 p-3.5 bg-surface-subtle/70 border border-line rounded-xl">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                      Grouped Fields ({form.tableColumns.length})
                    </label>
                    <InfoTooltip text="Group existing fields in this module into this group structure. Each sub-field inherits its format, validation, and type rules without separate configuration." size="sm" />
                  </div>
                </div>

                {form.tableColumns.length === 0 ? (
                  <div className="p-4 bg-surface border border-line border-dashed rounded-xl text-center space-y-2">
                    <p className="text-xs font-semibold text-fg-secondary">
                      No Fields Grouped Yet
                    </p>
                    <p className="text-[11px] text-fg-muted max-w-sm mx-auto">
                      Select existing fields from this module to group into this group field, or click <strong>+ Add Field</strong> below.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {form.tableColumns.map((col, idx) => (
                      <div key={col.id} className="p-2.5 bg-surface border border-line rounded-xl shadow-2xs flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-[10px] font-mono font-bold text-fg-subtle bg-surface-muted px-1.5 py-0.5 rounded shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-fg-soft truncate">{col.name}</span>
                              <span className="text-[10px] font-semibold text-primary-fg-700 bg-primary-50 px-1.5 py-0.5 rounded border border-primary-100">
                                {col.type || col.inputType}
                              </span>
                            </div>
                            <div className="text-[10px] text-fg-subtle truncate mt-0.5">
                              Inheriting format and validation rules
                            </div>
                          </div>
                        </div>

                        {!isReadOnly && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveColumn(idx, -1)}
                              className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                              title="Move up"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === form.tableColumns.length - 1}
                              onClick={() => moveColumn(idx, 1)}
                              className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                              title="Move down"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeColumn(idx)}
                              className="p-1 text-fg-faint hover:text-danger-fg-500 cursor-pointer rounded"
                              title="Delete sub-field"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {!isReadOnly && (
                  <div className="flex justify-end mt-2.5">
                    <div className="relative" ref={existingFieldPickerRef}>
                      <button
                        type="button"
                        onClick={() => setExistingFieldPickerOpen((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted hover:text-fg-secondary transition-colors cursor-pointer py-1 px-1"
                        title="Add fields to this group"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Field</span>
                      </button>
                      {existingFieldPickerOpen && (
                        <div className="absolute right-0 bottom-full mb-1.5 w-72 bg-surface border border-line rounded-xl shadow-xl z-50 p-1.5 space-y-1">
                          <div className="px-2 py-1 text-[10px] font-bold text-fg-subtle uppercase tracking-wider">
                            Existing Fields in {MODULE_OPTIONS.find((m) => m.value === form.module)?.label || form.module}
                          </div>
                          {availableFieldsForComposite.length === 0 ? (
                            <div className="px-2.5 py-2 text-xs text-fg-subtle italic">No existing fields found in this module</div>
                          ) : (
                            <div className="space-y-0.5 max-h-48 overflow-y-auto">
                              {availableFieldsForComposite.map((f) => {
                                const isChecked = selectedExistingFieldKeys.includes(f.key);
                                return (
                                  <label
                                    key={f.key}
                                    className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                                      isChecked ? "bg-primary-50/70" : "hover:bg-surface-muted"
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() =>
                                          setSelectedExistingFieldKeys((prev) =>
                                            prev.includes(f.key)
                                              ? prev.filter((k) => k !== f.key)
                                              : [...prev, f.key]
                                          )
                                        }
                                        className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer shrink-0"
                                      />
                                      <div className="min-w-0">
                                        <div className="font-semibold text-fg-secondary truncate">{f.label}</div>
                                        <div className="text-[10px] text-fg-subtle font-mono truncate">{f.key}</div>
                                      </div>
                                    </div>
                                    <span className="text-[10px] text-fg-muted font-medium px-1.5 py-0.5 bg-surface-muted rounded shrink-0">
                                      {f.inputType}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          )}

                          <div className="pt-1.5 mt-1 border-t border-line-subtle flex items-center justify-between gap-2 px-1">
                            <button
                              type="button"
                              onClick={() => {
                                setExistingFieldPickerOpen(false);
                                setSelectedExistingFieldKeys([]);
                                setNestedDrawerCategory("text");
                                setNestedDrawerOpen(true);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-fg-700 hover:text-primary-fg-800 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Create New Field</span>
                            </button>
                            <button
                              type="button"
                              disabled={selectedExistingFieldKeys.length === 0}
                              onClick={handleConfirmMultiExistingFields}
                              className="px-2.5 py-1 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed text-fg-on-primary text-[11px] font-semibold cursor-pointer transition-colors"
                            >
                              Add{selectedExistingFieldKeys.length > 0 ? ` (${selectedExistingFieldKeys.length})` : ""}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Display Mode (placed below Grouped Fields as a Dropdown) */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="block text-xs font-semibold text-fg-secondary">
                    Display Mode
                  </label>
                  <InfoTooltip text="Choose how this group field appears on records. Data structure is shared between Table View and Group View." size="sm" />
                </div>
                <AdminSelect
                  value={form.compositeDisplayMode || "table"}
                  disabled={isReadOnly}
                  onChange={(val) => setForm((p) => ({ ...p, compositeDisplayMode: val as "table" | "group" }))}
                  options={[
                    { value: "table", label: "Table View (Spreadsheet Row)" },
                    { value: "group", label: "Group View (Card / Repeatable)" },
                  ]}
                />
              </div>


              {/* Min & Max Entries constraints */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line/70">
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">Min Entries</label>
                    <InfoTooltip text="Minimum number of entries/rows required. Leave blank or 0 for none." size="sm" />
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={form.minEntries ?? ""}
                    disabled={isReadOnly}
                    placeholder="0"
                    onChange={(e) => {
                      const val = e.target.value === "" ? undefined : Math.max(0, parseInt(e.target.value, 10));
                      setForm((p) => ({ ...p, minEntries: isNaN(val as any) ? undefined : val }));
                    }}
                    className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500 shadow-2xs"
                  />
                </div>

                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">Max Entries</label>
                    <InfoTooltip text="Maximum number of entries/rows allowed. Leave blank for unlimited." size="sm" />
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={form.maxEntries ?? ""}
                    disabled={isReadOnly}
                    placeholder="Unlimited"
                    onChange={(e) => {
                      const val = e.target.value === "" ? undefined : Math.max(1, parseInt(e.target.value, 10));
                      setForm((p) => ({ ...p, maxEntries: isNaN(val as any) ? undefined : val }));
                    }}
                    className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500 shadow-2xs"
                  />
                </div>
              </div>

              {/* Dynamic Group Field Binding */}
              <div className="pt-3 border-t border-line space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                      Field Dependency Binding
                    </label>
                    <InfoTooltip text="Bind a secondary field's options or derived value based on the selection of a primary field (e.g. Process determines Stage)." size="sm" />
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={Boolean(form.groupBindingEnabled)}
                      disabled={isReadOnly}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setForm((p) => ({
                          ...p,
                          groupBindingEnabled: checked,
                          groupBindingRules:
                            checked && (!p.groupBindingRules || p.groupBindingRules.length === 0)
                              ? [
                                  {
                                    id: `bind-${Date.now()}`,
                                    primarySubFieldId: p.groupBindingPrimarySubFieldId || "",
                                    secondarySubFieldId: p.groupBindingSecondarySubFieldId || "",
                                    bindingType: "options_filter",
                                  },
                                ]
                              : p.groupBindingRules,
                        }));
                      }}
                    />
                    <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600" />
                  </label>
                </div>

                {form.groupBindingEnabled && (() => {
                  const rules: GroupBindingRule[] =
                    form.groupBindingRules && form.groupBindingRules.length > 0
                      ? form.groupBindingRules
                      : [
                          {
                            id: `bind-default`,
                            primarySubFieldId: form.groupBindingPrimarySubFieldId || "",
                            secondarySubFieldId: form.groupBindingSecondarySubFieldId || "",
                            bindingType: "options_filter",
                          },
                        ];

                  const updateRule = (ruleId: string, patch: Partial<GroupBindingRule>) => {
                    setForm((p) => {
                      const base =
                        p.groupBindingRules && p.groupBindingRules.length > 0
                          ? p.groupBindingRules
                          : rules;
                      const next = base.map((r) => (r.id === ruleId ? { ...r, ...patch } : r));
                      return {
                        ...p,
                        groupBindingRules: next,
                        groupBindingPrimarySubFieldId: next[0]?.primarySubFieldId || "",
                        groupBindingSecondarySubFieldId: next[0]?.secondarySubFieldId || "",
                      };
                    });
                  };

                  const removeRule = (ruleId: string) => {
                    setForm((p) => {
                      const base =
                        p.groupBindingRules && p.groupBindingRules.length > 0
                          ? p.groupBindingRules
                          : rules;
                      const next = base.filter((r) => r.id !== ruleId);
                      return {
                        ...p,
                        groupBindingRules: next,
                        groupBindingPrimarySubFieldId: next[0]?.primarySubFieldId || "",
                        groupBindingSecondarySubFieldId: next[0]?.secondarySubFieldId || "",
                      };
                    });
                  };

                  const addRule = () => {
                    setForm((p) => {
                      const base =
                        p.groupBindingRules && p.groupBindingRules.length > 0
                          ? p.groupBindingRules
                          : rules;
                      const next: GroupBindingRule[] = [
                        ...base,
                        {
                          id: `bind-${Date.now()}-${base.length}`,
                          primarySubFieldId: "",
                          secondarySubFieldId: "",
                          secondarySubFieldIds: [],
                          bindingType: "options_filter",
                        },
                      ];
                      return { ...p, groupBindingRules: next };
                    });
                  };

                  const getRuleSecondaryIds = (rule: GroupBindingRule): string[] =>
                    rule.secondarySubFieldIds && rule.secondarySubFieldIds.length > 0
                      ? rule.secondarySubFieldIds
                      : rule.secondarySubFieldId
                      ? [rule.secondarySubFieldId]
                      : [];

                  const toggleSecondaryField = (rule: GroupBindingRule, colId: string) => {
                    const current = getRuleSecondaryIds(rule);
                    const nextIds = current.includes(colId)
                      ? current.filter((id) => id !== colId)
                      : [...current, colId];
                    updateRule(rule.id, {
                      secondarySubFieldIds: nextIds,
                      secondarySubFieldId: nextIds[0] || "",
                    });
                  };

                  const activeCount = rules.filter(
                    (r) => r.primarySubFieldId && getRuleSecondaryIds(r).length > 0
                  ).length;

                  return (
                    <div className="p-3 bg-surface border border-line rounded-xl space-y-2.5 animate-in fade-in duration-150">
                      <div className="space-y-2.5">
                        {rules.map((rule) => {
                          const selectedDepIds = getRuleSecondaryIds(rule);
                          const isDropdownOpen = openBindingDropdownRuleId === rule.id;
                          const selectedDepNames = form.tableColumns
                            .filter((col) => selectedDepIds.includes(col.id))
                            .map((col) => col.name);

                          // Map of dependent field id -> driving field name for OTHER rules (1-parent rule)
                          const boundElsewhereMap = new Map<string, string>();
                          for (const other of rules) {
                            if (other.id === rule.id) continue;
                            const driverName =
                              form.tableColumns.find((c) => c.id === other.primarySubFieldId)?.name ||
                              "another field";
                            for (const depId of getRuleSecondaryIds(other)) {
                              boundElsewhereMap.set(depId, driverName);
                            }
                          }

                          return (
                            <div
                              key={rule.id}
                              className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"
                            >
                              <div>
                                <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                                  Driving Field
                                </label>
                                <select
                                  value={rule.primarySubFieldId || ""}
                                  disabled={isReadOnly}
                                  onChange={(e) => {
                                    const nextPrimary = e.target.value;
                                    const cleanedDeps = selectedDepIds.filter((id) => id !== nextPrimary);
                                    updateRule(rule.id, {
                                      primarySubFieldId: nextPrimary,
                                      secondarySubFieldIds: cleanedDeps,
                                      secondarySubFieldId: cleanedDeps[0] || "",
                                    });
                                  }}
                                  className="w-full px-2.5 py-2 bg-surface-subtle border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500 cursor-pointer"
                                >
                                  <option value="">Select field...</option>
                                  {form.tableColumns.map((col) => (
                                    <option key={col.id} value={col.id}>
                                      {col.name} ({col.type || col.inputType})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="relative">
                                <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                                  Dependent Fields
                                </label>
                                <button
                                  type="button"
                                  disabled={isReadOnly}
                                  onClick={() =>
                                    setOpenBindingDropdownRuleId(isDropdownOpen ? null : rule.id)
                                  }
                                  className="w-full px-2.5 py-2 bg-surface-subtle border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500 cursor-pointer flex items-center justify-between gap-2 text-left"
                                >
                                  <span
                                    className={`truncate ${
                                      selectedDepNames.length > 0 ? "text-fg-soft" : "text-fg-muted"
                                    }`}
                                  >
                                    {selectedDepNames.length > 0
                                      ? selectedDepNames.join(", ")
                                      : "Select dependent fields..."}
                                  </span>
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 text-fg-muted shrink-0 transition-transform ${
                                      isDropdownOpen ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>

                                {isDropdownOpen && (
                                  <div className="absolute right-0 left-0 top-full mt-1 bg-surface border border-line rounded-xl shadow-xl z-50 p-1 space-y-0.5 max-h-48 overflow-y-auto">
                                    {form.tableColumns.filter(
                                      (col) => col.id !== rule.primarySubFieldId
                                    ).length === 0 ? (
                                      <div className="px-2.5 py-2 text-[11px] text-fg-subtle italic">
                                        No other fields in this group.
                                      </div>
                                    ) : (
                                      form.tableColumns
                                        .filter((col) => col.id !== rule.primarySubFieldId)
                                        .map((col) => {
                                          const isChecked = selectedDepIds.includes(col.id);
                                          const boundToOther = boundElsewhereMap.get(col.id);
                                          const isDisabled = Boolean(boundToOther);
                                          return (
                                            <label
                                              key={col.id}
                                              className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                                                isDisabled
                                                  ? "opacity-50 cursor-not-allowed"
                                                  : isChecked
                                                  ? "bg-primary-50/70 cursor-pointer"
                                                  : "hover:bg-surface-muted cursor-pointer"
                                              }`}
                                            >
                                              <div className="flex items-center gap-2 min-w-0">
                                                <input
                                                  type="checkbox"
                                                  checked={isChecked}
                                                  disabled={isDisabled}
                                                  onChange={() => {
                                                    if (!isDisabled) toggleSecondaryField(rule, col.id);
                                                  }}
                                                  className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer shrink-0 disabled:cursor-not-allowed"
                                                />
                                                <span className="truncate font-medium text-fg-secondary">
                                                  {col.name}
                                                </span>
                                              </div>
                                              {boundToOther ? (
                                                <span className="text-[10px] text-fg-subtle shrink-0">
                                                  Bound to {boundToOther}
                                                </span>
                                              ) : (
                                                <span className="text-[10px] text-fg-muted shrink-0">
                                                  {col.type || col.inputType}
                                                </span>
                                              )}
                                            </label>
                                          );
                                        })
                                    )}
                                  </div>
                                )}
                              </div>

                              {!isReadOnly && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (openBindingDropdownRuleId === rule.id) {
                                      setOpenBindingDropdownRuleId(null);
                                    }
                                    removeRule(rule.id);
                                  }}
                                  disabled={rules.length <= 1}
                                  className="p-2 text-fg-faint hover:text-danger-fg-500 disabled:opacity-20 cursor-pointer rounded-lg"
                                  title="Remove condition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {!isReadOnly && (
                        <div className="flex justify-end pt-0.5">
                          <button
                            type="button"
                            onClick={addRule}
                            className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted hover:text-fg-secondary transition-colors cursor-pointer py-0.5 px-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Condition</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* 3E. Media Attach Configuration (replaces File) */}
          {form.primaryCategory === "media" && (
            <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-3">
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                    Media Category
                  </label>
                  <InfoTooltip text="Select whether this field accepts Image, Document, or Audio uploads." size="sm" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["image", "document", "audio"] as const).map((mType) => (
                    <button
                      key={mType}
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => setForm((p) => ({
                        ...p,
                        mediaType: mType,
                        acceptedFormats: getAllMediaFormats(mType),
                      }))}
                      className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer capitalize ${
                        form.mediaType === mType
                          ? "bg-surface border-primary-500 text-primary-fg-700 shadow-2xs"
                          : "bg-surface/60 border-line text-fg-tertiary hover:bg-surface"
                      }`}
                    >
                      {mType}
                    </button>
                  ))}
                </div>
              </div>

              {/* Format Dropdown with Custom Type-In & Permanent Storage */}
              <MediaFormatDropdown
                category={form.mediaType as MediaCategory}
                selectedFormats={form.acceptedFormats}
                onChange={(fmts) => setForm((p) => ({ ...p, acceptedFormats: fmts }))}
                disabled={isReadOnly}
                zIndex={zIndex + 10}
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">
                      Max File Size (MB)
                    </label>
                    <InfoTooltip text="Maximum allowed file size per upload." size="sm" />
                  </div>
                  <AdminSelect
                    value={String(form.maxFileSizeMB)}
                    disabled={isReadOnly}
                    onChange={(val) => setForm((p) => ({ ...p, maxFileSizeMB: Number(val) || 10 }))}
                    options={[
                      { value: "5", label: "5 MB" },
                      { value: "10", label: "10 MB" },
                      { value: "25", label: "25 MB" },
                      { value: "50", label: "50 MB" },
                      { value: "100", label: "100 MB" },
                    ]}
                  />
                </div>

                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">
                      Upload Mode
                    </label>
                    <InfoTooltip text="Allow uploading single file or multiple attachments." size="sm" />
                  </div>
                  <AdminSelect
                    value={form.allowMultipleFiles ? "multiple" : "single"}
                    disabled={isReadOnly}
                    onChange={(val) => setForm((p) => ({ ...p, allowMultipleFiles: val === "multiple" }))}
                    options={[
                      { value: "single", label: "Single File" },
                      { value: "multiple", label: "Multiple Files" },
                    ]}
                  />
                </div>
              </div>

              {form.allowMultipleFiles && (
                <div>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <label className="block text-xs font-semibold text-fg-secondary">
                      Max File Count (Optional)
                    </label>
                    <InfoTooltip text="Maximum number of files users can attach. Leave blank for unlimited." size="sm" />
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={form.maxFiles || ""}
                    disabled={isReadOnly}
                    onChange={(e) => setForm((p) => ({ ...p, maxFiles: e.target.value ? Number(e.target.value) : undefined }))}
                    placeholder="Unlimited"
                    className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-xs font-medium text-fg-soft outline-none focus:border-primary-500"
                  />
                </div>
              )}
            </div>
          )}

          {/* 3F. Phone Number Configuration */}
          {form.primaryCategory === "tel" && (
            <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-3">
              <div className="flex items-center justify-between p-2.5 bg-surface border border-line rounded-xl">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-fg-soft">Show country code separately</span>
                  <InfoTooltip text="When enabled, a separate country code selector box (e.g. US +1) is shown before the phone input." size="sm" />
                </div>
                <label className="relative inline-flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.phoneShowCountryCode}
                    disabled={isReadOnly}
                    onChange={(e) => setForm((p) => ({ ...p, phoneShowCountryCode: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                </label>
              </div>

              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="block text-xs font-semibold text-fg-secondary">
                    Number Format Mask
                  </label>
                  <InfoTooltip text="Auto-formatting pattern applied as digits are typed." size="sm" />
                </div>
                <AdminSelect
                  value={form.phoneFormat}
                  disabled={isReadOnly}
                  onChange={(val) => setForm((p) => ({ ...p, phoneFormat: val }))}
                  options={COMMON_PHONE_FORMATS}
                />
              </div>
            </div>
          )}

          {/* 3G. Link to Mantra Entities (All 9 Modules + Column Selector) */}
          {form.primaryCategory === "crm_bind" && (
            <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-3.5">
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="text-xs font-semibold text-fg-secondary">Link to Mantra Entity Module</label>
                  <InfoTooltip text="Select which Mantra module to link to." size="sm" />
                </div>
                <AdminSelect
                  value={form.crmBindModule}
                  disabled={isReadOnly}
                  onChange={(val) => {
                    const mod = val as CrmBindModule;
                    const defaultCol = CRM_MODULE_COLUMNS[mod]?.[0]?.key || "name";
                    setForm((p) => ({ ...p, crmBindModule: mod, crmBindDisplayField: defaultCol }));
                  }}
                  options={[
                    { value: "client", label: "Clients (Profiles & Contacts)" },
                    { value: "call", label: "Calls (Telephony & Inquiries)" },
                    { value: "process", label: "Processes (Pipelines & Workflows)" },
                    { value: "appointment", label: "Appointments (Bookings & Sessions)" },
                    { value: "service", label: "Services (Treatments & Catalog)" },
                    { value: "invoice", label: "Invoices (Billing & Receipts)" },
                    { value: "claim", label: "Insurance & Claims (Claims & Billing)" },
                    { value: "payment", label: "Payments (Payment links & Receipts)" },
                    { value: "organization", label: "Organizations (Accounts & Companies)" },
                    { value: "teamMember", label: "Team Members (Staff & Providers)" },
                  ]}
                />
              </div>

              {/* Column Selection for chosen module */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="text-xs font-semibold text-fg-secondary">Select Column / Field</label>
                  <InfoTooltip text="Choose the specific column or property to display and link from this module." size="sm" />
                </div>
                <AdminSelect
                  value={form.crmBindDisplayField || CRM_MODULE_COLUMNS[form.crmBindModule]?.[0]?.key || "name"}
                  disabled={isReadOnly}
                  onChange={(val) => setForm((p) => ({ ...p, crmBindDisplayField: val }))}
                  options={(CRM_MODULE_COLUMNS[form.crmBindModule] || [
                    { key: "name", label: "Name" },
                    { key: "title", label: "Title" }
                  ]).map((c) => ({ value: c.key, label: c.label }))}
                />
              </div>

              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <label className="text-xs font-semibold text-fg-secondary">Selection Mode</label>
                  <InfoTooltip text="Choose whether users can link a single record or multiple records." size="sm" />
                </div>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-xs font-medium text-fg-secondary cursor-pointer select-none">
                    <input
                      type="radio"
                      name="crmSelectionMode"
                      disabled={isReadOnly}
                      checked={form.crmBindSelectionMode !== "multiple"}
                      onChange={() => setForm((p) => ({ ...p, crmBindSelectionMode: "single" }))}
                      className="w-4 h-4 text-primary-fg-600 border-line-strong focus:ring-primary-500 cursor-pointer accent-primary-600"
                    />
                    <span>Single Record</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-fg-secondary cursor-pointer select-none">
                    <input
                      type="radio"
                      name="crmSelectionMode"
                      disabled={isReadOnly}
                      checked={form.crmBindSelectionMode === "multiple"}
                      onChange={() => setForm((p) => ({ ...p, crmBindSelectionMode: "multiple" }))}
                      className="w-4 h-4 text-primary-fg-600 border-line-strong focus:ring-primary-500 cursor-pointer accent-primary-600"
                    />
                    <span>Multiple Records</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 3H. REDESIGNED LIST FIELD CONFIGURATION */}
          {form.primaryCategory === "list" && (
            <div className="p-4 bg-surface-subtle/70 border border-line rounded-xl space-y-4">
              {/* 1. Value Type Selector (Applies to all options in this list) */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                    List Option Value Type <span className="text-danger-fg-500">*</span>
                  </label>
                  <InfoTooltip text="Choose the data type for every option in this list (Text, Phone Number, Money, Date & Time, Composite, etc.)." size="sm" />
                </div>
                <AdminSelect
                  value={form.listValueType}
                  disabled={isReadOnly}
                  onChange={(val) => {
                    setForm((p) => ({
                      ...p,
                      listValueType: val as ListValueType,
                      inheritedFieldKey: "", // reset inherited field when value type changes
                    }));
                  }}
                  options={LIST_OPTION_VALUE_TYPES.map((t) => ({
                    value: t.value,
                    label: t.label,
                    subtitle: t.category,
                  }))}
                />
              </div>

              {/* 2. Type Inheritance: "Inherit Format From" */}
              <div className="p-3 bg-surface border border-line rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-semibold text-fg-soft">
                      Inherit Format From
                    </label>
                    <InfoTooltip text="Inherit input formatting, validation rules, and configuration (e.g. phone masking, currency, date format) from an existing field of the same type in this module." size="sm" />
                  </div>

                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setNestedDrawerCategory(form.listValueType as PrimaryFieldTypeCategory);
                        setNestedDrawerOpen(true);
                      }}
                      className="text-[11px] font-semibold text-primary-fg-600 hover:text-primary-fg-700 flex items-center gap-1 bg-primary-50 px-2 py-0.5 rounded-md border border-primary-200/80 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Field</span>
                    </button>
                  )}
                </div>

                {matchingFieldsInModule.length > 0 ? (
                  <div className="space-y-1.5">
                    <AdminSelect
                      value={form.inheritedFieldKey}
                      disabled={isReadOnly}
                      onChange={(val) => setForm((p) => ({
                        ...p,
                        inheritedFieldKey: val,
                        liveLinkedFieldKey: p.liveSync ? val : "",
                      }))}
                      placeholder="— Select an existing field to inherit format —"
                      options={[
                        { value: "", label: "— Select an existing field to inherit format —" },
                        ...matchingFieldsInModule.map((f) => ({
                          value: f.key,
                          label: `${f.label} (${f.key})`,
                          subtitle: f.module ? `Module: ${f.module}` : undefined,
                        })),
                      ]}
                    />
                    {form.inheritedFieldKey ? (
                      <p className="text-[11px] text-success-fg-700 font-medium flex items-center gap-1">
                        <Check className="w-3 h-3 stroke-[3]" />
                        <span>Inheriting rules and format from <strong>{inheritedFieldDef?.label || form.inheritedFieldKey}</strong></span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-warning-fg-600 font-medium">
                        Please select an existing field or click &ldquo;+ Add Field&rdquo; above to inherit its configuration.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="p-3 bg-surface-subtle border border-line/80 rounded-lg flex items-center justify-between gap-3">
                    <p className="text-xs text-fg-muted">
                      No existing <strong>{LIST_OPTION_VALUE_TYPES.find((t) => t.value === form.listValueType)?.label || form.listValueType}</strong> fields found in this module.
                    </p>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setNestedDrawerCategory(form.listValueType as PrimaryFieldTypeCategory);
                          setNestedDrawerOpen(true);
                        }}
                        className="px-2.5 py-1 text-xs font-semibold text-fg-on-emphasis bg-primary-600 hover:bg-primary-700 rounded-md transition-colors cursor-pointer shrink-0"
                      >
                        + Add Field
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Defined Options List (Value-only, no separate label field) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                      Defined Options ({form.options.length})
                    </span>
                    <InfoTooltip text={`Each option has its own typed value under ${LIST_OPTION_VALUE_TYPES.find((t) => t.value === form.listValueType)?.label || form.listValueType}.`} size="sm" />
                  </div>

                  {!isReadOnly && canClientAddOptions && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCsvImportModalOpen(true)}
                        disabled={!form.inheritedFieldKey}
                        title={!form.inheritedFieldKey ? "Select an existing field first" : "Import options from a CSV file"}
                        className={`flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border transition-colors shadow-2xs ${
                          form.inheritedFieldKey
                            ? "text-accent-indigo-fg-600 hover:text-accent-indigo-fg-700 cursor-pointer bg-accent-indigo-50 hover:bg-accent-indigo-100/70 border-accent-indigo-200"
                            : "text-fg-subtle bg-surface-muted border-line cursor-not-allowed opacity-60"
                        }`}
                      >
                        <Upload className="w-3 h-3" />
                        <span>Import CSV</span>
                      </button>

                      <button
                        type="button"
                        onClick={form.inheritedFieldKey ? addOption : undefined}
                        disabled={!form.inheritedFieldKey}
                        title={!form.inheritedFieldKey ? "Select an existing field or click '+ Add Field' above first" : undefined}
                        className={`flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border transition-colors ${
                          form.inheritedFieldKey
                            ? "text-primary-fg-600 hover:text-primary-fg-700 cursor-pointer bg-primary-50 border-primary-200"
                            : "text-fg-subtle bg-surface-muted border-line cursor-not-allowed opacity-60"
                        }`}
                      >
                        <Plus className="w-3 h-3" /> Add Option
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {!form.inheritedFieldKey ? (
                    <div className="p-4 bg-surface-subtle border border-line border-dashed rounded-xl text-center space-y-2">
                      <p className="text-xs font-semibold text-fg-secondary">
                        Inherited Field Required
                      </p>
                      <p className="text-[11px] text-fg-muted max-w-sm mx-auto">
                        Please select an existing field or click <strong>+ Add Field</strong> in &ldquo;Inherit Format From&rdquo; above to enable adding options.
                      </p>
                      {matchingFieldsInModule.length === 0 && !isReadOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setNestedDrawerCategory(form.listValueType as PrimaryFieldTypeCategory);
                            setNestedDrawerOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-fg-on-emphasis bg-primary-600 hover:bg-primary-700 rounded-lg shadow-2xs cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create New {LIST_OPTION_VALUE_TYPES.find((t) => t.value === form.listValueType)?.label || "Field"}</span>
                        </button>
                      )}
                    </div>
                  ) : form.options.length === 0 ? (
                    <div className="p-4 bg-surface border border-line border-dashed rounded-xl text-xs text-fg-subtle text-center space-y-1">
                      <p className="font-semibold text-fg-tertiary">No options defined yet</p>
                      <p className="text-[11px] text-fg-subtle">Click &ldquo;+ Add Option&rdquo; above to define your first option value.</p>
                    </div>
                  ) : (
                    form.options.map((opt, idx) => (
                      <div
                        key={opt.id || idx}
                        className="p-3 bg-surface border border-line rounded-xl shadow-2xs space-y-2.5 hover:border-line-strong transition-colors"
                      >
                        {form.listValueType === "composite" ? (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-mono font-bold text-fg-subtle bg-surface-muted px-1.5 py-0.5 rounded shrink-0">
                                  #{idx + 1}
                                </span>
                                <span className="text-xs font-bold text-fg-soft">
                                  Option #{idx + 1}
                                </span>
                                {inheritedFieldDef?.label && (
                                  <span className="text-[10px] font-medium text-fg-muted bg-surface-subtle px-1.5 py-0.5 rounded border border-line/80">
                                    {inheritedFieldDef.label}
                                  </span>
                                )}
                              </div>

                              {!isReadOnly && (
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moveOption(idx, -1)}
                                    className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                                    title="Move up"
                                  >
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === form.options.length - 1}
                                    onClick={() => moveOption(idx, 1)}
                                    className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                                    title="Move down"
                                  >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </button>
                                  <OptionRowMenu
                                    scopingRules={opt.scopingRules}
                                    parentRules={form.scopingRules}
                                    onScopingRulesChange={adminRoute ? (r) => updateOption(idx, { scopingRules: r }) : undefined}
                                    isDefault={opt.isDefault}
                                    onToggleDefault={() => {
                                      const isCurrentlyDefault = opt.isDefault;
                                      if (isCurrentlyDefault) {
                                        updateOption(idx, { isDefault: false });
                                        if (form.defaultValue === opt.value || form.defaultValue === opt.label) {
                                          setForm((p) => ({ ...p, defaultValue: undefined }));
                                        }
                                      } else {
                                        if (form.selectionMode === "single") {
                                          const updated = form.options.map((o, i) => ({
                                            ...o,
                                            isDefault: i === idx,
                                          }));
                                          setForm((p) => ({
                                            ...p,
                                            options: updated,
                                            defaultValue: opt.value || opt.label,
                                          }));
                                        } else {
                                          updateOption(idx, { isDefault: true });
                                        }
                                      }
                                    }}
                                    onDelete={() => removeOption(idx)}
                                  />
                                </div>
                              )}
                            </div>

                            {inheritedCompositeSubFields.length === 0 ? (
                              <div className="p-2.5 bg-surface-subtle border border-line rounded-lg text-xs text-fg-subtle italic">
                                No sub-fields configured on inherited composite field.
                              </div>
                            ) : (
                              <div className="grid grid-cols-2 gap-2.5 p-2.5 bg-surface-subtle/70 border border-line/80 rounded-lg">
                                {inheritedCompositeSubFields.map((sub) => {
                                  const optObj: Record<string, any> =
                                    opt.value && typeof opt.value === "object" && !Array.isArray(opt.value)
                                      ? opt.value
                                      : {};
                                  return (
                                    <div key={sub.id} className="space-y-1">
                                      <label className="block text-[10px] font-semibold text-fg-tertiary uppercase tracking-wider truncate">
                                        {sub.name} {sub.required && <span className="text-danger-fg-500">*</span>}
                                      </label>
                                      <FieldInputRenderer
                                        subField={sub}
                                        value={optObj[sub.id] ?? ""}
                                        onChange={(subVal) => {
                                          const updatedObj = { ...optObj, [sub.id]: subVal };
                                          const preview = formatCompositePreview(updatedObj);
                                          updateOption(idx, {
                                            value: updatedObj,
                                            label: preview || `Option #${idx + 1}`,
                                          });
                                        }}
                                        isSubField={true}
                                        disabled={isReadOnly}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Composite preview banner */}
                            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-surface-subtle border border-line/70 rounded-md text-[11px]">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle">Display Preview:</span>
                              <span className="font-semibold text-fg-secondary truncate">
                                {formatCompositePreview(opt.value) || <span className="text-fg-subtle italic">No sub-field values entered</span>}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold text-fg-subtle bg-surface-muted px-1.5 py-0.5 rounded shrink-0">
                              #{idx + 1}
                            </span>

                            <div className="flex-1 min-w-0">
                              <FieldInputRenderer
                                field={inheritedFieldDef}
                                value={opt.value}
                                onChange={(val) => updateOption(idx, {
                                  value: val,
                                  label: typeof val === "string" ? val : String(val ?? ""),
                                })}
                                disabled={isReadOnly}
                              />
                            </div>

                            {/* Subtle Default Badge */}
                            {opt.isDefault && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary-50 text-primary-fg-700 border border-primary-200/80 shrink-0">
                                <Star className="w-2.5 h-2.5 fill-primary-fg-500 text-primary-fg-500" />
                                <span>Default</span>
                              </span>
                            )}

                            {!isReadOnly && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveOption(idx, -1)}
                                  className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                                  title="Move up"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === form.options.length - 1}
                                  onClick={() => moveOption(idx, 1)}
                                  className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                                  title="Move down"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                                <OptionRowMenu
                                  scopingRules={opt.scopingRules}
                                  parentRules={form.scopingRules}
                                  onScopingRulesChange={adminRoute ? (r) => updateOption(idx, { scopingRules: r }) : undefined}
                                  isDefault={opt.isDefault}
                                  onToggleDefault={() => {
                                    const isCurrentlyDefault = opt.isDefault;
                                    if (isCurrentlyDefault) {
                                      updateOption(idx, { isDefault: false });
                                      if (form.defaultValue === opt.value || form.defaultValue === opt.label) {
                                        setForm((p) => ({ ...p, defaultValue: undefined }));
                                      }
                                    } else {
                                      if (form.selectionMode === "single") {
                                        const updated = form.options.map((o, i) => ({
                                          ...o,
                                          isDefault: i === idx,
                                        }));
                                        setForm((p) => ({
                                          ...p,
                                          options: updated,
                                          defaultValue: opt.value || opt.label,
                                        }));
                                      } else {
                                        updateOption(idx, { isDefault: true });
                                      }
                                    }
                                  }}
                                  onDelete={() => removeOption(idx)}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* 4. LIST BEHAVIOR CONFIGURATION (Applicable to all modes) */}
              <div className="pt-3 border-t border-line/80 space-y-3">
                <div className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider">
                  List Render & Behavior Configuration
                </div>

                {/* 1. Allow Search Bar Toggle */}
                <div className="flex items-center justify-between p-2.5 bg-surface border border-line rounded-xl">
                  <div className="flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5 text-fg-muted" />
                    <span className="text-xs font-semibold text-fg-soft">Allow Search Bar</span>
                    <InfoTooltip text="Show a search and filter input at the top of the option dropdown." size="sm" />
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={form.allowSearch}
                      disabled={isReadOnly}
                      onChange={(e) => setForm((p) => ({ ...p, allowSearch: e.target.checked }))}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                  </label>
                </div>

                {/* 2. Checkbox: Add options if not available */}
                <div className="flex items-center justify-between p-2.5 bg-surface border border-line rounded-xl">
                  <div className="flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-primary-fg-600 shrink-0" />
                    <div>
                      <span className="text-xs font-semibold text-fg-soft block">Allow adding custom options if not available</span>
                      <span className="text-[10px] text-fg-muted block">Users can type any new option at runtime to add and select it</span>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer select-none shrink-0 ml-3">
                    <input
                      type="checkbox"
                      checked={Boolean(form.allowCustomOptions)}
                      disabled={isReadOnly}
                      onChange={(e) => setForm((p) => ({ ...p, allowCustomOptions: e.target.checked }))}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                  </label>
                </div>

                {/* 3. Sorting Order & Selection Mode */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <ArrowUpDown className="w-3.5 h-3.5 text-fg-muted" />
                      <label className="block text-xs font-semibold text-fg-secondary">
                        Sorting Order
                      </label>
                      <InfoTooltip text="Order in which options are presented in client dropdowns." size="sm" />
                    </div>
                    <AdminSelect
                      value={form.sortOrder}
                      disabled={isReadOnly}
                      onChange={(val) => setForm((p) => ({ ...p, sortOrder: val as any }))}
                      options={[
                        { value: "manual", label: "Manual Order (Admin Defined)" },
                        { value: "alphabetical_asc", label: "Alphabetical (A - Z)" },
                        { value: "alphabetical_desc", label: "Alphabetical (Z - A)" },
                        { value: "recent", label: "Most Recently Added First" },
                      ]}
                    />
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <label className="block text-xs font-semibold text-fg-secondary">
                        Selection Mode
                      </label>
                      <InfoTooltip text="Allow picking a single choice or multiple options." size="sm" />
                    </div>
                    <AdminSelect
                      value={form.selectionMode}
                      disabled={isReadOnly}
                      onChange={(val) => setForm((p) => ({ ...p, selectionMode: val as "single" | "multiple" }))}
                      options={[
                        { value: "single", label: "Single Selection" },
                        { value: "multiple", label: "Multiple (Multiselect)" },
                      ]}
                    />
                  </div>
                </div>

                {/* 4. Link it with the value Toggle */}
                <div className="p-3 bg-surface border border-line rounded-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-primary-fg-600" />
                      <span className="text-xs font-bold text-fg-soft">
                        Link it with the value
                      </span>
                      <InfoTooltip
                        text={
                          form.inheritedFieldKey
                            ? `When enabled, values from ${inheritedFieldDef?.label || form.inheritedFieldKey} automatically become selectable options in this list.`
                            : "When enabled, options in this list automatically link and synchronize with values from the inherited field."
                        }
                        size="sm"
                      />
                    </div>
                    <label className={`relative inline-flex items-center select-none ${(!form.inheritedFieldKey || isReadOnly) ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                      <input
                        type="checkbox"
                        checked={Boolean(form.liveSync && form.inheritedFieldKey)}
                        disabled={isReadOnly || !form.inheritedFieldKey}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setForm((p) => ({
                            ...p,
                            liveSync: checked,
                            liveLinkedFieldKey: checked ? p.inheritedFieldKey : "",
                          }));
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3H-2. NEW LIST FIELD CONFIGURATION (Basic List vs Advanced List vs Advance 2) */}
          {form.primaryCategory === "new_list" && (
            <div className="p-4 bg-surface-subtle/70 border border-line rounded-xl space-y-3.5">
              {/* LIST TYPE SELECTOR */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="block text-xs font-semibold text-fg-secondary">List Type</label>
                  <InfoTooltip text="Choose between Basic (single column) or Advance List (Multi Column)." size="sm" />
                </div>
                <AdminSelect
                  value={form.newListSourceMode === "advance_2" ? "manual" : form.newListSourceMode}
                  disabled={isReadOnly}
                  onChange={(val) => setForm((p) => ({ ...p, newListSourceMode: val as any }))}
                  options={[
                    { value: "manual", label: "Basic (single column)" },
                    { value: "option_list", label: "Advance List(Multi Column)" },
                  ]}
                />
              </div>

              {/* ─────────────────────────────────────────────────────────────
                  MODE 1 — BASIC LIST (Defined Options with Default Toggle)
                 ───────────────────────────────────────────────────────────── */}
              {form.newListSourceMode === "manual" && (
                <div className="space-y-3 pt-1">
                  {/* Options List Builder */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-fg-secondary">
                          Options ({form.options.length})
                        </span>
                        <InfoTooltip text="Add options and optionally set one as default value." size="sm" />
                      </div>

                      {!isReadOnly && canClientAddOptions && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCsvImportModalOpen(true)}
                            className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border text-accent-indigo-fg-600 hover:text-accent-indigo-fg-700 cursor-pointer bg-accent-indigo-50 hover:bg-accent-indigo-100/70 border-accent-indigo-200 transition-colors shadow-2xs"
                            title="Import options from a CSV file (or download template)"
                          >
                            <Upload className="w-3 h-3" />
                            <span>Import CSV</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const newIdx = form.options.length + 1;
                              setForm((p) => ({
                                ...p,
                                options: [
                                  ...p.options,
                                  {
                                    id: Date.now(),
                                    label: "",
                                    value: "",
                                    index: newIdx,
                                  },
                                ],
                              }));
                            }}
                            className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border text-primary-fg-600 hover:text-primary-fg-700 cursor-pointer bg-primary-50 border-primary-200 transition-colors"
                          >
                            <Plus className="w-3 h-3" /> Add Option
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {form.options.length === 0 ? (
                        <div className="p-4 bg-surface border border-line border-dashed rounded-xl text-xs text-fg-subtle text-center">
                          No options defined yet. Click &ldquo;+ Add Option&rdquo; above.
                        </div>
                      ) : (
                        form.options.map((opt, idx) => (
                          <div
                            key={opt.id || idx}
                            className={`flex items-center gap-2 p-2.5 bg-surface border rounded-xl shadow-2xs transition-colors ${
                              opt.isDefault ? "border-primary-300 bg-primary-50/20" : "border-line hover:border-line-strong"
                            }`}
                          >
                            <span className="text-[10px] font-mono font-bold text-fg-subtle bg-surface-muted px-1.5 py-0.5 rounded shrink-0">
                              #{idx + 1}
                            </span>

                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={typeof opt.value === "string" ? opt.value : opt.label || ""}
                                disabled={isReadOnly}
                                placeholder={`Option #${idx + 1}...`}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateOption(idx, { value: val, label: val });
                                }}
                                className="w-full px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg outline-none focus:border-primary-500 font-medium text-fg-soft"
                              />
                            </div>

                            {/* Subtle Default Badge */}
                            {opt.isDefault && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary-50 text-primary-fg-700 border border-primary-200/80 shrink-0">
                                <Star className="w-2.5 h-2.5 fill-primary-fg-500 text-primary-fg-500" />
                                <span>Default</span>
                              </span>
                            )}

                            {!isReadOnly && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveOption(idx, -1)}
                                  className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                                  title="Move up"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === form.options.length - 1}
                                  onClick={() => moveOption(idx, 1)}
                                  className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                                  title="Move down"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                                <OptionRowMenu
                                  scopingRules={opt.scopingRules}
                                  parentRules={form.scopingRules}
                                  onScopingRulesChange={adminRoute ? (r) => updateOption(idx, { scopingRules: r }) : undefined}
                                  isDefault={opt.isDefault}
                                  onToggleDefault={() => {
                                    const isCurrentlyDefault = opt.isDefault;
                                    if (isCurrentlyDefault) {
                                      updateOption(idx, { isDefault: false });
                                      if (form.defaultValue === opt.value || form.defaultValue === opt.label) {
                                        setForm((p) => ({ ...p, defaultValue: undefined }));
                                      }
                                    } else {
                                      if (form.selectionMode === "single") {
                                        const updated = form.options.map((o, i) => ({
                                          ...o,
                                          isDefault: i === idx,
                                        }));
                                        setForm((p) => ({
                                          ...p,
                                          options: updated,
                                          defaultValue: opt.value || opt.label,
                                        }));
                                      } else {
                                        updateOption(idx, { isDefault: true });
                                      }
                                    }
                                  }}
                                  onDelete={() => removeOption(idx)}
                                />
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  MODE 2 — ADVANCED LIST (Linked to Existing Group Field)
                 ───────────────────────────────────────────────────────────── */}
              {form.newListSourceMode === "option_list" && (
                <div className="space-y-4 pt-1">
                  {/* Select Source Group Field */}
                  <div className="p-3 bg-surface border border-line rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-fg-soft uppercase tracking-wider">
                        Source Group Field <span className="text-danger-fg-500">*</span>
                      </label>
                      {!isReadOnly && availableCompositeFieldsInModule.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setNestedDrawerCategory("composite");
                            setNestedDrawerOpen(true);
                          }}
                          className="flex items-center gap-1 text-[11px] font-semibold text-primary-fg-600 hover:text-primary-fg-700 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Create New</span>
                        </button>
                      )}
                    </div>

                    {availableCompositeFieldsInModule.length > 0 ? (
                      <div className="space-y-1.5">
                        <AdminSelect
                          value={form.newListSourceCompositeKey}
                          disabled={isReadOnly}
                          onChange={(val) => handleSelectCompositeForNewList(val)}
                          placeholder="— Select an existing group field —"
                          options={[
                            { value: "", label: "— Select an existing group field —" },
                            ...availableCompositeFieldsInModule.map((cf) => ({
                              value: cf.key,
                              label: `${cf.label} (${cf.key})`,
                              subtitle: `Type: ${cf.inputType === "table" ? "Table" : "Group"} • ${resolveColumnsOrSubFields(cf).length} columns`,
                            })),
                          ]}
                        />
                        {form.newListSourceCompositeKey && selectedCompositeDef && (
                          <p className="text-[11px] text-success-fg-700 font-medium flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>
                              Connected to <strong>{selectedCompositeDef.label}</strong> ({selectedCompositeColumns.length} columns)
                            </span>
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 bg-surface-subtle border border-line border-dashed rounded-xl text-center space-y-2.5">
                        <p className="text-xs font-medium text-fg-tertiary">No group fields found in this module</p>
                        {!isReadOnly && (
                          <button
                            type="button"
                            onClick={() => {
                              setNestedDrawerCategory("composite");
                              setNestedDrawerOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-50 text-primary-fg-600 hover:bg-primary-100 hover:text-primary-fg-700 font-semibold text-xs rounded-lg border border-primary-200 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Create Group Field</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Column Properties Configuration Table */}
                  {selectedCompositeColumns.length > 0 && (
                    <div className="p-3 bg-surface border border-line rounded-xl space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-fg-soft uppercase tracking-wider">
                          Per-Column Behavior Properties
                        </span>
                        <span className="text-[10px] bg-surface-muted text-fg-tertiary px-2 py-0.5 rounded-md font-medium">
                          {selectedCompositeColumns.length} Columns
                        </span>
                      </div>

                      {/* Matrix Grid */}
                      <div className="border border-line rounded-lg overflow-x-auto">
                        <table className="w-full min-w-[440px] text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-surface-muted/80 border-b border-line text-[11px] font-bold text-fg-secondary">
                              <th className="px-3 py-2 min-w-[140px]">Column Name</th>
                              <th className="px-2 py-2 text-center w-24">Type</th>
                              <th className="px-2 py-2 text-center w-24">
                                <span className="text-primary-fg-700">Primary</span>
                              </th>
                              <th className="px-2 py-2 text-center w-24">
                                <span className="text-success-fg-700">Editable</span>
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line-subtle">
                            {selectedCompositeColumns.map((col, idx) => {
                              const existingCfg = form.newListColumnConfigs.find((c) => c.columnId === col.id) || {
                                columnId: col.id,
                                columnName: col.name,
                                columnType: col.inputType,
                                isPrimary: idx === 0,
                                isDisable: false,
                                isEditable: idx !== 0,
                              };

                              const isPrimary = Boolean(existingCfg.isPrimary);
                              const isEditable = Boolean(existingCfg.isEditable);

                              return (
                                <tr key={col.id} className="hover:bg-surface-subtle/60 transition-colors">
                                  <td className="px-3 py-2.5">
                                    <div className="font-semibold text-fg-soft text-xs">{col.name}</div>
                                    <div className="text-[10px] font-mono text-fg-subtle">{col.id}</div>
                                  </td>
                                  <td className="px-2 py-2.5 text-center">
                                    <span className="text-[10px] font-medium bg-surface-muted text-fg-tertiary px-1.5 py-0.5 rounded border border-line/60 uppercase">
                                      {col.inputType || "text"}
                                    </span>
                                  </td>
                                  {/* 1. Primary Radio (exactly 1 marked Primary) */}
                                  <td className="px-2 py-2.5 text-center">
                                    <label className="inline-flex items-center justify-center p-1 cursor-pointer">
                                      <input
                                        type="radio"
                                        name="primaryColumnRadio"
                                        disabled={isReadOnly}
                                        checked={isPrimary}
                                        onChange={() => {
                                          const next = selectedCompositeColumns.map((c) => {
                                            const cfg = form.newListColumnConfigs.find((x) => x.columnId === c.id) || {
                                              columnId: c.id,
                                              columnName: c.name,
                                              columnType: c.inputType,
                                              isPrimary: false,
                                              isDisable: false,
                                              isEditable: true,
                                            };
                                            const selectedThis = c.id === col.id;
                                            return {
                                              ...cfg,
                                              columnId: c.id,
                                              columnName: c.name,
                                              columnType: c.inputType,
                                              isPrimary: selectedThis,
                                              isDisable: false,
                                              isEditable: selectedThis ? false : cfg.isEditable,
                                            };
                                          });
                                          setForm((p) => ({ ...p, newListColumnConfigs: next }));
                                        }}
                                        className="w-4 h-4 text-primary-fg-600 cursor-pointer accent-primary-600"
                                      />
                                    </label>
                                  </td>
                                  {/* 2. Editable Checkbox */}
                                  <td className="px-2 py-2.5 text-center">
                                    <label className={`inline-flex items-center justify-center p-1 ${isPrimary || isReadOnly ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}>
                                      <input
                                        type="checkbox"
                                        disabled={isPrimary || isReadOnly}
                                        checked={isPrimary ? false : isEditable}
                                        onChange={(e) => {
                                          const checked = e.target.checked;
                                          const next = selectedCompositeColumns.map((c) => {
                                            const cfg = form.newListColumnConfigs.find((x) => x.columnId === c.id) || {
                                              columnId: c.id,
                                              columnName: c.name,
                                              columnType: c.inputType,
                                              isPrimary: c.id === col.id ? isPrimary : false,
                                              isDisable: false,
                                              isEditable: true,
                                            };
                                            if (c.id === col.id) {
                                              return {
                                                ...cfg,
                                                columnId: c.id,
                                                columnName: c.name,
                                                columnType: c.inputType,
                                                isEditable: checked,
                                                isDisable: false,
                                              };
                                            }
                                            return cfg;
                                          });
                                          setForm((p) => ({ ...p, newListColumnConfigs: next }));
                                        }}
                                        className="w-4 h-4 text-success-fg-600 rounded cursor-pointer accent-success-600"
                                      />
                                    </label>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Defined Option Items / Records for Option List */}
                  {selectedCompositeColumns.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 px-1">
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                            Option Rows ({form.options.length})
                          </label>
                          <InfoTooltip text="Options added to this list reflect the spreadsheet view of the selected group field." size="sm" />
                        </div>

                        {!isReadOnly && canClientAddOptions && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCsvImportModalOpen(true)}
                              className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border text-accent-indigo-fg-600 hover:text-accent-indigo-fg-700 cursor-pointer bg-accent-indigo-50 hover:bg-accent-indigo-100/70 border-accent-indigo-200 transition-colors shadow-2xs"
                              title="Import option rows from a CSV file (or download template)"
                            >
                              <Upload className="w-3 h-3" />
                              <span>Import CSV</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const newIdx = form.options.length + 1;
                                const initialRowVals: Record<string, any> = {};
                                selectedCompositeColumns.forEach((c) => {
                                  initialRowVals[c.id] = "";
                                });
                                setForm((p) => ({
                                  ...p,
                                  options: [
                                    ...p.options,
                                    {
                                      id: Date.now() + newIdx,
                                      label: "",
                                      value: initialRowVals,
                                      index: newIdx,
                                    },
                                  ],
                                }));
                              }}
                              className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border text-primary-fg-600 hover:text-primary-fg-700 cursor-pointer bg-primary-50 hover:bg-primary-100/70 border-primary-200 transition-colors shadow-2xs"
                            >
                              <Plus className="w-3 h-3" /> Add Option Row
                            </button>
                          </div>
                        )}
                      </div>

                      {form.options.length === 0 ? (
                        <div className="p-4 text-center border border-line rounded-xl bg-surface shadow-2xs space-y-1.5">
                          <p className="text-xs text-fg-subtle">
                            Table starts empty by default.
                          </p>
                          {!isReadOnly && canClientAddOptions && (
                            <div className="flex justify-end pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const newIdx = 1;
                                  const initialRowVals: Record<string, any> = {};
                                  selectedCompositeColumns.forEach((c) => {
                                    initialRowVals[c.id] = "";
                                  });
                                  setForm((p) => ({
                                    ...p,
                                    options: [
                                      {
                                        id: Date.now() + newIdx,
                                        label: "",
                                        value: initialRowVals,
                                        index: newIdx,
                                      },
                                    ],
                                  }));
                                }}
                                className="text-xs font-semibold flex items-center gap-1 cursor-pointer bg-transparent p-0 text-primary-fg-600 hover:text-primary-fg-700 hover:underline"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Pre-seed a Default Row</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="border border-line rounded-xl overflow-hidden bg-surface shadow-2xs">
                          <div className="overflow-x-auto max-h-96">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-surface-subtle/80 border-b border-line sticky top-0 z-10">
                                  <th className="w-8 px-2.5 py-2 text-[10px] font-bold text-fg-subtle uppercase tracking-wider text-center">
                                    #
                                  </th>
                                  {selectedCompositeColumns.map((col) => {
                                    const colCfg = form.newListColumnConfigs.find((c) => c.columnId === col.id);
                                    const isPrimary = colCfg?.isPrimary ?? (col.id === selectedCompositeColumns[0]?.id);
                                    return (
                                      <th
                                        key={col.id}
                                        className="px-3 py-2 text-[11px] font-bold text-fg-tertiary uppercase tracking-wider min-w-[130px]"
                                      >
                                        <div className="flex items-center gap-1.5">
                                          <span>{col.name}</span>
                                          {isPrimary && (
                                            <span className="text-[9px] bg-primary-100 text-primary-fg-700 px-1 py-0.2 rounded font-normal lowercase">
                                              primary
                                            </span>
                                          )}
                                        </div>
                                      </th>
                                    );
                                  })}
                                  <th className="w-20 px-2 py-2 text-center text-[10px] font-bold text-fg-muted uppercase tracking-wider">
                                    Default
                                  </th>
                                  <th className="w-16 px-2 py-2 text-center text-[10px] font-bold text-fg-muted uppercase tracking-wider">
                                    Actions
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-line-subtle">
                                {form.options.map((opt, optIdx) => {
                                  const primaryCol = form.newListColumnConfigs.find((c) => c.isPrimary)?.columnId || selectedCompositeColumns[0]?.id;
                                  const rowVals: Record<string, any> = (typeof opt.value === "object" && opt.value !== null)
                                    ? opt.value
                                    : { [primaryCol]: opt.label || opt.value || "" };

                                  return (
                                    <tr
                                      key={opt.id || optIdx}
                                      className={`hover:bg-surface-subtle/50 transition-colors ${
                                        opt.isDefault ? "bg-primary-50/30" : ""
                                      }`}
                                    >
                                      <td className="px-2.5 py-2 text-center text-[10px] font-bold text-fg-subtle bg-surface-subtle/30">
                                        {optIdx + 1}
                                      </td>

                                      {selectedCompositeColumns.map((col) => {
                                        const colCfg = form.newListColumnConfigs.find((c) => c.columnId === col.id);
                                        const isPrimary = colCfg?.isPrimary ?? (col.id === selectedCompositeColumns[0]?.id);
                                        const currentVal = rowVals[col.id] ?? (isPrimary ? opt.label : "");

                                        return (
                                          <td key={col.id} className="px-2 py-1.5 min-w-[130px]">
                                            <FieldInputRenderer
                                              subField={col}
                                              value={currentVal}
                                              disabled={isReadOnly}
                                              onChange={(subVal) => {
                                                const nextVals = { ...rowVals, [col.id]: subVal };
                                                const primaryColId = form.newListColumnConfigs.find((c) => c.isPrimary)?.columnId || selectedCompositeColumns[0]?.id;
                                                const updatedLabel = isPrimary
                                                  ? (typeof subVal === "string" ? subVal : (Array.isArray(subVal) ? subVal.join(", ") : String(subVal ?? "")))
                                                  : (nextVals[primaryColId] || opt.label || (typeof subVal === "string" ? subVal : ""));
                                                updateOption(optIdx, {
                                                  label: updatedLabel,
                                                  value: nextVals,
                                                });
                                              }}
                                              isSubField={true}
                                            />
                                          </td>
                                        );
                                      })}

                                      {/* Default Toggle Button */}
                                      <td className="px-2 py-1.5 text-center">
                                        <button
                                          type="button"
                                          disabled={isReadOnly}
                                          onClick={() => {
                                            const isCurrentlyDefault = opt.isDefault;
                                            if (isCurrentlyDefault) {
                                              updateOption(optIdx, { isDefault: false });
                                              if (form.defaultValue === opt.id || form.defaultValue === opt.value) {
                                                setForm((p) => ({ ...p, defaultValue: undefined }));
                                              }
                                            } else {
                                              if (form.selectionMode === "single") {
                                                const updated = form.options.map((o, i) => ({
                                                  ...o,
                                                  isDefault: i === optIdx,
                                                }));
                                                setForm((p) => ({
                                                  ...p,
                                                  options: updated,
                                                  defaultValue: opt.id || opt.value,
                                                }));
                                              } else {
                                                updateOption(optIdx, { isDefault: true });
                                              }
                                            }
                                          }}
                                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                                            opt.isDefault
                                              ? "bg-primary-100 text-primary-fg-700 border border-primary-200 shadow-2xs"
                                              : "bg-surface-muted text-fg-subtle hover:text-fg-tertiary hover:bg-surface-strong border border-transparent"
                                          }`}
                                          title={opt.isDefault ? "Default Option (Click to unset)" : "Set as Default"}
                                        >
                                          <Star className={`w-3 h-3 ${opt.isDefault ? "fill-primary-fg-600 text-primary-fg-600" : ""}`} />
                                          <span className="text-[10px]">{opt.isDefault ? "Default" : "Set"}</span>
                                        </button>
                                      </td>

                                      {/* Reorder & Delete Actions */}
                                      <td className="px-2 py-1.5 text-center">
                                        {!isReadOnly && (
                                          <div className="flex items-center justify-center gap-0.5">
                                            {adminRoute && <OptionScopeButton scopingRules={opt.scopingRules} parentRules={form.scopingRules} onChange={(r) => updateOption(optIdx, { scopingRules: r })} />}
                                            <button
                                              type="button"
                                              disabled={optIdx === 0}
                                              onClick={() => moveOption(optIdx, -1)}
                                              className="p-1 text-fg-faint hover:text-fg-tertiary disabled:opacity-20 cursor-pointer"
                                              title="Move up"
                                            >
                                              <ChevronUp className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              disabled={optIdx === form.options.length - 1}
                                              onClick={() => moveOption(optIdx, 1)}
                                              className="p-1 text-fg-faint hover:text-fg-tertiary disabled:opacity-20 cursor-pointer"
                                              title="Move down"
                                            >
                                              <ChevronDown className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => removeOption(optIdx)}
                                              className="p-1 text-fg-faint hover:text-danger-fg-600 cursor-pointer rounded"
                                              title="Delete row"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────────
                  MODE 3 — ADVANCE 2 (Custom Schema Columns & CSV Dataset)
                 ───────────────────────────────────────────────────────────── */}
              {/* ─────────────────────────────────────────────────────────────
                  MODE 3 — ADVANCE 2 (Custom Schema Columns & CSV Dataset)
                 ───────────────────────────────────────────────────────────── */}
              {form.newListSourceMode === "advance_2" && (
                <div className="space-y-4 pt-1">
                  {/* Advance List Selector Card */}
                  <div className="p-3.5 bg-surface border border-line rounded-xl space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-fg-soft uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-primary-fg-600" />
                        <span>Advance List 2 <span className="text-danger-fg-500">*</span></span>
                      </label>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setAdvanceListEditingDef(null);
                            setAdvanceListDrawerOpen(true);
                          }}
                          className="flex items-center gap-1 text-[11px] font-semibold text-primary-fg-700 hover:text-primary-fg-800 bg-primary-50 hover:bg-primary-100/70 border border-primary-200/80 px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                        >
                          <Plus className="w-3 h-3 stroke-[2.5]" />
                          <span>Create New List</span>
                        </button>
                      )}
                    </div>

                    {advanceLists.length > 0 ? (
                      <div className="space-y-2">
                        <AdminSelect
                          value={form.advanceListId}
                          disabled={isReadOnly}
                          onChange={(val) => handleSelectAdvanceList(val)}
                          placeholder="— Select an Advance List —"
                          options={[
                            { value: "", label: "— Select an Advance List —" },
                            ...advanceLists.map((l) => ({
                              value: l.id,
                              label: l.name,
                              subtitle: `${l.columns.length} columns • ${l.rows?.length || 0} rows`,
                            })),
                          ]}
                        />

                        {/* Connected List Details Card */}
                        {form.advanceListId && selectedAdvanceListDef && (
                          <div className="p-2.5 bg-primary-50/50 border border-primary-200/70 rounded-lg flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-success-fg-600 shrink-0" />
                              <div>
                                <div className="text-xs font-bold text-fg-soft">
                                  {selectedAdvanceListDef.name}
                                </div>
                                <div className="text-[10px] text-fg-muted">
                                  {selectedAdvanceListDef.columns.length} columns (
                                  {selectedAdvanceListDef.columns.map((c) => c.name).join(", ")})
                                </div>
                              </div>
                            </div>

                            {!isReadOnly && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdvanceListEditingDef(selectedAdvanceListDef);
                                  setAdvanceListDrawerOpen(true);
                                }}
                                className="text-[11px] font-semibold text-primary-fg-600 hover:text-primary-fg-700 hover:underline cursor-pointer flex items-center gap-1 shrink-0"
                              >
                                <span>Edit Schema</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 bg-surface-subtle border border-line border-dashed rounded-xl text-center space-y-2.5">
                        <p className="text-xs font-medium text-fg-tertiary">No Advance Lists available yet.</p>
                        {!isReadOnly && (
                          <button
                            type="button"
                            onClick={() => {
                              setAdvanceListEditingDef(null);
                              setAdvanceListDrawerOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis font-semibold text-xs rounded-lg shadow-xs transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Create New List</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Advance List Column Properties Matrix Preview */}
                  {selectedAdvanceListDef && selectedAdvanceListDef.columns.length > 0 && (
                    <div className="p-3 bg-surface border border-line rounded-xl space-y-2.5 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-fg-soft uppercase tracking-wider">
                          Column Behavior Properties
                        </span>
                        <span className="text-[10px] bg-surface-muted text-fg-tertiary px-2 py-0.5 rounded-md font-medium">
                          {selectedAdvanceListDef.columns.length} Columns
                        </span>
                      </div>

                      <div className="border border-line rounded-lg overflow-x-auto">
                        <table className="w-full min-w-[440px] text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-surface-muted/80 border-b border-line text-[11px] font-bold text-fg-secondary">
                              <th className="px-3 py-2 min-w-[140px]">Column Name</th>
                              <th className="px-2 py-2 text-center w-24">Type</th>
                              <th className="px-2 py-2 text-center w-20">
                                <span className="text-primary-fg-700">Primary</span>
                              </th>
                              <th className="px-2 py-2 text-center w-20">
                                <span className="text-success-fg-700">Editable</span>
                              </th>
                              <th className="px-2 py-2 text-center w-20">
                                <span className="text-fg-tertiary">Disable</span>
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line-subtle">
                            {selectedAdvanceListDef.columns.map((col) => {
                              return (
                                <tr key={col.id} className="hover:bg-surface-subtle/60 transition-colors">
                                  <td className="px-3 py-2">
                                    <div className="font-semibold text-fg-soft text-xs">{col.name}</div>
                                    <div className="text-[10px] font-mono text-fg-subtle">{col.id}</div>
                                  </td>
                                  <td className="px-2 py-2 text-center">
                                    <span className="text-[10px] font-semibold bg-surface-muted text-fg-secondary px-2 py-0.5 rounded border border-line uppercase">
                                      {col.type}
                                    </span>
                                  </td>
                                  <td className="px-2 py-2 text-center">
                                    {col.isPrimary ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-primary-fg-700 bg-primary-50 px-1.5 py-0.5 rounded border border-primary-200">
                                        <Star className="w-2.5 h-2.5 fill-primary-fg-500 text-primary-fg-500" />
                                        <span>Primary</span>
                                      </span>
                                    ) : (
                                      <span className="text-fg-faint">—</span>
                                    )}
                                  </td>
                                  <td className="px-2 py-2 text-center">
                                    {col.isEditable ? (
                                      <span className="text-[10px] font-bold text-success-fg-700 bg-success-50 px-1.5 py-0.5 rounded border border-success-200">
                                        Yes
                                      </span>
                                    ) : (
                                      <span className="text-fg-faint">—</span>
                                    )}
                                  </td>
                                  <td className="px-2 py-2 text-center">
                                    {col.isDisable ? (
                                      <span className="text-[10px] font-bold text-fg-secondary bg-surface-muted px-1.5 py-0.5 rounded border border-line">
                                        Locked
                                      </span>
                                    ) : (
                                      <span className="text-fg-faint">—</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Defined Option Items / Records for Advance List 2 (Table View) */}
                  {selectedAdvanceListDef && selectedAdvanceListDef.columns.length > 0 && (
                    <div className="p-3 bg-surface border border-line rounded-xl space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-fg-soft uppercase tracking-wider flex items-center gap-1.5">
                          <span>Defined Option Rows</span>
                          <span className="text-[10px] bg-surface-muted text-fg-tertiary px-2 py-0.5 rounded-full font-semibold">
                            {form.options.length}
                          </span>
                        </span>

                        {!isReadOnly && canClientAddOptions && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCsvImportModalOpen(true)}
                              className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border text-accent-indigo-fg-600 hover:text-accent-indigo-fg-700 cursor-pointer bg-accent-indigo-50 hover:bg-accent-indigo-100/70 border-accent-indigo-200 transition-colors shadow-2xs"
                              title="Import option rows from a CSV file (or download template)"
                            >
                              <Upload className="w-3 h-3" />
                              <span>Import CSV</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const newIdx = form.options.length + 1;
                                const initialRowVals: Record<string, any> = {};
                                selectedAdvanceListDef.columns.forEach((c) => {
                                  initialRowVals[c.id] = c.type === "number" ? 0 : "";
                                });
                                setForm((p) => ({
                                  ...p,
                                  options: [
                                    ...p.options,
                                    {
                                      id: Date.now() + newIdx,
                                      label: "",
                                      value: initialRowVals,
                                      index: newIdx,
                                    },
                                  ],
                                }));
                              }}
                              className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border text-primary-fg-600 hover:text-primary-fg-700 cursor-pointer bg-primary-50 hover:bg-primary-100/70 border-primary-200 transition-colors shadow-2xs"
                            >
                              <Plus className="w-3 h-3" /> Add Option Row
                            </button>
                          </div>
                        )}
                      </div>

                      {form.options.length === 0 ? (
                        <div className="p-4 bg-surface border border-line border-dashed rounded-xl text-xs text-fg-subtle text-center">
                          No option rows defined yet. Click &ldquo;+ Add Option Row&rdquo; or &ldquo;Import CSV&rdquo; above.
                        </div>
                      ) : (
                        <div className="border border-line rounded-lg overflow-x-auto max-h-96">
                          <table className="w-full text-left text-xs border-collapse min-w-[480px]">
                            <thead className="sticky top-0 z-10 bg-surface-muted border-b border-line shadow-2xs">
                              <tr className="text-[11px] font-bold text-fg-secondary">
                                <th className="px-2.5 py-2 text-center w-12 text-fg-muted font-mono">#</th>
                                {selectedAdvanceListDef.columns.map((col) => (
                                  <th key={col.id} className="px-3 py-2 min-w-[140px]">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-semibold text-fg-soft">{col.name}</span>
                                      {col.isPrimary && (
                                        <span className="text-[9px] font-bold text-primary-fg-700 bg-primary-50 px-1.5 py-0.2 rounded border border-primary-200">
                                          Primary
                                        </span>
                                      )}
                                      <span className="text-[9px] font-mono text-fg-subtle uppercase font-normal">
                                        ({col.type})
                                      </span>
                                    </div>
                                  </th>
                                ))}
                                <th className="px-2 py-2 text-center w-16">Default</th>
                                {!isReadOnly && <th className="px-2 py-2 text-center w-20">Actions</th>}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line-subtle bg-surface">
                              {form.options.map((opt, optIdx) => {
                                const primaryCol = selectedAdvanceListDef.columns.find((c) => c.isPrimary) || selectedAdvanceListDef.columns[0];
                                const rowVals: Record<string, any> =
                                  typeof opt.value === "object" && opt.value !== null
                                    ? opt.value
                                    : { [primaryCol?.id || "col_1"]: opt.label || opt.value || "" };

                                return (
                                  <tr
                                    key={opt.id || optIdx}
                                    className={`hover:bg-surface-subtle/70 transition-colors ${
                                      opt.isDefault ? "bg-primary-50/30" : ""
                                    }`}
                                  >
                                    {/* Row Index */}
                                    <td className="px-2.5 py-2 text-center font-mono font-bold text-fg-subtle text-[11px]">
                                      {optIdx + 1}
                                    </td>

                                    {/* Column Input Cells */}
                                    {selectedAdvanceListDef.columns.map((col) => {
                                      const isPrimary = col.isPrimary;
                                      const currentVal = rowVals[col.id] ?? (isPrimary ? opt.label : "");

                                      return (
                                        <td key={col.id} className="px-2.5 py-1.5">
                                          <input
                                            type={col.type === "number" ? "number" : "text"}
                                            value={currentVal}
                                            disabled={isReadOnly}
                                            placeholder={`${col.name}...`}
                                            onChange={(e) => {
                                              const rawVal = e.target.value;
                                              const nextVal =
                                                col.type === "number"
                                                  ? rawVal === ""
                                                    ? 0
                                                    : isNaN(parseFloat(rawVal))
                                                    ? 0
                                                    : parseFloat(rawVal)
                                                  : rawVal;
                                              const nextVals = { ...rowVals, [col.id]: nextVal };
                                              const primaryColId = primaryCol?.id || selectedAdvanceListDef.columns[0]?.id;
                                              const updatedLabel = isPrimary
                                                ? String(nextVal)
                                                : nextVals[primaryColId] || opt.label || String(nextVal);
                                              updateOption(optIdx, {
                                                label: updatedLabel,
                                                value: nextVals,
                                              });
                                            }}
                                            className="w-full px-2.5 py-1.5 text-xs bg-surface border border-line rounded-md outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500/20 font-medium text-fg-soft transition-all"
                                          />
                                        </td>
                                      );
                                    })}

                                    {/* Default Star Toggle */}
                                    <td className="px-2 py-1.5 text-center">
                                      <button
                                        type="button"
                                        disabled={isReadOnly}
                                        onClick={() => {
                                          const isCurrentlyDefault = opt.isDefault;
                                          if (isCurrentlyDefault) {
                                            updateOption(optIdx, { isDefault: false });
                                            if (form.defaultValue === opt.id || form.defaultValue === opt.value) {
                                              setForm((p) => ({ ...p, defaultValue: undefined }));
                                            }
                                          } else {
                                            if (form.selectionMode === "single") {
                                              const updated = form.options.map((o, i) => ({
                                                ...o,
                                                isDefault: i === optIdx,
                                              }));
                                              setForm((p) => ({
                                                ...p,
                                                options: updated,
                                                defaultValue: opt.id || opt.value,
                                              }));
                                            } else {
                                              updateOption(optIdx, { isDefault: true });
                                            }
                                          }
                                        }}
                                        className={`p-1 rounded cursor-pointer transition-colors ${
                                          opt.isDefault
                                            ? "text-warning-fg-500 hover:text-warning-fg-600 bg-warning-50"
                                            : "text-fg-faint hover:text-fg-muted"
                                        }`}
                                        title={opt.isDefault ? "Default option (Click to remove)" : "Set as default option"}
                                      >
                                        <Star className={`w-3.5 h-3.5 ${opt.isDefault ? "fill-warning-fg-400" : ""}`} />
                                      </button>
                                    </td>

                                    {/* Row Actions */}
                                    {!isReadOnly && (
                                      <td className="px-2 py-1.5 text-center">
                                        <div className="flex items-center justify-center gap-0.5">
                                          {adminRoute && <OptionScopeButton scopingRules={opt.scopingRules} parentRules={form.scopingRules} onChange={(r) => updateOption(optIdx, { scopingRules: r })} />}
                                          <button
                                            type="button"
                                            disabled={optIdx === 0}
                                            onClick={() => moveOption(optIdx, -1)}
                                            className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                                            title="Move up"
                                          >
                                            <ChevronUp className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={optIdx === form.options.length - 1}
                                            onClick={() => moveOption(optIdx, 1)}
                                            className="p-1 text-fg-subtle hover:text-fg-secondary disabled:opacity-20 cursor-pointer"
                                            title="Move down"
                                          >
                                            <ChevronDown className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => removeOption(optIdx)}
                                            className="p-1 text-fg-subtle hover:text-danger-fg-600 cursor-pointer transition-colors"
                                            title="Delete row"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3H-3. COMMON LIST FIELD SETTINGS (Outside the border div, direct drawer items) */}
          {form.primaryCategory === "new_list" && (
            <>
              {/* 1. Selection Type */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="block text-xs font-semibold text-fg-secondary">Selection Type</label>
                  <InfoTooltip text="Choose whether users can pick a single choice or select multiple options." size="sm" />
                </div>
                <AdminSelect
                  value={form.selectionMode}
                  disabled={isReadOnly}
                  onChange={(val) =>
                    setForm((p) => ({
                      ...p,
                      selectionMode: val as "single" | "multiple",
                      newListManualType: val as "single" | "multiple",
                    }))
                  }
                  options={[
                    { value: "single", label: "Single Select" },
                    { value: "multiple", label: "Multi-Select" },
                  ]}
                />
              </div>

              {/* 2. Search Bar & Custom Options Settings (Shown only for Basic (single column); inherited for Advance List (Multi Column)) */}
              {form.newListSourceMode === "manual" ? (
                <>
                  <div className="flex items-center justify-between p-2.5 bg-surface border border-line rounded-xl">
                    <div className="flex items-center gap-2">
                      <Search className="w-4 h-4 text-fg-muted shrink-0" />
                      <span className="text-xs text-fg-secondary font-medium">Search Bar</span>
                      <InfoTooltip text="Enable search input within the dropdown." size="sm" />
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={form.allowSearch}
                        disabled={isReadOnly}
                        onChange={(e) => setForm((p) => ({ ...p, allowSearch: e.target.checked }))}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-primary-600"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-surface border border-line rounded-xl">
                    <div className="flex items-center gap-2">
                      <PlusCircle className="w-4 h-4 text-primary-fg-600 shrink-0" />
                      <span className="text-xs text-fg-secondary font-medium">Allow Custom Options</span>
                      <InfoTooltip text="Allow users to type and add new options at runtime." size="sm" />
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(form.allowCustomOptions)}
                        disabled={isReadOnly}
                        onChange={(e) => setForm((p) => ({ ...p, allowCustomOptions: e.target.checked }))}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-primary-600"></div>
                    </label>
                  </div>
                </>
              ) : null}
            </>
          )}


          {/* 3J. Rating Max Stars */}
          {form.primaryCategory === "rating" && (
            <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-warning-fg-500 fill-warning-fg-500/20" />
                  <label className="text-xs font-bold text-fg-soft uppercase tracking-wider">
                    Maximum Rating
                  </label>
                  <InfoTooltip text="Choose the maximum rating stars for this field." size="sm" />
                </div>
                <span className="text-xs font-bold text-warning-fg-700 bg-warning-50 border border-warning-200 px-2 py-0.5 rounded-md">
                  {form.maxRating || 5} Stars
                </span>
              </div>
              <div className="flex items-center gap-2">
                {[3, 5, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => setForm((p) => ({ ...p, maxRating: num }))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      (form.maxRating || 5) === num
                        ? "bg-emphasis-alt text-fg-on-emphasis border-emphasis-alt shadow-2xs"
                        : "bg-surface text-fg-secondary border-line hover:bg-surface-subtle"
                    }`}
                  >
                    {num} Stars
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Placeholder for standard non-composite fields */}
          {form.primaryCategory !== "composite" && form.primaryCategory !== "signature" && form.primaryCategory !== "chart" && (
            <div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <label className="block text-xs font-semibold text-fg-secondary">
                  Placeholder
                </label>
                <InfoTooltip text="Hint or example text displayed inside the field when empty to guide user input." size="sm" />
              </div>
              <input
                type="text"
                value={form.placeholder}
                readOnly={isReadOnly}
                onChange={(e) => setForm((p) => ({ ...p, placeholder: e.target.value }))}
                placeholder={getSuggestedPlaceholderForType(form.primaryCategory, form.label)}
                className={isReadOnly ? `${inputCls()} ${roCls}` : inputCls()}
              />
            </div>
          )}

          {/* 4. Tool tip */}
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label className="block text-xs font-semibold text-fg-secondary">
                Tool tip
              </label>
              <InfoTooltip text="Shown as a tooltip next to this field's name when users fill it in." size="sm" />
            </div>
            <input
              type="text"
              value={form.tooltip}
              readOnly={isReadOnly}
              onChange={(e) => setForm((p) => ({ ...p, tooltip: e.target.value }))}
              placeholder="e.g. Enter the client's official registered legal name"
              className={isReadOnly ? `${inputCls()} ${roCls}` : inputCls()}
            />
          </div>

          {/* 5. Default Value Configurator (Not shown for lists as defaults are configured per-option) */}
          {!isReadOnly && form.primaryCategory !== "signature" && form.primaryCategory !== "chart" && form.primaryCategory !== "media" && form.primaryCategory !== "new_list" && form.primaryCategory !== "list" && (
            <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-fg-secondary uppercase tracking-wider">
                    Default Value
                  </label>
                  <InfoTooltip text="Pre-fill new client records with this default value. Leave blank for no default." size="sm" />
                </div>
                {form.defaultValue !== undefined && form.defaultValue !== "" && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, defaultValue: undefined }))}
                    className="text-[11px] font-medium text-fg-subtle hover:text-danger-fg-500 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <FieldInputRenderer
                field={{
                  inputType: computeEffectiveInputType(),
                  dateConfig: {
                    capture: form.dateTimeCapture,
                    isRange: false,
                    dateFormat: form.dateFormat,
                    timeFormat: form.timeFormat,
                    timezone: form.timezone,
                    minDate: form.minDate,
                    maxDate: form.maxDate,
                  },
                  numberConfig: {
                    numberMode: "single",
                    min: form.minRange,
                    max: form.maxRange,
                  },
                  phoneConfig: {
                    showCountryCode: form.phoneShowCountryCode,
                    showFlags: form.phoneShowFlags,
                    numberFormat: form.phoneFormat,
                  },
                  options: form.options,
                  currency: form.currency || "INR",
                  selectionMode: form.crmBindSelectionMode || "single",
                  crmBindConfig: form.primaryCategory === "crm_bind" ? {
                    sourceModule: form.crmBindModule || "teamMember",
                    displayField: "name",
                    selectionMode: form.crmBindSelectionMode || "single",
                  } : undefined,
                  maxRating: form.maxRating || 5,
                  subFields: form.tableColumns.map(normalizeLegacyColumn).filter((c): c is SubFieldConfig => c !== null),
                  placeholder: form.placeholder || getSuggestedPlaceholderForType(form.primaryCategory, form.label),
                }}
                value={form.defaultValue}
                onChange={(val) => setForm((p) => ({ ...p, defaultValue: val }))}
                mode="admin_default"
              />
            </div>
          )}

          {/* 6. Field Settings & Admin Control */}
          <div className="pt-2 border-t border-line-subtle">
            <div className="border border-line rounded-xl overflow-hidden bg-surface shadow-2xs">
              <button
                type="button"
                onClick={() => setFieldSettingsOpen((v) => !v)}
                className="w-full px-4 py-3 bg-surface-subtle/80 hover:bg-surface-muted/70 flex items-center justify-between text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Settings2 className="w-4 h-4 text-fg-muted shrink-0" />
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-fg-soft uppercase tracking-wider">Field Settings</span>
                    {form.required && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-warning-50 text-warning-fg-700 border border-warning-200">
                        Required
                      </span>
                    )}
                    {form.showAlways && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary-50 text-primary-fg-700 border border-primary-200">
                        Show always
                      </span>
                    )}
                    {form.selectedModules.length > 1 && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-accent-purple-50 text-accent-purple-fg-700 border border-accent-purple-200">
                        Shared ({form.selectedModules.length})
                      </span>
                    )}
                  </div>
                </div>
                <ChevronDown className={`w-4 h-4 text-fg-subtle transition-transform duration-200 shrink-0 ml-2 ${fieldSettingsOpen ? "rotate-180" : ""}`} />
              </button>

              {fieldSettingsOpen && (
                <div className="p-4 space-y-3.5 border-t border-line-subtle bg-surface">
                  {/* Required Checkbox */}
                  <div className="space-y-2">
                    <div className="flex items-center">
                      <label className={`flex items-center gap-2 select-none ${isReadOnly ? "opacity-60" : "cursor-pointer"}`}>
                        <input
                          type="checkbox"
                          checked={form.required}
                          disabled={isReadOnly}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setForm((p) => ({
                              ...p,
                              required: checked,
                            }));
                          }}
                          className="w-4 h-4 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                        />
                        <span className="text-xs font-semibold text-fg-soft">Required field</span>
                      </label>
                      <InfoTooltip text="Users must provide a value before saving records." size="sm" />
                    </div>

                    {/* Stage Requirements */}
                    {form.required && targetProcessesForRequirement.length > 0 && (
                      <div className="mt-2.5 ml-6 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-warning-fg-900">
                            Required on Stages
                          </span>
                          <span className="text-[10px] font-medium text-warning-fg-800 bg-warning-100/80 px-2 py-0.5 rounded-md">
                            {(() => {
                              const allStagesInAllProcs = targetProcessesForRequirement.flatMap((p) => p.stages || []);
                              const isAll = !form.requiredStages || form.requiredStages.length === 0 || form.requiredStages.includes("all") || form.requiredStages.length === allStagesInAllProcs.length;
                              return isAll ? "All stages" : `${form.requiredStages.length} of ${allStagesInAllProcs.length}`;
                            })()}
                          </span>
                        </div>

                        {/* All Stages Toggle */}
                        <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-warning-100/60 border border-warning-200 text-xs font-semibold text-warning-fg-950 cursor-pointer select-none hover:bg-warning-100 transition-colors">
                          <input
                            type="checkbox"
                            disabled={isReadOnly}
                            checked={Boolean(
                              !form.requiredStages ||
                              form.requiredStages.length === 0 ||
                              form.requiredStages.includes("all")
                            )}
                            onChange={(e) => {
                              setForm((p) => ({
                                ...p,
                                requiredStages: e.target.checked ? ["all"] : [],
                              }));
                            }}
                            className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                          />
                          <span>All Stages</span>
                        </label>

                        <div className="space-y-2.5">
                          {targetProcessesForRequirement.map((proc) => {
                            const procStages = proc.stages && proc.stages.length > 0 ? proc.stages : [
                              { id: "initial", name: "Initial Contact" },
                              { id: "review", name: "Insurance Verify" },
                              { id: "schedule", name: "Schedule Appointment" },
                              { id: "last", name: "Deal Closed" },
                            ];
                            const isAll = !form.requiredStages || form.requiredStages.length === 0 || form.requiredStages.includes("all");
                            const selectedStagesInProc = procStages.filter((st) => isAll || form.requiredStages.includes(st.name));
                            const allStagesSelected = selectedStagesInProc.length === procStages.length;

                            const toggleSelectAllStagesInProc = () => {
                              setForm((p) => {
                                const currentStages = isAll ? procStages.map((s) => s.name) : (p.requiredStages || []);
                                if (allStagesSelected) {
                                  const remaining = currentStages.filter((st) => !procStages.some((s) => s.name === st) && st !== "all");
                                  return { ...p, requiredStages: remaining };
                                } else {
                                  const procStageNames = procStages.map((s) => s.name);
                                  const otherStages = currentStages.filter((st) => !procStageNames.includes(st) && st !== "all");
                                  return { ...p, requiredStages: [...otherStages, ...procStageNames] };
                                }
                              });
                            };

                            const toggleStage = (stageName: string) => {
                              setForm((p) => {
                                let currentStages = isAll ? procStages.map((s) => s.name) : [...(p.requiredStages || [])];
                                currentStages = currentStages.filter((s) => s !== "all");
                                const exists = currentStages.includes(stageName);
                                const next = exists
                                  ? currentStages.filter((s) => s !== stageName)
                                  : [...currentStages, stageName];
                                const finalStages = next.length === procStages.length || next.length === 0 ? ["all"] : next;
                                return { ...p, requiredStages: finalStages };
                              });
                            };

                            return (
                              <div key={proc.id} className="p-3 bg-warning-50/70 border border-warning-200/90 rounded-xl space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary-600 shrink-0" />
                                    <span className="text-xs font-bold text-fg truncate" title={proc.name}>
                                      {proc.name}
                                    </span>
                                  </div>
                                  {!isReadOnly && (
                                    <button
                                      type="button"
                                      onClick={toggleSelectAllStagesInProc}
                                      className="text-[11px] font-semibold text-primary-fg-600 hover:text-primary-fg-700 cursor-pointer"
                                    >
                                      {allStagesSelected ? "Deselect All" : "Select All"}
                                    </button>
                                  )}
                                </div>

                                <div className="space-y-1.5">
                                  <label className="block text-[10px] font-bold text-fg-tertiary uppercase tracking-wider">
                                    Stages ({selectedStagesInProc.length} of {procStages.length})
                                  </label>

                                  <div className="space-y-1.5">
                                    {procStages.map((st, sIdx) => {
                                      const isChecked = isAll || form.requiredStages.includes(st.name);
                                      return (
                                        <button
                                          key={st.id || st.name}
                                          type="button"
                                          disabled={isReadOnly}
                                          onClick={() => toggleStage(st.name)}
                                          className={`w-full px-3 py-2 rounded-xl border text-left text-xs flex items-center justify-between gap-3 transition-all cursor-pointer ${
                                            isChecked
                                              ? "bg-warning-100/90 border-warning-300 text-warning-fg-950 font-semibold shadow-2xs"
                                              : "bg-surface border-line text-fg-secondary hover:bg-surface-subtle"
                                          }`}
                                        >
                                          <div className="flex items-center gap-2.5 min-w-0">
                                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                              isChecked
                                                ? "bg-warning-600 text-fg-on-emphasis"
                                                : "bg-surface-muted text-fg-tertiary border border-line"
                                            }`}>
                                              {sIdx + 1}
                                            </span>
                                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: (st as any).color || '#3b82f6' }} />
                                            <span className="truncate">{st.name}</span>
                                          </div>
                                          <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                            isChecked ? "bg-warning-600 border-warning-600 text-fg-on-emphasis" : "border-line-strong bg-surface"
                                          }`}>
                                            {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <p className="text-[10px] text-warning-fg-800/80 leading-relaxed">
                                  {selectedStagesInProc.length === 0 ? (
                                    <span className="text-fg-subtle italic">No stages selected for this process workflow.</span>
                                  ) : allStagesSelected ? (
                                    <>Mandatory across <strong>all {procStages.length} stages</strong> in {proc.name}.</>
                                  ) : (
                                    <>Mandatory when entering <strong>{selectedStagesInProc.map((s) => s.name).join(", ")}</strong> in {proc.name}.</>
                                  )}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Show Always Checkbox */}
                  <div className="flex items-center">
                    <label className={`flex items-center gap-2 select-none ${isReadOnly ? "opacity-60" : "cursor-pointer"}`}>
                      <input
                        type="checkbox"
                        checked={form.showAlways}
                        disabled={isReadOnly}
                        onChange={(e) => setForm((p) => ({ ...p, showAlways: e.target.checked }))}
                        className="w-4 h-4 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-fg-soft">Show always</span>
                    </label>
                    <InfoTooltip text="Display the field in the form even if it is not filled in." size="sm" />
                  </div>

                  {/* User Visibility Section (Same Settings as Configure Popup) */}
                  <div className="space-y-3 p-3.5 rounded-xl bg-surface-subtle/80 border border-line">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 select-none">
                        <label className={`flex items-center gap-2 ${isReadOnly ? "opacity-60" : "cursor-pointer"}`}>
                          <input
                            type="checkbox"
                            checked={form.userVisibility !== false}
                            disabled={isReadOnly}
                            onChange={(e) => setForm((p) => ({ ...p, userVisibility: e.target.checked }))}
                            className="w-4 h-4 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                          />
                          <span className="text-xs font-semibold text-fg-soft">User Visibility</span>
                        </label>
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          form.userVisibility !== false
                            ? "bg-success-50 text-success-fg-700 border border-success-200"
                            : "bg-surface-muted text-fg-muted border border-line"
                        }`}>
                          {form.userVisibility !== false ? "Active" : "Disabled"}
                        </span>
                      </div>
                      <span className="text-[10px] font-medium text-primary-fg-600">
                        {(() => {
                          if (form.userVisibility === false) return "Disabled";
                          const vType = form.visibilityType || ((form.visibleToDepartmentIds && form.visibleToDepartmentIds.length > 0) ? "department" : (form.visibleToUserIds && form.visibleToUserIds.length > 0) ? "user" : "all");
                          if (vType === "department") {
                            const len = form.visibleToDepartmentIds?.length || 0;
                            return len === 0 ? "All depts" : `${len} depts`;
                          }
                          if (vType === "user") {
                            const len = form.visibleToUserIds?.length || 0;
                            return len === 0 ? "All users" : `${len} users`;
                          }
                          return "All Users";
                        })()}
                      </span>
                    </div>

                    {form.userVisibility !== false && (
                      <div className="space-y-2.5 pt-1 border-t border-line/80 animate-in fade-in duration-150">
                        {/* Scope Selector */}
                        <div>
                          <label className="text-[10px] font-bold text-fg-muted uppercase tracking-wider block mb-1">
                            Visibility Scope
                          </label>
                          <select
                            disabled={isReadOnly}
                            value={form.visibilityType || ((form.visibleToDepartmentIds && form.visibleToDepartmentIds.length > 0) ? "department" : (form.visibleToUserIds && form.visibleToUserIds.length > 0) ? "user" : "all")}
                            onChange={(e) => {
                              const newType = e.target.value as "all" | "department" | "user";
                              setForm((p) => ({
                                ...p,
                                visibilityType: newType,
                                visibleToDepartmentIds: newType === "department" ? (p.visibleToDepartmentIds || []) : [],
                                visibleToUserIds: newType === "user" ? (p.visibleToUserIds || []) : [],
                              }));
                            }}
                            className="w-full h-8 px-2.5 bg-surface border border-line rounded-lg text-xs font-medium text-fg-secondary outline-none focus:border-primary-500 cursor-pointer"
                          >
                            <option value="all">All Users</option>
                            <option value="department">By Department (Department Level)</option>
                            <option value="user">By User (Specific Users)</option>
                          </select>
                        </div>

                        {/* Department Multi-Select List */}
                        {(form.visibilityType === "department" || (!form.visibilityType && form.visibleToDepartmentIds && form.visibleToDepartmentIds.length > 0)) && (
                          <div className="pt-1 space-y-1.5 animate-in fade-in duration-150">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-fg-secondary">Select Departments:</span>
                              <div className="flex items-center gap-1.5 text-[11px]">
                                <button
                                  type="button"
                                  disabled={isReadOnly}
                                  onClick={() => {
                                    const depts = getStoredDepartments();
                                    setForm((p) => ({ ...p, visibleToDepartmentIds: depts.map((d) => d.id) }));
                                  }}
                                  className="text-primary-fg-600 hover:underline font-medium cursor-pointer"
                                >
                                  Select all
                                </button>
                                <span className="text-fg-faint">|</span>
                                <button
                                  type="button"
                                  disabled={isReadOnly}
                                  onClick={() => {
                                    setForm((p) => ({ ...p, visibleToDepartmentIds: [] }));
                                  }}
                                  className="text-fg-muted hover:underline font-medium cursor-pointer"
                                >
                                  Clear
                                </button>
                              </div>
                            </div>

                            <div className="max-h-40 overflow-y-auto space-y-1 pr-1 divide-y divide-line-subtle bg-surface p-1 rounded-lg border border-line/80 shadow-2xs">
                              {getStoredDepartments().map((dept) => {
                                const deptIds = form.visibleToDepartmentIds || [];
                                const isChecked = deptIds.some(
                                  (id) => id === dept.id || id.toLowerCase() === dept.name.toLowerCase()
                                );
                                return (
                                  <label
                                    key={dept.id}
                                    className="flex items-center gap-2 pt-1 pb-1 px-1.5 text-xs font-medium text-fg-secondary hover:text-fg hover:bg-surface-subtle rounded cursor-pointer select-none"
                                  >
                                    <input
                                      type="checkbox"
                                      disabled={isReadOnly}
                                      checked={isChecked}
                                      onChange={(e) => {
                                        let nextIds: string[];
                                        if (e.target.checked) {
                                          nextIds = [...deptIds.filter((id) => id !== dept.id && id.toLowerCase() !== dept.name.toLowerCase()), dept.id];
                                        } else {
                                          nextIds = deptIds.filter((id) => id !== dept.id && id.toLowerCase() !== dept.name.toLowerCase());
                                        }
                                        setForm((p) => ({ ...p, visibleToDepartmentIds: nextIds }));
                                      }}
                                      className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer shrink-0"
                                    />
                                    <span className="truncate" title={dept.description || dept.name}>
                                      {dept.name}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                            <p className="text-[10px] text-fg-subtle italic">
                              All users in selected departments (any role) can see this field.
                            </p>
                          </div>
                        )}

                        {/* User Multi-Select List */}
                        {(form.visibilityType === "user" || (!form.visibilityType && form.visibleToUserIds && form.visibleToUserIds.length > 0)) && (
                          <div className="pt-1 space-y-1.5 animate-in fade-in duration-150">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-fg-secondary">Select Users:</span>
                              <div className="flex items-center gap-1.5 text-[11px]">
                                <button
                                  type="button"
                                  disabled={isReadOnly}
                                  onClick={() => {
                                    const members = getStoredTeamMembers();
                                    setForm((p) => ({ ...p, visibleToUserIds: members.map((m) => String(m.id)) }));
                                  }}
                                  className="text-primary-fg-600 hover:underline font-medium cursor-pointer"
                                >
                                  Select all
                                </button>
                                <span className="text-fg-faint">|</span>
                                <button
                                  type="button"
                                  disabled={isReadOnly}
                                  onClick={() => {
                                    setForm((p) => ({ ...p, visibleToUserIds: [] }));
                                  }}
                                  className="text-fg-muted hover:underline font-medium cursor-pointer"
                                >
                                  Clear
                                </button>
                              </div>
                            </div>

                            <div className="max-h-40 overflow-y-auto space-y-1 pr-1 divide-y divide-line-subtle bg-surface p-1 rounded-lg border border-line/80 shadow-2xs">
                              {getStoredTeamMembers().map((member) => {
                                const memberIdStr = String(member.id);
                                const userIds = form.visibleToUserIds || [];
                                const isChecked = userIds.some(
                                  (id) => String(id) === memberIdStr || (member.email && String(id).toLowerCase() === member.email.toLowerCase())
                                );
                                return (
                                  <label
                                    key={memberIdStr}
                                    className="flex items-center gap-2 pt-1 pb-1 px-1.5 text-xs font-medium text-fg-secondary hover:text-fg hover:bg-surface-subtle rounded cursor-pointer select-none"
                                  >
                                    <input
                                      type="checkbox"
                                      disabled={isReadOnly}
                                      checked={isChecked}
                                      onChange={(e) => {
                                        let nextIds: string[];
                                        if (e.target.checked) {
                                          nextIds = [...userIds.filter((id) => String(id) !== memberIdStr && (!member.email || String(id).toLowerCase() !== member.email.toLowerCase())), memberIdStr];
                                        } else {
                                          nextIds = userIds.filter((id) => String(id) !== memberIdStr && (!member.email || String(id).toLowerCase() !== member.email.toLowerCase()));
                                        }
                                        setForm((p) => ({ ...p, visibleToUserIds: nextIds }));
                                      }}
                                      className="w-3.5 h-3.5 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer shrink-0"
                                    />
                                    <div className="flex items-center justify-between w-full min-w-0 pr-1">
                                      <span className="truncate font-medium">{member.name}</span>
                                      {member.role && (
                                        <span className="text-[10px] text-fg-subtle truncate ml-1 shrink-0">
                                          {member.role}
                                        </span>
                                      )}
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                            <p className="text-[10px] text-fg-subtle italic">
                              Only selected users and organization administrators can see this field.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                </div>
              )}
            </div>
          </div>
        </div>

        {/* 7. Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-line-subtle bg-surface-subtle flex-shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-fg-tertiary hover:text-fg hover:bg-surface-muted rounded-lg transition-colors cursor-pointer"
            >
              {isReadOnly ? "Close" : "Cancel"}
            </button>

            {/* Client / Admin Hide Button */}
            {canClientHide && onHide && isEdit && !isScribeSeed && (
              <button
                type="button"
                onClick={() => {
                  if (field) {
                    onHide(field);
                  }
                }}
                className="px-3 py-2 text-sm font-semibold text-fg-tertiary hover:text-fg-soft hover:bg-surface-strong/70 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Hide this field from view"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Hide</span>
              </button>
            )}

            {/* Client / Admin Delete Button */}
            {canClientDelete && isEdit && !isScribeSeed && (
              <button
                type="button"
                onClick={() => {
                  if (field && window.confirm(`Are you sure you want to delete "${field.label}"?`)) {
                    deleteCustomField(form.module, field.id);
                    toast.success(`Field "${field.label}" deleted`);
                    onClose();
                  }
                }}
                className="px-3 py-2 text-sm font-semibold text-accent-rose-fg-600 hover:text-accent-rose-fg-700 hover:bg-accent-rose-50 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Delete this field"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>

          {!isReadOnly && (
            <button
              type="button"
              onClick={handleSave}
              disabled={!form.label.trim()}
              className="px-5 py-2 bg-emphasis-alt text-fg-on-emphasis text-sm font-semibold rounded-lg hover:bg-emphasis-soft-alt transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isEdit ? "Save Changes" : "Create Field"}
            </button>
          )}
        </div>

        {/* CSV Option List Import Popup (Scoped inside drawer container) */}
        {csvImportModalOpen && (
          <CsvOptionListImportModal
            isOpen={csvImportModalOpen}
            onClose={() => setCsvImportModalOpen(false)}
            compositeName={csvModalTitle}
            columns={csvColumns}
            primaryColumnId={
              form.newListColumnConfigs.find((c) => c.isPrimary)?.columnId || csvColumns[0]?.id
            }
            currentOptionsCount={form.options.length}
            onImport={(newOptions, mode) => {
              const formatted = newOptions.map((opt, idx) => ({
                id: opt.id || Date.now() + idx,
                label: opt.label || (typeof opt.value === "string" ? opt.value : ""),
                value: isCompositeOptionList
                  ? opt.value
                  : (typeof opt.value === "string" ? opt.value : (opt.label || "")),
                index: idx + 1,
                isDefault: false,
              }));
              setForm((p) => ({
                ...p,
                options:
                  mode === "replace"
                    ? formatted.map((o, i) => ({ ...o, index: i + 1 }))
                    : [...p.options, ...formatted].map((o, i) => ({ ...o, index: i + 1 })),
              }));

              // Dynamic Sub-List Auto-Registration (Item 1)
              if (isCompositeOptionList && csvColumns.length > 0) {
                csvColumns.forEach((col) => {
                  const targetField = allFieldsInPrimaryModule.find(
                    (f) => f.key === col.id || String(f.id) === col.id || f.label.toLowerCase() === (col.name || "").toLowerCase()
                  );
                  if (
                    targetField &&
                    (targetField.inputType === "select" ||
                      targetField.inputType === "list_select" ||
                      targetField.inputType === "list" ||
                      targetField.inputType === "multiselect" ||
                      (targetField.options && targetField.options.length > 0))
                  ) {
                    const existingLabels = (targetField.options || []).map((o) =>
                      (o.label || String(o.value || "")).toLowerCase().trim()
                    );
                    const uniqueNewVals: string[] = [];
                    newOptions.forEach((opt) => {
                      if (typeof opt.value === "object" && opt.value !== null) {
                        const cellVal = String(opt.value[col.id] || "").trim();
                        if (
                          cellVal &&
                          !existingLabels.includes(cellVal.toLowerCase()) &&
                          !uniqueNewVals.includes(cellVal)
                        ) {
                          uniqueNewVals.push(cellVal);
                        }
                      }
                    });

                    if (uniqueNewVals.length > 0) {
                      const updatedOpts = [
                        ...(targetField.options || []),
                        ...uniqueNewVals.map((val, i) => ({
                          id: Date.now() + Math.floor(Math.random() * 100000) + i,
                          label: val,
                          value: val,
                          index: (targetField.options?.length || 0) + i + 1,
                        })),
                      ];
                      updateCustomField(form.module, targetField.id, { options: updatedOpts });
                      toast.success(`Auto-added ${uniqueNewVals.length} new option(s) to "${targetField.label}" list`);
                    }
                  }
                });
              }
            }}
          />
        )}
      </div>

      {/* Stacked Nested Field Drawer (creates new field of chosen type and inherits it) */}
      {nestedDrawerOpen && (
        <AdminFieldDrawer
          field={null}
          initialModule={form.module}
          initialCategory={nestedDrawerCategory}
          lockCategory={nestedDrawerCategory === "composite" || form.primaryCategory !== "composite"}
          lockModule={true}
          sections={sections}
          zIndex={zIndex + 20}
          onClose={() => setNestedDrawerOpen(false)}
          onSaved={(createdField) => {
            setNestedDrawerOpen(false);
            if (form.primaryCategory === "composite") {
              importExistingFieldToColumn(createdField);
            } else if (form.primaryCategory === "new_list") {
              handleSelectCompositeForNewList(createdField.key);
            } else {
              setForm((p) => ({
                ...p,
                inheritedFieldKey: createdField.key,
              }));
            }
          }}
        />
      )}
      {/* Advance List 2 Drawer */}
      {advanceListDrawerOpen && (
        <AdvanceListDrawer
          isOpen={advanceListDrawerOpen}
          editingList={advanceListEditingDef}
          zIndex={zIndex + 30}
          onClose={() => {
            setAdvanceListDrawerOpen(false);
            setAdvanceListEditingDef(null);
          }}
          onSaved={(savedList) => {
            setAdvanceListDrawerOpen(false);
            setAdvanceListEditingDef(null);
            const freshLists = getStoredAdvanceLists();
            setAdvanceLists(freshLists);
            handleSelectAdvanceList(savedList.id, freshLists);
          }}
        />
      )}
    </div>
  );
}

export default AdminFieldDrawer;
