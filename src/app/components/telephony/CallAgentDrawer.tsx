/**
 * CallAgentDrawer.tsx
 * Path: src/app/components/telephony/CallAgentDrawer.tsx
 *
 * "New Call Agent Rule" drawer (Calls page > Agents view). Same shell as the
 * "New WhatsApp Agent Rule" drawer: accordion sections with a check mark when valid,
 * footer with Cancel and Create Agent Rule.
 *
 * Sections:
 * 1. Name (agent name, description, call direction, phone numbers from Telephony)
 * 2. Agent Prompt (Greeting, System Prompt, Sign Off)
 * 3. Transfer to Human (targets are phone numbers)
 * 4. Call Settings (shared with the Trigger Call drawer)
 * 5. Knowledge Base
 * 6. CRM Settings (depends on call direction)
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Info, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../ui/DrawerShell";
import { Tooltip } from "../ui/Tooltip";
import DocumentSelectFieldsModal from "../ui/DocumentSelectFieldsModal";
import HandoffConditionsSection from "../chats/HandoffConditionsSection";
import CallSettingsSections from "../process/CallSettingsSections";
import MultiSelectNumberDropdown from "../process/MultiSelectNumberDropdown";
import PremiumSelect from "../ui/PremiumSelect";
import AdminScopeSection from "../../pages/admin/components/AdminScopeSection";
import type { ScopingRule } from "../../context/FieldRegistryContext";
import type { HandoffCondition } from "../../../lib/whatsappAgentStore";
import {
  CallAgentRule,
  CallAgentDirection,
  CallAgentCallSettings,
  CallAgentCrmSettings,
  DEFAULT_CALL_SETTINGS,
  DEFAULT_CRM_SETTINGS,
  getInboundNumberOwners,
  useCallAgentStore,
} from "../../../lib/callAgentStore";
import { fetchTelephonyNumbersForDirection } from "../../../lib/telephonyNumbersStore";
import { getStoredProcesses } from "../../../lib/useProcessStore";
import { getContactCategories } from "../../../lib/contactCategoriesStore";
import { getStoredKnowledgeBaseSources } from "../../pages/KnowledgeBase";

export interface CallAgentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  rule: CallAgentRule | null;
  /** May throw (e.g. inbound number already attached to another agent). */
  onSave: (rule: CallAgentRule) => void;
  onDelete?: (ruleId: string) => void;
  /** Admin console: the admin cannot add phone numbers on behalf of a client. */
  isAdminMode?: boolean;
  scopingRules?: ScopingRule[];
  onScopingRulesChange?: (rules: ScopingRule[]) => void;
}

/** "On" colour for every toggle in this drawer (app's dark primary). */
const TOGGLE_ON_CLASS = "peer-checked:bg-emphasis";

function InfoTip({ text }: { text: string }) {
  return (
    <Tooltip content={text} position="top">
      <span
        tabIndex={0}
        role="button"
        aria-label={text}
        className="inline-flex items-center text-fg-subtle hover:text-fg-muted focus:outline-none focus:text-fg-muted cursor-help transition-colors ml-1.5"
      >
        <Info className="w-3.5 h-3.5" />
      </span>
    </Tooltip>
  );
}

function AccordionSection({
  index,
  title,
  isOpen,
  isValid,
  onToggle,
  children,
}: {
  index: number;
  title: string;
  isOpen: boolean;
  isValid: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-line rounded-lg bg-surface">
      <button
        type="button"
        onClick={onToggle}
        className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
          isOpen ? "rounded-t-lg" : "rounded-lg"
        }`}
      >
        <span className="text-sm font-bold text-fg">
          {index}. {title}
        </span>
        <div className="flex items-center gap-2">
          {isValid && <Check className="w-4 h-4 text-success-fg-600" />}
          {isOpen ? <ChevronUp className="w-4 h-4 text-fg-subtle" /> : <ChevronDown className="w-4 h-4 text-fg-subtle" />}
        </div>
      </button>
      {isOpen && <div className="px-4 py-4 border-t border-line-subtle space-y-4">{children}</div>}
    </div>
  );
}

function ToggleRow({
  label,
  tip,
  checked,
  onChange,
}: {
  label: string;
  tip: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
      <label className="flex items-center text-[13px] font-medium text-fg-secondary cursor-pointer">
        <span>{label}</span>
        <InfoTip text={tip} />
      </label>
      <label className="relative inline-flex items-center cursor-pointer">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only peer" />
        <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emphasis"></div>
      </label>
    </div>
  );
}

type PromptField = "greeting" | "systemPrompt" | "signOff";

const inputClass =
  "w-full h-10 px-3 py-2 text-sm rounded-lg border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors";
const textareaClass =
  "w-full p-3 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors resize-y";

export default function CallAgentDrawer({ isOpen, onClose, rule, onSave, onDelete, isAdminMode = false, scopingRules = [], onScopingRulesChange }: CallAgentDrawerProps) {
  const isEditing = Boolean(rule);
  const { rules } = useCallAgentStore();

  const processes = useMemo(() => getStoredProcesses(), [isOpen]);
  const contactCategories = useMemo(() => getContactCategories(), [isOpen]);
  const kbSources = useMemo(() => getStoredKnowledgeBaseSources(), [isOpen]);

  const [openSection, setOpenSection] = useState<number | null>(1);

  // 1. Name
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [direction, setDirection] = useState<CallAgentDirection | "">("");
  const [phoneNumbers, setPhoneNumbers] = useState<string[]>([]);
  const [availableNumbers, setAvailableNumbers] = useState<string[]>([]);

  // 2. Agent Prompt
  const [greeting, setGreeting] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [signOff, setSignOff] = useState("");
  const promptRefs = useRef<Record<PromptField, HTMLTextAreaElement | null>>({ greeting: null, systemPrompt: null, signOff: null });
  const [variableModalOpen, setVariableModalOpen] = useState(false);
  const [activeVariableTarget, setActiveVariableTarget] = useState<
    { type: "prompt"; field: PromptField } | { type: "handoffCondition"; conditionId: string } | null
  >(null);

  // 3. Transfer to Human
  const [handoffEnabled, setHandoffEnabled] = useState(false);
  const [handoffConditionsOpen, setHandoffConditionsOpen] = useState(true);
  const [handoffConditions, setHandoffConditions] = useState<HandoffCondition[]>([]);
  const handoffMessageRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  // 4. Call Settings
  const [callSettings, setCallSettings] = useState<CallAgentCallSettings>({ ...DEFAULT_CALL_SETTINGS });

  // 5. Knowledge Base
  const [useKb, setUseKb] = useState(false);
  const [kbIds, setKbIds] = useState<string[]>([]);
  const [showKbDropdown, setShowKbDropdown] = useState(false);

  // 6. CRM Settings
  const [crm, setCrm] = useState<CallAgentCrmSettings>({ ...DEFAULT_CRM_SETTINGS });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Load / reset when opened
  useEffect(() => {
    if (!isOpen) return;
    setOpenSection(1);
    setErrors({});
    setName(rule?.name || "");
    setDescription(rule?.description || "");
    setDirection(rule?.direction || "");
    setPhoneNumbers(rule?.phone_numbers || []);
    setAvailableNumbers(rule?.direction ? fetchTelephonyNumbersForDirection(rule.direction) : []);
    setGreeting(rule?.greeting || "");
    setSystemPrompt(rule?.system_prompt || "");
    setSignOff(rule?.sign_off || "");
    setHandoffEnabled(rule ? rule.handoff_enabled : false);
    setHandoffConditions(rule?.handoff_conditions || []);
    setHandoffConditionsOpen(true);
    setCallSettings({ ...DEFAULT_CALL_SETTINGS, ...(rule?.call_settings || {}) });
    setUseKb(rule?.use_kb || false);
    setKbIds(rule?.knowledge_base_ids || []);
    setCrm({ ...DEFAULT_CRM_SETTINGS, ...(rule?.crm || {}) });
  }, [isOpen, rule]);

  // Inbound numbers already used by another agent are unavailable.
  const inboundOwners = useMemo(() => getInboundNumberOwners(rules, rule?.id), [rules, rule?.id]);
  const disabledNumbers = useMemo(() => {
    if (direction !== "inbound") return {};
    const map: Record<string, string> = {};
    Object.entries(inboundOwners).forEach(([num, owner]) => {
      map[num] = `Used by ${owner.name}`;
    });
    return map;
  }, [direction, inboundOwners]);

  const handleDirectionChange = (next: CallAgentDirection | "") => {
    setDirection(next);
    // Refetch numbers for the new direction and clear any previous selection.
    setAvailableNumbers(next ? fetchTelephonyNumbersForDirection(next) : []);
    setPhoneNumbers([]);
    if (errors.direction) setErrors((prev) => ({ ...prev, direction: "" }));
  };

  const promptValues: Record<PromptField, string> = { greeting, systemPrompt, signOff };
  const promptSetters: Record<PromptField, (v: string) => void> = {
    greeting: setGreeting,
    systemPrompt: setSystemPrompt,
    signOff: setSignOff,
  };

  const handleInsertModalVariable = (token: string) => {
    if (!activeVariableTarget) return;
    if (activeVariableTarget.type === "prompt") {
      const field = activeVariableTarget.field;
      const current = promptValues[field];
      const textarea = promptRefs.current[field];
      if (!textarea) {
        promptSetters[field](current ? `${current} ${token}` : token);
        return;
      }
      const start = textarea.selectionStart ?? current.length;
      const end = textarea.selectionEnd ?? current.length;
      promptSetters[field](current.substring(0, start) + token + current.substring(end));
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + token.length, start + token.length);
      }, 10);
    } else {
      const targetId = activeVariableTarget.conditionId;
      setHandoffConditions((prev) =>
        prev.map((c) => {
          if (c.id !== targetId) return c;
          const textarea = handoffMessageRefs.current[targetId];
          if (!textarea) return { ...c, handoffMessage: c.handoffMessage ? `${c.handoffMessage} ${token}` : token };
          const start = textarea.selectionStart ?? c.handoffMessage.length;
          const end = textarea.selectionEnd ?? c.handoffMessage.length;
          setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(start + token.length, start + token.length);
          }, 10);
          return { ...c, handoffMessage: c.handoffMessage.substring(0, start) + token + c.handoffMessage.substring(end) };
        })
      );
    }
  };

  // Section validity (check marks)
  const isSection1Valid = Boolean(name.trim()) && Boolean(direction);
  const isSection2Valid = Boolean(greeting.trim() || systemPrompt.trim() || signOff.trim());
  const isSection3Valid =
    !handoffEnabled ||
    (handoffConditions.length > 0 &&
      handoffConditions.every((c) => c.prompt.trim() && (c.phoneNumbers || []).length > 0 && c.handoffMessage.trim()));
  const isSection4Valid = true;
  const isSection5Valid = !useKb || kbIds.length > 0;
  const isSection6Valid = Boolean(direction) && (direction !== "inbound" || !crm.create_contact_enabled || Boolean(crm.contact_type));
  const canCreate = isSection1Valid;

  const toggleSection = (sec: number) => setOpenSection((prev) => (prev === sec ? null : sec));

  const selectedProcess = processes.find((p: any) => p.id === crm.default_process_id) as any;
  const stagesForProcess: { id: string; name: string }[] = (selectedProcess?.stages || []).map((s: any) => ({ id: s.id, name: s.name }));

  const handleSave = () => {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = "Agent name is required.";
    if (!direction) nextErrors.direction = "Call direction is required.";
    if (handoffEnabled) {
      if (handoffConditions.length === 0) nextErrors.handoff = "At least one transfer condition is required.";
      handoffConditions.forEach((c, idx) => {
        if (!c.prompt.trim()) nextErrors[`handoff_prompt_${c.id}`] = `Condition ${idx + 1}: Prompt is required.`;
        if ((c.phoneNumbers || []).length === 0)
          nextErrors[`handoff_assignee_${c.id}`] = `Condition ${idx + 1}: At least one phone number is required.`;
        if (!c.handoffMessage.trim()) nextErrors[`handoff_message_${c.id}`] = `Condition ${idx + 1}: Transfer message is required.`;
      });
    }
    if (direction === "inbound" && crm.create_contact_enabled && !crm.contact_type) {
      nextErrors.contactType = "Contact type is required.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.name || nextErrors.direction) setOpenSection(1);
      else if (Object.keys(nextErrors).some((k) => k.startsWith("handoff"))) {
        setOpenSection(3);
        setHandoffConditionsOpen(true);
      } else if (nextErrors.contactType) setOpenSection(6);
      toast.error("Please fill in the required fields.");
      return;
    }

    const dir = direction as CallAgentDirection;
    const isActive = rule ? rule.is_active : true;
    const crmToSave: CallAgentCrmSettings =
      dir === "inbound"
        ? {
            ...crm,
            contact_type: crm.create_contact_enabled ? crm.contact_type : undefined,
            default_process_name: selectedProcess ? selectedProcess.name || selectedProcess.title : undefined,
            default_stage_name: stagesForProcess.find((s) => s.id === crm.default_stage_id)?.name,
          }
        : {
            // Outbound: no contact creation; keeps default process/stage, booking and stage assignment.
            ...DEFAULT_CRM_SETTINGS,
            default_process_id: crm.default_process_id,
            default_process_name: selectedProcess ? selectedProcess.name || selectedProcess.title : undefined,
            default_stage_id: crm.default_stage_id,
            default_stage_name: stagesForProcess.find((s) => s.id === crm.default_stage_id)?.name,
            allow_booking_appointment: crm.allow_booking_appointment,
            allow_assign_stage_by_description: crm.allow_assign_stage_by_description,
          };

    const saved: CallAgentRule = {
      id: rule?.id || `call-agent-${Date.now()}`,
      name: name.trim(),
      description: description.trim() || undefined,
      direction: dir,
      phone_numbers: phoneNumbers,
      is_active: isActive,
      enabled: isActive,
      priority: rule?.priority || rules.length + 1,
      greeting: greeting.trim(),
      system_prompt: systemPrompt.trim(),
      sign_off: signOff.trim(),
      handoff_enabled: handoffEnabled,
      handoff_conditions: handoffEnabled
        ? handoffConditions.map((c, i) => ({ ...c, title: c.title || `Condition ${i + 1}` }))
        : [],
      call_settings: { ...callSettings, detectVoicemail: dir === "outbound" ? callSettings.detectVoicemail : false },
      use_kb: useKb,
      knowledge_base_ids: useKb ? kbIds : [],
      crm: crmToSave,
      createdAt: rule?.createdAt,
      updatedAt: rule?.updatedAt,
    };

    try {
      onSave(saved);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save agent rule");
      setOpenSection(1);
      return;
    }
    toast.success(`Agent rule "${saved.name}" saved ✓`);
    onClose();
  };

  const renderPromptField = (field: PromptField, label: string, tip: string, placeholder: string, rows: number) => (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="flex items-center text-[13px] font-medium text-fg-secondary">
          <span>{label}</span>
          <InfoTip text={tip} />
        </label>
        <button
          type="button"
          onClick={() => {
            setActiveVariableTarget({ type: "prompt", field });
            setVariableModalOpen(true);
          }}
          className="text-xs font-medium text-fg-muted hover:text-fg-secondary flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Select and insert field placeholder variables"
        >
          <Sparkles className="w-3 h-3" />
          <span>Insert variable</span>
        </button>
      </div>
      <textarea
        ref={(el) => {
          promptRefs.current[field] = el;
        }}
        rows={rows}
        value={promptValues[field]}
        onChange={(e) => promptSetters[field](e.target.value)}
        placeholder={placeholder}
        className={textareaClass}
      />
    </div>
  );

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Call Agent Rule" : "New Call Agent Rule"}
      width="max-w-3xl"
      bodyClassName="pt-3.5 px-6 pb-6 overflow-y-auto overflow-x-hidden"
      footer={
        <div className="flex items-center justify-between w-full" style={{ fontFamily: "Outfit, sans-serif" }}>
          <div>
            {isEditing && onDelete && rule && (
              <button
                type="button"
                onClick={() => {
                  onDelete(rule.id);
                  toast.success(`Agent rule "${rule.name}" deleted`);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-accent-rose-fg-600 hover:bg-accent-rose-50 border border-accent-rose-200 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Agent Rule</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-fg-muted hover:bg-surface-muted border border-line transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!canCreate}
              className="px-5 py-2 text-xs font-bold rounded-lg bg-brand text-fg-on-emphasis hover:bg-primary-700 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-brand"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isEditing ? "Save Changes" : "Create Agent Rule"}</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3.5" style={{ fontFamily: "Outfit, sans-serif" }}>
        {/* ── 1. NAME ── */}
        <AccordionSection index={1} title="Name" isOpen={openSection === 1} isValid={isSection1Valid} onToggle={() => toggleSection(1)}>
          <div>
            <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
              <span>Agent name</span>
              <span className="text-danger-fg-500 ml-0.5">*</span>
              <InfoTip text="Shown in the agent list and in call history." />
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
              }}
              placeholder="e.g. Inbound receptionist"
              className={`${inputClass} ${errors.name ? "border-danger-400 bg-danger-50/20" : "border-line text-fg"}`}
            />
            {errors.name && <p className="text-xs text-danger-fg-500 mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
              <span>Description</span>
              <InfoTip text="Optional description describing the role and purpose of this agent." />
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Answers incoming calls and books appointments"
              className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors resize-none"
            />
          </div>

          <div>
            <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
              <span>Call Direction</span>
              <span className="text-danger-fg-500 ml-0.5">*</span>
              <InfoTip text="Outbound agents place calls. Inbound agents answer calls to their phone numbers." />
            </label>
            <PremiumSelect
              ariaLabel="Call Direction"
              value={direction}
              placeholder="Select direction..."
              options={[
                { value: "outbound", label: "Outbound" },
                { value: "inbound", label: "Inbound" },
              ]}
              onChange={(val) => handleDirectionChange(val as CallAgentDirection)}
              className={errors.direction ? "!border-danger-400" : ""}
            />
            {errors.direction && <p className="text-xs text-danger-fg-500 mt-1">{errors.direction}</p>}
          </div>

          <div>
            <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
              <span>Phone Number(s)</span>
              <InfoTip
                text={
                  direction === "inbound"
                    ? "Numbers available for inbound calls in Telephony. An inbound number can only have one agent."
                    : "Numbers available for outbound calls in Telephony. Several agents can share an outbound number."
                }
              />
            </label>
            {isAdminMode ? (
              <p className="text-xs text-fg-muted">Numbers are added by the client.</p>
            ) : direction ? (
              <MultiSelectNumberDropdown
                key={direction}
                selected={phoneNumbers}
                onChange={setPhoneNumbers}
                options={availableNumbers}
                disabledOptions={disabledNumbers}
                allowAdd={false}
                palette="blue"
                placeholder={`Select ${direction} numbers...`}
                emptyText={`No ${direction} numbers found in Telephony.`}
              />
            ) : (
              <div className="h-10 px-3 flex items-center text-sm rounded-lg border border-dashed border-line text-fg-subtle bg-surface-subtle/50">
                Select a call direction first
              </div>
            )}
          </div>
        </AccordionSection>

        {/* ── 2. AGENT PROMPT ── */}
        <AccordionSection
          index={2}
          title="Agent Prompt"
          isOpen={openSection === 2}
          isValid={isSection2Valid}
          onToggle={() => toggleSection(2)}
        >
          {renderPromptField(
            "greeting",
            "Greeting",
            "What the agent says first when the call connects.",
            "e.g. Hello, thank you for calling {{organization.name}}. How can I help you today?",
            3
          )}
          {renderPromptField(
            "systemPrompt",
            "System Prompt",
            "Explain how the call should flow: what to ask, how to respond to different answers, and when the call is done.",
            "Explain how the call should flow: what to ask, how to respond to different answers, and when the call is done...",
            8
          )}
          {renderPromptField(
            "signOff",
            "Sign Off",
            "What the agent says before ending the call.",
            "e.g. Thank you for calling. Have a great day!",
            3
          )}
        </AccordionSection>

        {/* ── 3. TRANSFER TO HUMAN ── */}
        <AccordionSection index={3} title="Transfer to Human" isOpen={openSection === 3} isValid={isSection3Valid} onToggle={() => toggleSection(3)}>
          <HandoffConditionsSection
            handoffEnabled={handoffEnabled}
            onToggleHandoffEnabled={(enabled) => {
              setHandoffEnabled(enabled);
              if (enabled && handoffConditions.length === 0) {
                setHandoffConditions([
                  {
                    id: `cond-${Date.now()}`,
                    title: "Condition 1",
                    prompt: "",
                    distributionRule: "round_robin",
                    assigneeId: "",
                    assignees: [],
                    phoneNumbers: [],
                    handoffMessage: "Please hold while I transfer your call.",
                  },
                ]);
              }
            }}
            handoffConditions={handoffConditions}
            onChangeConditions={setHandoffConditions}
            handoffConditionsOpen={handoffConditionsOpen}
            onToggleConditionsOpen={setHandoffConditionsOpen}
            teamMembers={[]}
            departments={[]}
            errors={errors}
            onClearError={(key) => setErrors((prev) => ({ ...prev, [key]: "" }))}
            onInsertVariable={(conditionId) => {
              setActiveVariableTarget({ type: "handoffCondition", conditionId });
              setVariableModalOpen(true);
            }}
            registerMessageRef={(conditionId, el) => {
              handoffMessageRefs.current[conditionId] = el;
            }}
            defaultHandoffMessage="Please hold while I transfer your call."
            promptPlaceholder="e.g. Caller is upset, asks for a refund, or raises a medical emergency"
            messagePlaceholder="e.g. Please hold while I transfer your call."
            toggleTooltip="Transfer the call to a phone number when a condition is met."
            targetMode="phone_numbers"
            allowAddPhoneNumbers={!isAdminMode}
            toggleOnClass={TOGGLE_ON_CLASS}
          />
          {errors.handoff && <p className="text-xs text-danger-fg-500">{errors.handoff}</p>}
        </AccordionSection>

        {/* ── 4. CALL SETTINGS ── */}
        <AccordionSection index={4} title="Call Settings" isOpen={openSection === 4} isValid={isSection4Valid} onToggle={() => toggleSection(4)}>
          <div className="space-y-3.5">
            <CallSettingsSections
              value={callSettings}
              onChange={(patch) => setCallSettings((prev) => ({ ...prev, ...patch }))}
              showDetectVoicemail={direction === "outbound"}
              toggleOnClass={TOGGLE_ON_CLASS}
            />
          </div>
        </AccordionSection>

        {/* ── 5. KNOWLEDGE BASE ── */}
        <AccordionSection index={5} title="Knowledge Base" isOpen={openSection === 5} isValid={isSection5Valid} onToggle={() => toggleSection(5)}>
          <ToggleRow
            label="Use knowledge base"
            tip="Lets the agent answer using your knowledge base, for example pricing or insurance questions."
            checked={useKb}
            onChange={setUseKb}
          />
          {useKb && (
            <div className="relative">
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                <span>Knowledge base</span>
                <InfoTip text="Choose the knowledge base sources this agent can use." />
              </label>
              <button
                type="button"
                onClick={() => setShowKbDropdown((v) => !v)}
                className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg flex items-center justify-between gap-2 hover:border-line-strong focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors cursor-pointer"
              >
                <span className="truncate">
                  {kbIds.length === 0
                    ? "Select knowledge base..."
                    : kbIds.length === 1
                      ? kbSources.find((k: any) => k.id === kbIds[0])?.name || "1 source selected"
                      : `${kbIds.length} sources selected`}
                </span>
                <ChevronDown className={`w-4 h-4 text-fg-subtle shrink-0 transition-transform ${showKbDropdown ? "rotate-180" : ""}`} />
              </button>
              {showKbDropdown && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setShowKbDropdown(false)} />
                  <div className="absolute left-0 right-0 top-full mt-1 bg-surface border border-line rounded-xl shadow-xl z-30 p-1.5 space-y-0.5 max-h-56 overflow-y-auto">
                    {kbSources.length === 0 ? (
                      <div className="p-3 text-center text-xs text-fg-subtle">No knowledge base sources found.</div>
                    ) : (
                      kbSources.map((src: any) => {
                        const isChecked = kbIds.includes(src.id);
                        return (
                          <button
                            key={src.id}
                            type="button"
                            onClick={() =>
                              setKbIds((prev) => (prev.includes(src.id) ? prev.filter((id) => id !== src.id) : [...prev, src.id]))
                            }
                            className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              isChecked ? "bg-surface-muted text-fg font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                            }`}
                          >
                            <span className="truncate">{src.name}</span>
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                isChecked ? "bg-brand border-brand text-fg-on-emphasis" : "border-line-strong bg-surface"
                              }`}
                            >
                              {isChecked && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </AccordionSection>

        {/* ── 6. CRM SETTINGS ── */}
        <AccordionSection index={6} title="CRM Settings" isOpen={openSection === 6} isValid={isSection6Valid} onToggle={() => toggleSection(6)}>
          {!direction && <p className="text-xs text-fg-muted">Select a call direction in section 1 to see CRM settings.</p>}

          {direction === "inbound" && (
            <>
              <div>
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Create contact</span>
                  <InfoTip text="Creates a contact from the caller's number if no existing contact matches." />
                </label>
                <PremiumSelect
                  ariaLabel="Create contact"
                  value={crm.create_contact_enabled ? "yes" : "no"}
                  options={[
                    { value: "yes", label: "Yes" },
                    { value: "no", label: "No" },
                  ]}
                  onChange={(val) => {
                    const v = val === "yes";
                    setCrm((prev) => ({ ...prev, create_contact_enabled: v, contact_type: v ? prev.contact_type || contactCategories[0] : prev.contact_type }));
                    if (!v && errors.contactType) setErrors((prev) => ({ ...prev, contactType: "" }));
                  }}
                />
              </div>
              <div>
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Contact type</span>
                  {crm.create_contact_enabled && <span className="text-danger-fg-500 ml-0.5">*</span>}
                  <InfoTip text="Type assigned to newly created contacts." />
                </label>
                <PremiumSelect
                  ariaLabel="Contact type"
                  value={crm.contact_type || ""}
                  placeholder="Select contact type..."
                  disabled={!crm.create_contact_enabled}
                  options={contactCategories.map((cat) => ({ value: cat, label: cat }))}
                  onChange={(val) => {
                    setCrm((prev) => ({ ...prev, contact_type: val }));
                    if (errors.contactType) setErrors((prev) => ({ ...prev, contactType: "" }));
                  }}
                />
                {errors.contactType && <p className="text-xs text-danger-fg-500 mt-1">{errors.contactType}</p>}
              </div>
            </>
          )}

          {/* Inbound and outbound: Default process and stage, Allow booking appointment */}
          {direction && (
            <>
              <div>
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Default process and stage</span>
                  <InfoTip text="Used when no process is mapped for the caller." />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <PremiumSelect
                    ariaLabel="Default process"
                    value={crm.default_process_id || ""}
                    placeholder="Select process..."
                    options={processes.map((p: any) => ({ value: p.id, label: p.name || p.title }))}
                    onChange={(val) => {
                      const proc: any = processes.find((p: any) => p.id === val);
                      setCrm((prev) => ({
                        ...prev,
                        default_process_id: val || undefined,
                        default_stage_id: proc?.stages?.[0]?.id,
                      }));
                    }}
                  />
                  <PremiumSelect
                    ariaLabel="Default stage"
                    value={crm.default_stage_id || ""}
                    placeholder="Select stage..."
                    disabled={!crm.default_process_id}
                    options={stagesForProcess.map((st) => ({ value: st.id, label: st.name }))}
                    onChange={(val) => setCrm((prev) => ({ ...prev, default_stage_id: val || undefined }))}
                  />
                </div>
              </div>
              <ToggleRow
                label="Allow booking appointment"
                tip="Lets the agent book appointments during the call."
                checked={crm.allow_booking_appointment}
                onChange={(v) => setCrm((prev) => ({ ...prev, allow_booking_appointment: v }))}
              />
            </>
          )}

          {direction && (
            <ToggleRow
              label="Allow agent to assign process stage matching the description"
              tip="Lets the agent move the client to the process stage whose description matches the conversation."
              checked={crm.allow_assign_stage_by_description}
              onChange={(v) => setCrm((prev) => ({ ...prev, allow_assign_stage_by_description: v }))}
            />
          )}
        </AccordionSection>

        {isAdminMode && onScopingRulesChange && (
          <AdminScopeSection scopingRules={scopingRules} onScopingRulesChange={onScopingRulesChange} />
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
