import React, { useEffect, useMemo, useState } from "react";
import DrawerShell from "../ui/DrawerShell";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  CompanionEntityRule,
  CompanionGeneralSettings,
  CompanionResponsibleEntity,
} from "../../../lib/companionWidgetStore";
import { getStoredProcesses } from "../../../lib/useProcessStore";
import { getStoredTeamMembers, cleanLegacyMembers } from "../../../lib/teamStore";
import { useConversations } from "../../../lib/useConversations";

interface CompanionGeneralSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: CompanionGeneralSettings;
  onSave: (next: CompanionGeneralSettings) => void;
}

const ENTITY_OPTIONS: Array<{ value: CompanionResponsibleEntity; label: string }> = [
  { value: "process", label: "Process / Pipeline" },
  { value: "client", label: "Contact / Client" },
  { value: "appointment", label: "Appointment" },
  { value: "task", label: "Task" },
  { value: "invoice", label: "Invoice" },
  { value: "insurance", label: "Insurance" },
  { value: "claim", label: "Claim" },
];

const CONTACT_CATEGORIES = ["All Categories", "Patient", "Lead", "VIP", "Corporate"];

export default function CompanionGeneralSettingsDrawer({
  isOpen,
  onClose,
  settings,
  onSave,
}: CompanionGeneralSettingsDrawerProps) {
  const processes = useMemo(() => getStoredProcesses(), [isOpen]);
  const teamMembers = useMemo(
    () => cleanLegacyMembers(getStoredTeamMembers()).filter((m) => m && m.name && m.status !== false),
    [isOpen]
  );
  const { conversations } = useConversations();

  const [openSection, setOpenSection] = useState<number | null>(1);
  const [autoCreateOneOnOneRoom, setAutoCreateOneOnOneRoom] = useState(
    settings.autoCreateOneOnOneRoom
  );
  const [entityRules, setEntityRules] = useState<CompanionEntityRule[]>(
    settings.entityRules || []
  );
  const [autoJoinGroupIds, setAutoJoinGroupIds] = useState<string[]>(
    settings.autoJoinGroupIds || []
  );

  useEffect(() => {
    if (!isOpen) return;
    setOpenSection(1);
    setAutoCreateOneOnOneRoom(settings.autoCreateOneOnOneRoom);
    setEntityRules(
      settings.entityRules?.length
        ? settings.entityRules
        : [
            {
              id: `rule-${Date.now()}`,
              entity: "process",
              pipelineId: processes[0]?.id || "1",
              stageId: "all",
              responsibleMemberId: "any",
            },
          ]
    );
    setAutoJoinGroupIds(settings.autoJoinGroupIds || []);
  }, [isOpen, settings, processes]);

  const selectedResponsibleIds = useMemo(() => {
    const ids = entityRules
      .map((r) => r.responsibleMemberId)
      .filter((id): id is string => Boolean(id && id !== "any"));
    return Array.from(new Set(ids));
  }, [entityRules]);

  const adminGroups = useMemo(() => {
    const allGroups = conversations.filter((c) => c.isGroup && c.groupConfig);
    if (selectedResponsibleIds.length === 0) {
      return allGroups.filter(
        (g) =>
          Boolean(g.groupConfig?.ownerId) ||
          (g.groupConfig?.moderatorIds?.length || 0) > 0
      );
    }
    return allGroups.filter((g) =>
      selectedResponsibleIds.some(
        (uid) =>
          g.groupConfig?.ownerId === uid ||
          g.groupConfig?.moderatorIds?.includes(uid)
      )
    );
  }, [conversations, selectedResponsibleIds]);

  const handleToggleSection = (sec: number) => {
    setOpenSection((prev) => (prev === sec ? null : sec));
  };

  const handleAddRule = () => {
    setEntityRules((prev) => [
      ...prev,
      {
        id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        entity: "process",
        pipelineId: processes[0]?.id || "1",
        stageId: "all",
        contactCategory: "All Categories",
        responsibleMemberId: "any",
      },
    ]);
  };

  const handleUpdateRule = (id: string, patch: Partial<CompanionEntityRule>) => {
    setEntityRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
  };

  const handleRemoveRule = (id: string) => {
    setEntityRules((prev) => prev.filter((r) => r.id !== id));
  };

  const handleToggleGroup = (groupId: string) => {
    setAutoJoinGroupIds((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  };

  const handleSave = () => {
    onSave({
      autoCreateOneOnOneRoom,
      entityRules,
      autoJoinGroupIds,
    });
    toast.success("My Chats general settings saved");
    onClose();
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="My Chats General Settings"
      subtitle="Configure automatic 1-on-1 chat room creation and group entry based on responsible assignment"
      icon={<Settings className="w-4 h-4" />}
      width="max-w-2xl"
      bodyClassName="p-6 space-y-3"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg text-fg-secondary hover:bg-surface-muted border border-line cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 text-xs font-bold rounded-lg bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Save Settings
          </button>
        </div>
      }
    >
      {/* ── SECTION 1: AUTO-CREATE CHAT ROOM ── */}
      <div
        className={`border rounded-lg bg-surface transition-colors ${
          openSection === 1 ? "border-line-strong shadow-2xs" : "border-line"
        }`}
      >
        <button
          type="button"
          onClick={() => handleToggleSection(1)}
          className={`w-full flex items-center justify-between p-4 transition-colors text-left cursor-pointer ${
            openSection === 1
              ? "rounded-t-lg bg-surface-subtle/70 border-b border-line"
              : "rounded-lg bg-surface hover:bg-surface-subtle/80"
          }`}
        >
          <span className="text-sm font-bold text-fg">
            1. Auto-Create 1-on-1 Chat Room
          </span>
          <div className="flex items-center gap-2">
            {autoCreateOneOnOneRoom && (
              <Check className="w-4 h-4 text-success-fg-600" />
            )}
            {openSection === 1 ? (
              <ChevronUp className="w-4 h-4 text-fg-subtle" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fg-subtle" />
            )}
          </div>
        </button>

        {openSection === 1 && (
          <div className="px-4 py-4 border-t border-line-subtle">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="block text-xs font-bold text-fg">
                  Auto-create chat room when responsible is assigned
                </span>
                <span className="block text-[11px] text-fg-muted mt-0.5">
                  Automatically create a 1-on-1 My Chats room between the client and the assigned team member.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoCreateOneOnOneRoom}
                onClick={() => setAutoCreateOneOnOneRoom((v) => !v)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  autoCreateOneOnOneRoom ? "bg-primary-600" : "bg-surface-strong"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                    autoCreateOneOnOneRoom ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── SECTION 2: RESPONSIBLE ENTITY RULES (ONLY WHEN AUTO-CREATE IS ON) ── */}
      {autoCreateOneOnOneRoom && (
        <div
          className={`border rounded-lg bg-surface transition-colors ${
            openSection === 2 ? "border-line-strong shadow-2xs" : "border-line"
          }`}
        >
          <button
            type="button"
            onClick={() => handleToggleSection(2)}
            className={`w-full flex items-center justify-between p-4 transition-colors text-left cursor-pointer ${
              openSection === 2
                ? "rounded-t-lg bg-surface-subtle/70 border-b border-line"
                : "rounded-lg bg-surface hover:bg-surface-subtle/80"
            }`}
          >
            <span className="text-sm font-bold text-fg">
              2. Chat Room Creation Rules ({entityRules.length})
            </span>
            <div className="flex items-center gap-2">
              {entityRules.length > 0 && (
                <Check className="w-4 h-4 text-success-fg-600" />
              )}
              {openSection === 2 ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {openSection === 2 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3">
              <p className="text-[11px] text-fg-muted">
                Choose the entities, pipelines, stages, or contact categories where assigning a responsible team member triggers a 1-on-1 chat room.
              </p>

              {entityRules.map((rule, idx) => {
                const selectedProc = processes.find((p) => p.id === rule.pipelineId);
                const stages = selectedProc?.stages || [];

                return (
                  <div
                    key={rule.id}
                    className="p-3.5 rounded-xl border border-line bg-surface-subtle/40 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                        Rule {idx + 1}
                      </span>
                      {entityRules.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRule(rule.id)}
                          className="p-1 text-fg-subtle hover:text-danger-fg-600 rounded-md cursor-pointer"
                          title="Remove rule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Entity */}
                      <div>
                        <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                          Entity
                        </label>
                        <Select
                          value={rule.entity}
                          onValueChange={(val) =>
                            handleUpdateRule(rule.id, {
                              entity: val as CompanionResponsibleEntity,
                            })
                          }
                        >
                          <SelectTrigger className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="z-[700]">
                            {ENTITY_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Responsible Team Member */}
                      <div>
                        <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                          Responsible Team Member
                        </label>
                        <Select
                          value={rule.responsibleMemberId || "any"}
                          onValueChange={(val) =>
                            handleUpdateRule(rule.id, {
                              responsibleMemberId: val,
                            })
                          }
                        >
                          <SelectTrigger className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="z-[700]">
                            <SelectItem value="any">Any Assigned Responsible</SelectItem>
                            {teamMembers.map((m) => (
                              <SelectItem key={m.id} value={String(m.id)}>
                                {m.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Process -> Pipeline & Stage */}
                      {rule.entity === "process" && (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                              Pipeline
                            </label>
                            <Select
                              value={rule.pipelineId || processes[0]?.id || "1"}
                              onValueChange={(val) =>
                                handleUpdateRule(rule.id, {
                                  pipelineId: val,
                                  stageId: "all",
                                })
                              }
                            >
                              <SelectTrigger className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="z-[700]">
                                {processes.map((proc) => (
                                  <SelectItem key={proc.id} value={proc.id}>
                                    {proc.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                              Stage
                            </label>
                            <Select
                              value={rule.stageId || "all"}
                              onValueChange={(val) =>
                                handleUpdateRule(rule.id, { stageId: val })
                              }
                            >
                              <SelectTrigger className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="z-[700]">
                                <SelectItem value="all">Any Stage</SelectItem>
                                {stages.map((st: any) => (
                                  <SelectItem key={st.id} value={st.id}>
                                    {st.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </>
                      )}

                      {/* Contact -> Category */}
                      {rule.entity === "client" && (
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                            Contact Category
                          </label>
                          <Select
                            value={rule.contactCategory || "All Categories"}
                            onValueChange={(val) =>
                              handleUpdateRule(rule.id, { contactCategory: val })
                            }
                          >
                            <SelectTrigger className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="z-[700]">
                              {CONTACT_CATEGORIES.map((cat) => (
                                <SelectItem key={cat} value={cat}>
                                  {cat}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleAddRule}
                  className="px-3.5 py-2 rounded-lg bg-surface-muted hover:bg-surface-strong/70 border border-line text-xs font-semibold text-fg-secondary flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Condition
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── SECTION 3: AUTOMATIC GROUP ENTRY (ADMIN GROUPS) ── */}
      {autoCreateOneOnOneRoom && (
        <div
          className={`border rounded-lg bg-surface transition-colors ${
            openSection === 3 ? "border-line-strong shadow-2xs" : "border-line"
          }`}
        >
          <button
            type="button"
            onClick={() => handleToggleSection(3)}
            className={`w-full flex items-center justify-between p-4 transition-colors text-left cursor-pointer ${
              openSection === 3
                ? "rounded-t-lg bg-surface-subtle/70 border-b border-line"
                : "rounded-lg bg-surface hover:bg-surface-subtle/80"
            }`}
          >
            <span className="text-sm font-bold text-fg">
              3. Automatic Group Entry
            </span>
            <div className="flex items-center gap-2">
              {autoJoinGroupIds.length > 0 && (
                <Check className="w-4 h-4 text-success-fg-600" />
              )}
              {openSection === 3 ? (
                <ChevronUp className="w-4 h-4 text-fg-subtle" />
              ) : (
                <ChevronDown className="w-4 h-4 text-fg-subtle" />
              )}
            </div>
          </button>

          {openSection === 3 && (
            <div className="px-4 py-4 border-t border-line-subtle space-y-3">
              <p className="text-[11px] text-fg-muted">
                Chat groups where the selected responsible team member is an admin. Toggle automatic entry to add the client to those groups when their 1-on-1 room is created.
              </p>

              {adminGroups.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-line text-center text-xs text-fg-muted">
                  No chat groups found where the selected responsible team member is an admin.
                </div>
              ) : (
                <div className="space-y-2">
                  {adminGroups.map((group) => {
                    const enabled = autoJoinGroupIds.includes(group.id);
                    return (
                      <div
                        key={group.id}
                        className="p-3 rounded-xl border border-line bg-surface flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-surface-muted flex items-center justify-center shrink-0">
                            <Users className="w-4 h-4 text-fg-secondary" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-fg truncate">
                                {group.contactName}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-brand-fg bg-primary-50 px-1.5 py-0.5 rounded-md shrink-0">
                                <ShieldCheck className="w-2.5 h-2.5" />
                                Admin
                              </span>
                            </div>
                            <span className="text-[11px] text-fg-muted block truncate">
                              {group.groupConfig?.memberIds?.length || 0} members
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          onClick={() => handleToggleGroup(group.id)}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                            enabled ? "bg-primary-600" : "bg-surface-strong"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                              enabled ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </DrawerShell>
  );
}
