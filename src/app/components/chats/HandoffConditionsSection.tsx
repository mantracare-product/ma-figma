import React, { useState, useRef } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  Plus,
  Trash2,
  User,
  Building2,
  X,
  Sparkles,
  Search,
  Check,
  Info,
  Shield,
} from "lucide-react";
import type {
  HandoffCondition,
  HandoffAssignee,
  HandoffDistributionRule,
} from "../../../lib/whatsappAgentStore";
import type { ScopingRule } from "../../context/FieldRegistryContext";
import PremiumSelect from "../ui/PremiumSelect";
import { PhoneInputRenderer } from "../fields/FieldInputRenderer";
import {
  getStoredAdminRoleTemplates,
  doesRoleMatchScopingRules,
} from "../../pages/admin/AdminRolesPermissions";

export interface HandoffTeamMemberOption {
  id: string | number;
  name: string;
  role?: string;
  department?: string;
  email?: string;
}

export interface HandoffDepartmentOption {
  id: string | number;
  name: string;
  description?: string;
}

interface HandoffConditionsSectionProps {
  handoffEnabled: boolean;
  onToggleHandoffEnabled: (enabled: boolean) => void;
  handoffConditions: HandoffCondition[];
  onChangeConditions: React.Dispatch<React.SetStateAction<HandoffCondition[]>>;
  handoffConditionsOpen: boolean;
  onToggleConditionsOpen: (open: boolean) => void;
  teamMembers: HandoffTeamMemberOption[];
  departments: HandoffDepartmentOption[];
  errors?: Record<string, string>;
  onClearError?: (key: string) => void;
  onInsertVariable?: (conditionId: string) => void;
  registerMessageRef?: (conditionId: string, el: HTMLTextAreaElement | null) => void;
  defaultHandoffMessage?: string;
  promptPlaceholder?: string;
  messagePlaceholder?: string;
  toggleLabel?: string;
  toggleTooltip?: string;
  emptyUsersText?: string;
  isAdminMode?: boolean;
  scopingRules?: ScopingRule[];
  /** "phone_numbers": transfer targets are phone numbers (call agents) instead of users/departments. */
  targetMode?: "assignees" | "phone_numbers";
  /** phone_numbers mode: false hides the number input (e.g. admins cannot add numbers for a client). */
  allowAddPhoneNumbers?: boolean;
  /** Tailwind class for the enable toggle's "on" colour. */
  toggleOnClass?: string;
}

function SectionInfoTip({ text }: { text: string }) {
  return (
    <span className="relative group/infotip inline-flex items-center ml-1.5 align-middle">
      <Info className="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 cursor-help" />
      <span className="pointer-events-none opacity-0 group-hover/infotip:opacity-100 transition-opacity absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-50 w-56 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-normal leading-snug shadow-lg text-left">
        {text}
      </span>
    </span>
  );
}

export default function HandoffConditionsSection({
  handoffEnabled,
  onToggleHandoffEnabled,
  handoffConditions,
  onChangeConditions,
  handoffConditionsOpen,
  onToggleConditionsOpen,
  teamMembers,
  departments,
  errors = {},
  onClearError,
  onInsertVariable,
  registerMessageRef,
  defaultHandoffMessage = "Thanks {{contact_name}}, I'm connecting you with our team who will reply shortly.",
  promptPlaceholder = "e.g. Contact is upset, asks for a refund, or raises a medical emergency",
  messagePlaceholder = "e.g. Thanks {{contact_name}}, I'm connecting you with our specialist who will reply shortly.",
  toggleLabel = "Transfer to Human",
  toggleTooltip = "Pause AI automation and transfer the conversation to a human team member.",
  emptyUsersText = "No team members found.",
  isAdminMode = false,
  scopingRules,
  targetMode = "assignees",
  allowAddPhoneNumbers = true,
  toggleOnClass = "peer-checked:bg-blue-600",
}: HandoffConditionsSectionProps) {
  // Draft phone number per condition (phone_numbers mode)
  const [phoneDrafts, setPhoneDrafts] = useState<Record<string, string>>({});
  const [openAssigneeDropdownId, setOpenAssigneeDropdownId] = useState<string | null>(null);
  const [assigneeDropdownPos, setAssigneeDropdownPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight?: number;
  } | null>(null);
  const [assigneeSearchQuery, setAssigneeSearchQuery] = useState("");
  const assigneeButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const matchingAdminRoles = React.useMemo(() => {
    if (!isAdminMode) return [];
    return getStoredAdminRoleTemplates()
      .filter((r) => doesRoleMatchScopingRules(r, scopingRules))
      .map((r) => ({
        id: r.id,
        name: r.roleName,
        description: r.description,
        category: r.category,
        industry: r.industry,
      }));
  }, [isAdminMode, scopingRules]);

  const handleSetAssigneeLevel = (condId: string, level: "user" | "department" | "role") => {
    onChangeConditions((prev) =>
      prev.map((c) => {
        if (c.id !== condId) return c;
        const currentAssignees = c.assignees || [];
        const hasType = currentAssignees.some((a) => a.type === level);
        let nextAssignees = currentAssignees;
        if (!hasType) {
          if (level === "user" && teamMembers[0]) {
            nextAssignees = [
              ...currentAssignees,
              {
                id: teamMembers[0].id,
                type: "user",
                name: teamMembers[0].name,
                roleOrDept: teamMembers[0].role || teamMembers[0].department || "Team Member",
              },
            ];
          } else if (level === "department" && departments[0]) {
            nextAssignees = [
              ...currentAssignees,
              {
                id: departments[0].id,
                type: "department",
                name: departments[0].name,
                roleOrDept: "Department",
              },
            ];
          } else if (level === "role" && matchingAdminRoles[0]) {
            nextAssignees = [
              ...currentAssignees,
              {
                id: matchingAdminRoles[0].id,
                type: "role",
                name: matchingAdminRoles[0].name,
                roleOrDept: "Role / Permission",
              },
            ];
          }
        }
        const primaryForLevel = nextAssignees.find((a) => a.type === level) || nextAssignees[0];
        return {
          ...c,
          assigneeLevel: level,
          assignees: nextAssignees,
          assigneeId: primaryForLevel?.id || c.assigneeId,
          assigneeName: primaryForLevel?.name || c.assigneeName,
        };
      })
    );
    onClearError?.(`handoff_assignee_${condId}`);
  };

  const handleToggleAssigneeItem = (condId: string, item: HandoffAssignee) => {
    onChangeConditions((prev) =>
      prev.map((c) => {
        if (c.id !== condId) return c;
        const existing = c.assignees || [];
        const exists = existing.some(
          (a) => String(a.id) === String(item.id) && a.type === item.type
        );
        const nextAssignees = exists
          ? existing.filter((a) => !(String(a.id) === String(item.id) && a.type === item.type))
          : [...existing, item];
        const primary =
          nextAssignees.find((a) => a.type === (c.assigneeLevel || "user")) || nextAssignees[0];
        return {
          ...c,
          assignees: nextAssignees,
          assigneeId: primary?.id || "",
          assigneeName: primary?.name || "",
        };
      })
    );
    onClearError?.(`handoff_assignee_${condId}`);
  };

  const toggleAssigneeDropdown = (condId: string) => {
    if (openAssigneeDropdownId === condId) {
      setOpenAssigneeDropdownId(null);
      return;
    }
    const btn = assigneeButtonRefs.current[condId];
    if (btn) {
      const rect = btn.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - 16;
      const spaceAbove = rect.top - 16;
      const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
      const maxH = Math.min(340, openUp ? spaceAbove : spaceBelow);
      setAssigneeDropdownPos({
        top: openUp ? rect.top - maxH - 6 : rect.bottom + 6,
        left: rect.left,
        width: rect.width,
        maxHeight: Math.max(180, maxH),
      });
    }
    setAssigneeSearchQuery("");
    setOpenAssigneeDropdownId(condId);
  };

  const handleAddCondition = () => {
    const newId = `cond-${Date.now()}`;
    if (targetMode === "phone_numbers") {
      onChangeConditions((prev) => [
        ...prev,
        {
          id: newId,
          title: `Condition ${prev.length + 1}`,
          prompt: "",
          distributionRule: "round_robin",
          assigneeId: "",
          assignees: [],
          phoneNumbers: [],
          handoffMessage: defaultHandoffMessage,
        },
      ]);
      onToggleConditionsOpen(true);
      return;
    }
    const defaultMember = teamMembers[0];
    onChangeConditions((prev) => [
      ...prev,
      {
        id: newId,
        title: `Condition ${prev.length + 1}`,
        prompt: "",
        assigneeLevel: "user",
        distributionRule: "round_robin",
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
        handoffMessage: defaultHandoffMessage,
      },
    ]);
    onToggleConditionsOpen(true);
  };

  return (
    <div className="space-y-3">
      {/* Toggle Switch: Hand off to team */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-[13px] font-medium text-slate-700">{toggleLabel}</span>
          <SectionInfoTip text={toggleTooltip} />
        </div>
        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={handoffEnabled}
            onChange={(e) => onToggleHandoffEnabled(e.target.checked)}
            className="sr-only peer"
          />
          <div className={`w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${toggleOnClass}`} />
        </label>
      </div>

      {/* Multi-condition Container */}
      {handoffEnabled && (
        <div className="space-y-3.5 pt-1">
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50/40">
            {/* Collapsible header */}
            <div className="flex items-center justify-between p-3 bg-slate-50/90 border-b border-slate-200">
              <button
                type="button"
                onClick={() => onToggleConditionsOpen(!handoffConditionsOpen)}
                className="flex items-center gap-2 text-xs font-bold text-slate-800 hover:text-blue-600 transition-colors cursor-pointer"
              >
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 transition-transform ${
                    handoffConditionsOpen ? "rotate-180" : ""
                  }`}
                />
                <span>Transfer to Human ({handoffConditions.length})</span>
              </button>
              <button
                type="button"
                onClick={handleAddCondition}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-600 hover:text-blue-700 hover:bg-blue-50 bg-white border border-blue-200 rounded-md transition-colors cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add condition</span>
              </button>
            </div>

            {handoffConditionsOpen && (
              <div className="p-3 space-y-3 bg-white">
                {handoffConditions.map((cond, index) => {
                  const promptErr = errors[`handoff_prompt_${cond.id}`];
                  const assigneeErr = errors[`handoff_assignee_${cond.id}`];
                  const messageErr = errors[`handoff_message_${cond.id}`];
                  const currentLevel = cond.assigneeLevel || "user";
                  const selectedAssignees = (cond.assignees || []).filter(
                    (a) => a.type === currentLevel
                  );
                  const distributionRule: HandoffDistributionRule =
                    cond.distributionRule || "round_robin";

                  return (
                    <div
                      key={cond.id}
                      className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/30 space-y-3 relative transition-all"
                    >
                      {/* Condition Top Bar */}
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <span className="text-xs font-bold text-slate-800">
                          Condition {index + 1}
                        </span>
                        {handoffConditions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              onChangeConditions((prev) => prev.filter((c) => c.id !== cond.id))
                            }
                            className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Remove this condition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* 1. Hand off when */}
                      <div>
                        <label className="flex items-center text-[13px] font-medium text-slate-700 mb-1.5">
                          <span>Transfer when</span>
                          <span className="text-red-500 ml-0.5">*</span>
                          <SectionInfoTip text="Describe in plain language when the agent should trigger transfer for this condition." />
                        </label>
                        <textarea
                          rows={2}
                          value={cond.prompt}
                          onChange={(e) => {
                            const val = e.target.value;
                            onChangeConditions((prev) =>
                              prev.map((c) => (c.id === cond.id ? { ...c, prompt: val } : c))
                            );
                            if (promptErr) onClearError?.(`handoff_prompt_${cond.id}`);
                          }}
                          placeholder={promptPlaceholder}
                          className={`w-full p-2.5 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors resize-none ${
                            promptErr
                              ? "border-red-400 bg-red-50/20"
                              : "border-slate-200 text-slate-900"
                          }`}
                        />
                        {promptErr && <p className="text-xs text-red-500 mt-1">{promptErr}</p>}
                      </div>

                      {/* 2. Transfer target: phone numbers (call agents) or assignees */}
                      {targetMode === "phone_numbers" ? (
                        <div>
                          <label className="flex items-center text-[13px] font-medium text-slate-700 mb-1.5">
                            <span>Transfer to phone numbers</span>
                            <span className="text-red-500 ml-0.5">*</span>
                            <SectionInfoTip text="Phone numbers the call is transferred to when this condition triggers." />
                          </label>
                          {(() => {
                            const numbers = cond.phoneNumbers || [];
                            const draft = phoneDrafts[cond.id] || "";
                            const draftDigits = draft.replace(/\D/g, "");
                            const setNumbers = (nums: string[]) =>
                              onChangeConditions((prev) =>
                                prev.map((c) => (c.id === cond.id ? { ...c, phoneNumbers: nums } : c))
                              );
                            const handleAdd = () => {
                              // Needs more than just a country code
                              const national = draft.replace(/^\+\d+\s*/, "").replace(/\D/g, "");
                              if (!national) return;
                              const value = draft.trim();
                              if (!numbers.includes(value)) setNumbers([...numbers, value]);
                              setPhoneDrafts((prev) => ({ ...prev, [cond.id]: "" }));
                              if (assigneeErr) onClearError?.(`handoff_assignee_${cond.id}`);
                            };
                            return (
                              <div className="space-y-2">
                                {allowAddPhoneNumbers ? (
                                  <div className="flex items-center gap-2">
                                    <div className="flex-1 min-w-0">
                                      <PhoneInputRenderer
                                        value={draft}
                                        onChange={(val) => setPhoneDrafts((prev) => ({ ...prev, [cond.id]: val }))}
                                        borderClass={
                                          assigneeErr
                                            ? "border-red-400 bg-red-50/20"
                                            : "border-slate-200 bg-white focus-within:border-blue-500"
                                        }
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      onClick={handleAdd}
                                      disabled={draftDigits.length === 0}
                                      className="h-[34px] inline-flex items-center gap-1 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Add</span>
                                    </button>
                                  </div>
                                ) : (
                                  <p className="text-xs text-slate-500">Numbers are added by the client.</p>
                                )}
                                {numbers.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {numbers.map((num) => (
                                      <span
                                        key={num}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-blue-50 text-blue-700 border-blue-200"
                                      >
                                        <span className="font-mono">{num}</span>
                                        <button
                                          type="button"
                                          onClick={() => setNumbers(numbers.filter((n) => n !== num))}
                                          className="ml-0.5 p-0.5 hover:bg-black/5 rounded-full transition-colors cursor-pointer"
                                          title="Remove"
                                        >
                                          <X className="w-3 h-3 opacity-60 hover:opacity-100" />
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                          {assigneeErr && <p className="text-xs text-red-500 mt-1">{assigneeErr}</p>}
                        </div>
                      ) : (
                      <div>
                        <div className="flex items-center justify-between mb-1.5 gap-2 flex-wrap">
                          <label className="flex items-center text-[13px] font-medium text-slate-700">
                            <span>Assign responsible</span>
                            <span className="text-red-500 ml-0.5">*</span>
                            <SectionInfoTip text="Assign responsible team members or departments to handle this transfer." />
                          </label>

                          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                            <button
                              type="button"
                              onClick={() => handleSetAssigneeLevel(cond.id, "user")}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                                currentLevel === "user"
                                  ? "bg-white text-blue-700 shadow-2xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              <User className="w-3 h-3" />
                              <span>User level</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSetAssigneeLevel(cond.id, "department")}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                                currentLevel === "department"
                                  ? "bg-white text-purple-700 shadow-2xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              <Building2 className="w-3 h-3" />
                              <span>Department level</span>
                            </button>
                            {isAdminMode && (
                              <button
                                type="button"
                                onClick={() => handleSetAssigneeLevel(cond.id, "role")}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                                  currentLevel === "role"
                                    ? "bg-white text-emerald-700 shadow-2xs"
                                    : "text-slate-600 hover:text-slate-900"
                                }`}
                              >
                                <Shield className="w-3 h-3" />
                                <span>Role / Permission</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <button
                          ref={(el) => {
                            assigneeButtonRefs.current[cond.id] = el;
                          }}
                          type="button"
                          onClick={() => toggleAssigneeDropdown(cond.id)}
                          className={`w-full min-h-[42px] px-3 py-1.5 rounded-lg border text-sm text-left flex items-center justify-between bg-white cursor-pointer transition-colors ${
                            assigneeErr
                              ? "border-red-400 bg-red-50/20"
                              : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 flex-wrap flex-1 mr-2">
                            {selectedAssignees.length === 0 ? (
                              <div className="flex items-center gap-2 text-slate-400">
                                {currentLevel === "user" ? (
                                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                                ) : currentLevel === "role" ? (
                                  <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
                                ) : (
                                  <Building2 className="w-4 h-4 text-purple-400 shrink-0" />
                                )}
                                <span className="text-sm">
                                  {currentLevel === "user"
                                    ? "Select team members..."
                                    : currentLevel === "role"
                                      ? "Select scoped roles / permissions..."
                                      : "Select departments..."}
                                </span>
                              </div>
                            ) : (
                              selectedAssignees.map((assignee) => (
                                <span
                                  key={`${assignee.type}-${assignee.id}`}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                                    assignee.type === "department"
                                      ? "bg-purple-50 text-purple-700 border-purple-200"
                                      : assignee.type === "role"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-blue-50 text-blue-700 border-blue-200"
                                  }`}
                                >
                                  {assignee.type === "department" ? (
                                    <Building2 className="w-3 h-3 text-purple-600 shrink-0" />
                                  ) : assignee.type === "role" ? (
                                    <Shield className="w-3 h-3 text-emerald-600 shrink-0" />
                                  ) : (
                                    <User className="w-3 h-3 text-blue-600 shrink-0" />
                                  )}
                                  <span>{assignee.name}</span>
                                  <span
                                    role="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleAssigneeItem(cond.id, assignee);
                                    }}
                                    className="ml-0.5 p-0.5 hover:bg-black/5 rounded-full transition-colors cursor-pointer"
                                    title="Remove"
                                  >
                                    <X className="w-3 h-3 opacity-60 hover:opacity-100" />
                                  </span>
                                </span>
                              ))
                            )}
                          </div>

                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                              openAssigneeDropdownId === cond.id ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {assigneeErr && (
                          <p className="text-xs text-red-500 mt-1">{assigneeErr}</p>
                        )}
                      </div>
                      )}

                      {/* 3. Distribution Rule */}
                      <div>
                        <label className="flex items-center text-[13px] font-medium text-slate-700 mb-1.5">
                          <span>Distribution rule</span>
                          <SectionInfoTip text="Choose how escalated conversations are distributed across the assigned users or departments." />
                        </label>
                        {targetMode === "phone_numbers" ? (
                          <PremiumSelect
                            ariaLabel="Distribution rule"
                            value={distributionRule}
                            options={[
                              { value: "round_robin", label: "Round Robin" },
                              { value: "sequential", label: "Sequential Distribution" },
                            ]}
                            onChange={(val) =>
                              onChangeConditions((prev) =>
                                prev.map((c) =>
                                  c.id === cond.id ? { ...c, distributionRule: val as HandoffDistributionRule } : c
                                )
                              )
                            }
                          />
                        ) : (
                        <select
                          value={distributionRule}
                          onChange={(e) => {
                            const val = e.target.value as HandoffDistributionRule;
                            onChangeConditions((prev) =>
                              prev.map((c) =>
                                c.id === cond.id ? { ...c, distributionRule: val } : c
                              )
                            );
                          }}
                          className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors cursor-pointer"
                        >
                          <option value="round_robin">Round Robin</option>
                          <option value="sequential">Sequential Distribution</option>
                        </select>
                        )}
                      </div>

                      {/* 4. Hand off message */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="flex items-center text-[13px] font-medium text-slate-700">
                            <span>Transfer message</span>
                            <span className="text-red-500 ml-0.5">*</span>
                            <SectionInfoTip text="Sent to the contact when this specific condition triggers transfer." />
                          </label>
                          {onInsertVariable && (
                            <button
                              type="button"
                              onClick={() => onInsertVariable(cond.id)}
                              className="h-7 px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                              title="Adds a placeholder filled in with real data when the message is sent."
                            >
                              <Sparkles className="w-3 h-3 text-blue-600" />
                              <span>Insert variable</span>
                            </button>
                          )}
                        </div>
                        <textarea
                          ref={(el) => registerMessageRef?.(cond.id, el)}
                          rows={2}
                          value={cond.handoffMessage}
                          onChange={(e) => {
                            const val = e.target.value;
                            onChangeConditions((prev) =>
                              prev.map((c) =>
                                c.id === cond.id ? { ...c, handoffMessage: val } : c
                              )
                            );
                            if (messageErr) onClearError?.(`handoff_message_${cond.id}`);
                          }}
                          placeholder={messagePlaceholder}
                          className={`w-full p-2.5 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors resize-none ${
                            messageErr
                              ? "border-red-400 bg-red-50/20"
                              : "border-slate-200 text-slate-900"
                          }`}
                        />
                        {messageErr && (
                          <p className="text-xs text-red-500 mt-1">{messageErr}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Assignee Multi-Select Portal Dropdown */}
      {openAssigneeDropdownId &&
        assigneeDropdownPos &&
        createPortal(
          (() => {
            const activeCond = handoffConditions.find((c) => c.id === openAssigneeDropdownId);
            if (!activeCond) return null;

            const currentLevel = activeCond.assigneeLevel || "user";
            const selectedAssignees = (activeCond.assignees || []).filter(
              (a) => a.type === currentLevel
            );
            const candidates =
              currentLevel === "user"
                ? teamMembers
                : currentLevel === "role"
                  ? matchingAdminRoles
                  : departments;
            const filteredCandidates = candidates.filter((item) => {
              const q = assigneeSearchQuery.trim().toLowerCase();
              if (!q) return true;
              const matchName = item.name.toLowerCase().includes(q);
              const matchRole = (item as any).role?.toLowerCase().includes(q);
              const matchDept = (item as any).department?.toLowerCase().includes(q);
              const matchDesc = (item as any).description?.toLowerCase().includes(q);
              return matchName || matchRole || matchDept || matchDesc;
            });

            return (
              <>
                <div
                  className="fixed inset-0 cursor-default"
                  style={{ zIndex: 9998 }}
                  onClick={() => setOpenAssigneeDropdownId(null)}
                />
                <div
                  className="fixed bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100"
                  style={{
                    top: assigneeDropdownPos.top,
                    left: assigneeDropdownPos.left,
                    width: assigneeDropdownPos.width,
                    maxHeight: assigneeDropdownPos.maxHeight || 340,
                    zIndex: 9999,
                    fontFamily: "Outfit, sans-serif",
                  }}
                >
                  <div className="p-2 border-b border-slate-100 flex items-center gap-2 bg-slate-50/70 shrink-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={assigneeSearchQuery}
                      onChange={(e) => setAssigneeSearchQuery(e.target.value)}
                      placeholder={
                        currentLevel === "user"
                          ? "Search team members..."
                          : currentLevel === "role"
                            ? "Search scoped roles..."
                            : "Search departments..."
                      }
                      className="w-full text-xs bg-transparent border-none outline-none text-slate-800 placeholder:text-slate-400"
                      autoFocus
                    />
                    {assigneeSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setAssigneeSearchQuery("")}
                        className="text-slate-400 hover:text-slate-600 text-xs px-1 cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="overflow-y-auto p-1 divide-y divide-slate-50 flex-1">
                    {filteredCandidates.length === 0 ? (
                      <div className="p-3 text-center text-xs text-slate-400">
                        {currentLevel === "user"
                          ? emptyUsersText
                          : currentLevel === "role"
                            ? "No admin roles match the current scope rules."
                            : "No departments found."}
                      </div>
                    ) : (
                      filteredCandidates.map((item) => {
                        const isSelected = selectedAssignees.some(
                          (a) => String(a.id) === String(item.id) && a.type === currentLevel
                        );

                        return (
                          <button
                            key={`${currentLevel}-${item.id}`}
                            type="button"
                            onClick={() =>
                              handleToggleAssigneeItem(activeCond.id, {
                                id: item.id,
                                type: currentLevel,
                                name: item.name,
                                roleOrDept:
                                  currentLevel === "user"
                                    ? (item as any).role || (item as any).department || "Team Member"
                                    : currentLevel === "role"
                                      ? "Role / Permission"
                                      : "Department",
                              })
                            }
                            className={`w-full px-2.5 py-2 text-left text-xs flex items-center justify-between rounded hover:bg-slate-50 transition-colors cursor-pointer ${
                              isSelected ? "bg-blue-50/40 text-blue-900 font-medium" : "text-slate-700"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div
                                className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                                  isSelected
                                    ? "bg-blue-600 border-blue-600 text-white"
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-800">{item.name}</p>
                                {currentLevel === "user" ? (
                                  <p className="text-[11px] text-slate-400 truncate">
                                    {(item as any).role || (item as any).department || "Team Member"}
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-slate-400 truncate">
                                    {(item as any).description || "Department"}
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            );
          })(),
          document.body
        )}
    </div>
  );
}
