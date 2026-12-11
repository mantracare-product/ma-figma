/**
 * callAgentStore.ts
 * Path: src/lib/callAgentStore.ts
 *
 * Reactive store for Call Agent rules (Calls page > Agents view).
 * Mirrors whatsappAgentStore: priority ordering, status toggle, duplicate, delete.
 *
 * Number assignment rules (enforced here on every save, and in the drawer UI):
 * - Inbound: a phone number can have only one agent attached.
 * - Outbound: a phone number can have any number of agents attached.
 */

import { useEffect, useState } from "react";
import type { HandoffCondition } from "./whatsappAgentStore";

export type CallAgentDirection = "inbound" | "outbound";

export interface CallAgentCallSettings {
  callingHoursStart: string;
  callingHoursEnd: string;
  callDurationMinutes: number;
  hangupWindowMinutes: number;
  aiModel: string;
  aiVoice: string;
  aiVoiceSpeed: number;
  aiTone: string;
  aiStyle: string;
  retryRulesEnabled: boolean;
  retryAttempts: number;
  retryDelay: number;
  detectVoicemail: boolean; // Outbound agents only
}

export interface CallAgentCrmSettings {
  // Inbound only
  create_contact_enabled: boolean;
  contact_type?: string;
  default_process_id?: string;
  default_process_name?: string;
  default_stage_id?: string;
  default_stage_name?: string;
  allow_booking_appointment: boolean;
  // Inbound and outbound
  allow_assign_stage_by_description: boolean;
}

export interface CallAgentRule {
  id: string;
  name: string;
  description?: string;
  direction: CallAgentDirection;
  phone_numbers: string[];
  is_active: boolean;
  enabled: boolean; // Alias of is_active
  priority: number;

  // Greeting, System Prompt and Sign Off
  greeting: string;
  system_prompt: string;
  sign_off: string;

  // Transfer to Human (targets are phone numbers)
  handoff_enabled: boolean;
  handoff_conditions: HandoffCondition[];

  // Call Settings
  call_settings: CallAgentCallSettings;

  // Knowledge Base
  use_kb: boolean;
  knowledge_base_ids: string[];

  // CRM Settings
  crm: CallAgentCrmSettings;

  createdAt?: string;
  updatedAt?: string;
}

export const CALL_AGENT_STORAGE_KEY = "mantra_call_agent_rules_v1";
export const CALL_AGENT_EVENT = "call_agent_rules_updated";

export const DEFAULT_CALL_SETTINGS: CallAgentCallSettings = {
  callingHoursStart: "09:00",
  callingHoursEnd: "18:00",
  callDurationMinutes: 15,
  hangupWindowMinutes: 2,
  aiModel: "Gemini 2.5 Flash",
  aiVoice: "Ava",
  aiVoiceSpeed: 1.0,
  aiTone: "Professional",
  aiStyle: "Balanced",
  retryRulesEnabled: false,
  retryAttempts: 3,
  retryDelay: 5,
  detectVoicemail: true,
};

export const DEFAULT_CRM_SETTINGS: CallAgentCrmSettings = {
  create_contact_enabled: false,
  allow_booking_appointment: false,
  allow_assign_stage_by_description: false,
};

export const DEFAULT_CALL_AGENT_RULES: CallAgentRule[] = [
  {
    id: "call-agent-1",
    name: "Inbound Receptionist",
    description: "Answers incoming calls, books appointments and routes urgent cases to the front desk.",
    direction: "inbound",
    phone_numbers: ["+91 22 5550 0143"],
    is_active: true,
    enabled: true,
    priority: 1,
    greeting: "Hello, thank you for calling {{organization.name}}. How can I help you today?",
    system_prompt:
      "You are the clinic receptionist. Answer questions about services and timings, and book appointments when the caller asks for one.",
    sign_off: "Thank you for calling. Have a great day!",
    handoff_enabled: true,
    handoff_conditions: [
      {
        id: "call-cond-1-1",
        title: "Condition 1",
        prompt: "Caller reports a medical emergency or asks to speak to a person",
        assigneeId: "",
        assignees: [],
        phoneNumbers: ["+1 (555) 123-4567"],
        distributionRule: "round_robin",
        handoffMessage: "Please hold while I transfer your call.",
      },
    ],
    call_settings: { ...DEFAULT_CALL_SETTINGS },
    use_kb: true,
    knowledge_base_ids: [],
    crm: {
      create_contact_enabled: true,
      contact_type: "Lead",
      allow_booking_appointment: true,
      allow_assign_stage_by_description: true,
    },
    createdAt: "2026-12-01",
    updatedAt: "2026-12-01",
  },
  {
    id: "call-agent-2",
    name: "Outbound Follow-up Caller",
    description: "Calls clients to follow up after their visit.",
    direction: "outbound",
    phone_numbers: ["+1 (415) 555-0142"],
    is_active: true,
    enabled: true,
    priority: 2,
    greeting: "Hi {{name}}, this is your care assistant from {{organization.name}}.",
    system_prompt: "Check how the client is doing after their visit and offer a follow-up appointment if needed.",
    sign_off: "Thanks for your time. Take care!",
    handoff_enabled: false,
    handoff_conditions: [],
    call_settings: { ...DEFAULT_CALL_SETTINGS },
    use_kb: false,
    knowledge_base_ids: [],
    crm: { ...DEFAULT_CRM_SETTINGS, allow_assign_stage_by_description: true },
    createdAt: "2026-12-02",
    updatedAt: "2026-12-02",
  },
];

export class CallAgentNumberConflictError extends Error {
  constructor(public number: string, public existingAgentName: string) {
    super(
      `Inbound number ${number} is already attached to the agent "${existingAgentName}". An inbound number can only have one agent.`
    );
    this.name = "CallAgentNumberConflictError";
  }
}

/**
 * Map of inbound number -> agent that owns it (excluding `excludeRuleId`).
 */
export function getInboundNumberOwners(
  rules: CallAgentRule[],
  excludeRuleId?: string
): Record<string, CallAgentRule> {
  const owners: Record<string, CallAgentRule> = {};
  rules.forEach((r) => {
    if (r.direction !== "inbound" || r.id === excludeRuleId) return;
    r.phone_numbers.forEach((n) => {
      if (!owners[n]) owners[n] = r;
    });
  });
  return owners;
}

/**
 * Throws CallAgentNumberConflictError if `rule` attaches an inbound number that another agent already has.
 */
export function assertCallAgentNumbersAvailable(rule: CallAgentRule, rules: CallAgentRule[]) {
  if (rule.direction !== "inbound") return;
  const owners = getInboundNumberOwners(rules, rule.id);
  for (const n of rule.phone_numbers) {
    if (owners[n]) throw new CallAgentNumberConflictError(n, owners[n].name);
  }
}

function normalizeRule(raw: any, index: number): CallAgentRule {
  const is_active = raw.is_active !== undefined ? Boolean(raw.is_active) : raw.enabled !== undefined ? Boolean(raw.enabled) : true;
  return {
    id: raw.id || `call-agent-${Date.now()}-${index}`,
    name: raw.name || "Untitled Call Agent",
    description: raw.description || undefined,
    direction: raw.direction === "inbound" ? "inbound" : "outbound",
    phone_numbers: Array.isArray(raw.phone_numbers) ? raw.phone_numbers : [],
    is_active,
    enabled: is_active,
    priority: typeof raw.priority === "number" ? raw.priority : index + 1,
    greeting: raw.greeting || "",
    system_prompt: raw.system_prompt || "",
    sign_off: raw.sign_off || "",
    handoff_enabled: Boolean(raw.handoff_enabled),
    handoff_conditions: Array.isArray(raw.handoff_conditions) ? raw.handoff_conditions : [],
    call_settings: { ...DEFAULT_CALL_SETTINGS, ...(raw.call_settings || {}) },
    use_kb: Boolean(raw.use_kb),
    knowledge_base_ids: Array.isArray(raw.knowledge_base_ids) ? raw.knowledge_base_ids : [],
    crm: { ...DEFAULT_CRM_SETTINGS, ...(raw.crm || {}) },
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export function getStoredCallAgentRules(): CallAgentRule[] {
  try {
    const raw = localStorage.getItem(CALL_AGENT_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(CALL_AGENT_STORAGE_KEY, JSON.stringify(DEFAULT_CALL_AGENT_RULES));
      return DEFAULT_CALL_AGENT_RULES;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_CALL_AGENT_RULES;
    return parsed
      .map((r, i) => normalizeRule(r, i))
      .sort((a, b) => a.priority - b.priority)
      .map((r, i) => ({ ...r, priority: i + 1 }));
  } catch {
    return DEFAULT_CALL_AGENT_RULES;
  }
}

export function saveStoredCallAgentRules(rules: CallAgentRule[]) {
  try {
    localStorage.setItem(CALL_AGENT_STORAGE_KEY, JSON.stringify(rules));
    window.dispatchEvent(new CustomEvent(CALL_AGENT_EVENT, { detail: rules }));
  } catch (err) {
    console.error("Failed to save call agent rules", err);
  }
}

/**
 * Create or update a call agent rule. Throws CallAgentNumberConflictError when an
 * inbound number is already attached to another agent.
 */
export function upsertCallAgentRule(rule: CallAgentRule): CallAgentRule[] {
  const current = getStoredCallAgentRules();
  assertCallAgentNumbersAvailable(rule, current);
  const today = new Date().toISOString().substring(0, 10);
  const clean: CallAgentRule = { ...rule, enabled: rule.is_active, updatedAt: today };
  const idx = current.findIndex((r) => r.id === rule.id);
  let next: CallAgentRule[];
  if (idx >= 0) {
    next = [...current];
    next[idx] = clean;
  } else {
    next = [...current, { ...clean, id: clean.id || `call-agent-${Date.now()}`, createdAt: today }];
  }
  next = next.map((r, i) => ({ ...r, priority: i + 1 }));
  saveStoredCallAgentRules(next);
  return next;
}

export function useCallAgentStore() {
  const [rules, setRules] = useState<CallAgentRule[]>(getStoredCallAgentRules);

  useEffect(() => {
    const handleUpdate = () => setRules(getStoredCallAgentRules());
    window.addEventListener(CALL_AGENT_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(CALL_AGENT_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const saveRule = (rule: CallAgentRule) => {
    setRules(upsertCallAgentRule(rule));
  };

  const deleteRule = (ruleId: string) => {
    const next = getStoredCallAgentRules()
      .filter((r) => r.id !== ruleId)
      .map((r, i) => ({ ...r, priority: i + 1 }));
    saveStoredCallAgentRules(next);
    setRules(next);
  };

  const duplicateRule = (rule: CallAgentRule) => {
    const today = new Date().toISOString().substring(0, 10);
    const copy: CallAgentRule = {
      ...rule,
      id: `call-agent-${Date.now()}`,
      name: `${rule.name} (Copy)`,
      // An inbound number can only have one agent, so an inbound copy starts without numbers.
      phone_numbers: rule.direction === "inbound" ? [] : [...rule.phone_numbers],
      createdAt: today,
      updatedAt: today,
    };
    saveRule(copy);
  };

  const toggleRuleEnabled = (ruleId: string) => {
    const next = getStoredCallAgentRules().map((r) =>
      r.id === ruleId ? { ...r, is_active: !r.is_active, enabled: !r.is_active } : r
    );
    saveStoredCallAgentRules(next);
    setRules(next);
  };

  return { rules, saveRule, deleteRule, duplicateRule, toggleRuleEnabled };
}
