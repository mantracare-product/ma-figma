import React, { useState, useEffect, useMemo, useRef } from "react";
import DrawerShell from "../ui/DrawerShell";
import { ChevronDown, ChevronUp, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { SmsAgentRule, SmsTriggerType } from "../../../lib/smsAgentStore";
import { HandoffCondition } from "../../../lib/whatsappAgentStore";
import { getStoredSmsTemplates } from "../../../lib/messagingTemplatesStore";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { getStoredDepartments } from "../../../lib/departmentStore";
import { getStoredProcesses } from "../../../lib/useProcessStore";
import { getContactCategories } from "../../../lib/contactCategoriesStore";
import DocumentSelectFieldsModal from "../ui/DocumentSelectFieldsModal";
import HandoffConditionsSection from "./HandoffConditionsSection";
import AdminScopeSection from "../../pages/admin/components/AdminScopeSection";
import type { ScopingRule } from "../../context/FieldRegistryContext";

export interface SmsAgentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  rule: SmsAgentRule | null;
  onSave: (rule: SmsAgentRule) => void;
  onDelete?: (ruleId: string) => void;
  isAdminMode?: boolean;
  scopingRules?: ScopingRule[];
  onScopingRulesChange?: (rules: ScopingRule[]) => void;
}

export default function SmsAgentDrawer({
  isOpen,
  onClose,
  rule,
  onSave,
  onDelete,
  isAdminMode = false,
  scopingRules = [],
  onScopingRulesChange,
}: SmsAgentDrawerProps) {
  const smsTemplates = useMemo(() => getStoredSmsTemplates(), [isOpen]);
  const teamMembers = useMemo(() => getStoredTeamMembers(), [isOpen]);
  const departments = useMemo(() => getStoredDepartments(), [isOpen]);
  const processes = useMemo(
    () => getStoredProcesses().filter((p) => (p.entityType || "client") === "client"),
    [isOpen]
  );
  const contactCategories = useMemo(() => getContactCategories(), [isOpen]);

  const [openSection, setOpenSection] = useState<number>(1);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [connectedAccount, setConnectedAccount] = useState("all");

  // Section 2
  const [triggerType, setTriggerType] = useState<SmsTriggerType>("new_message");
  const [triggerPrompt, setTriggerPrompt] = useState("");
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>([]);
  const [conditionType, setConditionType] = useState<"any" | "intent" | "keywords">("any");
  const [intentText, setIntentText] = useState("");
  const [keywords, setKeywords] = useState("");

  // Section 3
  const [replyMode, setReplyMode] = useState<"ai_prompt" | "template">("ai_prompt");
  const [replyTemplateId, setReplyTemplateId] = useState("");
  const [agentPrompt, setAgentPrompt] = useState("");
  const [useKb, setUseKb] = useState(true);
  const [sendMode, setSendMode] = useState<"auto" | "draft">("auto");

  // Section 4
  const [handoffEnabled, setHandoffEnabled] = useState(true);
  const [handoffConditionsOpen, setHandoffConditionsOpen] = useState(true);
  const [handoffConditions, setHandoffConditions] = useState<HandoffCondition[]>([]);
  const handoffMessageRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  // Section 5
  const [createContactEnabled, setCreateContactEnabled] = useState(false);
  const [contactCategoryId, setContactCategoryId] = useState("");
  const [workflowId, setWorkflowId] = useState("");
  const [resolveMode, setResolveMode] = useState<"condition" | "inactivity" | "transferred_to_team">("inactivity");
  const [allowBookingAppointment, setAllowBookingAppointment] = useState<boolean>(false);
  const [allowAssignStageByDescription, setAllowAssignStageByDescription] = useState<boolean>(false);
  const [resolveConditionPrompt, setResolveConditionPrompt] = useState("");
  const [resolveAfterHours, setResolveAfterHours] = useState(24);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [variableModalOpen, setVariableModalOpen] = useState(false);
  const [activeVariableTarget, setActiveVariableTarget] = useState<
    { type: "agentPrompt" } | { type: "handoffCondition"; conditionId: string } | null
  >(null);
  const agentPromptRef = useRef<HTMLTextAreaElement | null>(null);

  const buildDefaultCondition = (): HandoffCondition => {
    const defaultMember = teamMembers[0];
    return {
      id: `sms-cond-${Date.now()}`,
      title: "Condition 1",
      prompt: "",
      assigneeLevel: "user",
      distributionRule: "round_robin",
      assigneeId: defaultMember?.id || 1,
      assigneeName: defaultMember?.name || "Admin User",
      assignees: defaultMember
        ? [
            {
              id: defaultMember.id,
              type: "user",
              name: defaultMember.name,
              roleOrDept: defaultMember.role || defaultMember.department || "Team Member",
            },
          ]
        : [],
      handoffMessage:
        "Thanks {{contact_name}}, I'm connecting you with our team who will reply shortly.",
    };
  };

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setOpenSection(1);
    if (rule) {
      setName(rule.name || "");
      setDescription(rule.description || "");
      setConnectedAccount(rule.connected_account || "all");
      setTriggerType(rule.trigger_type || "new_message");
      setTriggerPrompt(rule.trigger_prompt || "");
      setSelectedTemplateIds(rule.templateIds || []);
      setConditionType(rule.condition_type || "any");
      setIntentText(rule.intent_text || "");
      setKeywords(rule.keywords || "");
      setReplyMode(rule.reply_mode || "ai_prompt");
      setReplyTemplateId(rule.reply_template_id || smsTemplates[0]?.id || "");
      setAgentPrompt(rule.agent_prompt || "");
      setUseKb(rule.use_kb !== false);
      setSendMode(rule.send_mode || "auto");
      setHandoffEnabled(rule.handoff_enabled !== false);
      setHandoffConditions(
        Array.isArray(rule.handoff_conditions) && rule.handoff_conditions.length > 0
          ? rule.handoff_conditions
          : [buildDefaultCondition()]
      );
      setHandoffConditionsOpen(true);
      setCreateContactEnabled(Boolean(rule.create_contact_enabled));
      setContactCategoryId(rule.contact_category_id || "");
      setWorkflowId(rule.workflow_id || "");
      setResolveMode(rule.resolve_mode || "inactivity");
      setAllowBookingAppointment(Boolean(rule.allow_booking_appointment));
      setAllowAssignStageByDescription(Boolean(rule.allow_assign_stage_by_description));
      setResolveConditionPrompt(rule.resolve_condition_prompt || "");
      setResolveAfterHours(rule.resolve_after_hours || 24);
    } else {
      setName("");
      setDescription("");
      setConnectedAccount("all");
      setTriggerType("new_message");
      setTriggerPrompt("");
      setSelectedTemplateIds(smsTemplates[0] ? [smsTemplates[0].id] : []);
      setConditionType("any");
      setIntentText("");
      setKeywords("");
      setReplyMode("ai_prompt");
      setReplyTemplateId(smsTemplates[0]?.id || "");
      setAgentPrompt(
        "Reply concisely via SMS using the clinic Knowledge Base. Keep responses friendly and under 300 characters."
      );
      setUseKb(true);
      setSendMode("auto");
      setHandoffEnabled(true);
      setHandoffConditions([buildDefaultCondition()]);
      setHandoffConditionsOpen(true);
      setCreateContactEnabled(false);
      setContactCategoryId("");
      setWorkflowId("");
      setResolveMode("inactivity");
      setAllowBookingAppointment(false);
      setAllowAssignStageByDescription(false);
      setResolveConditionPrompt("");
      setResolveAfterHours(24);
    }
  }, [rule, isOpen]);

  const handleInsertModalVariable = (token: string) => {
    if (!activeVariableTarget) return;
    if (activeVariableTarget.type === "agentPrompt") {
      const textarea = agentPromptRef.current;
      if (!textarea) {
        setAgentPrompt((prev) => (prev ? `${prev} ${token}` : token));
      } else {
        const start = textarea.selectionStart ?? agentPrompt.length;
        const end = textarea.selectionEnd ?? agentPrompt.length;
        setAgentPrompt(agentPrompt.substring(0, start) + token + agentPrompt.substring(end));
      }
    } else {
      const targetId = activeVariableTarget.conditionId;
      const textarea = handoffMessageRefs.current[targetId];
      setHandoffConditions((prev) =>
        prev.map((c) => {
          if (c.id !== targetId) return c;
          if (!textarea) {
            return {
              ...c,
              handoffMessage: c.handoffMessage ? `${c.handoffMessage} ${token}` : token,
            };
          }
          const start = textarea.selectionStart ?? c.handoffMessage.length;
          const end = textarea.selectionEnd ?? c.handoffMessage.length;
          return {
            ...c,
            handoffMessage:
              c.handoffMessage.substring(0, start) + token + c.handoffMessage.substring(end),
          };
        })
      );
      setErrors((prev) => ({ ...prev, [`handoff_message_${targetId}`]: "" }));
    }
    setVariableModalOpen(false);
    setActiveVariableTarget(null);
  };

  const handleSave = () => {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = "Rule name is required";
    if (triggerType === "new_message" && !triggerPrompt.trim()) {
      nextErrors.trigger_prompt = "Trigger prompt is required";
    }
    if (replyMode === "ai_prompt" && !agentPrompt.trim()) {
      nextErrors.agent_prompt = "Agent reply prompt is required";
    }
    if (handoffEnabled) {
      handoffConditions.forEach((c, idx) => {
        if (!c.prompt.trim()) {
          nextErrors[`handoff_prompt_${c.id}`] = `Condition ${idx + 1}: Prompt is required`;
        }
        const level = c.assigneeLevel || "user";
        if ((c.assignees || []).filter((a) => a.type === level).length === 0) {
          nextErrors[`handoff_assignee_${c.id}`] = `Condition ${idx + 1}: Assign at least one ${level}`;
        }
        if (!c.handoffMessage.trim()) {
          nextErrors[`handoff_message_${c.id}`] = `Condition ${idx + 1}: Hand off message is required`;
        }
      });
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.name) setOpenSection(1);
      else if (nextErrors.trigger_prompt) setOpenSection(2);
      else if (nextErrors.agent_prompt) setOpenSection(3);
      else setOpenSection(4);
      toast.error("Please fill all required fields");
      return;
    }

    const templateNames = smsTemplates
      .filter((t) => selectedTemplateIds.includes(t.id))
      .map((t) => t.name);
    const replyTpl = smsTemplates.find((t) => t.id === replyTemplateId);
    const primaryCond = handoffConditions[0];

    const saved: SmsAgentRule = {
      id: rule ? rule.id : `sms-rule-${Date.now()}`,
      name: name.trim(),
      description: description.trim() || undefined,
      connected_account: connectedAccount,
      is_active: rule ? rule.is_active : true,
      enabled: rule ? rule.enabled : true,
      priority: rule ? rule.priority : 999,
      trigger_type: triggerType,
      trigger_prompt: triggerType === "new_message" ? triggerPrompt.trim() : undefined,
      templateIds: triggerType === "template_reply" ? selectedTemplateIds : undefined,
      templateNames: triggerType === "template_reply" ? templateNames : undefined,
      condition_type: triggerType === "template_reply" ? conditionType : undefined,
      intent_text: conditionType === "intent" ? intentText.trim() : undefined,
      keywords: conditionType === "keywords" ? keywords.trim() : undefined,
      reply_mode: replyMode,
      reply_template_id: replyMode === "template" ? replyTemplateId : undefined,
      reply_template_name: replyMode === "template" ? replyTpl?.name : undefined,
      agent_prompt: agentPrompt.trim(),
      use_kb: useKb,
      send_mode: sendMode,
      handoff_enabled: handoffEnabled,
      handoff_conditions: handoffEnabled ? handoffConditions : undefined,
      handoff_condition_prompt: handoffEnabled ? primaryCond?.prompt.trim() : undefined,
      handoff_assignee_id: handoffEnabled ? primaryCond?.assigneeId : undefined,
      handoff_assignee_name: handoffEnabled ? primaryCond?.assigneeName : undefined,
      handoff_message: handoffEnabled ? primaryCond?.handoffMessage.trim() : undefined,
      create_contact_enabled: createContactEnabled,
      contact_category_id: createContactEnabled ? contactCategoryId || undefined : undefined,
      contact_category_name: createContactEnabled ? contactCategoryId || undefined : undefined,
      workflow_id: createContactEnabled ? workflowId || undefined : undefined,
      workflow_name: createContactEnabled
        ? processes.find((p) => p.id === workflowId)?.name
        : undefined,
      resolve_mode: resolveMode,
      resolve_condition_prompt: resolveMode === "condition" ? resolveConditionPrompt.trim() : undefined,
      resolve_after_hours: resolveMode === "inactivity" ? resolveAfterHours : undefined,
      allow_booking_appointment: allowBookingAppointment,
      allow_assign_stage_by_description: allowAssignStageByDescription,
      direction: rule?.direction || "both",
    };

    onSave(saved);
    toast.success(rule ? `SMS rule "${saved.name}" updated` : `SMS rule "${saved.name}" created`);
    onClose();
  };

  const renderSectionHeader = (num: number, title: string, subtitle: string) => (
    <button
      type="button"
      onClick={() => setOpenSection((prev) => (prev === num ? 0 : num))}
      className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
        openSection === num ? "rounded-t-lg" : "rounded-lg"
      }`}
    >
      <div>
        <p className="text-sm font-bold text-fg">
          {num}. {title}
        </p>
        <p className="text-xs text-fg-muted mt-0.5">{subtitle}</p>
      </div>
      {openSection === num ? (
        <ChevronUp className="w-4 h-4 text-fg-subtle shrink-0" />
      ) : (
        <ChevronDown className="w-4 h-4 text-fg-subtle shrink-0" />
      )}
    </button>
  );

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={rule ? "Edit SMS Agent Rule" : "New SMS Agent Rule"}
      subtitle="Automate SMS replies, template follow-ups, and team transfers"
      width="max-w-2xl"
      footer={
        <div className="flex items-center justify-between w-full">
          {rule && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete(rule.id);
                onClose();
              }}
              className="h-9 px-3 rounded-lg text-xs font-semibold text-accent-rose-fg-600 hover:bg-accent-rose-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-line bg-surface text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="h-9 px-4 rounded-lg bg-brand hover:bg-primary-800-alt text-xs font-semibold text-fg-on-emphasis shadow-xs cursor-pointer"
            >
              {rule ? "Save Changes" : "Create Rule"}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        {/* 1. Name */}
        <div className="border border-line rounded-lg bg-surface">
          {renderSectionHeader(1, "Name", "Identify this SMS automation rule")}
          {openSection === 1 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3.5">
              <div>
                <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                  Rule name <span className="text-danger-fg-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((p) => ({ ...p, name: "" }));
                  }}
                  placeholder="e.g. Appointment Reminder Reply Handler"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface text-fg"
                />
                {errors.name && <p className="text-xs text-danger-fg-500 mt-1">{errors.name}</p>}
              </div>
              <div>
                <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional summary of what this SMS agent handles"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface text-fg"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. When it runs */}
        <div className="border border-line rounded-lg bg-surface">
          {renderSectionHeader(2, "When it runs", "Choose whether this runs on new SMS or template replies")}
          {openSection === 2 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTriggerType("new_message")}
                  className={`p-3 rounded-lg border text-left cursor-pointer transition-all ${
                    triggerType === "new_message"
                      ? "border-primary-500 bg-primary-50/40"
                      : "border-line hover:border-line-strong"
                  }`}
                >
                  <p className="text-xs font-bold text-fg">New SMS message</p>
                  <p className="text-[11px] text-fg-muted mt-0.5">Trigger on inbound SMS messages</p>
                </button>
                <button
                  type="button"
                  onClick={() => setTriggerType("template_reply")}
                  className={`p-3 rounded-lg border text-left cursor-pointer transition-all ${
                    triggerType === "template_reply"
                      ? "border-primary-500 bg-primary-50/40"
                      : "border-line hover:border-line-strong"
                  }`}
                >
                  <p className="text-xs font-bold text-fg">Reply to SMS template</p>
                  <p className="text-[11px] text-fg-muted mt-0.5">Trigger when contact replies to a template</p>
                </button>
              </div>

              {triggerType === "new_message" ? (
                <div>
                  <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                    Run when <span className="text-danger-fg-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={triggerPrompt}
                    onChange={(e) => {
                      setTriggerPrompt(e.target.value);
                      if (errors.trigger_prompt) setErrors((p) => ({ ...p, trigger_prompt: "" }));
                    }}
                    placeholder="e.g. Contact texts asking about clinic hours, directions, or appointment booking"
                    className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface resize-none"
                  />
                  {errors.trigger_prompt && (
                    <p className="text-xs text-danger-fg-500 mt-1">{errors.trigger_prompt}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                      SMS Templates
                    </label>
                    <div className="max-h-36 overflow-y-auto border border-line rounded-lg divide-y divide-line-subtle">
                      {smsTemplates.map((tpl) => {
                        const checked = selectedTemplateIds.includes(tpl.id);
                        return (
                          <label
                            key={tpl.id}
                            className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-surface-subtle cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedTemplateIds((prev) =>
                                  checked ? prev.filter((id) => id !== tpl.id) : [...prev, tpl.id]
                                )
                              }
                            />
                            <span className="font-medium text-fg-soft">{tpl.name}</span>
                            <span className="text-fg-subtle ml-auto">{tpl.category}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                      Reply condition
                    </label>
                    <select
                      value={conditionType}
                      onChange={(e) => setConditionType(e.target.value as any)}
                      className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface cursor-pointer"
                    >
                      <option value="any">Any reply</option>
                      <option value="intent">Matches AI intent</option>
                      <option value="keywords">Contains keywords</option>
                    </select>
                  </div>
                  {conditionType === "intent" && (
                    <input
                      type="text"
                      value={intentText}
                      onChange={(e) => setIntentText(e.target.value)}
                      placeholder="Describe the intent (e.g. wants to reschedule)"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface"
                    />
                  )}
                  {conditionType === "keywords" && (
                    <input
                      type="text"
                      value={keywords}
                      onChange={(e) => setKeywords(e.target.value)}
                      placeholder="Comma-separated keywords (e.g. confirm, yes, reschedule)"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface"
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3. Agent replies */}
        <div className="border border-line rounded-lg bg-surface">
          {renderSectionHeader(3, "Agent replies", "Configure how the AI drafts or sends SMS responses")}
          {openSection === 3 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setReplyMode("ai_prompt")}
                  className={`p-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    replyMode === "ai_prompt"
                      ? "border-primary-500 bg-primary-50/40 text-primary-fg-700"
                      : "border-line text-fg-secondary"
                  }`}
                >
                  AI Prompt Reply
                </button>
                <button
                  type="button"
                  onClick={() => setReplyMode("template")}
                  className={`p-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    replyMode === "template"
                      ? "border-primary-500 bg-primary-50/40 text-primary-fg-700"
                      : "border-line text-fg-secondary"
                  }`}
                >
                  SMS Template Reply
                </button>
              </div>

              {replyMode === "ai_prompt" ? (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[13px] font-medium text-fg-secondary">
                      Reply instructions <span className="text-danger-fg-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveVariableTarget({ type: "agentPrompt" });
                        setVariableModalOpen(true);
                      }}
                      className="h-7 px-2.5 text-xs font-medium text-fg-secondary bg-surface border border-line rounded-md hover:bg-surface-subtle flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-primary-fg-600" />
                      <span>Insert variable</span>
                    </button>
                  </div>
                  <textarea
                    ref={agentPromptRef}
                    rows={3}
                    value={agentPrompt}
                    onChange={(e) => {
                      setAgentPrompt(e.target.value);
                      if (errors.agent_prompt) setErrors((p) => ({ ...p, agent_prompt: "" }));
                    }}
                    className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface resize-none"
                  />
                  {errors.agent_prompt && (
                    <p className="text-xs text-danger-fg-500 mt-1">{errors.agent_prompt}</p>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                    Select SMS Template
                  </label>
                  <select
                    value={replyTemplateId}
                    onChange={(e) => setReplyTemplateId(e.target.value)}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface cursor-pointer"
                  >
                    {smsTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.category})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-fg-secondary">Use Knowledge Base</span>
                <input
                  type="checkbox"
                  checked={useKb}
                  onChange={(e) => setUseKb(e.target.checked)}
                  className="cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                  Delivery mode
                </label>
                <select
                  value={sendMode}
                  onChange={(e) => setSendMode(e.target.value as "auto" | "draft")}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface cursor-pointer"
                >
                  <option value="auto">Send automatically</option>
                  <option value="draft">Save as draft for review</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* 4. Transfer to Human */}
        <div className="border border-line rounded-lg bg-surface">
          {renderSectionHeader(4, "Transfer to Human", "Escalate SMS conversations to team members or departments")}
          {openSection === 4 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              <HandoffConditionsSection
                handoffEnabled={handoffEnabled}
                onToggleHandoffEnabled={(checked) => {
                  setHandoffEnabled(checked);
                  if (!checked) {
                    setErrors((prev) => {
                      const cleaned = { ...prev };
                      Object.keys(cleaned).forEach((k) => {
                        if (k.startsWith("handoff_")) delete cleaned[k];
                      });
                      return cleaned;
                    });
                  }
                }}
                handoffConditions={handoffConditions}
                onChangeConditions={setHandoffConditions}
                handoffConditionsOpen={handoffConditionsOpen}
                onToggleConditionsOpen={setHandoffConditionsOpen}
                teamMembers={teamMembers}
                departments={departments}
                errors={errors}
                onClearError={(key) => setErrors((prev) => ({ ...prev, [key]: "" }))}
                onInsertVariable={(conditionId) => {
                  setActiveVariableTarget({ type: "handoffCondition", conditionId });
                  setVariableModalOpen(true);
                }}
                registerMessageRef={(conditionId, el) => {
                  handoffMessageRefs.current[conditionId] = el;
                }}
                toggleLabel="Transfer to Human"
                toggleTooltip="Escalate the SMS conversation when a condition matches."
                isAdminMode={isAdminMode}
                scopingRules={scopingRules}
              />
            </div>
          )}
        </div>

        {/* 5. After replying */}
        <div className="border border-line rounded-lg bg-surface">
          {renderSectionHeader(5, "After replying", "CRM contact creation and resolution rules")}
          {openSection === 5 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-fg-secondary">
                  Auto-create CRM contact
                </span>
                <input
                  type="checkbox"
                  checked={createContactEnabled}
                  onChange={(e) => setCreateContactEnabled(e.target.checked)}
                  className="cursor-pointer"
                />
              </div>

              {createContactEnabled && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-fg-secondary mb-1">
                      Contact category
                    </label>
                    <select
                      value={contactCategoryId}
                      onChange={(e) => setContactCategoryId(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs rounded-lg border border-line bg-surface cursor-pointer"
                    >
                      <option value="">None</option>
                      {contactCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-fg-secondary mb-1">
                      Default workflow assignment
                    </label>
                    <select
                      value={workflowId}
                      onChange={(e) => setWorkflowId(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs rounded-lg border border-line bg-surface cursor-pointer"
                    >
                      <option value="">None</option>
                      {processes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <span className="text-[13px] font-medium text-fg-secondary">
                  Allow booking appointment
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowBookingAppointment}
                    onChange={(e) => setAllowBookingAppointment(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-surface-strong rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                </label>
              </div>

              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <span className="text-[13px] font-medium text-fg-secondary">
                  Allow agent to assign process stage matching the description
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowAssignStageByDescription}
                    onChange={(e) => setAllowAssignStageByDescription(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-surface-strong rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                </label>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-fg-secondary mb-1.5">
                  Resolve conversation
                </label>
                <select
                  value={resolveMode}
                  onChange={(e) => setResolveMode(e.target.value as any)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface cursor-pointer"
                >
                  <option value="inactivity">After inactivity</option>
                  <option value="transferred_to_team">When transferred to team</option>
                  <option value="condition">When AI condition matches</option>
                </select>
              </div>
              {resolveMode === "inactivity" && (
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Inactivity hours
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={resolveAfterHours}
                    onChange={(e) => setResolveAfterHours(Number(e.target.value) || 24)}
                    className="w-28 h-9 px-3 text-sm rounded-lg border border-line bg-surface"
                  />
                </div>
              )}
              {resolveMode === "condition" && (
                <input
                  type="text"
                  value={resolveConditionPrompt}
                  onChange={(e) => setResolveConditionPrompt(e.target.value)}
                  placeholder="e.g. Patient confirms appointment or says thank you"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-line bg-surface"
                />
              )}
            </div>
          )}
        </div>

        {isAdminMode && onScopingRulesChange && (
          <AdminScopeSection
            scopingRules={scopingRules}
            onScopingRulesChange={onScopingRulesChange}
          />
        )}
      </div>

      <DocumentSelectFieldsModal
        isOpen={variableModalOpen}
        onClose={() => {
          setVariableModalOpen(false);
          setActiveVariableTarget(null);
        }}
        onInsert={handleInsertModalVariable}
        tokenFormat="double_curly"
        zIndex={10050}
      />
    </DrawerShell>
  );
}
