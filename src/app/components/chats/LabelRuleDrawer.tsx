import React, { useState, useEffect, useMemo, useRef } from "react";
import DrawerShell from "../ui/DrawerShell";
import {
  Info,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Tooltip } from "../ui/Tooltip";
import { toast } from "sonner";
import {
  EmailLabel,
  DEFAULT_SIGNATURES,
  AVAILABLE_CONNECTED_ACCOUNTS,
} from "../../../lib/emailAgentStore";
import type { HandoffCondition } from "../../../lib/whatsappAgentStore";
import { getStoredProcesses } from "../../../lib/useProcessStore";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { getStoredDepartments } from "../../../lib/departmentStore";
import HandoffConditionsSection from "./HandoffConditionsSection";
import DocumentSelectFieldsModal from "../ui/DocumentSelectFieldsModal";

export interface LabelRuleDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  label: EmailLabel | null;
  onSave: (label: EmailLabel) => void;
  onDelete?: (labelId: string) => void;
}

const COLOR_OPTIONS: EmailLabel["color"][] = [
  "blue",
  "emerald",
  "amber",
  "purple",
  "rose",
  "cyan",
  "orange",
  "slate",
];

const ENTITY_OPTIONS = ["Contact", "Lead", "Patient", "Deal"] as const;

export default function LabelRuleDrawer({
  isOpen,
  onClose,
  label,
  onSave,
  onDelete,
}: LabelRuleDrawerProps) {
  const isEditing = Boolean(label);

  // Form states
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<EmailLabel["color"]>("blue");
  const [enabled, setEnabled] = useState(true);
  const [connectedEmailAccount, setConnectedEmailAccount] = useState<string>("all");

  // Criteria mode: "prompt" vs "filters"
  const [criteriaType, setCriteriaType] = useState<"prompt" | "filters">("prompt");
  const [fromFilter, setFromFilter] = useState("");
  const [toFilter, setToFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [hasWordsFilter, setHasWordsFilter] = useState("");
  const [doesntHaveFilter, setDoesntHaveFilter] = useState("");
  const [sizeComparison, setSizeComparison] = useState<"greater_than" | "less_than">("greater_than");
  const [sizeValue, setSizeValue] = useState("");
  const [sizeUnit, setSizeUnit] = useState<"MB" | "KB" | "Bytes">("MB");
  const [dateWithin, setDateWithin] = useState("1 day");
  const [dateSpecific, setDateSpecific] = useState("");
  const [searchFolder, setSearchFolder] = useState("All Mail");
  const [hasAttachment, setHasAttachment] = useState(false);

  // Drafting rules state
  const [autoDraftEnabled, setAutoDraftEnabled] = useState(true);
  const [draftingRule, setDraftingRule] = useState("");
  const [assignedSignatureId, setAssignedSignatureId] = useState<string>("none");

  // Auto Contact Creation & Process Workflow state
  const [autoCreateContact, setAutoCreateContact] = useState(false);
  const [entityType, setEntityType] = useState<"Contact" | "Lead" | "Patient" | "Deal">("Contact");
  const [autoAssignWorkflowByDescription, setAutoAssignWorkflowByDescription] = useState(false);
  
  const allProcesses = useMemo(() => getStoredProcesses(), [isOpen]);

  // Only show Client/Contact entity workflows (not Invoice, Insurance, Claim, etc.)
  const entityWorkflows = useMemo(() => {
    const filtered = allProcesses.filter((p) => !p.entityType || p.entityType === "client");
    return filtered.length > 0 ? filtered : allProcesses;
  }, [allProcesses]);

  const [selectedProcessId, setSelectedProcessId] = useState<string>("none");
  const [selectedStageId, setSelectedStageId] = useState<string>("none"); // "none" = optional
  const [autoMapStageByDescription, setAutoMapStageByDescription] = useState(false);

  const currentProcess = useMemo(() => {
    if (!selectedProcessId || selectedProcessId === "none") return null;
    return entityWorkflows.find((p) => p.id === selectedProcessId) || null;
  }, [entityWorkflows, selectedProcessId]);

  const availableStages = useMemo(() => {
    return currentProcess ? currentProcess.stages : [];
  }, [currentProcess]);

  const teamMembers = useMemo(() => getStoredTeamMembers(), [isOpen]);
  const departments = useMemo(() => getStoredDepartments(), [isOpen]);

  // Handoff rules state
  const [handoffEnabled, setHandoffEnabled] = useState(false);
  const [handoffConditionsOpen, setHandoffConditionsOpen] = useState(true);
  const [handoffConditions, setHandoffConditions] = useState<HandoffCondition[]>([]);
  const [handoffErrors, setHandoffErrors] = useState<Record<string, string>>({});
  const [notifyTeam, setNotifyTeam] = useState(true);
  const [variableModalOpen, setVariableModalOpen] = useState(false);
  const [activeVariableCondId, setActiveVariableCondId] = useState<string | null>(null);
  const handoffMessageRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const buildDefaultHandoffCondition = (prompt = "", message = "Thanks {{contact_name}}, I'm connecting you with our team who will reply shortly."): HandoffCondition => {
    const defaultMember = teamMembers[0];
    return {
      id: `email-cond-${Date.now()}`,
      title: "Condition 1",
      prompt,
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
      handoffMessage: message,
    };
  };

  // Dropdown accordions state (CallTriggerDrawer UI style)
  const [labelDropdownOpen, setLabelDropdownOpen] = useState(true);
  const [draftingDropdownOpen, setDraftingDropdownOpen] = useState(false);
  const [contactDropdownOpen, setContactDropdownOpen] = useState(false);
  const [handoffDropdownOpen, setHandoffDropdownOpen] = useState(false);

  // Available signatures filtered by chosen connected email account
  const filteredSignatures = useMemo(() => {
    if (!connectedEmailAccount || connectedEmailAccount === "all") {
      return DEFAULT_SIGNATURES;
    }
    const filtered = DEFAULT_SIGNATURES.filter(
      (s) => !s.user || s.user === "All senders" || s.user.toLowerCase() === connectedEmailAccount.toLowerCase()
    );
    return filtered.length > 0 ? filtered : DEFAULT_SIGNATURES;
  }, [connectedEmailAccount]);

  // Populate state on open / label change
  useEffect(() => {
    if (label) {
      setName(label.name || "");
      setDescription(label.description || "");
      setColor(label.color || "blue");
      setEnabled(label.enabled !== undefined ? label.enabled : true);
      setConnectedEmailAccount(label.connectedEmailAccount || "all");
      setCriteriaType(label.criteriaType || (label.filterRules ? "filters" : "prompt"));
      setFromFilter(label.filterRules?.from || "");
      setToFilter(label.filterRules?.to || "");
      setSubjectFilter(label.filterRules?.subject || "");
      setHasWordsFilter(label.filterRules?.hasWords || "");
      setDoesntHaveFilter(label.filterRules?.doesntHave || "");
      setSizeComparison(label.filterRules?.sizeComparison || "greater_than");
      setSizeValue(label.filterRules?.sizeValue || "");
      setSizeUnit(label.filterRules?.sizeUnit || "MB");
      setDateWithin(label.filterRules?.dateWithin || "1 day");
      setDateSpecific(label.filterRules?.dateSpecific || "");
      setSearchFolder(label.filterRules?.searchFolder || "All Mail");
      setHasAttachment(Boolean(label.filterRules?.hasAttachment));
      setAutoDraftEnabled(label.autoDraftEnabled !== undefined ? label.autoDraftEnabled : true);
      setDraftingRule(label.draftingRule || "");
      setAssignedSignatureId(label.assignedSignatureId || "none");
      setAutoCreateContact(Boolean(label.autoCreateContact));
      setEntityType(label.entityType || "Contact");
      setAutoAssignWorkflowByDescription(Boolean(label.autoAssignWorkflowByDescription));
      setSelectedProcessId(label.processId || "none");
      setSelectedStageId(label.stageId || "none");
      setAutoMapStageByDescription(Boolean(label.autoMapStageByDescription));
      setHandoffEnabled(Boolean(label.handoffEnabled));
      if (Array.isArray(label.handoffConditions) && label.handoffConditions.length > 0) {
        setHandoffConditions(label.handoffConditions);
      } else {
        setHandoffConditions([
          buildDefaultHandoffCondition(
            label.handoffReason || "",
            "Thanks {{contact_name}}, I'm connecting you with our team who will reply shortly."
          ),
        ]);
      }
      setHandoffConditionsOpen(true);
      setHandoffErrors({});
      setNotifyTeam(label.notifyTeam !== undefined ? label.notifyTeam : true);
    } else {
      setName("");
      setDescription("");
      setColor("blue");
      setEnabled(true);
      setConnectedEmailAccount("all");
      setCriteriaType("prompt");
      setFromFilter("");
      setToFilter("");
      setSubjectFilter("");
      setHasWordsFilter("");
      setDoesntHaveFilter("");
      setSizeComparison("greater_than");
      setSizeValue("");
      setSizeUnit("MB");
      setDateWithin("1 day");
      setDateSpecific("");
      setSearchFolder("All Mail");
      setHasAttachment(false);
      setAutoDraftEnabled(true);
      setDraftingRule("");
      setAssignedSignatureId("none");
      setAutoCreateContact(false);
      setEntityType("Contact");
      setAutoAssignWorkflowByDescription(false);
      setSelectedProcessId("none");
      setSelectedStageId("none");
      setAutoMapStageByDescription(false);
      setHandoffEnabled(false);
      setHandoffConditions([buildDefaultHandoffCondition()]);
      setHandoffConditionsOpen(true);
      setHandoffErrors({});
      setNotifyTeam(true);
    }
  }, [label, isOpen, entityWorkflows]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a label name");
      return;
    }

    let finalDescription = description.trim();

    if (criteriaType === "prompt") {
      if (!finalDescription) {
        toast.error("Please enter classification criteria or switch to filter rules");
        return;
      }
    } else {
      const hasAnyFilter = Boolean(
        fromFilter.trim() ||
        toFilter.trim() ||
        subjectFilter.trim() ||
        hasWordsFilter.trim() ||
        doesntHaveFilter.trim() ||
        sizeValue.trim() ||
        dateSpecific ||
        hasAttachment
      );
      if (!hasAnyFilter && !finalDescription) {
        toast.error("Please specify at least one filter criterion (e.g. From, Subject, or Has words)");
        return;
      }

      // Auto-summarize filters for description column if not custom written
      if (!finalDescription || finalDescription.startsWith("Filter: ") || finalDescription.startsWith("Filters: ")) {
        const parts: string[] = [];
        if (fromFilter.trim()) parts.push(`From: ${fromFilter.trim()}`);
        if (toFilter.trim()) parts.push(`To: ${toFilter.trim()}`);
        if (subjectFilter.trim()) parts.push(`Subject: "${subjectFilter.trim()}"`);
        if (hasWordsFilter.trim()) parts.push(`Has: "${hasWordsFilter.trim()}"`);
        if (doesntHaveFilter.trim()) parts.push(`Exclude: "${doesntHaveFilter.trim()}"`);
        if (sizeValue.trim()) parts.push(`Size ${sizeComparison === "greater_than" ? ">" : "<"} ${sizeValue.trim()} ${sizeUnit}`);
        if (hasAttachment) parts.push("Has attachment");
        finalDescription = parts.length > 0 ? `Filters: ${parts.join(" • ")}` : `Filter: ${searchFolder}`;
      }
    }

    if (handoffEnabled) {
      const nextHandoffErrors: Record<string, string> = {};
      handoffConditions.forEach((c, idx) => {
        if (!c.prompt.trim()) {
          nextHandoffErrors[`handoff_prompt_${c.id}`] = `Condition ${idx + 1}: Prompt is required`;
        }
        const currentLevel = c.assigneeLevel || "user";
        const selected = (c.assignees || []).filter((a) => a.type === currentLevel);
        if (selected.length === 0) {
          nextHandoffErrors[`handoff_assignee_${c.id}`] = `Condition ${idx + 1}: Assign at least one ${currentLevel}`;
        }
        if (!c.handoffMessage.trim()) {
          nextHandoffErrors[`handoff_message_${c.id}`] = `Condition ${idx + 1}: Hand off message is required`;
        }
      });
      if (Object.keys(nextHandoffErrors).length > 0) {
        setHandoffErrors(nextHandoffErrors);
        setHandoffDropdownOpen(true);
        setHandoffConditionsOpen(true);
        toast.error("Please complete all required handoff condition fields");
        return;
      }
    }

    const isProcessAssigned = autoCreateContact && (selectedProcessId !== "none" || autoAssignWorkflowByDescription);

    const updatedLabel: EmailLabel = {
      id: label ? label.id : `lbl-${Date.now()}`,
      name: name.trim(),
      description: finalDescription,
      color,
      enabled,
      isPredefined: label ? label.isPredefined : false,
      connectedEmailAccount,
      assignedSignatureId: assignedSignatureId === "none" ? undefined : assignedSignatureId,
      criteriaType,
      filterRules: criteriaType === "filters" ? {
        from: fromFilter.trim() || undefined,
        to: toFilter.trim() || undefined,
        subject: subjectFilter.trim() || undefined,
        hasWords: hasWordsFilter.trim() || undefined,
        doesntHave: doesntHaveFilter.trim() || undefined,
        sizeComparison,
        sizeValue: sizeValue.trim() || undefined,
        sizeUnit,
        dateWithin,
        dateSpecific: dateSpecific || undefined,
        searchFolder,
        hasAttachment,
      } : undefined,
      draftingRule: draftingRule.trim() || undefined,
      autoDraftEnabled,
      autoCreateContact,
      entityType: autoCreateContact ? entityType : undefined,
      assignProcessEnabled: isProcessAssigned,
      autoAssignWorkflowByDescription: isProcessAssigned ? autoAssignWorkflowByDescription : undefined,
      processId: isProcessAssigned && !autoAssignWorkflowByDescription && selectedProcessId !== "none" ? selectedProcessId : undefined,
      processName: isProcessAssigned && !autoAssignWorkflowByDescription && selectedProcessId !== "none" ? currentProcess?.name : undefined,
      stageId: isProcessAssigned && !autoAssignWorkflowByDescription && selectedStageId !== "none" ? selectedStageId : undefined,
      stageName: isProcessAssigned && !autoAssignWorkflowByDescription && selectedStageId !== "none" ? availableStages.find((s) => s.id === selectedStageId)?.name : undefined,
      autoMapStageByDescription: isProcessAssigned ? autoMapStageByDescription : undefined,
      handoffEnabled,
      handoffConditions: handoffEnabled ? handoffConditions : undefined,
      handoffReason: handoffEnabled ? handoffConditions[0]?.prompt.trim() || undefined : undefined,
      notifyTeam,
    };

    onSave(updatedLabel);
    toast.success(`Rule "${updatedLabel.name}" saved successfully`);
    onClose();
  };

  const getLabelColorClasses = (c: EmailLabel["color"]) => {
    switch (c) {
      case "blue":
        return "bg-primary-600 text-fg-on-emphasis";
      case "amber":
        return "bg-warning-400 text-warning-fg-950";
      case "purple":
        return "bg-accent-purple-600 text-fg-on-emphasis";
      case "cyan":
        return "bg-info-500 text-fg-on-emphasis";
      case "rose":
        return "bg-accent-rose-500 text-fg-on-emphasis";
      case "orange":
        return "bg-accent-orange-500 text-fg-on-emphasis";
      case "emerald":
        return "bg-success-600 text-fg-on-emphasis";
      default:
        return "bg-emphasis-muted text-fg-on-emphasis";
    }
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={label ? label.name : "New Label Rule"}
      subtitle="Configure classification criteria, AI drafting instructions, CRM actions, and handoff rules"
      width="max-w-3xl"
      bodyClassName="pt-3.5 px-6 pb-6 overflow-y-auto overflow-x-hidden"
      footer={
        <div className="flex items-center justify-between w-full">
          <div>
            {isEditing && !label?.isPredefined && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Are you sure you want to delete "${label?.name}"?`)) {
                    onDelete(label.id);
                    toast.success("Label rule deleted");
                    onClose();
                  }
                }}
                className="px-3 py-2 text-xs font-semibold text-accent-rose-fg-600 hover:text-accent-rose-fg-700 hover:bg-accent-rose-50 rounded-lg transition-colors cursor-pointer"
              >
                Delete Rule
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setName(label?.name || "");
                  setDescription(label?.description || "");
                  setDraftingRule(label?.draftingRule || "");
                  toast.info("Reset to initial values");
                }}
                className="px-3 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg hover:bg-surface-muted rounded-lg transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-fg-tertiary hover:bg-surface-muted border border-line transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-5 py-2 text-xs font-bold rounded-lg bg-brand text-fg-on-emphasis hover:bg-primary-700 shadow-sm transition-colors cursor-pointer"
            >
              Save Rule
            </button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {/* DROPDOWN 1: Label & Classification */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setLabelDropdownOpen(!labelDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              labelDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm font-bold text-fg">
                Label &amp; Classification
              </span>
              <Tooltip text="Configure label identity, color badge, connected email account, and classification criteria.">
                <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
              </Tooltip>
            </div>
            {labelDropdownOpen ? (
              <ChevronUp className="w-4 h-4 text-fg-subtle shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fg-subtle shrink-0" />
            )}
          </button>

          {labelDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              {/* Label Name input */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="text-[13px] font-medium text-fg-secondary">
                    Label Name
                  </label>
                  <Tooltip text="Display name used for classification badges and email tags.">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </div>
                <input
                  type="text"
                  placeholder="e.g. VIP Client, Urgent Lab, Billing"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>

              {/* Badge Color */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <label className="text-[13px] font-medium text-fg-secondary">
                    Badge Color
                  </label>
                  <Tooltip text="Visual color theme assigned to email tags and filters across the workspace.">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </div>
                <div className="flex items-center gap-2.5">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setColor(c)}
                      className={`w-6 h-6 rounded-full ${getLabelColorClasses(
                        c
                      )} flex items-center justify-center transition-transform cursor-pointer ${
                        color === c ? "ring-2 ring-offset-2 ring-line-stronger scale-110" : "opacity-80 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Connected Email Account */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <label className="text-[13px] font-medium text-fg-secondary">
                    Connected Email Account
                  </label>
                  <Tooltip text="Associate this label with a specific mailbox. Available signatures reflect this account.">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </div>
                <select
                  value={connectedEmailAccount}
                  onChange={(e) => {
                    setConnectedEmailAccount(e.target.value);
                    setAssignedSignatureId("none");
                  }}
                  className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
                >
                  {AVAILABLE_CONNECTED_ACCOUNTS.map((acc) => (
                    <option key={acc.email} value={acc.email}>
                      {acc.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Classification Description (Criteria - Prompt vs Filters) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <label className="text-[13px] font-medium text-fg-secondary truncate">
                      Classification Criteria
                    </label>
                    <Tooltip text="Choose whether to classify emails using an AI natural-language prompt or structured email filter rules.">
                      <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help shrink-0" />
                    </Tooltip>
                  </div>

                  {/* Mode Selector Toggle */}
                  <div className="inline-flex items-center p-0.5 bg-surface-muted rounded-lg border border-line shrink-0">
                    <button
                      type="button"
                      onClick={() => setCriteriaType("prompt")}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                        criteriaType === "prompt"
                          ? "bg-surface text-primary-fg-700 shadow-2xs"
                          : "text-fg-tertiary hover:text-fg"
                      }`}
                    >
                      AI Prompt
                    </button>
                    <button
                      type="button"
                      onClick={() => setCriteriaType("filters")}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                        criteriaType === "filters"
                          ? "bg-surface text-primary-fg-700 shadow-2xs"
                          : "text-fg-tertiary hover:text-fg"
                      }`}
                    >
                      Email Filters
                    </button>
                  </div>
                </div>

                {/* CRITERIA OPTION 1: AI PROMPT */}
                {criteriaType === "prompt" && (
                  <div className="space-y-1.5">
                    <textarea
                      rows={3}
                      placeholder="Describe criteria when this label should be applied to incoming emails..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none"
                    />
                    <p className="text-xs text-fg-muted">
                      Ava AI will automatically evaluate incoming emails against this prompt to classify and tag them.
                    </p>
                  </div>
                )}

                {/* CRITERIA OPTION 2: EMAIL FILTERS */}
                {criteriaType === "filters" && (
                  <div className="p-3.5 bg-surface-subtle/70 border border-line rounded-lg space-y-2.5 text-xs">
                    {/* From */}
                    <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr] items-center gap-1.5 sm:gap-2">
                      <span className="text-xs font-medium text-fg-tertiary">From</span>
                      <input
                        type="text"
                        value={fromFilter}
                        onChange={(e) => setFromFilter(e.target.value)}
                        placeholder="e.g. billing@vendor.com or @company.com"
                        className="w-full h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                      />
                    </div>

                    {/* To */}
                    <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr] items-center gap-1.5 sm:gap-2">
                      <span className="text-xs font-medium text-fg-tertiary">To</span>
                      <input
                        type="text"
                        value={toFilter}
                        onChange={(e) => setToFilter(e.target.value)}
                        placeholder="e.g. care@mantracare.com"
                        className="w-full h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                      />
                    </div>

                    {/* Subject */}
                    <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr] items-center gap-1.5 sm:gap-2">
                      <span className="text-xs font-medium text-fg-tertiary">Subject</span>
                      <input
                        type="text"
                        value={subjectFilter}
                        onChange={(e) => setSubjectFilter(e.target.value)}
                        placeholder="e.g. Urgent, Invoice, Lab Results, Appointment"
                        className="w-full h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                      />
                    </div>

                    {/* Has the words */}
                    <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr] items-center gap-1.5 sm:gap-2">
                      <span className="text-xs font-medium text-fg-tertiary">Has the words</span>
                      <input
                        type="text"
                        value={hasWordsFilter}
                        onChange={(e) => setHasWordsFilter(e.target.value)}
                        placeholder="e.g. emergency, payment, prescription"
                        className="w-full h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                      />
                    </div>

                    {/* Doesn't have */}
                    <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr] items-center gap-1.5 sm:gap-2">
                      <span className="text-xs font-medium text-fg-tertiary">Doesn't have</span>
                      <input
                        type="text"
                        value={doesntHaveFilter}
                        onChange={(e) => setDoesntHaveFilter(e.target.value)}
                        placeholder="e.g. unsubscribe, newsletter, digest"
                        className="w-full h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                      />
                    </div>

                    {/* Size */}
                    <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr] items-center gap-1.5 sm:gap-2">
                      <span className="text-xs font-medium text-fg-tertiary">Size</span>
                      <div className="flex items-center gap-2">
                        <select
                          value={sizeComparison}
                          onChange={(e) => setSizeComparison(e.target.value as any)}
                          className="h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
                        >
                          <option value="greater_than">greater than</option>
                          <option value="less_than">less than</option>
                        </select>
                        <input
                          type="number"
                          min="0"
                          value={sizeValue}
                          onChange={(e) => setSizeValue(e.target.value)}
                          placeholder="e.g. 10"
                          className="w-20 h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg"
                        />
                        <select
                          value={sizeUnit}
                          onChange={(e) => setSizeUnit(e.target.value as any)}
                          className="h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
                        >
                          <option value="MB">MB</option>
                          <option value="KB">KB</option>
                          <option value="Bytes">Bytes</option>
                        </select>
                      </div>
                    </div>

                    {/* Date within */}
                    <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr] items-center gap-1.5 sm:gap-2">
                      <span className="text-xs font-medium text-fg-tertiary">Date within</span>
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <select
                          value={dateWithin}
                          onChange={(e) => setDateWithin(e.target.value)}
                          className="h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
                        >
                          <option value="1 day">1 day</option>
                          <option value="3 days">3 days</option>
                          <option value="1 week">1 week</option>
                          <option value="2 weeks">2 weeks</option>
                          <option value="1 month">1 month</option>
                          <option value="2 months">2 months</option>
                          <option value="6 months">6 months</option>
                          <option value="1 year">1 year</option>
                        </select>
                        <input
                          type="date"
                          value={dateSpecific}
                          onChange={(e) => setDateSpecific(e.target.value)}
                          className="flex-1 h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 text-fg cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Search in */}
                    <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr] items-center gap-1.5 sm:gap-2">
                      <span className="text-xs font-medium text-fg-tertiary">Search</span>
                      <select
                        value={searchFolder}
                        onChange={(e) => setSearchFolder(e.target.value)}
                        className="w-full h-9 px-2.5 py-1.5 text-xs bg-surface border border-line rounded-lg text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
                      >
                        <option value="All Mail">All Mail</option>
                        <option value="Inbox">Inbox</option>
                        <option value="Starred">Starred</option>
                        <option value="Sent Mail">Sent Mail</option>
                        <option value="Drafts">Drafts</option>
                        <option value="Spam">Spam</option>
                        <option value="Trash">Trash</option>
                      </select>
                    </div>

                    {/* Has attachment & Reset */}
                    <div className="pt-2 border-t border-line/70 flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={hasAttachment}
                          onChange={(e) => setHasAttachment(e.target.checked)}
                          className="w-3.5 h-3.5 text-primary-fg-600 rounded border-line-strong focus:ring-primary-500/20 cursor-pointer"
                        />
                        <span className="text-xs font-medium text-fg-secondary">
                          Has attachment
                        </span>
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          setFromFilter("");
                          setToFilter("");
                          setSubjectFilter("");
                          setHasWordsFilter("");
                          setDoesntHaveFilter("");
                          setSizeValue("");
                          setDateSpecific("");
                          setHasAttachment(false);
                          toast.info("Filter fields cleared");
                        }}
                        className="text-xs text-fg-muted hover:text-fg-secondary underline cursor-pointer"
                      >
                        Clear filters
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* DROPDOWN 2: Reply Rules */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setDraftingDropdownOpen(!draftingDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              draftingDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm font-bold text-fg">
                Reply Rules
              </span>
              <Tooltip text="Configure AI reply composition guidelines and email signature assignment.">
                <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
              </Tooltip>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs font-medium text-fg-muted">
                {autoDraftEnabled ? "Enabled" : "Disabled"}
              </span>
              {draftingDropdownOpen ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {draftingDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              {/* Enable Auto-Reply Drafting Toggle */}
              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-medium text-fg-secondary">
                    Enable Auto-Reply Drafting
                  </span>
                  <Tooltip text="When enabled, Ava automatically drafts AI responses for incoming emails matching this label.">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={autoDraftEnabled}
                    onChange={(e) => setAutoDraftEnabled(e.target.checked)}
                  />
                  <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600 cursor-pointer" />
                </label>
              </div>

              {autoDraftEnabled && (
                <>
                  {/* Drafting Instructions */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <label className="text-[13px] font-medium text-fg-secondary">
                          Drafting Instructions
                        </label>
                        <Tooltip text="Direct prompt guidelines for how the AI should compose suggested replies.">
                          <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                        </Tooltip>
                      </div>
                      <span className="text-xs font-mono text-fg-subtle">
                        {draftingRule.length}/1000
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      placeholder="How should the AI compose the reply? e.g. Maintain polite clinical empathy, answer query directly, include booking link..."
                      value={draftingRule}
                      onChange={(e) => setDraftingRule(e.target.value)}
                      className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none leading-relaxed"
                    />
                  </div>

                  {/* Assign Signature */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <label className="text-[13px] font-medium text-fg-secondary">
                          Assign Signature
                        </label>
                        <Tooltip text="Select the email signature automatically attached to AI replies for this mailbox.">
                          <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                        </Tooltip>
                      </div>
                      <span className="text-xs text-fg-subtle">
                        {connectedEmailAccount === "all" ? "All Accounts" : connectedEmailAccount}
                      </span>
                    </div>

                    <select
                      value={assignedSignatureId}
                      onChange={(e) => setAssignedSignatureId(e.target.value)}
                      className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
                    >
                      <option value="none">None (No signature)</option>
                      {filteredSignatures.map((sig) => (
                        <option key={sig.id} value={sig.id}>
                          {sig.title} ({sig.user})
                        </option>
                      ))}
                    </select>

                    {assignedSignatureId !== "none" && (
                      <div className="mt-2 p-2.5 rounded-lg bg-surface-subtle border border-line text-xs text-fg-tertiary font-mono whitespace-pre-line leading-relaxed">
                        {filteredSignatures.find((s) => s.id === assignedSignatureId)?.body || ""}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* DROPDOWN 3: Auto Contact Creation */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setContactDropdownOpen(!contactDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              contactDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm font-bold text-fg">
                Auto Contact Creation
              </span>
              <Tooltip text="Automatically generate CRM records and assign pipeline workflows upon matching this label.">
                <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
              </Tooltip>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs font-medium text-fg-muted">
                {autoCreateContact ? "Enabled" : "Disabled"}
              </span>
              {contactDropdownOpen ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {contactDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              {/* Enable Auto Contact Creation toggle */}
              <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-medium text-fg-secondary">
                    Enable Auto Contact Creation
                  </span>
                  <Tooltip text="Create a new CRM record when an incoming email matches this label.">
                    <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                  </Tooltip>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={autoCreateContact}
                    onChange={(e) => setAutoCreateContact(e.target.checked)}
                  />
                  <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600 cursor-pointer" />
                </label>
              </div>

              {autoCreateContact && (
                <>
                  {/* Entity Selection */}
                  <div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <label className="text-[13px] font-medium text-fg-secondary">
                        Entity Selection
                      </label>
                      <Tooltip text="Select which CRM record type to create in the system.">
                        <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                      </Tooltip>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {ENTITY_OPTIONS.map((ent) => (
                        <button
                          type="button"
                          key={ent}
                          onClick={() => setEntityType(ent)}
                          className={`h-9 px-2 rounded-lg text-xs font-semibold transition-colors text-center cursor-pointer ${
                            entityType === ent
                              ? "bg-emphasis text-fg-on-emphasis"
                              : "bg-surface border border-line text-fg-secondary hover:bg-surface-subtle"
                          }`}
                        >
                          {ent}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Process & Stage Selection */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Process Selection */}
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <label className="text-[13px] font-medium text-fg-secondary">
                          Workflow (Process Entity)
                        </label>
                        <Tooltip text="Select a pipeline workflow to route this contact into.">
                          <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                        </Tooltip>
                      </div>
                      <select
                        value={autoAssignWorkflowByDescription ? "none" : selectedProcessId}
                        onChange={(e) => {
                          const newProcId = e.target.value;
                          setSelectedProcessId(newProcId);
                          setSelectedStageId("none");
                        }}
                        disabled={autoAssignWorkflowByDescription}
                        className={`w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer truncate ${
                          autoAssignWorkflowByDescription ? "opacity-50 cursor-not-allowed bg-surface-muted" : ""
                        }`}
                      >
                        <option value="none">
                          {autoAssignWorkflowByDescription ? "Auto-assigned via description" : "None (No workflow)"}
                        </option>
                        {entityWorkflows.map((proc) => (
                          <option key={proc.id} value={proc.id}>
                            {proc.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Stage Selection */}
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <label className="text-[13px] font-medium text-fg-secondary">
                          Stage Selection
                        </label>
                        <Tooltip text="Initial stage in the pipeline workflow. Optional.">
                          <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                        </Tooltip>
                      </div>
                      <select
                        value={selectedStageId}
                        onChange={(e) => setSelectedStageId(e.target.value)}
                        disabled={selectedProcessId === "none" || autoMapStageByDescription}
                        className={`w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer truncate ${
                          selectedProcessId === "none" || autoMapStageByDescription
                            ? "opacity-50 cursor-not-allowed bg-surface-muted"
                            : ""
                        }`}
                      >
                        <option value="none">None (Optional / Default stage)</option>
                        {availableStages.map((stage) => (
                          <option key={stage.id} value={stage.id}>
                            {stage.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Auto-Assign Stage Based on Description */}
                  {(selectedProcessId !== "none" || autoAssignWorkflowByDescription) && (
                    <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-medium text-fg-secondary">
                          Auto-Assign Stage Based on Description
                        </span>
                        <Tooltip text="Automatically route to stage by matching email intent with stage descriptions.">
                          <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                        </Tooltip>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={autoMapStageByDescription}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setAutoMapStageByDescription(checked);
                            if (checked) setSelectedStageId("none");
                          }}
                        />
                        <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600 cursor-pointer" />
                      </label>
                    </div>
                  )}

                  {/* Assign Workflow Based on Description */}
                  <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-line bg-surface-subtle/50">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-medium text-fg-secondary">
                        Assign Workflow Based on Description
                      </span>
                      <Tooltip text="Automatically select the best matching pipeline workflow based on process descriptions.">
                        <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
                      </Tooltip>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        className="sr-only peer"
                        checked={autoAssignWorkflowByDescription}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setAutoAssignWorkflowByDescription(checked);
                          if (checked) setSelectedProcessId("none");
                        }}
                      />
                      <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600 cursor-pointer" />
                    </label>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* DROPDOWN 4: Handoff & Forwarding */}
        <div className="border border-line rounded-lg bg-surface">
          <button
            type="button"
            onClick={() => setHandoffDropdownOpen(!handoffDropdownOpen)}
            className={`w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer ${
              handoffDropdownOpen ? "rounded-t-lg" : "rounded-lg"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm font-bold text-fg">
                Handoff &amp; Forwarding
              </span>
              <Tooltip text="Automatically forward emails or escalate cases to team members.">
                <Info className="w-3.5 h-3.5 text-fg-subtle cursor-help" />
              </Tooltip>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs font-medium text-fg-muted">
                {handoffEnabled ? "Enabled" : "Disabled"}
              </span>
              {handoffDropdownOpen ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {handoffDropdownOpen && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-4">
              <HandoffConditionsSection
                handoffEnabled={handoffEnabled}
                onToggleHandoffEnabled={(checked) => {
                  setHandoffEnabled(checked);
                  if (!checked) setHandoffErrors({});
                }}
                handoffConditions={handoffConditions}
                onChangeConditions={setHandoffConditions}
                handoffConditionsOpen={handoffConditionsOpen}
                onToggleConditionsOpen={setHandoffConditionsOpen}
                teamMembers={teamMembers}
                departments={departments}
                errors={handoffErrors}
                onClearError={(key) => setHandoffErrors((prev) => ({ ...prev, [key]: "" }))}
                onInsertVariable={(conditionId) => {
                  setActiveVariableCondId(conditionId);
                  setVariableModalOpen(true);
                }}
                registerMessageRef={(conditionId, el) => {
                  handoffMessageRefs.current[conditionId] = el;
                }}
                toggleLabel="Hand off to a team member"
                toggleTooltip="When enabled, conditions below determine when the email agent escalates and assigns the thread to a team member."
                promptPlaceholder="e.g. Sender requests an urgent refund, escalates a complaint, or asks for a specialist"
              />
            </div>
          )}
        </div>
      </form>

      <DocumentSelectFieldsModal
        isOpen={variableModalOpen}
        onClose={() => {
          setVariableModalOpen(false);
          setActiveVariableCondId(null);
        }}
        onInsert={(token) => {
          if (!activeVariableCondId) return;
          const textarea = handoffMessageRefs.current[activeVariableCondId];
          setHandoffConditions((prev) =>
            prev.map((c) => {
              if (c.id !== activeVariableCondId) return c;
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
          setHandoffErrors((prev) => ({
            ...prev,
            [`handoff_message_${activeVariableCondId}`]: "",
          }));
          setVariableModalOpen(false);
          setActiveVariableCondId(null);
        }}
        tokenFormat="double_curly"
        zIndex={10050}
      />
    </DrawerShell>
  );
}
