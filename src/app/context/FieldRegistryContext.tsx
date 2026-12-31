import type { VisibleWhen } from "../../lib/fieldVisibility";
import { claimRegistrySeeds } from "../../lib/claimFormSpec";
import { eligibilityRegistrySeeds } from "../../lib/eligibilityFormSpec";
import React, { createContext, useContext, useState, useEffect, useRef, type ReactNode } from "react";
import { getStoredProcesses } from "../../lib/useProcessStore";
import { regionOf } from "../../lib/regionMoney";
import { POPULAR_PAYERS } from "../../lib/claimsStore";
import {
  OPHTHO_PROCESS_FIELDS,
  OPHTHO_CLIENT_HISTORY_FIELDS,
  OPHTHO_SECTIONS,
} from "../data/seeds/ophthalmologyEncounter";

export type FieldModule = "client" | "process" | "appointment" | "call" | "service" | "organization" | "deal" | "teamMember" | "scribe" | "invoice" | "claim" | "payment" | "payer" | "encounter" | "orgPayer" | "payerRate" | "eligibility";

export const ALL_MODULES: Exclude<FieldModule, "deal">[] = [
  "client",
  "process",
  "appointment",
  "call",
  "service",
  "organization",
  "teamMember",
  "invoice",
  "claim",
  "payment",
  "payer",
  "encounter",
  "orgPayer",
  "payerRate",
  "eligibility",
];

export const MODULE_NOUN: Record<Exclude<FieldModule, "deal">, { singular: string; plural: string }> = {
  client: { singular: "contact", plural: "contacts" },
  process: { singular: "process", plural: "processes" },
  appointment: { singular: "appointment", plural: "appointments" },
  call: { singular: "call", plural: "calls" },
  service: { singular: "service", plural: "services" },
  organization: { singular: "organization", plural: "organizations" },
  teamMember: { singular: "team member", plural: "team members" },
  scribe: { singular: "AI Scribe field", plural: "AI Scribe fields" },
  invoice: { singular: "invoice", plural: "invoices" },
  claim: { singular: "claim", plural: "claims" },
  payment: { singular: "payment", plural: "payments" },
  payer: { singular: "payer", plural: "payers" },
  encounter: { singular: "encounter", plural: "encounters" },
  orgPayer: { singular: "payer", plural: "payers" },
  payerRate: { singular: "payer rate", plural: "payer rates" },
  eligibility: { singular: "eligibility", plural: "eligibility" },
};

export const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "\u20b9", USD: "$", EUR: "\u20ac", GBP: "\u00a3",
  JPY: "\u00a5", AED: "\u062f.\u0625", SGD: "S$", CAD: "CA$",
  AUD: "A$", CHF: "Fr", CNY: "\u00a5", BRL: "R$",
};

export type FieldInputType =
  // Primitives
  | "text"
  | "string"
  | "email"
  | "tel"
  | "textarea"
  | "richtext"
  | "date"
  | "date_time"
  | "time"
  | "number"
  | "money"
  | "link"
  | "whatsapp_link"
  | "yes_no"
  | "rating"
  // Consolidated & Composable
  | "list_select"
  | "list_open"
  | "new_list"
  | "group"
  | "group_repeatable"
  | "table"
  | "crm_bind"
  // Media / Non-defaultable
  | "signature"
  | "drawing"
  | "chart"
  | "drawer"
  | "file"
  // Legacy Aliases
  | "select"
  | "multiselect"
  | "list"
  | "user"
  | "formula"
  | "resource"
  | "cpt_code"
  | "icd_code";

export type SubFieldInputType =
  | "text"
  | "textarea"
  | "number"
  | "money"
  | "date"
  | "date_time"
  | "time"
  | "list_select"
  | "multiselect"
  | "select"
  | "list"
  | "yes_no"
  | "link"
  | "email"
  | "tel"
  | "rating"
  | "crm_bind"
  | "file"
  | "icd_code"
  | "cpt_code";

export type CrmBindModule = "client" | "call" | "process" | "appointment" | "service" | "invoice" | "claim" | "payment" | "organization" | "teamMember" | "scribe";

export const CRM_MODULE_COLUMNS: Record<CrmBindModule, { key: string; label: string }[]> = {
  client: [
    { key: "name", label: "Client Name" },
    { key: "email", label: "Email Address" },
    { key: "phone", label: "Phone Number" },
    { key: "companyName", label: "Company" },
    { key: "status", label: "Status" },
    { key: "stage", label: "Stage" },
    { key: "location", label: "Location" },
    { key: "responsible", label: "Responsible Person" },
    { key: "country", label: "Country" },
    { key: "jobPosition", label: "Role / Job Position" },
  ],
  call: [
    { key: "client", label: "Client Name" },
    { key: "caller", label: "Caller" },
    { key: "duration", label: "Call Duration" },
    { key: "outcome", label: "Call Outcome" },
    { key: "process", label: "Process" },
    { key: "date", label: "Call Date" },
    { key: "status", label: "Call Status" },
  ],
  process: [
    { key: "name", label: "Process Name" },
    { key: "stage", label: "Stage" },
    { key: "stages", label: "Stages (All Pipeline Stages)" },
    { key: "category", label: "Industry Category" },
    { key: "status", label: "Status" },
    { key: "stageCount", label: "Number of Stages" },
    { key: "dealType", label: "Deal / Workflow Type" },
    { key: "responsible", label: "Responsible Person" },
    { key: "description", label: "Process Description" },
  ],
  appointment: [
    { key: "title", label: "Appointment Title" },
    { key: "date", label: "Date & Time" },
    { key: "status", label: "Status" },
    { key: "service", label: "Service Name" },
    { key: "doctorName", label: "Provider / Doctor" },
    { key: "clientName", label: "Client Name" },
  ],
  service: [
    { key: "name", label: "Service Name" },
    { key: "price", label: "Price / Cost" },
    { key: "duration", label: "Duration (min)" },
    { key: "category", label: "Category" },
  ],
  invoice: [
    { key: "invoiceNumber", label: "Invoice Number" },
    { key: "clientName", label: "Client Name" },
    { key: "amount", label: "Total Amount" },
    { key: "status", label: "Payment Status" },
    { key: "dueDate", label: "Due Date" },
  ],
  claim: [
    { key: "claimNumber", label: "Claim ID" },
    { key: "patientName", label: "Patient Name" },
    { key: "serviceDate", label: "Service Date" },
    { key: "payer", label: "Insurance Payer" },
    { key: "totalCharge", label: "Total Billed" },
    { key: "status", label: "Status" },
  ],
  payment: [
    { key: "id", label: "Payment ID" },
    { key: "clientName", label: "Client" },
    { key: "amount", label: "Amount" },
    { key: "stageName", label: "Stage" },
  ],
  organization: [
    { key: "name", label: "Organization Name" },
    { key: "industry", label: "Industry" },
    { key: "website", label: "Website" },
    { key: "location", label: "Location" },
  ],
  teamMember: [
    { key: "name", label: "Member Name" },
    { key: "role", label: "Role / Position" },
    { key: "email", label: "Email Address" },
    { key: "department", label: "Department" },
  ],
  scribe: [
    { key: "sessionName", label: "Session Name" },
    { key: "patientName", label: "Patient / Client" },
    { key: "chiefComplaint", label: "Chief Complaint" },
    { key: "diagnosis", label: "Assessment / Diagnosis" },
    { key: "doctorName", label: "Doctor Name" },
    { key: "sessionDate", label: "Session Date" },
  ],
};

export interface FormulaTerm {
  fieldKey: string;
  operator?: "+" | "-" | "*" | "/" | string;
}

export interface FormulaConfig {
  mode: "static" | "formula";
  staticValue?: number;
  terms: FormulaTerm[];
  template?: string;
  stringTerms?: any[];
}

export interface GroupBindingRule {
  id: string;
  primarySubFieldId: string;
  secondarySubFieldId: string;
  secondarySubFieldIds?: string[];
  bindingType?: "options_filter" | "derived_value";
}

export interface GroupBindingConfig {
  enabled: boolean;
  primarySubFieldId: string;
  secondarySubFieldId: string;
  bindingType?: "options_filter" | "derived_value";
  rules?: GroupBindingRule[];
}

export interface CrmBindConfig {
  sourceModule: CrmBindModule;
  displayField: string;             // e.g. "name", "title", "email"
  secondaryDisplayField?: string;   // e.g. "role", "phoneNumber"
  selectionMode: "single" | "multiple";
  primaryKeyField?: string;         // Primary column based on which values will be fetched/matched
  isPrimaryLookup?: boolean;        // Whether this column is the primary lookup key
}

export interface ListBindConfig {
  sourceType: "open_list" | "table" | "crm" | "field" | "group"; // "group" retained as legacy alias for "open_list"
  targetFieldKey?: string;             // Key of target Open List or Table field
  targetColumnOrSubFieldId?: string;   // ID of column or sub-field to extract options from
  crmModule?: CrmBindModule;           // Module if binding to CRM records
  displayField?: string;               // Display property e.g. "name", "title"
}

export interface SubFieldConfig {
  id: string;
  name: string;
  inputType: SubFieldInputType;
  /** Show only when these hold (lib/fieldVisibility). Tested against the group or row values and the "@" context. */
  visibleWhen?: VisibleWhen;
  /** Source this field reads, e.g. "contact.dob" (claim drawer). */
  bindFrom?: string | string[];
  alwaysReadOnly?: boolean;
  readOnly?: boolean;
  /** Moment the field must be filled by (claim workflows), e.g. "SUBMIT". */
  requiredAt?: string;
  placeholder?: string;
  required?: boolean;
  options?: FieldOption[];
  allowCustomOptions?: boolean;
  allowSearch?: boolean;
  listConfig?: ListFieldConfig;
  newListConfig?: NewListConfig;
  crmBindConfig?: CrmBindConfig;
  defaultValue?: any;
  currency?: string;  // for money sub-fields
  selectionMode?: "single" | "multiple"; // for list_select and crm_bind sub-fields
  maxRating?: number; // for rating sub-fields
  listBindConfig?: ListBindConfig; // for list_select sub-fields
  minEntries?: number; // for composite sub-fields
  maxEntries?: number; // for composite sub-fields
  formulaConfig?: FormulaConfig;
  groupBindingConfig?: GroupBindingConfig;
  phoneConfig?: {
    countryCodeDisplay?: "name" | "code";
    showFlags?: boolean;
    numberFormat?: string;
  };
  dateConfig?: {
    capture?: "date" | "time" | "both";
    isRange?: boolean;
    dateFormat?: string;
    timeFormat?: "12h" | "24h";
    timezone?: string;
    minDate?: string;
    maxDate?: string;
  };
  numberConfig?: {
    numberMode?: "single" | "range" | "integer";
    min?: number;
    max?: number;
  };
  mediaConfig?: {
    mediaType?: "image" | "document" | "audio" | "video" | "any";
    acceptedFormats?: string[];
    maxFileSizeMB?: number;
    allowMultiple?: boolean;
    maxFiles?: number;
  };
}

export interface TableColumnConfig {
  id: string;
  name: string;
  type: string;
  inputType?: SubFieldInputType;
  placeholder?: string;
  options?: FieldOption[];
  crmBindConfig?: CrmBindConfig;
  defaultValue?: any;
  currency?: string;  // for money columns
  selectionMode?: "single" | "multiple"; // for list_select columns
  maxRating?: number; // for rating columns
  listBindConfig?: ListBindConfig; // for list_select columns
  allowCustomOptions?: boolean;
  allowSearch?: boolean;
  phoneConfig?: {
    countryCodeDisplay?: "name" | "code";
    showFlags?: boolean;
    numberFormat?: string;
  };
  dateConfig?: {
    capture?: "date" | "time" | "both";
    isRange?: boolean;
    dateFormat?: string;
    timeFormat?: "12h" | "24h";
    timezone?: string;
    minDate?: string;
    maxDate?: string;
  };
  numberConfig?: {
    numberMode?: "single" | "range" | "integer";
    min?: number;
    max?: number;
  };
  mediaConfig?: {
    mediaType?: "image" | "document" | "audio" | "video" | "any";
    acceptedFormats?: string[];
    maxFileSizeMB?: number;
    allowMultiple?: boolean;
    maxFiles?: number;
  };
}

export interface DynamicDateDefault {
  mode: "today" | "fixed";
  fixedDate?: string;
  offsetDays?: number;
}

export type FieldDefaultValue =
  | string
  | number
  | boolean
  | string[]
  | DynamicDateDefault
  | Record<string, any>
  | Record<string, any>[];

export function normalizeLegacyColumn(col: any): SubFieldConfig | null {
  if (!col || typeof col !== "object") return null;
  // Ignore objects that have no identifier or descriptive properties at all
  const hasContent = Boolean(
    col.id || col.key || col.colId || col.name || col.label || col.title || col.type || col.inputType
  );
  if (!hasContent) return null;

  const rawType = String(col.inputType || col.type || "text").toLowerCase();
  let inputType: SubFieldInputType = "text";
  if (rawType.includes("num")) inputType = "number";
  else if (rawType.includes("money") || rawType.includes("curr") || rawType.includes("price")) inputType = "money";
  else if (rawType.includes("date_time")) inputType = "date_time";
  else if (rawType.includes("time")) inputType = "time";
  else if (rawType.includes("date")) inputType = "date";
  else if (rawType.includes("select") || rawType.includes("list") || rawType.includes("dropdown") || rawType.includes("multi")) inputType = "list_select";
  else if (rawType.includes("textarea") || rawType.includes("area") || rawType.includes("long")) inputType = "textarea";
  else if (rawType.includes("rating") || rawType.includes("score")) inputType = "rating";
  else if (rawType.includes("yes") || rawType.includes("bool")) inputType = "yes_no";
  else if (rawType.includes("crm") || rawType.includes("mantra") || rawType.includes("entit")) inputType = "crm_bind";
  else if (rawType.includes("email")) inputType = "email";
  else if (rawType.includes("tel") || rawType.includes("phone")) inputType = "tel";
  else if (rawType.includes("link") || rawType.includes("url")) inputType = "link";
  else if (rawType.includes("file") || rawType.includes("upload") || rawType.includes("media") || rawType.includes("attach") || rawType.includes("doc") || rawType.includes("image")) inputType = "file";

  const isMulti = rawType.includes("multi") || col.selectionMode === "multiple";

  return {
    id: col.id || col.key || col.colId || col.name || `col_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: col.name || col.label || col.title || "Column",
    inputType,
    placeholder: col.placeholder || "",
    required: Boolean(col.required),
    options: (col.options && col.options.length > 0)
      ? col.options
      : inputType === "list_select"
        ? [
          { id: 1, label: "Option A", value: "option_a" },
          { id: 2, label: "Option B", value: "option_b" },
          { id: 3, label: "Option C", value: "option_c" },
        ]
        : [],
    crmBindConfig: col.crmBindConfig || (inputType === "crm_bind" ? { sourceModule: "service", displayField: "name", selectionMode: col.selectionMode || "single" } : undefined),
    defaultValue: col.defaultValue,
    currency: col.currency,
    selectionMode: isMulti ? "multiple" : (col.selectionMode || "single"),
    maxRating: col.maxRating || (inputType === "rating" ? 5 : undefined),
    listBindConfig: col.listBindConfig,
    mediaConfig: col.mediaConfig,
  };
}

export function resolveColumnsOrSubFields(field?: { subFields?: SubFieldConfig[]; tableColumns?: TableColumnConfig[] }): SubFieldConfig[] {
  if (field?.subFields && Array.isArray(field.subFields) && field.subFields.length > 0) {
    return field.subFields.filter((s): s is SubFieldConfig => Boolean(s && typeof s === "object" && (s.id || s.name)));
  }
  if (field?.tableColumns && Array.isArray(field.tableColumns) && field.tableColumns.length > 0) {
    return field.tableColumns
      .map(normalizeLegacyColumn)
      .filter((c): c is SubFieldConfig => c !== null);
  }
  return [];
}

export function getSuggestedPlaceholderForType(type?: string, label?: string): string {
  const t = (type || "").toLowerCase();
  const name = label ? label.toLowerCase() : "";

  if (t === "money" || t.includes("curr") || t.includes("price")) return "e.g. 0.00";
  if (t === "number" || t.includes("num")) return "e.g. 0";
  if (t === "email") return "e.g. name@company.com";
  if (t === "tel" || t === "phone") return "e.g. +1 (555) 000-0000";
  if (t === "link" || t.includes("url")) return "e.g. https://example.com";
  if (t === "date") return "Select date...";
  if (t === "time") return "Select time...";
  if (t === "date_time") return "Select date & time...";
  if (t === "textarea" || t.includes("long") || t === "richtext") return name ? `e.g. Enter ${name} details...` : "e.g. Enter details...";
  if (t === "crm_bind") return "Search and select record...";
  if (t === "select" || t === "list_select" || t === "multiselect" || t === "list" || t === "new_list") return "Select an option...";
  if (t === "yes_no") return "Select Yes / No";
  if (t === "rating") return "Select rating (1-5)";
  if (t === "signature") return "Sign here...";
  if (t === "chart") return "Upload an image and annotate...";
  if (t === "file") return "Upload document...";
  return name ? `e.g. Enter ${name}...` : "e.g. Enter value...";
}

export type OptionValueType = "text" | "number" | "date" | "boolean" | "money" | "tel" | "email";
export type ListValueType =
  | "text"
  | "tel"
  | "email"
  | "link"
  | "whatsapp_link"
  | "number"
  | "money"
  | "date_time"
  | "rating"
  | "yes_no"
  | "composite"
  | "crm_bind"
  | "media"
  | "signature"
  | "chart"
  | "user";

export interface FieldOption {
  id: number | string;
  label: string;
  value: any;
  valueType?: OptionValueType;
  index?: number;
  isDefault?: boolean; // Set/unset default value per option
  /** Option-level admin scope (subset of the field's scope). Empty = inherits field scope. */
  scopingRules?: ScopingRule[];
}

export interface ListFieldConfig {
  valueType?: ListValueType; // Single value type applied to all options in this list
  inheritedFieldKey?: string; // Key of field in this module to inherit formatting/validation from
  allowSearch?: boolean;
  sortOrder?: "alphabetical_asc" | "alphabetical_desc" | "manual" | "recent";
  liveLinkedFieldKey?: string; // Live 2-way sync with another List field in the module
  allowCustomOptions?: boolean; // Allow users to type and add new options if not in list
  selectionMode?: "single" | "multiple";
}

export type NewListSourceMode = "manual" | "option_list" | "advance_2" | "basic_list" | "advanced_list";

export type {
  AdvanceColumnType,
  AdvanceListColumn,
  AdvanceListRow,
  AdvanceListDefinition,
} from "../../lib/advanceListStore";

export interface OptionListColumnConfig {
  columnId: string;
  columnName?: string;
  columnType?: string;
  isPrimary?: boolean;   // exactly ONE column must be marked Primary
  isDisable?: boolean;   // MULTIPLE columns can be marked Disable (read-only, locked)
  isEditable?: boolean;  // MULTIPLE columns can be marked Editable (local override per record)
}

export interface OptionListConfig {
  sourceCompositeFieldKey: string;
  columns: OptionListColumnConfig[];
}

export interface NewListConfig {
  sourceMode: NewListSourceMode; // "manual" (Basic List) | "option_list" (Advanced List) | "advance_2" (Advance 2)
  advanceListId?: string;        // ID of linked Advance List 2 definition
  manualType?: "single" | "multiple";
  optionList?: OptionListConfig;
  selectionMode?: "single" | "multiple";
  allowSearch?: boolean;
  sortOrder?: "manual" | "alphabetical_asc" | "alphabetical_desc" | "recent";
  allowCustomOptions?: boolean; // Checkbox: Allow users to add new options if not available
  defaultOptionId?: string | number;
}

export interface ScopingRule {
  id?: string;
  industryCategory?: string;  // Scoped to category e.g. "Healthcare", empty or "All" = global
  industries?: string[];      // Multiple industries e.g. ["Cardiologist", "Dentist"], empty = all in category
  locations?: string[];       // Multiple locations e.g. ["California", "New York"], empty = all
  entities?: string[];        // Multiple entities e.g. ["client", "process", "appointment", "invoice"]
}

export interface FieldPermissions {
  canHide?: boolean;       // Allow users to hide this field
  canEdit?: boolean;       // Allow users to edit this field
  canAdd?: boolean;        // Allow users to add options on top of admin options
  canAddOptions?: boolean; // Alias / backwards compat
  canDelete?: boolean;     // Allow users to delete this field (deleted from user only, not admin)
}

export interface SectionPermissions {
  canHide?: boolean;       // Allow users to hide this section
  canEdit?: boolean;       // Allow users to edit this section
  canAdd?: boolean;        // Allow users to add more fields to this section
  canAddFields?: boolean;  // Alias / backwards compat
  canDelete?: boolean;     // Allow users to delete this section (deleted from user only, not admin)
}

export interface FieldDefinition {
  id: number;               // stable numeric/uuid id
  key: string;               // stable machine key, used in {{key}} variables
  label: string;              // display name
  module: FieldModule;        // which entity this field belongs to
  source: "system" | "custom" | "template";
  createdIn?: "admin" | "client";
  inputType: FieldInputType;
  placeholder?: string;
  validation?: string;
  options?: FieldOption[];    // for select/dropdown/list types
  allowCustomOptions?: boolean; // Allow users to type custom options at runtime
  allowSearch?: boolean;      // Enable/disable search bar for options
  listConfig?: ListFieldConfig; // Search, sort order, and live 2-way linking
  newListConfig?: NewListConfig; // for new_list field type
  tableColumns?: TableColumnConfig[]; // for table type (legacy)
  subFields?: SubFieldConfig[];       // canonical sub-fields for table, group, group_repeatable, structured list_open
  crmBindConfig?: CrmBindConfig;      // for crm_bind
  selectionMode?: "single" | "multiple"; // for list_select and crm_bind
  listEntryType?: "plain_text" | "structured"; // for list_open
  listBindConfig?: ListBindConfig;    // for list_select dynamic data source binding
  maxRating?: number;                 // for rating type (default: 5)
  currency?: string;  // for money fields (ISO code e.g. "INR", "USD")
  defaultValue?: FieldDefaultValue;   // type-specific default value
  sectionId?: string;        // assigned section id
  required?: boolean;
  userVisibility?: boolean;   // Setting for user visibility
  visibleToUserIds?: string[]; // Specific user/team member IDs permitted to view/edit this field
  visibleToDepartmentIds?: string[]; // Specific department IDs or names permitted to view/edit this field
  visibilityType?: "all" | "department" | "user"; // Visibility scope: all users, by department, or by specific users
  showAlways?: boolean;       // legacy — kept for backward compat, do not write for new fields
  /** Record IDs this field is auto-shown on. If empty or undefined, it defaults to showing for all records. */
  visibleToRecordIds?: string[];
  /** Show this field only when these conditions hold (see lib/fieldVisibility). Admin-defined; ANDed. */
  bindFrom?: string | string[];
  alwaysReadOnly?: boolean;
  readOnly?: boolean;
  requiredAt?: string;
  /** Columns of a group (claim drawer). */
  groupColumns?: number;
  visibleWhen?: VisibleWhen;
  sourceFormId?: number;      // if created via a WebForm field, provenance
  industryCategory?: string;  // Scoped to category e.g. "Healthcare", empty/All = global
  industry?: string;          // Scoped to industry e.g. "Cardiologist", empty/All = global
  locations?: string[];       // Scoped to locations e.g. ["California"], empty/All = global
  tooltip?: string;           // Client-facing help text shown in tooltip on hover next to field name
  helpText?: string;          // Field help text shown in InfoTooltip
  helpTextIN?: string;        // India-specific help text shown in InfoTooltip when region is IN
  textConfig?: {
    textMode?: "short" | "paragraph";
    maxChars?: number;
    richText?: boolean;
  };
  dateConfig?: {
    capture?: "date" | "time" | "both";
    isRange?: boolean;
    dateFormat?: string;
    timeFormat?: "12h" | "24h";
    timezone?: string;
    minDate?: string;
    maxDate?: string;
  };
  compositeDisplayMode?: "table" | "group";
  minEntries?: number; // for composite fields (minimum rows/entries required)
  maxEntries?: number; // for composite fields (maximum rows/entries allowed)
  chartConfig?: {
    chartType: "blank" | "image";
    imageUrl?: string;
  };
  mediaConfig?: {
    mediaType?: "image" | "document" | "audio" | "video" | "any";
    acceptedFormats?: string[];
    maxFileSizeMB?: number;
    allowMultiple?: boolean;
    maxFiles?: number;
  };
  numberConfig?: {
    numberMode?: "single" | "range" | "integer";
    min?: number;
    max?: number;
  };
  formulaConfig?: FormulaConfig;
  groupBindingConfig?: GroupBindingConfig;
  primarySubFieldId?: string; // Primary column/sub-field for composite/group fields
  primaryColumnId?: string;
  phoneConfig?: {
    showCountryCode?: boolean;
    countryCodeDisplay?: "name" | "code";
    showFlags?: boolean;
    numberFormat?: string;
  };
  scopingRules?: ScopingRule[]; // Multi-rule scoping: industry categories, industries, and locations
  contactCategories?: string[]; // Contact categories (e.g. ["Lead", "Client", "Supplier", "Vendor"] or custom user categories)
  category?: string;          // Assigned category for the field (for appointment, invoice, claim, process, etc.)
  categories?: string[];      // Multiple assigned categories
  processIds?: string[];      // Assigned process template IDs (for module="process")
  requiredStages?: string[];  // Specific stage names/IDs this field is required for (for module="process" when required=true)
  isReusable?: boolean;        // Reusable across other modules (global field)
  reusableModules?: FieldModule[]; // Modules this field is shared with (empty/undefined = all modules)
  permissions?: FieldPermissions;  // Tenant admin control & permissions
  createdAt: number;
}

export interface SectionDefinition {
  id: string;
  title: string;
  description?: string;
  module: FieldModule;
  source: "system" | "custom" | "template";
  createdIn?: "admin" | "client";
  iconName?: "user" | "briefcase" | "workflow" | "layers" | "file-text" | "settings" | "sparkles" | "shield" | "tag" | "table" | "list" | "calendar" | "phone";
  fieldKeys: string[];
  required?: boolean;         // Required section
  requiredStages?: string[];  // Specific stage names/IDs this section is required for (for module="process" when required=true)
  showAlways?: boolean;       // Show always setting
  userVisibility?: boolean;   // Setting for user visibility
  visibleToUserIds?: string[]; // Specific team member IDs visible to this section
  /** Show this section only when these conditions hold (see lib/fieldVisibility). */
  visibleWhen?: VisibleWhen;
  /** Form columns of the section when the drawer is wide. */
  columns?: number;
  collapsedByDefault?: boolean | "afterSend";
  /** Field key whose value locks this section (the packet was sent). */
  lockedBy?: string;
  industryCategory?: string;  // Scoped to category e.g. "Healthcare", empty/All = global
  industry?: string;          // Scoped to industry e.g. "Cardiologist", empty/All = global
  locations?: string[];       // Scoped to locations e.g. ["California"], empty/All = global
  scopingRules?: ScopingRule[]; // Multi-rule scoping: industry categories, industries, and locations
  contactCategories?: string[]; // Contact categories (e.g. ["Lead", "Client", "Supplier", "Vendor"] or custom user categories)
  processIds?: string[];      // Assigned process template IDs (for module="process")
  isReusable?: boolean;        // Reusable across other modules (global section)
  reusableModules?: FieldModule[]; // Modules this section is shared with (empty/undefined = all modules)
  permissions?: SectionPermissions; // Tenant admin control & permissions
  createdAt: number;
}

export interface OrgScopeFilter {
  industryCategory?: string;
  industry?: string;
  locations?: string[];
  location?: string;
}

export const FIELD_REGISTRY_STORAGE_KEY = "mantra_field_registry_v1";
export const SECTION_REGISTRY_STORAGE_KEY = "mantra_section_registry_v1";

export const FIELD_REGISTRY_EVENT = "mantra_field_registry_updated";
export const SECTION_REGISTRY_EVENT = "mantra_section_registry_updated";
export const LEGACY_SECTION_REGISTRY_EVENT = "SECTION_REGISTRY_CHANGED";

/**
 * Check whether a field definition matches an organization's scoping attributes.
 * System fields are always global and match all organizations.
 */
const SYSTEM_FIELD_KEYS = new Set([
  "name", "email", "phone", "location", "country",
  "company", "role", "status", "processes", "stage",
  "responsible", "lastContact", "companyName", "jobPosition",
  "title", "entity", "created_on_date",
  "invoice_number", "issue_date", "due_date", "payment_mode",
  "product_name", "quantity", "unit_price", "tax_rate",
  "line_items_summary", "subtotal", "tax_amount", "discount_applied", "payment_url",
  "claim_number", "service_date", "billed_amount", "claim_type", "place_of_service",
  "client_name", "patient_dob", "client_phone", "client_email", "payer_name",
  "policy_number", "group_number", "diagnosis_codes", "procedure_codes",
  "provider_npi", "prior_auth_number", "allowed_amount", "paid_amount",
]);

const SYSTEM_SECTION_IDS = new Set([
  "sec-client-details",
  "sec-general-info",
  "sec-company-details",
  "sec-company-role",
  "sec-process-pipeline",
  "sec-service-info",
  "sec-service-pricing",
  "sec-service-assignment",
  "sec-inv-details",
  "sec-inv-items",
  "sec-inv-payment-link",
  "sec-inv-custom",
  "sec-clm-details",
  "sec-clm-patient",
  "sec-clm-billing",
  "sec-pay-details",
  "sec-pay-parties",
  "sec-pay-reference",
]);

/**
 * Robustly matches an array of assigned process IDs/names against a target process ID or name.
 * Handles bidirectional resolution using stored processes (e.g. template ID 'proc-123' <-> name 'Cardiology').
 */
export function isProcessMatchingAssignment(
  assignedProcessIds: string[],
  targetProcessIdOrName: string
): boolean {
  if (!assignedProcessIds || assignedProcessIds.length === 0) return true;
  if (!targetProcessIdOrName) return true;

  const targetClean = targetProcessIdOrName.trim().toLowerCase();
  if (targetClean === "all" || targetClean === "*") return true;
  const targetSlug = targetClean.replace(/[^a-z0-9]/g, "");

  // 1. Direct match with ID, Name, or Slug
  if (
    assignedProcessIds.some((id) => {
      const clean = id.trim().toLowerCase();
      if (clean === "all" || clean === "*") return true;
      if (clean === targetClean) return true;
      if (targetSlug && clean.replace(/[^a-z0-9]/g, "") === targetSlug) return true;
      return false;
    })
  ) {
    return true;
  }

  // 2. Lookup in stored processes to resolve ID <-> Name bidirectionally
  let stored: { id: string; name: string }[] = [];
  try {
    stored = getStoredProcesses();
  } catch { }

  const targetProc = stored.find(
    (p) =>
      p.id.trim().toLowerCase() === targetClean ||
      p.name.trim().toLowerCase() === targetClean ||
      (targetSlug && p.id.toLowerCase().replace(/[^a-z0-9]/g, "") === targetSlug) ||
      (targetSlug && p.name.toLowerCase().replace(/[^a-z0-9]/g, "") === targetSlug)
  );

  // If target looks like a record ID (e.g. PRC-CL-988-PATIENT-), resolve its process name from call logs
  let recordProcessName: string | undefined = undefined;
  if (targetClean.startsWith("prc-")) {
    try {
      const rawLogs = typeof window !== "undefined" ? (localStorage.getItem("callLogs") || sessionStorage.getItem("callLogs")) : null;
      if (rawLogs) {
        const parsedLogs = JSON.parse(rawLogs);
        const matchedL = Array.isArray(parsedLogs) ? parsedLogs.find((l: any) => l.id?.toLowerCase() === targetClean || l.processId?.toLowerCase() === targetClean) : null;
        if (matchedL?.process) recordProcessName = matchedL.process.trim().toLowerCase();
      }
    } catch { }
  }

  for (const assignedId of assignedProcessIds) {
    const cleanAssigned = assignedId.trim().toLowerCase();
    if (cleanAssigned === "all" || cleanAssigned === "*") return true;
    if (cleanAssigned === targetClean) return true;
    if (recordProcessName && (cleanAssigned === recordProcessName || recordProcessName.includes(cleanAssigned) || cleanAssigned.includes(recordProcessName))) return true;
    const assignedSlug = cleanAssigned.replace(/[^a-z0-9]/g, "");
    if (targetSlug && assignedSlug === targetSlug) return true;

    if (targetProc) {
      if (
        targetProc.id.trim().toLowerCase() === cleanAssigned ||
        targetProc.name.trim().toLowerCase() === cleanAssigned ||
        (assignedSlug && targetProc.id.toLowerCase().replace(/[^a-z0-9]/g, "") === assignedSlug) ||
        (assignedSlug && targetProc.name.toLowerCase().replace(/[^a-z0-9]/g, "") === assignedSlug)
      ) {
        return true;
      }
    }

    const assignedProc = stored.find(
      (p) =>
        p.id.trim().toLowerCase() === cleanAssigned ||
        p.name.trim().toLowerCase() === cleanAssigned ||
        (assignedSlug && p.id.toLowerCase().replace(/[^a-z0-9]/g, "") === assignedSlug) ||
        (assignedSlug && p.name.toLowerCase().replace(/[^a-z0-9]/g, "") === assignedSlug)
    );
    if (assignedProc) {
      if (
        assignedProc.id.trim().toLowerCase() === targetClean ||
        assignedProc.name.trim().toLowerCase() === targetClean ||
        (targetSlug && assignedProc.id.toLowerCase().replace(/[^a-z0-9]/g, "") === targetSlug) ||
        (targetSlug && assignedProc.name.toLowerCase().replace(/[^a-z0-9]/g, "") === targetSlug)
      ) {
        return true;
      }
      if (
        targetProc &&
        (assignedProc.id === targetProc.id ||
          assignedProc.name.toLowerCase() === targetProc.name.toLowerCase())
      ) {
        return true;
      }
    }
  }

  return false;
}

export function isFieldMatchingOrg(
  field: FieldDefinition | { id?: number; key?: string; source?: string; scopingRules?: any[]; industryCategory?: string; industry?: string; locations?: string[]; processIds?: string[]; module?: string },
  org?: OrgScopeFilter | null,
  processId?: string
): boolean {
  if (!field) return true;
  if (field.source === "system" || (field.id !== undefined && field.id < 0) || (field.key && SYSTEM_FIELD_KEYS.has(field.key))) return true;

  // If field is assigned to specific process(es), enforce strict process matching when process context is present
  if (field.processIds && field.processIds.length > 0) {
    const isAll = field.processIds.includes("all") || field.processIds.includes("*");
    if (!isAll && processId) {
      if (!isProcessMatchingAssignment(field.processIds, processId)) {
        return false;
      }
      return true;
    }
  }

  // If multi-rule scoping is present, check against rules
  if (field.scopingRules && field.scopingRules.length > 0) {
    return field.scopingRules.some((rule) => {
      const rCat = rule.industryCategory?.trim();
      const rInds = (rule.industries || []).map((i) => i.trim()).filter((i) => i && i !== "All" && i !== "*");
      const rLocs = (rule.locations || []).map((l) => l.trim()).filter((l) => l && l !== "All" && l !== "*");

      const hasCat = Boolean(rCat && rCat !== "All" && rCat !== "*");
      const hasInd = rInds.length > 0;
      const hasLoc = rLocs.length > 0;

      // If this rule is completely unconstrained, it matches everything
      if (!hasCat && !hasInd && !hasLoc) return true;
      if (!org) return true;

      if (hasCat) {
        if (!org.industryCategory) return false;
        if (org.industryCategory.trim().toLowerCase() !== rCat!.toLowerCase()) {
          return false;
        }
      }

      if (hasInd) {
        if (!org.industry) return false;
        const match = rInds.some((i) => i.toLowerCase() === org.industry!.trim().toLowerCase());
        if (!match) return false;
      }

      if (hasLoc) {
        const orgLocs = [
          ...(org.locations || []),
          ...(org.location ? [org.location] : []),
        ].map((l) => l.trim().toLowerCase());

        if (orgLocs.length === 0) return false;
        const match = rLocs.some((fl) => orgLocs.includes(fl.toLowerCase()));
        if (!match) return false;
      }

      return true;
    });
  }

  const fCat = field.industryCategory?.trim();
  const fInd = field.industry?.trim();
  const fLocs = (field.locations || []).map((l) => l.trim()).filter((l) => l && l !== "All" && l !== "*");

  const hasCat = Boolean(fCat && fCat !== "All" && fCat !== "*");
  const hasInd = Boolean(fInd && fInd !== "All" && fInd !== "*");
  const hasLoc = fLocs.length > 0;

  // If no scoping rules set on field, it is universally visible
  if (!hasCat && !hasInd && !hasLoc) return true;

  // If scoped but no org context provided, match by default
  if (!org) return true;

  // Check Category
  if (hasCat) {
    if (!org.industryCategory) return false;
    if (org.industryCategory.trim().toLowerCase() !== fCat!.toLowerCase()) {
      return false;
    }
  }

  // Check Industry
  if (hasInd) {
    if (!org.industry) return false;
    if (org.industry.trim().toLowerCase() !== fInd!.toLowerCase()) {
      return false;
    }
  }

  // Check Locations
  if (hasLoc) {
    const orgLocs = [
      ...(org.locations || []),
      ...(org.location ? [org.location] : []),
    ].map((l) => l.trim().toLowerCase());

    if (orgLocs.length === 0) return false;
    const match = fLocs.some((fl) => orgLocs.includes(fl.toLowerCase()));
    if (!match) return false;
  }

  return true;
}

/**
 * Check whether a section definition matches an organization's scoping attributes.
 * System sections are always global and match all organizations.
 */
export function isSectionMatchingOrg(
  section: SectionDefinition | { id: string; isCustom?: boolean; source?: string; scopingRules?: any[]; industryCategory?: string; industry?: string; locations?: string[]; processIds?: string[]; module?: string },
  org?: OrgScopeFilter | null,
  processId?: string
): boolean {
  if (!section) return true;

  // If section is assigned to specific process(es), enforce strict process matching when process context is present
  if (section.processIds && section.processIds.length > 0) {
    const isAll = section.processIds.includes("all") || section.processIds.includes("*");
    if (!isAll) {
      if (!processId || !isProcessMatchingAssignment(section.processIds, processId)) {
        return false;
      }
      return true;
    }
  }

  if (section.source === "system" || (section as any).isCustom === false || SYSTEM_SECTION_IDS.has(section.id)) return true;

  // If multi-rule scoping is present, check against rules
  if (section.scopingRules && section.scopingRules.length > 0) {
    return section.scopingRules.some((rule) => {
      const rCat = rule.industryCategory?.trim();
      const rInds = (rule.industries || []).map((i) => i.trim()).filter((i) => i && i !== "All" && i !== "*");
      const rLocs = (rule.locations || []).map((l) => l.trim()).filter((l) => l && l !== "All" && l !== "*");

      const hasCat = Boolean(rCat && rCat !== "All" && rCat !== "*");
      const hasInd = rInds.length > 0;
      const hasLoc = rLocs.length > 0;

      if (!hasCat && !hasInd && !hasLoc) return true;
      if (!org) return true;

      if (hasCat) {
        if (!org.industryCategory) return false;
        if (org.industryCategory.trim().toLowerCase() !== rCat!.toLowerCase()) {
          return false;
        }
      }

      if (hasInd) {
        if (!org.industry) return false;
        const match = rInds.some((i) => i.toLowerCase() === org.industry!.trim().toLowerCase());
        if (!match) return false;
      }

      if (hasLoc) {
        const orgLocs = [
          ...(org.locations || []),
          ...(org.location ? [org.location] : []),
        ].map((l) => l.trim().toLowerCase());

        if (orgLocs.length === 0) return false;
        const match = rLocs.some((sl) => orgLocs.includes(sl.toLowerCase()));
        if (!match) return false;
      }

      return true;
    });
  }

  const sCat = section.industryCategory?.trim();
  const sInd = section.industry?.trim();
  const sLocs = (section.locations || []).map((l) => l.trim()).filter((l) => l && l !== "All" && l !== "*");

  const hasCat = Boolean(sCat && sCat !== "All" && sCat !== "*");
  const hasInd = Boolean(sInd && sInd !== "All" && sInd !== "*");
  const hasLoc = sLocs.length > 0;

  if (!hasCat && !hasInd && !hasLoc) return true;
  if (!org) return true;

  if (hasCat) {
    if (!org.industryCategory) return false;
    if (org.industryCategory.trim().toLowerCase() !== sCat!.toLowerCase()) {
      return false;
    }
  }

  if (hasInd) {
    if (!org.industry) return false;
    if (org.industry.trim().toLowerCase() !== sInd!.toLowerCase()) {
      return false;
    }
  }

  if (hasLoc) {
    const orgLocs = [
      ...(org.locations || []),
      ...(org.location ? [org.location] : []),
    ].map((l) => l.trim().toLowerCase());

    if (orgLocs.length === 0) return false;
    const match = sLocs.some((sl) => orgLocs.includes(sl.toLowerCase()));
    if (!match) return false;
  }

  return true;
}

/**
 * Check whether a field matches a selected contact category.
 * If "all" or empty, matches all fields.
 * If the field has no contactCategories defined, it is a global field that matches all categories.
 */
export function isFieldMatchingContactCategory(
  field: FieldDefinition,
  selectedCategory?: string
): boolean {
  if (!selectedCategory || selectedCategory === "all" || selectedCategory === "*") return true;
  if (!field.contactCategories || field.contactCategories.length === 0) return true;
  const normalizedSelected =
    selectedCategory.toLowerCase() === "client" ? "patient" : selectedCategory.toLowerCase();
  // If field contains all standard contact categories, it is a universal contact field that matches any contact category
  const hasAllStandard = ["lead", "patient", "supplier", "vendor"].every((cat) =>
    field.contactCategories?.some((c) => (c.toLowerCase() === "client" ? "patient" : c.toLowerCase()) === cat)
  );
  if (hasAllStandard) return true;
  return field.contactCategories.some(
    (c) => (c.toLowerCase() === "client" ? "patient" : c.toLowerCase()) === normalizedSelected
  );
}

/**
 * Check whether a section matches a selected contact category.
 * If "all" or empty, matches all sections.
 * If the section has no contactCategories defined, it is a global section that matches all categories.
 */
export function isSectionMatchingContactCategory(
  section: SectionDefinition,
  selectedCategory?: string
): boolean {
  if (!selectedCategory || selectedCategory === "all" || selectedCategory === "*") return true;
  if (!section.contactCategories || section.contactCategories.length === 0) return true;
  const normalizedSelected =
    selectedCategory.toLowerCase() === "client" ? "patient" : selectedCategory.toLowerCase();
  const hasAllStandardSec = ["lead", "patient", "supplier", "vendor"].every((cat) =>
    section.contactCategories?.some((c) => (c.toLowerCase() === "client" ? "patient" : c.toLowerCase()) === cat)
  );
  if (hasAllStandardSec) return true;
  return section.contactCategories.some(
    (c) => (c.toLowerCase() === "client" ? "patient" : c.toLowerCase()) === normalizedSelected
  );
}

/**
 * Resolve the effective auto-display visibility of a field.
 * - If visibleToRecordIds has one or more IDs, visibility is "specific".
 * - Otherwise, it is "all" (auto-shows on every record).
 */
export function resolveVisibility(f: FieldDefinition): "none" | "all" | "specific" {
  if (f.visibleToRecordIds && f.visibleToRecordIds.length > 0) {
    return "specific";
  }
  return "all";
}


export const INITIAL_SCRIBE_CUSTOM_FIELDS: FieldDefinition[] = [
  // ── 1. Patient Information ────────────────────────────────
  {
    id: 901,
    key: "patient_name",
    label: "Patient Name",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. Rahul Sharma",
    required: true,
    showAlways: true,
    createdAt: 1700000000001,
  },
  {
    id: 902,
    key: "patient_age_sex",
    label: "Age / Sex",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. 32 years / Male",
    required: true,
    showAlways: true,
    createdAt: 1700000000002,
  },
  {
    id: 903,
    key: "consultation_date",
    label: "Consultation Date",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. 24 August 2026",
    required: true,
    showAlways: true,
    createdAt: 1700000000003,
  },
  {
    id: 904,
    key: "patient_id",
    label: "Patient ID",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. PT-10245",
    required: false,
    showAlways: true,
    createdAt: 1700000000004,
  },

  // ── 2. Chief Complaint ────────────────────────────────────
  {
    id: 905,
    key: "symptoms",
    label: "Symptoms / Complaints",
    module: "scribe",
    source: "custom",
    inputType: "multiselect",
    placeholder: "Add symptoms (e.g. Fever, Sore throat, Dry cough)",
    required: true,
    showAlways: true,
    createdAt: 1700000000005,
  },
  {
    id: 906,
    key: "complaint_duration",
    label: "Duration of Symptoms",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select duration",
    options: [
      { id: 1, label: "Symptoms for 1–2 days", value: "Symptoms for 1–2 days" },
      { id: 2, label: "Symptoms for 3 days", value: "Symptoms for 3 days" },
      { id: 3, label: "Symptoms for 5–7 days", value: "Symptoms for 5–7 days" },
      { id: 4, label: "Symptoms for 2 weeks", value: "Symptoms for 2 weeks" },
      { id: 5, label: "Symptoms for 1 month", value: "Symptoms for 1 month" },
      { id: 6, label: "Chronic (> 3 months)", value: "Chronic (> 3 months)" },
    ],
    required: false,
    showAlways: true,
    createdAt: 1700000000006,
  },

  // ── 3. Diagnosis ──────────────────────────────────────────
  {
    id: 907,
    key: "primary_diagnosis",
    label: "Primary Diagnosis",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select or enter primary diagnosis",
    options: [
      { id: 1, label: "Acute upper respiratory tract infection", value: "Acute upper respiratory tract infection" },
      { id: 2, label: "Acute gastritis", value: "Acute gastritis" },
      { id: 3, label: "Viral fever / Influenza", value: "Viral fever / Influenza" },
      { id: 4, label: "Type 2 diabetes mellitus", value: "Type 2 diabetes mellitus" },
      { id: 5, label: "Essential hypertension", value: "Essential hypertension" },
      { id: 6, label: "Age-related nuclear cataract", value: "Age-related nuclear cataract" },
    ],
    required: true,
    showAlways: true,
    createdAt: 1700000000007,
  },
  {
    id: 908,
    key: "icd_code",
    label: "ICD-10 Code",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select ICD-10 code",
    options: [
      { id: 1, label: "J06.9 - Acute upper respiratory infection, unspecified", value: "J06.9" },
      { id: 2, label: "K29.0 - Acute gastritis without bleeding", value: "K29.0" },
      { id: 3, label: "B34.9 - Viral infection, unspecified", value: "B34.9" },
      { id: 4, label: "E11.9 - Type 2 diabetes mellitus without complications", value: "E11.9" },
      { id: 5, label: "I10 - Essential (primary) hypertension", value: "I10" },
      { id: 6, label: "H25.10 - Age-related nuclear cataract", value: "H25.10" },
    ],
    required: false,
    showAlways: true,
    createdAt: 1700000000008,
  },
  {
    id: 909,
    key: "diagnosis_type",
    label: "Diagnosis Type / Status",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select type",
    options: [
      { id: 1, label: "Acute", value: "Acute" },
      { id: 2, label: "Chronic", value: "Chronic" },
      { id: 3, label: "Provisional diagnosis", value: "Provisional diagnosis" },
      { id: 4, label: "Differential diagnosis", value: "Differential diagnosis" },
    ],
    required: true,
    showAlways: true,
    createdAt: 1700000000009,
  },
  {
    id: 910,
    key: "clinical_findings",
    label: "Clinical Findings / Examination",
    module: "scribe",
    source: "custom",
    inputType: "textarea",
    placeholder: "e.g. Mild fever, congested throat, no breathing difficulty, chest clear",
    required: false,
    showAlways: true,
    createdAt: 1700000000010,
  },

  // ── 4. Medication Common Fields ──────────────────────────
  {
    id: 911,
    key: "med_name",
    label: "Medicine Name",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. Paracetamol, Cetirizine",
    required: true,
    showAlways: true,
    createdAt: 1700000000011,
  },
  {
    id: 912,
    key: "med_strength",
    label: "Strength",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. 500 mg, 10 mg",
    required: false,
    showAlways: true,
    createdAt: 1700000000012,
  },
  {
    id: 913,
    key: "med_form",
    label: "Form",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select form",
    options: [
      { id: 1, label: "Tablet", value: "Tablet" },
      { id: 2, label: "Syrup", value: "Syrup" },
      { id: 3, label: "Capsule", value: "Capsule" },
      { id: 4, label: "Eye Drops", value: "Eye Drops" },
      { id: 5, label: "Ointment / Gel", value: "Ointment" },
      { id: 6, label: "Injection", value: "Injection" },
      { id: 7, label: "Inhalation", value: "Inhalation" },
    ],
    required: false,
    showAlways: true,
    createdAt: 1700000000013,
  },
  {
    id: 914,
    key: "med_dosage",
    label: "Dosage",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. 1 tablet, 5 mL",
    required: false,
    showAlways: true,
    createdAt: 1700000000014,
  },
  {
    id: 915,
    key: "med_frequency",
    label: "Frequency",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select frequency",
    options: [
      { id: 1, label: "Once daily (OD)", value: "Once daily" },
      { id: 2, label: "Twice daily (BD)", value: "Twice daily" },
      { id: 3, label: "3 times/day (TDS)", value: "3 times/day" },
      { id: 4, label: "4 times/day (QID)", value: "4 times/day" },
      { id: 5, label: "Up to 3 times/day as needed (SOS)", value: "Up to 3 times/day as needed" },
      { id: 6, label: "At bedtime (HS)", value: "At bedtime (HS)" },
    ],
    required: false,
    showAlways: true,
    createdAt: 1700000000015,
  },
  {
    id: 916,
    key: "med_duration",
    label: "Course / Duration",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. 3 days, 5 days",
    required: false,
    showAlways: true,
    createdAt: 1700000000016,
  },
  {
    id: 917,
    key: "med_route",
    label: "Route",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select route",
    options: [
      { id: 1, label: "Oral (PO)", value: "Oral" },
      { id: 2, label: "Topical", value: "Topical" },
      { id: 3, label: "Eye Drop", value: "Eye Drop" },
      { id: 4, label: "Inhalation", value: "Inhalation" },
      { id: 5, label: "Intravenous (IV)", value: "Intravenous" },
      { id: 6, label: "Intramuscular (IM)", value: "Intramuscular" },
    ],
    required: false,
    showAlways: true,
    createdAt: 1700000000017,
  },

  // ── 5. Instructions ───────────────────────────────────────
  {
    id: 918,
    key: "patient_instructions",
    label: "Patient Instructions",
    module: "scribe",
    source: "custom",
    inputType: "multiselect",
    placeholder: "+ Type instruction and press Enter...",
    required: false,
    showAlways: true,
    createdAt: 1700000000018,
  },

  // ── 6. Precautions ────────────────────────────────────────
  {
    id: 919,
    key: "patient_precautions",
    label: "Precautions & Warnings",
    module: "scribe",
    source: "custom",
    inputType: "multiselect",
    placeholder: "+ Type precaution and press Enter...",
    required: false,
    showAlways: true,
    createdAt: 1700000000019,
  },

  // ── 7. Prognosis ──────────────────────────────────────────
  {
    id: 920,
    key: "prognosis_status",
    label: "Prognosis",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select prognosis",
    options: [
      { id: 1, label: "Good", value: "Good" },
      { id: 2, label: "Fair", value: "Fair" },
      { id: 3, label: "Guarded", value: "Guarded" },
      { id: 4, label: "Poor", value: "Poor" },
    ],
    required: true,
    showAlways: true,
    createdAt: 1700000000020,
  },
  {
    id: 921,
    key: "expected_course",
    label: "Expected Course / Recovery",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select recovery course",
    options: [
      { id: 1, label: "Symptoms expected to improve within 5–7 days.", value: "Symptoms expected to improve within 5–7 days." },
      { id: 2, label: "Expected resolution within 2–3 days with rest.", value: "Expected resolution within 2–3 days with rest." },
      { id: 3, label: "Gradual improvement over 2–4 weeks.", value: "Gradual improvement over 2–4 weeks." },
      { id: 4, label: "Chronic management required.", value: "Chronic management required." },
    ],
    required: false,
    showAlways: true,
    createdAt: 1700000000021,
  },
  {
    id: 922,
    key: "complication_risk",
    label: "Complication Risk",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select risk level",
    options: [
      { id: 1, label: "Low", value: "Low" },
      { id: 2, label: "Moderate", value: "Moderate" },
      { id: 3, label: "High", value: "High" },
    ],
    required: false,
    showAlways: true,
    createdAt: 1700000000022,
  },

  // ── 8. Follow-up ──────────────────────────────────────────
  {
    id: 923,
    key: "follow_up_review",
    label: "Review Timeline",
    module: "scribe",
    source: "custom",
    inputType: "select",
    placeholder: "Select follow-up schedule",
    options: [
      { id: 1, label: "Review after: 5–7 days or earlier if symptoms worsen.", value: "Review after: 5–7 days or earlier if symptoms worsen." },
      { id: 2, label: "Review after: 3 days if fever persists.", value: "Review after: 3 days if fever persists." },
      { id: 3, label: "Review after: 14 days (2 weeks).", value: "Review after: 14 days (2 weeks)." },
      { id: 4, label: "Review after: 1 month.", value: "Review after: 1 month." },
      { id: 5, label: "SOS / Only if symptoms recur.", value: "SOS / Only if symptoms recur." },
    ],
    required: true,
    showAlways: true,
    createdAt: 1700000000023,
  },
  {
    id: 924,
    key: "follow_up_criteria",
    label: "Follow-up Conditions",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. If symptoms worsen or do not improve within 5 days",
    required: false,
    showAlways: true,
    createdAt: 1700000000024,
  },

  // ── 9. Doctor Information ─────────────────────────────────
  {
    id: 925,
    key: "doctor_name",
    label: "Doctor Name",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. Dr. Ankit Mehra",
    required: true,
    showAlways: true,
    createdAt: 1700000000025,
  },
  {
    id: 926,
    key: "doctor_qualification",
    label: "Qualification",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. MBBS, MD",
    required: false,
    showAlways: true,
    createdAt: 1700000000026,
  },
  {
    id: 927,
    key: "registration_no",
    label: "Registration No.",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. MCI-482910",
    required: false,
    showAlways: true,
    createdAt: 1700000000027,
  },
  {
    id: 928,
    key: "doctor_signature_date",
    label: "Signature Date",
    module: "scribe",
    source: "custom",
    inputType: "text",
    placeholder: "e.g. 24 August 2026",
    required: false,
    showAlways: true,
    createdAt: 1700000000028,
  },
];

/** India clinics bill in rupees, US clinics in dollars (the region chosen in Claims). Read when the seeds are built. */
const regionCurrency = () => (regionOf() === "IN" ? "INR" : "USD");

/** Ophthalmology exam sections reused by the encounter module (the diagnoses, coding and sign-off ones are replaced by generic sections). */
const ENCOUNTER_EXAM_SECTION_IDS = ["oph_cc_hpi", "oph_visual_acuity", "oph_refraction", "oph_slit_lamp", "oph_fundus", "oph_imaging"];
const ENCOUNTER_EXAM_SECTION_OF = new Map<string, string>(OPHTHO_SECTIONS.filter((x) => ENCOUNTER_EXAM_SECTION_IDS.includes(x.id)).flatMap((x) => x.fieldKeys.map((k) => [k, x.id] as [string, string])));
const ENCOUNTER_EXAM_KEYS = new Set(ENCOUNTER_EXAM_SECTION_OF.keys());

export const SYSTEM_SEEDS: Record<Exclude<FieldModule, "deal">, Omit<FieldDefinition, "id" | "source" | "createdAt">[]> = {
  client: [
    { key: "name", label: "Name", module: "client", inputType: "text", placeholder: "Full name", showAlways: true, contactCategories: ["Lead", "Patient", "Supplier", "Vendor"] },
    {
      key: "contact_type",
      label: "Contact Type",
      module: "client",
      inputType: "new_list",
      placeholder: "Select contact type...",
      newListConfig: {
        sourceMode: "basic_list",
        allowSearch: true,
        allowCustomOptions: true,
      },
      options: [
        { id: 1, label: "Lead", value: "Lead" },
        { id: 2, label: "Patient", value: "Patient" },
        { id: 3, label: "Supplier", value: "Supplier" },
        { id: 4, label: "Vendor", value: "Vendor" },
      ],
      showAlways: true,
      contactCategories: ["Lead", "Patient", "Supplier", "Vendor"],
    },
    {
      key: "status", label: "Status", module: "client", inputType: "select", placeholder: "Select status", showAlways: true,
      contactCategories: ["Lead", "Patient", "Supplier", "Vendor"],
      options: [
        { id: 1, label: "Active", value: "active" },
        { id: 2, label: "Inactive", value: "inactive" },
        { id: 3, label: "Pending", value: "pending" },
      ]
    },
    {
      key: "processes", label: "Processes", module: "client", inputType: "select", placeholder: "Assign process", showAlways: true,
      contactCategories: ["Lead", "Patient", "Supplier", "Vendor"],
      options: [
        { id: 1, label: "Patient Intake", value: "Patient Intake" },
        { id: 2, label: "Follow-up Calls", value: "Follow-up Calls" },
        { id: 3, label: "Billing Support", value: "Billing Support" },
        { id: 4, label: "Appointment Scheduling", value: "Appointment Scheduling" },
        { id: 5, label: "Insurance Verification", value: "Insurance Verification" },
      ]
    },
    { key: "email", label: "Email", module: "client", inputType: "email", placeholder: "email@example.com", validation: "email", showAlways: true, contactCategories: ["Lead", "Patient", "Supplier", "Vendor"] },
    { key: "phone", label: "Phone", module: "client", inputType: "tel", placeholder: "+1 (555) 000-0000", validation: "phone", showAlways: true, contactCategories: ["Lead", "Patient", "Supplier", "Vendor"] },
    { key: "location", label: "Location", module: "client", inputType: "text", placeholder: "City, State or Address", showAlways: true, contactCategories: ["Lead", "Patient", "Supplier", "Vendor"] },
    { key: "company", label: "Company", module: "client", inputType: "text", placeholder: "Company name", showAlways: true, contactCategories: ["Lead", "Supplier", "Vendor"] },
    { key: "role", label: "Role", module: "client", inputType: "text", placeholder: "Job title or role", showAlways: true, contactCategories: ["Lead", "Supplier", "Vendor"] },
    { key: "language", label: "Language", module: "client", inputType: "text", placeholder: "e.g. English", showAlways: true, contactCategories: ["Lead", "Patient", "Supplier", "Vendor"] },
    { key: "country", label: "Country", module: "client", inputType: "text", placeholder: "e.g. United States", showAlways: true, contactCategories: ["Lead", "Patient", "Supplier", "Vendor"] },
    { key: "responsible", label: "Responsible Person", module: "client", inputType: "select", placeholder: "Unassigned", showAlways: true, contactCategories: ["Lead", "Patient", "Supplier", "Vendor"] },
    // ── Patient General Information Fields ──
    { key: "date_of_birth", label: "Date of Birth", module: "client", inputType: "date", showAlways: true, contactCategories: ["Patient"] },
    { key: "age", label: "Age", module: "client", inputType: "number", placeholder: "e.g. 34", showAlways: true, contactCategories: ["Patient"] },
    {
      key: "gender",
      label: "Gender",
      module: "client",
      inputType: "select",
      placeholder: "Select gender...",
      options: [
        { id: 1, label: "Male", value: "Male" },
        { id: 2, label: "Female", value: "Female" },
        { id: 3, label: "Non-binary", value: "Non-binary" },
        { id: 4, label: "Other", value: "Other" },
        { id: 5, label: "Prefer not to say", value: "Prefer not to say" },
      ],
      showAlways: true,
      contactCategories: ["Patient"],
    },
    { key: "height", label: "Height", module: "client", inputType: "text", placeholder: "e.g. 5'8\" / 173 cm", showAlways: true, contactCategories: ["Patient"] },
    { key: "weight", label: "Weight", module: "client", inputType: "text", placeholder: "e.g. 70 kg / 154 lbs", showAlways: true, contactCategories: ["Patient"] },
    { key: "primary_care_provider", label: "Primary Care Provider", module: "client", inputType: "text", placeholder: "Enter provider name", showAlways: true, contactCategories: ["Patient"] },
    {
      key: "referral_source",
      label: "Referral Source",
      module: "client",
      inputType: "new_list",
      placeholder: "Select referral source...",
      newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true },
      options: [
        { id: 1, label: "Self", value: "Self" },
        { id: 2, label: "Physician Referral", value: "Physician Referral" },
        { id: 3, label: "Website", value: "Website" },
        { id: 4, label: "Insurance", value: "Insurance" },
        { id: 5, label: "Friend / Family", value: "Friend / Family" },
        { id: 6, label: "Other", value: "Other" },
      ],
      showAlways: true,
      contactCategories: ["Patient"],
    },
    {
      key: "sexual_orientation",
      label: "Sexual Orientation",
      module: "client",
      inputType: "select",
      placeholder: "Select sexual orientation...",
      options: [
        { id: 1, label: "Heterosexual", value: "Heterosexual" },
        { id: 2, label: "Gay", value: "Gay" },
        { id: 3, label: "Lesbian", value: "Lesbian" },
        { id: 4, label: "Bisexual", value: "Bisexual" },
        { id: 5, label: "Other", value: "Other" },
        { id: 6, label: "Prefer not to say", value: "Prefer not to say" },
      ],
      showAlways: true,
      contactCategories: ["Patient"],
    },
    // ── Patient Group Fields ──
    {
      key: "preferred_pharmacy_group",
      label: "Preferred Pharmacy",
      module: "client",
      inputType: "group",
      compositeDisplayMode: "group",
      subFields: [
        { id: "preferred_pharmacy", name: "Preferred Pharmacy", inputType: "text", placeholder: "Enter pharmacy name", fullWidth: true } as any,
        { id: "preferred_pharmacy_address", name: "Preferred Pharmacy Address", inputType: "text", placeholder: "Enter pharmacy address", fullWidth: true } as any,
        { id: "preferred_pharmacy_phone", name: "Preferred Pharmacy Phone", inputType: "tel", placeholder: "(555) 000-0000" } as any,
      ],
      showAlways: true,
      contactCategories: ["Patient"],
    },
    {
      key: "emergency_contact_group",
      label: "Emergency Contact",
      module: "client",
      inputType: "group",
      compositeDisplayMode: "group",
      subFields: [
        { id: "first_name", name: "First Name", inputType: "text", placeholder: "First name" } as any,
        { id: "last_name", name: "Last Name", inputType: "text", placeholder: "Last name" } as any,
        { id: "phone_number", name: "Phone Number", inputType: "tel", placeholder: "(555) 000-0000" } as any,
        { id: "email_address", name: "Email Address", inputType: "email", placeholder: "email@example.com" } as any,
        {
          id: "relationship",
          name: "Relationship",
          inputType: "text",
          placeholder: "e.g. Spouse, Parent, Sibling",
          fullWidth: true,
        } as any,
      ],
      showAlways: true,
      contactCategories: ["Patient"],
    },
    {
      key: "financial_guarantor_group",
      label: "Financial Guarantor",
      module: "client",
      inputType: "group",
      compositeDisplayMode: "group",
      subFields: [
        { id: "guarantor_name", name: "Name", inputType: "text", placeholder: "Full name" } as any,
        {
          id: "guarantor_relationship",
          name: "Relationship",
          inputType: "text",
          placeholder: "e.g. Self, Spouse, Parent, Guardian",
        } as any,
        {
          id: "guarantor_gender",
          name: "Gender",
          inputType: "select",
          options: [
            { id: 1, label: "Male", value: "Male" },
            { id: 2, label: "Female", value: "Female" },
            { id: 3, label: "Non-binary", value: "Non-binary" },
            { id: 4, label: "Other", value: "Other" },
            { id: 5, label: "Prefer not to say", value: "Prefer not to say" },
          ],
        } as any,
        { id: "guarantor_dob", name: "Date of Birth", inputType: "date" } as any,
        { id: "guarantor_phone", name: "Phone Number", inputType: "tel", placeholder: "(555) 000-0000" } as any,
        { id: "guarantor_email", name: "Email", inputType: "email", placeholder: "email@example.com" } as any,
        { id: "guarantor_address", name: "Address", inputType: "text", placeholder: "Full street address", fullWidth: true } as any,
      ],
      showAlways: true,
      contactCategories: ["Patient"],
    },
    {
      key: "related_persons_group",
      label: "Related Persons",
      module: "client",
      inputType: "group",
      compositeDisplayMode: "group",
      subFields: [
        { id: "related_name", name: "Name", inputType: "text", placeholder: "Full name" } as any,
        { id: "related_relationship", name: "Relationship", inputType: "text", placeholder: "e.g. Spouse, Parent, Child" } as any,
        { id: "related_phone", name: "Phone Number", inputType: "tel", placeholder: "(555) 000-0000" } as any,
        { id: "related_email", name: "Email", inputType: "email", placeholder: "email@example.com" } as any,
      ],
      showAlways: true,
      contactCategories: ["Patient"],
    },
    {
      key: "active_insurances_group",
      label: "Active Insurances",
      module: "client",
      inputType: "group",
      compositeDisplayMode: "table",
      subFields: [
        { id: "uid", name: "UID", inputType: "text", placeholder: "INS-001" } as any,
        { id: "insurance_provider", name: "Insurance Provider", inputType: "text", placeholder: "e.g. Blue Cross, Aetna" } as any,
        {
          id: "status",
          name: "Status",
          inputType: "select",
          options: [
            { id: 1, label: "Active", value: "Active" },
            { id: 2, label: "Pending", value: "Pending" },
            { id: 3, label: "Inactive", value: "Inactive" },
          ],
        } as any,
        { id: "effective_date", name: "Effective Date", inputType: "date" } as any,
        { id: "expiry_date", name: "Expiry Date", inputType: "date" } as any,
        { id: "policy_number", name: "Policy Number", inputType: "text", placeholder: "Policy #" } as any,
        { id: "group_number", name: "Group Number", inputType: "text", placeholder: "Group #" } as any,
        {
          id: "plan_type",
          name: "Plan Type",
          inputType: "select",
          options: [
            { id: 1, label: "PPO", value: "PPO" },
            { id: 2, label: "HMO", value: "HMO" },
            { id: 3, label: "EPO", value: "EPO" },
            { id: 4, label: "POS", value: "POS" },
            { id: 5, label: "HDHP", value: "HDHP" },
            { id: 6, label: "Medicare", value: "Medicare" },
            { id: 7, label: "Medicaid", value: "Medicaid" },
            { id: 8, label: "Other", value: "Other" },
          ],
        } as any,
      ],
      showAlways: true,
      contactCategories: ["Patient"],
    },
    {
      key: "archived_insurances_group",
      label: "Archived Insurances",
      module: "client",
      inputType: "group",
      compositeDisplayMode: "table",
      subFields: [
        { id: "uid", name: "UID", inputType: "text", placeholder: "INS-001" } as any,
        { id: "insurance_provider", name: "Insurance Provider", inputType: "text", placeholder: "e.g. Blue Cross, Aetna" } as any,
        {
          id: "status",
          name: "Status",
          inputType: "select",
          options: [
            { id: 1, label: "Archived", value: "Archived" },
            { id: 2, label: "Expired", value: "Expired" },
            { id: 3, label: "Inactive", value: "Inactive" },
          ],
        } as any,
        { id: "effective_date", name: "Effective Date", inputType: "date" } as any,
        { id: "expiry_date", name: "Expiry Date", inputType: "date" } as any,
        { id: "policy_number", name: "Policy Number", inputType: "text", placeholder: "Policy #" } as any,
        { id: "group_number", name: "Group Number", inputType: "text", placeholder: "Group #" } as any,
        {
          id: "plan_type",
          name: "Plan Type",
          inputType: "select",
          options: [
            { id: 1, label: "PPO", value: "PPO" },
            { id: 2, label: "HMO", value: "HMO" },
            { id: 3, label: "EPO", value: "EPO" },
            { id: 4, label: "POS", value: "POS" },
            { id: 5, label: "HDHP", value: "HDHP" },
            { id: 6, label: "Medicare", value: "Medicare" },
            { id: 7, label: "Medicaid", value: "Medicaid" },
            { id: 8, label: "Other", value: "Other" },
          ],
        } as any,
      ],
      showAlways: true,
      contactCategories: ["Patient"],
    },
    // ── Lead Specific Fields ──
    {
      key: "lead_source",
      label: "Lead Source",
      module: "client",
      inputType: "new_list",
      placeholder: "Select lead source...",
      newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true },
      options: [
        { id: 1, label: "Website", value: "Website" },
        { id: 2, label: "Referral", value: "Referral" },
        { id: 3, label: "Inbound Call", value: "Inbound Call" },
        { id: 4, label: "Campaign", value: "Campaign" },
        { id: 5, label: "Facebook Lead Ads", value: "Facebook Lead Ads" },
        { id: 6, label: "Instagram Lead Ads", value: "Instagram Lead Ads" },
        { id: 7, label: "Google Ads", value: "Google Ads" },
      ],
      showAlways: true,
      contactCategories: ["Lead"],
    },
    { key: "lead_score", label: "Lead Score", module: "client", inputType: "number", placeholder: "e.g. 85", showAlways: true, contactCategories: ["Lead"] },
    { key: "estimated_budget", label: "Estimated Budget", module: "client", inputType: "money", currency: "USD", placeholder: "5000", showAlways: true, contactCategories: ["Lead"] },
    { key: "abha_number", label: "ABHA Number", module: "client", inputType: "text", placeholder: "14-digit ABHA number", showAlways: false, contactCategories: ["Patient", "Lead", "Client"] },
    { key: "abha_address", label: "ABHA Address", module: "client", inputType: "text", placeholder: "name@abdm", showAlways: false, contactCategories: ["Patient", "Lead", "Client"] },
    { key: "abha_status", label: "ABHA Status", module: "client", inputType: "text", placeholder: "Not linked", showAlways: false, contactCategories: ["Patient", "Lead", "Client"] },
    { key: "abha_verified_at", label: "ABHA Verified At", module: "client", inputType: "text", placeholder: "—", showAlways: false, contactCategories: ["Patient", "Lead", "Client"] },
    { key: "patient_address", label: "Address", module: "client", inputType: "text", placeholder: "Street, area", showAlways: false, contactCategories: ["Patient", "Lead", "Client"] },
    { key: "patient_district", label: "District", module: "client", inputType: "text", placeholder: "District", showAlways: false, contactCategories: ["Patient", "Lead", "Client"] },
    { key: "patient_state", label: "State", module: "client", inputType: "text", placeholder: "State", showAlways: false, contactCategories: ["Patient", "Lead", "Client"] },
    { key: "patient_pin_code", label: "Pin code", module: "client", inputType: "text", placeholder: "Pin code", showAlways: false, contactCategories: ["Patient", "Lead", "Client"] },
    { key: "abha_card", label: "ABHA Card", module: "client", inputType: "file", placeholder: "ABHA card image", showAlways: false, contactCategories: ["Patient", "Lead", "Client"] },
    { key: "ad_platform", label: "Ad Platform", module: "client", inputType: "text", placeholder: "e.g. Facebook (Paid)", showAlways: false, contactCategories: ["Lead", "Patient"] },
    { key: "ad_form_name", label: "Lead Form", module: "client", inputType: "text", placeholder: "Form name", showAlways: false, contactCategories: ["Lead", "Patient"] },
    { key: "ad_campaign", label: "Campaign", module: "client", inputType: "text", placeholder: "Campaign name", showAlways: false, contactCategories: ["Lead", "Patient"] },
    { key: "ad_set", label: "Ad Set", module: "client", inputType: "text", placeholder: "Ad set name", showAlways: false, contactCategories: ["Lead", "Patient"] },
    { key: "ad_name", label: "Ad Name", module: "client", inputType: "text", placeholder: "Ad name", showAlways: false, contactCategories: ["Lead", "Patient"] },
    { key: "ad_consent", label: "Lead Consent", module: "client", inputType: "text", placeholder: "Consent status", showAlways: false, contactCategories: ["Lead", "Patient"] },
    { key: "ad_form_answers", label: "Form Answers", module: "client", inputType: "textarea", placeholder: "Submitted form answers", showAlways: false, contactCategories: ["Lead", "Patient"] },
    // ── Client Specific Fields ──
    {
      key: "account_tier",
      label: "Account Tier",
      module: "client",
      inputType: "new_list",
      placeholder: "Select tier...",
      newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true },
      options: [
        { id: 1, label: "Standard", value: "Standard" },
        { id: 2, label: "Premium", value: "Premium" },
        { id: 3, label: "Enterprise", value: "Enterprise" },
        { id: 4, label: "VIP", value: "VIP" },
      ],
      showAlways: true,
      contactCategories: ["Client"],
    },
    { key: "renewal_date", label: "Renewal Date", module: "client", inputType: "date", showAlways: true, contactCategories: ["Client"] },
    { key: "client_manager", label: "Account Manager", module: "client", inputType: "text", placeholder: "Assigned manager", showAlways: true, contactCategories: ["Client"] },
    // ── Supplier Specific Fields ──
    {
      key: "supply_category",
      label: "Supply Category",
      module: "client",
      inputType: "new_list",
      placeholder: "Select supply category...",
      newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true },
      options: [
        { id: 1, label: "Medical Supplies", value: "Medical Supplies" },
        { id: 2, label: "Office Equipment", value: "Office Equipment" },
        { id: 3, label: "IT Hardware", value: "IT Hardware" },
        { id: 4, label: "Logistics", value: "Logistics" },
      ],
      showAlways: true,
      contactCategories: ["Supplier"],
    },
    { key: "delivery_lead_time", label: "Delivery Lead Time (Days)", module: "client", inputType: "number", placeholder: "7", showAlways: true, contactCategories: ["Supplier"] },
    {
      key: "payment_terms",
      label: "Payment Terms",
      module: "client",
      inputType: "new_list",
      placeholder: "Select terms...",
      newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true },
      options: [
        { id: 1, label: "Net 15", value: "Net 15" },
        { id: 2, label: "Net 30", value: "Net 30" },
        { id: 3, label: "Net 60", value: "Net 60" },
        { id: 4, label: "Due on Receipt", value: "Due on Receipt" },
      ],
      showAlways: true,
      contactCategories: ["Supplier"],
    },
    // ── Vendor Specific Fields ──
    { key: "vendor_contract_id", label: "Vendor Contract ID", module: "client", inputType: "text", placeholder: "VND-2026-001", showAlways: true, contactCategories: ["Vendor"] },
    {
      key: "vendor_compliance_status",
      label: "Compliance Status",
      module: "client",
      inputType: "new_list",
      placeholder: "Select compliance status...",
      newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true },
      options: [
        { id: 1, label: "Fully Compliant", value: "Fully Compliant" },
        { id: 2, label: "Under Review", value: "Under Review" },
        { id: 3, label: "Pending Audit", value: "Pending Audit" },
      ],
      showAlways: true,
      contactCategories: ["Vendor"],
    },
    { key: "vendor_sla_rating", label: "SLA Rating", module: "client", inputType: "rating", showAlways: true, contactCategories: ["Vendor"] },
    ...OPHTHO_CLIENT_HISTORY_FIELDS,
  ],
  process: [
    ...OPHTHO_PROCESS_FIELDS,
    { key: "process_name", label: "Process Name", module: "process", inputType: "text", placeholder: "Process name", showAlways: true },
    { key: "client_name", label: "Client Name", module: "process", inputType: "text", placeholder: "Client name", showAlways: true },
    {
      key: "contact_type",
      label: "Contact Type",
      module: "process",
      inputType: "new_list",
      placeholder: "Select contact type...",
      newListConfig: {
        sourceMode: "basic_list",
        allowSearch: true,
        allowCustomOptions: true,
      },
      options: [
        { id: 1, label: "Lead", value: "Lead" },
        { id: 2, label: "Patient", value: "Patient" },
        { id: 3, label: "Supplier", value: "Supplier" },
        { id: 4, label: "Vendor", value: "Vendor" },
      ],
      showAlways: true,
    },
    { key: "entity", label: "Entity", module: "process", inputType: "text", placeholder: "Process", defaultValue: "Process", showAlways: true },
    { key: "created_on_date", label: "Created On Date", module: "process", inputType: "date", placeholder: "YYYY-MM-DD", showAlways: true },
    {
      key: "title",
      label: "Title",
      module: "process",
      inputType: "string",
      placeholder: "e.g. John Doe_Process_2026-10-15",
      showAlways: true,
      formulaConfig: {
        mode: "formula",
        terms: [
          { fieldKey: "client_name", operator: "_" },
          { fieldKey: "entity", operator: "_" },
          { fieldKey: "created_on_date", operator: undefined },
        ],
      },
    },
    { key: "stage", label: "Stage", module: "process", inputType: "text", placeholder: "Stage", showAlways: true },
    { key: "responsible", label: "Responsible Person", module: "process", inputType: "select", placeholder: "Unassigned", showAlways: true },
  ],
  appointment: [
    { key: "client_name", label: "Client Name", module: "appointment", inputType: "text", placeholder: "Client name", showAlways: true },
    { key: "entity", label: "Entity", module: "appointment", inputType: "text", placeholder: "Appointment", defaultValue: "Appointment", showAlways: true },
    { key: "created_on_date", label: "Created On Date", module: "appointment", inputType: "date", placeholder: "YYYY-MM-DD", showAlways: true },
    {
      key: "title",
      label: "Title",
      module: "appointment",
      inputType: "string",
      placeholder: "e.g. John Doe_Appointment_2026-10-15",
      showAlways: true,
      formulaConfig: {
        mode: "formula",
        terms: [
          { fieldKey: "client_name", operator: "_" },
          { fieldKey: "entity", operator: "_" },
          { fieldKey: "created_on_date", operator: undefined },
        ],
      },
    },
    { key: "appointment_date", label: "Appointment Date", module: "appointment", inputType: "date", showAlways: true },
    { key: "appointment_time", label: "Appointment Time", module: "appointment", inputType: "text", placeholder: "HH:MM", showAlways: true },
    {
      key: "advance_amount",
      label: "Advance Amount",
      module: "appointment",
      inputType: "money",
      placeholder: "Calculated advance amount",
      showAlways: true,
      formulaConfig: {
        mode: "formula",
        template: "{service_price} * {advance_percentage} / 100",
        terms: [
          { fieldKey: "service_price", operator: "*" },
          { fieldKey: "advance_percentage", operator: undefined },
        ],
      },
    },
    {
      key: "balance_amount",
      label: "Balance Amount",
      module: "appointment",
      inputType: "money",
      placeholder: "Calculated balance amount",
      showAlways: true,
      formulaConfig: {
        mode: "formula",
        template: "{service_price} - {advance_amount}",
        terms: [
          { fieldKey: "service_price", operator: "-" },
          { fieldKey: "advance_amount", operator: undefined },
        ],
      },
    },
    {
      key: "appointment_type", label: "Appointment Type", module: "appointment", inputType: "select", placeholder: "Select type", showAlways: true,
      options: [
        { id: 1, label: "Video Call", value: "video" },
        { id: 2, label: "In-Person", value: "in-person" },
      ]
    },
    {
      key: "status", label: "Status", module: "appointment", inputType: "select", placeholder: "Select status", showAlways: true,
      options: [
        { id: 1, label: "Scheduled", value: "scheduled" },
        { id: 2, label: "Completed", value: "completed" },
        { id: 3, label: "Cancelled", value: "cancelled" },
        { id: 4, label: "No-Show", value: "no-show" },
        { id: 5, label: "Pending Accept", value: "pending-accept" },
      ]
    },
    { key: "provider", label: "Team Member", module: "appointment", inputType: "text", placeholder: "Unassigned", showAlways: true },
    { key: "description", label: "Description", module: "appointment", inputType: "textarea", placeholder: "Appointment notes...", showAlways: true },
    { key: "service", label: "Service", module: "appointment", inputType: "text", placeholder: "Service name", showAlways: true },
    { key: "duration", label: "Duration", module: "appointment", inputType: "text", placeholder: "30 mins", showAlways: true },
    { key: "timezone", label: "Time Zone", module: "appointment", inputType: "text", placeholder: "Time zone", showAlways: true },
    { key: "location", label: "Location", module: "appointment", inputType: "text", placeholder: "Clinic location", showAlways: true },
    { key: "room_number", label: "Room", module: "appointment", inputType: "text", placeholder: "Room number", showAlways: true },
    { key: "meeting_channel", label: "Channel", module: "appointment", inputType: "text", placeholder: "Google Meet / Zoom", showAlways: true },
    { key: "meeting_url", label: "Meeting Link", module: "appointment", inputType: "link", placeholder: "https://meet.google.com/...", showAlways: true },
    { key: "payment_status", label: "Payment Status", module: "appointment", inputType: "text", placeholder: "Paid / Pending", showAlways: true },
    { key: "service_price", label: "Service Price", module: "appointment", inputType: "money", placeholder: "0.00", showAlways: true },
    {
      key: "source",
      label: "Source",
      module: "appointment",
      inputType: "select",
      placeholder: "Select source",
      showAlways: true,
      options: [
        { id: 1, label: "MA-Client", value: "MA-Client" },
        { id: 2, label: "Inbound Call", value: "Inbound Call" },
        { id: 3, label: "Walked In", value: "Walked In" },
      ],
    },
  ],
  call: [
    { key: "status", label: "Call Status", module: "call", inputType: "text", placeholder: "Completed/Missed", showAlways: true },
    { key: "duration", label: "Duration", module: "call", inputType: "text", placeholder: "Duration", showAlways: true },
    { key: "call_sentiment", label: "Sentiment", module: "call", inputType: "text", placeholder: "Sentiment", showAlways: true },
    { key: "responsible", label: "Responsible Person", module: "call", inputType: "select", placeholder: "Unassigned", showAlways: true },
  ],
  service: [
    { key: "name", label: "Service Name", module: "service", sectionId: "sec-service-info", inputType: "text", placeholder: "e.g. Initial Consultation", required: true, showAlways: true },
    {
      key: "category",
      label: "Category",
      module: "service",
      sectionId: "sec-service-info",
      inputType: "new_list",
      placeholder: "Select or add category...",
      newListConfig: {
        sourceMode: "basic_list",
        allowSearch: true,
        allowCustomOptions: true,
      },
      options: [
        { id: 1, label: "Consultation", value: "Consultation" },
        { id: 2, label: "Dental", value: "Dental" },
        { id: 3, label: "Diagnostics", value: "Diagnostics" },
        { id: 4, label: "Treatment", value: "Treatment" },
        { id: 5, label: "Surgical", value: "Surgical" },
        { id: 6, label: "General", value: "General" },
      ],
      showAlways: true,
    },
    { key: "codeSystem", label: "Code System", module: "service", sectionId: "sec-service-billing", inputType: "select", required: true, tooltip: "Select the medical billing code system (CPT, HCPCS, CDT, or None).", options: ["CPT", "HCPCS", "CDT", "None"].map((v, i) => ({ id: i + 1, label: v, value: v })), showAlways: true },
    { key: "cptCode", label: "CPT / Service Code", module: "service", sectionId: "sec-service-billing", inputType: "text", placeholder: "Search or enter code...", required: true, tooltip: "Standard procedure or service code copied onto encounters and claims.", showAlways: true },
    { key: "defaultModifiers", label: "Default Modifiers", module: "service", sectionId: "sec-service-billing", inputType: "multiselect", tooltip: "Default billing modifiers (e.g. RT, LT, 25, 59) pre-filled for this service.", options: ["RT", "LT", "25", "26", "TC", "50", "59", "GT"].map((v, i) => ({ id: i + 1, label: v, value: v })), showAlways: true },
    { key: "defaultUnits", label: "Default Units", module: "service", sectionId: "sec-service-billing", inputType: "number", placeholder: "1", defaultValue: 1, tooltip: "Default number of units billed per encounter.", showAlways: true },
    { key: "billTo", label: "Bill To", module: "service", sectionId: "sec-service-billing", inputType: "select", tooltip: "Default payer type (Medical, Vision, Dental, or Patient).", options: [{ id: 1, label: "Medical", value: "medical" }, { id: 2, label: "Vision", value: "vision" }, { id: 3, label: "Dental", value: "dental" }, { id: 4, label: "Patient", value: "patient" }], showAlways: true },
    { key: "priorAuthRequired", label: "Pre-Auth Required", module: "service", sectionId: "sec-service-billing", inputType: "select", tooltip: "Whether insurance prior authorization is required before rendering this service.", options: [{ id: 1, label: "No (Not Required)", value: "No" }, { id: 2, label: "Yes (Required)", value: "Yes" }], showAlways: true },
    { key: "description", label: "Description", module: "service", sectionId: "sec-service-info", inputType: "textarea", placeholder: "Brief description of the service...", showAlways: true },
    { key: "duration", label: "Slot Duration (min)", module: "service", sectionId: "sec-service-pricing", inputType: "number", placeholder: "30", defaultValue: 30, showAlways: true },
    { key: "price", label: "Pricing & Currency", module: "service", sectionId: "sec-service-pricing", inputType: "money", placeholder: "0.00", currency: "USD", defaultValue: 0, showAlways: true },
    { key: "tax", label: "Tax (%)", module: "service", sectionId: "sec-service-pricing", inputType: "number", placeholder: "5", defaultValue: 0, showAlways: true },
    { key: "assignedEmployees", label: "Assigned Employees", module: "service", sectionId: "sec-service-assignment", inputType: "user", placeholder: "Select employees...", showAlways: true },
  ],
  organization: [
    { key: "org_name", label: "Organization Name", module: "organization", inputType: "text", placeholder: "Organization name", showAlways: true },
    { key: "industryCategory", label: "Industry Category", module: "organization", inputType: "select", placeholder: "Select category", showAlways: true },
    { key: "industry", label: "Industry", module: "organization", inputType: "select", placeholder: "Select industry", showAlways: true },
    { key: "location", label: "Location", module: "organization", inputType: "text", placeholder: "City, State or Country", showAlways: true },
    { key: "email", label: "Email", module: "organization", inputType: "email", placeholder: "contact@company.com", validation: "email", showAlways: true },
    { key: "phone", label: "Phone", module: "organization", inputType: "tel", placeholder: "+1 (555) 000-0000", validation: "phone", showAlways: true },
    { key: "timezone", label: "Timezone", module: "organization", inputType: "select", placeholder: "Select timezone", showAlways: true },
    { key: "preferredTime", label: "Preferred Working Hours", module: "organization", inputType: "text", placeholder: "9:00 AM - 5:00 PM", showAlways: true },
    { key: "defaultCallingCountry", label: "Default Calling Country", module: "organization", inputType: "text", placeholder: "e.g. United States", showAlways: true },
    // Address individual fields
    { key: "addr_street", label: "Street", module: "organization", inputType: "text", placeholder: "Street address", showAlways: true },
    { key: "addr_city", label: "City", module: "organization", inputType: "text", placeholder: "City", showAlways: true },
    { key: "addr_state", label: "State / Province", module: "organization", inputType: "text", placeholder: "State or Province", showAlways: true },
    { key: "addr_zip", label: "ZIP / Postal Code", module: "organization", inputType: "text", placeholder: "ZIP or Postal Code", showAlways: true },
    { key: "addr_country", label: "Country", module: "organization", inputType: "text", placeholder: "Country", showAlways: true },
    // Address group field
    {
      key: "address", label: "Address", module: "organization", inputType: "group", showAlways: true,
      subFields: [
        { id: "addr_street", name: "Street", inputType: "text", placeholder: "Street address" },
        { id: "addr_city", name: "City", inputType: "text", placeholder: "City" },
        { id: "addr_state", name: "State / Province", inputType: "text", placeholder: "State or Province" },
        { id: "addr_zip", name: "ZIP / Postal Code", inputType: "text", placeholder: "ZIP or Postal Code" },
        { id: "addr_country", name: "Country", inputType: "text", placeholder: "Country" },
      ],
    },
    // Billing contact fields
    { key: "billingContactName", label: "Billing Contact Name", module: "organization", inputType: "text", placeholder: "Billing contact person", showAlways: true },
    { key: "billingContactEmail", label: "Billing Contact Email", module: "organization", inputType: "email", placeholder: "billing@company.com", validation: "email", showAlways: true },
    // Billing address individual fields
    { key: "bill_street", label: "Billing Street", module: "organization", inputType: "text", placeholder: "Billing street address", showAlways: true },
    { key: "bill_city", label: "Billing City", module: "organization", inputType: "text", placeholder: "Billing city", showAlways: true },
    { key: "bill_state", label: "Billing State / Province", module: "organization", inputType: "text", placeholder: "Billing state or province", showAlways: true },
    { key: "bill_zip", label: "Billing ZIP / Postal Code", module: "organization", inputType: "text", placeholder: "Billing ZIP or postal code", showAlways: true },
    { key: "bill_country", label: "Billing Country", module: "organization", inputType: "text", placeholder: "Billing country", showAlways: true },
    // Billing address group field
    {
      key: "billing_address", label: "Billing Address", module: "organization", inputType: "group", showAlways: true,
      subFields: [
        { id: "bill_street", name: "Billing Street", inputType: "text", placeholder: "Billing street address" },
        { id: "bill_city", name: "Billing City", inputType: "text", placeholder: "Billing city" },
        { id: "bill_state", name: "Billing State / Province", inputType: "text", placeholder: "Billing state or province" },
        { id: "bill_zip", name: "Billing ZIP / Postal Code", inputType: "text", placeholder: "Billing ZIP or postal code" },
        { id: "bill_country", name: "Billing Country", inputType: "text", placeholder: "Billing country" },
      ],
    },
    { key: "registrationIdType", label: "Registration ID Type", module: "organization", inputType: "text", placeholder: "e.g. EIN / GST / NPI", showAlways: true },
    { key: "registrationNumber", label: "Registration Number", module: "organization", inputType: "text", placeholder: "Tax / business ID", showAlways: true },
    { key: "npi", label: "NPI ID", module: "organization", inputType: "text", placeholder: "10-digit NPI", helpText: "The clinic's 10-digit organization NPI (Type 2).", visibleWhen: [{ key: "@region", op: "neq", value: "IN" }], showAlways: true },
    { key: "website", label: "Website", module: "organization", inputType: "link", placeholder: "https://example.com", showAlways: true },
    { key: "language", label: "Language", module: "organization", inputType: "text", placeholder: "English", showAlways: true },
    {
      key: "status", label: "Status", module: "organization", inputType: "select", placeholder: "Active / Inactive", showAlways: true,
      options: [
        { id: 1, label: "Active", value: "Active" },
        { id: 2, label: "Inactive", value: "Inactive" },
      ]
    },
  ],
  teamMember: [
    { key: "name", label: "Full Name", module: "teamMember", inputType: "text", placeholder: "Full name", showAlways: true },
    { key: "email", label: "Email", module: "teamMember", inputType: "email", placeholder: "email@example.com", validation: "email", showAlways: true },
    { key: "phone", label: "Phone", module: "teamMember", inputType: "tel", placeholder: "+1 (555) 000-0000", validation: "phone", showAlways: true },
    {
      key: "gender", label: "Gender", module: "teamMember", inputType: "select", placeholder: "Select gender", showAlways: true,
      options: [
        { id: 1, label: "Male", value: "Male" },
        { id: 2, label: "Female", value: "Female" },
        { id: 3, label: "Other", value: "Other" },
      ]
    },
    { key: "date_of_birth", label: "Date of Birth", module: "teamMember", inputType: "date", placeholder: "DOB", showAlways: true },
    {
      key: "role", label: "Role", module: "teamMember", inputType: "select", placeholder: "Select role", showAlways: true,
      options: [
        { id: 1, label: "Admin", value: "Admin" },
        { id: 2, label: "Manager", value: "Manager" },
        { id: 3, label: "Member", value: "Member" },
        { id: 4, label: "Agent", value: "Agent" },
      ]
    },
    {
      key: "department", label: "Department", module: "teamMember", inputType: "select", placeholder: "Select department", showAlways: true,
      options: [
        { id: 1, label: "Administration", value: "Administration" },
        { id: 2, label: "Engineering", value: "Engineering" },
        { id: 3, label: "Sales", value: "Sales" },
        { id: 4, label: "Support", value: "Support" },
        { id: 5, label: "Clinical", value: "Clinical" },
      ]
    },
    {
      key: "language", label: "Language", module: "teamMember", inputType: "select", placeholder: "Select language", showAlways: true,
      options: [
        { id: 1, label: "English", value: "English" },
        { id: 2, label: "Spanish", value: "Spanish" },
        { id: 3, label: "French", value: "French" },
        { id: 4, label: "German", value: "German" },
      ]
    },
    {
      key: "country", label: "Country", module: "teamMember", inputType: "select", placeholder: "Select country", showAlways: true,
      options: [
        { id: 1, label: "USA", value: "USA" },
        { id: 2, label: "Canada", value: "Canada" },
        { id: 3, label: "UK", value: "UK" },
        { id: 4, label: "Australia", value: "Australia" },
        { id: 5, label: "India", value: "India" },
      ]
    },
    {
      key: "timezone", label: "Timezone", module: "teamMember", inputType: "select", placeholder: "Select timezone", showAlways: true,
      options: [
        { id: 1, label: "UTC", value: "UTC" },
        { id: 2, label: "EST (UTC-5)", value: "EST" },
        { id: 3, label: "CST (UTC-6)", value: "CST" },
        { id: 4, label: "PST (UTC-8)", value: "PST" },
        { id: 5, label: "IST (UTC+5:30)", value: "IST" },
      ]
    },
    {
      key: "status", label: "Status", module: "teamMember", inputType: "select", placeholder: "Active / Inactive", showAlways: true,
      options: [
        { id: 1, label: "Active", value: "Active" },
        { id: 2, label: "Inactive", value: "Inactive" },
      ]
    },
    { key: "location", label: "Location", module: "teamMember", inputType: "text", placeholder: "Location", showAlways: true },
    { key: "company", label: "Company", module: "teamMember", inputType: "text", placeholder: "Company name", showAlways: true },
    { key: "company_size", label: "Company Size", module: "teamMember", inputType: "text", placeholder: "10-50", showAlways: true },
    { key: "process", label: "Process", module: "teamMember", inputType: "text", placeholder: "Process", showAlways: true },
    { key: "assigned_service", label: "Assigned Service", module: "teamMember", inputType: "text", placeholder: "Assigned service", showAlways: true },
    { key: "next_available_slot", label: "Next Available Slot", module: "teamMember", inputType: "text", placeholder: "Next slot", showAlways: true },
    { key: "npi", label: "NPI ID", module: "teamMember", sectionId: "sec-team-billing", inputType: "text", placeholder: "10-digit NPI", helpText: "This provider's own 10-digit NPI (Type 1).", visibleWhen: [{ key: "@region", op: "neq", value: "IN" }], showAlways: true },
  ],
  scribe: [
    { key: "session_notes", label: "Session Clinical Notes", module: "scribe", inputType: "textarea", placeholder: "Clinical dialogue notes", showAlways: true },
  ],
  invoice: [
    {
      key: "client_name",
      label: "Client",
      module: "invoice",
      sectionId: "sec-inv-details",
      inputType: "crm_bind",
      crmBindConfig: {
        sourceModule: "client",
        displayField: "name",
        secondaryDisplayField: "email",
        selectionMode: "single",
      },
      placeholder: "Select client...",
      required: true,
      showAlways: true,
    },
    { key: "entity", label: "Entity", module: "invoice", sectionId: "sec-inv-details", inputType: "text", placeholder: "Invoice", defaultValue: "Invoice", showAlways: true },
    { key: "created_on_date", label: "Created On Date", module: "invoice", sectionId: "sec-inv-details", inputType: "date", placeholder: "YYYY-MM-DD", showAlways: true },
    {
      key: "title",
      label: "Title",
      module: "invoice",
      sectionId: "sec-inv-details",
      inputType: "string",
      placeholder: "e.g. John Doe_Invoice_2026-10-15",
      showAlways: true,
      formulaConfig: {
        mode: "formula",
        terms: [
          { fieldKey: "client_name", operator: "_" },
          { fieldKey: "entity", operator: "_" },
          { fieldKey: "created_on_date", operator: undefined },
        ],
      },
    },
    { key: "client_email", label: "Client Email", module: "invoice", sectionId: "sec-inv-details", inputType: "email", placeholder: "client@example.com", showAlways: true },
    { key: "client_phone", label: "Client Phone", module: "invoice", sectionId: "sec-inv-details", inputType: "tel", placeholder: "+1 (555) 000-0000", showAlways: true },
    { key: "invoice_number", label: "Invoice Number", module: "invoice", sectionId: "sec-inv-details", inputType: "text", placeholder: "INV-2026-001", required: true, showAlways: true },
    { key: "issue_date", label: "Issue Date", module: "invoice", sectionId: "sec-inv-details", inputType: "date", required: true, showAlways: true },
    { key: "due_date", label: "Due Date", module: "invoice", sectionId: "sec-inv-details", inputType: "date", required: true, showAlways: true },
    {
      key: "payment_mode",
      label: "Payment Mode",
      module: "invoice",
      sectionId: "sec-inv-details",
      inputType: "new_list",
      placeholder: "Select payment method...",
      newListConfig: {
        sourceMode: "basic_list",
        allowSearch: true,
        allowCustomOptions: true,
      },
      options: [
        { id: 1, label: "Bank Transfer", value: "Bank Transfer" },
        { id: 2, label: "Credit / Debit Card", value: "Card" },
        { id: 3, label: "Cash", value: "Cash" },
        { id: 4, label: "UPI", value: "UPI" },
        { id: 5, label: "Stripe", value: "Stripe" },
        { id: 6, label: "PayPal", value: "PayPal" },
      ],
      showAlways: true,
    },
    {
      key: "product_name",
      label: "Product Name",
      module: "invoice",
      sectionId: "sec-inv-items",
      inputType: "crm_bind",
      crmBindConfig: {
        sourceModule: "service",
        displayField: "name",
        selectionMode: "single",
      },
      placeholder: "Select product or service...",
      required: true,
      showAlways: true,
    },
    {
      key: "quantity",
      label: "Quantity",
      module: "invoice",
      sectionId: "sec-inv-items",
      inputType: "number",
      placeholder: "1",
      defaultValue: 1,
      required: true,
      showAlways: true,
    },
    {
      key: "unit_price",
      label: "Price",
      module: "invoice",
      sectionId: "sec-inv-items",
      inputType: "money",
      placeholder: "0.00",
      currency: regionCurrency(),
      defaultValue: 0,
      required: true,
      showAlways: true,
    },
    {
      key: "tax_rate",
      label: "Tax",
      module: "invoice",
      sectionId: "sec-inv-items",
      inputType: "number",
      placeholder: "5",
      defaultValue: 5,
      showAlways: true,
    },
    {
      key: "line_items_summary",
      label: "Line Items (Products / Services)",
      module: "invoice",
      sectionId: "sec-inv-items",
      inputType: "group",
      compositeDisplayMode: "table",
      subFields: [
        {
          id: "product_name",
          name: "Product Name",
          inputType: "crm_bind",
          crmBindConfig: {
            sourceModule: "service",
            displayField: "name",
            selectionMode: "single",
          },
          required: true,
        },
        {
          id: "quantity",
          name: "Quantity",
          inputType: "number",
          placeholder: "1",
          defaultValue: 1,
          required: true,
        },
        {
          id: "unit_price",
          name: "Price",
          inputType: "money",
          currency: regionCurrency(),
          placeholder: "0.00",
          defaultValue: 0,
          required: true,
        },
        {
          id: "discount",
          name: "Discount",
          inputType: "money",
          currency: regionCurrency(),
          placeholder: "0.00",
          defaultValue: 0,
        },
        {
          id: "tax_rate",
          name: "Tax (%)",
          inputType: "number",
          placeholder: "5",
          defaultValue: 5,
        },
      ],
      defaultValue: [
        {
          id: "row_1",
          product_name: "Initial Comprehensive Consultation",
          quantity: 1,
          unit_price: 150,
          discount: 0,
          tax_rate: 5,
        },
      ],
      showAlways: true,
    },
    {
      key: "billing",
      label: "Billing",
      module: "invoice",
      sectionId: "sec-inv-items",
      inputType: "group",
      subFields: [
        {
          id: "line_items_summary",
          name: "Line Items (Products / Services)",
          inputType: "table",
          compositeDisplayMode: "table",
          subFields: [
            {
              id: "product_name",
              name: "Product Name",
              inputType: "crm_bind",
              crmBindConfig: {
                sourceModule: "service",
                displayField: "name",
                selectionMode: "single",
              },
              required: true,
            },
            {
              id: "quantity",
              name: "Quantity",
              inputType: "number",
              placeholder: "1",
              defaultValue: 1,
              required: true,
            },
            {
              id: "unit_price",
              name: "Price",
              inputType: "money",
              currency: regionCurrency(),
              placeholder: "0.00",
              defaultValue: 0,
              required: true,
            },
            {
              id: "discount",
              name: "Discount",
              inputType: "money",
              currency: regionCurrency(),
              placeholder: "0.00",
              defaultValue: 0,
            },
            {
              id: "discount_percent",
              name: "Discount (%)",
              inputType: "number",
              placeholder: "0",
              defaultValue: 0,
            },
            {
              id: "tax_rate",
              name: "Tax (%)",
              inputType: "number",
              placeholder: "5",
              defaultValue: 5,
            },
          ],
          defaultValue: [
            {
              id: "row_1",
              product_name: "Initial Comprehensive Consultation",
              quantity: 1,
              unit_price: 150,
              discount: 0,
              discount_percent: 0,
              tax_rate: 5,
            },
          ],
        } as any,
        {
          id: "discount_applied",
          name: "Additional Discount",
          inputType: "group",
          fullWidth: true,
          subFields: [
            {
              id: "discount_amount",
              name: "Discount Amount",
              inputType: "money",
              currency: regionCurrency(),
              placeholder: "0.00",
              defaultValue: 0,
            },
            {
              id: "discount_percent",
              name: "Discount (%)",
              inputType: "number",
              placeholder: "0",
              defaultValue: 0,
            },
          ],
          defaultValue: { discount_amount: 0, discount_percent: 0 },
        } as any,
      ],
      showAlways: true,
    },
    {
      key: "subtotal",
      label: "Subtotal",
      module: "invoice",
      sectionId: "sec-inv-items",
      inputType: "money",
      placeholder: "0.00",
      currency: regionCurrency(),
      defaultValue: 0,
      showAlways: true,
      formulaConfig: {
        mode: "formula",
        expression: "SUM(line_items.qty * line_items.price - line_items.discount) - additional_discount",
      } as any,
    },
    {
      key: "tax_amount",
      label: "Tax Amount",
      module: "invoice",
      sectionId: "sec-inv-items",
      inputType: "money",
      placeholder: "0.00",
      currency: regionCurrency(),
      defaultValue: 0,
      showAlways: true,
      formulaConfig: {
        mode: "formula",
        expression: "SUM((line_items.qty * line_items.price - line_items.discount) * line_items.tax_rate / 100)",
      } as any,
    },
    {
      key: "payable_amount",
      label: "Payable Amount",
      module: "invoice",
      sectionId: "sec-inv-items",
      inputType: "money",
      placeholder: "0.00",
      currency: regionCurrency(),
      defaultValue: 0,
      showAlways: true,
      formulaConfig: {
        mode: "formula",
        expression: "subtotal + tax_amount",
      } as any,
    },
    { key: "discount_applied", label: "Additional Discount", module: "invoice", sectionId: "sec-inv-items", inputType: "money", placeholder: "0.00", currency: regionCurrency(), defaultValue: 0, showAlways: true },
    { key: "payment_url", label: "Payment Link URL", module: "invoice", sectionId: "sec-inv-payment-link", inputType: "link", placeholder: "https://pay.example.com/...", showAlways: true },
  ],
  payerRate: [
    { key: "code", label: "Service code", module: "payerRate", sectionId: "sec-payer-rate", inputType: "cpt_code", required: true, helpText: "The CPT or HCPCS code from your products and services.", showAlways: true },
    { key: "modifier", label: "Modifier", module: "payerRate", sectionId: "sec-payer-rate", inputType: "text", placeholder: "e.g. 95", helpText: "Add only if the payer pays a different amount with this modifier, such as 95 for telehealth.", showAlways: true },
    { key: "plan", label: "Plan", module: "payerRate", sectionId: "sec-payer-rate", inputType: "select", placeholder: "All plans", helpText: "Choose a plan only if its rate differs.", showAlways: true },
    { key: "rate", label: "Payer rate", module: "payerRate", sectionId: "sec-payer-rate", inputType: "money", currency: "USD", required: true, helpText: "The amount this payer agreed to allow for one unit, from your contract or fee schedule.", showAlways: true },
    { key: "effective_from", label: "Effective from", module: "payerRate", sectionId: "sec-payer-rate", inputType: "date", required: true, helpText: "The first service date this rate applies to.", showAlways: true },
    { key: "effective_to", label: "Effective to", module: "payerRate", sectionId: "sec-payer-rate", inputType: "date", helpText: "Leave empty while the rate is current.", showAlways: true },
  ],
  orgPayer: [
    { key: "payer_name", label: "Select Payer", module: "orgPayer", sectionId: "sec-opayer-details", inputType: "new_list", placeholder: "Select payer...", newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true }, required: true, helpText: "The insurer's official name, as it should appear on claims.", showAlways: true },
    { key: "payer_edi_id", label: "Payer ID (EDI)", module: "orgPayer", sectionId: "sec-opayer-details", inputType: "text", placeholder: "00060", visibleWhen: [{ key: "payer_region", op: "neq", value: "IN" }], helpText: "The electronic payer ID from your clearing house's payer list. A wrong ID sends checks and claims to the wrong insurer.", showAlways: true },
    { key: "payer_kind", label: "Type", module: "orgPayer", sectionId: "sec-opayer-details", inputType: "select", options: ["Commercial", "Medicare", "Medicaid", "Private"].map((v, i) => ({ id: i + 1, label: v, value: v })), helpText: "What kind of payer this is, for example commercial insurer or government program.", showAlways: true },
    { key: "payer_region", label: "Region", module: "orgPayer", sectionId: "sec-opayer-details", inputType: "select", options: [{ id: 1, label: "United States", value: "US" }, { id: 2, label: "India", value: "IN" }], helpText: "The country this payer operates in.", showAlways: true },
    { key: "payer_address", label: "Address", module: "orgPayer", sectionId: "sec-opayer-details", inputType: "text", placeholder: "Street, city, state, postal code", helpText: "The address where this insurer takes claims, including the postal code.", showAlways: true },
    { key: "payer_policies", label: "Supported Policies", module: "orgPayer", sectionId: "sec-opayer-details", inputType: "multiselect", selectionMode: "multiple", placeholder: "Select supported policies...", options: ["Gold PPO", "Silver HMO", "HDHP Saver", "PPO", "HMO", "EPO", "POS", "Medicare Advantage", "Medicaid", "Individual Health", "Family Floater", "Corporate Group"].map((v, i) => ({ id: i + 1, label: v, value: v })), helpText: "The plans from this insurer that your clinic accepts.", showAlways: true },
    { key: "payer_phone", label: "Contact phone", module: "orgPayer", sectionId: "sec-opayer-contact", inputType: "tel", placeholder: "+1 (555) 000-0000", helpText: "The provider helpline staff call to check cover or follow up a claim.", showAlways: true },
    { key: "payer_email", label: "Contact email", module: "orgPayer", sectionId: "sec-opayer-contact", inputType: "email", placeholder: "claims@payer.com", helpText: "The address for claim questions and documents.", showAlways: true },
    { key: "payer_preauth_email", label: "Preauth email", module: "orgPayer", sectionId: "sec-opayer-contact", inputType: "email", placeholder: "preauth@payer.com", helpText: "The address for pre-auth requests, if the insurer takes them by email.", showAlways: true },
    { key: "payer_hard_copy", label: "Hard copy required", module: "orgPayer", sectionId: "sec-opayer-contact", inputType: "yes_no", helpText: "Choose Yes if this insurer also needs signed paper claim documents by courier.", showAlways: true },
  ],
  claim: claimRegistrySeeds().fields,
  payer: [
    { key: "payer", label: "Select Payer", module: "payer", sectionId: "sec-payer-coverage", inputType: "new_list", placeholder: "Select payer...", required: true, newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true }, options: POPULAR_PAYERS.map((p, i) => ({ id: i + 1, label: p.name, value: p.id })), helpText: "Choose the insurance company named on the card. If it is not listed, type the name to add it.", showAlways: true },
    { key: "payer_id", label: "Payer ID", module: "payer", sectionId: "sec-payer-coverage", inputType: "text", readOnly: true, visibleWhen: [{ key: "@region", op: "neq", value: "IN" }], helpText: "The insurer's electronic ID used to send checks and claims. It fills in when you pick the payer.", showAlways: true },
    { key: "policy_name", label: "Plan name", module: "payer", sectionId: "sec-payer-coverage", inputType: "new_list", placeholder: "Select plan name...", newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true }, options: ["Gold PPO", "Silver HMO", "HDHP Saver"].map((v, i) => ({ id: i + 1, label: v, value: v })), visibleWhen: [{ key: "payer", op: "truthy" }], helpText: "The name of the plan or product printed on the card, for example \"Blue Choice PPO\". This is not a number.", helpTextIN: "The product name on the policy, for example \"Family Health Optima\". This is not the policy number.", showAlways: true },
    { key: "covers", label: "Covers", module: "payer", sectionId: "sec-payer-coverage", inputType: "select", required: true, options: [{ id: 1, label: "Medical", value: "medical" }, { id: 2, label: "Vision", value: "vision" }, { id: 3, label: "Dental", value: "dental" }], defaultValue: "medical" as any, helpText: "What this insurance pays for: Medical, Vision or Dental. Add a separate payer for each.", showAlways: true },
    { key: "plan_type", label: "Plan Type", module: "payer", sectionId: "sec-payer-coverage", inputType: "select", options: ["PPO", "HMO", "EPO", "POS", "Medicare", "Medicaid", "Other"].map((v, i) => ({ id: i + 1, label: v, value: v })), helpText: "The kind of plan printed on the card, such as PPO or HMO. Leave empty if you cannot find it.", helpTextIN: "Individual, family floater, employer group or government scheme.", showAlways: true },
    { key: "member_id", label: "Member ID", module: "payer", sectionId: "sec-payer-coverage", inputType: "text", placeholder: "Member ID", required: true, helpText: "Copy the ID exactly as printed on the card, including letters, leading zeros and any prefix.", helpTextIN: "The ID on the e-card or TPA card. It identifies this patient within the policy.", showAlways: true },
    { key: "group_number", label: "Group Number", module: "payer", sectionId: "sec-payer-coverage", inputType: "text", placeholder: "Group #", visibleWhen: [{ key: "@region", op: "neq", value: "IN" }], helpText: "The employer or group plan number on the card, often marked \"Group\" or \"GRP\". Leave empty if there is none.", showAlways: true },
    { key: "tpa_name", label: "TPA", module: "payer", sectionId: "sec-payer-coverage", inputType: "text", placeholder: "TPA name", visibleWhen: [{ key: "@region", op: "eq", value: "IN" }], helpTextIN: "The company that handles claims for the insurer, such as Medi Assist, if the card names one. Leave empty if the insurer handles claims itself.", showAlways: true },
    { key: "policy_no", label: "Policy no.", module: "payer", sectionId: "sec-payer-coverage", inputType: "text", placeholder: "Policy number", required: true, visibleWhen: [{ key: "@region", op: "eq", value: "IN" }], helpTextIN: "The policy number on the policy document or e-card. It identifies the contract and is needed for pre-auth and claims.", showAlways: true },
    { key: "corporate_name", label: "Corporate name", module: "payer", sectionId: "sec-payer-coverage", inputType: "text", placeholder: "Corporate name", visibleWhen: [{ key: "@region", op: "eq", value: "IN" }, { key: "plan_type", op: "eq", value: "Group (employer)" }], helpTextIN: "The employer that bought the group policy.", showAlways: true },
    { key: "employee_id", label: "Employee ID", module: "payer", sectionId: "sec-payer-coverage", inputType: "text", placeholder: "Employee ID", visibleWhen: [{ key: "@region", op: "eq", value: "IN" }, { key: "plan_type", op: "eq", value: "Group (employer)" }], helpTextIN: "The patient's or policyholder's employee number at that employer.", showAlways: true },
    { key: "effective_date", label: "Effective Date", module: "payer", sectionId: "sec-payer-coverage", inputType: "date", helpText: "The date this cover started, from the card or policy.", showAlways: true },
    { key: "expiry_date", label: "Expiry Date", module: "payer", sectionId: "sec-payer-coverage", inputType: "date", helpText: "The last date of cover. Leave empty if the card shows none.", showAlways: true },
    { key: "priority", label: "Priority", module: "payer", sectionId: "sec-payer-coverage", inputType: "select", options: [{ id: 1, label: "Primary", value: "primary" }, { id: 2, label: "Secondary", value: "secondary" }, { id: 3, label: "Tertiary", value: "tertiary" }], defaultValue: "primary" as any, helpText: "Which insurer is billed first. Primary pays first, then Secondary, then Tertiary.", showAlways: true },
    { key: "patient_dob", label: "Patient's date of birth", module: "payer", sectionId: "sec-payer-coverage", inputType: "date", required: true, visibleWhen: [{ key: "@needsPatientDob", op: "truthy" }], helpText: "Insurers match it with the ID to find the right person. Saved to the patient's profile.", showAlways: true },
    { key: "relationship", label: "Relationship to patient", module: "payer", sectionId: "sec-payer-subscriber", inputType: "select", required: true, options: ["Self", "Spouse", "Child", "Parent", "Other"].map((v, i) => ({ id: i + 1, label: v, value: v })), defaultValue: "Self" as any, helpText: "How the patient is related to the policyholder. Choose Self if the policy is in the patient's own name.", showAlways: true },
    { key: "subscriber_dob", label: "Policyholder's date of birth", module: "payer", sectionId: "sec-payer-subscriber", inputType: "date", visibleWhen: [{ key: "relationship", op: "neq", value: "Self" }], helpText: "The policyholder's date of birth, not the patient's. Insurers use it to find the policy.", showAlways: true },
    { key: "subscriber_name", label: "Policyholder's name", module: "payer", sectionId: "sec-payer-subscriber", inputType: "text", placeholder: "Policyholder's full name", visibleWhen: [{ key: "relationship", op: "neq", value: "Self" }], helpText: "The policyholder's full name as written on the card.", showAlways: true },
    { key: "card_front", label: "Front", module: "payer", sectionId: "sec-payer-card", inputType: "file", helpText: "A clear photo or scan of the front of the card, with every number readable.", helpTextIN: "A clear photo or scan of the e-card or card front.", showAlways: true },
    { key: "card_back", label: "Back", module: "payer", sectionId: "sec-payer-card", inputType: "file", helpText: "The back of the card, where claim addresses and phone numbers are usually printed.", showAlways: true },
    { key: "eligibility_status", label: "Status", module: "payer", sectionId: "sec-pay-eligibility", inputType: "text", readOnly: true, showAlways: true },
    { key: "eligibility_checked_at", label: "Checked on", module: "payer", sectionId: "sec-pay-eligibility", inputType: "date_time", readOnly: true, visibleWhen: [{ key: "eligibility_checked_at", op: "truthy" }], showAlways: true },
    { key: "eligibility_service_date", label: "Cover checked for", module: "payer", sectionId: "sec-pay-eligibility", inputType: "date", readOnly: true, visibleWhen: [{ key: "eligibility_service_date", op: "truthy" }], showAlways: true },
    { key: "copay", label: "Copay", module: "payer", sectionId: "sec-pay-eligibility", inputType: "money", readOnly: true, visibleWhen: [{ key: "@region", op: "neq", value: "IN" }, { key: "copay", op: "truthy" }], showAlways: true },
    { key: "coinsurance", label: "Coinsurance %", module: "payer", sectionId: "sec-pay-eligibility", inputType: "number", readOnly: true, visibleWhen: [{ key: "@region", op: "neq", value: "IN" }, { key: "coinsurance", op: "truthy" }], showAlways: true },
    { key: "deductible_left", label: "Deductible left", module: "payer", sectionId: "sec-pay-eligibility", inputType: "money", readOnly: true, visibleWhen: [{ key: "@region", op: "neq", value: "IN" }, { key: "deductible_left", op: "truthy" }], showAlways: true },
    { key: "cover_left", label: "Cover left", module: "payer", sectionId: "sec-pay-eligibility", inputType: "money", readOnly: true, visibleWhen: [{ key: "@region", op: "eq", value: "IN" }, { key: "cover_left", op: "truthy" }], showAlways: true },
    { key: "copay_percent", label: "Co-pay %", module: "payer", sectionId: "sec-pay-eligibility", inputType: "number", readOnly: true, visibleWhen: [{ key: "@region", op: "eq", value: "IN" }, { key: "copay_percent", op: "truthy" }], showAlways: true },
    { key: "room_rent_limit", label: "Room rent limit", module: "payer", sectionId: "sec-pay-eligibility", inputType: "text", readOnly: true, visibleWhen: [{ key: "@region", op: "eq", value: "IN" }, { key: "room_rent_limit", op: "truthy" }], showAlways: true },
  ],
  eligibility: eligibilityRegistrySeeds().fields,
  encounter: [
    { key: "enc_type", label: "Encounter type", module: "encounter", sectionId: "sec-enc-details", inputType: "new_list", required: true, newListConfig: { sourceMode: "basic_list", allowSearch: true, allowCustomOptions: true }, options: ["Doctor consultation", "Optical", "Pharmacy", "Procedure", "Imaging"].map((v, i) => ({ id: i + 1, label: v, value: v })), showAlways: true },
    { key: "enc_provider_name", label: "Provider", module: "encounter", sectionId: "sec-enc-details", inputType: "text", showAlways: true },
    { key: "enc_started_at", label: "Started", module: "encounter", sectionId: "sec-enc-details", inputType: "date_time", showAlways: true },
    { key: "enc_place_of_service", label: "Place of service", module: "encounter", sectionId: "sec-enc-details", inputType: "select", options: [{ id: 1, label: "11 - Office", value: "11" }, { id: 2, label: "02 - Telehealth", value: "02" }, { id: 3, label: "22 - Outpatient hospital", value: "22" }], showAlways: true },
    { key: "enc_ordered_in", label: "Ordered in", module: "encounter", sectionId: "sec-enc-details", inputType: "text", showAlways: true },
    // Exam sections reuse the ophthalmology seeds, with the same industry rule they have today.
    ...OPHTHO_PROCESS_FIELDS.filter((f) => ENCOUNTER_EXAM_KEYS.has(f.key)).map((f) => ({ ...f, module: "encounter" as FieldModule, sectionId: ENCOUNTER_EXAM_SECTION_OF.get(f.key) })),
  ],
  payment: [
    { key: "payment_id", label: "Payment ID", module: "payment", sectionId: "sec-pay-details", inputType: "text", placeholder: "pay_1", showAlways: true },
    { key: "payment_amount", label: "Amount", module: "payment", sectionId: "sec-pay-details", inputType: "money", currency: regionCurrency(), placeholder: "0.00", showAlways: true },
    { key: "payment_date", label: "Payment Date", module: "payment", sectionId: "sec-pay-details", inputType: "text", showAlways: true },
    { key: "payment_method", label: "Payment Method", module: "payment", sectionId: "sec-pay-details", inputType: "text", showAlways: true },
    { key: "payment_type", label: "Payment Type", module: "payment", sectionId: "sec-pay-details", inputType: "text", showAlways: true },
    { key: "client_name", label: "Client", module: "payment", sectionId: "sec-pay-parties", inputType: "text", showAlways: true },
    { key: "invoice_ref", label: "Entity", module: "payment", sectionId: "sec-pay-parties", inputType: "text", showAlways: true },
    { key: "insurance_provider", label: "Insurance Provider", module: "payment", sectionId: "sec-pay-parties", inputType: "text", showAlways: true },
    { key: "payment_reference", label: "Reference / TXN ID", module: "payment", sectionId: "sec-pay-reference", inputType: "text", showAlways: true },
    { key: "payment_note", label: "Notes", module: "payment", sectionId: "sec-pay-reference", inputType: "textarea", showAlways: true },
  ],
};

export function getLiveTeamMembers() {
  const list = new Set<string>();

  // Try loading from settings_allUsers
  try {
    const raw = sessionStorage.getItem("settings_allUsers");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((u: any) => {
          if (u.name) list.add(u.name);
        });
      }
    }
  } catch { }

  // Try loading from userManagement_users
  try {
    const raw = sessionStorage.getItem("userManagement_users");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((u: any) => {
          if (u.name) list.add(u.name);
        });
      }
    }
  } catch { }

  // Fallbacks
  const fallbacks = [
    "John Smith",
    "Sarah Johnson",
    "Emily Davis",
    "Dr. Robert Martinez",
    "Lisa Anderson",
    "Admin User",
    "Sarah Manager",
    "John Agent"
  ];
  fallbacks.forEach(name => list.add(name));

  return Array.from(list).map((name, idx) => ({
    id: idx + 1,
    label: name,
    value: name
  }));
}

export const SYSTEM_SECTIONS: Record<Exclude<FieldModule, "deal">, SectionDefinition[]> = {
  client: [
    {
      id: "sec-patient-general",
      title: "General Information",
      description: "Patient demographics, clinical profile, and referral information",
      module: "client",
      source: "system",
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
      contactCategories: ["Patient"],
      createdAt: 0,
    },
    {
      id: "sec-patient-responsible",
      title: "Responsible Parties",
      description: "Financial guarantor, related persons, and emergency contact",
      module: "client",
      source: "system",
      fieldKeys: ["financial_guarantor_group", "related_persons_group", "emergency_contact_group"],
      contactCategories: ["Patient"],
      createdAt: 0,
    },
    {
      id: "sec-patient-insurance",
      title: "Insurance Providers",
      description: "Active and archived insurance policies",
      module: "client",
      source: "system",
      fieldKeys: ["active_insurances_group", "archived_insurances_group"],
      contactCategories: ["Patient"],
      createdAt: 0,
    },
    {
      id: "sec-patient-pharmacy",
      title: "Preferred Pharmacy",
      description: "Preferred pharmacy name, address, and contact details",
      module: "client",
      source: "system",
      fieldKeys: ["preferred_pharmacy_group"],
      contactCategories: ["Patient"],
      createdAt: 0,
    },
    {
      id: "sec-general-info",
      title: "General Information",
      description: "Basic contact identity and contact information",
      module: "client",
      source: "system",
      fieldKeys: ["name", "contact_type", "email", "phone", "location", "country"],
      contactCategories: ["Lead", "Supplier", "Vendor"],
      createdAt: 0,
    },
    {
      id: "sec-company-role",
      title: "Company & Role",
      description: "Organization details and job position",
      module: "client",
      source: "system",
      fieldKeys: ["company", "role"],
      contactCategories: ["Lead", "Supplier", "Vendor"],
      createdAt: 0,
    },
    {
      id: "sec-process-pipeline",
      title: "Processes & Pipeline",
      description: "Assigned processes and workflow state",
      module: "client",
      source: "system",
      fieldKeys: ["status", "processes"],
      contactCategories: ["Lead", "Patient", "Supplier", "Vendor"],
      createdAt: 0,
    },
    {
      id: "sec-lead-qualification",
      title: "Lead Qualification",
      description: "Lead score, budget, and source tracking",
      module: "client",
      source: "system",
      fieldKeys: ["lead_source", "lead_score", "estimated_budget"],
      contactCategories: ["Lead"],
      createdAt: 0,
    },
    {
      id: "sec-abha-details",
      title: "ABDM / ABHA Details",
      description: "Ayushman Bharat Health Account verification and details",
      module: "client",
      source: "system",
      fieldKeys: ["abha_number", "abha_address", "abha_status", "abha_verified_at", "abha_card", "patient_address", "patient_district", "patient_state", "patient_pin_code"],
      contactCategories: ["Patient", "Lead", "Client"],
      createdAt: 0,
    },
    {
      id: "sec-ad-lead-attribution",
      title: "Ad Lead Attribution",
      description: "Facebook, Instagram, and Google Ads attribution and form answers",
      module: "client",
      source: "system",
      fieldKeys: ["ad_platform", "ad_form_name", "ad_campaign", "ad_set", "ad_name", "ad_consent", "ad_form_answers"],
      contactCategories: ["Lead", "Patient"],
      createdAt: 0,
    },
    {
      id: "sec-supplier-logistics",
      title: "Supplier Logistics",
      description: "Supply category, delivery lead times, and payment terms",
      module: "client",
      source: "system",
      fieldKeys: ["supply_category", "delivery_lead_time", "payment_terms"],
      contactCategories: ["Supplier"],
      createdAt: 0,
    },
    {
      id: "sec-vendor-compliance",
      title: "Vendor Compliance & SLA",
      description: "Contract ID, compliance audit status, and SLA ratings",
      module: "client",
      source: "system",
      fieldKeys: ["vendor_contract_id", "vendor_compliance_status", "vendor_sla_rating"],
      contactCategories: ["Vendor"],
      createdAt: 0,
    },
    {
      id: "sec-custom-fields",
      title: "Custom Fields",
      description: "User-defined custom contact properties",
      module: "client",
      source: "system",
      fieldKeys: [],
      contactCategories: ["Lead", "Patient", "Supplier", "Vendor"],
      createdAt: 0,
    },
  ],
  process: [
    ...OPHTHO_SECTIONS,
    {
      id: "sec-process-info",
      title: "Process Information",
      description: "Core workflow metadata and priority",
      module: "process",
      source: "system",
      fieldKeys: ["title", "type", "priority", "responsible"],
      createdAt: 0,
    },
    {
      id: "sec-timeline",
      title: "Timeline & Deadlines",
      description: "Creation dates and deadline tracking",
      module: "process",
      source: "system",
      fieldKeys: ["createdDate", "deadline"],
      createdAt: 0,
    },
    {
      id: "sec-process-custom",
      title: "Custom Parameters",
      description: "Custom parameters and step attributes",
      module: "process",
      source: "system",
      fieldKeys: [],
      createdAt: 0,
    },
  ],
  appointment: [
    { id: "sec-appt-details", title: "Appointment Details", description: "Title, client, team member, and service", module: "appointment", source: "system", fieldKeys: ["title", "description", "client_name", "provider", "service", "appointment_type"], createdAt: 0 },
    { id: "sec-appt-schedule", title: "Date & Slots", description: "Appointment date, time, duration, and time zone", module: "appointment", source: "system", fieldKeys: ["appointment_date", "appointment_time", "duration", "timezone"], createdAt: 0 },
    { id: "sec-appt-location", title: "Location & Channel", description: "Clinic room or teleconsultation channel", module: "appointment", source: "system", fieldKeys: ["location", "room_number", "meeting_channel", "meeting_url"], createdAt: 0 },
    { id: "sec-appt-payment", title: "Payment", description: "Service price, advance, and balance", module: "appointment", source: "system", fieldKeys: ["payment_status", "service_price", "advance_amount", "balance_amount"], createdAt: 0 },
  ],
  call: [
    {
      id: "sec-call-meta",
      title: "Call Metadata",
      description: "Caller number, duration, direction, and agent",
      module: "call",
      source: "system",
      fieldKeys: ["callerName", "phoneNumber", "duration", "status"],
      createdAt: 0,
    },
    {
      id: "sec-call-outcome",
      title: "Outcome & Analysis",
      description: "Call sentiment, recording, and summary",
      module: "call",
      source: "system",
      fieldKeys: ["sentiment", "recording", "notes"],
      createdAt: 0,
    },
    {
      id: "sec-call-custom",
      title: "Custom Fields",
      description: "Additional call custom properties",
      module: "call",
      source: "system",
      fieldKeys: [],
      createdAt: 0,
    },
  ],
  service: [
    {
      id: "sec-service-info",
      title: "Service Details",
      description: "Service name, category, CPT code, and description",
      module: "service",
      source: "system",
      fieldKeys: ["name", "category", "description"],
      createdAt: 0,
    },
    {
      id: "sec-service-billing",
      title: "Billing codes",
      description: "Copied to the encounter, where staff can change them. Diagnosis (ICD-10) is added in the encounter.",
      module: "service",
      source: "system",
      fieldKeys: ["codeSystem", "cptCode", "defaultModifiers", "defaultUnits", "billTo", "priorAuthRequired"],
      createdAt: 0,
    },
    {
      id: "sec-service-pricing",
      title: "Pricing & Duration",
      description: "Duration, pricing, currency, and taxes",
      module: "service",
      source: "system",
      fieldKeys: ["duration", "price", "tax"],
      createdAt: 0,
    },
    {
      id: "sec-service-assignment",
      title: "Staff & Availability",
      description: "Responsible team members and booking availability",
      module: "service",
      source: "system",
      fieldKeys: ["assignedEmployees"],
      createdAt: 0,
    },
  ],
  organization: [
    {
      id: "sec-org-basic",
      title: "Basic Info",
      description: "Organization identity, industry category, industry, and main location",
      module: "organization",
      source: "system",
      fieldKeys: ["org_name", "industryCategory", "industry", "location"],
      createdAt: 0,
    },
    {
      id: "sec-org-locations",
      title: "Organization Locations",
      description: "Physical and virtual branch locations, operational addresses, and scheduling",
      module: "organization",
      source: "system",
      fieldKeys: [],
      createdAt: 0,
    },
    {
      id: "sec-org-contact-billing",
      title: "Billing info",
      description: "Official contact numbers, emails, addresses, and registration details",
      module: "organization",
      source: "system",
      fieldKeys: ["email", "phone", "timezone", "address", "billing_address", "billingContactName", "billingContactEmail", "registrationNumber", "npi", "website"],
      createdAt: 0,
    },
    {
      id: "sec-org-custom",
      title: "Custom Fields",
      description: "User-defined custom organization parameters",
      module: "organization",
      source: "system",
      fieldKeys: [],
      createdAt: 0,
    },
  ],
  teamMember: [
    {
      id: "sec-team-basic",
      title: "Basic Info",
      description: "Member personal info, contact info, role, department, country, and timezone",
      module: "teamMember",
      source: "system",
      fieldKeys: ["name", "email", "phone", "gender", "date_of_birth", "role", "department", "language", "country", "timezone", "status"],
      createdAt: 0,
    },
    {
      id: "sec-team-billing",
      title: "Billing details",
      description: "Provider billing identifiers",
      module: "teamMember",
      source: "system",
      fieldKeys: ["npi"],
      createdAt: 0,
    },
    {
      id: "sec-team-custom",
      title: "Custom Fields",
      description: "User-defined custom team member properties",
      module: "teamMember",
      source: "system",
      fieldKeys: [],
      createdAt: 0,
    },
  ],
  scribe: [
    {
      id: "sec-patient-info",
      title: "Patient Information",
      description: "Demographics, age, sex, and visit date",
      module: "scribe",
      source: "system",
      fieldKeys: ["patient_name", "patient_age_sex", "consultation_date", "patient_id"],
      createdAt: 0,
    },
    {
      id: "sec-complaint",
      title: "Chief Complaint",
      description: "Presenting symptoms and symptom duration",
      module: "scribe",
      source: "system",
      fieldKeys: ["symptoms", "complaint_duration"],
      createdAt: 0,
    },
    {
      id: "sec-diagnosis",
      title: "Diagnosis & Clinical Findings",
      description: "Primary diagnosis, ICD-10 code, and examination notes",
      module: "scribe",
      source: "system",
      fieldKeys: ["primary_diagnosis", "icd_code", "diagnosis_type", "clinical_findings"],
      createdAt: 0,
    },
    {
      id: "sec-medications",
      title: "Medications",
      description: "Prescribed drugs, dosage, frequency, and duration table",
      module: "scribe",
      source: "system",
      fieldKeys: ["med_name", "med_strength", "med_form", "med_dosage", "med_frequency", "med_duration", "med_route"],
      createdAt: 0,
    },
    {
      id: "sec-follow-up",
      title: "Instructions & Follow-up",
      description: "Care advice, warnings, prognosis, and return review",
      module: "scribe",
      source: "system",
      fieldKeys: ["patient_instructions", "patient_precautions", "prognosis_status", "expected_course", "complication_risk", "follow_up_review", "follow_up_criteria"],
      createdAt: 0,
    },
  ],
  invoice: [
    {
      id: "sec-inv-details",
      title: "Client Detail",
      description: "Client contact coordinates and invoice terms",
      module: "invoice",
      source: "system",
      fieldKeys: [
        "client_name",
        "client_email",
        "client_phone",
        "invoice_number",
        "issue_date",
        "due_date",
        "payment_mode",
      ],
      createdAt: 0,
    },
    {
      id: "sec-inv-items",
      title: "Product",
      description: "Itemized services, consultation rates, discounts, and totals",
      module: "invoice",
      source: "system",
      fieldKeys: [
        "line_items_summary",
      ],
      createdAt: 0,
    },
    {
      id: "sec-inv-custom",
      title: "Custom Fields",
      description: "Additional user-defined invoice custom properties",
      module: "invoice",
      source: "system",
      fieldKeys: [],
      createdAt: 0,
    },
  ],
  claim: claimRegistrySeeds().sections,
  payerRate: [
    { id: "sec-payer-rate", title: "Rate details", description: "Agreed insurer rate for a service code", module: "payerRate", source: "system", fieldKeys: ["code", "modifier", "plan", "rate", "effective_from", "effective_to"], createdAt: 0 },
  ],
  orgPayer: [
    { id: "sec-opayer-details", title: "Payer details", description: "An insurer your clinic works with. Staff pick from this list for patients.", module: "orgPayer", source: "system", fieldKeys: ["payer_name", "payer_edi_id", "payer_kind", "payer_region", "payer_address", "payer_policies"], createdAt: 0 },
    { id: "sec-opayer-contact", title: "Contact and submission", description: "How to reach this insurer and send pre-auth requests and claims.", module: "orgPayer", source: "system", fieldKeys: ["payer_phone", "payer_email", "payer_preauth_email", "payer_hard_copy"], createdAt: 0 },
  ],
  payer: [
    { id: "sec-payer-coverage", title: "Coverage details", description: "The patient's insurance, copied from their insurance card or policy document.", module: "payer", source: "system", fieldKeys: ["payer", "payer_id", "policy_name", "covers", "plan_type", "member_id", "group_number", "tpa_name", "policy_no", "corporate_name", "employee_id", "effective_date", "expiry_date", "priority"], createdAt: 0 },
    { id: "sec-payer-subscriber", title: "Subscriber", description: "The person who holds the policy. This may be the patient or a family member.", module: "payer", source: "system", fieldKeys: ["relationship", "subscriber_dob", "subscriber_name"], createdAt: 0 },
    { id: "sec-payer-card", title: "Insurance card", description: "Photos of the card so staff can check the IDs later without asking again.", module: "payer", source: "system", fieldKeys: ["card_front", "card_back"], createdAt: 0 },
    { id: "sec-pay-eligibility", title: "Latest eligibility", module: "payer", source: "system", fieldKeys: ["eligibility_status", "eligibility_checked_at", "eligibility_service_date", "copay", "coinsurance", "deductible_left", "cover_left", "copay_percent", "room_rent_limit"], createdAt: 0 },
  ],
  eligibility: eligibilityRegistrySeeds().sections,
  encounter: [
    { id: "sec-enc-details", title: "Encounter details", module: "encounter", source: "system", fieldKeys: ["enc_type", "enc_provider_name", "enc_started_at", "enc_place_of_service", "enc_ordered_in"], createdAt: 0 },
    // Exam sections: the ophthalmology ones, same scoping (industry) as today.
    ...OPHTHO_SECTIONS.filter((x) => ENCOUNTER_EXAM_SECTION_IDS.includes(x.id)).map((x) => ({ ...x, module: "encounter" as FieldModule, processIds: undefined })),
    // These three show tables bound to the encounter, for every clinic type.
    { id: "sec-enc-diagnoses", title: "Diagnoses", module: "encounter", source: "system", fieldKeys: [], createdAt: 0 },
    { id: "sec-enc-services", title: "Services and products", module: "encounter", source: "system", fieldKeys: [], createdAt: 0 },
    { id: "sec-enc-signoff", title: "Sign-off", module: "encounter", source: "system", fieldKeys: [], createdAt: 0 },
  ],
  payment: [
    {
      id: "sec-pay-details",
      title: "Payment Details",
      description: "Amount, date, method and type",
      module: "payment",
      source: "system",
      fieldKeys: ["payment_id", "payment_amount", "payment_date", "payment_method", "payment_type"],
      createdAt: 0,
    },
    {
      id: "sec-pay-parties",
      title: "Client & Entity",
      description: "Who paid and what it is for",
      module: "payment",
      source: "system",
      fieldKeys: ["client_name", "invoice_ref", "insurance_provider"],
      createdAt: 0,
    },
    {
      id: "sec-pay-reference",
      title: "Reference & Notes",
      description: "Transaction reference and notes",
      module: "payment",
      source: "system",
      fieldKeys: ["payment_reference", "payment_note"],
      createdAt: 0,
    },
  ],
};

interface FieldRegistryContextValue {
  getSystemFields: (module: FieldModule) => FieldDefinition[];
  getCustomFields: (module: FieldModule) => FieldDefinition[];
  getAllFields: (module: FieldModule) => FieldDefinition[];
  getFieldsForOrg: (module: FieldModule, org?: OrgScopeFilter | null, processId?: string) => FieldDefinition[];
  addCustomField: (module: FieldModule, field: Omit<FieldDefinition, "id" | "source" | "createdAt"> & { source?: "system" | "custom" | "template"; createdIn?: "admin" | "client" }) => FieldDefinition;
  updateCustomField: (module: FieldModule, id: number, patch: Partial<FieldDefinition>) => void;
  deleteCustomField: (module: FieldModule, id: number) => void;

  // Sections
  getSystemSections: (module: FieldModule) => SectionDefinition[];
  getCustomSections: (module: FieldModule) => SectionDefinition[];
  getAllSections: (module: FieldModule) => SectionDefinition[];
  getSectionsForOrg: (module: FieldModule, org?: OrgScopeFilter | null, processId?: string) => SectionDefinition[];
  addCustomSection: (module: FieldModule, section: Omit<SectionDefinition, "id" | "source" | "createdAt"> & { source?: "system" | "custom" | "template"; createdIn?: "admin" | "client" }) => SectionDefinition;
  updateCustomSection: (module: FieldModule, id: string, patch: Partial<SectionDefinition>) => void;
  deleteCustomSection: (module: FieldModule, id: string) => void;
  assignFieldToSection: (module: FieldModule, sectionId: string, fieldKey: string) => void;
  removeFieldFromSection: (module: FieldModule, sectionId: string, fieldKey: string) => void;
}

const globalForContext = typeof window !== "undefined" ? (window as any) : (globalThis as any);
const FieldRegistryContext: React.Context<FieldRegistryContextValue | null> =
  globalForContext.__MANTRA_FIELD_REGISTRY_CONTEXT__ ||
  (globalForContext.__MANTRA_FIELD_REGISTRY_CONTEXT__ = createContext<FieldRegistryContextValue | null>(null));


function normalizeModuleKey(raw: any): Exclude<FieldModule, "deal"> {
  if (!raw || typeof raw !== "string") return "client";
  const lower = raw.toLowerCase().trim();
  if (lower === "client" || lower === "clients") return "client";
  if (lower === "process" || lower === "processes" || lower === "deal" || lower === "deals") return "process";
  if (lower === "appointment" || lower === "appointments") return "appointment";
  if (lower === "call" || lower === "calls" || lower === "call logs" || lower === "call_logs") return "call";
  if (lower === "service" || lower === "services" || lower === "products / services" || lower === "product") return "service";
  if (lower === "organization" || lower === "organizations" || lower === "organisation") return "organization";
  if (lower === "teammember" || lower === "team_member" || lower === "team member" || lower === "team members") return "teamMember";
  if (lower === "scribe" || lower === "ai scribe" || lower === "ai_scribe") return "scribe";
  if (lower === "invoice" || lower === "invoices") return "invoice";
  if (lower === "claim" || lower === "claims" || lower === "insurance" || lower === "insurance & claims" || lower === "insurance_claims") return "claim";
  if (lower === "payment" || lower === "payments") return "payment";
  if (lower === "payer" || lower === "payers") return "payer";
  if (lower === "encounter" || lower === "encounters") return "encounter";
  if (lower === "orgpayer" || lower === "claimpayer" || lower === "claimpayers") return "orgPayer";
  if (lower === "eligibility" || lower === "eligibilities") return "eligibility";
  return "client";
}

export function sanitizeFieldDefinition(f: any, fallbackModule: Exclude<FieldModule, "deal"> = "client"): FieldDefinition {
  const targetModule = f.module ? normalizeModuleKey(f.module) : fallbackModule;
  const rawType = f.inputType;
  let normalizedType: FieldInputType = rawType || "text";
  let normalizedSelectionMode = f.selectionMode;

  if (rawType === "select") {
    normalizedType = "list_select";
    if (!normalizedSelectionMode) normalizedSelectionMode = "single";
  } else if (rawType === "multiselect") {
    normalizedType = "list_select";
    if (!normalizedSelectionMode) normalizedSelectionMode = "multiple";
  } else if (rawType === "list") {
    normalizedType = "list_select";
    if (!normalizedSelectionMode) normalizedSelectionMode = "single";
  } else if (rawType === "group_repeatable" || rawType === "group" || rawType === "table") {
    if (f.compositeDisplayMode === "table" || rawType === "table") {
      normalizedType = "table";
    } else if (f.compositeDisplayMode === "group") {
      normalizedType = "group_repeatable";
    } else {
      normalizedType = rawType as FieldInputType;
    }
  } else if (rawType === "list_open" && (f.listEntryType === "structured" || f.compositeDisplayMode !== undefined || (f.subFields && f.subFields.length > 0))) {
    normalizedType = f.compositeDisplayMode === "table" ? "table" : "group_repeatable";
  }

  const isStructured =
    rawType === "group_repeatable" ||
    f.listEntryType === "structured" ||
    f.entryType === "structured";

  return {
    id:
      typeof f.id === "number"
        ? f.id
        : typeof f.id === "string" && !isNaN(Number(f.id))
          ? Number(f.id)
          : Date.now() + Math.floor(Math.random() * 1000),
    key: f.key || (f.label || f.name || "field").toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, ""),
    label: f.label || f.name || "Untitled Field",
    module: targetModule,
    source: f.source === "system" || (typeof f.id === "number" && f.id < 0) || (f.key && SYSTEM_FIELD_KEYS.has(f.key))
      ? "system"
      : f.source === "template"
        ? "template"
        : f.source === "custom" && f.createdIn === "client"
          ? "custom"
          : f.createdIn === "client"
            ? "custom"
            : "template",
    createdIn: f.createdIn || (f.source === "custom" && f.createdIn === "client" ? "client" : "admin"),
    inputType: normalizedType,
    placeholder: f.placeholder || "",
    tooltip: f.tooltip || f.helpText || undefined,
    validation: f.validation || "",
    options: Array.isArray(f.options)
      ? f.options.map((opt: any, idx: number) =>
        typeof opt === "string" ? { id: idx + 1, label: opt, value: opt } : opt
      )
      : undefined,
    tableColumns: f.tableColumns,
    sectionId: f.sectionId,
    required: f.required ?? f.isRequired ?? false,
    requiredStages: Array.isArray(f.requiredStages) && f.requiredStages.length > 0 ? f.requiredStages : undefined,
    userVisibility: f.userVisibility !== false,
    visibleToUserIds: Array.isArray(f.visibleToUserIds) ? f.visibleToUserIds : undefined,
    visibleToDepartmentIds: Array.isArray(f.visibleToDepartmentIds) ? f.visibleToDepartmentIds : undefined,
    visibilityType: f.visibilityType || (Array.isArray(f.visibleToDepartmentIds) && f.visibleToDepartmentIds.length > 0 ? "department" : Array.isArray(f.visibleToUserIds) && f.visibleToUserIds.length > 0 ? "user" : "all"),
    showAlways: f.showAlways !== false,
    visibleToRecordIds: f.visibleToRecordIds,
    sourceFormId: f.sourceFormId,
    industryCategory: f.industryCategory,
    industry: f.industry,
    locations: Array.isArray(f.locations) ? f.locations : undefined,
    scopingRules: Array.isArray(f.scopingRules) ? f.scopingRules : undefined,
    processIds: Array.isArray(f.processIds) ? f.processIds : undefined,
    isReusable: Boolean(f.isReusable),
    reusableModules: Array.isArray(f.reusableModules) ? f.reusableModules : undefined,
    permissions: f.permissions ? {
      canHide: f.permissions.canHide !== false,
      canEdit: f.permissions.canEdit !== false,
      canAdd: f.permissions.canAdd !== false && f.permissions.canAddOptions !== false,
      canAddOptions: f.permissions.canAdd !== false && f.permissions.canAddOptions !== false,
      canDelete: f.permissions.canDelete !== false,
    } : {
      canHide: true,
      canEdit: true,
      canAdd: true,
      canAddOptions: true,
      canDelete: true,
    },
    createdAt: typeof f.createdAt === "number" ? f.createdAt : Date.now(),
    // Preserve Phase-3 fields through storage normalization
    defaultValue: f.defaultValue !== undefined ? f.defaultValue : undefined,
    subFields: Array.isArray(f.subFields)
      ? f.subFields
      : Array.isArray(f.tableColumns) && f.tableColumns.length > 0
        ? f.tableColumns.map(normalizeLegacyColumn).filter((c): c is SubFieldConfig => c !== null)
        : undefined,
    crmBindConfig: f.crmBindConfig ?? undefined,
    selectionMode: normalizedSelectionMode,
    listEntryType: isStructured ? "structured" : (f.listEntryType || (normalizedType === "list_open" ? "plain_text" : undefined)),
    listBindConfig: f.listBindConfig ? {
      ...f.listBindConfig,
      sourceType: f.listBindConfig.sourceType === "group" ? "open_list" : f.listBindConfig.sourceType,
    } : undefined,
    listConfig: f.listConfig ?? undefined,
    textConfig: f.textConfig ?? undefined,
    dateConfig: f.dateConfig ?? undefined,
    phoneConfig: f.phoneConfig ?? undefined,
    mediaConfig: f.mediaConfig ?? undefined,
    numberConfig: f.numberConfig ?? undefined,
    formulaConfig: f.formulaConfig ? {
      mode: f.formulaConfig.mode,
      staticValue: f.formulaConfig.staticValue,
      terms: Array.isArray(f.formulaConfig.terms) ? f.formulaConfig.terms.map((t: any) => ({ ...t })) : [],
      template: f.formulaConfig.template,
      stringTerms: Array.isArray(f.formulaConfig.stringTerms) ? f.formulaConfig.stringTerms.map((st: any) => ({ ...st })) : undefined,
    } : undefined,
    groupBindingConfig: f.groupBindingConfig ? { ...f.groupBindingConfig } : undefined,
    compositeDisplayMode: f.compositeDisplayMode ?? undefined,
    minEntries: typeof f.minEntries === "number" ? f.minEntries : undefined,
    maxEntries: typeof f.maxEntries === "number" ? f.maxEntries : undefined,
    maxRating: f.maxRating ?? undefined,
    currency: f.currency ?? undefined,
    newListConfig: f.newListConfig ?? undefined,
    contactCategories: Array.isArray(f.contactCategories) && f.contactCategories.length > 0 ? f.contactCategories : undefined,
  };
}

function ensureScribeSeeds(registry: Record<Exclude<FieldModule, "deal">, FieldDefinition[]>) {
  if (!Array.isArray(registry.scribe)) {
    registry.scribe = [...INITIAL_SCRIBE_CUSTOM_FIELDS];
    return;
  }
  const keyToCorrectSeed = new Map(INITIAL_SCRIBE_CUSTOM_FIELDS.map((f) => [f.key, f]));
  const scribeSeedKeys = new Set(INITIAL_SCRIBE_CUSTOM_FIELDS.map((f) => f.key));

  // 1. Repair duplicate/stale IDs on scribe fields
  registry.scribe = registry.scribe.map((f) => {
    const correctSeed = keyToCorrectSeed.get(f.key);
    if (correctSeed && f.id !== correctSeed.id) {
      return { ...f, id: correctSeed.id };
    }
    return f;
  });

  // 2. Ensure all seed fields exist
  const existingScribeKeys = new Set(registry.scribe.map((f) => f.key));
  INITIAL_SCRIBE_CUSTOM_FIELDS.forEach((seed) => {
    if (!existingScribeKeys.has(seed.key)) {
      registry.scribe.push(seed);
      existingScribeKeys.add(seed.key);
    }
  });

  // 3. Purge any scribe seed fields that accidentally got into other modules (e.g. client, call, etc.)
  (Object.keys(registry) as (keyof typeof registry)[]).forEach((mod) => {
    if (mod !== "scribe" && Array.isArray(registry[mod])) {
      registry[mod] = registry[mod].filter((f) => !scribeSeedKeys.has(f.key) && f.module !== "scribe");
    }
  });
}

function ensureServiceSeeds(registry: Record<Exclude<FieldModule, "deal">, FieldDefinition[]>) {
  if (!Array.isArray(registry.service)) {
    registry.service = [];
  }
  const serviceSeeds = SYSTEM_SEEDS.service || [];
  const existingServiceKeys = new Set(registry.service.map((f) => f.key));
  serviceSeeds.forEach((seed, idx) => {
    if (!existingServiceKeys.has(seed.key)) {
      registry.service.push({
        ...seed,
        id: -(idx + 1),
        source: "system",
        createdAt: 0,
      } as FieldDefinition);
      existingServiceKeys.add(seed.key);
    }
  });
}

function loadCustomFieldsFromStorage(): Record<Exclude<FieldModule, "deal">, FieldDefinition[]> {
  const defaultRegistry: Record<Exclude<FieldModule, "deal">, FieldDefinition[]> = {
    client: [],
    process: [],
    appointment: [],
    call: [],
    service: [],
    organization: [],
    teamMember: [],
    scribe: [...INITIAL_SCRIBE_CUSTOM_FIELDS],
    invoice: [],
    claim: [],
    payment: [],
    payer: [],
    encounter: [],
    orgPayer: [],
    payerRate: [],
    eligibility: [],
  };

  if (typeof window === "undefined") {
    return defaultRegistry;
  }

  migrateRegistryStorage();

  // 1. PRIMARY SOURCE OF TRUTH: If localStorage exists, it is authoritative.
  const localRaw = localStorage.getItem(FIELD_REGISTRY_STORAGE_KEY);
  if (localRaw) {
    try {
      const parsed = JSON.parse(localRaw);
      const registry: Record<Exclude<FieldModule, "deal">, FieldDefinition[]> = {
        client: [],
        process: [],
        appointment: [],
        call: [],
        service: [],
        organization: [],
        teamMember: [],
        scribe: [...INITIAL_SCRIBE_CUSTOM_FIELDS],
        invoice: [],
        claim: [],
        payment: [],
        payer: [],
        encounter: [],
        orgPayer: [],
        payerRate: [],
        eligibility: [],
      };

      if (Array.isArray(parsed)) {
        // Self-heal: If corrupted into a flat array, distribute each field to its proper module
        parsed.forEach((f: any) => {
          const mod = normalizeModuleKey(f.module);
          registry[mod].push(sanitizeFieldDefinition(f, mod));
        });
      } else if (parsed && typeof parsed === "object") {
        // Canonical module-keyed object
        (Object.keys(defaultRegistry) as (keyof typeof defaultRegistry)[]).forEach((mod) => {
          if (Array.isArray(parsed[mod])) {
            registry[mod] = parsed[mod].map((f: any) => sanitizeFieldDefinition(f, mod));
          }
        });
        if (Array.isArray((parsed as any).deal)) {
          registry.process = [
            ...registry.process,
            ...(parsed as any).deal.map((f: any) => sanitizeFieldDefinition(f, "process")),
          ];
        }
      }

      ensureScribeSeeds(registry);
      ensureServiceSeeds(registry);

      // Clean up any duplicate system seeds or removed fields from invoice custom fields
      if (Array.isArray(registry.invoice)) {
        const invoiceSysKeys = new Set((SYSTEM_SEEDS.invoice || []).map((s) => s.key));
        registry.invoice = registry.invoice.filter(
          (f) => f.source !== "system" && !invoiceSysKeys.has(f.key) && f.key !== "stage" && f.key !== "status"
        );
      }

      // Save the sanitized canonical object to localStorage
      try {
        localStorage.setItem(FIELD_REGISTRY_STORAGE_KEY, JSON.stringify(registry));
      } catch { }
      return registry;
    } catch (e) {
      console.error("Error reading fieldRegistry from localStorage, falling back", e);
    }
  }

  // 2. MIGRATION PATH: Runs ONLY when localStorage has NO data at all
  const registry: Record<Exclude<FieldModule, "deal">, FieldDefinition[]> = {
    client: [],
    process: [],
    appointment: [],
    call: [],
    service: [],
    organization: [],
    teamMember: [],
    scribe: [...INITIAL_SCRIBE_CUSTOM_FIELDS],
    invoice: [],
    claim: [],
    payment: [],
    payer: [],
    encounter: [],
    orgPayer: [],
    payerRate: [],
    eligibility: [],
  };

  // Check legacy sessionStorage keys
  const legacyRaw =
    sessionStorage.getItem("fieldRegistry_v3") ||
    sessionStorage.getItem("fieldRegistry_v2") ||
    sessionStorage.getItem("fieldRegistry_v1");

  if (legacyRaw) {
    try {
      const parsed = JSON.parse(legacyRaw);
      if (Array.isArray(parsed)) {
        // Legacy data was a flat array — distribute each item by its module property
        parsed.forEach((f: any) => {
          const mod = normalizeModuleKey(f.module);
          registry[mod].push(sanitizeFieldDefinition(f, mod));
        });
      } else if (parsed && typeof parsed === "object") {
        // Legacy data was an object
        (Object.keys(defaultRegistry) as (keyof typeof defaultRegistry)[]).forEach((mod) => {
          if (Array.isArray(parsed[mod])) {
            registry[mod] = parsed[mod].map((f: any) => sanitizeFieldDefinition(f, mod));
          }
        });
        if (Array.isArray((parsed as any).deal)) {
          registry.process = [
            ...registry.process,
            ...(parsed as any).deal.map((f: any) => sanitizeFieldDefinition(f, "process")),
          ];
        }
      }
    } catch (e) {
      console.error("Error parsing legacy field registry", e);
    }
  }

  // Check legacy clientCustomFields
  const oldClientRaw =
    sessionStorage.getItem("clientCustomFields") || localStorage.getItem("clientCustomFields");
  if (oldClientRaw) {
    try {
      const parsed = JSON.parse(oldClientRaw);
      if (Array.isArray(parsed)) {
        parsed.forEach((f: any) => {
          const fieldDef = sanitizeFieldDefinition(f, "client");
          if (!registry.client.some((existing) => existing.key === fieldDef.key)) {
            registry.client.push(fieldDef);
          }
        });
      }
    } catch { }
  }

  ensureScribeSeeds(registry);
  ensureServiceSeeds(registry);

  if (Array.isArray(registry.invoice)) {
    const invoiceSysKeys = new Set((SYSTEM_SEEDS.invoice || []).map((s) => s.key));
    registry.invoice = registry.invoice.filter(
      (f) => f.source !== "system" && !invoiceSysKeys.has(f.key) && f.key !== "stage" && f.key !== "status"
    );
  }

  // Write the canonical module-keyed object to localStorage
  try {
    localStorage.setItem(FIELD_REGISTRY_STORAGE_KEY, JSON.stringify(registry));
  } catch { }

  return registry;
}

function sanitizeSectionDefinition(s: any, fallbackModule: Exclude<FieldModule, "deal">): SectionDefinition {
  const targetModule = s.module ? normalizeModuleKey(s.module) : fallbackModule;
  return {
    id: s.id || `sec-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: s.title || s.name || "Untitled Section",
    description: s.description || "",
    module: targetModule,
    source: s.source === "system" || SYSTEM_SECTION_IDS.has(s.id)
      ? "system"
      : s.source === "template"
        ? "template"
        : s.source === "custom" && s.createdIn === "client"
          ? "custom"
          : s.createdIn === "client"
            ? "custom"
            : "template",
    createdIn: s.createdIn || (s.source === "custom" && s.createdIn === "client" ? "client" : "admin"),
    iconName: undefined,
    fieldKeys: Array.isArray(s.fieldKeys)
      ? s.fieldKeys
      : Array.isArray(s.fieldIds)
        ? s.fieldIds
        : [],
    required: Boolean(s.required),
    requiredStages: Array.isArray(s.requiredStages) && s.requiredStages.length > 0 ? s.requiredStages : undefined,
    showAlways: s.showAlways !== false,
    userVisibility: s.userVisibility !== false,
    visibleToUserIds: Array.isArray(s.visibleToUserIds) ? s.visibleToUserIds.map(String) : undefined,
    industryCategory: s.industryCategory,
    industry: s.industry,
    locations: Array.isArray(s.locations) ? s.locations : undefined,
    scopingRules: Array.isArray(s.scopingRules) ? s.scopingRules : undefined,
    processIds: Array.isArray(s.processIds) ? s.processIds : undefined,
    isReusable: Boolean(s.isReusable),
    reusableModules: Array.isArray(s.reusableModules) ? s.reusableModules : undefined,
    permissions: s.permissions ? {
      canHide: s.permissions.canHide !== false,
      canEdit: s.permissions.canEdit !== false,
      canAdd: s.permissions.canAdd !== false && s.permissions.canAddFields !== false,
      canAddFields: s.permissions.canAdd !== false && s.permissions.canAddFields !== false,
      canDelete: s.permissions.canDelete !== false,
    } : {
      canHide: true,
      canEdit: true,
      canAdd: true,
      canAddFields: true,
      canDelete: true,
    },
    contactCategories: Array.isArray(s.contactCategories) && s.contactCategories.length > 0 ? s.contactCategories : undefined,
    createdAt: typeof s.createdAt === "number" ? s.createdAt : Date.now(),
  };
}

/** Bump when system fields or sections change, so saved copies of the old ones are dropped. */
const SYSTEM_SEED_VERSION = "8";
const SYSTEM_SEED_VERSION_KEY = "mantra_system_seed_version";

/** Removes stale saved copies of claim, patient, payer, and eligibility system fields and sections. Runs once per version. */
function migrateRegistryStorage() {
  try {
    if (localStorage.getItem(SYSTEM_SEED_VERSION_KEY) === SYSTEM_SEED_VERSION) return;
    const rewrite = (key: string, fix: (parsed: any) => any) => {
      const raw = localStorage.getItem(key);
      if (raw) localStorage.setItem(key, JSON.stringify(fix(JSON.parse(raw))));
    };

    const patientGroups = new Set(["preferred_pharmacy_group", "emergency_contact_group", "financial_guarantor_group", "related_persons_group"]);
    const claimKeys = new Set((SYSTEM_SEEDS.claim || []).map((f) => f.key));
    const payerKeys = new Set((SYSTEM_SEEDS.payer || []).map((f) => f.key));
    const eligibilityKeys = new Set((SYSTEM_SEEDS.eligibility || []).map((f) => f.key));
    const fieldRegistryKeys = Object.keys(localStorage).filter(
      (k) => k === FIELD_REGISTRY_STORAGE_KEY || k.startsWith("mantra_field_registry_")
    );
    fieldRegistryKeys.forEach((k) =>
      rewrite(k, (r) => ({
        ...r,
        claim: (r.claim || []).filter((f: any) => !claimKeys.has(f.key)),
        client: (r.client || []).filter((f: any) => !patientGroups.has(f.key)),
        payer: (r.payer || []).filter((f: any) => !payerKeys.has(f.key)),
        eligibility: (r.eligibility || []).filter((f: any) => !eligibilityKeys.has(f.key)),
        teamMember: (r.teamMember || []).filter((f: any) => f.key !== "npi"),
        organization: (r.organization || []).filter((f: any) => f.key !== "npi"),
      }))
    );

    const claimSections = new Set(SYSTEM_SECTIONS.claim.map((s) => s.id));
    const orgPayerKeys = new Set((SYSTEM_SEEDS.orgPayer || []).map((f) => f.key));
    const orgPayerSections = new Set(SYSTEM_SECTIONS.orgPayer.map((s) => s.id));
    const payerSections = new Set(SYSTEM_SECTIONS.payer.map((s) => s.id));
    const eligibilitySections = new Set(SYSTEM_SECTIONS.eligibility.map((s) => s.id));

    // One-time upgrade for saved custom/overridden registry entries without overwriting admin-written help text
    const isDefaultHelp = (v?: string) => !v || !v.trim() || v.trim().startsWith("Configure ");
    fieldRegistryKeys.forEach((k) =>
      rewrite(k, (r) => ({
        ...r,
        orgPayer: (r.orgPayer || [])
          .filter((f: any) => !orgPayerKeys.has(f.key) || !isDefaultHelp(f.helpText))
          .map((f: any) => {
            const seed = (SYSTEM_SEEDS.orgPayer || []).find((s) => s.key === f.key);
            if (!seed) return f;
            return {
              ...f,
              visibleWhen: seed.visibleWhen,
              helpText: isDefaultHelp(f.helpText) ? seed.helpText : f.helpText,
            };
          }),
      }))
    );

    const sectionRegistryKeys = Object.keys(localStorage).filter(
      (k) => k === SECTION_REGISTRY_STORAGE_KEY || k.startsWith("mantra_section_registry_")
    );
    sectionRegistryKeys.forEach((k) =>
      rewrite(k, (r) => ({
        ...r,
        claim: (r.claim || []).filter((s: any) => !claimSections.has(s.id)),
        orgPayer: (r.orgPayer || []).filter((s: any) => !orgPayerSections.has(s.id)),
        client: (r.client || []).filter((s: any) => !String(s.id).startsWith("sec-patient-")),
        payer: (r.payer || []).filter((s: any) => !payerSections.has(s.id) && s.id !== "sec-payer-eligibility"),
        eligibility: (r.eligibility || []).filter((s: any) => !eligibilitySections.has(s.id)),
        organization: (r.organization || []).filter((s: any) => s.id !== "sec-org-contact-billing"),
        teamMember: (r.teamMember || []).filter((s: any) => s.id !== "sec-team-billing"),
      }))
    );

    // Saved profile layouts: no Emergency Contact section, Preferred Pharmacy after the history
    const layoutKeys = Object.keys(localStorage).filter(
      (k) => k.startsWith("mantra_client_overview_sections") || k === "ma_patient_overview_sections" || k === "ma_client_overview_sections",
    );
    layoutKeys.forEach((key) =>
      rewrite(key, (list) => {
        if (!Array.isArray(list)) return list;
        const next = list.filter((s: any) => s.id !== "sec-patient-emergency");
        const from = next.findIndex((s: any) => s.id === "sec-patient-pharmacy");
        const history = next.findIndex((s: any) => s.id === "sec-patient-history");
        if (from >= 0 && history > from) next.splice(history, 0, ...next.splice(from, 1));
        return next;
      }),
    );

    localStorage.setItem(SYSTEM_SEED_VERSION_KEY, SYSTEM_SEED_VERSION);
  } catch (e) {
    console.warn("Failed to migrate saved field registry", e);
  }
}

function loadCustomSectionsFromStorage(): Record<Exclude<FieldModule, "deal">, SectionDefinition[]> {
  const defaultSections: Record<Exclude<FieldModule, "deal">, SectionDefinition[]> = {
    client: [],
    process: [],
    appointment: [],
    call: [],
    service: [],
    organization: [],
    teamMember: [],
    scribe: [],
    invoice: [],
    claim: [],
    payment: [],
    payer: [],
    encounter: [],
    orgPayer: [],
    payerRate: [],
    eligibility: [],
  };

  if (typeof window === "undefined") {
    return defaultSections;
  }

  // 1. PRIMARY SOURCE OF TRUTH: If localStorage exists, it is authoritative
  const localRaw = localStorage.getItem(SECTION_REGISTRY_STORAGE_KEY);
  if (localRaw) {
    try {
      const parsed = JSON.parse(localRaw);
      const sections: Record<Exclude<FieldModule, "deal">, SectionDefinition[]> = {
        client: [],
        process: [],
        appointment: [],
        call: [],
        service: [],
        organization: [],
        teamMember: [],
        scribe: [],
        invoice: [],
        claim: [],
        payment: [],
        payer: [],
        encounter: [],
        orgPayer: [],
        payerRate: [],
        eligibility: [],
      };

      if (Array.isArray(parsed)) {
        // Self-heal: If corrupted into a flat array, distribute each section to its proper module
        parsed.forEach((s: any) => {
          const mod = normalizeModuleKey(s.module);
          sections[mod].push(sanitizeSectionDefinition(s, mod));
        });
      } else if (parsed && typeof parsed === "object") {
        (Object.keys(defaultSections) as (keyof typeof defaultSections)[]).forEach((mod) => {
          if (Array.isArray(parsed[mod])) {
            sections[mod] = parsed[mod].map((s: any) => sanitizeSectionDefinition(s, mod));
          }
        });
      }

      try {
        localStorage.setItem(SECTION_REGISTRY_STORAGE_KEY, JSON.stringify(sections));
      } catch { }
      return sections;
    } catch (e) {
      console.error("Error reading sectionRegistry from localStorage", e);
    }
  }

  // 2. MIGRATION PATH: Runs ONLY when localStorage has NO data at all
  const sections: Record<Exclude<FieldModule, "deal">, SectionDefinition[]> = {
    client: [],
    process: [],
    appointment: [],
    call: [],
    service: [],
    organization: [],
    teamMember: [],
    scribe: [],
    invoice: [],
    claim: [],
    payment: [],
    payer: [],
    encounter: [],
    orgPayer: [],
    payerRate: [],
    eligibility: [],
  };

  const legacyRaw = sessionStorage.getItem("sectionRegistry_v1");
  if (legacyRaw) {
    try {
      const parsed = JSON.parse(legacyRaw);
      if (Array.isArray(parsed)) {
        parsed.forEach((s: any) => {
          const mod = normalizeModuleKey(s.module);
          sections[mod].push(sanitizeSectionDefinition(s, mod));
        });
      } else if (parsed && typeof parsed === "object") {
        (Object.keys(defaultSections) as (keyof typeof defaultSections)[]).forEach((mod) => {
          if (Array.isArray(parsed[mod])) {
            sections[mod] = parsed[mod].map((s: any) => sanitizeSectionDefinition(s, mod));
          }
        });
      }
    } catch (e) {
      console.error("Error parsing legacy section registry", e);
    }
  }

  try {
    localStorage.setItem(SECTION_REGISTRY_STORAGE_KEY, JSON.stringify(sections));
  } catch { }

  return sections;
}

export function FieldRegistryProvider({ children }: { children: ReactNode }) {
  const instanceId = useRef(`fr_${Date.now()}_${Math.random()}`);
  const [customFields, setCustomFields] = useState<Record<Exclude<FieldModule, "deal">, FieldDefinition[]>>(
    loadCustomFieldsFromStorage
  );
  const [customSections, setCustomSections] = useState<Record<Exclude<FieldModule, "deal">, SectionDefinition[]>>(
    loadCustomSectionsFromStorage
  );

  // Sync customFields to localStorage & mirror to legacy sessionStorage keys
  useEffect(() => {
    try {
      localStorage.setItem(FIELD_REGISTRY_STORAGE_KEY, JSON.stringify(customFields));
      sessionStorage.setItem("fieldRegistry_v3", JSON.stringify(customFields));
      sessionStorage.setItem("fieldRegistry_v2", JSON.stringify(customFields));
      sessionStorage.setItem("fieldRegistry_v1", JSON.stringify(customFields));
      window.dispatchEvent(
        new CustomEvent(FIELD_REGISTRY_EVENT, { detail: { sender: instanceId.current } })
      );
    } catch (e) {
      console.error("Failed to save customFields to localStorage", e);
    }
  }, [customFields]);

  // Sync customSections to localStorage & mirror to legacy sessionStorage
  useEffect(() => {
    try {
      localStorage.setItem(SECTION_REGISTRY_STORAGE_KEY, JSON.stringify(customSections));
      sessionStorage.setItem("sectionRegistry_v1", JSON.stringify(customSections));
      window.dispatchEvent(
        new CustomEvent(SECTION_REGISTRY_EVENT, { detail: { sender: instanceId.current } })
      );
      window.dispatchEvent(new CustomEvent(LEGACY_SECTION_REGISTRY_EVENT));
    } catch (e) {
      console.error("Failed to save customSections to localStorage", e);
    }
  }, [customSections]);

  // Cross-tab and cross-component live sync
  useEffect(() => {
    const handleFieldsSync = (e: any) => {
      if (e?.detail?.sender === instanceId.current) return;
      setCustomFields(loadCustomFieldsFromStorage());
    };

    const handleSectionsSync = (e: any) => {
      if (e?.detail?.sender === instanceId.current) return;
      setCustomSections(loadCustomSectionsFromStorage());
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === FIELD_REGISTRY_STORAGE_KEY) {
        setCustomFields(loadCustomFieldsFromStorage());
      } else if (e.key === SECTION_REGISTRY_STORAGE_KEY) {
        setCustomSections(loadCustomSectionsFromStorage());
      }
    };

    window.addEventListener(FIELD_REGISTRY_EVENT, handleFieldsSync);
    window.addEventListener(SECTION_REGISTRY_EVENT, handleSectionsSync);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener(FIELD_REGISTRY_EVENT, handleFieldsSync);
      window.removeEventListener(SECTION_REGISTRY_EVENT, handleSectionsSync);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const normalizeModule = (module: FieldModule): Exclude<FieldModule, "deal"> => {
    return module === "deal" ? "process" : module;
  };

  const getSystemFields = (module: FieldModule): FieldDefinition[] => {
    const norm = normalizeModule(module);
    const seeds = SYSTEM_SEEDS[norm] || [];
    const teamOptions = getLiveTeamMembers();

    return seeds.map((f, index) => {
      // Sourced live team options for "responsible" or "provider" select inputs
      const isTeamSelect = f.key === "responsible" || f.key === "provider";
      return {
        ...f,
        id: -(index + 1), // system fields have negative ids
        source: "system",
        createdAt: 0,
        options: isTeamSelect ? teamOptions : f.options,
      };
    }) as FieldDefinition[];
  };

  const getCustomFields = (module: FieldModule): FieldDefinition[] => {
    const norm = normalizeModule(module);
    const systemKeys = new Set((SYSTEM_SEEDS[norm] || []).map((s) => s.key));
    const directFields = (customFields[norm] || []).filter(
      (f) => f.source !== "system" && !systemKeys.has(f.key)
    );
    // Also include fields marked as reusable across modules (both customFields and SYSTEM_SEEDS)
    const reusableFields: FieldDefinition[] = [];
    (Object.keys(customFields) as (keyof typeof customFields)[]).forEach((mod) => {
      if (mod !== norm) {
        (customFields[mod] || []).forEach((f) => {
          if (f.isReusable) {
            const matchesModule = !f.reusableModules || f.reusableModules.length === 0 || f.reusableModules.includes(norm);
            if (matchesModule && !directFields.some((df) => df.key === f.key) && !reusableFields.some((rf) => rf.key === f.key) && !systemKeys.has(f.key)) {
              reusableFields.push({ ...f, module: norm });
            }
          }
        });
      }
    });
    (Object.keys(SYSTEM_SEEDS) as (keyof typeof SYSTEM_SEEDS)[]).forEach((mod) => {
      if (mod !== norm) {
        (SYSTEM_SEEDS[mod] || []).forEach((f, idx) => {
          if (f.isReusable) {
            const matchesModule = !f.reusableModules || f.reusableModules.length === 0 || f.reusableModules.includes(norm);
            if (matchesModule && !directFields.some((df) => df.key === f.key) && !reusableFields.some((rf) => rf.key === f.key) && !systemKeys.has(f.key)) {
              reusableFields.push({ ...f, id: -(10000 + idx + 1), source: "system", createdAt: 0, module: norm } as FieldDefinition);
            }
          }
        });
      }
    });
    return [...directFields, ...reusableFields];
  };

  const getAllFields = (module: FieldModule): FieldDefinition[] => {
    const norm = normalizeModule(module);
    const sys = getSystemFields(module);
    const cust = getCustomFields(module);
    const systemOverrides = (customFields[norm] || []).filter(
      (f) => f.source === "system" || (SYSTEM_SEEDS[norm] || []).some((s) => s.key === f.key) || SYSTEM_FIELD_KEYS.has(f.key)
    );

    const mergedSys = sys.map((sField) => {
      const override = systemOverrides.find((o) => o.key === sField.key || o.id === sField.id);
      return override ? { ...sField, ...override } : sField;
    });

    const seen = new Set<string>();
    const result: FieldDefinition[] = [];
    // 1. User custom fields take precedence
    for (const f of cust) {
      if (!seen.has(f.key)) {
        seen.add(f.key);
        result.push(f);
      }
    }
    // 2. System fields with user-configured overrides applied
    for (const f of mergedSys) {
      if (!seen.has(f.key)) {
        seen.add(f.key);
        result.push(f);
      }
    }
    return result;
  };

  const addCustomField = (
    module: FieldModule,
    fieldData: Omit<FieldDefinition, "id" | "source" | "createdAt"> & { source?: "system" | "custom" | "template"; createdIn?: "admin" | "client" }
  ): FieldDefinition => {
    const norm = normalizeModule(module);
    const normalizedData = { ...fieldData };
    const targetSource: "system" | "custom" | "template" =
      fieldData.source || (fieldData.createdIn === "admin" ? "template" : "custom");
    const targetCreatedIn: "admin" | "client" =
      fieldData.createdIn || (targetSource === "template" ? "admin" : "client");

    const newField: FieldDefinition = {
      ...normalizedData,
      module: norm,
      id: Date.now() + Math.floor(Math.random() * 1000),
      source: targetSource,
      createdIn: targetCreatedIn,
      createdAt: Date.now(),
    };
    setCustomFields((prev) => ({
      ...prev,
      [norm]: [...(prev[norm] || []), newField],
    }));

    // If sectionId provided, also assign key to that section
    if (newField.sectionId) {
      assignFieldToSection(norm, newField.sectionId, newField.key);
    }

    return newField;
  };

  const updateCustomField = (module: FieldModule, id: number, patch: Partial<FieldDefinition>) => {
    const norm = normalizeModule(module);
    const normalizedPatch = { ...patch };
    setCustomFields((prev) => {
      const currentList = prev[norm] || [];
      const targetField = currentList.find((f) => f.id === id || (patch.key && f.key === patch.key));
      if (!targetField) {
        // If it's a system field, create an override in custom fields so changes persist
        const allSys = getSystemFields(norm);
        const foundSys = allSys.find((s) => s.id === id || (patch.key && s.key === patch.key));
        if (foundSys) {
          const overridden: FieldDefinition = {
            ...foundSys,
            ...normalizedPatch,
            id: foundSys.id,
            source: "system",
          };
          const nextState = {
            ...prev,
            [norm]: [...currentList, overridden],
          };
          try {
            localStorage.setItem(FIELD_REGISTRY_STORAGE_KEY, JSON.stringify(nextState));
            sessionStorage.setItem("fieldRegistry_v3", JSON.stringify(nextState));
            window.dispatchEvent(new CustomEvent(FIELD_REGISTRY_EVENT, { detail: nextState }));
          } catch { }
          return nextState;
        }
        return {
          ...prev,
          [norm]: currentList.map((f) => (f.id === id ? { ...f, ...normalizedPatch } : f)),
        };
      }

      // Track option renames for propagation
      const oldOptions = targetField.options || [];
      const newOptions = normalizedPatch.options;
      const optionRenames: Record<string, string> = {};
      if (newOptions && Array.isArray(newOptions)) {
        newOptions.forEach((newOpt) => {
          const matchedOld = oldOptions.find((o) => o.id === newOpt.id || o.value === newOpt.value);
          if (matchedOld && matchedOld.label && newOpt.label && matchedOld.label !== newOpt.label) {
            optionRenames[matchedOld.label] = newOpt.label;
          }
        });
      }

      const updated = currentList.map((f) => {
        if (f.id === id || (patch.key && f.key === patch.key)) {
          return { ...f, ...normalizedPatch };
        }

        // Live 2-way sync with linked lists
        if (
          (f.listConfig?.liveLinkedFieldKey && f.listConfig.liveLinkedFieldKey === targetField.key) ||
          (f.listConfig?.inheritedFieldKey && f.listConfig.inheritedFieldKey === targetField.key)
        ) {
          if (newOptions) {
            return {
              ...f,
              options: newOptions.map((o) => ({ ...o })),
            };
          }
        }

        // Sync option renames across Option List / Advanced List fields that link to targetField
        if (Object.keys(optionRenames).length > 0 && Array.isArray(f.options) && f.options.length > 0) {
          const updatedOpts = f.options.map((opt) => {
            if (typeof opt.value === "object" && opt.value !== null) {
              const nextRowVal = { ...opt.value };
              let modified = false;
              Object.entries(optionRenames).forEach(([oldLbl, newLbl]) => {
                Object.keys(nextRowVal).forEach((k) => {
                  if (nextRowVal[k] === oldLbl) {
                    nextRowVal[k] = newLbl;
                    modified = true;
                  }
                });
              });
              const updatedOptLabel = optionRenames[opt.label] || opt.label;
              return modified || updatedOptLabel !== opt.label
                ? { ...opt, label: updatedOptLabel, value: nextRowVal }
                : opt;
            } else if (typeof opt.value === "string" && optionRenames[opt.value]) {
              return {
                ...opt,
                label: optionRenames[opt.label] || optionRenames[opt.value] || opt.label,
                value: optionRenames[opt.value],
              };
            }
            return opt;
          });
          return { ...f, options: updatedOpts };
        }

        return f;
      });

      const nextState = {
        ...prev,
        [norm]: updated,
      };
      try {
        localStorage.setItem(FIELD_REGISTRY_STORAGE_KEY, JSON.stringify(nextState));
        sessionStorage.setItem("fieldRegistry_v3", JSON.stringify(nextState));
        window.dispatchEvent(new CustomEvent(FIELD_REGISTRY_EVENT, { detail: nextState }));
      } catch { }
      return nextState;
    });
  };

  const deleteCustomField = (module: FieldModule, id: number) => {
    const norm = normalizeModule(module);
    const targetField = (customFields[norm] || []).find((f) => f.id === id);
    setCustomFields((prev) => ({
      ...prev,
      [norm]: (prev[norm] || []).filter((f) => f.id !== id),
    }));

    if (targetField) {
      // Remove from all sections in module
      setCustomSections((prev) => ({
        ...prev,
        [norm]: (prev[norm] || []).map((sec) => ({
          ...sec,
          fieldKeys: sec.fieldKeys.filter((k) => k !== targetField.key),
        })),
      }));
    }
  };

  // Section Methods
  const getSystemSections = (module: FieldModule): SectionDefinition[] => {
    const norm = normalizeModule(module);
    return SYSTEM_SECTIONS[norm] || [];
  };

  const getCustomSections = (module: FieldModule): SectionDefinition[] => {
    const norm = normalizeModule(module);
    const directSections = customSections[norm] || [];
    // Also include sections marked as reusable across modules
    const reusableSections: SectionDefinition[] = [];
    (Object.keys(customSections) as (keyof typeof customSections)[]).forEach((mod) => {
      if (mod !== norm) {
        (customSections[mod] || []).forEach((s) => {
          if (s.isReusable) {
            const matchesModule = !s.reusableModules || s.reusableModules.length === 0 || s.reusableModules.includes(norm);
            if (matchesModule && !directSections.some((ds) => ds.id === s.id) && !reusableSections.some((rs) => rs.id === s.id)) {
              reusableSections.push({ ...s, module: norm });
            }
          }
        });
      }
    });
    return [...directSections, ...reusableSections];
  };

  const getAllSections = (module: FieldModule): SectionDefinition[] => {
    const sys = getSystemSections(module);
    const sysIds = new Set(sys.map((s) => s.id));
    const custom = getCustomSections(module).filter((c) => !sysIds.has(c.id));
    return [...sys, ...custom];
  };

  const getFieldsForOrg = (module: FieldModule, org?: OrgScopeFilter | null, processId?: string): FieldDefinition[] => {
    return getAllFields(module).filter((f) => isFieldMatchingOrg(f, org, processId));
  };

  const getSectionsForOrg = (module: FieldModule, org?: OrgScopeFilter | null, processId?: string): SectionDefinition[] => {
    const all = getAllSections(module);
    const matchedSections = all.filter((s) => isSectionMatchingOrg(s, org, processId));
    const allKnownFields = [
      ...getAllFields(module),
      ...(module !== "client" ? getAllFields("client") : []),
      ...(module !== "process" ? getAllFields("process") : []),
    ];
    const allowedFieldKeys = new Set(allKnownFields.filter((f) => isFieldMatchingOrg(f, org, processId)).map((f) => f.key));

    return matchedSections.map((s) => ({
      ...s,
      fieldKeys: (s.fieldKeys || []).filter((k) => SYSTEM_FIELD_KEYS.has(k) || allowedFieldKeys.has(k)),
    }));
  };

  const addCustomSection = (
    module: FieldModule,
    sectionData: Omit<SectionDefinition, "id" | "source" | "createdAt"> & { source?: "system" | "custom" | "template"; createdIn?: "admin" | "client" }
  ): SectionDefinition => {
    const norm = normalizeModule(module);
    const targetSource: "system" | "custom" | "template" =
      sectionData.source || (sectionData.createdIn === "admin" ? "template" : "custom");
    const targetCreatedIn: "admin" | "client" =
      sectionData.createdIn || (targetSource === "template" ? "admin" : "client");

    const newSection: SectionDefinition = {
      ...sectionData,
      id: `sec-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      module: norm,
      source: targetSource,
      createdIn: targetCreatedIn,
      createdAt: Date.now(),
      fieldKeys: sectionData.fieldKeys || [],
    };
    setCustomSections((prev) => ({
      ...prev,
      [norm]: [...(prev[norm] || []), newSection],
    }));
    return newSection;
  };

  const updateCustomSection = (module: FieldModule, id: string, patch: Partial<SectionDefinition>) => {
    const norm = normalizeModule(module);
    setCustomSections((prev) => ({
      ...prev,
      [norm]: (prev[norm] || []).map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    }));
  };

  const deleteCustomSection = (module: FieldModule, id: string) => {
    const norm = normalizeModule(module);
    setCustomSections((prev) => ({
      ...prev,
      [norm]: (prev[norm] || []).filter((s) => s.id !== id),
    }));
  };

  const assignFieldToSection = (module: FieldModule, sectionId: string, fieldKey: string) => {
    const norm = normalizeModule(module);
    setCustomSections((prev) => ({
      ...prev,
      [norm]: (prev[norm] || []).map((s) =>
        s.id === sectionId && !s.fieldKeys.includes(fieldKey)
          ? { ...s, fieldKeys: [...s.fieldKeys, fieldKey] }
          : s
      ),
    }));
  };

  const removeFieldFromSection = (module: FieldModule, sectionId: string, fieldKey: string) => {
    const norm = normalizeModule(module);
    setCustomSections((prev) => ({
      ...prev,
      [norm]: (prev[norm] || []).map((s) =>
        s.id === sectionId
          ? { ...s, fieldKeys: s.fieldKeys.filter((k) => k !== fieldKey) }
          : s
      ),
    }));
  };

  return (
    <FieldRegistryContext.Provider
      value={{
        getSystemFields,
        getCustomFields,
        getAllFields,
        getFieldsForOrg,
        addCustomField,
        updateCustomField,
        deleteCustomField,
        getSystemSections,
        getCustomSections,
        getAllSections,
        getSectionsForOrg,
        addCustomSection,
        updateCustomSection,
        deleteCustomSection,
        assignFieldToSection,
        removeFieldFromSection,
      }}
    >
      {children}
    </FieldRegistryContext.Provider>
  );
}

export function useFieldRegistry(): FieldRegistryContextValue {
  const ctx = useContext(FieldRegistryContext);
  if (!ctx) {
    const customFields = loadCustomFieldsFromStorage();
    const customSections = loadCustomSectionsFromStorage();
    const normMod = (m: FieldModule): Exclude<FieldModule, "deal"> => (m === "deal" ? "process" : m);
    const getSysFields = (module: FieldModule): FieldDefinition[] => {
      const norm = normMod(module);
      const seeds = SYSTEM_SEEDS[norm] || [];
      const teamOptions = getLiveTeamMembers();
      return seeds.map((f, index) => {
        const isTeamSelect = f.key === "responsible" || f.key === "provider";
        return {
          ...f,
          id: -(index + 1),
          source: "system",
          createdAt: 0,
          options: isTeamSelect ? teamOptions : f.options,
        };
      }) as FieldDefinition[];
    };
    const getCustFields = (module: FieldModule): FieldDefinition[] => {
      const norm = normMod(module);
      const directFields = customFields[norm] || [];
      const reusableFields: FieldDefinition[] = [];
      (Object.keys(customFields) as (keyof typeof customFields)[]).forEach((mod) => {
        if (mod !== norm) {
          (customFields[mod] || []).forEach((f) => {
            if (f.isReusable) {
              const matchesModule = !f.reusableModules || f.reusableModules.length === 0 || f.reusableModules.includes(norm);
              if (matchesModule && !directFields.some((df) => df.key === f.key) && !reusableFields.some((rf) => rf.key === f.key)) {
                reusableFields.push({ ...f, module: norm });
              }
            }
          });
        }
      });
      return [...directFields, ...reusableFields];
    };
    const getSysSections = (module: FieldModule): SectionDefinition[] => {
      const norm = normMod(module);
      return (SYSTEM_SECTIONS[norm] || []).map((s) => ({
        ...s,
        source: "system",
        createdAt: 0,
      })) as SectionDefinition[];
    };
    const getCustSections = (module: FieldModule): SectionDefinition[] => {
      const norm = normMod(module);
      return customSections[norm] || [];
    };

    return {
      getSystemFields: getSysFields,
      getCustomFields: getCustFields,
      getAllFields: (module: FieldModule) => {
        const norm = normMod(module);
        const sys = getSysFields(module);
        const cust = getCustFields(module);
        const systemOverrides = (customFields[norm] || []).filter(
          (f) => f.source === "system" || (SYSTEM_SEEDS[norm] || []).some((s) => s.key === f.key) || SYSTEM_FIELD_KEYS.has(f.key)
        );
        const mergedSys = sys.map((sField) => {
          const override = systemOverrides.find((o) => o.key === sField.key || o.id === sField.id);
          return override ? { ...sField, ...override } : sField;
        });
        const seen = new Set<string>();
        const result: FieldDefinition[] = [];
        for (const f of cust) {
          if (!seen.has(f.key)) {
            seen.add(f.key);
            result.push(f);
          }
        }
        for (const f of mergedSys) {
          if (!seen.has(f.key)) {
            seen.add(f.key);
            result.push(f);
          }
        }
        return result;
      },
      getFieldsForOrg: (module: FieldModule, org?: OrgScopeFilter | null, processId?: string) => {
        const norm = normMod(module);
        const sys = getSysFields(module);
        const cust = getCustFields(module);
        const systemOverrides = (customFields[norm] || []).filter(
          (f) => f.source === "system" || (SYSTEM_SEEDS[norm] || []).some((s) => s.key === f.key) || SYSTEM_FIELD_KEYS.has(f.key)
        );
        const mergedSys = sys.map((sField) => {
          const override = systemOverrides.find((o) => o.key === sField.key || o.id === sField.id);
          return override ? { ...sField, ...override } : sField;
        });
        const seen = new Set<string>();
        const result: FieldDefinition[] = [];
        for (const f of cust) {
          if (!seen.has(f.key)) {
            seen.add(f.key);
            result.push(f);
          }
        }
        for (const f of mergedSys) {
          if (!seen.has(f.key)) {
            seen.add(f.key);
            result.push(f);
          }
        }
        return result.filter((f) => isFieldMatchingOrg(f, org, processId));
      },
      addCustomField: () => ({ id: Date.now(), key: "", label: "", module: "client", source: "custom", inputType: "text", createdAt: Date.now() }),
      updateCustomField: () => { },
      deleteCustomField: () => { },
      getSystemSections: getSysSections,
      getCustomSections: getCustSections,
      getAllSections: (module: FieldModule) => [...getSysSections(module), ...getCustSections(module)],
      getSectionsForOrg: (module: FieldModule, org?: OrgScopeFilter | null, processId?: string) =>
        [...getSysSections(module), ...getCustSections(module)].filter((s) => isSectionMatchingOrg(s, org, processId)),
      addCustomSection: () => ({ id: `sec-${Date.now()}`, title: "", module: "client", source: "custom", createdAt: Date.now(), fieldKeys: [] }),
      updateCustomSection: () => { },
      deleteCustomSection: () => { },
      assignFieldToSection: () => { },
      removeFieldFromSection: () => { },
    };
  }
  return ctx;
}
