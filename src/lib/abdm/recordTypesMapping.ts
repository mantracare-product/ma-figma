/**
 * ABDM "Records shared to ABHA" template-to-record-type mapping store & helpers.
 * Frontend-only localStorage persistence scoped per organization.
 */

import type { DocumentTemplate } from "../documentTemplatesStore";
import type { Form } from "../../data/forms";

const memoryStorage = new Map<string, string>();
const storage =
  typeof window !== "undefined" && window.localStorage
    ? window.localStorage
    : {
        getItem: (k: string) => memoryStorage.get(k) ?? null,
        setItem: (k: string, v: string) => void memoryStorage.set(k, v),
      };

export const ABDM_RECORD_TYPES = [
  "Prescription",
  "OP consultation",
  "Diagnostic report",
  "Discharge summary",
  "Immunization record",
  "Health document",
  "Wellness record",
  "Invoice",
] as const;

export type AbdmRecordType = (typeof ABDM_RECORD_TYPES)[number];

export type AbdmRecordTypeMapping = Record<AbdmRecordType, string[]>;

export const ABDM_RECORD_MAPPING_KEY = "mantra_abdm_record_mapping_v1";
export const ABDM_RECORD_MAPPING_EVENT = "mantra_abdm_record_mapping_updated";
export const ABDM_APPT_WORKFLOWS_KEY = "mantra_abdm_appointment_workflows_v1";

export type AbdmDocumentEligibilityReason =
  | "no_appointment"
  | "workflow_not_selected"
  | "template_not_mapped";

export interface AbdmDocumentEligibility {
  eligible: boolean;
  abdmRecordType?: AbdmRecordType;
  reason?: AbdmDocumentEligibilityReason;
}

export interface TemplateOption {
  /** Unique key: `doc:<id>` or `form:<id>` */
  key: string;
  id: string;
  name: string;
  group: "Documents" | "Forms";
  category?: string;
}

export interface MappingSuggestion {
  recordType: AbdmRecordType;
  templateKey: string;
  templateName: string;
  group: "Documents" | "Forms";
  category: string;
}

export function createEmptyRecordMapping(): AbdmRecordTypeMapping {
  return {
    Prescription: [],
    "OP consultation": [],
    "Diagnostic report": [],
    "Discharge summary": [],
    "Immunization record": [],
    "Health document": [],
    "Wellness record": [],
    Invoice: [],
  };
}

function normalizeMapping(raw: unknown): AbdmRecordTypeMapping {
  const base = createEmptyRecordMapping();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  const seen = new Set<string>();
  for (const rt of ABDM_RECORD_TYPES) {
    const arr = Array.isArray(obj[rt]) ? (obj[rt] as unknown[]) : [];
    const clean: string[] = [];
    for (const item of arr) {
      if (typeof item === "string" && item && !seen.has(item)) {
        seen.add(item);
        clean.push(item);
      }
    }
    base[rt] = clean;
  }
  return base;
}

export function getAbdmRecordTypeMapping(orgId: string): AbdmRecordTypeMapping {
  try {
    const raw = storage.getItem(ABDM_RECORD_MAPPING_KEY);
    if (!raw) return createEmptyRecordMapping();
    const all = JSON.parse(raw) as Record<string, unknown>;
    return normalizeMapping(all?.[orgId]);
  } catch {
    return createEmptyRecordMapping();
  }
}

export function saveAbdmRecordTypeMapping(
  orgId: string,
  mapping: AbdmRecordTypeMapping
): AbdmRecordTypeMapping {
  const normalized = normalizeMapping(mapping);
  try {
    const raw = storage.getItem(ABDM_RECORD_MAPPING_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    all[orgId] = normalized;
    storage.setItem(ABDM_RECORD_MAPPING_KEY, JSON.stringify(all));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(ABDM_RECORD_MAPPING_EVENT, { detail: { orgId } }));
    }
  } catch {
    // ignore storage errors
  }
  return normalized;
}

/** Remove any template keys that no longer exist in document/form templates. */
export function pruneDeletedTemplates(
  mapping: AbdmRecordTypeMapping,
  validKeys: Set<string>
): { mapping: AbdmRecordTypeMapping; removedCount: number } {
  let removedCount = 0;
  const next = createEmptyRecordMapping();
  for (const rt of ABDM_RECORD_TYPES) {
    next[rt] = mapping[rt].filter((k) => {
      if (validKeys.has(k)) return true;
      removedCount += 1;
      return false;
    });
  }
  return { mapping: next, removedCount };
}

export function pruneDeletedTemplatesInStorage(
  orgId: string,
  validKeys: Set<string>
): AbdmRecordTypeMapping {
  const current = getAbdmRecordTypeMapping(orgId);
  const { mapping, removedCount } = pruneDeletedTemplates(current, validKeys);
  if (removedCount > 0) {
    return saveAbdmRecordTypeMapping(orgId, mapping);
  }
  return current;
}

/** Build unified grouped template options from existing document & form templates. */
export function buildTemplateOptions(
  docTemplates: Pick<DocumentTemplate, "id" | "name" | "category">[],
  formTemplates: Pick<Form, "id" | "name" | "category">[]
): TemplateOption[] {
  const docs: TemplateOption[] = docTemplates.map((d) => ({
    key: `doc:${d.id}`,
    id: String(d.id),
    name: d.name,
    group: "Documents",
    category: d.category,
  }));
  const forms: TemplateOption[] = formTemplates.map((f) => ({
    key: `form:${f.id}`,
    id: String(f.id),
    name: f.name,
    group: "Forms",
    category: f.category,
  }));
  return [...docs, ...forms];
}

const CATEGORY_TO_RECORD_TYPE: Record<string, AbdmRecordType> = {
  prescription: "Prescription",
  prescriptions: "Prescription",
  invoices: "Invoice",
  invoice: "Invoice",
  "session notes": "OP consultation",
  "session note": "OP consultation",
};

/**
 * Suggest record type matches from template category without auto-applying them.
 * Excludes templates already assigned to any record type.
 */
export function getCategoryMappingSuggestions(
  options: TemplateOption[],
  currentMapping: AbdmRecordTypeMapping
): MappingSuggestion[] {
  const assigned = new Set<string>();
  for (const rt of ABDM_RECORD_TYPES) {
    for (const k of currentMapping[rt]) assigned.add(k);
  }

  const suggestions: MappingSuggestion[] = [];
  for (const opt of options) {
    if (assigned.has(opt.key)) continue;
    const cat = (opt.category || "").trim().toLowerCase();
    const target = CATEGORY_TO_RECORD_TYPE[cat];
    if (target) {
      suggestions.push({
        recordType: target,
        templateKey: opt.key,
        templateName: opt.name,
        group: opt.group,
        category: opt.category || "",
      });
    }
  }
  return suggestions;
}

/** Find which record type owns a given template key, if any. */
export function findOwnerRecordType(
  mapping: AbdmRecordTypeMapping,
  templateKey: string
): AbdmRecordType | undefined {
  for (const rt of ABDM_RECORD_TYPES) {
    if (mapping[rt].includes(templateKey)) return rt;
  }
  return undefined;
}

/** Resolve the ABDM record type for a generated document or staff-submitted form. */
export function resolveMappedAbdmRecordType(
  orgId: string,
  templateKey: string
): AbdmRecordType | undefined {
  if (!orgId || !templateKey) return undefined;
  const mapping = getAbdmRecordTypeMapping(orgId);
  return findOwnerRecordType(mapping, templateKey);
}

/**
 * Assign a template key to a single ABDM record type (moving it from any previous one),
 * or pass `null` to unlink it from all record types.
 */
export function setTemplateAbdmRecordType(
  mapping: AbdmRecordTypeMapping,
  templateKey: string,
  recordType: AbdmRecordType | null
): AbdmRecordTypeMapping {
  const next = createEmptyRecordMapping();
  for (const rt of ABDM_RECORD_TYPES) {
    next[rt] = mapping[rt].filter((k) => k !== templateKey);
  }
  if (recordType) {
    next[recordType] = [...next[recordType], templateKey];
  }
  return next;
}

/** Active organization ID helper for non-hook callers (documents/forms). */
export function getActiveAbdmOrgId(): string {
  if (typeof window === "undefined") return "demo";
  return (
    window.localStorage?.getItem("mantra_active_org_id_v1") ||
    window.localStorage?.getItem("signup_org_id") ||
    "demo"
  );
}

/** Selected appointment workflows eligible for ABHA linking (none by default). */
export function getAbdmAppointmentWorkflows(orgId: string): string[] {
  try {
    const raw = storage.getItem(ABDM_APPT_WORKFLOWS_KEY);
    if (!raw) return [];
    const all = JSON.parse(raw) as Record<string, unknown>;
    const list = all?.[orgId];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string" && Boolean(x)) : [];
  } catch {
    return [];
  }
}

export function saveAbdmAppointmentWorkflows(orgId: string, workflowIds: string[]): string[] {
  const clean = Array.from(new Set(workflowIds.filter(Boolean)));
  try {
    const raw = storage.getItem(ABDM_APPT_WORKFLOWS_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    all[orgId] = clean;
    storage.setItem(ABDM_APPT_WORKFLOWS_KEY, JSON.stringify(all));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(ABDM_RECORD_MAPPING_EVENT, { detail: { orgId } }));
    }
  } catch {
    // ignore storage errors
  }
  return clean;
}

/**
 * Evaluate whether a generated document is eligible to be shared to ABHA.
 * Checks the appointment's workflow (never the encounter's) AND template mapping.
 */
export function evaluateDocumentAbhaEligibility(input: {
  orgId: string;
  templateKey?: string;
  hasAppointment: boolean;
  appointmentProcessId?: string;
}): AbdmDocumentEligibility {
  if (!input.hasAppointment) {
    return { eligible: false, reason: "no_appointment" };
  }
  const allowedWorkflows = getAbdmAppointmentWorkflows(input.orgId);
  if (!input.appointmentProcessId || !allowedWorkflows.includes(input.appointmentProcessId)) {
    return { eligible: false, reason: "workflow_not_selected" };
  }
  const recordType = input.templateKey
    ? resolveMappedAbdmRecordType(input.orgId, input.templateKey)
    : undefined;
  if (!recordType) {
    return { eligible: false, reason: "template_not_mapped" };
  }
  return { eligible: true, abdmRecordType: recordType };
}
