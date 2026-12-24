import TaskFormsPicker from "./TaskFormsPicker";
import { getStoredForms } from "../../../data/forms";
import type { TaskAttachedForm } from "../../../types/task";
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
  Settings,
  MoreVertical,
  Clock,
  FileText,
  Video,
  Image as ImageIcon,
  Link as LinkIcon,
  BookmarkPlus,
  Save,
  ChevronDown,
  FileCode,
  LayoutTemplate,
} from "lucide-react";
import { toast } from "sonner";
import { useTeamMembers } from "../../../lib/teamStore";
import { initialClients } from "../../../data/canonicalClients";
import { getStoredClientsForOrg } from "../../../lib/clientsStore";
import { useProcessStore, DEFAULT_TASK_PROCESSES, Stage } from "../../../lib/useProcessStore";
import { useResources } from "../../../lib/resourcesStore";
import { useTaskTemplates } from "../../../lib/taskTemplatesStore";
import { useAuth } from "../../context/AuthContext";
import {
  TaskEntity,
  TaskFileAttachment,
  TaskResponsiblePerson,
  TaskStudioItem,
  TaskStudioItemResource,
  TaskStudioResourceType,
  TaskDeadlineSettings,
  TaskTemplate,
} from "../../../types/task";
import {
  TaskAssigneePicker,
  AssigneePickerMode,
  getMembersForDepartment,
} from "./TaskAssigneePicker";

export interface QuickTaskDraft {
  title: string;
  description: string;
  isImportant: boolean;
  assigneeType: "team" | "contact";
  assigneeMemberId: string;
  assigneeMemberIds?: string[];
  assigneeContactId: string;
  assigneeContactIds?: string[];
  deadlineDate: string;
  deadlineTime: string;
  deadlineSettings?: TaskDeadlineSettings;
  workflowId: string;
  checklistItems: Array<{
    id: string;
    text: string;
    description?: string;
    resource?: TaskStudioItemResource;
    checklistId?: string;
    checklistTitle?: string;
  }>;
  attachments: TaskFileAttachment[];
  attachedForms?: TaskAttachedForm[];
}

interface TaskQuickCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateTask: (taskData: Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt">) => void;
  onSaveAsTemplate?: (templateData: Omit<TaskTemplate, "id" | "createdAt" | "updatedAt">) => void;
  initialTemplate?: TaskTemplate | null;
  onOpenDetailedForm: (draft: QuickTaskDraft) => void;
  defaultWorkflowId?: string;
  defaultWorkflowName?: string;
  taskStages?: Stage[];
  isAdmin?: boolean;
  defaultAssigneeContactId?: string;
}

function getDeadlineHoursRemaining(dateStr: string, timeStr: string): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T${timeStr || "18:30"}:00`);
  if (Number.isNaN(target.getTime())) return null;
  const diffHours = (target.getTime() - Date.now()) / (1000 * 60 * 60);
  return Math.max(1, Math.round(diffHours));
}

function convertDurationToHours(value: number, unit: "hour" | "day" | "week"): number {
  if (unit === "hour") return value;
  if (unit === "day") return value * 24;
  return value * 24 * 7;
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
  onSaveAsTemplate,
  initialTemplate,
  onOpenDetailedForm,
  defaultWorkflowId,
  defaultWorkflowName,
  taskStages = [],
  isAdmin = false,
  defaultAssigneeContactId,
}: TaskQuickCreateModalProps) {
  const { user } = useAuth();
  const { teamMembers: allTeamMembers } = useTeamMembers();
  const { processes } = useProcessStore();
  const { resources: allLibraryResources } = useResources();
  // Mantra Pages are readers, not attachable files: keep them out of task attachments
  const libraryResources = useMemo(() => allLibraryResources.filter((r): r is typeof r & { type: Exclude<typeof r.type, "page"> } => r.type !== "page"), [allLibraryResources]);
  const { templates: taskTemplates } = useTaskTemplates();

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
  const [assigneeMode, setAssigneeMode] = useState<AssigneePickerMode>("user");
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [assigneeMemberIds, setAssigneeMemberIds] = useState<string[]>([]);
  const [assigneeContactIds, setAssigneeContactIds] = useState<string[]>([]);
  const [assigneeSearch, setAssigneeSearch] = useState("");
  const [deadlineDate, setDeadlineDate] = useState(getDefaultDeadlineDate);
  const [deadlineTime, setDeadlineTime] = useState("18:30");
  const [workflowId, setWorkflowId] = useState(defaultWorkflowId || "");

  // Deadline preferences + Time planning
  const [deadlineSettings, setDeadlineSettings] = useState<TaskDeadlineSettings>({
    useDefaultDeadline: true,
    defaultDeadlineValue: 5,
    defaultDeadlineUnit: "days",
    assigneeCanChangeDeadline: true,
    askReasonForChange: false,
    skipOffDay: true,
    timePlanningEnabled: false,
    timeTakenValue: 2,
    timeTakenUnit: "hour",
  });

  const [showAssigneeMenu, setShowAssigneeMenu] = useState(false);
  const [showDeadlinePicker, setShowDeadlinePicker] = useState(false);
  const [showDeadlineSettings, setShowDeadlineSettings] = useState(false);
  const [showProjectMenu, setShowProjectMenu] = useState(false);
  const [showResourcesMenu, setShowResourcesMenu] = useState(false);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [showChecklistBox, setShowChecklistBox] = useState(false);
  const [attachedForms, setAttachedForms] = useState<TaskAttachedForm[]>([]);
  const [openItemMenuId, setOpenItemMenuId] = useState<string | null>(null);
  const [openDraftItemMenuChkId, setOpenDraftItemMenuChkId] = useState<string | null>(null);
  const [draftItemOptions, setDraftItemOptions] = useState<
    Record<
      string,
      {
        enabledSections: string[];
        description: string;
        html: string;
        resource?: TaskStudioItemResource;
      }
    >
  >({});
  const [itemEnabledSections, setItemEnabledSections] = useState<Record<string, string[]>>({});
  const [checklists, setChecklists] = useState<
    Array<{
      id: string;
      title: string;
      items: Array<{
        id: string;
        text: string;
        description?: string;
        html?: string;
        resource?: TaskStudioItemResource;
      }>;
    }>
  >([]);
  const [itemInputs, setItemInputs] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<TaskFileAttachment[]>([]);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemFileInputRef = useRef<HTMLInputElement>(null);
  const [pendingItemFileTarget, setPendingItemFileTarget] = useState<{ chkId: string; itemId: string } | null>(null);
  const assigneeRef = useRef<HTMLDivElement>(null);
  const deadlineRef = useRef<HTMLDivElement>(null);
  const projectRef = useRef<HTMLDivElement>(null);
  const resourcesRef = useRef<HTMLDivElement>(null);
  const templateRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTemplate) {
      setTitle(initialTemplate.title || "");
      setDescription(initialTemplate.description || "");
      setIsImportant(Boolean(initialTemplate.isImportant));
      setWorkflowId(initialTemplate.categoryId || defaultWorkflowId || taskProcesses[0]?.id || "");
      setChecklists(
        (initialTemplate.checklists || []).map((c) => ({
          id: c.id || `chk-${Date.now()}-${Math.random()}`,
          title: c.title,
          items: (c.items || []).map((it) => ({
            id: it.id || `qchk-${Date.now()}-${Math.random()}`,
            text: it.text,
            description: it.description,
            resource: it.resource,
          })),
        }))
      );
      setShowChecklistBox((initialTemplate.checklists || []).length > 0);
      setAttachments(initialTemplate.attachments || []);
      setAttachedForms(initialTemplate.attachedForms || []);
      if (initialTemplate.deadlineSettings) {
        setDeadlineSettings(initialTemplate.deadlineSettings);
      }
    } else {
      setTitle("");
      setDescription("");
      setIsImportant(false);
      setWorkflowId(defaultWorkflowId || taskProcesses[0]?.id || "");
      setShowChecklistBox(false);
      setChecklists([]);
      setAttachments([]);
      setAttachedForms([]);
      setDeadlineSettings({
        useDefaultDeadline: true,
        defaultDeadlineValue: 5,
        defaultDeadlineUnit: "days",
        assigneeCanChangeDeadline: true,
        askReasonForChange: false,
        skipOffDay: true,
        timePlanningEnabled: false,
        timeTakenValue: 2,
        timeTakenUnit: "hour",
      });
    }

    const defaultMember =
      teamMembers.find((m) => {
        const emailMatch = user?.email && m.email?.toLowerCase() === user.email.toLowerCase();
        const nameMatch = user?.name && m.name?.toLowerCase() === user.name.toLowerCase();
        return !emailMatch && !nameMatch && !m.name.toLowerCase().includes("alistair");
      }) || teamMembers[1] || teamMembers[0];
    if (defaultAssigneeContactId && !initialTemplate) {
      setAssigneeType("contact");
      setAssigneeMode("contact");
      setSelectedDepartment("");
      setAssigneeMemberIds([]);
      setAssigneeContactIds([defaultAssigneeContactId]);
    } else {
      setAssigneeType("team");
      setAssigneeMode("user");
      setSelectedDepartment("");
      setAssigneeMemberIds(initialTemplate ? [] : defaultMember ? [String(defaultMember.id)] : []);
      setAssigneeContactIds(initialTemplate ? [] : initialClients[0]?.id ? [initialClients[0].id] : []);
    }
    setAssigneeSearch("");
    setDeadlineDate(getDefaultDeadlineDate());
    setDeadlineTime("18:30");
    setShowAssigneeMenu(false);
    setShowDeadlinePicker(false);
    setShowDeadlineSettings(false);
    setShowProjectMenu(false);
    setShowResourcesMenu(false);
    setShowTemplateMenu(false);
    setOpenItemMenuId(null);
    setOpenDraftItemMenuChkId(null);
    setDraftItemOptions({});
    setItemEnabledSections({});
    setItemInputs({});
    setTimeout(() => titleInputRef.current?.focus(), 30);
  }, [isOpen, initialTemplate, defaultWorkflowId, teamMembers, taskProcesses, user?.email]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (assigneeRef.current && !assigneeRef.current.contains(t)) setShowAssigneeMenu(false);
      if (deadlineRef.current && !deadlineRef.current.contains(t)) {
        setShowDeadlinePicker(false);
        setShowDeadlineSettings(false);
      }
      if (projectRef.current && !projectRef.current.contains(t)) setShowProjectMenu(false);
      if (resourcesRef.current && !resourcesRef.current.contains(t)) setShowResourcesMenu(false);
      if (templateRef.current && !templateRef.current.contains(t)) setShowTemplateMenu(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (!isOpen) return null;

  const activeOrgId =
    (typeof window !== "undefined" ? localStorage.getItem("mantra_active_org_id_v1") : null) || "demo";
  const storedOrgClients = getStoredClientsForOrg(activeOrgId);
  const seenContactIds = new Set<string>();
  const allContacts = [...storedOrgClients, ...initialClients].filter((c) => {
    const cid = String(c.id);
    if (seenContactIds.has(cid)) return false;
    seenContactIds.add(cid);
    return true;
  });
  const selectedMembers = teamMembers.filter((m) => assigneeMemberIds.includes(String(m.id)));
  const selectedContacts = allContacts.filter((c) => assigneeContactIds.includes(String(c.id)));
  const departmentMembers = selectedDepartment
    ? getMembersForDepartment(teamMembers, selectedDepartment)
    : [];
  const selectedAssigneeName =
    assigneeMode === "contact"
      ? selectedContacts.length === 0
        ? "Select contact"
        : selectedContacts.length === 1
        ? selectedContacts[0].name
        : `${selectedContacts[0].name} +${selectedContacts.length - 1}`
      : assigneeMode === "department"
      ? selectedDepartment
        ? `${selectedDepartment} (${departmentMembers.length})`
        : "Select department"
      : selectedMembers.length === 0
      ? "Select assignee"
      : selectedMembers.length === 1
      ? selectedMembers[0].name
      : `${selectedMembers[0].name} +${selectedMembers.length - 1}`;

  const applyTemplateToModal = (tpl: TaskTemplate) => {
    setTitle(tpl.title || "");
    setDescription(tpl.description || "");
    setIsImportant(Boolean(tpl.isImportant));
    if (tpl.categoryId) setWorkflowId(tpl.categoryId);
    if (tpl.checklists && tpl.checklists.length > 0) {
      setChecklists(
        tpl.checklists.map((c) => ({
          id: c.id || `chk-${Date.now()}-${Math.random()}`,
          title: c.title,
          items: (c.items || []).map((it) => ({
            id: it.id || `qchk-${Date.now()}-${Math.random()}`,
            text: it.text,
            description: it.description,
            resource: it.resource,
          })),
        }))
      );
      setShowChecklistBox(true);
    } else {
      setChecklists([]);
    }
    setAttachments(tpl.attachments || []);
    if (tpl.deadlineSettings) {
      setDeadlineSettings(tpl.deadlineSettings);
    }
    setShowTemplateMenu(false);
    toast.success(`Applied template "${tpl.title}"`);
  };
  const selectedProject =
    taskProcesses.find((p) => p.id === workflowId) || taskProcesses[0];
  const selectedCategoryLabel =
    selectedProject?.name === "Task Workflow" ? "General Tasks" : selectedProject?.name || "Choose Category";

  // Time planning validation against deadline
  const deadlineHoursRemaining = getDeadlineHoursRemaining(deadlineDate, deadlineTime);
  const plannedHours = deadlineSettings.timePlanningEnabled
    ? convertDurationToHours(
        deadlineSettings.timeTakenValue || 0,
        deadlineSettings.timeTakenUnit || "hour"
      )
    : 0;
  const isTimePlanningExceedingDeadline =
    Boolean(deadlineSettings.timePlanningEnabled) &&
    deadlineHoursRemaining !== null &&
    plannedHours > deadlineHoursRemaining;

  const filteredMembers = teamMembers.filter((m) =>
    !assigneeSearch.trim() || m.name.toLowerCase().includes(assigneeSearch.toLowerCase())
  );
  const filteredContacts = allContacts.filter((c) =>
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
    const draftCfg = draftItemOptions[chkId];
    const newItemId = `qchk-${Date.now()}-${Math.random()}`;
    const enabled = draftCfg?.enabledSections || [];
    const resourceVal =
      enabled.includes("html") && draftCfg?.html
        ? { type: "html" as const, source: "url" as const, value: draftCfg.html, name: "HTML Block" }
        : draftCfg?.resource;

    setChecklists((prev) =>
      prev.map((c) =>
        c.id === chkId
          ? {
              ...c,
              items: [
                ...c.items,
                {
                  id: newItemId,
                  text,
                  description: enabled.includes("description") ? draftCfg?.description || "" : undefined,
                  html: enabled.includes("html") ? draftCfg?.html || "" : undefined,
                  resource: resourceVal,
                },
              ],
            }
          : c
      )
    );
    if (enabled.length > 0) {
      setItemEnabledSections((prev) => ({ ...prev, [newItemId]: enabled }));
    }
    setItemInputs((prev) => ({ ...prev, [chkId]: "" }));
    setDraftItemOptions((prev) => {
      const copy = { ...prev };
      delete copy[chkId];
      return copy;
    });
    setOpenDraftItemMenuChkId(null);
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

  const handleItemFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !pendingItemFileTarget) return;
    const { chkId, itemId } = pendingItemFileTarget;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : URL.createObjectURL(f);
      const rType: TaskStudioResourceType = f.type.startsWith("video/")
        ? "video"
        : f.type.startsWith("image/")
          ? "image"
          : "file";
      const resObj: TaskStudioItemResource = {
        type: rType,
        source: "upload",
        value: dataUrl,
        name: f.name,
        size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
        mimeType: f.type || "application/octet-stream",
      };
      if (itemId === "__DRAFT__") {
        setDraftItemOptions((prev) => ({
          ...prev,
          [chkId]: {
            enabledSections: prev[chkId]?.enabledSections || [rType],
            description: prev[chkId]?.description || "",
            html: prev[chkId]?.html || "",
            resource: resObj,
          },
        }));
      } else {
        setChecklists((prev) =>
          prev.map((c) =>
            c.id === chkId
              ? {
                  ...c,
                  items: c.items.map((it) =>
                    it.id === itemId ? { ...it, resource: resObj } : it
                  ),
                }
              : c
          )
        );
      }
      setPendingItemFileTarget(null);
    };
    reader.readAsDataURL(f);
    e.target.value = "";
  };

  const submitTaskCreation = (silentToast = false): boolean => {
    if (!title.trim()) {
      toast.error("Please enter a task name");
      titleInputRef.current?.focus();
      return false;
    }

    if (isTimePlanningExceedingDeadline) {
      toast.error("Time planning duration must be within the deadline.");
      setShowDeadlineSettings(true);
      return false;
    }

    const responsiblePeople: TaskResponsiblePerson[] =
      assigneeType === "contact"
        ? selectedContacts.map((c) => ({
            id: c.id,
            name: c.name,
            category: c.contactType || "Client",
            type: "contact" as const,
          }))
        : selectedMembers.map((m) => ({
            id: String(m.id),
            name: m.name,
            role: m.role || m.department || "Team Member",
            type: "member" as const,
          }));

    const firstStage = selectedProject?.stages?.[0] || taskStages[0];
    const effectiveChecklists = checklists.map((chk) => {
      const pendingText = (itemInputs[chk.id] || "").trim();
      if (!pendingText) return chk;
      const draftCfg = draftItemOptions[chk.id];
      const enabled = draftCfg?.enabledSections || [];
      const resourceVal =
        enabled.includes("html") && draftCfg?.html
          ? { type: "html" as const, source: "url" as const, value: draftCfg.html, name: "HTML Block" }
          : draftCfg?.resource;
      return {
        ...chk,
        items: [
          ...chk.items,
          {
            id: `qchk-${Date.now()}-${Math.random()}`,
            text: pendingText,
            description: enabled.includes("description") ? draftCfg?.description || "" : undefined,
            html: enabled.includes("html") ? draftCfg?.html || "" : undefined,
            resource: resourceVal,
          },
        ],
      };
    });

    const studioItems: TaskStudioItem[] = effectiveChecklists.flatMap((chk) =>
      chk.items.map((c) => ({
        id: c.id,
        title: c.text,
        description: c.description || "",
        checklistId: chk.id,
        checklistTitle: chk.title.trim() || "Checklist",
        resource: c.resource,
        isImportant: false,
        order: 0,
      }))
    ).map((item, idx) => ({ ...item, order: idx }));

    const baseTaskFields = {
      attachedForms,
      title: title.trim(),
      description: description.trim(),
      creator: {
        id: user?.email || (isAdmin ? "admin-1" : "member-1"),
        name: user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta"),
        role: user?.role || (isAdmin ? "SuperAdmin" : "Physician"),
      },
      status: "pending" as const,
      stageName: firstStage?.name || "Task Created",
      stageId: firstStage?.id || "stage-1",
      workflowId: selectedProject?.id || defaultWorkflowId || "task-proc-1",
      workflowName:
        selectedProject?.name === "Task Workflow"
          ? "General Tasks"
          : selectedProject?.name || defaultWorkflowName || "General Tasks",
      isImportant,
      studioItems,
      deadline: deadlineDate ? formatDeadlineDisplay(deadlineDate, deadlineTime) : undefined,
      deadlineDate: deadlineDate || undefined,
      deadlineTime: deadlineTime || undefined,
      deadlineSettings,
      timePlanning: deadlineSettings.timePlanningEnabled
        ? {
            dueDate: deadlineDate || undefined,
            timeTakenValue: deadlineSettings.timeTakenValue || 2,
            timeTakenUnit: deadlineSettings.timeTakenUnit || "hour",
            assigneeCanEditDates: deadlineSettings.assigneeCanChangeDeadline,
            askReasonForChange: deadlineSettings.askReasonForChange,
            defaultDeadlineValue: deadlineSettings.defaultDeadlineValue,
            defaultDeadlineUnit: deadlineSettings.defaultDeadlineUnit,
            skipWeekends: deadlineSettings.skipOffDay,
            skipOffDays: deadlineSettings.skipOffDay,
            useSubtaskDates: false,
          }
        : undefined,
      checklists: effectiveChecklists
        .filter((chk) => chk.items.length > 0)
        .map((chk) => ({
          id: chk.id,
          title: chk.title.trim() || "Checklist",
          items: chk.items.map((c) => ({
            id: c.id,
            text: c.text,
            isCompleted: false,
            isImportant: false,
            description: c.description,
            resource: c.resource,
          })),
        })),
      observers: [],
      subtasks: [],
      attachments,
    };

    if (assigneeMode === "department") {
      if (!selectedDepartment || departmentMembers.length === 0) {
        toast.error("Please select a department with active team members");
        return false;
      }
      departmentMembers.forEach((member) => {
        onCreateTask({
          ...baseTaskFields,
          scopeLevel: isAdmin ? "admin" : "client",
          assignee: {
            scopeLevel: "org",
            userId: String(member.id),
            assigneeName: member.name,
          },
          responsiblePeople: [
            {
              id: String(member.id),
              name: member.name,
              role: member.role || member.department || "Team Member",
              type: "member",
            },
          ],
          responsibleType: isAdmin ? "org_role" : "team",
        });
      });
      if (!silentToast) {
        toast.success(
          `Created ${departmentMembers.length} task${departmentMembers.length === 1 ? "" : "s"} for ${selectedDepartment}`
        );
      }
      return true;
    }

    if (responsiblePeople.length > 1) {
      responsiblePeople.forEach((person) => {
        const indivAssignee =
          person.type === "contact"
            ? {
                scopeLevel: "contact" as const,
                clientId: person.id,
                clientName: person.name,
                assigneeName: person.name,
              }
            : {
                scopeLevel: "org" as const,
                userId: person.id,
                assigneeName: person.name,
              };
        onCreateTask({
          ...baseTaskFields,
          scopeLevel: isAdmin ? "admin" : person.type === "contact" ? "portal" : "client",
          assignee: indivAssignee,
          assignees: [indivAssignee],
          responsiblePeople: [person],
          responsibleType: isAdmin ? "org_role" : person.type === "contact" ? "contact" : "team",
        });
      });
      if (!silentToast) {
        toast.success(
          `Created ${responsiblePeople.length} tasks for ${responsiblePeople.map((p) => p.name).join(", ")}`
        );
      }
      return true;
    }

    const primaryMember = selectedMembers[0];
    const primaryContact = selectedContacts[0];
    const allAssignees =
      assigneeType === "contact"
        ? selectedContacts.map((c) => ({
            scopeLevel: "contact" as const,
            clientId: c.id,
            clientName: c.name,
            assigneeName: c.name,
          }))
        : selectedMembers.map((m) => ({
            scopeLevel: "org" as const,
            userId: String(m.id),
            assigneeName: m.name,
          }));

    const newTaskData: Omit<TaskEntity, "id" | "code" | "createdAt" | "updatedAt"> = {
      ...baseTaskFields,
      scopeLevel: isAdmin ? "admin" : assigneeType === "contact" ? "portal" : "client",
      assignee:
        assigneeType === "contact"
          ? primaryContact
            ? {
                scopeLevel: "contact",
                clientId: primaryContact.id,
                clientName: primaryContact.name,
                assigneeName: primaryContact.name,
              }
            : { scopeLevel: "org", assigneeName: "Unassigned" }
          : primaryMember
          ? {
              scopeLevel: "org",
              userId: String(primaryMember.id),
              assigneeName: primaryMember.name,
            }
          : { scopeLevel: "org", assigneeName: "Unassigned" },
      assignees: allAssignees,
      responsiblePeople,
      responsibleType: isAdmin ? "org_role" : assigneeType,
    };

    onCreateTask(newTaskData);
    if (!silentToast) {
      toast.success(`Task "${title.trim()}" created`);
    }
    return true;
  };

  const handleCreate = () => {
    if (submitTaskCreation(false)) {
      onClose();
    }
  };

  const handleSaveTemplate = () => {
    if (!title.trim()) {
      toast.error("Please enter a template name");
      titleInputRef.current?.focus();
      return;
    }
    if (!onSaveAsTemplate) return;

    const hasAssignee =
      assigneeMode === "department"
        ? Boolean(selectedDepartment && departmentMembers.length > 0)
        : assigneeType === "contact"
        ? selectedContacts.length > 0
        : selectedMembers.length > 0;
    const hasDeadline = Boolean(deadlineDate);

    if (hasAssignee && hasDeadline) {
      const assigned = submitTaskCreation(true);
      if (!assigned) return;
    }

    // Save as template
    onSaveAsTemplate({
      title: title.trim(),
      description: description.trim(),
      categoryId: selectedProject?.id || workflowId,
      categoryName: selectedCategoryLabel,
      isImportant,
      scopeLevel: isAdmin ? "admin" : "client",
      checklists: effectiveChecklists
        .filter((chk) => chk.items.length > 0)
        .map((chk) => ({
          id: chk.id,
          title: chk.title.trim() || "Checklist",
          items: chk.items.map((c) => ({
            id: c.id,
            text: c.text,
            isCompleted: false,
            isImportant: false,
            description: c.description,
            resource: c.resource,
          })),
        })),
      attachments,
      attachedForms,
      deadlineSettings,
      createdBy: {
        id: user?.email || (isAdmin ? "admin-1" : "member-1"),
        name: user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta"),
        role: user?.role || (isAdmin ? "SuperAdmin" : "Physician"),
      },
    });
    if (hasAssignee && hasDeadline) {
      toast.success(`Task assigned and saved as template "${title.trim()}"`);
    }
    onClose();
  };

  const handleOpenDetailed = () => {
    const flattenedItems = checklists.flatMap((chk) =>
      chk.items.map((c) => ({
        id: c.id,
        text: c.text,
        description: c.description,
        resource: c.resource,
        checklistId: chk.id,
        checklistTitle: chk.title.trim() || "Checklist",
      }))
    );
    onOpenDetailedForm({
      title,
      description,
      isImportant,
      assigneeType,
      assigneeMemberId: assigneeMemberIds[0] || "",
      assigneeMemberIds,
      assigneeContactId: assigneeContactIds[0] || "",
      assigneeContactIds,
      deadlineDate,
      deadlineTime,
      deadlineSettings,
      workflowId: selectedProject?.id || workflowId,
      checklistItems: flattenedItems,
      attachments,
      attachedForms,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center bg-emphasis/35 backdrop-blur-[1px] p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[620px] bg-surface rounded-2xl border border-line/90 shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150"
      >
        {/* Top Row: Task name + Priority Star + Close */}
        <div className="flex items-center gap-3 pb-2 border-b border-line-subtle">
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
            className="flex-1 text-xl font-semibold text-fg placeholder:text-fg-subtle bg-transparent border-0 outline-none"
          />
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsImportant((v) => !v)}
              title={isImportant ? "High priority enabled" : "Mark as high priority"}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isImportant
                  ? "text-warning-fg-500 bg-warning-50"
                  : "text-fg-subtle hover:text-fg-tertiary hover:bg-surface-muted"
              }`}
            >
              <Star className={`w-4 h-4 ${isImportant ? "fill-warning-fg-400 text-warning-fg-500" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Description */}
        <div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add description or instructions..."
            className="w-full px-3 py-2 text-sm text-fg-secondary placeholder:text-fg-subtle bg-surface-subtle/70 hover:bg-surface-subtle focus:bg-surface rounded-xl border border-line/70 focus:border-primary-300 outline-none resize-none transition-colors"
          />
        </div>

        {/* Assignee & Deadline */}
        <div className="space-y-2.5 pt-0.5">
          {/* Assignee */}
          <div className="flex items-center gap-3 relative" ref={assigneeRef}>
            <span className="text-xs font-medium text-fg-muted w-20 shrink-0">
              Assignee:
            </span>
            <button
              type="button"
              onClick={() => {
                setAssigneeSearch("");
                setShowAssigneeMenu((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-line/80 bg-surface-subtle/70 hover:bg-surface-muted/80 hover:border-line-strong text-xs font-medium text-fg-soft hover:text-brand-fg transition-colors cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full bg-primary-50 text-brand-fg flex items-center justify-center shrink-0">
                {assigneeType === "contact" ? (
                  <Users className="w-3 h-3" />
                ) : (
                  <User className="w-3 h-3" />
                )}
              </span>
              <span>{selectedAssigneeName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-fg-subtle" />
            </button>

            {showAssigneeMenu && (
              <div className="absolute left-28 top-full mt-1.5 z-30">
                <TaskAssigneePicker
                  mode={assigneeMode}
                  onModeChange={(nextMode) => {
                    setAssigneeMode(nextMode);
                    setAssigneeType(nextMode === "contact" ? "contact" : "team");
                  }}
                  teamMembers={teamMembers}
                  multiSelectMembers
                  selectedMemberIds={assigneeMemberIds}
                  onToggleMember={(m) => {
                    setAssigneeMode("user");
                    setAssigneeType("team");
                    setSelectedDepartment("");
                    const idStr = String(m.id);
                    setAssigneeMemberIds((prev) =>
                      prev.includes(idStr)
                        ? prev.filter((id) => id !== idStr)
                        : [...prev, idStr]
                    );
                  }}
                  selectedDepartment={selectedDepartment}
                  onSelectDepartment={(dept) => {
                    setAssigneeMode("department");
                    setAssigneeType("team");
                    setSelectedDepartment(dept);
                    setShowAssigneeMenu(false);
                  }}
                  allowContact
                  contacts={allContacts}
                  selectedContactIds={assigneeContactIds}
                  onSelectContact={(c) => {
                    setAssigneeMode("contact");
                    setAssigneeType("contact");
                    setSelectedDepartment("");
                    setAssigneeContactIds((prev) =>
                      prev.includes(c.id)
                        ? prev.filter((id) => id !== c.id)
                        : [...prev, c.id]
                    );
                  }}
                />
              </div>
            )}
          </div>

          {/* Deadline + Settings Gear */}
          <div className="flex items-center gap-3 relative" ref={deadlineRef}>
            <span className="text-xs font-medium text-fg-muted w-20 shrink-0">
              Deadline:
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowDeadlineSettings(false);
                  setShowDeadlinePicker((v) => !v);
                }}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-line/80 bg-surface-subtle/70 hover:bg-surface-muted/80 hover:border-line-strong text-xs font-medium text-fg-soft hover:text-brand-fg transition-colors cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                <span>{formatDeadlineDisplay(deadlineDate, deadlineTime)}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeadlinePicker(false);
                  setShowDeadlineSettings((v) => !v);
                }}
                title="Deadline & Time Planning Settings"
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  showDeadlineSettings
                    ? "border-primary-200 bg-primary-50 text-brand-fg"
                    : "border-transparent text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted"
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            </div>

            {showDeadlinePicker && (
              <div className="absolute left-28 top-full mt-1.5 bg-surface border border-line rounded-xl shadow-xl p-3 z-30 flex items-center gap-2">
                <input
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  className="h-8 px-2 text-xs rounded-lg border border-line bg-surface text-fg-soft"
                />
                <input
                  type="time"
                  value={deadlineTime}
                  onChange={(e) => setDeadlineTime(e.target.value)}
                  className="h-8 px-2 text-xs rounded-lg border border-line bg-surface text-fg-soft"
                />
                <button
                  type="button"
                  onClick={() => setShowDeadlinePicker(false)}
                  className="h-8 px-2.5 rounded-lg bg-brand text-fg-on-emphasis text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}

            {showDeadlineSettings && (
              <div className="absolute left-28 top-full mt-1.5 w-80 bg-surface border border-line rounded-xl shadow-2xl p-3.5 z-40 space-y-3 text-xs">
                {/* Set default deadline (checkbox only) */}
                <div className="pb-2.5 border-b border-line-subtle">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-semibold text-fg-soft">Set default deadline</span>
                    <input
                      type="checkbox"
                      checked={deadlineSettings.useDefaultDeadline}
                      onChange={(e) =>
                        setDeadlineSettings((prev) => ({
                          ...prev,
                          useDefaultDeadline: e.target.checked,
                        }))
                      }
                      className="rounded border-line-strong text-brand-fg"
                    />
                  </label>
                </div>

                {/* Assignee can change deadline & Ask for a reason to change deadline */}
                <div className="space-y-2 pb-2.5 border-b border-line-subtle">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-medium text-fg-secondary">Assignee can change deadline</span>
                    <input
                      type="checkbox"
                      checked={deadlineSettings.assigneeCanChangeDeadline}
                      onChange={(e) =>
                        setDeadlineSettings((prev) => ({
                          ...prev,
                          assigneeCanChangeDeadline: e.target.checked,
                          askReasonForChange: e.target.checked ? prev.askReasonForChange : false,
                        }))
                      }
                      className="rounded border-line-strong text-brand-fg"
                    />
                  </label>
                  {deadlineSettings.assigneeCanChangeDeadline && (
                    <label className="flex items-center justify-between cursor-pointer pl-2">
                      <span className="text-fg-tertiary">Ask for a reason to change deadline</span>
                      <input
                        type="checkbox"
                        checked={deadlineSettings.askReasonForChange}
                        onChange={(e) =>
                          setDeadlineSettings((prev) => ({
                            ...prev,
                            askReasonForChange: e.target.checked,
                          }))
                        }
                        className="rounded border-line-strong text-brand-fg"
                      />
                    </label>
                  )}
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-medium text-fg-secondary">Skip off day</span>
                    <input
                      type="checkbox"
                      checked={deadlineSettings.skipOffDay}
                      onChange={(e) =>
                        setDeadlineSettings((prev) => ({
                          ...prev,
                          skipOffDay: e.target.checked,
                        }))
                      }
                      className="rounded border-line-strong text-brand-fg"
                    />
                  </label>
                </div>

                {/* Time planning */}
                <div className="space-y-2">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-semibold text-fg-soft flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-brand-fg" />
                      <span>Time planning</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(deadlineSettings.timePlanningEnabled)}
                      onChange={(e) =>
                        setDeadlineSettings((prev) => ({
                          ...prev,
                          timePlanningEnabled: e.target.checked,
                        }))
                      }
                      className="rounded border-line-strong text-brand-fg"
                    />
                  </label>
                  {deadlineSettings.timePlanningEnabled && (
                    <div className="space-y-1.5 bg-surface-subtle p-2 rounded-lg border border-line/80">
                      <span className="text-[11px] font-medium text-fg-tertiary block">
                        Time taken to complete the task
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          value={deadlineSettings.timeTakenValue || 1}
                          onChange={(e) =>
                            setDeadlineSettings((prev) => ({
                              ...prev,
                              timeTakenValue: Math.max(1, parseInt(e.target.value, 10) || 1),
                            }))
                          }
                          className="w-20 h-8 px-2 rounded-lg border border-line bg-surface text-fg-soft"
                        />
                        <select
                          value={deadlineSettings.timeTakenUnit || "hour"}
                          onChange={(e) =>
                            setDeadlineSettings((prev) => ({
                              ...prev,
                              timeTakenUnit: e.target.value as "hour" | "day" | "week",
                            }))
                          }
                          className="flex-1 h-8 px-2 rounded-lg border border-line bg-surface text-fg-soft"
                        >
                          <option value="hour">hour</option>
                          <option value="day">day</option>
                          <option value="week">week</option>
                        </select>
                      </div>
                      {isTimePlanningExceedingDeadline && (
                        <p className="text-[11px] text-accent-rose-fg-600 font-medium">
                          Duration exceeds the deadline ({deadlineHoursRemaining}h remaining).
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDeadlineSettings(false)}
                    className="px-3 py-1 rounded-lg bg-brand text-fg-on-emphasis font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-line-subtle pt-3 space-y-3">
          {/* Quick Pills: Resources, Checklists, Category */}
          <div className="flex items-center flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <input
              ref={itemFileInputRef}
              type="file"
              className="hidden"
              onChange={handleItemFileChange}
            />
            <div className="relative" ref={resourcesRef}>
              <button
                type="button"
                onClick={() => setShowResourcesMenu((v) => !v)}
                className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  attachments.length > 0
                    ? "border-primary-200 bg-primary-50/70 text-brand-fg"
                    : "border-line bg-surface hover:bg-surface-subtle text-fg-tertiary"
                }`}
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>Resources{attachments.length > 0 ? ` (${attachments.length})` : ""}</span>
              </button>

              {showResourcesMenu && (
                <div className="absolute left-0 top-full mt-1.5 w-72 bg-surface border border-line rounded-xl shadow-2xl p-2 z-50 space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowResourcesMenu(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-semibold text-brand-fg bg-primary-50/70 hover:bg-primary-100/70 flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Upload file / video / image</span>
                  </button>
                  {libraryResources.length > 0 && (
                    <div className="space-y-1 max-h-44 overflow-y-auto pt-1 border-t border-line-subtle">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle px-1.5 block">
                        From Resources Library
                      </span>
                      {libraryResources.map((res) => {
                        const already = attachments.some((a) => a.id === `lib-${res.id}`);
                        return (
                          <button
                            key={res.id}
                            type="button"
                            onClick={() => {
                              if (!already) {
                                setAttachments((prev) => [
                                  ...prev,
                                  {
                                    id: `lib-${res.id}`,
                                    name: res.title,
                                    size: res.fileSize || res.type,
                                    type: res.mimeType || res.type,
                                    url: res.url,
                                    uploadedAt: new Date().toISOString(),
                                  },
                                ]);
                              }
                              setShowResourcesMenu(false);
                            }}
                            className="w-full px-2 py-1.5 rounded-lg text-left text-xs hover:bg-surface-subtle flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="truncate text-fg-secondary">{res.title}</span>
                            {already && <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleChecklistBox}
              className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                showChecklistBox || totalChecklistItems > 0
                  ? "border-primary-200 bg-primary-50/70 text-brand-fg"
                  : "border-line bg-surface hover:bg-surface-subtle text-fg-tertiary"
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
                className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Folder className="w-3.5 h-3.5 text-fg-muted" />
                <span>{selectedCategoryLabel}</span>
              </button>

              {showProjectMenu && (
                <div className="absolute left-0 bottom-full mb-1.5 w-60 max-h-52 overflow-y-auto bg-surface border border-line rounded-xl shadow-xl p-1 z-30">
                  {taskProcesses.map((proc) => {
                    const active = proc.id === workflowId;
                    const label = proc.name === "Task Workflow" ? "General Tasks" : proc.name;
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
                            ? "bg-primary-50 text-brand-fg font-semibold"
                            : "text-fg-secondary hover:bg-surface-subtle"
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Select Template pill */}
            <div className="relative" ref={templateRef}>
              <button
                type="button"
                onClick={() => setShowTemplateMenu((v) => !v)}
                className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LayoutTemplate className="w-3.5 h-3.5 text-brand-fg" />
                <span>Templates</span>
              </button>

              {showTemplateMenu && (
                <div className="absolute left-0 bottom-full mb-1.5 w-64 max-h-56 overflow-y-auto bg-surface border border-line rounded-xl shadow-xl p-1.5 z-30 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle px-2 py-0.5 block">
                    Select Template
                  </span>
                  {taskTemplates.length === 0 ? (
                    <div className="px-2 py-2 text-xs text-fg-subtle">No templates saved yet</div>
                  ) : (
                    taskTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplateToModal(tpl)}
                        className="w-full px-2.5 py-2 rounded-lg text-left text-xs hover:bg-primary-50/70 text-fg-secondary hover:text-brand-fg transition-colors cursor-pointer"
                      >
                        <div className="font-semibold truncate">{tpl.title}</div>
                        <div className="text-[10px] text-fg-subtle truncate">
                          {tpl.categoryName || "General Tasks"}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Attached Resources Chips */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-surface-subtle text-[11px] text-fg-secondary"
                >
                  <span className="truncate max-w-[180px]">{att.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                    }
                    className="text-fg-subtle hover:text-danger-fg-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Inline Multi-Checklist Builder */}
          {showChecklistBox && (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1.5 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-surface-stronger/80 hover:[&::-webkit-scrollbar-thumb]:bg-neutral-solid-muted">
              {checklists.map((chk) => (
                <div
                  key={chk.id}
                  className="p-3 rounded-xl border border-line bg-surface-subtle/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <ListTodo className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                      <input
                        type="text"
                        value={chk.title}
                        onChange={(e) =>
                          setChecklists((prev) =>
                            prev.map((c) => (c.id === chk.id ? { ...c, title: e.target.value } : c))
                          )
                        }
                        placeholder="Checklist name"
                        className="flex-1 min-w-0 text-xs font-semibold text-fg-soft bg-transparent border-b border-transparent focus:border-brand outline-none py-0.5"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setChecklists((prev) => prev.filter((c) => c.id !== chk.id))
                      }
                      className="text-fg-subtle hover:text-danger-fg-500 p-1 rounded cursor-pointer"
                      title="Delete checklist"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {chk.items.length > 0 && (
                    <div className="space-y-1.5">
                      {chk.items.map((item) => {
                        const isItemMenuOpen = openItemMenuId === item.id;
                        return (
                          <div
                            key={item.id}
                            className="rounded-lg bg-surface border border-line/80 text-xs text-fg-secondary"
                          >
                            <div className="flex items-center justify-between px-2.5 py-1.5 gap-2">
                              <div className="min-w-0 flex-1">
                                <span className="truncate block font-medium">{item.text}</span>
                                {(item.description || item.resource) && (
                                  <div className="flex items-center gap-2 text-[10px] text-fg-subtle mt-0.5">
                                    {item.description && <span>Has description</span>}
                                    {item.resource && (
                                      <span className="text-brand-fg truncate">
                                        Resource: {item.resource.name || item.resource.type}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenItemMenuId(isItemMenuOpen ? null : item.id)
                                  }
                                  title="Add description or resource"
                                  className={`p-1 rounded cursor-pointer ${
                                    isItemMenuOpen
                                      ? "bg-primary-50 text-brand-fg"
                                      : "text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted"
                                  }`}
                                >
                                  <MoreVertical className="w-3.5 h-3.5" />
                                </button>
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
                                  className="p-1 text-fg-subtle hover:text-danger-fg-500 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {isItemMenuOpen && (() => {
                              const enabled = itemEnabledSections[item.id] || [
                                ...(item.description ? ["description"] : []),
                                ...(item.html ? ["html"] : []),
                                ...(item.resource && item.resource.type !== "html" ? [item.resource.type] : []),
                              ];
                              const toggleOpt = (opt: string) => {
                                setItemEnabledSections((prev) => {
                                  const cur = prev[item.id] || enabled;
                                  const next = cur.includes(opt)
                                    ? cur.filter((x) => x !== opt)
                                    : [...cur, opt];
                                  return { ...prev, [item.id]: next };
                                });
                              };
                              return (
                                <div className="px-2.5 pb-2.5 pt-2 border-t border-line-subtle space-y-2 bg-surface-subtle/50">
                                  {/* Multi-select option toggles */}
                                  <div className="flex flex-wrap gap-1.5">
                                    {[
                                      { id: "description", label: "Description" },
                                      { id: "html", label: "HTML" },
                                      { id: "file", label: "File" },
                                      { id: "image", label: "Image" },
                                      { id: "video", label: "Video" },
                                      { id: "url", label: "URL" },
                                      { id: "form", label: "Form" },
                                      { id: "library", label: "Resources Library" },
                                    ].map((opt) => {
                                      const checked = enabled.includes(opt.id);
                                      return (
                                        <label
                                          key={opt.id}
                                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer ${
                                            checked
                                              ? "border-primary-300 bg-primary-50 text-brand-fg"
                                              : "border-line bg-surface text-fg-tertiary hover:bg-surface-subtle"
                                          }`}
                                        >
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleOpt(opt.id)}
                                            className="rounded border-line-strong text-brand-fg w-3 h-3"
                                          />
                                          <span>{opt.label}</span>
                                        </label>
                                      );
                                    })}
                                  </div>

                                  {enabled.includes("description") && (
                                    <div>
                                      <label className="text-[11px] font-medium text-fg-tertiary block mb-1">
                                        Description
                                      </label>
                                      <textarea
                                        rows={2}
                                        value={item.description || ""}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setChecklists((prev) =>
                                            prev.map((c) =>
                                              c.id === chk.id
                                                ? {
                                                    ...c,
                                                    items: c.items.map((it) =>
                                                      it.id === item.id ? { ...it, description: val } : it
                                                    ),
                                                  }
                                                : c
                                            )
                                          );
                                        }}
                                        placeholder="Add instructions for this checklist item..."
                                        className="w-full p-2 text-xs rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand resize-none"
                                      />
                                    </div>
                                  )}

                                  {enabled.includes("form") && (
                                    <div>
                                      <label className="text-[11px] font-medium text-fg-tertiary block mb-1">
                                        Attach Form
                                      </label>
                                      <select
                                        value={item.resource?.type === "form" ? item.resource.value : ""}
                                        onChange={(e) => {
                                          const fid = e.target.value;
                                          const found = getStoredForms().find((f) => String(f.id) === fid);
                                          setChecklists((prev) =>
                                            prev.map((c) =>
                                              c.id === chk.id
                                                ? {
                                                    ...c,
                                                    items: c.items.map((it) =>
                                                      it.id === item.id
                                                        ? {
                                                            ...it,
                                                            resource: found
                                                              ? { type: "form", value: String(found.id), name: found.name }
                                                              : undefined,
                                                          }
                                                        : it
                                                    ),
                                                  }
                                                : c
                                            )
                                          );
                                        }}
                                        className="w-full h-8 px-2.5 text-xs rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand"
                                      >
                                        <option value="">Select a form...</option>
                                        {getStoredForms().map((f) => (
                                          <option key={f.id} value={String(f.id)}>
                                            {f.name}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}

                                  {enabled.includes("html") && (
                                    <div>
                                      <label className="text-[11px] font-medium text-fg-tertiary block mb-1">
                                        HTML
                                      </label>
                                      <textarea
                                        rows={2}
                                        value={item.html || ""}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setChecklists((prev) =>
                                            prev.map((c) =>
                                              c.id === chk.id
                                                ? {
                                                    ...c,
                                                    items: c.items.map((it) =>
                                                      it.id === item.id ? { ...it, html: val } : it
                                                    ),
                                                  }
                                                : c
                                            )
                                          );
                                        }}
                                        placeholder="<p>Enter HTML snippet...</p>"
                                        className="w-full p-2 text-xs font-mono rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand resize-none"
                                      />
                                    </div>
                                  )}

                                  {(enabled.includes("file") ||
                                    enabled.includes("image") ||
                                    enabled.includes("video")) && (
                                    <div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setPendingItemFileTarget({ chkId: chk.id, itemId: item.id });
                                          itemFileInputRef.current?.click();
                                        }}
                                        className="px-2.5 py-1.5 rounded-md border border-line bg-surface hover:bg-surface-subtle text-[11px] font-medium text-fg-secondary cursor-pointer"
                                      >
                                        {item.resource?.name
                                          ? `Uploaded: ${item.resource.name}`
                                          : "Upload File / Image / Video"}
                                      </button>
                                    </div>
                                  )}

                                  {enabled.includes("url") && (
                                    <div>
                                      <input
                                        type="url"
                                        value={item.resource?.type === "url" ? item.resource.value : ""}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setChecklists((prev) =>
                                            prev.map((c) =>
                                              c.id === chk.id
                                                ? {
                                                    ...c,
                                                    items: c.items.map((it) =>
                                                      it.id === item.id
                                                        ? {
                                                            ...it,
                                                            resource: {
                                                              type: "url",
                                                              source: "url",
                                                              value: val,
                                                              name: "External Link",
                                                            },
                                                          }
                                                        : it
                                                    ),
                                                  }
                                                : c
                                            )
                                          );
                                        }}
                                        placeholder="https://..."
                                        className="w-full h-7 px-2 text-[11px] rounded-md border border-line bg-surface text-fg-soft"
                                      />
                                    </div>
                                  )}

                                  {enabled.includes("library") && libraryResources.length > 0 && (
                                    <div>
                                      <select
                                        value={
                                          libraryResources.find(
                                            (r) =>
                                              r.url === item.resource?.value ||
                                              r.title === item.resource?.name
                                          )?.id || ""
                                        }
                                        onChange={(e) => {
                                          const res = libraryResources.find((r) => r.id === e.target.value);
                                          if (!res) return;
                                          setChecklists((prev) =>
                                            prev.map((c) =>
                                              c.id === chk.id
                                                ? {
                                                    ...c,
                                                    items: c.items.map((it) =>
                                                      it.id === item.id
                                                        ? {
                                                            ...it,
                                                            html: res.type === "html" ? res.htmlContent || res.url : it.html,
                                                            resource: {
                                                              type: res.type,
                                                              source: res.source,
                                                              value: res.url,
                                                              name: res.title,
                                                              size: res.fileSize,
                                                              mimeType: res.mimeType,
                                                            },
                                                          }
                                                        : it
                                                    ),
                                                  }
                                                : c
                                            )
                                          );
                                        }}
                                        className="w-full h-7 px-2 text-[11px] rounded-md border border-line bg-surface text-fg-secondary"
                                      >
                                        <option value="">Select from Resources library...</option>
                                        {libraryResources.map((r) => (
                                          <option key={r.id} value={r.id}>
                                            {r.title} ({r.type})
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Add item row with 3-dots hamburger available from the start */}
                  <div className="space-y-2">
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
                        className="flex-1 h-8 px-2.5 text-xs rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setOpenDraftItemMenuChkId((prev) => (prev === chk.id ? null : chk.id))
                        }
                        title="Add description, HTML, or resources"
                        className={`h-8 w-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                          openDraftItemMenuChkId === chk.id
                            ? "border-primary-300 bg-primary-50 text-brand-fg"
                            : "border-line bg-surface text-fg-muted hover:bg-surface-subtle"
                        }`}
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddChecklistItem(chk.id)}
                        className="h-8 px-2.5 rounded-lg bg-brand text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>

                    {openDraftItemMenuChkId === chk.id && (() => {
                      const cfg = draftItemOptions[chk.id] || {
                        enabledSections: [],
                        description: "",
                        html: "",
                      };
                      const toggleDraftOpt = (opt: string) => {
                        setDraftItemOptions((prev) => {
                          const cur = prev[chk.id] || {
                            enabledSections: [],
                            description: "",
                            html: "",
                          };
                          const nextSecs = cur.enabledSections.includes(opt)
                            ? cur.enabledSections.filter((x) => x !== opt)
                            : [...cur.enabledSections, opt];
                          return { ...prev, [chk.id]: { ...cur, enabledSections: nextSecs } };
                        });
                      };
                      return (
                        <div className="p-2.5 rounded-lg border border-line bg-surface space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { id: "description", label: "Description" },
                              { id: "html", label: "HTML" },
                              { id: "file", label: "File" },
                              { id: "image", label: "Image" },
                              { id: "video", label: "Video" },
                              { id: "url", label: "URL" },
                              { id: "form", label: "Form" },
                              { id: "library", label: "Resources Library" },
                            ].map((opt) => {
                              const checked = cfg.enabledSections.includes(opt.id);
                              return (
                                <label
                                  key={opt.id}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer ${
                                    checked
                                      ? "border-primary-300 bg-primary-50 text-brand-fg"
                                      : "border-line bg-surface text-fg-tertiary hover:bg-surface-subtle"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleDraftOpt(opt.id)}
                                    className="rounded border-line-strong text-brand-fg w-3 h-3"
                                  />
                                  <span>{opt.label}</span>
                                </label>
                              );
                            })}
                          </div>

                          {cfg.enabledSections.includes("description") && (
                            <textarea
                              rows={2}
                              value={cfg.description}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraftItemOptions((prev) => ({
                                  ...prev,
                                  [chk.id]: { ...cfg, description: val },
                                }));
                              }}
                              placeholder="Add description..."
                              className="w-full p-2 text-xs rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand resize-none"
                            />
                          )}

                          {cfg.enabledSections.includes("form") && (
                            <select
                              value={cfg.resource?.type === "form" ? cfg.resource.value : ""}
                              onChange={(e) => {
                                const fid = e.target.value;
                                const found = getStoredForms().find((f) => String(f.id) === fid);
                                setDraftItemOptions((prev) => ({
                                  ...prev,
                                  [chk.id]: {
                                    ...cfg,
                                    resource: found
                                      ? { type: "form", value: String(found.id), name: found.name }
                                      : undefined,
                                  },
                                }));
                              }}
                              className="w-full h-8 px-2.5 text-xs rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand"
                            >
                              <option value="">Select a form...</option>
                              {getStoredForms().map((f) => (
                                <option key={f.id} value={String(f.id)}>
                                  {f.name}
                                </option>
                              ))}
                            </select>
                          )}

                          {cfg.enabledSections.includes("html") && (
                            <textarea
                              rows={2}
                              value={cfg.html}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraftItemOptions((prev) => ({
                                  ...prev,
                                  [chk.id]: { ...cfg, html: val },
                                }));
                              }}
                              placeholder="<p>Enter HTML snippet...</p>"
                              className="w-full p-2 text-xs font-mono rounded-lg border border-line bg-surface text-fg-soft outline-none focus:border-brand resize-none"
                            />
                          )}

                          {(cfg.enabledSections.includes("file") ||
                            cfg.enabledSections.includes("image") ||
                            cfg.enabledSections.includes("video")) && (
                            <button
                              type="button"
                              onClick={() => {
                                setPendingItemFileTarget({ chkId: chk.id, itemId: "__DRAFT__" });
                                itemFileInputRef.current?.click();
                              }}
                              className="px-2.5 py-1.5 rounded-md border border-line bg-surface-subtle hover:bg-surface-muted text-[11px] font-medium text-fg-secondary cursor-pointer"
                            >
                              {cfg.resource?.name
                                ? `Uploaded: ${cfg.resource.name}`
                                : "Upload File / Image / Video"}
                            </button>
                          )}

                          {cfg.enabledSections.includes("url") && (
                            <input
                              type="url"
                              value={cfg.resource?.type === "url" ? cfg.resource.value : ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraftItemOptions((prev) => ({
                                  ...prev,
                                  [chk.id]: {
                                    ...cfg,
                                    resource: {
                                      type: "url",
                                      source: "url",
                                      value: val,
                                      name: "External Link",
                                    },
                                  },
                                }));
                              }}
                              placeholder="https://..."
                              className="w-full h-7 px-2 text-[11px] rounded-md border border-line bg-surface text-fg-soft"
                            />
                          )}

                          {cfg.enabledSections.includes("library") && libraryResources.length > 0 && (
                            <select
                              value={
                                libraryResources.find(
                                  (r) =>
                                    r.url === cfg.resource?.value ||
                                    r.title === cfg.resource?.name
                                )?.id || ""
                              }
                              onChange={(e) => {
                                const res = libraryResources.find((r) => r.id === e.target.value);
                                if (!res) return;
                                setDraftItemOptions((prev) => ({
                                  ...prev,
                                  [chk.id]: {
                                    ...cfg,
                                    html: res.type === "html" ? res.htmlContent || res.url : cfg.html,
                                    resource: {
                                      type: res.type,
                                      source: res.source,
                                      value: res.url,
                                      name: res.title,
                                      size: res.fileSize,
                                      mimeType: res.mimeType,
                                    },
                                  },
                                }));
                              }}
                              className="w-full h-7 px-2 text-[11px] rounded-md border border-line bg-surface text-fg-secondary"
                            >
                              <option value="">Select from Resources library...</option>
                              {libraryResources.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.title} ({r.type})
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddChecklist}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-fg hover:text-primary-fg-700 px-1 py-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add checklist</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3.5 border-t border-line-subtle">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreate}
              className="px-5 py-2 rounded-xl bg-brand hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              Create
            </button>
            {onSaveAsTemplate && (
              <button
                type="button"
                onClick={handleSaveTemplate}
                title="Save as Template (and assign if assignee & deadline are set)"
                aria-label="Save as Template"
                className="p-2 rounded-xl border border-line bg-surface hover:bg-primary-50/70 hover:border-primary-200 text-fg-tertiary hover:text-brand-fg transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-fg-tertiary hover:text-fg hover:bg-surface-muted transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenDetailed}
            className="text-xs font-semibold text-fg-muted hover:text-brand-fg transition-colors cursor-pointer"
          >
            Advance settings
          </button>
        </div>
      </div>
    </div>
  );
}
