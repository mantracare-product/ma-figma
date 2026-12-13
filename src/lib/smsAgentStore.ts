import { useState, useEffect } from "react";
import { HandoffCondition, RuleDirection } from "./whatsappAgentStore";

export type SmsTriggerType = "new_message" | "template_reply";

export interface SmsAgentRule {
  id: string;
  name: string;
  description?: string;
  connected_account?: string;
  is_active: boolean;
  enabled: boolean;
  priority: number;

  // Step 2: When it runs
  trigger_type: SmsTriggerType;
  trigger_prompt?: string;
  templateIds?: string[];
  templateNames?: string[];
  condition_type?: "any" | "intent" | "keywords";
  intent_text?: string;
  keywords?: string;
  keyword_match?: "any" | "all";

  // Step 3: Agent replies
  reply_mode?: "ai_prompt" | "template";
  reply_template_id?: string;
  reply_template_name?: string;
  agent_prompt: string;
  use_kb?: boolean;
  send_mode: "auto" | "draft";

  // Step 4: Hand off
  handoff_enabled: boolean;
  handoff_conditions?: HandoffCondition[];
  handoff_condition_prompt?: string;
  handoff_assignee_id?: string | number;
  handoff_assignee_name?: string;
  handoff_message?: string;

  // Step 5: After replying
  create_contact_enabled: boolean;
  contact_category_id?: string;
  contact_category_name?: string;
  workflow_id?: string;
  workflow_name?: string;
  resolve_mode: "condition" | "inactivity" | "transferred_to_team";
  resolve_condition_prompt?: string;
  resolve_after_hours?: number;
  allow_booking_appointment?: boolean;
  allow_assign_stage_by_description?: boolean;

  direction: RuleDirection;
  createdAt?: string;
  updatedAt?: string;
}

export const SMS_AGENT_STORAGE_KEY = "mantra_sms_agent_rules_v1";
export const SMS_AGENT_EVENT = "sms_agent_rules_updated";

export const DEFAULT_SMS_AGENT_RULES: SmsAgentRule[] = [
  {
    id: "sms-rule-1",
    name: "Appointment Reminder Reply Handler",
    description: "Handles SMS replies to appointment reminders (confirmations, reschedules, HELP).",
    connected_account: "all",
    is_active: true,
    enabled: true,
    priority: 1,
    trigger_type: "template_reply",
    templateIds: ["sms-tpl-appt-reminder"],
    templateNames: ["Appointment Reminder"],
    condition_type: "any",
    reply_mode: "ai_prompt",
    agent_prompt:
      "Acknowledge the patient's SMS reply concisely (under 300 chars). If they confirm, thank them and remind them to arrive 10 mins early. If they ask to reschedule, offer available slots or escalate.",
    use_kb: true,
    send_mode: "auto",
    handoff_enabled: true,
    handoff_conditions: [
      {
        id: "sms-cond-1",
        title: "Condition 1",
        prompt: "Patient requests urgent rescheduling, reports symptoms, or replies STOP/HELP",
        assigneeLevel: "user",
        distributionRule: "round_robin",
        assigneeId: 1,
        assigneeName: "Admin User",
        assignees: [{ id: 1, type: "user", name: "Admin User", roleOrDept: "Front Desk" }],
        handoffMessage: "Thanks {{contact_name}}, our care coordinator is reviewing your SMS and will reply shortly.",
      },
    ],
    create_contact_enabled: false,
    resolve_mode: "inactivity",
    resolve_after_hours: 24,
    direction: "both",
    createdAt: "2026-03-01",
  },
  {
    id: "sms-rule-2",
    name: "Inbound SMS Triage & FAQ",
    description: "Responds to new inbound SMS inquiries with clinic hours, location, and booking link.",
    connected_account: "all",
    is_active: true,
    enabled: true,
    priority: 2,
    trigger_type: "new_message",
    trigger_prompt: "Contact sends a general SMS inquiry about clinic hours, location, or booking",
    reply_mode: "ai_prompt",
    agent_prompt:
      "Reply politely and concisely via SMS using the clinic Knowledge Base. Keep replies brief and clear.",
    use_kb: true,
    send_mode: "draft",
    handoff_enabled: true,
    handoff_conditions: [
      {
        id: "sms-cond-2",
        title: "Condition 1",
        prompt: "Patient asks for billing details, prescriptions, or medical advice",
        assigneeLevel: "department",
        distributionRule: "sequential",
        assigneeId: "dept-1",
        assigneeName: "Clinical Operations",
        assignees: [{ id: "dept-1", type: "department", name: "Clinical Operations", roleOrDept: "Department" }],
        handoffMessage: "Thanks {{contact_name}}, I'm connecting you with our clinical team who will text you back shortly.",
      },
    ],
    create_contact_enabled: true,
    resolve_mode: "transferred_to_team",
    direction: "inbound",
    createdAt: "2026-03-05",
  },
];

export function getStoredSmsAgentRules(): SmsAgentRule[] {
  try {
    const raw = localStorage.getItem(SMS_AGENT_STORAGE_KEY);
    if (!raw) return DEFAULT_SMS_AGENT_RULES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SMS_AGENT_RULES;
  } catch {
    return DEFAULT_SMS_AGENT_RULES;
  }
}

export function saveSmsAgentRules(rules: SmsAgentRule[]) {
  try {
    localStorage.setItem(SMS_AGENT_STORAGE_KEY, JSON.stringify(rules));
    window.dispatchEvent(new Event(SMS_AGENT_EVENT));
  } catch {}
}

export function useSmsAgentStore() {
  const [rules, setRules] = useState<SmsAgentRule[]>(() => getStoredSmsAgentRules());

  useEffect(() => {
    const sync = () => setRules(getStoredSmsAgentRules());
    window.addEventListener(SMS_AGENT_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SMS_AGENT_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const addRule = (rule: SmsAgentRule) => {
    const next = [...rules, { ...rule, priority: rules.length + 1 }];
    saveSmsAgentRules(next);
    setRules(next);
  };

  const updateRule = (updated: SmsAgentRule) => {
    const next = rules.map((r) => (r.id === updated.id ? updated : r));
    saveSmsAgentRules(next);
    setRules(next);
  };

  const deleteRule = (id: string) => {
    const next = rules.filter((r) => r.id !== id).map((r, i) => ({ ...r, priority: i + 1 }));
    saveSmsAgentRules(next);
    setRules(next);
  };

  const toggleRuleEnabled = (id: string) => {
    const next = rules.map((r) =>
      r.id === id ? { ...r, is_active: !r.is_active, enabled: !r.is_active } : r
    );
    saveSmsAgentRules(next);
    setRules(next);
  };

  const duplicateRule = (id: string) => {
    const src = rules.find((r) => r.id === id);
    if (!src) return;
    const copy: SmsAgentRule = {
      ...src,
      id: `sms-rule-${Date.now()}`,
      name: `${src.name} (Copy)`,
      priority: rules.length + 1,
    };
    const next = [...rules, copy];
    saveSmsAgentRules(next);
    setRules(next);
  };

  return {
    rules,
    addRule,
    updateRule,
    deleteRule,
    toggleRuleEnabled,
    duplicateRule,
  };
}
