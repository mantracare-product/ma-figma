/**
 * WebsiteAgentDrawer.tsx
 * Path: src/app/components/chats/WebsiteAgentDrawer.tsx
 *
 * Website Agent Rule Configuration Drawer mirroring WhatsAppAgentDrawer
 * ("1. Name", "2. When it runs", "3. Agent replies", "4. Hand off", "5. After replying")
 * with Connected Website Channel selection populated dynamically from websiteWidgetStore.
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import DrawerShell from "../ui/DrawerShell";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Info,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Tooltip } from "../ui/Tooltip";
import { toast } from "sonner";
import {
  WebsiteAgentRule,
  WebsiteTriggerType,
  useWebsiteAgentStore,
} from "../../../lib/websiteAgentStore";
import {
  HandoffAssignee,
  HandoffCondition,
} from "../../../lib/whatsappAgentStore";
import { useWebsiteChannels } from "../../../lib/websiteWidgetStore";
import { useCompanionChannels } from "../../../lib/companionWidgetStore";
import { getStoredProcesses } from "../../../lib/useProcessStore";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { getStoredDepartments } from "../../../lib/departmentStore";
import { getContactCategories } from "../../../lib/contactCategoriesStore";
import DocumentSelectFieldsModal from "../ui/DocumentSelectFieldsModal";
import HandoffConditionsSection from "./HandoffConditionsSection";
import AdminScopeSection from "../../pages/admin/components/AdminScopeSection";
import type { ScopingRule } from "../../context/FieldRegistryContext";

export interface WebsiteAgentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  rule: WebsiteAgentRule | null;
  onSave: (rule: WebsiteAgentRule) => void;
  onDelete?: (ruleId: string) => void;
  channelType?: "website" | "companion";
  isAdminMode?: boolean;
  scopingRules?: ScopingRule[];
  onScopingRulesChange?: (rules: ScopingRule[]) => void;
}

interface DropdownPos {
  top: number;
  left: number;
  width: number;
  maxHeight?: number;
}

function InfoTip({ text }: { text: string }) {
  return (
    <Tooltip content={text} position="top">
      <span
        tabIndex={0}
        role="button"
        aria-label={text}
        className="inline-flex items-center text-fg-subtle hover:text-fg-tertiary focus:outline-none focus:text-fg-tertiary cursor-help transition-colors ml-1.5"
      >
        <Info className="w-3.5 h-3.5" />
      </span>
    </Tooltip>
  );
}

export default function WebsiteAgentDrawer({
  isOpen,
  onClose,
  rule,
  onSave,
  onDelete,
  channelType = "website",
  isAdminMode = false,
  scopingRules = [],
  onScopingRulesChange,
}: WebsiteAgentDrawerProps) {
  const isEditing = Boolean(rule);
  const { rules } = useWebsiteAgentStore();
  const { channels: websiteChannels } = useWebsiteChannels();
  const { channels: companionChannels } = useCompanionChannels();
  const activeChannelList = channelType === "companion" ? companionChannels : websiteChannels;

  const workflows = useMemo(
    () => getStoredProcesses().filter((p) => (p.entityType || "client") === "client"),
    [isOpen]
  );
  const teamMembers = useMemo(() => getStoredTeamMembers(), [isOpen]);
  const departments = useMemo(() => getStoredDepartments(), [isOpen]);
  const contactCategories = useMemo(() => getContactCategories(), [isOpen]);

  const [openSection, setOpenSection] = useState<number | null>(1);

  // ── Section 1: Name, Description & Connected Website Channel ──
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [connectedChannel, setConnectedChannel] = useState<string>("");
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [channelDropdownOpen, setChannelDropdownOpen] = useState(false);
  const channelDropdownRef = useRef<HTMLDivElement>(null);

  // ── Section 2: When it runs ──
  const [triggerType, setTriggerType] = useState<WebsiteTriggerType>("new_message");
  const [triggerPrompt, setTriggerPrompt] = useState("");
  const [selectedReqIds, setSelectedReqIds] = useState<string[]>([]);
  const [pageUrlPattern, setPageUrlPattern] = useState("");
  const [conditionType, setConditionType] = useState<"any" | "intent" | "keywords">("any");
  const [intentText, setIntentText] = useState("");
  const [keywords, setKeywords] = useState("");
  const [keywordMatch, setKeywordMatch] = useState<"any" | "all">("any");

  // ── Section 3: Agent replies ──
  const [replyMode, setReplyMode] = useState<"ai_prompt" | "canned_message">("ai_prompt");
  const [cannedReplyText, setCannedReplyText] = useState("");
  const [agentPrompt, setAgentPrompt] = useState("");
  const [useKb, setUseKb] = useState(true);
  const [sendMode, setSendMode] = useState<"auto" | "draft">("auto");
  const agentPromptTextareaRef = useRef<HTMLTextAreaElement>(null);

  const [variableModalOpen, setVariableModalOpen] = useState(false);
  const [activeVariableTarget, setActiveVariableTarget] = useState<
    | { type: "agentPrompt" }
    | { type: "handoffCondition"; conditionId: string }
    | null
  >(null);

  // ── Section 4: Hand off ──
  const [handoffEnabled, setHandoffEnabled] = useState(true);
  const [handoffConditionsOpen, setHandoffConditionsOpen] = useState(true);
  const [handoffConditions, setHandoffConditions] = useState<HandoffCondition[]>([]);
  const handoffMessageRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const [openAssigneeDropdownId, setOpenAssigneeDropdownId] = useState<string | null>(null);
  const [assigneeSearchQuery, setAssigneeSearchQuery] = useState("");
  const [assigneeDropdownPos, setAssigneeDropdownPos] = useState<DropdownPos | null>(null);
  const assigneeButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // ── Section 5: After replying ──
  const [createContactEnabled, setCreateContactEnabled] = useState(false);
  const [contactCategoryId, setContactCategoryId] = useState("");
  const [workflowId, setWorkflowId] = useState("");
  const [resolveMode, setResolveMode] = useState<"condition" | "inactivity" | "transferred_to_team">("transferred_to_team");
  const [resolveConditionPrompt, setResolveConditionPrompt] = useState("");
  const [resolveAfterHours, setResolveAfterHours] = useState<number>(24);
  const [isCustomHours, setIsCustomHours] = useState<boolean>(false);
  const [allowBookingAppointment, setAllowBookingAppointment] = useState<boolean>(false);
  const [allowAssignStageByDescription, setAllowAssignStageByDescription] = useState<boolean>(false);

  const [errors, setErrors] = useState<Record<string, string>>({});

  const getChannelAllowedMembers = (channelId: string) => {
    const sourceChannels = websiteChannels.filter((c) => c.id === channelId);
    const allowedIds = new Set<string>();
    sourceChannels.forEach((ch) => {
      (ch.agentQueue || []).forEach((id) => allowedIds.add(String(id)));
    });
    return teamMembers.filter((m) => allowedIds.has(String(m.id)));
  };

  const channelTeamMembers = useMemo(
    () => getChannelAllowedMembers(connectedChannel),
    [websiteChannels, connectedChannel, teamMembers]
  );

  const pruneConditionsToChannel = (
    conditions: HandoffCondition[],
    channelId: string
  ): HandoffCondition[] => {
    const allowedIds = new Set(getChannelAllowedMembers(channelId).map((m) => String(m.id)));
    return conditions.map((c) => {
      const filteredAssignees = (c.assignees || []).filter(
        (a) => a.type !== "user" || allowedIds.has(String(a.id))
      );
      const validAssigneeId =
        c.assigneeId && allowedIds.has(String(c.assigneeId))
          ? c.assigneeId
          : filteredAssignees[0]?.id || "";
      const validAssigneeName =
        validAssigneeId === c.assigneeId
          ? c.assigneeName
          : filteredAssignees[0]?.name || "";
      return {
        ...c,
        assignees: filteredAssignees,
        assigneeId: validAssigneeId,
        assigneeName: validAssigneeName,
      };
    });
  };

  const handleConnectedChannelChange = (nextChannelId: string) => {
    setConnectedChannel(nextChannelId);
    setHandoffConditions((prev) => pruneConditionsToChannel(prev, nextChannelId));
    setErrors((prev) => ({ ...prev, connectedChannel: "" }));
  };

  // Requirements available for the chosen single Website Channel
  const availableRequirements = useMemo(() => {
    const sourceChannels = websiteChannels.filter((c) => c.id === connectedChannel);
    const seen = new Map<string, string>();
    sourceChannels.forEach((ch) => {
      (ch.requirements || []).forEach((r) => {
        if (r.id && r.label && !seen.has(r.id)) {
          seen.set(r.id, r.label);
        }
      });
    });
    return Array.from(seen.entries()).map(([id, label]) => ({ id, label }));
  }, [websiteChannels, connectedChannel]);

  const calculateDropdownPos = (
    el: HTMLElement | null,
    options?: { minWidth?: number; estimatedHeight?: number }
  ): DropdownPos | null => {
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const estimatedHeight = options?.estimatedHeight || 280;
    const width = Math.max(rect.width, options?.minWidth || rect.width);
    const availableBelow = window.innerHeight - rect.bottom - 16;
    const placeAbove = availableBelow < 180 && rect.top > estimatedHeight + 20;
    let left = rect.left;
    if (left + width > window.innerWidth - 10) {
      left = Math.max(10, window.innerWidth - width - 10);
    }
    const top = placeAbove
      ? Math.max(10, rect.top - Math.min(estimatedHeight, rect.top - 20) - 4)
      : rect.bottom + 4;
    const maxHeight = placeAbove
      ? Math.min(estimatedHeight, rect.top - 20)
      : Math.min(estimatedHeight, Math.max(150, availableBelow));
    return { top, left, width, maxHeight };
  };

  useEffect(() => {
    const close = () => setOpenAssigneeDropdownId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    setOpenAssigneeDropdownId(null);
  }, [openSection, isOpen]);

  const initSessionRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      initSessionRef.current = null;
      return;
    }
    const sessionKey = rule?.id ? `edit:${rule.id}` : "create";
    if (initSessionRef.current === sessionKey) {
      return;
    }
    initSessionRef.current = sessionKey;
    setErrors({});
    const targetChannelId =
      rule?.connected_channel && rule.connected_channel !== "all"
        ? rule.connected_channel
        : activeChannelList[0]?.id || "";
    const allowedMembers = getChannelAllowedMembers(targetChannelId);
    const defaultMember = allowedMembers[0];

    if (rule) {
      setName(rule.name || "");
      setDescription(rule.description || "");
      setConnectedChannel(targetChannelId);
      setSelectedChannels(
        Array.isArray(rule.connected_channels) && rule.connected_channels.length > 0
          ? rule.connected_channels
          : targetChannelId
          ? [targetChannelId]
          : []
      );
      setChannelDropdownOpen(false);
      setTriggerType(rule.trigger_type || "new_message");
      setTriggerPrompt(rule.trigger_prompt || "");
      setSelectedReqIds(rule.requirement_ids || []);
      setPageUrlPattern(rule.page_url_pattern || "");
      setConditionType(rule.condition_type || "any");
      setIntentText(rule.intent_text || "");
      setKeywords(rule.keywords || "");
      setKeywordMatch(rule.keyword_match || "any");

      setReplyMode(rule.reply_mode || "ai_prompt");
      setCannedReplyText(rule.canned_reply_text || "");
      setAgentPrompt(rule.agent_prompt || "");
      setUseKb(rule.use_kb !== false);
      setSendMode(rule.send_mode || "auto");

      setHandoffEnabled(rule.handoff_enabled !== false);
      if (Array.isArray(rule.handoff_conditions) && rule.handoff_conditions.length > 0) {
        setHandoffConditions(pruneConditionsToChannel(rule.handoff_conditions, targetChannelId));
      } else {
        const legacyAllowed = rule.handoff_assignee_id
          ? allowedMembers.find((m) => String(m.id) === String(rule.handoff_assignee_id))
          : undefined;
        const resolvedMember = legacyAllowed || defaultMember;
        setHandoffConditions([
          {
            id: "web-cond-1",
            title: "Condition 1",
            prompt:
              rule.handoff_condition_prompt ||
              "Visitor is upset, asks for urgent care, or requests a human specialist",
            assigneeLevel: "user",
            assigneeId: resolvedMember?.id || "",
            assigneeName: resolvedMember?.name,
            assignees: resolvedMember
              ? [
                  {
                    id: resolvedMember.id,
                    type: "user",
                    name: resolvedMember.name,
                    roleOrDept: resolvedMember.role || resolvedMember.department || "Team Member",
                  },
                ]
              : [],
            handoffMessage:
              rule.handoff_message ||
              "Thanks {{contact_name}}, I'm connecting you with our team who will reply shortly.",
          },
        ]);
      }
      setHandoffConditionsOpen(true);

      setCreateContactEnabled(Boolean(rule.create_contact_enabled));
      setContactCategoryId(rule.contact_category_id || contactCategories[0] || "Lead");
      setWorkflowId(rule.workflow_id || "");
      setResolveMode(rule.resolve_mode && rule.resolve_mode !== "condition" ? rule.resolve_mode : "transferred_to_team");
      setResolveConditionPrompt(rule.resolve_condition_prompt || "");
      const hrs = Math.min(24, Math.max(1, rule.resolve_after_hours || 24));
      setResolveAfterHours(hrs);
      setIsCustomHours(![1, 2, 4, 6, 12, 24].includes(hrs));
      setAllowBookingAppointment(Boolean(rule.allow_booking_appointment));
      setAllowAssignStageByDescription(Boolean(rule.allow_assign_stage_by_description));
      setOpenSection(1);
    } else {
      setName("");
      setDescription("");
      setConnectedChannel(targetChannelId);
      setSelectedChannels(targetChannelId ? [targetChannelId] : []);
      setChannelDropdownOpen(false);
      setTriggerType("new_message");
      setTriggerPrompt("");
      setSelectedReqIds([]);
      setPageUrlPattern("/pricing, /appointments*");
      setConditionType("any");
      setIntentText("");
      setKeywords("");
      setKeywordMatch("any");

      setReplyMode("ai_prompt");
      setCannedReplyText("");
      setAgentPrompt("");
      setUseKb(true);
      setSendMode("auto");

      setHandoffEnabled(true);
      setHandoffConditionsOpen(true);
      setHandoffConditions([
        {
          id: `web-cond-${Date.now()}`,
          title: "Condition 1",
          prompt: "Visitor is upset, asks for a refund, or raises a medical emergency",
          assigneeLevel: "user",
          assigneeId: defaultMember?.id || "",
          assigneeName: defaultMember?.name,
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
        },
      ]);

      setCreateContactEnabled(false);
      setContactCategoryId(contactCategories[0] || "Lead");
      setWorkflowId("");
      setResolveMode("transferred_to_team");
      setResolveConditionPrompt("");
      setResolveAfterHours(24);
      setIsCustomHours(false);
      setAllowBookingAppointment(false);
      setAllowAssignStageByDescription(false);
      setOpenSection(1);
    }
  }, [rule, isOpen]);

  const handleSetAssigneeLevel = (condId: string, level: "user" | "department") => {
    setHandoffConditions((prev) =>
      prev.map((c) => {
        if (c.id !== condId) return c;
        const currentLevel = c.assigneeLevel || (c.assignees?.[0]?.type === "department" ? "department" : "user");
        if (currentLevel === level) return c;
        let nextAssignees = (c.assignees || []).filter((a) => a.type === level);
        if (nextAssignees.length === 0) {
          if (level === "user" && channelTeamMembers[0]) {
            nextAssignees = [
              {
                id: channelTeamMembers[0].id,
                type: "user",
                name: channelTeamMembers[0].name,
                roleOrDept: channelTeamMembers[0].role || channelTeamMembers[0].department || "Team Member",
              },
            ];
          } else if (level === "department" && departments[0]) {
            nextAssignees = [
              {
                id: departments[0].id,
                type: "department",
                name: departments[0].name,
                roleOrDept: "Department",
              },
            ];
          }
        }
        return {
          ...c,
          assigneeLevel: level,
          assignees: nextAssignees,
          assigneeId: nextAssignees[0]?.id || "",
          assigneeName: nextAssignees[0]?.name || "",
        };
      })
    );
    setErrors((prev) => ({ ...prev, [`handoff_assignee_${condId}`]: "" }));
  };

  const handleToggleAssigneeItem = (condId: string, item: HandoffAssignee) => {
    setHandoffConditions((prev) =>
      prev.map((c) => {
        if (c.id !== condId) return c;
        const current = c.assignees || [];
        const existsIdx = current.findIndex(
          (a) => String(a.id) === String(item.id) && a.type === item.type
        );
        const nextAssignees =
          existsIdx >= 0 ? current.filter((_, idx) => idx !== existsIdx) : [...current, item];
        return {
          ...c,
          assignees: nextAssignees,
          assigneeId: nextAssignees[0]?.id || "",
          assigneeName: nextAssignees[0]?.name || "",
        };
      })
    );
    setErrors((prev) => ({ ...prev, [`handoff_assignee_${condId}`]: "" }));
  };

  const toggleAssigneeDropdown = (condId: string) => {
    if (openAssigneeDropdownId === condId) {
      setOpenAssigneeDropdownId(null);
    } else {
      const pos = calculateDropdownPos(assigneeButtonRefs.current[condId], {
        minWidth: 320,
        estimatedHeight: 300,
      });
      setAssigneeDropdownPos(pos);
      setOpenAssigneeDropdownId(condId);
      setAssigneeSearchQuery("");
    }
  };

  const handleInsertModalVariable = (token: string) => {
    if (!activeVariableTarget) return;
    if (activeVariableTarget.type === "agentPrompt") {
      const textarea = agentPromptTextareaRef.current;
      if (!textarea) {
        setAgentPrompt((prev) => (prev ? `${prev} ${token}` : token));
        return;
      }
      const start = textarea.selectionStart ?? agentPrompt.length;
      const end = textarea.selectionEnd ?? agentPrompt.length;
      setAgentPrompt(agentPrompt.substring(0, start) + token + agentPrompt.substring(end));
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
          if (!textarea) {
            return {
              ...c,
              handoffMessage: c.handoffMessage ? `${c.handoffMessage} ${token}` : token,
            };
          }
          const start = textarea.selectionStart ?? c.handoffMessage.length;
          const end = textarea.selectionEnd ?? c.handoffMessage.length;
          const nextVal =
            c.handoffMessage.substring(0, start) + token + c.handoffMessage.substring(end);
          setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(start + token.length, start + token.length);
          }, 10);
          return { ...c, handoffMessage: nextVal };
        })
      );
    }
  };

  const isSection1Valid = Boolean(name.trim());
  const isSection2Valid =
    triggerType === "new_message"
      ? Boolean(triggerPrompt.trim())
      : triggerType === "requirement_selected"
      ? selectedReqIds.length > 0 &&
        (conditionType === "any" ||
          (conditionType === "intent" && Boolean(intentText.trim())) ||
          (conditionType === "keywords" && Boolean(keywords.trim())))
      : Boolean(pageUrlPattern.trim());
  const isSection3Valid =
    replyMode === "ai_prompt" ? Boolean(agentPrompt.trim()) : Boolean(cannedReplyText.trim());
  const isSection4Valid =
    !handoffEnabled ||
    (handoffConditions.length > 0 &&
      handoffConditions.every(
        (c) =>
          Boolean(c.prompt.trim()) &&
          Boolean((c.assignees && c.assignees.length > 0) || c.assigneeId) &&
          Boolean(c.handoffMessage.trim())
      ));

  const handleSave = () => {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) {
      nextErrors.name = "Agent name is required.";
      setOpenSection(1);
    }
    if (!connectedChannel) {
      nextErrors.connectedChannel = "Please select a Website Channel.";
      setOpenSection(1);
    }

    if (triggerType === "new_message" && !triggerPrompt.trim()) {
      nextErrors.triggerPrompt = "When should this run is required.";
      if (!nextErrors.name) setOpenSection(2);
    } else if (triggerType === "requirement_selected" && selectedReqIds.length === 0) {
      nextErrors.requirements = "Select at least one pre-chat requirement.";
      if (!nextErrors.name) setOpenSection(2);
    } else if (triggerType === "page_url" && !pageUrlPattern.trim()) {
      nextErrors.pageUrlPattern = "Enter at least one page URL pattern.";
      if (!nextErrors.name) setOpenSection(2);
    }

    if (replyMode === "ai_prompt" && !agentPrompt.trim()) {
      nextErrors.agentPrompt = "Agent prompt is required.";
      if (Object.keys(nextErrors).length === 1) setOpenSection(3);
    } else if (replyMode === "canned_message" && !cannedReplyText.trim()) {
      nextErrors.cannedReplyText = "Reply message is required.";
      if (Object.keys(nextErrors).length === 1) setOpenSection(3);
    }

    if (handoffEnabled) {
      handoffConditions.forEach((c, idx) => {
        if (!c.prompt.trim()) {
          nextErrors[`handoff_prompt_${c.id}`] = `Condition ${idx + 1}: Prompt is required.`;
        }
        const hasAssignee = (c.assignees && c.assignees.length > 0) || Boolean(c.assigneeId);
        if (!hasAssignee) {
          nextErrors[`handoff_assignee_${c.id}`] = `Condition ${idx + 1}: Assign at least one member or department.`;
        }
        if (!c.handoffMessage.trim()) {
          nextErrors[`handoff_message_${c.id}`] = `Condition ${idx + 1}: Hand off message is required.`;
        }
      });
      if (Object.keys(nextErrors).some((k) => k.startsWith("handoff_"))) {
        setHandoffConditionsOpen(true);
        if (Object.keys(nextErrors).every((k) => k.startsWith("handoff_"))) {
          setOpenSection(4);
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error("Please fill in the required fields.");
      return;
    }

    const chosenChannelObj = activeChannelList.find((c) => c.id === connectedChannel);
    const chosenChannelNames =
      channelType === "companion"
        ? activeChannelList
            .filter((c) => selectedChannels.includes(c.id))
            .map((c) => c.name)
            .join(", ")
        : chosenChannelObj?.name || rule?.connected_channel_name;
    const reqNames = selectedReqIds.map(
      (id) => availableRequirements.find((r) => r.id === id)?.label || id
    );
    const primaryCond = handoffConditions[0];
    const primaryAssignee = primaryCond?.assignees?.[0];
    const selectedWorkflow = workflows.find((w) => w.id === workflowId);
    const isActive = rule ? (rule.is_active !== undefined ? rule.is_active : rule.enabled) : true;

    const savedRule: WebsiteAgentRule = {
      id: rule?.id || `web-rule-${Date.now()}`,
      name: name.trim(),
      description: description.trim() || undefined,
      connected_channel:
        channelType === "companion"
          ? selectedChannels[0] || "all"
          : chosenChannelObj?.id || connectedChannel,
      connected_channels: channelType === "companion" ? selectedChannels : undefined,
      connected_channel_name: chosenChannelNames || rule?.connected_channel_name,
      is_active: isActive,
      enabled: isActive,
      priority: rule?.priority || rules.length + 1,
      trigger_type: triggerType,
      trigger_prompt: triggerType === "new_message" ? triggerPrompt.trim() : undefined,
      requirement_ids: triggerType === "requirement_selected" ? selectedReqIds : undefined,
      requirement_names: triggerType === "requirement_selected" ? reqNames : undefined,
      page_url_pattern: triggerType === "page_url" ? pageUrlPattern.trim() : undefined,
      condition_type: conditionType,
      intent_text: conditionType === "intent" ? intentText.trim() : undefined,
      keywords: conditionType === "keywords" ? keywords.trim() : undefined,
      keyword_match: conditionType === "keywords" ? keywordMatch : undefined,
      reply_mode: replyMode,
      canned_reply_text: replyMode === "canned_message" ? cannedReplyText.trim() : undefined,
      agent_prompt:
        replyMode === "ai_prompt" ? agentPrompt.trim() : cannedReplyText.trim(),
      use_kb: replyMode === "ai_prompt" ? useKb : false,
      send_mode: sendMode,
      handoff_enabled: handoffEnabled,
      handoff_conditions: handoffEnabled ? handoffConditions : undefined,
      handoff_condition_prompt: handoffEnabled ? primaryCond?.prompt.trim() : undefined,
      handoff_assignee_id: handoffEnabled ? primaryAssignee?.id || primaryCond?.assigneeId : undefined,
      handoff_assignee_name: handoffEnabled ? primaryAssignee?.name || primaryCond?.assigneeName : undefined,
      handoff_message: handoffEnabled ? primaryCond?.handoffMessage.trim() : undefined,
      create_contact_enabled: createContactEnabled,
      contact_category_id: createContactEnabled ? contactCategoryId : undefined,
      contact_category_name: createContactEnabled ? contactCategoryId : undefined,
      workflow_id: workflowId || undefined,
      workflow_name: selectedWorkflow ? (selectedWorkflow as any).title || selectedWorkflow.name : undefined,
      resolve_mode: resolveMode,
      resolve_condition_prompt: resolveMode === "condition" ? resolveConditionPrompt.trim() : undefined,
      resolve_after_hours:
        resolveMode === "inactivity" ? Math.min(24, Math.max(1, resolveAfterHours)) : undefined,
      allow_booking_appointment: allowBookingAppointment,
      allow_assign_stage_by_description: allowAssignStageByDescription,
      direction: "inbound",
      createdAt: rule?.createdAt || new Date().toISOString().substring(0, 10),
      updatedAt: new Date().toISOString().substring(0, 10),
    };

    onSave(savedRule);
    toast.success(`Website agent rule "${savedRule.name}" saved`);
    onClose();
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={
        channelType === "companion"
          ? isEditing
            ? "Edit Companion Agent Rule"
            : "New Companion Agent Rule"
          : isEditing
          ? "Edit Website Agent Rule"
          : "New Website Agent Rule"
      }
      icon={<Globe className="w-4 h-4 text-accent-indigo-fg-500-alt" />}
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
                  toast.success(`Website agent rule "${rule.name}" deleted`);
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
              className="px-4 py-2 text-xs font-semibold rounded-lg text-fg-tertiary hover:bg-surface-muted border border-line transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 text-xs font-bold rounded-lg bg-brand text-fg-on-emphasis hover:bg-primary-700 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isEditing ? "Save Changes" : "Create Agent Rule"}</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3.5" style={{ fontFamily: "Outfit, sans-serif" }}>
        {/* ── SECTION 1: NAME & CONNECTED WEBSITE CHANNEL ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setOpenSection((p) => (p === 1 ? null : 1))}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              openSection === 1 ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <span className="text-sm font-bold text-fg">1. Name</span>
            <div className="flex items-center gap-2">
              {isSection1Valid && <Check className="w-4 h-4 text-success-fg-600" />}
              {openSection === 1 ? <ChevronUp className="w-4 h-4 text-fg-subtle" /> : <ChevronDown className="w-4 h-4 text-fg-subtle" />}
            </div>
          </button>

          {openSection === 1 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              <div>
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Agent name</span>
                  <span className="text-danger-fg-500 ml-0.5">*</span>
                  <InfoTip text="Shown in the Website agent list and conversation history." />
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
                  }}
                  placeholder="e.g. Appointment Booking Concierge"
                  className={`w-full h-10 px-3 py-2 text-sm rounded-lg border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 ${
                    errors.name ? "border-danger-400 bg-danger-50/20" : "border-line text-fg"
                  }`}
                />
                {errors.name && <p className="text-xs text-danger-fg-500 mt-1">{errors.name}</p>}
              </div>

              <div>
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Description</span>
                  <InfoTip text="Optional summary describing the purpose of this website agent." />
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Answers clinic questions and qualifies booking requests on our main website"
                  className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none"
                />
              </div>

              <div ref={channelDropdownRef} className="relative">
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>{channelType === "companion" ? "Choose Bots" : "Connected Website Channel"}</span>
                  <span className="text-danger-fg-500 ml-0.5">*</span>
                  <InfoTip
                    text={
                      channelType === "companion"
                        ? "Select one or more Help Desk Counselor bots this agent rule applies to."
                        : "Each Website Agent applies to a single Website Channel."
                    }
                  />
                </label>
                {channelType === "companion" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setChannelDropdownOpen((o) => !o)}
                      className="w-full h-10 px-3 rounded-lg border border-line bg-surface hover:border-line-strong flex items-center justify-between text-sm text-fg cursor-pointer transition-colors"
                    >
                      <span className="truncate">
                        {selectedChannels.length === 0
                          ? "Select bots..."
                          : selectedChannels.length === 1
                          ? activeChannelList.find((c) => c.id === selectedChannels[0])?.name || "1 bot selected"
                          : `${selectedChannels.length} bots selected`}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-fg-subtle transition-transform ${
                          channelDropdownOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {channelDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-line bg-surface shadow-xl p-1.5 max-h-56 overflow-y-auto space-y-0.5">
                        {activeChannelList.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-fg-muted">No bots available</div>
                        ) : (
                          activeChannelList.map((ch) => {
                            const checked = selectedChannels.includes(ch.id);
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => {
                                  const next = checked
                                    ? selectedChannels.filter((id) => id !== ch.id)
                                    : [...selectedChannels, ch.id];
                                  setSelectedChannels(next);
                                  handleConnectedChannelChange(next[0] || "");
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                                  checked
                                    ? "bg-primary-50/70 text-brand-fg font-semibold"
                                    : "text-fg-secondary hover:bg-surface-subtle"
                                }`}
                              >
                                <span className="truncate">{ch.name}</span>
                                {checked && <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <Select
                    value={connectedChannel}
                    onValueChange={(val) => handleConnectedChannelChange(val)}
                  >
                    <SelectTrigger className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-sm text-fg">
                      <SelectValue placeholder="No Website Channels available" />
                    </SelectTrigger>
                    <SelectContent className="z-[700]">
                      {activeChannelList.map((ch) => (
                        <SelectItem key={ch.id} value={ch.id}>
                          {ch.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {errors.connectedChannel && (
                  <p className="text-xs text-danger-fg-500 mt-1">{errors.connectedChannel}</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── SECTION 2: WHEN IT RUNS ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setOpenSection((p) => (p === 2 ? null : 2))}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              openSection === 2 ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <span className="text-sm font-bold text-fg">2. When it runs</span>
            <div className="flex items-center gap-2">
              {isSection2Valid && <Check className="w-4 h-4 text-success-fg-600" />}
              {openSection === 2 ? <ChevronUp className="w-4 h-4 text-fg-subtle" /> : <ChevronDown className="w-4 h-4 text-fg-subtle" />}
            </div>
          </button>

          {openSection === 2 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              <div>
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Trigger</span>
                  <span className="text-danger-fg-500 ml-0.5">*</span>
                  <InfoTip text="Choose what starts this website agent." />
                </label>
                <Select
                  value={triggerType}
                  onValueChange={(val) => {
                    setTriggerType(val as WebsiteTriggerType);
                    setErrors((prev) => ({
                      ...prev,
                      triggerPrompt: "",
                      requirements: "",
                      pageUrlPattern: "",
                    }));
                  }}
                >
                  <SelectTrigger className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-sm text-fg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    {channelType === "companion" ? (
                      <>
                        <SelectItem value="new_message">Client sends a new message</SelectItem>
                        <SelectItem value="template_reply">Client replies to a template</SelectItem>
                      </>
                    ) : (
                      <>
                        <SelectItem value="new_message">Visitor sends a new message</SelectItem>
                        <SelectItem value="requirement_selected">Visitor selects pre-chat requirement</SelectItem>
                        <SelectItem value="page_url">Visitor chats from matching page URL</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>

              {triggerType === "new_message" && (
                <div>
                  <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>When should this run</span>
                    <span className="text-danger-fg-500 ml-0.5">*</span>
                    <InfoTip text="Describe in plain language what the visitor's inquiry should be about." />
                  </label>
                  <textarea
                    rows={3}
                    value={triggerPrompt}
                    onChange={(e) => {
                      setTriggerPrompt(e.target.value);
                      if (errors.triggerPrompt) setErrors((prev) => ({ ...prev, triggerPrompt: "" }));
                    }}
                    placeholder="e.g. Visitor asks about pricing, insurance, or wants to book an appointment"
                    className={`w-full p-3 text-sm rounded-lg border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none ${
                      errors.triggerPrompt ? "border-danger-400 bg-danger-50/20" : "border-line text-fg"
                    }`}
                  />
                  {errors.triggerPrompt && <p className="text-xs text-danger-fg-500 mt-1">{errors.triggerPrompt}</p>}
                </div>
              )}

              {triggerType === "requirement_selected" && (
                <div>
                  <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>Pre-chat requirements</span>
                    <span className="text-danger-fg-500 ml-0.5">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availableRequirements.map((req) => {
                      const checked = selectedReqIds.includes(req.id);
                      return (
                        <label
                          key={req.id}
                          className="flex items-center gap-2 p-2.5 rounded-lg border border-line bg-surface-subtle/40 text-xs font-medium text-fg-secondary cursor-pointer hover:bg-surface-subtle"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedReqIds((prev) =>
                                checked ? prev.filter((id) => id !== req.id) : [...prev, req.id]
                              );
                              if (errors.requirements) setErrors((prev) => ({ ...prev, requirements: "" }));
                            }}
                            className="w-4 h-4 rounded border-line-strong text-primary-fg-600"
                          />
                          <span className="truncate">{req.label}</span>
                        </label>
                      );
                    })}
                  </div>
                  {errors.requirements && <p className="text-xs text-danger-fg-500 mt-1">{errors.requirements}</p>}
                </div>
              )}

              {triggerType === "page_url" && (
                <div>
                  <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>Page URL patterns</span>
                    <span className="text-danger-fg-500 ml-0.5">*</span>
                  </label>
                  <input
                    type="text"
                    value={pageUrlPattern}
                    onChange={(e) => {
                      setPageUrlPattern(e.target.value);
                      if (errors.pageUrlPattern) setErrors((prev) => ({ ...prev, pageUrlPattern: "" }));
                    }}
                    placeholder="/pricing, /services/*, /book"
                    className={`w-full h-10 px-3 py-2 text-sm rounded-lg border bg-surface font-mono ${
                      errors.pageUrlPattern ? "border-danger-400 bg-danger-50/20" : "border-line text-fg"
                    }`}
                  />
                  {errors.pageUrlPattern && <p className="text-xs text-danger-fg-500 mt-1">{errors.pageUrlPattern}</p>}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── SECTION 3: AGENT REPLIES ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setOpenSection((p) => (p === 3 ? null : 3))}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              openSection === 3 ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <span className="text-sm font-bold text-fg">3. Agent replies</span>
            <div className="flex items-center gap-2">
              {isSection3Valid && <Check className="w-4 h-4 text-success-fg-600" />}
              {openSection === 3 ? <ChevronUp className="w-4 h-4 text-fg-subtle" /> : <ChevronDown className="w-4 h-4 text-fg-subtle" />}
            </div>
          </button>

          {openSection === 3 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              <div>
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Reply type</span>
                  <span className="text-danger-fg-500 ml-0.5">*</span>
                </label>
                <Select
                  value={replyMode}
                  onValueChange={(val) => setReplyMode(val as "ai_prompt" | "canned_message")}
                >
                  <SelectTrigger className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-sm text-fg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    <SelectItem value="ai_prompt">AI Prompt</SelectItem>
                    <SelectItem value="canned_message">Fixed welcome / reply message</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {replyMode === "ai_prompt" ? (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="flex items-center text-[13px] font-medium text-fg-secondary">
                        <span>Agent prompt</span>
                        <span className="text-danger-fg-500 ml-0.5">*</span>
                        <InfoTip text="Instructions guiding the AI conversation with website visitors." />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveVariableTarget({ type: "agentPrompt" });
                          setVariableModalOpen(true);
                        }}
                        className="h-7 px-2.5 text-xs font-medium text-fg-secondary bg-surface border border-line rounded-md hover:bg-surface-subtle flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <Sparkles className="w-3 h-3 text-primary-fg-600" />
                        <span>Insert variable</span>
                      </button>
                    </div>
                    <textarea
                      ref={agentPromptTextareaRef}
                      rows={6}
                      value={agentPrompt}
                      onChange={(e) => {
                        setAgentPrompt(e.target.value);
                        if (errors.agentPrompt) setErrors((prev) => ({ ...prev, agentPrompt: "" }));
                      }}
                      placeholder="Explain how the website agent should respond, what details to gather, and when to offer booking..."
                      className={`w-full p-3 text-sm rounded-lg border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-y ${
                        errors.agentPrompt ? "border-danger-400 bg-danger-50/20" : "border-line text-fg"
                      }`}
                    />
                    {errors.agentPrompt && <p className="text-xs text-danger-fg-500 mt-1">{errors.agentPrompt}</p>}
                  </div>

                  <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                    <label className="flex items-center text-[13px] font-medium text-fg-secondary cursor-pointer">
                      <span>Use knowledge base</span>
                      <InfoTip text="Allow answering visitor questions from your connected knowledge base." />
                    </label>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useKb}
                        onChange={(e) => setUseKb(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-surface-strong rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                    </label>
                  </div>
                </>
              ) : (
                <div>
                  <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>Reply message</span>
                    <span className="text-danger-fg-500 ml-0.5">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={cannedReplyText}
                    onChange={(e) => {
                      setCannedReplyText(e.target.value);
                      if (errors.cannedReplyText) setErrors((prev) => ({ ...prev, cannedReplyText: "" }));
                    }}
                    placeholder="Thanks for reaching out! A coordinator will be with you shortly."
                    className={`w-full p-3 text-sm rounded-lg border bg-surface resize-none ${
                      errors.cannedReplyText ? "border-danger-400 bg-danger-50/20" : "border-line text-fg"
                    }`}
                  />
                  {errors.cannedReplyText && <p className="text-xs text-danger-fg-500 mt-1">{errors.cannedReplyText}</p>}
                </div>
              )}

              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <label className="flex items-center text-[13px] font-medium text-fg-secondary cursor-pointer">
                  <span>Send automatically</span>
                  <InfoTip text="Send replies instantly to website visitors, or save as drafts for agent review." />
                </label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendMode === "auto"}
                    onChange={(e) => setSendMode(e.target.checked ? "auto" : "draft")}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-surface-strong rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* ── SECTION 4: HAND OFF ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setOpenSection((p) => (p === 4 ? null : 4))}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              openSection === 4 ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <span className="text-sm font-bold text-fg">4. Transfer to Human</span>
            <div className="flex items-center gap-2">
              {isSection4Valid && <Check className="w-4 h-4 text-success-fg-600" />}
              {openSection === 4 ? <ChevronUp className="w-4 h-4 text-fg-subtle" /> : <ChevronDown className="w-4 h-4 text-fg-subtle" />}
            </div>
          </button>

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
                teamMembers={channelTeamMembers}
                departments={departments}
                errors={errors}
                onClearError={(key) => setErrors((prev) => ({ ...prev, [key]: "" }))}
                onInsertVariable={(conditionId) => {
                  setActiveVariableTarget({
                    type: "handoffCondition",
                    conditionId,
                  });
                  setVariableModalOpen(true);
                }}
                registerMessageRef={(conditionId, el) => {
                  handoffMessageRefs.current[conditionId] = el;
                }}
                toggleLabel="Transfer to Human"
                toggleTooltip="Escalate the live website conversation when a condition matches."
                promptPlaceholder="e.g. Visitor asks to speak with billing or clinical staff"
                isAdminMode={isAdminMode}
                scopingRules={scopingRules}
                emptyUsersText={
                  channelTeamMembers.length === 0
                    ? "No team members added to this Website channel yet. Add members in Channel settings first."
                    : "No matching results found."
                }
              />
            </div>
          )}
        </div>

        {/* ── SECTION 5: AFTER REPLYING ── */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setOpenSection((p) => (p === 5 ? null : 5))}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              openSection === 5 ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <span className="text-sm font-bold text-fg">5. After replying (Advanced)</span>
            {openSection === 5 ? <ChevronUp className="w-4 h-4 text-fg-subtle" /> : <ChevronDown className="w-4 h-4 text-fg-subtle" />}
          </button>

          {openSection === 5 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              <div>
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Default workflow assignment</span>
                </label>
                <Select
                  value={workflowId || "__none__"}
                  onValueChange={(val) => setWorkflowId(val === "__none__" ? "" : val)}
                >
                  <SelectTrigger className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-sm text-fg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    <SelectItem value="__none__">None / Do not assign</SelectItem>
                    {workflows.map((proc) => (
                      <SelectItem key={proc.id} value={proc.id}>
                        {proc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Allow booking appointment */}
              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <label className="flex items-center text-[13px] font-medium text-fg-secondary cursor-pointer">
                  <span>Allow booking appointment</span>
                  <InfoTip text="Lets the agent book appointments during the conversation." />
                </label>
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

              {/* Allow agent to assign process stage matching the description */}
              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <label className="flex items-center text-[13px] font-medium text-fg-secondary cursor-pointer">
                  <span>Allow agent to assign process stage matching the description</span>
                  <InfoTip text="Lets the agent move the client to the process stage whose description matches the conversation." />
                </label>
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
                <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                  <span>Resolve conversation</span>
                </label>
                <Select
                  value={resolveMode}
                  onValueChange={(val) => setResolveMode(val as any)}
                >
                  <SelectTrigger className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-sm text-fg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[700]">
                    <SelectItem value="transferred_to_team">If transferred to team</SelectItem>
                    <SelectItem value="inactivity">After inactivity</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {resolveMode === "inactivity" && (
                <div>
                  <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                    <span>Hours of no reply</span>
                  </label>
                  <Select
                    value={String(resolveAfterHours)}
                    onValueChange={(val) => {
                      setIsCustomHours(false);
                      setResolveAfterHours(Number(val));
                    }}
                  >
                    <SelectTrigger className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-sm text-fg">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[700]">
                      <SelectItem value="1">1 hour</SelectItem>
                      <SelectItem value="2">2 hours</SelectItem>
                      <SelectItem value="4">4 hours</SelectItem>
                      <SelectItem value="6">6 hours</SelectItem>
                      <SelectItem value="12">12 hours</SelectItem>
                      <SelectItem value="24">24 hours</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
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
