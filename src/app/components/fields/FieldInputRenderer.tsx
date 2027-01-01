import React, { useState, useMemo, useRef, useEffect, useContext } from "react";
import { FieldBindContext, childVisible, GRID_COLS } from "./FieldBindContext";
import ICDCodeInput from "../ui/ICDCodeInput";
import { searchICDCodes } from "../../../lib/icdCodes";
import CPTCodeInput from "../ui/CPTCodeInput";
import { motion, AnimatePresence } from "motion/react";
import {
  Plus,
  Trash2,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  DollarSign,
  Link2,
  Mail,
  Phone,
  Layers,
  Check,
  Star,
  Clock,
  Paperclip,
  Lock,
  AlertCircle,
  Edit3,
} from "lucide-react";
import type {
  FieldDefinition,
  FieldModule,
  SubFieldConfig,
  SubFieldInputType,
  FieldOption,
  CrmBindConfig,
  FieldInputType,
  NewListConfig,
  OptionListColumnConfig,
} from "../../context/FieldRegistryContext";
import {
  resolveColumnsOrSubFields,
  CURRENCY_SYMBOLS,
  getSuggestedPlaceholderForType,
  useFieldRegistry,
} from "../../context/FieldRegistryContext";
import { getStoredAdvanceListById, type AdvanceListColumn, type AdvanceListDefinition } from "../../../lib/advanceListStore";
import { ChartAnnotator } from "./ChartAnnotator";
import { filterOptionsForOrg, type OrgScope } from "../../../lib/optionScope";
import { useOrganization } from "../../context/OrganizationContext";
import { useCrmBindOptions } from "./useCrmBindOptions";
import { useDynamicListOptions, formatEntryValue } from "./useDynamicListOptions";
import { RichTextEditor } from "./RichTextEditor";
import { Popover, PopoverTrigger, PopoverContent } from "../ui/popover";
import { AdminSelect } from "../ui/AdminSelect";
import { getStoredTeamMembers, TEAM_STORE_EVENT } from "../../../lib/teamStore";
import { getStoredServices } from "../../../lib/servicesStore";
import { MOCK_SERVICES } from "../../../lib/mockServicesData";

export type FieldRendererMode = "runtime" | "admin_default";

export interface FieldInputRendererProps {
  // Pass either a full FieldDefinition OR a SubFieldConfig (for table columns / group items)
  field?: Partial<FieldDefinition>;
  parentField?: Partial<FieldDefinition>;
  subField?: SubFieldConfig;
  value: any;
  onChange: (val: any) => void;
  mode?: FieldRendererMode;
  disabled?: boolean;
  isSubField?: boolean; // Caps recursion at 1 level
  recordData?: Record<string, any>; // Active in-memory record data for dynamic binding
  rowValues?: Record<string, any>;
  drivingFilter?: { isDependent?: boolean; drivingValue?: any };
}

// ─────────────────────────────────────────────────────────────
// Country Code Options & Phone Formatting Mask
// ─────────────────────────────────────────────────────────────
export interface CountryCodeOption {
  code: string;
  iso: string;
  name: string;
  flag: string;
}

export const COUNTRY_CODE_OPTIONS: CountryCodeOption[] = [
  { code: "+1", iso: "US", name: "United States", flag: "🇺🇸" },
  { code: "+1", iso: "CA", name: "Canada", flag: "🇨🇦" },
  { code: "+91", iso: "IN", name: "India", flag: "🇮🇳" },
  { code: "+44", iso: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "+61", iso: "AU", name: "Australia", flag: "🇦🇺" },
  { code: "+49", iso: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "+33", iso: "FR", name: "France", flag: "🇫🇷" },
  { code: "+971", iso: "AE", name: "United Arab Emirates", flag: "🇦🇪" },
  { code: "+65", iso: "SG", name: "Singapore", flag: "🇸🇬" },
  { code: "+81", iso: "JP", name: "Japan", flag: "🇯🇵" },
  { code: "+55", iso: "BR", name: "Brazil", flag: "🇧🇷" },
  { code: "+86", iso: "CN", name: "China", flag: "🇨🇳" },
  { code: "+34", iso: "ES", name: "Spain", flag: "🇪🇸" },
  { code: "+39", iso: "IT", name: "Italy", flag: "🇮🇹" },
  { code: "+52", iso: "MX", name: "Mexico", flag: "🇲🇽" },
  { code: "+27", iso: "ZA", name: "South Africa", flag: "🇿🇦" },
  { code: "+966", iso: "SA", name: "Saudi Arabia", flag: "🇸🇦" },
  { code: "+31", iso: "NL", name: "Netherlands", flag: "🇳🇱" },
  { code: "+64", iso: "NZ", name: "New Zealand", flag: "🇳🇿" },
];

export function formatPhoneNumberByMask(rawInput: string, maskPattern: string): string {
  const digits = rawInput.replace(/\D/g, "");
  if (!digits) return "";

  // Parentheses mask e.g. (XXX) XXX-XXXX or (555) 123-4567
  if (maskPattern.includes("(") && maskPattern.includes(")")) {
    if (digits.length <= 3) return `(${digits}`;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  }

  // Hyphenated mask e.g. XXX-XXX-XXXX or 555-123-4567
  if (maskPattern.includes("-")) {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  }

  // 5-5 Spaced mask e.g. XXXXX XXXXX or +91 98765 43210
  if (maskPattern === "XXXXX XXXXX" || maskPattern.includes("98765")) {
    if (digits.length <= 5) return digits;
    return `${digits.slice(0, 5)} ${digits.slice(5, 10)}`;
  }

  // 3-3-4 Spaced mask e.g. XXX XXX XXXX
  if (maskPattern === "XXX XXX XXXX") {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3, 6)}`;
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 10)}`;
  }

  if (maskPattern === "XXXXXXXXXX") {
    return digits.slice(0, 15);
  }

  // Default standard formatting
  if (digits.length <= 3) return digits.length > 0 ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
}

interface PhoneInputRendererProps {
  config?: {
    showCountryCode?: boolean;
    countryCodeDisplay?: "name" | "code";
    showFlags?: boolean;
    numberFormat?: string;
  };
  value: any;
  onChange: (val: string) => void;
  disabled?: boolean;
  placeholder?: string;
  isAdminDefault?: boolean;
  borderClass?: string;
}

export function PhoneInputRenderer({
  config,
  value,
  onChange,
  disabled = false,
  placeholder,
  isAdminDefault = false,
  borderClass = "border-line bg-surface focus:border-primary-500",
}: PhoneInputRendererProps) {
  const showCountryCode = config?.showCountryCode !== false;
  const showFlags = config?.showFlags ?? true;
  const activeFormat = config?.numberFormat || "(XXX) XXX-XXXX";

  const { initialCountryCode, initialNational } = useMemo(() => {
    if (typeof value === "string" && value.trim()) {
      const trimmed = value.trim();
      if (trimmed.startsWith("+")) {
        const found = COUNTRY_CODE_OPTIONS.find((c) => trimmed.startsWith(c.code));
        if (found) {
          const rest = trimmed.slice(found.code.length).trim();
          return { initialCountryCode: found.code, initialNational: rest };
        }
      }
      return { initialCountryCode: "+1", initialNational: trimmed };
    }
    return { initialCountryCode: "+1", initialNational: "" };
  }, [value]);

  const [countryCode, setCountryCode] = useState<string>(initialCountryCode);
  const [selectedIso, setSelectedIso] = useState<string>(() => {
    const matched = COUNTRY_CODE_OPTIONS.find((c) => c.code === initialCountryCode);
    return matched?.iso || "US";
  });
  const [flagOpen, setFlagOpen] = useState(false);

  useEffect(() => {
    if (initialCountryCode) {
      setCountryCode(initialCountryCode);
      setSelectedIso((prevIso) => {
        const currentMatch = COUNTRY_CODE_OPTIONS.find((c) => c.iso === prevIso);
        if (currentMatch && currentMatch.code === initialCountryCode) return prevIso;
        return COUNTRY_CODE_OPTIONS.find((c) => c.code === initialCountryCode)?.iso || "US";
      });
    }
  }, [initialCountryCode]);

  const handleCountryChange = (newCode: string, newIso: string) => {
    setCountryCode(newCode);
    setSelectedIso(newIso);
    setFlagOpen(false);
    if (initialNational) {
      const formatted = formatPhoneNumberByMask(initialNational, activeFormat);
      onChange(`${newCode} ${formatted}`);
    } else {
      onChange(newCode);
    }
  };

  const handleNumberChange = (rawInput: string) => {
    const digitsOnly = rawInput.replace(/\D/g, "");
    if (!digitsOnly) {
      onChange("");
      return;
    }
    const formatted = formatPhoneNumberByMask(digitsOnly, activeFormat);
    onChange(showCountryCode ? `${countryCode} ${formatted}` : formatted);
  };

  return (
    <div className={`flex items-center rounded-lg border overflow-hidden transition-all ${borderClass}`}>
      {/* Pure Flag Selector via flagcdn.com */}
      {showCountryCode && (
        <Popover open={flagOpen} onOpenChange={(o) => !disabled && setFlagOpen(o)}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={disabled}
              title={`${selectedIso} (${countryCode})`}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-surface-subtle border-r border-line shrink-0 cursor-pointer hover:bg-surface-muted transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <img
                src={`https://flagcdn.com/w40/${selectedIso.toLowerCase()}.png`}
                alt={selectedIso}
                className="w-5 h-3.5 object-cover rounded-[2px] border border-black/10 shrink-0"
              />
              <ChevronDown className="w-3 h-3 text-fg-subtle" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-2 bg-surface border border-line rounded-md shadow-xl z-[100005]">
            <div className="grid grid-cols-5 gap-1">
              {COUNTRY_CODE_OPTIONS.map((c, idx) => {
                const isSelected = c.iso === selectedIso;
                return (
                  <button
                    key={`${c.code}_${c.iso}_${idx}`}
                    type="button"
                    title={`${c.iso} (${c.code})`}
                    onClick={() => handleCountryChange(c.code, c.iso)}
                    className={`p-1.5 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                      isSelected ? "bg-primary-50 ring-1 ring-primary-400" : "hover:bg-surface-subtle"
                    }`}
                  >
                    <img
                      src={`https://flagcdn.com/w40/${c.iso.toLowerCase()}.png`}
                      alt={c.iso}
                      className="w-6 h-4 object-cover rounded-[2px] border border-black/10"
                    />
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      )}

      {/* Phone Number Input with Auto-Formatting */}
      <input
        type="tel"
        value={initialNational}
        disabled={disabled}
        onChange={(e) => handleNumberChange(e.target.value)}
        placeholder={placeholder || (activeFormat.includes("X") ? activeFormat.replace(/X/g, "5") : activeFormat)}
        className="w-full px-3 py-1.5 bg-transparent text-xs font-medium text-fg-soft outline-none font-mono"
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Interactive Star Rating Component
// ─────────────────────────────────────────────────────────────
interface RatingInputProps {
  maxRating?: number;
  value: any;
  onChange: (val: any) => void;
  disabled?: boolean;
  isAdminDefault?: boolean;
  size?: "sm" | "md";
}

function RatingInput({
  maxRating = 5,
  value,
  onChange,
  disabled = false,
  isAdminDefault = false,
  size = "md",
}: RatingInputProps) {
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const currentScore = Number(value) || 0;
  const count = Math.max(1, Math.min(20, maxRating));
  const starArray = useMemo(() => Array.from({ length: count }, (_, i) => i + 1), [count]);

  const starSize = size === "sm" ? "w-3.5 h-3.5" : "w-5 h-5";

  return (
    <div className="flex items-center gap-1.5 py-0.5 select-none flex-wrap">
      <div className="flex items-center gap-0.5">
        {starArray.map((star) => {
          const isFilled = hoverRating !== null ? star <= hoverRating : star <= currentScore;
          return (
            <button
              key={star}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (disabled) return;
                onChange(currentScore === star ? (isAdminDefault ? undefined : 0) : star);
              }}
              onMouseEnter={() => !disabled && setHoverRating(star)}
              onMouseLeave={() => !disabled && setHoverRating(null)}
              className={`p-0.5 transition-transform cursor-pointer ${
                disabled ? "cursor-not-allowed opacity-60" : "hover:scale-115 active:scale-95"
              }`}
              title={`Rate ${star} of ${count}`}
            >
              <Star
                className={`${starSize} transition-colors ${
                  isFilled
                    ? "text-primary-fg-500 fill-primary-fg-500 drop-shadow-xs"
                    : "text-fg-on-emphasis-muted fill-fg-on-emphasis-soft hover:text-primary-fg-300"
                }`}
              />
            </button>
          );
        })}
      </div>

      <span className={`font-semibold text-fg-tertiary ml-1 select-none ${size === "sm" ? "text-[11px]" : "text-xs min-w-[45px]"}`}>
        {currentScore > 0
          ? `${currentScore} / ${count}`
          : (isAdminDefault ? "— No Default —" : "Not rated")}
      </span>

      {!disabled && currentScore > 0 && (
        <button
          type="button"
          onClick={() => onChange(isAdminDefault ? undefined : "")}
          className="text-[10px] text-fg-subtle hover:text-danger-fg-500 hover:underline cursor-pointer ml-1"
          title="Clear rating"
        >
          Clear
        </button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Multi-Select Dropdown Component
// ─────────────────────────────────────────────────────────────
interface MultiSelectDropdownProps {
  options: FieldOption[];
  value: any;
  onChange: (val: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  isAdminDefault?: boolean;
  borderClass?: string;
  allowSearch?: boolean;
  allowCustomOptions?: boolean;
  onAddOption?: (newVal: string) => void;
}

function MultiSelectDropdown({
  options,
  value,
  onChange,
  disabled = false,
  placeholder,
  isAdminDefault = false,
  borderClass = "",
  allowSearch = false,
  allowCustomOptions = false,
  onAddOption,
}: MultiSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const selected: string[] = Array.isArray(value)
    ? value
    : typeof value === "string" && value
    ? [value]
    : [];

  const toggleOption = (val: string) => {
    if (disabled) return;
    if (selected.includes(val)) {
      onChange(selected.filter((v) => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const getCleanLabel = (opt: any): string => {
    if (!opt) return "";
    const raw = opt.label ?? opt.name ?? opt.title ?? opt.value;
    if (typeof raw === "object") {
      return formatEntryValue(raw) || "Option";
    }
    const s = String(raw);
    return s === "[object Object]" ? "Option" : s;
  };

  const selectedLabels = options
    .filter((o) => selected.includes(o.value) || selected.includes(getCleanLabel(o)))
    .map((o) => getCleanLabel(o));

  const displayText =
    selectedLabels.length === 0
      ? (isAdminDefault ? "— No Default (Empty) —" : (placeholder || "Select options..."))
      : selectedLabels.length <= 2
      ? selectedLabels.join(", ")
      : `${selectedLabels.slice(0, 2).join(", ")} (+${selectedLabels.length - 2} more)`;

  const showSearch = allowSearch || options.length > 7;

  const filteredOptions = searchQuery.trim()
    ? options.filter((o) =>
        getCleanLabel(o).toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(o.value).toLowerCase().includes(searchQuery.toLowerCase())
      )
    : options;

  return (
    <Popover open={isOpen} onOpenChange={(open) => {
      setIsOpen(open);
      if (!open) setSearchQuery("");
    }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={`w-full px-3 py-1.5 border rounded-lg text-xs font-medium flex items-center justify-between transition-all select-none cursor-pointer ${
            borderClass || "border-line bg-surface"
          } ${disabled ? "bg-surface-subtle text-fg-subtle cursor-not-allowed" : "hover:border-line-strong"}`}
        >
          <span
            className={`truncate pr-2 ${
              selected.length > 0 ? "text-fg-soft font-medium" : "text-fg-subtle"
            }`}
          >
            {displayText}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-fg-subtle shrink-0 transition-transform duration-150 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={4}
        className="w-[var(--radix-popover-trigger-width)] min-w-[220px] p-0 z-[100005] bg-surface border border-line rounded-xl shadow-xl overflow-hidden"
      >
        {showSearch && (
          <div className="p-1.5 border-b border-line-subtle bg-surface-subtle/50">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search options..."
              className="w-full px-2.5 py-1 text-xs bg-surface border border-line rounded-md outline-none focus:border-primary-500 text-fg-soft placeholder:text-fg-subtle"
              onClick={(e) => e.stopPropagation()}
              autoFocus
            />
          </div>
        )}

        {filteredOptions.length > 3 && (
          <div className="flex items-center justify-between px-3 py-1.5 bg-surface-subtle border-b border-line-subtle text-[11px]">
            <button
              type="button"
              onClick={() => onChange(filteredOptions.map((o) => o.value))}
              className="text-primary-fg-600 hover:text-primary-fg-700 font-semibold cursor-pointer"
            >
              Select All
            </button>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-fg-subtle hover:text-danger-fg-600 cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>
        )}

        <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
          {filteredOptions.length === 0 && !allowCustomOptions ? (
            <div className="px-3 py-2 text-xs text-fg-subtle italic">
              {searchQuery ? "No matching options" : "No options configured"}
            </div>
          ) : (
            filteredOptions.map((opt) => {
              const isSelected = selected.includes(opt.value);
              return (
                <label
                  key={opt.id || opt.value}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg cursor-pointer text-xs font-medium transition-colors select-none ${
                    isSelected
                      ? "bg-primary-50 text-primary-fg-900 font-semibold"
                      : "text-fg-secondary hover:bg-surface-subtle"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleOption(opt.value)}
                    className="w-4 h-4 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500 cursor-pointer accent-primary-600"
                  />
                  <span className="truncate">{getCleanLabel(opt)}</span>
                </label>
              );
            })
          )}

          {/* Dynamic custom option addition */}
          {allowCustomOptions && searchQuery.trim() && !options.some((o) => o.label.toLowerCase() === searchQuery.trim().toLowerCase() || String(o.value).toLowerCase() === searchQuery.trim().toLowerCase()) && (
            <button
              type="button"
              onClick={() => {
                const newVal = searchQuery.trim();
                onAddOption?.(newVal);
                if (!selected.includes(newVal)) {
                  onChange([...selected, newVal]);
                }
                setSearchQuery("");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer select-none text-primary-fg-600 hover:bg-primary-50 font-semibold border-t border-line-subtle mt-1"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Add &ldquo;{searchQuery.trim()}&rdquo; as new option</span>
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface TableInputRendererProps {
  field?: Partial<FieldDefinition>;
  value: any;
  onChange: (val: any) => void;
  mode: FieldRendererMode;
  disabled: boolean;
  recordData?: Record<string, any>;
  isAdminDefault: boolean;
}

function TableInputRenderer({
  field,
  value,
  onChange,
  mode,
  disabled,
  recordData,
  isAdminDefault,
}: TableInputRendererProps) {
  const bindCtx = useContext(FieldBindContext);
  // A column hidden by its rule is hidden for the whole table
  const cols = resolveColumnsOrSubFields(field).filter((c) => childVisible(c, undefined, bindCtx));
  const defaultTemplateRows: Record<string, any>[] =
    Array.isArray(field?.defaultValue) && field.defaultValue.length > 0
      ? field.defaultValue
      : [];

  const effectiveRows: Record<string, any>[] =
    Array.isArray(value) && value.length > 0
      ? value
      : (mode === "runtime" && defaultTemplateRows.length > 0)
      ? defaultTemplateRows.map((r, i) => ({ ...r, id: r.id || `row_default_${i}_${Date.now()}` }))
      : Array.isArray(value)
      ? value
      : [];

  const rows = effectiveRows;

  const minEntries = typeof field?.minEntries === "number" ? field.minEntries : undefined;
  const maxEntries = typeof field?.maxEntries === "number" ? field.maxEntries : undefined;
  const isMaxReached = maxEntries !== undefined && rows.length >= maxEntries;
  const isMinReached = minEntries !== undefined && rows.length <= minEntries;

  // Sync initial default rows to parent state if client record is empty
  useEffect(() => {
    if (mode === "runtime" && (!value || (Array.isArray(value) && value.length === 0)) && defaultTemplateRows.length > 0) {
      onChange(defaultTemplateRows.map((r, i) => ({ ...r, id: r.id || `row_init_${Date.now()}_${i}` })));
    }
  }, [mode]);

  const handleCellChange = (rIdx: number, colId: string, cellVal: any) => {
    const updated = [...rows];
    let updatedRow = { ...updated[rIdx], [colId]: cellVal };
    // Picking an ICD code fills the description of the same row
    const pickedCol = cols.find((c) => c.id === colId);
    if (pickedCol?.inputType === "icd_code" && cellVal && cols.some((c) => c.id === "description")) {
      const hit = searchICDCodes(String(cellVal), 5, (bindCtx?.visibility?.["@region"] === "IN" ? "IN" : "US")).find((x) => x.code === cellVal);
      if (hit) updatedRow = { ...updatedRow, description: hit.shortDescription };
    }

    // Auto-fill price & tax if product_name changed, or CPT/modifiers/units/charge if service changed
    if (colId === "product_name" || colId === "col_item_name" || colId === "service" || colId === "product_service") {
      try {
        const services = [...getStoredServices(), ...MOCK_SERVICES];
        const valStr = String(cellVal || "").trim().toLowerCase();
        const matched = services.find(
          (s) =>
            s.name.toLowerCase() === valStr ||
            String(s.id) === String(cellVal)
        );
        if (matched) {
          if (colId === "service" || colId === "product_service") {
            if (matched.cptCode) updatedRow.cpt = matched.cptCode;
            if ((matched as any).defaultModifiers) updatedRow.modifiers = (matched as any).defaultModifiers;
            updatedRow.units = (matched as any).defaultUnits ?? 1;
            if (matched.price !== undefined) updatedRow.charge = matched.price;
          } else {
            updatedRow.product_name = matched.name;
            updatedRow.col_item_name = matched.name;
            if (matched.price !== undefined) {
              updatedRow.unit_price = matched.price;
              updatedRow.col_unit_price = matched.price;
            }
            if (matched.tax !== undefined) {
              updatedRow.tax_rate = matched.tax;
              updatedRow.col_tax_rate = matched.tax;
            }
          }
        }
      } catch {}
    }

    // Group Field Dependency Binding: If driving field changes, reset dependent secondary field in this row
    const binding = field?.groupBindingConfig;
    const isDrivingCol =
      binding?.enabled &&
      (colId === binding.primarySubFieldId ||
       cols.find((c) => c.id === colId)?.name.toLowerCase().includes("process"));

    if (isDrivingCol) {
      const secId =
        binding?.secondarySubFieldId ||
        cols.find((c) => c.name.toLowerCase().includes("stage") || c.id.toLowerCase().includes("stage"))?.id;
      if (secId && updatedRow[secId]) {
        updatedRow[secId] = "";
      }
    } else if (cols.find((c) => c.id === colId)?.name.toLowerCase().includes("process")) {
      const secId = cols.find((c) => c.name.toLowerCase().includes("stage") || c.id.toLowerCase().includes("stage"))?.id;
      if (secId && updatedRow[secId]) {
        updatedRow[secId] = "";
      }
    }

    updated[rIdx] = updatedRow;
    onChange(updated);
  };

  const handleAddRow = () => {
    if (isMaxReached) return;
    const newRow: Record<string, any> = { id: `row_${Date.now()}` };
    const templateRow = defaultTemplateRows.length > 0 ? defaultTemplateRows[0] : undefined;
    cols.forEach((col) => {
      newRow[col.id] = col.defaultValue ?? (templateRow ? templateRow[col.id] : undefined) ?? "";
    });
    onChange([...rows, newRow]);
  };

  const handleRemoveRow = (rIdx: number) => {
    if (isMinReached) return;
    onChange(rows.filter((_, i) => i !== rIdx));
  };

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(maxScroll > 1 && el.scrollLeft < maxScroll - 1);
  };

  useEffect(() => {
    updateScrollState();
    const timer = setTimeout(updateScrollState, 80);
    window.addEventListener("resize", updateScrollState);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [rows.length, cols.length]);

  const smoothStepScroll = (dir: -1 | 1) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 220, behavior: "smooth" });
  };

  return (
    <div className="space-y-1.5">
      {rows.length === 0 ? (
        <div className="p-4 text-center border border-line rounded-md bg-surface shadow-2xs">
          <p className="text-xs text-fg-subtle">
            {isAdminDefault ? "Table starts empty by default." : "No entries added yet."}
          </p>
          {!disabled && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={isMaxReached}
                onClick={handleAddRow}
                className={`text-xs font-semibold flex items-center gap-1 cursor-pointer bg-transparent p-0 ${
                  isMaxReached ? "text-fg-subtle cursor-not-allowed" : "text-fg-muted hover:text-fg-soft"
                }`}
              >
                <Plus className="w-3 h-3" />
                <span>{isAdminDefault ? "Pre-seed a Default Row" : "Add Row"}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="relative border border-line rounded-md overflow-hidden bg-surface shadow-2xs">
          {[
            {
              dir: -1 as const,
              visible: canScrollLeft,
              label: "Scroll table left",
              edgeClass: "left-0 rounded-r-full border-r border-l-0 shadow-[2px_0_8px_rgba(15,23,42,0.06)]",
              iconClass: "-ml-0.5",
              Icon: ChevronLeft,
            },
            {
              dir: 1 as const,
              visible: canScrollRight,
              label: "Scroll table right",
              edgeClass: "right-0 rounded-l-full border-l border-r-0 shadow-[-2px_0_8px_rgba(15,23,42,0.06)]",
              iconClass: "-mr-0.5",
              Icon: ChevronRight,
            },
          ].map(({ dir, visible, label, edgeClass, iconClass, Icon }) => (
            <button
              key={dir}
              type="button"
              aria-label={label}
              onClick={() => smoothStepScroll(dir)}
              className={`absolute top-1/2 -translate-y-1/2 z-20 w-[18px] h-9 border-y border-line-strong/60 bg-surface/65 backdrop-blur-[2px] text-fg-tertiary/80 flex items-center justify-center transition-all duration-150 cursor-pointer hover:bg-surface/90 hover:text-fg-soft ${edgeClass} ${
                visible ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${iconClass}`} strokeWidth={2.25} />
            </button>
          ))}
          <div ref={scrollContainerRef} onScroll={updateScrollState} className="overflow-x-auto scrollbar-hide">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle/80 border-b border-line">
                  <th className="w-8 px-2.5 py-2 text-[10px] font-bold text-fg-subtle uppercase tracking-wider text-center">
                    #
                  </th>
                  {cols.map((col) => (
                    <th
                      key={col.id}
                      className={`px-3 py-2 text-[11px] font-bold text-fg-tertiary uppercase tracking-wider ${
                        col.id === "product_name" || col.id === "col_item_name" ? "min-w-[220px]" : "min-w-[100px]"
                      }`}
                    >
                      {col.name}
                    </th>
                  ))}
                  <th className="w-8 px-2 py-2 text-center" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {rows.map((row, rIdx) => (
                  <tr key={row.id || rIdx} className="hover:bg-surface-subtle/50 transition-colors">
                    <td className="px-2.5 py-2 text-center text-[10px] font-bold text-fg-subtle bg-surface-subtle/30">
                      {rIdx + 1}
                    </td>
                    {cols.map((col) => {
                      const binding = field?.groupBindingConfig;
                      const isSecondaryBound = Boolean(
                        binding?.enabled &&
                        (col.id === binding.secondarySubFieldId ||
                         col.name.toLowerCase() === binding.secondarySubFieldId.toLowerCase() ||
                         (col.name.toLowerCase().includes("stage") && Boolean(binding.primarySubFieldId)))
                      );

                      const isStageCol =
                        isSecondaryBound ||
                        col.name.toLowerCase().includes("stage") ||
                        col.id.toLowerCase().includes("stage");

                      let drivingVal: any = undefined;
                      if (binding?.enabled && binding.primarySubFieldId) {
                        const primId = binding.primarySubFieldId;
                        drivingVal = row[primId];
                        if (drivingVal === undefined) {
                          const primCol = cols.find(
                            (c) => c.id === primId || c.name.toLowerCase() === primId.toLowerCase()
                          );
                          if (primCol) drivingVal = row[primCol.id];
                        }
                      }

                      if (drivingVal === undefined && isStageCol) {
                        const procCol = cols.find(
                          (c) => c.name.toLowerCase().includes("process") || c.id.toLowerCase().includes("process")
                        );
                        if (procCol) drivingVal = row[procCol.id];
                      }

                      return (
                        <td key={col.id} className="px-2 py-1.5">
                          <FieldInputRenderer
                            parentField={field}
                            subField={col}
                            value={row[col.id]}
                            onChange={(val) => handleCellChange(rIdx, col.id, val)}
                            mode={mode}
                            disabled={disabled || col.alwaysReadOnly === true}
                            isSubField={true}
                            recordData={{ ...recordData, ...row }}
                            rowValues={row}
                            drivingFilter={{
                              isDependent: isSecondaryBound || isStageCol,
                              drivingValue: drivingVal,
                            }}
                          />
                        </td>
                      );
                    })}
                    <td className="px-2 py-1.5 text-center">
                      {!disabled && (
                        <button
                          type="button"
                          disabled={isMinReached}
                          onClick={() => handleRemoveRow(rIdx)}
                          className={`p-1 rounded transition-colors ${
                            isMinReached ? "text-fg-on-emphasis-muted cursor-not-allowed" : "text-fg-faint hover:text-danger-fg-600 cursor-pointer"
                          }`}
                          title={isMinReached ? `Minimum ${minEntries} entries required` : "Delete row"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!disabled && (
            <div className="flex items-center justify-between p-2 bg-surface-subtle/50 border-t border-line-subtle">
              <div className="text-[10px] text-fg-subtle font-medium">
                {minEntries !== undefined || maxEntries !== undefined ? (
                  <span>
                    Entries: {rows.length} {maxEntries !== undefined ? `/ ${maxEntries}` : ""} {minEntries !== undefined ? `(Min: ${minEntries})` : ""}
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                disabled={isMaxReached}
                onClick={handleAddRow}
                className={`text-xs font-semibold flex items-center gap-1 bg-transparent p-0 ${
                  isMaxReached ? "text-fg-subtle cursor-not-allowed" : "text-fg-muted hover:text-fg-soft cursor-pointer"
                }`}
                title={isMaxReached ? `Maximum ${maxEntries} entries reached` : "Add row"}
              >
                <Plus className="w-3 h-3" />
                <span>{isAdminDefault ? "Pre-seed a Default Row" : isMaxReached ? `Max Reached (${maxEntries})` : "Add Row"}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// NEW LIST COMPONENT (Mode 1: Manual List, Mode 2: Option List with Local Overrides)
// ─────────────────────────────────────────────────────────────
interface NewListSelectionItem {
  selectedRowId: string | number;
  primaryValue?: string;
  overrides?: Record<string, any>;
}

interface NewListInputRendererProps {
  field?: Partial<FieldDefinition>;
  subField?: SubFieldConfig;
  value: any;
  onChange: (val: any) => void;
  mode?: FieldRendererMode;
  disabled?: boolean;
  recordData?: Record<string, any>;
  isAdminDefault?: boolean;
  borderClass?: string;
}

function NewListInputRenderer({
  field,
  subField,
  value,
  onChange,
  mode = "runtime",
  disabled = false,
  recordData,
  isAdminDefault = false,
  borderClass = "border-line bg-surface focus:border-primary-500",
}: NewListInputRendererProps) {
  const { getAllFields } = useFieldRegistry();
  const config = field?.newListConfig;
  const sourceMode = config?.sourceMode || "manual";
  const label = subField?.name || field?.label || "List";
  const [localExtraOptions, setLocalExtraOptions] = useState<FieldOption[]>([]);
  const { activeOrganization: scopeOrg } = useOrganization();
  const orgScope: OrgScope = {
    category: scopeOrg?.industryCategory,
    industry: scopeOrg?.industry,
    locations: [...(scopeOrg?.locations || []), ...(scopeOrg?.country ? [scopeOrg.country] : [])],
  };

  const handleAddLocalOption = (newOptVal: string) => {
    if (!newOptVal.trim()) return;
    const exists = localExtraOptions.some((o) => o.value.toLowerCase() === newOptVal.toLowerCase());
    if (!exists) {
      setLocalExtraOptions((prev) => [...prev, { id: `custom_${Date.now()}`, label: newOptVal.trim(), value: newOptVal.trim() }]);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 0. MODE 3 — ADVANCE 2 (Structured Advance List with Custom Columns)
  // ─────────────────────────────────────────────────────────────
  if (sourceMode === "advance_2" || config?.advanceListId || (field as any)?.advanceListId) {
    const advanceListId = config?.advanceListId || (field as any)?.advanceListId;
    const advanceListDef = advanceListId ? getStoredAdvanceListById(advanceListId) : undefined;
    const isMulti = field?.selectionMode === "multiple" || config?.selectionMode === "multiple";
    const allowCustom = Boolean(config?.allowCustomOptions ?? field?.allowCustomOptions);

    let rawOptions: FieldOption[] = field?.options && field.options.length > 0 ? filterOptionsForOrg([...field.options], orgScope) : [];
    if (rawOptions.length === 0 && advanceListDef && advanceListDef.rows.length > 0) {
      const primaryCol = advanceListDef.columns.find((c) => c.isPrimary) || advanceListDef.columns[0];
      rawOptions = advanceListDef.rows.map((r, idx) => ({
        id: r.id || `adv_opt_${idx}`,
        label: (primaryCol && r.values[primaryCol.id] !== undefined) ? String(r.values[primaryCol.id]) : r.label || `Option ${idx + 1}`,
        value: r.values,
        index: idx + 1,
        isDefault: Boolean(r.isDefault),
      }));
    }
    rawOptions = [...rawOptions, ...localExtraOptions];

    const columns: AdvanceListColumn[] = advanceListDef?.columns && advanceListDef.columns.length > 0
      ? advanceListDef.columns
      : (rawOptions.length > 0 && typeof rawOptions[0].value === "object" && rawOptions[0].value !== null
          ? Object.keys(rawOptions[0].value).map((k, i) => ({
              id: k,
              name: k.replace(/^col_/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
              type: typeof (rawOptions[0].value as any)[k] === "number" ? ("number" as const) : ("string" as const),
              isPrimary: i === 0,
              isEditable: i !== 0,
              isDisable: false,
            }))
          : []);

    const primaryCol = columns.find((c) => c.isPrimary) || columns[0];
    const primaryColId = primaryCol?.id || "label";
    const primaryColName = primaryCol?.name || "Primary Option";

    // Normalize selected items
    const normalizedItems = (() => {
      if (!value) return [];
      const arr = Array.isArray(value) ? value : [value];
      return arr.map((item) => {
        if (typeof item === "object" && item !== null) {
          const selectedId = item.selectedRowId ?? item.id ?? item.value ?? "";
          const primaryVal = item.primaryValue ?? item.label ?? (primaryCol ? item[primaryCol.id] : "") ?? "";
          const overrides = item.overrides || (typeof item.values === "object" ? item.values : item);
          return { selectedRowId: String(selectedId || primaryVal), primaryValue: String(primaryVal), overrides };
        }
        return { selectedRowId: String(item), primaryValue: String(item), overrides: {} };
      }).filter((item) => item.selectedRowId !== "" || item.primaryValue !== "");
    })();

    const handleSingleChange = (selectedVal: string) => {
      if (!selectedVal) {
        onChange(isAdminDefault ? undefined : null);
        return;
      }
      const foundOpt = rawOptions.find((o) => o.label === selectedVal || String(o.id) === selectedVal || String(o.value) === selectedVal);
      const optValues = typeof foundOpt?.value === "object" && foundOpt.value !== null ? foundOpt.value : {};
      onChange({
        selectedRowId: foundOpt?.id || selectedVal,
        primaryValue: foundOpt?.label || selectedVal,
        values: optValues,
        overrides: {},
      });
    };

    const handleMultiAdd = (selectedVal: string) => {
      if (!selectedVal) return;
      const exists = normalizedItems.some((it) => it.primaryValue === selectedVal || it.selectedRowId === selectedVal);
      if (exists) return;
      const foundOpt = rawOptions.find((o) => o.label === selectedVal || String(o.id) === selectedVal || String(o.value) === selectedVal);
      const optValues = typeof foundOpt?.value === "object" && foundOpt.value !== null ? foundOpt.value : {};
      const newItem = {
        selectedRowId: String(foundOpt?.id || selectedVal),
        primaryValue: String(foundOpt?.label || selectedVal),
        values: optValues,
        overrides: {},
      };
      onChange([...normalizedItems, newItem]);
    };

    const handleColumnOverride = (itemIdx: number, colId: string, newVal: any) => {
      if (isMulti) {
        const updated = [...normalizedItems];
        const target = updated[itemIdx];
        if (!target) return;
        updated[itemIdx] = {
          ...target,
          overrides: { ...(target.overrides || {}), [colId]: newVal },
        };
        onChange(updated);
      } else {
        const current = normalizedItems[0] || { selectedRowId: "", primaryValue: "", overrides: {} };
        onChange({
          ...current,
          overrides: { ...(current.overrides || {}), [colId]: newVal },
        });
      }
    };

    const isTableView = field?.compositeDisplayMode !== "group";

    const renderAdvanceTable = () => {
      if (normalizedItems.length === 0) {
        return (
          <div className="py-4 px-3 border border-dashed border-line rounded-xl bg-surface-subtle/50 text-center">
            <p className="text-xs text-fg-subtle font-medium">
              {isAdminDefault
                ? "No default items pre-seeded. New records will start empty."
                : "No items selected yet. Use the dropdown above to add."}
            </p>
          </div>
        );
      }

      return (
        <div className="border border-line rounded-md overflow-hidden bg-surface shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface-subtle/80 border-b border-line text-fg-muted font-semibold uppercase text-[10px] tracking-wider">
                  <th className="w-8 px-2.5 py-2.5 text-center text-fg-subtle">#</th>
                  {columns.map((col) => (
                    <th
                      key={col.id}
                      className={`px-3 py-2.5 font-bold uppercase text-[10px] tracking-wider ${
                        col.type === "number" ? "text-right" : "text-left"
                      }`}
                    >
                      <div className={`flex items-center gap-1 ${col.type === "number" ? "justify-end" : "justify-start"}`}>
                        <span>{col.name}</span>
                        {col.isPrimary && (
                          <span className="text-[9px] bg-primary-50 text-primary-fg-700 px-1 py-0.2 rounded font-normal lowercase select-none">
                            primary
                          </span>
                        )}
                        {col.isDisable && (
                          <Lock className="w-2.5 h-2.5 text-fg-subtle" />
                        )}
                        {col.isEditable && (
                          <span className="text-[8px] text-success-fg-600 font-medium lowercase select-none">
                            edit
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                  {!disabled && <th className="w-9 px-2 py-2.5 text-center" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {normalizedItems.map((item, itemIdx) => {
                  const foundOpt = rawOptions.find(
                    (o) =>
                      String(o.id) === String(item.selectedRowId) ||
                      o.label === item.primaryValue ||
                      o.label === item.selectedRowId ||
                      (typeof o.value === "object" && o.value !== null && String((o.value as any)[primaryColId]) === item.primaryValue)
                  );
                  const rowValues: Record<string, any> = (typeof foundOpt?.value === "object" && foundOpt?.value !== null)
                    ? foundOpt.value
                    : (typeof item.overrides === "object" && item.overrides !== null ? item.overrides : {});

                  return (
                    <tr key={`${item.selectedRowId}_${itemIdx}`} className="hover:bg-surface-subtle/50 transition-colors">
                      <td className="px-2.5 py-2 text-center text-[10px] font-bold text-fg-subtle bg-surface-subtle/30">
                        {itemIdx + 1}
                      </td>
                      {columns.map((col) => {
                        const isPrimary = Boolean(col.isPrimary);
                        const isColDisabled = Boolean(col.isDisable);
                        const isColEditable = Boolean(col.isEditable);
                        const baseVal = rowValues[col.id] !== undefined ? rowValues[col.id] : "";
                        const overrideVal = item.overrides?.[col.id];
                        const currentVal = overrideVal !== undefined ? overrideVal : baseVal;

                        if (isPrimary) {
                          const displayPrimary = item.primaryValue || currentVal || item.selectedRowId;
                          return (
                            <td key={col.id} className="px-3 py-2">
                              <div className="flex items-center gap-1.5 min-w-[140px]">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary-600 shrink-0" />
                                <span className="font-semibold text-fg text-xs truncate">
                                  {displayPrimary}
                                </span>
                              </div>
                            </td>
                          );
                        }

                        if (isColDisabled || !isColEditable || disabled) {
                          return (
                            <td
                              key={col.id}
                              className={`px-3 py-2 text-xs font-medium text-fg-secondary min-w-[100px] ${
                                col.type === "number" ? "text-right font-mono" : "text-left"
                              }`}
                            >
                              {currentVal !== undefined && currentVal !== "" ? (
                                col.type === "number" && (col.id.includes("price") || col.id.includes("fee") || col.id.includes("cost")) ? (
                                  `${Number(currentVal).toFixed(2)}`
                                ) : (
                                  String(currentVal)
                                )
                              ) : (
                                <span className="text-fg-faint italic">—</span>
                              )}
                            </td>
                          );
                        }

                        // Editable cell
                        return (
                          <td key={col.id} className="px-2 py-1.5 min-w-[90px]">
                            <input
                              type={col.type === "number" ? "number" : "text"}
                              value={currentVal ?? ""}
                              disabled={disabled}
                              onChange={(e) => {
                                const val = col.type === "number"
                                  ? (e.target.value === "" ? "" : Number(e.target.value))
                                  : e.target.value;
                                handleColumnOverride(itemIdx, col.id, val);
                              }}
                              placeholder={`Enter ${col.name}...`}
                              className={`w-full px-2 py-1 bg-surface border border-line rounded-lg text-xs font-semibold text-fg-soft outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 shadow-2xs transition-all ${
                                col.type === "number" ? "text-right font-mono" : "text-left"
                              }`}
                            />
                          </td>
                        );
                      })}

                      {/* Action Cell */}
                      {!disabled && (
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              if (isMulti) {
                                onChange(normalizedItems.filter((_, i) => i !== itemIdx));
                              } else {
                                onChange(isAdminDefault ? undefined : null);
                              }
                            }}
                            className="p-1 text-fg-subtle hover:text-accent-rose-fg-600 hover:bg-accent-rose-50 rounded-md transition-colors cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      );
    };

    const renderAdvanceCard = (item: { selectedRowId: string; primaryValue: string; overrides?: Record<string, any> }, itemIdx: number) => {
      const foundOpt = rawOptions.find(
        (o) =>
          String(o.id) === String(item.selectedRowId) ||
          o.label === item.primaryValue ||
          o.label === item.selectedRowId ||
          (typeof o.value === "object" && o.value !== null && String((o.value as any)[primaryColId]) === item.primaryValue)
      );
      const rowValues: Record<string, any> = (typeof foundOpt?.value === "object" && foundOpt?.value !== null)
        ? foundOpt.value
        : (typeof item.overrides === "object" && item.overrides !== null ? item.overrides : {});

      const displayPrimaryVal = item.primaryValue || foundOpt?.label || item.selectedRowId;

      return (
        <div
          key={`${item.selectedRowId}_${itemIdx}`}
          className="p-3.5 bg-surface border border-line rounded-xl shadow-2xs space-y-3 hover:border-line-strong transition-colors"
        >
          {/* Block Header */}
          <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-primary-600 shrink-0" />
              <div className="min-w-0">
                <span className="text-xs font-bold text-fg-soft truncate block">
                  {displayPrimaryVal}
                </span>
                <span className="text-[10px] text-fg-subtle block truncate">
                  {primaryColName} {advanceListDef?.name ? `• ${advanceListDef.name}` : ""}
                </span>
              </div>
            </div>

            {!disabled && (
              <button
                type="button"
                onClick={() => {
                  if (isMulti) {
                    onChange(normalizedItems.filter((_, i) => i !== itemIdx));
                  } else {
                    onChange(isAdminDefault ? undefined : null);
                  }
                }}
                className="p-1 text-fg-subtle hover:text-danger-fg-600 rounded-md hover:bg-danger-50 cursor-pointer transition-colors shrink-0"
                title="Remove selection"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Column-Wise Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {columns.map((col) => {
              const isPrimary = Boolean(col.isPrimary);
              const isColDisabled = Boolean(col.isDisable);
              const isColEditable = Boolean(col.isEditable);

              const baseVal = rowValues[col.id] !== undefined ? rowValues[col.id] : "";
              const overrideVal = item.overrides?.[col.id];
              const hasOverride = overrideVal !== undefined && overrideVal !== baseVal;
              const currentVal = overrideVal !== undefined ? overrideVal : baseVal;

              return (
                <div key={col.id} className="space-y-1 bg-surface-subtle/70 p-2.5 rounded-lg border border-line-subtle">
                  <div className="flex items-center justify-between gap-1">
                    <label className="text-[10px] font-bold text-fg-tertiary uppercase tracking-wider truncate flex items-center gap-1">
                      <span className="truncate">{col.name}</span>
                      {isPrimary && (
                        <span className="text-[9px] bg-primary-50 text-primary-fg-700 px-1 py-0.2 rounded font-normal lowercase shrink-0">
                          primary
                        </span>
                      )}
                    </label>
                    {isColDisabled && (
                      <span className="text-[9px] text-fg-subtle flex items-center gap-0.5 shrink-0" title="Locked by admin">
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {hasOverride && isColEditable && (
                      <span className="text-[9px] text-success-fg-600 font-semibold flex items-center gap-0.5 shrink-0" title="Local override">
                        <Edit3 className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  {isColDisabled || !isColEditable || disabled ? (
                    <div className="px-2.5 py-1.5 bg-surface border border-line rounded-md text-xs font-semibold text-fg-soft select-none truncate shadow-2xs min-h-[30px] flex items-center">
                      {currentVal !== undefined && currentVal !== "" ? (
                        String(currentVal)
                      ) : (
                        <span className="text-fg-faint italic font-normal">—</span>
                      )}
                    </div>
                  ) : (
                    <input
                      type={col.type === "number" ? "number" : "text"}
                      value={currentVal ?? ""}
                      disabled={disabled}
                      onChange={(e) => {
                        const val = col.type === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value;
                        handleColumnOverride(itemIdx, col.id, val);
                      }}
                      placeholder={`Enter ${col.name}...`}
                      className="w-full px-2.5 py-1.5 bg-surface border border-line rounded-md text-xs font-medium text-fg-soft outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 shadow-2xs transition-all"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    };

    if (isMulti) {
      return (
        <div className="space-y-3">
          <AdminSelect
            value=""
            disabled={disabled}
            onChange={(val) => handleMultiAdd(val)}
            placeholder={isAdminDefault ? "— No Default (Empty) —" : `+ Add from ${label} (${primaryColName})...`}
            options={[
              { value: "", label: `+ Add from ${label}...` },
              ...rawOptions.map((opt) => ({
                value: opt.label || String(opt.value),
                label: opt.label || String(opt.value),
              })),
            ]}
            size="sm"
            triggerClassName={borderClass}
            allowSearch={config?.allowSearch}
            allowCustomOptions={allowCustom}
            onAddOption={(newVal) => {
              handleAddLocalOption(newVal);
              handleMultiAdd(newVal);
            }}
          />

          {isTableView ? (
            renderAdvanceTable()
          ) : (
            normalizedItems.length > 0 && (
              <div className="space-y-2.5">
                {normalizedItems.map((item, idx) => renderAdvanceCard(item, idx))}
              </div>
            )
          )}
        </div>
      );
    }

    // Single Select
    const currentSingleVal = normalizedItems[0]?.primaryValue || (typeof value === "string" ? value : "");
    return (
      <div className="space-y-3">
        <AdminSelect
          value={currentSingleVal}
          disabled={disabled}
          onChange={handleSingleChange}
          placeholder={isAdminDefault ? "— No Default (Empty) —" : (field?.placeholder || `Select ${label}...`)}
          options={[
            { value: "", label: "— Clear Selection —" },
            ...rawOptions.map((opt) => {
              let subtitle: string | undefined = undefined;
              if (typeof opt.value === "object" && opt.value !== null) {
                const entries = Object.entries(opt.value).filter(([k, v]) => String(v).trim() !== "" && String(v) !== opt.label);
                if (entries.length > 0) {
                  subtitle = entries.map(([k, v]) => String(v)).slice(0, 2).join(" • ");
                }
              }
              return {
                value: opt.label || String(opt.value),
                label: opt.label || String(opt.value),
                subtitle,
              };
            }),
          ]}
          size="sm"
          triggerClassName={borderClass}
          allowSearch={config?.allowSearch}
          allowCustomOptions={allowCustom}
          onAddOption={(newVal) => {
            handleAddLocalOption(newVal);
            handleSingleChange(newVal);
          }}
        />

        {normalizedItems.length > 0 && (isTableView ? renderAdvanceTable() : renderAdvanceCard(normalizedItems[0], 0))}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 1. MODE 1 — BASIC LIST (Manual Options)
  // ─────────────────────────────────────────────────────────────
  if (sourceMode === "manual" || sourceMode === "basic_list") {
    const rawOptions: FieldOption[] = [...filterOptionsForOrg(field?.options || subField?.options || [], orgScope), ...localExtraOptions];
    const isMulti = field?.selectionMode === "multiple" || config?.selectionMode === "multiple";
    const allowCustom = Boolean(config?.allowCustomOptions ?? field?.allowCustomOptions);

    const hasStructuredOptions = rawOptions.some(
      (o) => typeof o.value === "object" && o.value !== null && !Array.isArray(o.value)
    );

    if (hasStructuredOptions) {
      const columns: AdvanceListColumn[] = (rawOptions.length > 0 && typeof rawOptions[0].value === "object" && rawOptions[0].value !== null)
        ? Object.keys(rawOptions[0].value).map((k, i) => ({
            id: k,
            name: k.replace(/^col_/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
            type: typeof (rawOptions[0].value as any)[k] === "number" ? ("number" as const) : ("string" as const),
            isPrimary: i === 0,
            isEditable: i !== 0,
            isDisable: false,
          }))
        : [];

      const primaryCol = columns.find((c) => c.isPrimary) || columns[0];
      const primaryColId = primaryCol?.id || "label";

      const normalizedItems = (() => {
        if (!value) return [];
        const arr = Array.isArray(value) ? value : [value];
        return arr.map((item) => {
          if (typeof item === "object" && item !== null) {
            const selectedId = item.selectedRowId ?? item.id ?? item.value ?? "";
            const primaryVal = item.primaryValue ?? item.label ?? (primaryCol ? item[primaryCol.id] : "") ?? "";
            const overrides = item.overrides || (typeof item.values === "object" ? item.values : item);
            return { selectedRowId: String(selectedId || primaryVal), primaryValue: String(primaryVal), overrides };
          }
          return { selectedRowId: String(item), primaryValue: String(item), overrides: {} };
        }).filter((item) => item.selectedRowId !== "" || item.primaryValue !== "");
      })();

      const handleSingleChange = (selectedVal: string) => {
        if (!selectedVal) {
          onChange(isAdminDefault ? undefined : null);
          return;
        }
        const foundOpt = rawOptions.find((o) => o.label === selectedVal || String(o.id) === selectedVal || String(o.value) === selectedVal);
        const optValues = typeof foundOpt?.value === "object" && foundOpt.value !== null ? foundOpt.value : {};
        onChange({
          selectedRowId: foundOpt?.id || selectedVal,
          primaryValue: foundOpt?.label || selectedVal,
          values: optValues,
          overrides: {},
        });
      };

      const handleMultiAdd = (selectedVal: string) => {
        if (!selectedVal) return;
        const exists = normalizedItems.some((it) => it.primaryValue === selectedVal || it.selectedRowId === selectedVal);
        if (exists) return;
        const foundOpt = rawOptions.find((o) => o.label === selectedVal || String(o.id) === selectedVal || String(o.value) === selectedVal);
        const optValues = typeof foundOpt?.value === "object" && foundOpt.value !== null ? foundOpt.value : {};
        const newItem = {
          selectedRowId: String(foundOpt?.id || selectedVal),
          primaryValue: String(foundOpt?.label || selectedVal),
          values: optValues,
          overrides: {},
        };
        onChange([...normalizedItems, newItem]);
      };

      const handleColOverride = (itemIdx: number, colId: string, newVal: any) => {
        if (isMulti) {
          const updated = [...normalizedItems];
          const target = updated[itemIdx];
          if (!target) return;
          updated[itemIdx] = {
            ...target,
            overrides: { ...(target.overrides || {}), [colId]: newVal },
          };
          onChange(updated);
        } else {
          const current = normalizedItems[0] || { selectedRowId: "", primaryValue: "", overrides: {} };
          onChange({
            ...current,
            overrides: { ...(current.overrides || {}), [colId]: newVal },
          });
        }
      };

      const renderCard = (item: { selectedRowId: string; primaryValue: string; overrides?: Record<string, any> }, itemIdx: number) => {
        const foundOpt = rawOptions.find(
          (o) =>
            String(o.id) === String(item.selectedRowId) ||
            o.label === item.primaryValue ||
            o.label === item.selectedRowId ||
            (typeof o.value === "object" && o.value !== null && String((o.value as any)[primaryColId]) === item.primaryValue)
        );
        const rowValues: Record<string, any> = (typeof foundOpt?.value === "object" && foundOpt?.value !== null)
          ? foundOpt.value
          : (typeof item.overrides === "object" && item.overrides !== null ? item.overrides : {});

        const displayPrimaryVal = item.primaryValue || foundOpt?.label || item.selectedRowId;

        return (
          <div
            key={`${item.selectedRowId}_${itemIdx}`}
            className="p-3.5 bg-surface border border-line rounded-xl shadow-2xs space-y-3 hover:border-line-strong transition-colors"
          >
            <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-primary-600 shrink-0" />
                <span className="text-xs font-bold text-fg-soft truncate block">
                  {displayPrimaryVal}
                </span>
              </div>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => {
                    if (isMulti) {
                      onChange(normalizedItems.filter((_, i) => i !== itemIdx));
                    } else {
                      onChange(isAdminDefault ? undefined : null);
                    }
                  }}
                  className="p-1 text-fg-subtle hover:text-danger-fg-600 rounded-md hover:bg-danger-50 cursor-pointer transition-colors shrink-0"
                  title="Remove selection"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {columns.map((col) => {
                const isPrimary = Boolean(col.isPrimary);
                const isColDisabled = Boolean(col.isDisable);
                const isColEditable = Boolean(col.isEditable);
                const baseVal = rowValues[col.id] !== undefined ? rowValues[col.id] : "";
                const overrideVal = item.overrides?.[col.id];
                const hasOverride = overrideVal !== undefined && overrideVal !== baseVal;
                const currentVal = overrideVal !== undefined ? overrideVal : baseVal;

                return (
                  <div key={col.id} className="space-y-1 bg-surface-subtle/70 p-2.5 rounded-lg border border-line-subtle">
                    <div className="flex items-center justify-between gap-1">
                      <label className="text-[10px] font-bold text-fg-tertiary uppercase tracking-wider truncate flex items-center gap-1">
                        <span className="truncate">{col.name}</span>
                        {isPrimary && (
                          <span className="text-[9px] bg-primary-50 text-primary-fg-700 px-1 py-0.2 rounded font-normal lowercase shrink-0">
                            primary
                          </span>
                        )}
                      </label>
                      {hasOverride && isColEditable && (
                        <span className="text-[9px] text-success-fg-600 font-semibold flex items-center gap-0.5 shrink-0" title="Local override">
                          <Edit3 className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    {isColDisabled || !isColEditable || disabled ? (
                      <div className="px-2.5 py-1.5 bg-surface border border-line rounded-md text-xs font-semibold text-fg-soft select-none truncate shadow-2xs min-h-[30px] flex items-center">
                        {currentVal !== undefined && currentVal !== "" ? String(currentVal) : <span className="text-fg-faint italic font-normal">—</span>}
                      </div>
                    ) : (
                      <input
                        type={col.type === "number" ? "number" : "text"}
                        value={currentVal ?? ""}
                        disabled={disabled}
                        onChange={(e) => {
                          const val = col.type === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value;
                          handleColOverride(itemIdx, col.id, val);
                        }}
                        placeholder={`Enter ${col.name}...`}
                        className="w-full px-2.5 py-1.5 bg-surface border border-line rounded-md text-xs font-medium text-fg-soft outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 shadow-2xs transition-all"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      };

      if (isMulti) {
        return (
          <div className="space-y-3">
            <AdminSelect
              value=""
              disabled={disabled}
              onChange={(val) => handleMultiAdd(val)}
              placeholder={isAdminDefault ? "— No Default (Empty) —" : `+ Add from ${label}...`}
              options={[
                { value: "", label: `+ Add from ${label}...` },
                ...rawOptions.map((opt) => ({
                  value: opt.label || String(opt.value),
                  label: opt.label || String(opt.value),
                })),
              ]}
              size="sm"
              triggerClassName={borderClass}
              allowSearch={config?.allowSearch}
              allowCustomOptions={allowCustom}
              onAddOption={(newVal) => {
                handleAddLocalOption(newVal);
                handleMultiAdd(newVal);
              }}
            />
            {normalizedItems.length > 0 && (
              <div className="space-y-2.5">
                {normalizedItems.map((item, idx) => renderCard(item, idx))}
              </div>
            )}
          </div>
        );
      }

      const currentSingleVal = normalizedItems[0]?.primaryValue || (typeof value === "string" ? value : "");
      return (
        <div className="space-y-3">
          <AdminSelect
            value={currentSingleVal}
            disabled={disabled}
            onChange={handleSingleChange}
            placeholder={isAdminDefault ? "— No Default (Empty) —" : (field?.placeholder || `Select ${label}...`)}
            options={[
              { value: "", label: "— Clear Selection —" },
              ...rawOptions.map((opt) => ({
                value: opt.label || String(opt.value),
                label: opt.label || String(opt.value),
              })),
            ]}
            size="sm"
            triggerClassName={borderClass}
            allowSearch={config?.allowSearch}
            allowCustomOptions={allowCustom}
            onAddOption={(newVal) => {
              handleAddLocalOption(newVal);
              handleSingleChange(newVal);
            }}
          />
          {normalizedItems.length > 0 && normalizedItems[0] && renderCard(normalizedItems[0], 0)}
        </div>
      );
    }

    if (isMulti) {
      return (
        <MultiSelectDropdown
          options={rawOptions}
          value={value}
          onChange={onChange}
          disabled={disabled}
          placeholder={field?.placeholder || "Select options..."}
          isAdminDefault={isAdminDefault}
          borderClass={borderClass}
          allowSearch={config?.allowSearch}
          allowCustomOptions={allowCustom}
          onAddOption={handleAddLocalOption}
        />
      );
    }

    // Single Select
    const currentVal = typeof value === "string" ? value : Array.isArray(value) && value.length > 0 ? value[0] : "";
    return (
      <AdminSelect
        value={currentVal}
        disabled={disabled}
        onChange={onChange}
        placeholder={isAdminDefault ? "— No Default (Empty) —" : (field?.placeholder || "Select an option...")}
        options={rawOptions.map((opt) => ({
          value: String(opt.value),
          label: opt.label || String(opt.value),
        }))}
        size="sm"
        triggerClassName={borderClass}
        allowSearch={config?.allowSearch}
        allowCustomOptions={allowCustom}
        onAddOption={(newVal) => {
          handleAddLocalOption(newVal);
          onChange(newVal);
        }}
      />
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 2. MODE 2 — OPTION LIST (Linked to Existing Composite Field)
  // ─────────────────────────────────────────────────────────────
  const optionListConfig = config?.optionList;
  const sourceCompositeKey = optionListConfig?.sourceCompositeFieldKey;

  // Retrieve source composite field definition
  const allFields = useMemo(() => {
    try {
      return [
        ...getAllFields(field?.module || "client"),
        ...getAllFields("process"),
        ...getAllFields("service"),
        ...getAllFields("appointment"),
        ...getAllFields("organization"),
      ];
    } catch {
      return [];
    }
  }, [getAllFields, field?.module]);

  const sourceCompositeDef = useMemo(() => {
    if (!sourceCompositeKey) return undefined;
    return allFields.find((f) => f.key === sourceCompositeKey);
  }, [allFields, sourceCompositeKey]);

  const compositeColumns: SubFieldConfig[] = useMemo(() => {
    if (!sourceCompositeDef) return [];
    const baseCols = resolveColumnsOrSubFields(sourceCompositeDef);
    return baseCols.map((col) => {
      const matchedField = allFields.find((f) => 
        f.key === col.id || 
        col.id.startsWith(`col_${f.key}_`) || 
        col.id.startsWith(`col_${f.key}__`) || 
        f.label.toLowerCase() === col.name.toLowerCase()
      );
      if (matchedField) {
        const isMulti = matchedField.inputType === "multiselect" || matchedField.selectionMode === "multiple";
        return {
          ...col,
          inputType: isMulti ? "multiselect" : (col.inputType || (matchedField.inputType as SubFieldInputType)),
          options: (col.options && col.options.length > 0) ? col.options : matchedField.options,
          selectionMode: isMulti ? "multiple" : (matchedField.selectionMode || col.selectionMode),
          currency: col.currency || matchedField.currency,
          crmBindConfig: col.crmBindConfig || matchedField.crmBindConfig,
          listBindConfig: col.listBindConfig || matchedField.listBindConfig,
        };
      }
      return col;
    });
  }, [sourceCompositeDef, allFields]);

  const columnConfigs: OptionListColumnConfig[] = optionListConfig?.columns || [];
  const primaryColConfig =
    columnConfigs.find((c) => c.isPrimary) ||
    columnConfigs[0] ||
    (compositeColumns[0] ? { columnId: compositeColumns[0].id, isPrimary: true } : undefined);
  const primaryColId = primaryColConfig?.columnId || compositeColumns[0]?.id;
  const primaryColName =
    primaryColConfig?.columnName ||
    compositeColumns.find((c) => c.id === primaryColId)?.name ||
    "Primary Option";

  // Resolve primary column subField and its underlying field definition
  const primarySubField = useMemo(() => {
    return compositeColumns.find((c) => c.id === primaryColId) || compositeColumns[0];
  }, [compositeColumns, primaryColId]);

  const primaryFieldDef = useMemo(() => {
    if (!primaryColId) return undefined;
    return allFields.find(
      (f) =>
        f.key === primaryColId ||
        String(f.id) === primaryColId ||
        (primarySubField && f.key === primarySubField.id) ||
        (primarySubField && f.label.toLowerCase() === primarySubField.name.toLowerCase())
    );
  }, [allFields, primaryColId, primarySubField]);

  // Retrieve all rows from the source composite or field-defined options
  const sourceRows: Record<string, any>[] = useMemo(() => {
    // 0. Primary source: Options directly configured on this Option List / Advance List field
    if (field?.options && Array.isArray(field.options) && field.options.length > 0) {
      return field.options.map((opt, idx) => {
        if (typeof opt.value === "object" && opt.value !== null) {
          return {
            id: String(opt.id || `opt_${idx + 1}`),
            [primaryColId]: opt.label || opt.value[primaryColId] || "",
            ...opt.value,
          };
        }
        return {
          id: String(opt.id || `opt_${idx + 1}`),
          [primaryColId]: opt.label || String(opt.value || ""),
        };
      });
    }

    let rows: Record<string, any>[] = [];
    if (rows.length === 0 && recordData && sourceCompositeKey && Array.isArray(recordData[sourceCompositeKey]) && recordData[sourceCompositeKey].length > 0) {
      rows = recordData[sourceCompositeKey];
    }
    // 2. Default template rows configured in field definition
    else if (rows.length === 0 && sourceCompositeDef?.defaultValue) {
      if (Array.isArray(sourceCompositeDef.defaultValue)) {
        rows = sourceCompositeDef.defaultValue.filter((item): item is Record<string, any> => typeof item === "object" && item !== null);
      } else if (typeof sourceCompositeDef.defaultValue === "object" && sourceCompositeDef.defaultValue !== null) {
        rows = [sourceCompositeDef.defaultValue as Record<string, any>];
      }
    }

    // 3. Fallback: Check sessionStorage if available
    if (rows.length === 0 && sourceCompositeKey) {
      const storageKeys = ["clients", "processes", "services", "organizations", "team_members"];
      for (const sKey of storageKeys) {
        try {
          const raw = sessionStorage.getItem(sKey);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              for (const rec of parsed) {
                if (rec && Array.isArray(rec[sourceCompositeKey]) && rec[sourceCompositeKey].length > 0) {
                  rows = rec[sourceCompositeKey];
                  break;
                }
              }
            }
          }
          if (rows.length > 0) break;
        } catch {}
      }
    }

    // 4. Default seed rows for known medical/general scenarios if empty
    if (rows.length === 0 && compositeColumns.length > 0) {
      const medCol = compositeColumns.find((c) => c.name.toLowerCase().includes("med") || c.id.toLowerCase().includes("med"))?.id || primaryColId || "col_1";
      const saltCol = compositeColumns.find((c) => c.name.toLowerCase().includes("salt") || c.id.toLowerCase().includes("salt"))?.id || "col_2";
      const dosageCol = compositeColumns.find((c) => c.name.toLowerCase().includes("dose") || c.name.toLowerCase().includes("dosage") || c.id.toLowerCase().includes("dose"))?.id || "col_3";
      rows = [
        { id: "med_1", [medCol]: "Amoxicillin 500mg", [saltCol]: "Amoxicillin Trihydrate", [dosageCol]: "1 tablet 3x daily after meals" },
        { id: "med_2", [medCol]: "Paracetamol 650mg", [saltCol]: "Acetaminophen", [dosageCol]: "1 tablet every 6 hours SOS" },
        { id: "med_3", [medCol]: "Metformin 500mg", [saltCol]: "Metformin Hydrochloride", [dosageCol]: "1 tablet twice daily with food" },
        { id: "med_4", [medCol]: "Atorvastatin 20mg", [saltCol]: "Atorvastatin Calcium", [dosageCol]: "1 tablet at bedtime" },
        { id: "med_5", [medCol]: "Pantoprazole 40mg", [saltCol]: "Pantoprazole Sodium", [dosageCol]: "1 tablet once daily before breakfast" },
      ];
    }

    // Item 2 & 3: Inject standalone primary list additions with graceful empty columns and live sync renamed labels
    if (primaryFieldDef?.options && Array.isArray(primaryFieldDef.options) && primaryFieldDef.options.length > 0) {
      const existingRowsMap = new Map<string, Record<string, any>>();
      const updatedRows: Record<string, any>[] = [];

      // Map existing rows by ID or Primary Column value
      rows.forEach((r) => {
        const idKey = String(r.id || "");
        const valKey = String(r[primaryColId] || "");
        if (idKey) existingRowsMap.set(idKey.toLowerCase(), r);
        if (valKey) existingRowsMap.set(valKey.toLowerCase(), r);
      });

      // Synchronize with primary standalone list options
      primaryFieldDef.options.forEach((pOpt, idx) => {
        const optId = String(pOpt.id || `popt_${idx + 1}`);
        const optLabel = pOpt.label || String(pOpt.value || "");
        const optVal = String(pOpt.value || pOpt.label || "");

        const existing = existingRowsMap.get(optId.toLowerCase()) || 
                         existingRowsMap.get(optLabel.toLowerCase()) || 
                         existingRowsMap.get(optVal.toLowerCase());

        if (existing) {
          // Item 3: Live update primary column label if renamed in standalone list
          updatedRows.push({
            ...existing,
            [primaryColId]: optLabel,
          });
          // Remove from map to track what has been used
          existingRowsMap.delete(optId.toLowerCase());
          if (existing.id) existingRowsMap.delete(String(existing.id).toLowerCase());
        } else {
          // Item 2: Standalone Primary List addition with graceful empty columns
          const emptyRow: Record<string, any> = {
            id: optId,
            [primaryColId]: optLabel,
            _isUnassigned: true,
          };
          // Initialize other columns with empty/blank
          compositeColumns.forEach((col) => {
            if (col.id !== primaryColId) {
              emptyRow[col.id] = "";
            }
          });
          updatedRows.push(emptyRow);
        }
      });

      // Add any remaining rows that weren't in primaryFieldDef.options
      rows.forEach((r) => {
        const idKey = String(r.id || "").toLowerCase();
        const valKey = String(r[primaryColId] || "").toLowerCase();
        if ((idKey && existingRowsMap.has(idKey)) || (valKey && existingRowsMap.has(valKey))) {
          updatedRows.push(r);
          if (idKey) existingRowsMap.delete(idKey);
          if (valKey) existingRowsMap.delete(valKey);
        }
      });

      return updatedRows;
    }

    return rows;
  }, [field?.options, recordData, sourceCompositeKey, sourceCompositeDef, compositeColumns, primaryColId, primaryFieldDef]);

  // Inherit search bar and add custom item settings from primary column's field settings
  const inheritedAllowSearch = useMemo(() => {
    if (primarySubField?.allowSearch !== undefined) return primarySubField.allowSearch;
    if (primaryFieldDef?.listConfig?.allowSearch !== undefined) return primaryFieldDef.listConfig.allowSearch;
    if (primaryFieldDef?.newListConfig?.allowSearch !== undefined) return primaryFieldDef.newListConfig.allowSearch;
    if (primaryFieldDef?.allowSearch !== undefined) return primaryFieldDef.allowSearch;
    if (config?.allowSearch !== undefined) return config.allowSearch;
    return true;
  }, [primarySubField, primaryFieldDef, config]);

  const inheritedAllowCustom = useMemo(() => {
    if (primarySubField?.allowCustomOptions !== undefined) return Boolean(primarySubField.allowCustomOptions);
    if (primaryFieldDef?.allowCustomOptions !== undefined) return Boolean(primaryFieldDef.allowCustomOptions);
    if (primaryFieldDef?.listConfig?.allowCustomOptions !== undefined) return Boolean(primaryFieldDef.listConfig.allowCustomOptions);
    if (primaryFieldDef?.newListConfig?.allowCustomOptions !== undefined) return Boolean(primaryFieldDef.newListConfig.allowCustomOptions);
    if (config?.allowCustomOptions !== undefined) return Boolean(config.allowCustomOptions);
    return false;
  }, [primarySubField, primaryFieldDef, config]);

  const isMultiple = config?.selectionMode === "multiple" || field?.selectionMode === "multiple";

  // Normalize single/multiple values
  // Shape: Array<{ selectedRowId, primaryValue, overrides: Record<string, any> }>
  const normalizedSelection: NewListSelectionItem[] = useMemo(() => {
    if (!value) return [];
    if (Array.isArray(value)) {
      return value.map((item) => {
        if (typeof item === "object" && item !== null) {
          return {
            selectedRowId: item.selectedRowId ?? item.id ?? item.value ?? "",
            primaryValue: item.primaryValue ?? item.label ?? "",
            overrides: item.overrides || {},
          };
        }
        return { selectedRowId: String(item), overrides: {} };
      }).filter((item) => item.selectedRowId !== "");
    }
    if (typeof value === "object" && value !== null) {
      if (value.selectedRowId !== undefined) {
        return [{
          selectedRowId: value.selectedRowId,
          primaryValue: value.primaryValue,
          overrides: value.overrides || {},
        }];
      }
      return [];
    }
    if (typeof value === "string" || typeof value === "number") {
      return [{ selectedRowId: String(value), overrides: {} }];
    }
    return [];
  }, [value]);

  // Derive dropdown options from sourceRows + any locally added custom options
  const options = useMemo(() => {
    const builtOptions: Array<{ value: string; label: string }> = sourceRows.map((row, idx) => {
      const rowId = String(row.id || row.key || `row_${idx + 1}`);
      const primaryVal = String(row[primaryColId] || row.name || row.label || rowId);

      return {
        value: rowId,
        label: primaryVal,
      };
    });

    // Merge in any custom options added locally
    localExtraOptions.forEach((extra) => {
      if (!builtOptions.some((o) => o.value === extra.value || o.label === extra.label)) {
        builtOptions.push({
          value: String(extra.value || extra.id || extra.label),
          label: extra.label || String(extra.value),
        });
      }
    });

    return builtOptions;
  }, [sourceRows, primaryColId, localExtraOptions]);

  // Handle single-select selection
  const handleSingleSelectChange = (selectedId: string) => {
    if (!selectedId) {
      onChange(isAdminDefault ? undefined : null);
      return;
    }
    const foundOpt = options.find((o) => o.value === selectedId || o.label === selectedId);
    const item: NewListSelectionItem = {
      selectedRowId: selectedId,
      primaryValue: foundOpt?.label || selectedId,
      overrides: {},
    };
    onChange(item);
  };

  // Handle multi-select add row
  const handleMultiAddRow = (selectedId: string) => {
    if (!selectedId) return;
    const exists = normalizedSelection.some((item) => String(item.selectedRowId) === String(selectedId));
    if (exists) return;

    const foundOpt = options.find((o) => o.value === selectedId || o.label === selectedId);
    const newItem: NewListSelectionItem = {
      selectedRowId: selectedId,
      primaryValue: foundOpt?.label || selectedId,
      overrides: {},
    };
    onChange([...normalizedSelection, newItem]);
  };

  // Handle removing a row in multi-select or single
  const handleRemoveRow = (idxToRemove: number) => {
    if (isMultiple) {
      onChange(normalizedSelection.filter((_, i) => i !== idxToRemove));
    } else {
      onChange(isAdminDefault ? undefined : null);
    }
  };

  // Handle column override change on selected item
  // LOCAL OVERRIDE ONLY: does not mutate sourceRows or shared composite
  const handleColumnOverrideChange = (itemIdx: number, columnId: string, newVal: any) => {
    if (isMultiple) {
      const updatedList = [...normalizedSelection];
      const target = updatedList[itemIdx];
      if (!target) return;
      updatedList[itemIdx] = {
        ...target,
        overrides: {
          ...(target.overrides || {}),
          [columnId]: newVal,
        },
      };
      onChange(updatedList);
    } else {
      const current = normalizedSelection[0] || { selectedRowId: "", overrides: {} };
      const updated: NewListSelectionItem = {
        ...current,
        overrides: {
          ...(current.overrides || {}),
          [columnId]: newVal,
        },
      };
      onChange(updated);
    }
  };

  // Helper to render an individual selected Record / Medicine Block
  const renderRecordBlock = (item: NewListSelectionItem, itemIdx: number) => {
    const sourceRow = sourceRows.find((r) => String(r.id || r.key) === String(item.selectedRowId));
    const isDeletedFromSource = !sourceRow;

    const displayPrimaryVal =
      item.primaryValue ||
      (sourceRow ? String(sourceRow[primaryColId] || sourceRow.name || sourceRow.label || item.selectedRowId) : String(item.selectedRowId));

    return (
      <div
        key={`${item.selectedRowId}_${itemIdx}`}
        className="p-3.5 bg-surface border border-line rounded-xl shadow-2xs space-y-3 hover:border-line-strong transition-colors"
      >
        {/* Block Header */}
        <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-primary-600 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-fg-soft truncate block">
                {displayPrimaryVal}
              </span>
              <span className="text-[10px] text-fg-subtle block truncate">
                {primaryColName} • ID: {String(item.selectedRowId)}
              </span>
            </div>
          </div>

          {!disabled && (
            <button
              type="button"
              onClick={() => handleRemoveRow(itemIdx)}
              className="p-1 text-fg-subtle hover:text-danger-fg-600 rounded-md hover:bg-danger-50 cursor-pointer transition-colors shrink-0"
              title="Remove selection"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Graceful Deleted Fallback Banner */}
        {isDeletedFromSource && (
          <div className="p-2 bg-warning-50 border border-warning-200 rounded-lg text-xs text-warning-fg-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-warning-fg-600 shrink-0" />
            <div className="text-[11px] leading-tight">
              <span className="font-semibold">Source row no longer exists in group.</span>
              <span className="text-warning-fg-700 block text-[10px]">
                Preserving local saved record overrides.
              </span>
            </div>
          </div>
        )}

        {/* Associated Columns Render */}
        <div className="grid grid-cols-2 gap-2.5">
          {compositeColumns.map((col) => {
            const colCfg = columnConfigs.find((c) => c.columnId === col.id) || {
              columnId: col.id,
              isPrimary: col.id === primaryColId,
              isDisable: false,
              isEditable: col.id !== primaryColId,
            };

            const isPrimary = Boolean(colCfg.isPrimary);
            const isColEditable = Boolean(colCfg.isEditable);

            // Value resolution: local override layered on top of source row
            const baseRowVal = sourceRow ? sourceRow[col.id] : "";
            const overrideVal = item.overrides?.[col.id];
            const hasOverride = overrideVal !== undefined && overrideVal !== baseRowVal;
            const currentVal = overrideVal !== undefined ? overrideVal : (baseRowVal ?? "");

            return (
              <div key={col.id} className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-fg-tertiary uppercase tracking-wider flex items-center gap-1 truncate">
                    <span className="truncate">{col.name}</span>
                    {isPrimary && (
                      <span className="text-[9px] bg-primary-50 text-primary-fg-700 px-1 py-0.2 rounded font-normal lowercase shrink-0">
                        primary
                      </span>
                    )}
                  </label>
                  {hasOverride && isColEditable && (
                    <span className="text-[9px] text-success-fg-600 font-semibold flex items-center gap-0.5 shrink-0" title="Custom override for this record">
                      <Edit3 className="w-2.5 h-2.5" /> Overridden
                    </span>
                  )}
                </div>

                {!isColEditable || disabled ? (
                  // Read-Only Display
                  <div className="px-2.5 py-1.5 bg-surface-muted/90 border border-line rounded-lg text-xs text-fg-tertiary font-medium select-none truncate min-h-[30px] flex items-center shadow-2xs">
                    {currentVal !== undefined && currentVal !== "" 
                      ? (Array.isArray(currentVal) ? currentVal.join(", ") : String(currentVal)) 
                      : <span className="text-fg-subtle italic font-normal">—</span>}
                  </div>
                ) : (
                  // Editable Field (Stored as local override)
                  <FieldInputRenderer
                    subField={col}
                    value={currentVal}
                    disabled={disabled}
                    onChange={(val) => handleColumnOverrideChange(itemIdx, col.id, val)}
                    isSubField={true}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const isTableView =
    sourceCompositeDef?.compositeDisplayMode === "table" ||
    field?.compositeDisplayMode === "table" ||
    sourceCompositeDef?.inputType === "table" ||
    (!sourceCompositeDef?.compositeDisplayMode && sourceCompositeDef?.inputType !== "group" && sourceCompositeDef?.inputType !== "group_repeatable");

  const renderTableView = (items: NewListSelectionItem[]) => {
    return (
      <div className="border border-line rounded-xl overflow-hidden bg-surface shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle/80 border-b border-line">
                <th className="w-8 px-2.5 py-2 text-[10px] font-bold text-fg-subtle uppercase tracking-wider text-center">
                  #
                </th>
                {compositeColumns.map((col) => {
                  const colCfg = columnConfigs.find((c) => c.columnId === col.id);
                  const isPrimary = colCfg?.isPrimary ?? (col.id === primaryColId);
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
                {!disabled && (
                  <th className="w-10 px-2 py-2 text-center text-[10px] font-bold text-fg-subtle uppercase tracking-wider">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {items.map((item, itemIdx) => {
                const sourceRow = sourceRows.find((r) => String(r.id || r.key) === String(item.selectedRowId));
                const displayPrimaryVal =
                  item.primaryValue ||
                  (sourceRow ? String(sourceRow[primaryColId] || sourceRow.name || sourceRow.label || item.selectedRowId) : String(item.selectedRowId));

                return (
                  <tr key={`${item.selectedRowId}_${itemIdx}`} className="hover:bg-surface-subtle/50 transition-colors">
                    <td className="px-2.5 py-2 text-center text-[10px] font-bold text-fg-subtle bg-surface-subtle/30">
                      {itemIdx + 1}
                    </td>
                    {compositeColumns.map((col) => {
                      const colCfg = columnConfigs.find((c) => c.columnId === col.id) || {
                        columnId: col.id,
                        isPrimary: col.id === primaryColId,
                        isDisable: false,
                        isEditable: col.id !== primaryColId,
                      };
                      const isPrimary = Boolean(colCfg.isPrimary);
                      const isColEditable = Boolean(colCfg.isEditable);

                      const baseRowVal = sourceRow ? sourceRow[col.id] : "";
                      const overrideVal = item.overrides?.[col.id];
                      const currentVal = overrideVal !== undefined ? overrideVal : (isPrimary ? displayPrimaryVal : (baseRowVal ?? ""));

                      return (
                        <td key={col.id} className="px-2.5 py-1.5 min-w-[130px]">
                          {!isColEditable || disabled ? (
                            <div className="px-2.5 py-1.5 bg-surface-subtle/80 border border-line/80 rounded-lg text-xs text-fg-secondary font-medium truncate min-h-[30px] flex items-center">
                              {currentVal !== undefined && currentVal !== ""
                                ? (Array.isArray(currentVal) ? currentVal.join(", ") : String(currentVal))
                                : <span className="text-fg-subtle italic font-normal">—</span>}
                            </div>
                          ) : (
                            <FieldInputRenderer
                              subField={col}
                              value={currentVal}
                              disabled={disabled}
                              onChange={(val) => handleColumnOverrideChange(itemIdx, col.id, val)}
                              isSubField={true}
                            />
                          )}
                        </td>
                      );
                    })}
                    {!disabled && (
                      <td className="px-2 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(itemIdx)}
                          className="p-1 text-fg-subtle hover:text-danger-fg-600 rounded-md hover:bg-danger-50 cursor-pointer transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // If no source group field is configured
  if (!sourceCompositeKey) {
    return (
      <div className="p-3 bg-surface-subtle border border-line rounded-lg text-xs text-fg-muted italic">
        {isAdminDefault ? "No group field linked yet." : "Please configure a source group field in admin."}
      </div>
    );
  }

  // ── MULTI-SELECT OPTION LIST ──
  if (isMultiple) {
    return (
      <div className="space-y-3">
        {/* Dropdown to Pick and Add Row Blocks */}
        {!disabled && (
          <div>
            <AdminSelect
              value=""
              disabled={disabled}
              onChange={(val) => {
                if (val) handleMultiAddRow(val);
              }}
              placeholder={`+ Select ${label} (${primaryColName}) to add...`}
              options={[
                { value: "", label: `— Choose ${label} (${primaryColName}) —` },
                ...options
                  .filter((opt) => !normalizedSelection.some((item) => String(item.selectedRowId) === String(opt.value)))
                  .map((opt) => ({
                    value: opt.value,
                    label: opt.label,
                  })),
              ]}
              size="sm"
              triggerClassName={borderClass}
              allowSearch={inheritedAllowSearch}
              allowCustomOptions={inheritedAllowCustom}
              onAddOption={inheritedAllowCustom ? (newVal) => {
                handleAddLocalOption(newVal);
                handleMultiAddRow(newVal);
              } : undefined}
            />
          </div>
        )}

        {/* Selected Record Items List (Table View or Card View) */}
        {normalizedSelection.length === 0 ? (
          <div className="p-4 border border-dashed border-line rounded-xl bg-surface-subtle/50 text-center">
            <p className="text-xs text-fg-subtle font-medium">
              {isAdminDefault
                ? "No default items selected."
                : `No ${label.toLowerCase()} selected. Pick an option above to populate associated columns.`}
            </p>
          </div>
        ) : isTableView ? (
          renderTableView(normalizedSelection)
        ) : (
          <div className="space-y-2.5">
            {normalizedSelection.map((item, idx) => renderRecordBlock(item, idx))}
          </div>
        )}
      </div>
    );
  }

  // ── SINGLE-SELECT OPTION LIST ──
  const singleSelected = normalizedSelection[0];

  return (
    <div className="space-y-3">
      {/* Dropdown Selector */}
      <AdminSelect
        value={singleSelected ? String(singleSelected.selectedRowId) : ""}
        disabled={disabled}
        onChange={(val) => handleSingleSelectChange(val)}
        placeholder={isAdminDefault ? "— No Default (Empty) —" : `Select ${label} (${primaryColName})...`}
        options={[
          { value: "", label: "— Clear Selection —" },
          ...options.map((opt) => ({
            value: opt.value,
            label: opt.label,
          })),
        ]}
        size="sm"
        triggerClassName={borderClass}
        allowSearch={inheritedAllowSearch}
        allowCustomOptions={inheritedAllowCustom}
        onAddOption={inheritedAllowCustom ? (newVal) => {
          handleAddLocalOption(newVal);
          handleSingleSelectChange(newVal);
        } : undefined}
      />

      {/* Populated Associated Column Block / Table */}
      {singleSelected && singleSelected.selectedRowId && (
        isTableView ? renderTableView([singleSelected]) : renderRecordBlock(singleSelected, 0)
      )}
    </div>
  );
}

export function FieldInputRenderer({
  field,
  parentField,
  subField,
  value,
  onChange,
  mode = "runtime",
  disabled = false,
  isSubField = false,
  recordData,
  rowValues,
  drivingFilter,
}: FieldInputRendererProps) {
  const { getAllFields, updateCustomField } = useFieldRegistry();
  const bindCtx = useContext(FieldBindContext);
  const childBind = (id: string) => bindCtx?.bind[id];

  // Resolve effective metadata
  const rawType = subField?.inputType || field?.inputType || "text";
  let effectiveType: FieldInputType = (rawType === "group_repeatable" ? "list_open" : rawType) as FieldInputType;

  // If this is a composite / group field, respect compositeDisplayMode setting:
  if (!isSubField) {
    if (field?.compositeDisplayMode === "table" || rawType === "table") {
      effectiveType = "table";
    } else if (field?.compositeDisplayMode === "group") {
      effectiveType = "group_repeatable";
    }
  }

  const optionOverride = subField ? bindCtx?.options?.[`${parentField?.key}.${subField.id}`] : bindCtx?.options?.[field?.key || ""];
  const rawOptionsList: any[] = optionOverride || subField?.options || field?.options || [];
  const effectiveOptions: FieldOption[] = rawOptionsList.map((opt: any, idx: number) =>
    typeof opt === "string"
      ? { id: idx + 1, label: opt, value: opt }
      : { id: opt?.id ?? idx + 1, label: opt?.label ?? String(opt?.value ?? ""), value: String(opt?.value ?? opt?.label ?? "") }
  );
  const effectiveListBindConfig = subField?.listBindConfig || field?.listBindConfig;
  const effectiveListConfig = field?.listConfig;
  const { options: dynamicOptions } = useDynamicListOptions(effectiveListBindConfig, effectiveOptions, recordData, effectiveListConfig);
  const effectiveCrmConfig: CrmBindConfig | undefined = subField?.crmBindConfig || field?.crmBindConfig;
  const label: string = subField?.name || field?.label || "Field";
  const effectivePlaceholder: string =
    subField?.placeholder ||
    field?.placeholder ||
    (mode === "admin_default" ? "Set default value..." : getSuggestedPlaceholderForType(effectiveType, label));

  // Mode-based styling tokens
  const isAdminDefault = mode === "admin_default";
  const borderClass = isAdminDefault
    ? "border-primary-300/80 bg-primary-50/20 focus:border-primary-500"
    : "border-line bg-surface focus:border-primary-500";

  // Helper to sync newly typed/added custom option to the underlying Basic List field
  const handleSyncNewOptionToBasicList = (newVal: string, sf?: SubFieldConfig, f?: Partial<FieldDefinition>) => {
    if (!newVal || !newVal.trim()) return;
    const cleanVal = newVal.trim();
    const targetModule = (f?.module || "client") as FieldModule;
    const allFields = getAllFields(targetModule);
    const matchedField = allFields.find((regF) =>
      (sf && (
        regF.key === sf.id ||
        sf.id.startsWith(`col_${regF.key}_`) ||
        sf.id.startsWith(`col_${regF.key}__`) ||
        (sf.name && regF.label.toLowerCase() === sf.name.toLowerCase())
      )) ||
      (f && regF.key === f.key)
    );

    if (matchedField) {
      const exists = (matchedField.options || []).some(
        (o) => o.label.toLowerCase() === cleanVal.toLowerCase() || String(o.value).toLowerCase() === cleanVal.toLowerCase()
      );
      if (!exists) {
        const newOpt: FieldOption = {
          id: Date.now() + Math.floor(Math.random() * 1000),
          label: cleanVal,
          value: cleanVal,
          index: (matchedField.options?.length || 0) + 1,
        };
        const updatedOptions = [...(matchedField.options || []), newOpt];
        updateCustomField(matchedField.module, matchedField.id, {
          options: updatedOptions,
        });
      }
    }
  };

  // Resolve effective driving filter if not explicitly provided
  let effectiveDrivingFilter = drivingFilter;
  if (!effectiveDrivingFilter && parentField?.groupBindingConfig?.enabled) {
    const binding = parentField.groupBindingConfig;
    const isSec =
      subField?.id === binding.secondarySubFieldId ||
      subField?.name?.toLowerCase() === binding.secondarySubFieldId.toLowerCase() ||
      (subField?.name?.toLowerCase().includes("stage") && Boolean(binding.primarySubFieldId));
    if (isSec) {
      const row = rowValues || recordData || {};
      let val = row[binding.primarySubFieldId];
      if (val === undefined && parentField.tableColumns) {
        const primCol = parentField.tableColumns.find(
          (c) => c.id === binding.primarySubFieldId || c.name.toLowerCase() === binding.primarySubFieldId.toLowerCase()
        );
        if (primCol) val = row[primCol.id];
      }
      effectiveDrivingFilter = {
        isDependent: true,
        drivingValue: val,
      };
    }
  }

  // Smart fallback: if this is a stages crm_bind subfield and row has a process value
  if (!effectiveDrivingFilter && subField?.name?.toLowerCase().includes("stage")) {
    const row = rowValues || recordData || {};
    const procKey = Object.keys(row).find((k) => k.toLowerCase().includes("process"));
    if (procKey && row[procKey]) {
      effectiveDrivingFilter = {
        isDependent: true,
        drivingValue: row[procKey],
      };
    }
  }

  // Code search sub-fields: the existing ICD and CPT pickers
  if (rawType === "icd_code" || rawType === "cpt_code") {
    const region = (recordData?.["@region"] || bindCtx?.visibility?.["@region"]) === "IN" ? "IN" : "US";
    return rawType === "icd_code"
      ? <ICDCodeInput value={String(value ?? "")} region={region} disabled={disabled} placeholder={effectivePlaceholder} onChange={(c) => onChange(c)} />
      : <CPTCodeInput value={String(value ?? "")} disabled={disabled} placeholder={effectivePlaceholder} onChange={(c) => onChange(c)} />;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. CRM BIND
  // ─────────────────────────────────────────────────────────────
  if (effectiveType === "crm_bind") {
    return (
      <CrmBindInput
        config={effectiveCrmConfig}
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder={effectivePlaceholder}
        isAdminDefault={isAdminDefault}
        drivingFilter={effectiveDrivingFilter}
        recordData={recordData}
      />
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 1.5. NEW LIST (Manual List OR Option List with local overrides)
  // ─────────────────────────────────────────────────────────────
  if (
    effectiveType === "new_list" ||
    Boolean(field?.newListConfig) ||
    Boolean((field as any)?.advanceListId) ||
    (effectiveOptions.length > 0 && typeof effectiveOptions[0].value === "object" && effectiveOptions[0].value !== null && !Array.isArray(effectiveOptions[0].value))
  ) {
    return (
      <NewListInputRenderer
        field={field}
        subField={subField}
        value={value}
        onChange={onChange}
        mode={mode}
        disabled={disabled}
        recordData={recordData}
        isAdminDefault={isAdminDefault}
        borderClass={borderClass}
      />
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 2. LIST SELECT (Single or Multiple)
  // ─────────────────────────────────────────────────────────────
  if (effectiveType === "list_select" || effectiveType === "select" || effectiveType === "multiselect" || effectiveType === "list") {
    const isMultiple = subField?.selectionMode === "multiple" || field?.selectionMode === "multiple" || effectiveType === "multiselect";
    const allowCustom = Boolean(
      subField?.allowCustomOptions ??
      subField?.listConfig?.allowCustomOptions ??
      effectiveListConfig?.allowCustomOptions ??
      field?.allowCustomOptions
    );

    if (isMultiple) {
      return (
        <MultiSelectDropdown
          options={dynamicOptions}
          value={value}
          onChange={onChange}
          disabled={disabled}
          placeholder={effectivePlaceholder}
          isAdminDefault={isAdminDefault}
          borderClass={borderClass}
          allowSearch={subField?.allowSearch ?? effectiveListConfig?.allowSearch}
          allowCustomOptions={allowCustom}
          onAddOption={(newVal) => {
            handleSyncNewOptionToBasicList(newVal, subField, field);
          }}
        />
      );
    }

    // Single select mode
    const currentSingleVal = typeof value === "string" ? value : Array.isArray(value) && value.length > 0 ? value[0] : "";
    return (
      <AdminSelect
        value={currentSingleVal}
        disabled={disabled}
        onChange={(val) => onChange(val)}
        placeholder={isAdminDefault ? "— No Default (Empty) —" : (effectivePlaceholder || "Select an option...")}
        options={dynamicOptions.map((opt) => ({
          value: opt.value,
          label: opt.label,
        }))}
        size="sm"
        triggerClassName={borderClass}
        allowSearch={subField?.allowSearch ?? effectiveListConfig?.allowSearch}
        allowCustomOptions={allowCustom}
        onAddOption={(newVal) => {
          handleSyncNewOptionToBasicList(newVal, subField, field);
          onChange(newVal);
        }}
      />
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 3. OPEN LIST (Plain Text Tags OR Structured Sub-Fields)
  // ─────────────────────────────────────────────────────────────
  if ((effectiveType === "list_open" || effectiveType === "group_repeatable") && !isSubField) {
    const childFields: SubFieldConfig[] = resolveColumnsOrSubFields(field);
    const minEntries = typeof field?.minEntries === "number" ? field.minEntries : undefined;
    const maxEntries = typeof field?.maxEntries === "number" ? field.maxEntries : undefined;

    // Structured open list mode (cards with sub-fields - verified repeatable UI)
    let instances: Record<string, any>[] = [];
    if (Array.isArray(value)) {
      instances = value;
    } else if (typeof value === "string" && value.trim()) {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) instances = parsed;
      } catch {
        instances = [];
      }
    } else if (value && typeof value === "object" && Object.keys(value).length > 0) {
      // A single saved entry (older records stored the object itself)
      instances = [value];
    }

    const isMaxReached = maxEntries !== undefined && instances.length >= maxEntries;
    const isMinReached = minEntries !== undefined && instances.length <= minEntries;

    return (
      <div className="space-y-3">
        {instances.length === 0 ? (
          <div className="py-3 px-3.5 border border-dashed border-line rounded-md bg-surface-subtle/50 text-center">
            <p className="text-xs text-fg-subtle font-medium">
              {isAdminDefault
                ? "No default entries pre-seeded."
                : "No entries added yet."}
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {instances.map((instance, idx) => (
              <motion.div
                key={instance.id || `inst_${idx}`}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="p-3.5 bg-surface border border-line rounded-md shadow-2xs space-y-2.5 hover:border-line-strong transition-colors">
                  <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
                    <span className="text-xs font-bold text-fg-soft">
                      {label} #{idx + 1}
                    </span>
                    {!disabled && (
                      <button
                        type="button"
                        disabled={isMinReached}
                        onClick={() => {
                          if (!isMinReached) {
                            onChange(instances.filter((_, i) => i !== idx));
                          }
                        }}
                        className={`p-1 rounded transition-colors ${
                          isMinReached ? "text-fg-on-emphasis-muted cursor-not-allowed" : "text-fg-subtle hover:text-danger-fg-600 hover:bg-danger-50 cursor-pointer"
                        }`}
                        title={isMinReached ? `Minimum ${minEntries} entries required` : `Remove ${label} #${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {childFields.length === 0 ? (
                    <p className="text-xs text-fg-subtle italic">No sub-fields configured for this open list.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {childFields.filter((c) => childVisible(c, instance, bindCtx)).map((child) => (
                        <div key={child.id} className="space-y-1">
                          <label className="block text-[10px] font-semibold text-fg-muted uppercase tracking-wider">
                            {child.name} {child.required && <span className="text-danger-fg-500">*</span>}
                          </label>
                          <FieldInputRenderer
                            parentField={field}
                            subField={child}
                            value={instance[child.id] ?? (isAdminDefault ? child.defaultValue : undefined)}
                            onChange={(childVal) => {
                              const updated = [...instances];
                              let nextInst = { ...updated[idx], [child.id]: childVal };
                              const binding = field?.groupBindingConfig;
                              if (binding?.enabled && (child.id === binding.primarySubFieldId || child.name.toLowerCase().includes("process"))) {
                                const secId = binding.secondarySubFieldId || childFields.find((c) => c.name.toLowerCase().includes("stage"))?.id;
                                if (secId && nextInst[secId]) {
                                  nextInst[secId] = "";
                                }
                              }
                              updated[idx] = nextInst;
                              onChange(updated);
                            }}
                            mode={mode}
                            disabled={disabled || child.alwaysReadOnly === true}
                            isSubField={true}
                            recordData={{ ...recordData, ...instance }}
                            rowValues={instance}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}

        {!disabled && (
          <div className="flex items-center justify-between pt-1">
            <div className="text-[10px] text-fg-subtle font-medium">
              {minEntries !== undefined || maxEntries !== undefined ? (
                <span>
                  Entries: {instances.length} {maxEntries !== undefined ? `/ ${maxEntries}` : ""} {minEntries !== undefined ? `(Min: ${minEntries})` : ""}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              disabled={isMaxReached}
              onClick={() => {
                if (isMaxReached) return;
                const newInstance: Record<string, any> = {
                  id: `inst_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                };
                childFields.forEach((c) => {
                  newInstance[c.id] = c.defaultValue ?? "";
                });
                onChange([...instances, newInstance]);
              }}
              className={`text-xs font-semibold flex items-center gap-1 bg-transparent p-0 transition-colors ${
                isMaxReached ? "text-fg-subtle cursor-not-allowed opacity-50" : "text-fg-muted hover:text-fg-soft cursor-pointer"
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAdminDefault && instances.length === 0 ? "Pre-seed a Default Row" : isMaxReached ? `Max Reached (${maxEntries})` : "Add Row"}</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 4. GROUP / TABLE (Table View / Matrix / Grid with Typed Columns)
  // ─────────────────────────────────────────────────────────────
  if ((effectiveType === "table" || (effectiveType === "group" && field?.compositeDisplayMode === "table")) && !isSubField) {
    return (
      <TableInputRenderer
        field={field}
        value={value}
        onChange={onChange}
        mode={mode}
        disabled={disabled}
        recordData={recordData}
        isAdminDefault={isAdminDefault}
      />
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 5. GROUP (Single Instance Key-Value Grid)
  // ─────────────────────────────────────────────────────────────
  if (effectiveType === "group" && !isSubField) {
    const childFields: SubFieldConfig[] = resolveColumnsOrSubFields(field);
    const groupData: Record<string, any> = (value && typeof value === "object" && !Array.isArray(value)) ? value : {};

    if (field?.key === "responsible_parties_group") {
      const activeTab: "guarantor" | "related" = groupData._tab === "related" ? "related" : "guarantor";
      const isCustomGuarantor = Boolean(groupData.isCustomGuarantor || groupData.guarantor_name);
      return (
        <div className="p-3.5 rounded-md border border-line bg-surface shadow-2xs space-y-3">
          <div className="flex items-center gap-1 border-b border-line-subtle pb-2">
            <button
              type="button"
              onClick={() => onChange({ ...groupData, _tab: "guarantor" })}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === "guarantor"
                  ? "bg-primary-50 text-primary-fg-700 border border-primary-200"
                  : "text-fg-muted hover:text-fg-soft hover:bg-surface-subtle"
              }`}
            >
              Financial Guarantor
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...groupData, _tab: "related" })}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === "related"
                  ? "bg-primary-50 text-primary-fg-700 border border-primary-200"
                  : "text-fg-muted hover:text-fg-soft hover:bg-surface-subtle"
              }`}
            >
              Related Persons
            </button>
          </div>

          {activeTab === "guarantor" ? (
            !isCustomGuarantor ? (
              <div className="flex items-center justify-between gap-3 p-3 rounded-md border border-line-subtle bg-surface-subtle/60">
                <span className="text-xs font-medium text-fg-secondary">
                  Patient is their own financial guarantor
                </span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => onChange({ ...groupData, isCustomGuarantor: true, _tab: "guarantor" })}
                    className="px-3 py-1.5 rounded-md bg-surface border border-line-strong text-xs font-semibold text-fg-soft hover:bg-surface-subtle transition-colors cursor-pointer shrink-0"
                  >
                    Set Guarantor
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-fg-tertiary">Guarantor Details</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...groupData,
                          isCustomGuarantor: false,
                          guarantor_name: "",
                          guarantor_relationship: "",
                          guarantor_gender: "",
                          guarantor_dob: "",
                          guarantor_phone: "",
                          guarantor_email: "",
                          guarantor_address: "",
                        })
                      }
                      className="text-[11px] font-semibold text-primary-fg-600 hover:underline cursor-pointer"
                    >
                      Patient is own guarantor
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {childFields.map((child) => {
                    const spanFull = (child as any).fullWidth === true;
                    return (
                      <div key={child.id} className={`space-y-1 ${spanFull ? "col-span-2" : ""}`}>
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-fg-tertiary">
                          {child.name}
                        </label>
                        <FieldInputRenderer
                          parentField={field}
                          subField={child}
                          value={groupData[child.id] ?? ""}
                          onChange={(childVal) => onChange({ ...groupData, [child.id]: childVal })}
                          mode={mode}
                          disabled={disabled}
                          isSubField={true}
                          recordData={{ ...recordData, ...groupData }}
                          rowValues={groupData}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          ) : (
            <div className="py-4 px-3 rounded-md border border-dashed border-line bg-surface-subtle/40 text-center">
              <p className="text-xs text-fg-subtle">No related persons added.</p>
            </div>
          )}
        </div>
      );
    }

    if (field?.key === "insurance_providers_group") {
      const activeTab: "active" | "archived" = groupData._tab === "archived" ? "archived" : "active";
      const listKey = activeTab === "active" ? "activeInsurances" : "archivedInsurances";
      const rawList: Record<string, any>[] = Array.isArray(groupData[listKey])
        ? groupData[listKey]
        : activeTab === "active"
        ? [{ id: "ins_1", status: "Active" }]
        : [];

      const updateEntry = (idx: number, key: string, val: any) => {
        const next = [...rawList];
        next[idx] = { ...next[idx], [key]: val };
        onChange({ ...groupData, [listKey]: next });
      };

      const addEntry = () => {
        onChange({
          ...groupData,
          [listKey]: [...rawList, { id: `ins_${Date.now()}`, status: activeTab === "active" ? "Active" : "Archived" }],
        });
      };

      return (
        <div className="p-3.5 rounded-md border border-line bg-surface shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onChange({ ...groupData, _tab: "active" })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activeTab === "active"
                    ? "bg-primary-50 text-primary-fg-700 border border-primary-200"
                    : "text-fg-muted hover:text-fg-soft hover:bg-surface-subtle"
                }`}
              >
                Active Insurances
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...groupData, _tab: "archived" })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activeTab === "archived"
                    ? "bg-primary-50 text-primary-fg-700 border border-primary-200"
                    : "text-fg-muted hover:text-fg-soft hover:bg-surface-subtle"
                }`}
              >
                Archived Insurances
              </button>
            </div>
            {!disabled && (
              <button
                type="button"
                onClick={addEntry}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-line-strong bg-surface-subtle hover:bg-surface-muted text-[11px] font-semibold text-fg-secondary cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Add Insurance
              </button>
            )}
          </div>

          {rawList.length === 0 ? (
            <div className="py-4 px-3 rounded-md border border-dashed border-line bg-surface-subtle/40 text-center">
              <p className="text-xs text-fg-subtle">
                {activeTab === "active" ? "No active insurances." : "No archived insurances."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {rawList.map((entry, idx) => (
                <div key={entry.id || idx} className="p-3 rounded-md border border-line-subtle bg-surface-subtle/30 space-y-2.5">
                  <div className="grid grid-cols-2 gap-3">
                    {childFields.map((child) => (
                      <div key={child.id} className="space-y-1">
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-fg-tertiary">
                          {child.name}
                        </label>
                        <FieldInputRenderer
                          parentField={field}
                          subField={child}
                          value={entry[child.id] ?? ""}
                          onChange={(childVal) => updateEntry(idx, child.id, childVal)}
                          mode={mode}
                          disabled={disabled}
                          isSubField={true}
                          recordData={{ ...recordData, ...entry }}
                          rowValues={entry}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className={`p-3.5 rounded-md border space-y-3 ${isAdminDefault ? "bg-primary-50/20 border-primary-200" : "bg-surface border-line shadow-2xs"}`}>
        {isAdminDefault && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary-fg-700 pb-1 border-b border-primary-100">
            <Layers className="w-3.5 h-3.5" />
            <span>Group Sub-Field Default Values</span>
          </div>
        )}

        <div className={`grid ${GRID_COLS[Math.min(field?.groupColumns || 2, bindCtx?.maxColumns || 4)] || "grid-cols-2"} gap-3`}>
          {childFields.filter((c) => childVisible(c, groupData, bindCtx)).map((child) => {
            const bi = childBind(child.id);
            const isNestedTable =
              (child.inputType as string) === "table" ||
              ((child as any).compositeDisplayMode === "table" && Array.isArray((child as any).subFields) && (child as any).subFields.length > 0);
            const isNestedGroup =
              !isNestedTable &&
              (child.inputType as string) === "group" &&
              Array.isArray((child as any).subFields) &&
              (child as any).subFields.length > 0;
            const spanFull = isNestedTable || isNestedGroup || (child as any).fullWidth === true || child.id === "discount_applied" || child.inputType === "textarea" || /address/i.test(child.name);
            return (
              <React.Fragment key={child.id}>
                {bindCtx?.renderBeforeSubField?.(child.id)}
                <div className={`space-y-1 ${spanFull ? "col-span-full" : ""}`}>
                <label className="flex items-baseline justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-fg-tertiary">
                  <span>{child.name} {(child.required || child.requiredAt) && <span className="text-danger-fg-500">*</span>}</span>
                  {bi?.label && (
                    <button type="button" onClick={bi.onOpen} disabled={!bi.onOpen} data-testid={`bind-label-${child.id}`}
                      className="text-[10px] font-medium normal-case tracking-normal text-fg-subtle enabled:hover:text-primary-fg-600 enabled:hover:underline enabled:cursor-pointer">
                      {bi.label}
                    </button>
                  )}
                </label>
                {isNestedTable ? (
                  <TableInputRenderer
                    field={{
                      ...(field as any),
                      key: child.id,
                      label: child.name,
                      inputType: "group",
                      compositeDisplayMode: "table",
                      subFields: (child as any).subFields || [],
                    }}
                    value={groupData[child.id] ?? (isAdminDefault ? child.defaultValue : undefined)}
                    onChange={(childVal) => {
                      onChange({ ...groupData, [child.id]: childVal });
                    }}
                    mode={mode}
                    disabled={disabled}
                    recordData={{ ...recordData, ...groupData }}
                    isAdminDefault={isAdminDefault}
                  />
                ) : isNestedGroup ? (
                  <div className="p-3 rounded-md border border-line bg-surface-subtle/50 grid grid-cols-2 gap-3">
                    {((child as any).subFields as SubFieldConfig[]).map((sub) => {
                      const subObj =
                        groupData[child.id] && typeof groupData[child.id] === "object" && !Array.isArray(groupData[child.id])
                          ? groupData[child.id]
                          : {};
                      return (
                        <div key={sub.id} className="space-y-1">
                          <label className="block text-[10px] font-semibold uppercase tracking-wide text-fg-muted">
                            {sub.name}
                          </label>
                          <FieldInputRenderer
                            parentField={field}
                            subField={sub}
                            value={subObj[sub.id] ?? (isAdminDefault ? sub.defaultValue : undefined)}
                            onChange={(subVal) => {
                              onChange({
                                ...groupData,
                                [child.id]: { ...subObj, [sub.id]: subVal },
                              });
                            }}
                            mode={mode}
                            disabled={disabled}
                            isSubField={true}
                            recordData={{ ...recordData, ...groupData, ...subObj }}
                            rowValues={subObj}
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <FieldInputRenderer
                    parentField={field}
                    subField={child}
                    disabled={disabled || child.alwaysReadOnly === true || bi?.readOnly === true}
                    value={groupData[child.id] ?? (isAdminDefault ? child.defaultValue : undefined)}
                    onChange={(childVal) => {
                      let nextGroup = { ...groupData, [child.id]: childVal };
                      const binding = field?.groupBindingConfig;
                      if (binding?.enabled && (child.id === binding.primarySubFieldId || child.name.toLowerCase().includes("process"))) {
                        const secId = binding.secondarySubFieldId || childFields.find((c) => c.name.toLowerCase().includes("stage"))?.id;
                        if (secId && nextGroup[secId]) {
                          nextGroup[secId] = "";
                        }
                      }
                      onChange(nextGroup);
                    }}
                    mode={mode}
                    isSubField={true}
                    recordData={{ ...recordData, ...groupData }}
                    rowValues={groupData}
                  />
                )}
              </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 7. PRIMITIVES (Text, Number, Money, Date, Yes/No, etc.)
  // ─────────────────────────────────────────────────────────────
  // Rich text — full toolbar editor
  if (effectiveType === "richtext") {
    return (
      <RichTextEditor
        value={typeof value === "string" ? value : ""}
        onChange={onChange}
        placeholder={effectivePlaceholder}
        disabled={disabled}
        isAdminDefault={isAdminDefault}
        minRows={isAdminDefault ? 2 : 4}
      />
    );
  }

  // Plain textarea (long text / multi-line)
  if (effectiveType === "textarea") {
    return (
      <textarea
        rows={isAdminDefault ? 2 : 3}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={effectivePlaceholder}
        className={`w-full px-3 py-1.5 border rounded-lg text-xs font-medium text-fg-soft outline-none focus:ring-1 focus:ring-primary-500 transition-all ${borderClass}`}
      />
    );
  }

  if (effectiveType === "yes_no") {
    const isYes = value === true || value === "yes" || value === "true";
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(true)}
          className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
            isYes ? "bg-success-500 text-fg-on-emphasis border-success-600" : "bg-surface text-fg-secondary border-line hover:bg-surface-subtle"
          }`}
        >
          Yes
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(false)}
          className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
            value !== undefined && !isYes ? "bg-emphasis-muted text-fg-on-emphasis border-emphasis-soft" : "bg-surface text-fg-secondary border-line hover:bg-surface-subtle"
          }`}
        >
          No
        </button>
      </div>
    );
  }

  if (effectiveType === "number") {
    const numConfig = subField?.numberConfig || field?.numberConfig;
    const min = numConfig?.min;
    const max = numConfig?.max;

    const numVal = typeof value === "number" ? value : (value !== "" && value !== undefined && value !== null && !isNaN(Number(value)) ? Number(value) : undefined);
    const isOutOfRange = numVal !== undefined && ((min !== undefined && numVal < min) || (max !== undefined && numVal > max));

    const handleNumberChange = (raw: string) => {
      if (raw === "") {
        onChange("");
        return;
      }
      const parsed = Number(raw);
      if (isNaN(parsed)) {
        onChange(raw);
        return;
      }
      // If max is set and user entered value exceeding max, clamp it directly
      if (max !== undefined && parsed > max) {
        onChange(max);
        return;
      }
      onChange(parsed);
    };

    const handleNumberBlur = () => {
      if (numVal !== undefined) {
        if (min !== undefined && numVal < min) {
          onChange(min);
        } else if (max !== undefined && numVal > max) {
          onChange(max);
        }
      }
    };

    return (
      <div className="space-y-1">
        <input
          type="number"
          value={typeof value === "number" ? value : value ?? ""}
          disabled={disabled}
          min={min}
          max={max}
          onChange={(e) => handleNumberChange(e.target.value)}
          onBlur={handleNumberBlur}
          placeholder={effectivePlaceholder || (min !== undefined && max !== undefined ? `${min} - ${max}` : "Enter number")}
          className={`w-full px-3 py-1.5 border rounded-lg text-xs font-medium text-fg-soft outline-none focus:ring-1 transition-all ${
            isOutOfRange
              ? "border-danger-500 bg-danger-50/20 focus:border-danger-500 focus:ring-danger-500"
              : `focus:ring-primary-500 ${borderClass}`
          }`}
        />
        {isOutOfRange && (
          <p className="text-[10px] text-danger-fg-500 font-semibold">
            {`⚠️ Value must be between ${min ?? "–"} and ${max ?? "–"} (Current: ${numVal})`}
          </p>
        )}
      </div>
    );
  }

  if (effectiveType === "money") {
    const currencyCode = subField?.currency || field?.currency || "INR";
    const currencySym = CURRENCY_SYMBOLS[currencyCode] || currencyCode || "₹";
    return (
      <div className="relative flex items-center">
        <span className="text-xs font-semibold text-fg-muted absolute left-2.5 pointer-events-none select-none">
          {currencySym}
        </span>
        <input
          type="number"
          value={value ?? ""}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
          placeholder={effectivePlaceholder}
          className={`w-full pl-7 pr-3 py-1.5 border rounded-lg text-xs font-medium text-fg-soft outline-none focus:ring-1 focus:ring-primary-500 ${borderClass}`}
        />
      </div>
    );
  }

  if (effectiveType === "date" || effectiveType === "date_time" || effectiveType === "time") {
    const isTimeOnly = effectiveType === "time" || field?.dateConfig?.capture === "time" || subField?.dateConfig?.capture === "time" || (field as any)?.dateTimeCapture === "time";
    const isDateOnly = effectiveType === "date" || field?.dateConfig?.capture === "date" || subField?.dateConfig?.capture === "date" || (field as any)?.dateTimeCapture === "date";
    const minDate = field?.dateConfig?.minDate || subField?.dateConfig?.minDate;
    const maxDate = field?.dateConfig?.maxDate || subField?.dateConfig?.maxDate;
    const inputHtmlType = isTimeOnly ? "time" : isDateOnly ? "date" : "datetime-local";

    return (
      <div className="space-y-1.5">
        <div className="relative flex items-center">
          {isTimeOnly ? (
            <Clock className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 pointer-events-none" />
          ) : (
            <Calendar className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 pointer-events-none" />
          )}
          <input
            type={inputHtmlType}
            value={typeof value === "string" ? value : ""}
            disabled={disabled}
            min={minDate}
            max={maxDate}
            onChange={(e) => onChange(e.target.value)}
            placeholder={effectivePlaceholder}
            className={`w-full pl-8 pr-3 py-1.5 border rounded-lg text-xs font-medium text-fg-soft outline-none focus:ring-1 focus:ring-primary-500 ${borderClass}`}
          />
        </div>
      </div>
    );
  }

  if (effectiveType === "link" || effectiveType === "whatsapp_link") {
    return (
      <div className="relative flex items-center">
        <Link2 className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 pointer-events-none" />
        <input
          type="url"
          value={value ?? ""}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={effectivePlaceholder || "https://..."}
          className={`w-full pl-7 pr-3 py-1.5 border rounded-lg text-xs font-medium text-fg-soft outline-none focus:ring-1 focus:ring-primary-500 ${borderClass}`}
        />
      </div>
    );
  }

  if (effectiveType === "email") {
    return (
      <div className="relative flex items-center">
        <Mail className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 pointer-events-none" />
        <input
          type="email"
          value={value ?? ""}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={effectivePlaceholder || "email@example.com"}
          className={`w-full pl-7 pr-3 py-1.5 border rounded-lg text-xs font-medium text-fg-soft outline-none focus:ring-1 focus:ring-primary-500 ${borderClass}`}
        />
      </div>
    );
  }

  if (effectiveType === "tel") {
    const effectivePhoneConfig = subField?.phoneConfig || field?.phoneConfig;
    return (
      <PhoneInputRenderer
        config={effectivePhoneConfig}
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder={effectivePlaceholder}
        isAdminDefault={isAdminDefault}
        borderClass={borderClass}
      />
    );
  }

  if (effectiveType === "rating") {
    const maxRating = Number(subField?.maxRating || field?.maxRating) || 5;
    return (
      <RatingInput
        maxRating={maxRating}
        value={value}
        onChange={onChange}
        disabled={disabled}
        isAdminDefault={isAdminDefault}
        size={isSubField ? "sm" : "md"}
      />
    );
  }

  if ((effectiveType as string) === "chart") {
    return <ChartAnnotator value={value} onChange={(v) => onChange(v as any)} label={label} disabled={disabled} chartConfig={field?.chartConfig} />;
  }

  if (effectiveType === "file") {
    const mediaConfig = subField?.mediaConfig || field?.mediaConfig;
    const formats = mediaConfig?.acceptedFormats && mediaConfig.acceptedFormats.length > 0
      ? mediaConfig.acceptedFormats.join(", ")
      : "PDF, DOCX, JPG, PNG";
    const maxMB = mediaConfig?.maxFileSizeMB || 10;
    const isMultiple = mediaConfig?.allowMultiple;

    return (
      <div className={`p-2.5 border-2 border-dashed rounded-xl text-center transition-all ${borderClass}`}>
        <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-fg-secondary">
          <Paperclip className="w-3.5 h-3.5 text-fg-subtle" />
          <span>{value ? String(value) : (isAdminDefault ? "— Default Attachment Upload —" : (effectivePlaceholder || "Upload file or attachment"))}</span>
        </div>
        <p className="text-[10px] text-fg-subtle mt-0.5">
          {formats} (Max {maxMB}MB{isMultiple ? ", Multiple files" : ""})
        </p>
      </div>
    );
  }

  if (effectiveType === "user") {
    return (
      <UserInputRenderer
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder={effectivePlaceholder}
        isAdminDefault={isAdminDefault}
        borderClass={borderClass}
      />
    );
  }

  // Fallback: standard Text input
  return (
    <input
      type="text"
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      placeholder={effectivePlaceholder}
      className={`w-full px-3 py-1.5 border rounded-lg text-xs font-medium text-fg-soft outline-none focus:ring-1 focus:ring-primary-500 transition-all ${borderClass}`}
    />
  );
}

// ─── User / Member Dedicated Input Helper ────────────────────────────────────
function UserInputRenderer({
  value,
  onChange,
  disabled,
  placeholder,
  isAdminDefault,
  borderClass,
}: {
  value: any;
  onChange: (val: any) => void;
  disabled?: boolean;
  placeholder?: string;
  isAdminDefault?: boolean;
  borderClass?: string;
}) {
  const [teamMembers, setTeamMembers] = useState<any[]>(() => {
    try {
      return getStoredTeamMembers();
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const handleUpdate = () => {
      try {
        setTeamMembers(getStoredTeamMembers());
      } catch {}
    };
    window.addEventListener(TEAM_STORE_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(TEAM_STORE_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const selectedIds: string[] = Array.isArray(value)
    ? value.map((v: any) => String(v))
    : value !== undefined && value !== null && value !== ""
    ? [String(value)]
    : [];

  const handleToggle = (id: string | number) => {
    if (disabled) return;
    const strId = String(id);
    if (selectedIds.includes(strId)) {
      onChange(selectedIds.filter((item) => item !== strId));
    } else {
      onChange([...selectedIds, strId]);
    }
  };

  const selectedMembers = teamMembers.filter((m) => selectedIds.includes(String(m.id)));

  return (
    <div className="space-y-2">
      {selectedMembers.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedMembers.map((emp) => (
            <span
              key={emp.id}
              onClick={() => handleToggle(emp.id)}
              title="Click to remove"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-surface-subtle text-fg-soft border border-line shadow-2xs cursor-pointer hover:bg-accent-rose-50 hover:text-accent-rose-fg-600 hover:border-accent-rose-200 transition-all select-none"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <div className="w-4 h-4 rounded-full bg-emphasis-muted text-fg-on-emphasis text-[9px] font-bold flex items-center justify-center shrink-0">
                {(emp.name || "U").charAt(0)}
              </div>
              <span>{emp.name}</span>
              {!disabled && <X className="w-3 h-3 text-fg-subtle hover:text-accent-rose-fg-600" />}
            </span>
          ))}
        </div>
      )}
      <AdminSelect
        value=""
        disabled={disabled}
        onChange={(val) => {
          if (val) handleToggle(val);
        }}
        placeholder={selectedIds.length === 0 ? (placeholder || "Select employees...") : `${selectedIds.length} selected`}
        options={[
          { value: "", label: "+ Add employee..." },
          ...teamMembers.map((m) => ({
            value: String(m.id),
            label: `${m.name}${m.role ? ` (${m.role})` : ""}`,
          })),
        ]}
        size="sm"
        triggerClassName={borderClass}
        allowSearch={true}
      />
    </div>
  );
}

// ─── CRM Bind Dedicated Input Helper ──────────────────────────────────────────
function CrmBindInput({
  config,
  value,
  onChange,
  disabled,
  placeholder,
  isAdminDefault,
  drivingFilter,
  recordData,
}: {
  config?: CrmBindConfig;
  value: any;
  onChange: (val: any) => void;
  disabled?: boolean;
  placeholder?: string;
  isAdminDefault?: boolean;
  drivingFilter?: {
    isDependent?: boolean;
    drivingValue?: any;
  };
  recordData?: Record<string, any>;
}) {
  const { options, loading } = useCrmBindOptions(config, {
    ...drivingFilter,
    patientName: String(recordData?.client_name || recordData?.clientName || "").trim() || undefined,
  });
  const isMultiple = config?.selectionMode === "multiple";
  const isDependentWaiting = Boolean(drivingFilter?.isDependent) && !drivingFilter?.drivingValue;

  if (loading) {
    return (
      <div className="px-3 py-2 bg-surface-subtle border border-line rounded-lg text-xs text-fg-subtle italic">
        Loading live CRM records...
      </div>
    );
  }

  if (isMultiple) {
    const selectedIds: string[] = Array.isArray(value) ? value : typeof value === "string" && value ? [value] : [];

    const handleToggle = (id: string) => {
      if (disabled || isDependentWaiting) return;
      if (selectedIds.includes(id)) {
        onChange(selectedIds.filter((i) => i !== id));
      } else {
        onChange([...selectedIds, id]);
      }
    };

    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-1.5 min-h-[34px] p-1.5 bg-surface-subtle/70 border border-line rounded-lg">
          {isDependentWaiting ? (
            <span className="text-xs text-fg-subtle italic px-1">Select Process first to load stages</span>
          ) : options.length === 0 ? (
            <span className="text-xs text-fg-subtle italic px-1">No live records found in this module</span>
          ) : (
            options.map((opt) => {
              const isSelected = selectedIds.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleToggle(opt.value)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer select-none ${
                    isSelected
                      ? "bg-primary-600 text-fg-on-emphasis shadow-2xs"
                      : "bg-surface border border-line text-fg-secondary hover:border-line-strong"
                  } ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
                >
                  <span>{opt.label}</span>
                  {opt.subtitle && <span className="opacity-75 text-[10px]">({opt.subtitle})</span>}
                  {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // Single mode
  const currentVal = typeof value === "string" ? value : "";
  const matchedOpt = options.find(
    (o) => o.value === currentVal || o.label === currentVal || (currentVal && currentVal.startsWith(o.label))
  );
  const effectiveVal = matchedOpt ? matchedOpt.label : currentVal;

  const effectivePlaceholder = isDependentWaiting
    ? "Select Process first..."
    : isAdminDefault
    ? "— No Default (Select on Record) —"
    : placeholder || "Select product or service...";

  return (
    <AdminSelect
      value={effectiveVal}
      disabled={disabled || isDependentWaiting}
      onChange={(val) => {
        const found = options.find((o) => o.value === val || o.label === val);
        onChange(found ? found.label : val);
      }}
      placeholder={effectivePlaceholder}
      options={options.map((opt) => ({
        value: opt.label,
        label: opt.label,
        subtitle: opt.subtitle,
      }))}
      allowSearch={true}
      allowCustomOptions={!isDependentWaiting}
      size="sm"
    />
  );
}
