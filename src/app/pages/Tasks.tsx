import React, { useState, useMemo, useEffect } from "react";
import { useSearchParams, useLocation, useNavigate } from "react-router";
import {
  Plus,
  ChevronDown,
  Check,
} from "lucide-react";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import WorkflowGearDropdown from "../components/workflow/WorkflowGearDropdown";
import TableComponent, { TableColumn, TableRowAction } from "../components/ui/TableComponent";
import { HowItWorksModal, HowItWorksButton } from "../components/help/HowItWorksModal";
import { Tooltip } from "../components/ui/Tooltip";
import { useTasks, getPersonTaskProgress, getTaskOverallProgress } from "../../lib/tasksStore";
import { useTaskNurture, summarizeNurtureResources, isNurtureVisibleTo } from "../../lib/taskNurtureStore";
import { useTeamMembers } from "../../lib/teamStore";
import { initialClients } from "../../data/canonicalClients";
import { TaskEntity, TaskTemplate } from "../../types/task";
import { useTaskTemplates } from "../../lib/taskTemplatesStore";
import { useProcessStore, DEFAULT_ENTITY_PROCESSES, DEFAULT_TASK_PROCESSES } from "../../lib/useProcessStore";
import { SegmentedStageBar } from "../components/common/SegmentedStageBar";
import TaskQuickCreateDrawer from "../components/tasks/TaskQuickCreateDrawer";
import TaskQuickCreateModal, { QuickTaskDraft } from "../components/tasks/TaskQuickCreateModal";
import TaskFormFillModal from "../components/tasks/TaskFormFillModal";
import { getPendingRequiredForms } from "../../lib/taskFormsStore";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";

export default function Tasks() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = location.pathname.startsWith("/admin");
  const isAdminTemplatesPage = isAdmin && location.pathname.includes("/admin/task-templates");
  const { user } = useAuth();
  const [pendingFormModal, setPendingFormModal] = useState<{ task: TaskEntity; formId: number } | null>(null);
  const [searchParams] = useSearchParams();
  const {
    tasks,
    createTask,
    createMultipleTasks,
    updateTask,
    deleteTask,
    toggleTaskStatus,
    updateTaskStage,
    toggleChecklistItem,
    toggleItemImportance,
    addChecklistItem,
    deleteChecklistItem,
    addChecklist,
    deleteChecklist,
    addObserver,
    removeObserver,
    addSubtask,
    toggleSubtask,
  } = useTasks();
  const { getStartedCount } = useTaskNurture();
  const { teamMembers } = useTeamMembers();
  const totalNurtureUsers = Math.max(1, teamMembers.length + initialClients.length);

  const { processes } = useProcessStore();
  const taskWorkflows = useMemo(() => {
    const list = processes.filter((p) => p.entityType === "task");
    if (list.length > 0) return list;
    return DEFAULT_TASK_PROCESSES;
  }, [processes]);

  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(() => {
    const urlWf = searchParams.get("workflow") || searchParams.get("workflowId") || searchParams.get("workflowName");
    if (urlWf) {
      const cleanUrlWf = decodeURIComponent(urlWf).toLowerCase().trim();
      const match = taskWorkflows.find(
        (w) =>
          w.id.toLowerCase().trim() === cleanUrlWf ||
          w.name.toLowerCase().trim() === cleanUrlWf
      );
      if (match) return match.id;
      return urlWf;
    }
    return "all";
  });
  const [showWorkflowDropdown, setShowWorkflowDropdown] = useState(false);

  // Dedicated workflow page when accessed via sidebar pinned workflow
  const isWorkflowFixed = useMemo(() => {
    return Boolean(
      searchParams.get("workflow") ||
      searchParams.get("workflowId") ||
      searchParams.get("workflowName")
    );
  }, [searchParams]);

  const fixedWorkflowParam = useMemo(() => {
    return (
      searchParams.get("workflow") ||
      searchParams.get("workflowId") ||
      searchParams.get("workflowName") ||
      ""
    );
  }, [searchParams]);

  const matchingFixedWorkflow = useMemo(() => {
    if (!fixedWorkflowParam) return null;
    const cleanParam = decodeURIComponent(fixedWorkflowParam).toLowerCase().trim();
    const directMatch = taskWorkflows.find(
      (w) =>
        w.id.toLowerCase().trim() === cleanParam ||
        w.name.toLowerCase().trim() === cleanParam
    );
    if (directMatch) return directMatch;

    const slugMatch = taskWorkflows.find(
      (w) =>
        w.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") === cleanParam ||
        w.id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") === cleanParam
    );
    if (slugMatch) return slugMatch;

    if (
      cleanParam === "process-task-default" ||
      cleanParam === "task" ||
      cleanParam.includes("clinical") ||
      cleanParam === "task workflow"
    ) {
      return taskWorkflows.find((w) => w.id === "process-task-default") || taskWorkflows[0] || DEFAULT_ENTITY_PROCESSES.task;
    }

    return null;
  }, [fixedWorkflowParam, taskWorkflows]);

  // Workspace tabs: "tasks" (All Tasks) vs "templates" (Task Templates)
  const [activeTab, setActiveTab] = useState<"tasks" | "templates">(
    isAdminTemplatesPage ? "templates" : "tasks"
  );
  useEffect(() => {
    if (isAdmin) {
      setActiveTab(isAdminTemplatesPage ? "templates" : "tasks");
    }
  }, [isAdmin, isAdminTemplatesPage]);
  const { templates, createTemplate, updateTemplate, deleteTemplate } = useTaskTemplates();
  const [templateToEdit, setTemplateToEdit] = useState<TaskTemplate | null>(null);
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);
  const [initialTemplateDraft, setInitialTemplateDraft] = useState<TaskTemplate | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  // Keep selectedWorkflowId valid ("all" or a specific category)
  useEffect(() => {
    if (fixedWorkflowParam) {
      const match = matchingFixedWorkflow;
      if (match) {
        setSelectedWorkflowId(match.id);
      } else {
        setSelectedWorkflowId(fixedWorkflowParam);
      }
    } else if (selectedWorkflowId !== "all" && taskWorkflows.length > 0) {
      const exists = taskWorkflows.some((w) => w.id === selectedWorkflowId);
      if (!exists) {
        setSelectedWorkflowId("all");
      }
    }
  }, [fixedWorkflowParam, matchingFixedWorkflow, taskWorkflows, selectedWorkflowId]);

  const activeTaskWorkflow = useMemo(() => {
    if (isWorkflowFixed && matchingFixedWorkflow) return matchingFixedWorkflow;
    return taskWorkflows.find((w) => w.id === selectedWorkflowId) || taskWorkflows[0] || DEFAULT_ENTITY_PROCESSES.task;
  }, [isWorkflowFixed, matchingFixedWorkflow, taskWorkflows, selectedWorkflowId]);

  const taskStages = useMemo(() => activeTaskWorkflow.stages || [], [activeTaskWorkflow]);

  // Helper to retrieve stages tailored to a specific task's workflow
  const getTaskStages = (t: TaskEntity) => {
    if (t.workflowId) {
      const match = taskWorkflows.find((w) => w.id === t.workflowId);
      if (match?.stages && match.stages.length > 0) return match.stages;
    }
    return taskStages;
  };

  const [searchQuery, setSearchQuery] = useState("");
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [showQuickCreateModal, setShowQuickCreateModal] = useState(false);
  const [quickDraftForDrawer, setQuickDraftForDrawer] = useState<QuickTaskDraft | null>(null);
  const [taskToEdit, setTaskToEdit] = useState<TaskEntity | null>(null);

  // Check if ?editTaskId= is in the search params
  React.useEffect(() => {
    const editTaskId = searchParams.get("editTaskId");
    if (editTaskId) {
      const match = tasks.find((t) => t.id === editTaskId);
      if (match) {
        setTaskToEdit(match);
        setShowQuickCreate(true);
      }
    }
  }, [searchParams, tasks]);

  // Auto-redirect legacy ?id= links to full task page
  React.useEffect(() => {
    const legacyId = searchParams.get("id");
    if (legacyId) {
      navigate(isAdmin ? `/admin/tasks/${legacyId}` : `/tasks/${legacyId}`, { replace: true });
    }
  }, [searchParams, isAdmin, navigate]);

  // Main task click handler:
  // In Admin mode: always open the Admin edit drawer.
  // In Client mode: "for the task that i created show the task edititng drawere only , for the task assigned to me show pages"
  const handleOpenTask = (task: TaskEntity) => {
    if (isAdmin) {
      setTaskToEdit(task);
      setShowQuickCreate(true);
      return;
    }
    if (task.scopeLevel === "admin" || isAssignedToMe(task)) {
      // Assigned to me or Admin-assigned task in Client: open Client task detail page
      navigate(`/tasks/${task.id}`);
    } else {
      // Created by me: show task editing drawer only
      setTaskToEdit(task);
      setShowQuickCreate(true);
    }
  };

  const handleCloseDrawer = () => {
    setShowQuickCreate(false);
    setTaskToEdit(null);
    setQuickDraftForDrawer(null);
    setTemplateToEdit(null);
    setIsCreatingTemplate(false);
    setInitialTemplateDraft(null);
    if (searchParams.get("editTaskId")) {
      navigate(isAdmin ? "/admin/tasks" : "/tasks", { replace: true });
    }
  };

  // Current logged in username / persona
  const currentUserName = user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta");

  // Determine if a task is directly assigned to the current user
  const isAssignedToMe = (t: TaskEntity) => {
    if (isNurtureVisibleTo(t, "client")) {
      return true;
    }
    const u = currentUserName.toLowerCase();
    const aName = (t.assignee?.assigneeName || "").toLowerCase();
    const aRole = (t.assignee?.roleName || "").toLowerCase();
    if (
      aName &&
      (aName.includes(u) ||
        u.includes(aName) ||
        aName.includes("alistair") ||
        aName.includes("lead physician"))
    ) {
      return true;
    }
    if (
      aRole &&
      (aRole.includes("lead physician") ||
        aRole.includes("physician") ||
        aRole.includes("clinician"))
    ) {
      return true;
    }
    if (
      t.assignees &&
      t.assignees.some((a) => {
        const name = (a.assigneeName || "").toLowerCase();
        return (
          name.includes(u) ||
          u.includes(name) ||
          name.includes("alistair") ||
          name.includes("lead physician")
        );
      })
    ) {
      return true;
    }
    if (
      t.responsiblePeople &&
      t.responsiblePeople.some((p) => {
        const pName = (p.name || "").toLowerCase();
        const userName = (user?.name || "").toLowerCase();
        return (
          pName.includes(u) ||
          u.includes(pName) ||
          pName.includes("alistair") ||
          (userName && (pName.includes(userName) || userName.includes(pName)))
        );
      })
    ) {
      return true;
    }
    return false;
  };

  const isCreatedByMe = (t: TaskEntity) => {
    const u = currentUserName.toLowerCase();
    const uEmail = (user?.email || "").toLowerCase();
    const cName = (t.creator?.name || "").toLowerCase();
    const cId = (t.creator?.id || "").toLowerCase();
    return Boolean(
      (u && (cName.includes(u) || u.includes(cName))) ||
      (uEmail && cId === uEmail)
    );
  };

  // Permission scope: if tasks view permission is "own", restrict to assigned-to-me or assigned-by-me
  const isOwnTaskScopeOnly = useMemo(() => {
    if (isAdmin) return false;
    const taskPerm = (user as any)?.permissions?.tasks;
    if (!taskPerm) return false;
    const scope = typeof taskPerm === "string" ? taskPerm : taskPerm.viewScope || taskPerm.scope || taskPerm.view;
    return String(scope || "").toLowerCase() === "own";
  }, [isAdmin, user]);

  const visibleTasksCount = useMemo(() => {
    return tasks.filter((t) => {
      if (isAdmin) {
        return t.scopeLevel === "admin" || Boolean(t.nurture?.enabled) || t.taskType === "feature_nurture";
      }
      if (t.taskType === "feature_nurture" && t.scopeLevel === "admin") {
        return isNurtureVisibleTo(t, "client");
      }
      if (t.scopeLevel === "admin") return false;
      if (isOwnTaskScopeOnly && !isAssignedToMe(t) && !isCreatedByMe(t)) return false;
      return true;
    }).length;
  }, [tasks, isAdmin, isOwnTaskScopeOnly, currentUserName]);

  const visibleTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      if (isAdmin) return tpl.scopeLevel === "admin";
      return true;
    });
  }, [templates, isAdmin]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return visibleTemplates.filter((tpl) => {
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        (tpl.description || "").toLowerCase().includes(q) ||
        (tpl.categoryName || "").toLowerCase().includes(q)
      );
    });
  }, [visibleTemplates, searchQuery]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // 1. Role / Scope Isolation:
      if (isAdmin) {
        if (t.scopeLevel !== "admin" && !t.nurture?.enabled && t.taskType !== "feature_nurture") {
          return false;
        }
      }
      if (!isAdmin) {
        if (t.taskType === "feature_nurture" && t.scopeLevel === "admin") {
          if (!isNurtureVisibleTo(t, "client")) return false;
        } else if (t.scopeLevel === "admin") {
          return false;
        }
        // Permission scope "own": only tasks assigned to user or assigned by user
        if (isOwnTaskScopeOnly && !isAssignedToMe(t) && !isCreatedByMe(t)) {
          return false;
        }
      }

      // 2. Search query matching
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.assignee.assigneeName.toLowerCase().includes(q) ||
        (t.creator?.name && t.creator.name.toLowerCase().includes(q)) ||
        (t.assignees && t.assignees.some((a) => a.assigneeName.toLowerCase().includes(q))) ||
        (t.observers && t.observers.some((o) => o.name.toLowerCase().includes(q))) ||
        (t.workflowName && t.workflowName.toLowerCase().includes(q)) ||
        (t.project && t.project.toLowerCase().includes(q));

      // 3. Category filter
      if (isWorkflowFixed) {
        const targetWfId = (matchingFixedWorkflow?.id || fixedWorkflowParam || "").toLowerCase().trim();
        const targetWfName = (matchingFixedWorkflow?.name || "").toLowerCase().trim();
        const tWfId = (t.workflowId || "").toLowerCase().trim();
        const tWfName = (t.workflowName || "").toLowerCase().trim();
        const tProject = (t.project || "").toLowerCase().trim();

        const isDefaultWf =
          targetWfId === "process-task-default" ||
          targetWfId === "task" ||
          targetWfName.includes("clinical") ||
          targetWfName === "task workflow" ||
          targetWfName === "general tasks";

        const matchesThisWorkflow =
          (targetWfId && tWfId === targetWfId) ||
          (targetWfName && tWfName === targetWfName) ||
          (targetWfName && tProject === targetWfName) ||
          (isDefaultWf && (
            !t.workflowId ||
            t.workflowId === "process-task-default" ||
            t.workflowName === "Clinical & Operational Tasks" ||
            t.workflowName === "Task Workflow" ||
            t.workflowName === "General Tasks"
          ));

        return matchesSearch && matchesThisWorkflow;
      }

      const matchesCategory =
        isAdmin ||
        selectedWorkflowId === "all" ||
        t.workflowId === selectedWorkflowId ||
        t.workflowName === activeTaskWorkflow.name ||
        t.project === activeTaskWorkflow.name ||
        (!t.workflowId && !t.workflowName && selectedWorkflowId === taskWorkflows[0]?.id);

      return matchesSearch && matchesCategory;
    });
  }, [
    tasks,
    searchQuery,
    selectedWorkflowId,
    activeTaskWorkflow,
    taskWorkflows,
    currentUserName,
    isAdmin,
    isOwnTaskScopeOnly,
    isWorkflowFixed,
    matchingFixedWorkflow,
    fixedWorkflowParam,
  ]);

  // Columns for 32px TableComponent
  const columns: TableColumn<TaskEntity>[] = useMemo(() => {
    const baseCols: TableColumn<TaskEntity>[] = [
      {
        key: "code",
        header: "TASK ID",
        width: "110px",
        minWidth: "110px",
        align: "left",
        render: (task) => (
          <span className="font-mono text-xs font-semibold tabular-nums text-fg-secondary">
            {task.code || "NA"}
          </span>
        ),
      },
    ];

    if (isAdmin) {
      // ADMIN WORKSPACE COLUMNS: Task ID, Task Name, Scope, Role / Responsible, Popup, Checklists, Resources
      baseCols.push(
        {
          key: "title",
          header: "TASK NAME",
          minWidth: "220px",
          align: "left",
          render: (task) => (
            <Tooltip content={task.title || "NA"}>
              <div className="min-w-0 pr-2">
                <span
                  onClick={() => handleOpenTask(task)}
                  className="font-bold text-xs text-fg hover:text-brand-fg hover:underline cursor-pointer truncate block"
                  style={{ fontFamily: "DM Sans, sans-serif" }}
                >
                  {task.title || "NA"}
                </span>
              </div>
            </Tooltip>
          ),
        },
        {
          key: "scope",
          header: "SCOPE",
          width: "180px",
          minWidth: "160px",
          align: "left",
          render: (task) => {
            const scopeDisplay =
              task.assignee?.adminScopeName ||
              (task.scopingRules && task.scopingRules.length > 0
                ? task.scopingRules.map((r) => r.industryCategory || "Healthcare").join(", ")
                : "NA");
            return (
              <Tooltip content={scopeDisplay}>
                <span className="text-xs text-fg-secondary font-medium truncate block cursor-default">
                  {scopeDisplay}
                </span>
              </Tooltip>
            );
          },
        },
        {
          key: "assignee",
          header: "ROLE / RESPONSIBLE",
          width: "170px",
          minWidth: "160px",
          align: "left",
          render: (task) => {
            const roleOrAssignee = task.assignee?.roleName || task.assignee?.assigneeName || "NA";
            return (
              <Tooltip content={roleOrAssignee}>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-fg-soft truncate block cursor-default">
                    {roleOrAssignee}
                  </span>
                </div>
              </Tooltip>
            );
          },
        },
        {
          key: "is_popup",
          header: "POPUP",
          width: "100px",
          minWidth: "90px",
          align: "left",
          render: (task) => {
            const isPopup = Boolean(task.nurture?.enabled) || task.taskType === "feature_nurture";
            return (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isPopup
                    ? "bg-primary-50 text-brand-fg border-primary-200"
                    : "bg-surface-muted text-fg-tertiary border-line"
                }`}
              >
                {isPopup ? "Yes" : "No"}
              </span>
            );
          },
        },
        {
          key: "checklists_count",
          header: "CHECKLISTS",
          width: "140px",
          minWidth: "120px",
          align: "left",
          render: (task) => {
            const studioItems = task.studioItems || [];
            const distinctChecklists = new Set(
              studioItems.map((si) => si.checklistId || si.checklistTitle || "default")
            );
            const checklistCount =
              studioItems.length > 0
                ? distinctChecklists.size
                : task.checklists?.length || 0;
            const itemCount =
              studioItems.length > 0
                ? studioItems.length
                : (task.checklists || []).reduce((acc, c) => acc + (c.items?.length || 0), 0);
            if (checklistCount === 0 && itemCount === 0) {
              return <span className="text-xs text-fg-subtle">—</span>;
            }
            return (
              <span className="text-xs font-medium text-fg-secondary tabular-nums">
                {checklistCount} {checklistCount === 1 ? "checklist" : "checklists"} ({itemCount})
              </span>
            );
          },
        },
        {
          key: "resources",
          header: "RESOURCES",
          width: "180px",
          minWidth: "150px",
          align: "left",
          render: (task) => {
            const studioResources = (task.studioItems || []).filter((si) => Boolean(si.resource));
            if (studioResources.length > 0) {
              const summary = summarizeNurtureResources(task);
              return (
                <Tooltip content={summary}>
                  <span className="text-xs text-fg-secondary font-medium truncate block">
                    {summary}
                  </span>
                </Tooltip>
              );
            }
            const attachCount = task.attachments?.length || 0;
            if (attachCount > 0) {
              return (
                <span className="text-xs text-fg-secondary font-medium">
                  {attachCount} {attachCount === 1 ? "file" : "files"}
                </span>
              );
            }
            return <span className="text-xs text-fg-subtle">—</span>;
          },
        }
      );
    } else {
      // CLIENT WORKSPACE COLUMNS: Category, Stage, Task Name, Responsible, Assigned By, Observers
      baseCols.push(
        {
          key: "workflow",
          header: "CATEGORY",
          width: "170px",
          minWidth: "170px",
          align: "left",
          render: (task) => {
            const catName =
              task.workflowName === "Task Workflow"
                ? "General Tasks"
                : task.workflowName || task.project || "General Tasks";
            return (
              <Tooltip content={catName}>
                <span className="text-xs font-medium text-fg-secondary truncate block cursor-default">
                  {catName}
                </span>
              </Tooltip>
            );
          },
        },
        {
          key: "stage",
          header: "STAGE",
          width: "210px",
          minWidth: "210px",
          align: "left",
          render: (task) => (
            <SegmentedStageBar
              stages={getTaskStages(task)}
              currentStageName={task.stageName || "Task Created"}
              currentStageId={task.stageId}
              onStageSelect={(stg) => {
                updateTaskStage(task.id, stg.name, stg.id);
                toast.success(`Task moved to ${stg.name}`);
              }}
            />
          ),
        },
        {
          key: "title",
          header: "TASK NAME",
          minWidth: "240px",
          align: "left",
          render: (task) => (
            <Tooltip content={task.title || "NA"}>
              <div className="min-w-0 pr-2">
                <span
                  onClick={() => handleOpenTask(task)}
                  className="font-bold text-xs text-fg hover:text-brand-fg hover:underline cursor-pointer truncate block"
                  style={{ fontFamily: "DM Sans, sans-serif" }}
                >
                  {task.title || "NA"}
                </span>
              </div>
            </Tooltip>
          ),
        },
        {
          key: "assignee",
          header: "RESPONSIBLE",
          width: "180px",
          minWidth: "180px",
          align: "left",
          render: (task) => {
            const resolveIndividualName = (rawName?: string, roleHint?: string): string => {
              const clean = (rawName || "").trim();
              const lower = clean.toLowerCase();
              const isGenericOrRole =
                !clean ||
                lower === "all users" ||
                lower === "all app users" ||
                lower === "client portal" ||
                lower === "assigned staff" ||
                lower === "lead physician" ||
                lower === "physician" ||
                lower === "care coordinator" ||
                lower === "practice manager" ||
                teamMembers.some((m) => (m.role || "").toLowerCase() === lower);

              if (!isGenericOrRole) return clean;

              // Prefer a team member matching the role hint, otherwise current user
              const targetRole = (roleHint || clean).toLowerCase();
              const matchedMember = teamMembers.find(
                (m) =>
                  targetRole &&
                  targetRole !== "all users" &&
                  ((m.role || "").toLowerCase() === targetRole ||
                    (m.role || "").toLowerCase().includes(targetRole))
              );
              if (matchedMember) return matchedMember.name;
              return currentUserName || teamMembers[0]?.name || "NA";
            };

            if (task.assignees && task.assignees.length > 1) {
              const names = task.assignees
                .map((a) => resolveIndividualName(a.assigneeName, a.roleName))
                .join(", ");
              const firstName = resolveIndividualName(
                task.assignees[0].assigneeName,
                task.assignees[0].roleName
              );
              return (
                <Tooltip content={names}>
                  <span className="text-xs font-semibold text-fg-soft truncate block cursor-default">
                    {firstName} +{task.assignees.length - 1} more
                  </span>
                </Tooltip>
              );
            }
            const responsibleName = resolveIndividualName(
              task.assignee?.assigneeName,
              task.assignee?.roleName || task.targetRole
            );
            return (
              <Tooltip content={responsibleName}>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-fg-soft truncate block cursor-default">
                    {responsibleName}
                  </span>
                </div>
              </Tooltip>
            );
          },
        },
        {
          key: "creator",
          header: "ASSIGNED BY",
          width: "180px",
          minWidth: "180px",
          align: "left",
          render: (task) => {
            const creatorName = task.creator?.name || "Admin";
            return (
              <Tooltip content={`Assigned by ${creatorName}${task.creator?.role ? ` (${task.creator.role})` : ""}`}>
                <span className="text-xs font-semibold text-fg-soft truncate block cursor-default">
                  {creatorName}
                </span>
              </Tooltip>
            );
          },
        }
      );

      // OBSERVERS (client tables)
      baseCols.push({
        key: "observers",
        header: "OBSERVERS",
        width: "180px",
        minWidth: "180px",
        align: "left",
        render: (task) => {
          if (!task.observers || task.observers.length === 0) {
            return <span className="text-xs text-fg-secondary">NA</span>;
          }
          const displayNames = task.observers.map((o) => o.name).join(", ");
          return (
            <Tooltip content={task.observers.map((o) => `${o.name}${o.role ? ` (${o.role})` : ""}`).join(", ")}>
              <span className="text-xs text-fg-secondary truncate block cursor-default">
                {displayNames}
              </span>
            </Tooltip>
          );
        },
      });
    }

    // Common ending columns (DEADLINE & CHECKLIST omitted in Admin workspace)
    if (!isAdmin) {
      baseCols.push({
        key: "deadline",
        header: "DEADLINE",
        width: "160px",
        minWidth: "160px",
        align: "left",
        render: (task) => (
          <span className="font-mono text-xs text-fg-secondary tabular-nums truncate block">
            {task.deadline || "NA"}
          </span>
        ),
      });

      baseCols.push({
        key: "checklists",
        header: "CHECKLIST",
        width: "140px",
        minWidth: "120px",
        align: "left",
        render: (task) => {
          const overall = getTaskOverallProgress(task);
          if (overall.totalPeopleCount > 1) {
            const tooltipContent = overall.breakdown
              .map((b) => `${b.person.name}: ${b.completed}/${b.total}${b.isFinished ? " (done)" : ""}`)
              .join(", ");
            return (
              <Tooltip content={tooltipContent}>
                <span className="font-mono text-xs text-fg-secondary tabular-nums cursor-default">
                  {overall.finishedPeopleCount}/{overall.totalPeopleCount} finished
                </span>
              </Tooltip>
            );
          }
          const prog = getPersonTaskProgress(task);
          if (prog.total === 0) return <span className="font-mono text-xs text-fg-secondary tabular-nums">NA</span>;
          return (
            <span className="font-mono text-xs text-fg-secondary tabular-nums">
              {prog.completed}/{prog.total}
            </span>
          );
        },
      });
    }

    return baseCols;
  }, [isAdmin, taskStages, updateTaskStage]);

  const rowActions: TableRowAction<TaskEntity>[] = useMemo(() => {
    const actions: TableRowAction<TaskEntity>[] = [
      {
        label: isAdmin ? "Edit Task" : "View Details",
        onClick: (task) => handleOpenTask(task),
      },
      {
        label: "Mark Completed",
        onClick: (task) => {
          const pendingForms = getPendingRequiredForms(task);
          if (pendingForms.length > 0) {
            toast.info(`Please fill and submit "${pendingForms[0].formName}" first`);
            setPendingFormModal({ task, formId: pendingForms[0].formId });
            return;
          }
          updateTaskStage(task.id, "Task Completed", "task-stg-completed");
          toast.success(`Task ${task.code} marked completed`);
        },
      },
      {
        label: "Delete",
        isDanger: true,
        onClick: (task) => {
          if (window.confirm(`Delete task ${task.code}?`)) {
            deleteTask(task.id);
            toast.success("Task deleted");
          }
        },
      },
    ];

    return actions;
  }, [isAdmin, updateTaskStage, deleteTask]);

  const templateColumns: TableColumn<TaskTemplate>[] = useMemo(
    () => [
      {
        key: "title",
        header: "TEMPLATE NAME",
        minWidth: "240px",
        align: "left",
        render: (tpl) => (
          <div className="min-w-0 pr-2">
            <span
              onClick={() => {
                if (isAdmin) {
                  setTemplateToEdit(tpl);
                  setIsCreatingTemplate(true);
                  setShowQuickCreate(true);
                } else {
                  setInitialTemplateDraft(tpl);
                  setShowQuickCreateModal(true);
                }
              }}
              className="font-bold text-xs text-fg hover:text-brand-fg hover:underline cursor-pointer truncate block"
            >
              {tpl.title}
            </span>
            {tpl.description && (
              <p className="text-[11px] text-fg-muted truncate mt-0.5">{tpl.description}</p>
            )}
          </div>
        ),
      },
      {
        key: "category",
        header: "CATEGORY",
        width: "180px",
        minWidth: "160px",
        align: "left",
        render: (tpl) => (
          <span className="text-xs font-medium text-fg-secondary">
            {tpl.categoryName || "General Tasks"}
          </span>
        ),
      },
      {
        key: "checklists",
        header: "CHECKLISTS",
        width: "140px",
        minWidth: "120px",
        align: "left",
        render: (tpl) => {
          const itemCount = (tpl.checklists || []).reduce((acc, c) => acc + (c.items?.length || 0), 0);
          return (
            <span className="text-xs text-fg-secondary font-medium tabular-nums">
              {tpl.checklists?.length || 0} ({itemCount} items)
            </span>
          );
        },
      },
      {
        key: "createdBy",
        header: "CREATED BY",
        width: "180px",
        minWidth: "150px",
        align: "left",
        render: (tpl) => (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-fg-secondary font-medium truncate">
              {tpl.createdBy?.name || "Admin"}
            </span>
            {tpl.scopeLevel === "admin" && (
              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-primary-50 text-brand-fg border border-primary-200">
                Admin
              </span>
            )}
          </div>
        ),
      },
    ],
    [isAdmin]
  );

  const templateRowActions: TableRowAction<TaskTemplate>[] = useMemo(
    () => [
      {
        label: "Use Template",
        onClick: (tpl) => {
          if (isAdmin) {
            setInitialTemplateDraft(tpl);
            setIsCreatingTemplate(false);
            setTemplateToEdit(null);
            setTaskToEdit(null);
            setShowQuickCreate(true);
          } else {
            setInitialTemplateDraft(tpl);
            setShowQuickCreateModal(true);
          }
        },
      },
      ...(isAdmin
        ? [
            {
              label: "Edit Template",
              onClick: (tpl: TaskTemplate) => {
                setTemplateToEdit(tpl);
                setIsCreatingTemplate(true);
                setShowQuickCreate(true);
              },
            },
          ]
        : []),
      {
        label: "Delete",
        isDanger: true,
        onClick: (tpl) => {
          deleteTemplate(tpl.id);
          toast.success("Template deleted");
        },
      },
    ],
    [isAdmin, deleteTemplate]
  );

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7">
        <PageHeader
          title={
            isAdminTemplatesPage
              ? "Task Templates"
              : isWorkflowFixed
                ? matchingFixedWorkflow?.name || activeTaskWorkflow.name || "General Tasks"
                : "Tasks"
          }
          subtitle={
            isAdminTemplatesPage
              ? "Create reusable task templates for workspace users with predefined checklists, resources, and deadline rules"
              : isWorkflowFixed
                ? `Tasks, checklists, and deadline tracking for ${matchingFixedWorkflow?.name || activeTaskWorkflow.name}`
                : isAdmin
                  ? "Corporate operational assignments, cross-organization delegation, and popup tasks"
                  : "Clinical tasks, operational assignments, checklists, and deadline tracking"
          }
          actions={
            <HowItWorksButton
              label={isWorkflowFixed ? `How ${matchingFixedWorkflow?.name || activeTaskWorkflow.name} Works` : "How Tasks Works"}
              onClick={() => setShowHelp(true)}
            />
          }
        />

        {/* ── PageTopBar with Tabs (All Tasks vs Templates), Category Filter, Search, and New Task/Template ── */}
        <PageTopBar
          modes={
            !isAdmin && !isWorkflowFixed
              ? [
                  { id: "tasks", label: "All Tasks", badge: visibleTasksCount },
                  { id: "templates", label: "Templates", badge: visibleTemplates.length },
                ]
              : undefined
          }
          activeMode={activeTab}
          onModeChange={(id) => setActiveTab(id as "tasks" | "templates")}
          leftElement={
            (!isAdmin && activeTab === "tasks" && !isWorkflowFixed) ? (
              <div className="flex items-center gap-3">
                {/* Category Filter Dropdown */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowWorkflowDropdown((prev) => !prev)}
                    className="h-[36px] px-3.5 flex items-center gap-1.5 bg-surface-subtle hover:bg-surface-muted-alt border border-line-alt rounded-lg text-xs font-semibold text-fg-soft-alt2 transition-colors shadow-2xs cursor-pointer shrink-0"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                    title="Filter by Category"
                  >
                    <span className="truncate max-w-[200px] font-semibold text-fg-soft-alt2">
                      {selectedWorkflowId === "all"
                        ? "All Categories"
                        : activeTaskWorkflow.name === "Task Workflow"
                          ? "General Tasks"
                          : activeTaskWorkflow.name}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-fg-subtle-alt shrink-0 transition-transform ${showWorkflowDropdown ? "rotate-180" : ""}`} />
                  </button>

                  {showWorkflowDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowWorkflowDropdown(false)}
                      />
                      <div className="absolute top-full left-0 mt-1.5 w-60 bg-surface border border-border rounded-xl shadow-xl z-50 py-1.5 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWorkflowId("all");
                            setShowWorkflowDropdown(false);
                          }}
                          className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${
                            selectedWorkflowId === "all" ? "bg-primary/10 text-primary font-semibold" : "text-fg-secondary-alt hover:bg-surface-subtle"
                          }`}
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <span className="truncate">All Categories</span>
                          {selectedWorkflowId === "all" && <Check className="w-3.5 h-3.5 text-primary shrink-0 ml-2" />}
                        </button>
                        {taskWorkflows.map((wf) => {
                          const isSelected = selectedWorkflowId === wf.id;
                          const label = wf.name === "Task Workflow" ? "General Tasks" : wf.name;
                          return (
                            <button
                              key={wf.id}
                              type="button"
                              onClick={() => {
                                setSelectedWorkflowId(wf.id);
                                setShowWorkflowDropdown(false);
                              }}
                              className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${
                                isSelected ? "bg-primary/10 text-primary font-semibold" : "text-fg-secondary-alt hover:bg-surface-subtle"
                              }`}
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <span className="truncate">{label}</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0 ml-2" />}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ) : undefined
          }
          searchPlaceholder={
            activeTab === "templates"
              ? "Search task templates by name or category..."
              : "Search tasks by title, ID, responsible, assigned by, or category..."
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          primaryAction={{
            label: activeTab === "templates" ? "New Template" : "New Task",
            icon: <Plus className="w-4 h-4" />,
            onClick: () => {
              if (activeTab === "templates") {
                setTemplateToEdit(null);
                setIsCreatingTemplate(true);
                setTaskToEdit(null);
                setQuickDraftForDrawer(null);
                setInitialTemplateDraft(null);
                setShowQuickCreate(true);
              } else if (isAdmin) {
                setIsCreatingTemplate(false);
                setTemplateToEdit(null);
                setTaskToEdit(null);
                setQuickDraftForDrawer(null);
                setInitialTemplateDraft(null);
                setShowQuickCreate(true);
              } else {
                setInitialTemplateDraft(null);
                setQuickDraftForDrawer(null);
                setShowQuickCreateModal(true);
              }
            },
          }}
          afterPrimaryAction={
            (!isAdmin && activeTab === "tasks" && !isWorkflowFixed) ? (
              <WorkflowGearDropdown
                entityType="task"
                processId={selectedWorkflowId === "all" ? taskWorkflows[0]?.id : activeTaskWorkflow?.id}
                processName={selectedWorkflowId === "all" ? "All Categories" : activeTaskWorkflow?.name || "Tasks"}
              />
            ) : undefined
          }
        />

        {/* ── Main Viewport: Standard 32px Table ── */}
        {activeTab === "templates" && !isWorkflowFixed ? (
          <TableComponent<TaskTemplate>
            data={filteredTemplates}
            columns={templateColumns}
            getRowId={(t) => t.id}
            rowActions={templateRowActions}
            onRowClick={(tpl) => {
              if (isAdmin) {
                setTemplateToEdit(tpl);
                setIsCreatingTemplate(true);
                setShowQuickCreate(true);
              } else {
                setInitialTemplateDraft(tpl);
                setShowQuickCreateModal(true);
              }
            }}
            emptyMessage="No task templates yet. Click '+ New Template' or save any task as a template."
          />
        ) : (
          <TableComponent<TaskEntity>
            data={filteredTasks}
            columns={columns}
            getRowId={(t) => t.id}
            rowActions={rowActions}
            onRowClick={(task) => handleOpenTask(task)}
            emptyMessage="No tasks found matching your filters."
          />
        )}
      </div>

      {/* ── Quick Create Task Popup ── */}
      <TaskQuickCreateModal
        isOpen={showQuickCreateModal}
        onClose={() => {
          setShowQuickCreateModal(false);
          setInitialTemplateDraft(null);
        }}
        onCreateTask={createTask}
        onSaveAsTemplate={(tplData) => {
          createTemplate(tplData);
          toast.success(`Template "${tplData.title}" saved`);
        }}
        initialTemplate={initialTemplateDraft}
        onOpenDetailedForm={(draft) => {
          setShowQuickCreateModal(false);
          setTaskToEdit(null);
          setIsCreatingTemplate(false);
          setTemplateToEdit(null);
          setQuickDraftForDrawer(draft);
          setShowQuickCreate(true);
        }}
        defaultWorkflowId={selectedWorkflowId === "all" ? taskWorkflows[0]?.id : activeTaskWorkflow?.id}
        defaultWorkflowName={selectedWorkflowId === "all" ? taskWorkflows[0]?.name : activeTaskWorkflow?.name}
        taskStages={taskStages}
        isAdmin={isAdmin}
      />

      {/* ── Drawers ── */}
      <TaskQuickCreateDrawer
        isOpen={showQuickCreate}
        onClose={handleCloseDrawer}
        onCreateTask={createTask}
        onCreateMultipleTasks={createMultipleTasks}
        onUpdateTask={updateTask}
        onSaveAsTemplate={(tplData) => {
          if (templateToEdit) {
            updateTemplate(templateToEdit.id, tplData);
            toast.success(`Template "${tplData.title}" updated`);
          } else {
            createTemplate(tplData);
            toast.success(`Template "${tplData.title}" saved`);
          }
        }}
        isTemplateMode={isCreatingTemplate}
        templateToEdit={templateToEdit}
        initialTemplate={initialTemplateDraft}
        taskToEdit={taskToEdit}
        initialDraft={quickDraftForDrawer}
        isAdmin={isAdmin}
        taskStages={taskStages}
        defaultWorkflowName={selectedWorkflowId === "all" ? taskWorkflows[0]?.name : activeTaskWorkflow.name}
        defaultWorkflowId={selectedWorkflowId === "all" ? taskWorkflows[0]?.id : activeTaskWorkflow.id}
      />

      {/* Page-level How It Works Modal */}
      <HowItWorksModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How Tasks Works"
        summary="Tasks help you delegate operational assignments, track clinical checklists, and coordinate with team members across categories."
        bullets={[
          "View all tasks in one unified table with Responsible, Assigned By, and Category columns",
          "Create reusable Task Templates or save any new task as a template",
          "Attach interactive checklists with per-item descriptions and resources",
          "Filter and search tasks by category, urgency, priority, and assignees",
        ]}
        guideUrl="/guide/tasks"
      />

      {pendingFormModal && (
        <TaskFormFillModal
          task={pendingFormModal.task}
          formId={pendingFormModal.formId}
          submittedBy={user?.name || "Team member"}
          userId={user?.id}
          userName={user?.name}
          onClose={() => setPendingFormModal(null)}
        />
      )}
    </div>
  );
}
