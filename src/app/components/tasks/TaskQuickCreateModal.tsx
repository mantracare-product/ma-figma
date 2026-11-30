import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  X,
  Star,
  User,
  Users,
  Calendar,
  Paperclip,
  ListTodo,
  Folder,
  Plus,
  Trash2,
  Check,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { useTeamMembers } from "../../../lib/teamStore";
import { initialClients } from "../../../data/canonicalClients";
import { useProcessStore, DEFAULT_TASK_PROCESSES, Stage } from "../../../lib/useProcessStore";
import { useAuth } from "../../context/AuthContext";
import {
  TaskEntity,
  TaskFileAttachment,
  TaskResponsiblePerson,
  TaskStudioItem,
} from "../../../types/task";

export interface QuickTaskDraft {
  title: string;
  description: string;
  isImportant: boolean;
  assigneeType: "team" | "contact";
  assigneeMemberId: string;
  assigneeContactId: string;
  deadlineDate: string;
  deadlineTime: string;
  workflowId: string;
  checklistItems: Array<{ id: string; text: string; checklistId?: string; checklistTitle?: string }>;
  attachments: TaskFileAttachment[];
}

interface TaskQuickCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateTask: (taskData: Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt">) => void;
  onOpenDetailedForm: (draft: QuickTaskDraft) => void;
  defaultWorkflowId?: string;
  defaultWorkflowName?: string;
  taskStages?: Stage[];
  isAdmin?: boolean;
}

function getDefaultDeadlineDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 5);
  return d.toISOString().split("T")[0];
}

function formatDeadlineDisplay(dateStr: string, timeStr: string): string {
  if (!dateStr) return "No deadline";
  const parsed = new Date(`${dateStr}T${timeStr || "18:30"}:00`);
  if (Number.isNaN(parsed.getTime())) return `${dateStr} ${timeStr}`.trim();
  const datePart = parsed.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
  });
  return `${datePart} ${timeStr || "18:30"}`;
}

export default function TaskQuickCreateModal({
  isOpen,
  onClose,
  onCreateTask,
  onOpenDetailedForm,
  defaultWorkflowId,
  defaultWorkflowName,
  taskStages = [],
  isAdmin = false,
}: TaskQuickCreateModalProps) {
  const { user } = useAuth();
  const { teamMembers: allTeamMembers } = useTeamMembers();
  const { processes } = useProcessStore();

  const teamMembers = useMemo(
    () => allTeamMembers.filter((m) => m.status !== false),
    [allTeamMembers]
  );

  const taskProcesses = useMemo(() => {
    const custom = processes.filter((p) => p.entityType === "task");
    return custom.length > 0 ? custom : DEFAULT_TASK_PROCESSES;
  }, [processes]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isImportant, setIsImportant] = useState(false);
  const [assigneeType, setAssigneeType] = useState<"team" | "contact">("team");
  const [assigneeMemberId, setAssigneeMemberId] = useState("");
  const [assigneeContactId, setAssigneeContactId] = useState("");
  const [assigneeSearch, setAssigneeSearch] = useState("");
  const [deadlineDate, setDeadlineDate] = useState(getDefaultDeadlineDate);
  const [deadlineTime, setDeadlineTime] = useState("18:30");
  const [workflowId, setWorkflowId] = useState(defaultWorkflowId || "");

  const [showAssigneeMenu, setShowAssigneeMenu] = useState(false);
  const [showDeadlinePicker, setShowDeadlinePicker] = useState(false);
  const [showProjectMenu, setShowProjectMenu] = useState(false);
  const [showChecklistBox, setShowChecklistBox] = useState(false);
  const [checklists, setChecklists] = useState<
    Array<{ id: string; title: string; items: Array<{ id: string; text: string }> }>
  >([]);
  const [itemInputs, setItemInputs] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<TaskFileAttachment[]>([]);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const assigneeRef = useRef<HTMLDivElement>(null);
  const deadlineRef = useRef<HTMLDivElement>(null);
  const projectRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle("");
    setDescription("");
    setIsImportant(false);
    const defaultMember =
      teamMembers.find((m) => {
        const emailMatch = user?.email && m.email?.toLowerCase() === user.email.toLowerCase();
        const nameMatch = user?.name && m.name?.toLowerCase() === user.name.toLowerCase();
        return !emailMatch && !nameMatch && !m.name.toLowerCase().includes("alistair");
      }) || teamMembers[1] || teamMembers[0];
    setAssigneeType("team");
    setAssigneeMemberId(defaultMember ? String(defaultMember.id) : "");
    setAssigneeContactId(initialClients[0]?.id || "");
    setAssigneeSearch("");
    setDeadlineDate(getDefaultDeadlineDate());
    setDeadlineTime("18:30");
    setWorkflowId(defaultWorkflowId || taskProcesses[0]?.id || "");
    setShowAssigneeMenu(false);
    setShowDeadlinePicker(false);
    setShowProjectMenu(false);
    setShowChecklistBox(false);
    setChecklists([]);
    setItemInputs({});
    setAttachments([]);
    setTimeout(() => titleInputRef.current?.focus(), 30);
  }, [isOpen, defaultWorkflowId, teamMembers, taskProcesses, user?.email]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (assigneeRef.current && !assigneeRef.current.contains(t)) setShowAssigneeMenu(false);
      if (deadlineRef.current && !deadlineRef.current.contains(t)) setShowDeadlinePicker(false);
      if (projectRef.current && !projectRef.current.contains(t)) setShowProjectMenu(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (!isOpen) return null;

  const selectedMember = teamMembers.find((m) => String(m.id) === String(assigneeMemberId));
  const selectedContact = initialClients.find((c) => c.id === assigneeContactId);
  const selectedAssigneeName =
    assigneeType === "contact"
      ? selectedContact?.name || "Select contact"
      : selectedMember?.name || "Select assignee";
  const selectedProject =
    taskProcesses.find((p) => p.id === workflowId) || taskProcesses[0];

  const filteredMembers = teamMembers.filter((m) =>
    !assigneeSearch.trim() || m.name.toLowerCase().includes(assigneeSearch.toLowerCase())
  );
  const filteredContacts = initialClients.filter((c) =>
    !assigneeSearch.trim() || c.name.toLowerCase().includes(assigneeSearch.toLowerCase())
  );

  const totalChecklistItems = checklists.reduce((sum, c) => sum + c.items.length, 0);

  const handleToggleChecklistBox = () => {
    setShowChecklistBox((prev) => {
      const next = !prev;
      if (next && checklists.length === 0) {
        setChecklists([{ id: `chk-${Date.now()}`, title: "Checklist #1", items: [] }]);
      }
      return next;
    });
  };

  const handleAddChecklist = () => {
    setChecklists((prev) => [
      ...prev,
      { id: `chk-${Date.now()}-${prev.length + 1}`, title: `Checklist #${prev.length + 1}`, items: [] },
    ]);
  };

  const handleAddChecklistItem = (chkId: string) => {
    const text = (itemInputs[chkId] || "").trim();
    if (!text) return;
    setChecklists((prev) =>
      prev.map((c) =>
        c.id === chkId
          ? { ...c, items: [...c.items, { id: `qchk-${Date.now()}-${Math.random()}`, text }] }
          : c
      )
    );
    setItemInputs((prev) => ({ ...prev, [chkId]: "" }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    files.forEach((f, idx) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : URL.createObjectURL(f);
        setAttachments((prev) => [
          ...prev,
          {
            id: `qatt-${Date.now()}-${idx}`,
            name: f.name,
            size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
            url: dataUrl,
            type: f.type || "application/octet-stream",
            uploadedAt: new Date().toISOString(),
          },
        ]);
      };
      reader.readAsDataURL(f);
    });
    e.target.value = "";
  };

  const handleCreate = () => {
    if (!title.trim()) {
      toast.error("Please enter a task name");
      titleInputRef.current?.focus();
      return;
    }

    const responsiblePeople: TaskResponsiblePerson[] =
      assigneeType === "contact"
        ? selectedContact
          ? [
              {
                id: selectedContact.id,
                name: selectedContact.name,
                category: selectedContact.contactType || "Client",
                type: "contact",
              },
            ]
          : []
        : selectedMember
        ? [
            {
              id: String(selectedMember.id),
              name: selectedMember.name,
              role: selectedMember.role || selectedMember.department || "Team Member",
              type: "member",
            },
          ]
        : [];

    const firstStage = selectedProject?.stages?.[0] || taskStages[0];
    const studioItems: TaskStudioItem[] = checklists.flatMap((chk) =>
      chk.items.map((c) => ({
        id: c.id,
        title: c.text,
        description: "",
        checklistId: chk.id,
        checklistTitle: chk.title.trim() || "Checklist",
        isImportant: false,
        order: 0,
      }))
    ).map((item, idx) => ({ ...item, order: idx }));

    const newTaskData: Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt"> = {
      title: title.trim(),
      description: description.trim(),
      creator: {
        id: user?.email || (isAdmin ? "admin-1" : "member-1"),
        name: user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta"),
        role: user?.role || (isAdmin ? "SuperAdmin" : "Physician"),
      },
      status: "pending",
      stageName: firstStage?.name || "Task Created",
      stageId: firstStage?.id || "stage-1",
      workflowId: selectedProject?.id || defaultWorkflowId || "task-proc-1",
      workflowName: selectedProject?.name || defaultWorkflowName || "General Tasks",
      isImportant,
      scopeLevel: isAdmin ? "admin" : assigneeType === "contact" ? "portal" : "client",
      assignee:
        assigneeType === "contact"
          ? selectedContact
            ? {
                scopeLevel: "contact",
                clientId: selectedContact.id,
                clientName: selectedContact.name,
                assigneeName: selectedContact.name,
              }
            : undefined
          : selectedMember
          ? {
              scopeLevel: "org",
              userId: String(selectedMember.id),
              assigneeName: selectedMember.name,
            }
          : undefined,
      responsiblePeople,
      responsibleType: isAdmin ? "org_role" : assigneeType,
      studioItems,
      deadline: deadlineDate ? formatDeadlineDisplay(deadlineDate, deadlineTime) : undefined,
      deadlineDate: deadlineDate || undefined,
      deadlineTime: deadlineTime || undefined,
      checklists: checklists
        .filter((chk) => chk.items.length > 0)
        .map((chk) => ({
          id: chk.id,
          title: chk.title.trim() || "Checklist",
          items: chk.items.map((c) => ({
            id: c.id,
            text: c.text,
            isCompleted: false,
            isImportant: false,
          })),
        })),
      observers: [],
      subtasks: [],
      attachments,
    };

    onCreateTask(newTaskData);
    toast.success(`Task "${title.trim()}" created`);
    onClose();
  };

  const handleOpenDetailed = () => {
    const flattenedItems = checklists.flatMap((chk) =>
      chk.items.map((c) => ({
        id: c.id,
        text: c.text,
        checklistId: chk.id,
        checklistTitle: chk.title.trim() || "Checklist",
      }))
    );
    onOpenDetailedForm({
      title,
      description,
      isImportant,
      assigneeType,
      assigneeMemberId,
      assigneeContactId,
      deadlineDate,
      deadlineTime,
      workflowId: selectedProject?.id || workflowId,
      checklistItems: flattenedItems,
      attachments,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center bg-slate-900/35 backdrop-blur-[1px] p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[600px] bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150"
      >
        {/* Top Row: Task name + Priority Flame + Close */}
        <div className="flex items-center gap-3">
          <input
            ref={titleInputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleCreate();
              }
            }}
            placeholder="Task name"
            className="flex-1 text-xl font-semibold text-slate-900 placeholder:text-slate-400 bg-transparent border-0 outline-none"
          />
          <button
            type="button"
            onClick={() => setIsImportant((v) => !v)}
            title={isImportant ? "High priority enabled" : "Mark as high priority"}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isImportant
                ? "text-amber-500 bg-amber-50"
                : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Star className={`w-4 h-4 ${isImportant ? "fill-amber-400 text-amber-500" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Description */}
        <div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
            className="w-full text-sm text-slate-700 placeholder:text-slate-400 bg-transparent border-0 outline-none resize-none"
          />
        </div>

        {/* Assignee & Deadline */}
        <div className="space-y-2.5 pt-1">
          {/* Assignee */}
          <div className="flex items-center gap-4 relative" ref={assigneeRef}>
            <span className="text-xs font-medium text-slate-500 w-24 shrink-0">
              Assignee:
            </span>
            <button
              type="button"
              onClick={() => {
                setAssigneeSearch("");
                setShowAssigneeMenu((v) => !v);
              }}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 hover:text-[#1456f0] transition-colors cursor-pointer"
            >
              <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                {assigneeType === "contact" ? (
                  <Users className="w-3.5 h-3.5" />
                ) : (
                  <User className="w-3.5 h-3.5" />
                )}
              </span>
              <span>{selectedAssigneeName}</span>
            </button>

            {showAssigneeMenu && (
              <div className="absolute left-28 top-full mt-1.5 w-72 bg-white border border-slate-200 rounded-xl shadow-xl p-2 z-30 space-y-2">
                {/* Team Member / Contact Toggle */}
                <div className="grid grid-cols-2 p-0.5 rounded-lg bg-slate-100 border border-slate-200/80 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setAssigneeType("team");
                      setAssigneeSearch("");
                    }}
                    className={`py-1.5 rounded-md transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      assigneeType === "team"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Team Member</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssigneeType("contact");
                      setAssigneeSearch("");
                    }}
                    className={`py-1.5 rounded-md transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      assigneeType === "contact"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Contact</span>
                  </button>
                </div>

                {/* Search */}
                <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 bg-slate-50/60">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={assigneeSearch}
                    onChange={(e) => setAssigneeSearch(e.target.value)}
                    placeholder={
                      assigneeType === "contact"
                        ? "Search contacts..."
                        : "Search team members..."
                    }
                    className="w-full text-xs bg-transparent border-0 outline-none text-slate-800 placeholder:text-slate-400"
                  />
                </div>

                {/* Options List */}
                <div className="max-h-48 overflow-y-auto space-y-0.5">
                  {assigneeType === "team" ? (
                    filteredMembers.length === 0 ? (
                      <div className="px-2.5 py-2 text-xs text-slate-400 text-center">
                        No matching team members
                      </div>
                    ) : (
                      filteredMembers.map((m) => {
                        const active = String(m.id) === String(assigneeMemberId);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setAssigneeType("team");
                              setAssigneeMemberId(String(m.id));
                              setShowAssigneeMenu(false);
                            }}
                            className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer ${
                              active
                                ? "bg-blue-50 text-[#1456f0] font-semibold"
                                : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <span className="truncate">{m.name}</span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })
                    )
                  ) : filteredContacts.length === 0 ? (
                    <div className="px-2.5 py-2 text-xs text-slate-400 text-center">
                      No matching contacts
                    </div>
                  ) : (
                    filteredContacts.map((c) => {
                      const active = c.id === assigneeContactId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setAssigneeType("contact");
                            setAssigneeContactId(c.id);
                            setShowAssigneeMenu(false);
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer ${
                            active
                              ? "bg-blue-50 text-[#1456f0] font-semibold"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate">{c.name}</span>
                            {c.contactType && (
                              <span className="block text-[10px] text-slate-400 font-normal">
                                {c.contactType}
                              </span>
                            )}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Deadline */}
          <div className="flex items-center gap-4 relative" ref={deadlineRef}>
            <span className="text-xs font-medium text-slate-500 w-24 shrink-0">
              Deadline:
            </span>
            <button
              type="button"
              onClick={() => setShowDeadlinePicker((v) => !v)}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 hover:text-[#1456f0] transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#1456f0] shrink-0" />
              <span>{formatDeadlineDisplay(deadlineDate, deadlineTime)}</span>
            </button>

            {showDeadlinePicker && (
              <div className="absolute left-28 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl p-3 z-30 flex items-center gap-2">
                <input
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  className="h-8 px-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800"
                />
                <input
                  type="time"
                  value={deadlineTime}
                  onChange={(e) => setDeadlineTime(e.target.value)}
                  className="h-8 px-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800"
                />
                <button
                  type="button"
                  onClick={() => setShowDeadlinePicker(false)}
                  className="h-8 px-2.5 rounded-lg bg-[#1456f0] text-white text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-slate-100 pt-3 space-y-3">
          {/* Quick Pills: Files, Checklists, Project */}
          <div className="flex items-center flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                attachments.length > 0
                  ? "border-blue-200 bg-blue-50/70 text-[#1456f0]"
                  : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
              }`}
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span>Files{attachments.length > 0 ? ` (${attachments.length})` : ""}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleChecklistBox}
              className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                showChecklistBox || totalChecklistItems > 0
                  ? "border-blue-200 bg-blue-50/70 text-[#1456f0]"
                  : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
              }`}
            >
              <ListTodo className="w-3.5 h-3.5" />
              <span>
                Checklists{totalChecklistItems > 0 ? ` (${totalChecklistItems})` : ""}
              </span>
            </button>

            <div className="relative" ref={projectRef}>
              <button
                type="button"
                onClick={() => setShowProjectMenu((v) => !v)}
                className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  selectedProject
                    ? "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                }`}
              >
                <Folder className="w-3.5 h-3.5 text-slate-500" />
                <span>{selectedProject?.name || "Project"}</span>
              </button>

              {showProjectMenu && (
                <div className="absolute left-0 bottom-full mb-1.5 w-60 max-h-52 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl p-1 z-30">
                  {taskProcesses.map((proc) => {
                    const active = proc.id === workflowId;
                    return (
                      <button
                        key={proc.id}
                        type="button"
                        onClick={() => {
                          setWorkflowId(proc.id);
                          setShowProjectMenu(false);
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer ${
                          active
                            ? "bg-blue-50 text-[#1456f0] font-semibold"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="truncate">{proc.name}</span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Attached Files Chips */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-slate-700"
                >
                  <span className="truncate max-w-[180px]">{att.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                    }
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Inline Multi-Checklist Builder */}
          {showChecklistBox && (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1.5 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/80 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400">
              {checklists.map((chk) => (
                <div
                  key={chk.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <ListTodo className="w-3.5 h-3.5 text-[#1456f0] shrink-0" />
                      <input
                        type="text"
                        value={chk.title}
                        onChange={(e) =>
                          setChecklists((prev) =>
                            prev.map((c) => (c.id === chk.id ? { ...c, title: e.target.value } : c))
                          )
                        }
                        placeholder="Checklist name"
                        className="flex-1 min-w-0 text-xs font-semibold text-slate-800 bg-transparent border-b border-transparent focus:border-[#1456f0] outline-none py-0.5"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setChecklists((prev) => prev.filter((c) => c.id !== chk.id))
                      }
                      className="text-slate-400 hover:text-red-500 p-1 rounded cursor-pointer"
                      title="Delete checklist"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {chk.items.length > 0 && (
                    <div className="space-y-1">
                      {chk.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 text-xs text-slate-700"
                        >
                          <span className="truncate">{item.text}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setChecklists((prev) =>
                                prev.map((c) =>
                                  c.id === chk.id
                                    ? { ...c, items: c.items.filter((it) => it.id !== item.id) }
                                    : c
                                )
                              )
                            }
                            className="text-slate-400 hover:text-red-500 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={itemInputs[chk.id] || ""}
                      onChange={(e) =>
                        setItemInputs((prev) => ({ ...prev, [chk.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddChecklistItem(chk.id);
                        }
                      }}
                      placeholder="Add item..."
                      className="flex-1 h-8 px-2.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 outline-none focus:border-[#1456f0]"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddChecklistItem(chk.id)}
                      className="h-8 px-2.5 rounded-lg bg-[#1456f0] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddChecklist}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1456f0] hover:text-blue-700 px-1 py-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add checklist</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreate}
              className="px-5 py-2 rounded-lg bg-[#1456f0] hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              Create
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenDetailed}
            className="text-xs font-medium text-slate-500 hover:text-[#1456f0] transition-colors cursor-pointer"
          >
            Advance settings
          </button>
        </div>
      </div>
    </div>
  );
}
