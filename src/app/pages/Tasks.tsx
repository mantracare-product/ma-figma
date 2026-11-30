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
import { TaskEntity } from "../../types/task";
import { useProcessStore, DEFAULT_ENTITY_PROCESSES, DEFAULT_TASK_PROCESSES } from "../../lib/useProcessStore";
import { SegmentedStageBar } from "../components/common/SegmentedStageBar";
import TaskQuickCreateDrawer from "../components/tasks/TaskQuickCreateDrawer";
import TaskQuickCreateModal, { QuickTaskDraft } from "../components/tasks/TaskQuickCreateModal";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";

export default function Tasks() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = location.pathname.startsWith("/admin");
  const { user } = useAuth();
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
    return taskWorkflows[0]?.id || "process-task-default";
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

  // Client workspace segmented tabs: "My Tasks" vs "Tasks by me"
  const [clientTab, setClientTab] = useState<"my_tasks" | "tasks_by_me">("my_tasks");
  const [showHelp, setShowHelp] = useState(false);

  // Keep selectedWorkflowId pointing to a valid specific workflow
  useEffect(() => {
    if (fixedWorkflowParam) {
      const match = matchingFixedWorkflow;
      if (match) {
        setSelectedWorkflowId(match.id);
      } else {
        setSelectedWorkflowId(fixedWorkflowParam);
      }
    } else if (taskWorkflows.length > 0) {
      const exists = taskWorkflows.some((w) => w.id === selectedWorkflowId);
      if (!exists || selectedWorkflowId === "all") {
        setSelectedWorkflowId(taskWorkflows[0].id);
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
    if (isAssignedToMe(task)) {
      // Assigned to me: show pages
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

  // Badge counts for client tabs
  const { myTasksCount, tasksByMeCount } = useMemo(() => {
    let myCount = 0;
    let byMeCount = 0;
    tasks.forEach((t) => {
      if (t.taskType === "feature_nurture") {
        if (isNurtureVisibleTo(t, "client")) {
          myCount++;
        }
        return;
      }
      if (t.scopeLevel === "admin") return;
      if (isAssignedToMe(t)) {
        myCount++;
      } else {
        byMeCount++;
      }
    });
    return { myTasksCount: myCount, tasksByMeCount: byMeCount };
  }, [tasks, currentUserName]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // 1. Role / Scope Isolation:
      // In Admin workspace (/admin/tasks), admin-level tasks AND popup-enabled tasks appear.
      if (isAdmin) {
        if (t.scopeLevel !== "admin" && !t.nurture?.enabled && t.taskType !== "feature_nurture") {
          return false;
        }
      }
      // In Client workspace (/tasks), corporate administrative tasks are omitted;
      // feature nurture tasks appear only if live and audience includes "client"
      if (!isAdmin) {
        if (t.taskType === "feature_nurture") {
          if (!isNurtureVisibleTo(t, "client")) return false;
        } else if (t.scopeLevel === "admin") {
          return false;
        }
      }

      // 2. Client Tab Separation: "My Tasks" vs "Tasks by me"
      if (!isAdmin && !isWorkflowFixed) {
        if (clientTab === "my_tasks") {
          if (!isAssignedToMe(t)) return false;
        } else if (clientTab === "tasks_by_me") {
          if (isAssignedToMe(t)) return false;
        }
      }

      // 3. Search query matching
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.assignee.assigneeName.toLowerCase().includes(q) ||
        (t.assignees && t.assignees.some((a) => a.assigneeName.toLowerCase().includes(q))) ||
        (t.observers && t.observers.some((o) => o.name.toLowerCase().includes(q))) ||
        (t.workflowName && t.workflowName.toLowerCase().includes(q)) ||
        (t.project && t.project.toLowerCase().includes(q));

      // 4. Workflow filter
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
          targetWfName === "task workflow";

        const matchesThisWorkflow =
          (targetWfId && tWfId === targetWfId) ||
          (targetWfName && tWfName === targetWfName) ||
          (targetWfName && tProject === targetWfName) ||
          (isDefaultWf && (
            !t.workflowId ||
            t.workflowId === "process-task-default" ||
            t.workflowName === "Clinical & Operational Tasks" ||
            t.workflowName === "Task Workflow"
          ));

        return matchesSearch && matchesThisWorkflow;
      }

      const matchesWorkflow =
        isAdmin ||
        clientTab === "my_tasks" ||
        t.workflowId === selectedWorkflowId ||
        t.workflowName === activeTaskWorkflow.name ||
        t.project === activeTaskWorkflow.name ||
        (!t.workflowId && !t.workflowName && selectedWorkflowId === taskWorkflows[0]?.id);

      return matchesSearch && matchesWorkflow;
    });
  }, [
    tasks,
    searchQuery,
    selectedWorkflowId,
    activeTaskWorkflow,
    taskWorkflows,
    clientTab,
    currentUserName,
    isAdmin,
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
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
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
                  className="font-bold text-xs text-slate-900 hover:text-[#1456f0] hover:underline cursor-pointer truncate block"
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
                <span className="text-xs text-slate-700 font-medium truncate block cursor-default">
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
                  <span className="text-xs font-semibold text-slate-800 truncate block cursor-default">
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
                    ? "bg-blue-50 text-[#1456f0] border-blue-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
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
              return <span className="text-xs text-slate-400">—</span>;
            }
            return (
              <span className="text-xs font-medium text-slate-700 tabular-nums">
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
                  <span className="text-xs text-slate-700 font-medium truncate block">
                    {summary}
                  </span>
                </Tooltip>
              );
            }
            const attachCount = task.attachments?.length || 0;
            if (attachCount > 0) {
              return (
                <span className="text-xs text-slate-700 font-medium">
                  {attachCount} {attachCount === 1 ? "file" : "files"}
                </span>
              );
            }
            return <span className="text-xs text-slate-400">—</span>;
          },
        }
      );
    } else {
      // CLIENT WORKSPACE COLUMNS
      if (clientTab === "tasks_by_me" || isWorkflowFixed) {
        // "Tasks by me": prominent WORKFLOW and interactive STAGE
        baseCols.push(
          {
            key: "workflow",
            header: "WORKFLOW",
            width: "170px",
            minWidth: "170px",
            align: "left",
            render: (task) => {
              const wfName = task.workflowName || task.project || "Clinical & Operational Tasks";
              return (
                <Tooltip content={wfName}>
                  <span className="text-xs font-medium text-slate-700 truncate block cursor-default">
                    {wfName}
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
                    className="font-bold text-xs text-slate-900 hover:text-[#1456f0] hover:underline cursor-pointer truncate block"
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
              if (task.assignees && task.assignees.length > 1) {
                const names = task.assignees.map((a) => a.assigneeName).join(", ");
                return (
                  <Tooltip content={names}>
                    <span className="text-xs font-semibold text-slate-800 truncate block cursor-default">
                      {task.assignees[0].assigneeName} +{task.assignees.length - 1} more
                    </span>
                  </Tooltip>
                );
              }
              const responsibleName = task.assignee?.assigneeName || "NA";
              return (
                <Tooltip content={responsibleName}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-semibold text-slate-800 truncate block cursor-default">
                      {responsibleName}
                    </span>
                  </div>
                </Tooltip>
              );
            },
          }
        );
      } else {
        // "My Tasks": TASK NAME, ASSIGNED BY (STAGE removed from My Tasks)
        baseCols.push(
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
                    className="font-bold text-xs text-slate-900 hover:text-[#1456f0] hover:underline cursor-pointer truncate block"
                    style={{ fontFamily: "DM Sans, sans-serif" }}
                  >
                    {task.title || "NA"}
                  </span>
                </div>
              </Tooltip>
            ),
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
                  <span className="text-xs font-semibold text-slate-800 truncate block cursor-default">
                    {creatorName}
                  </span>
                </Tooltip>
              );
            },
          }
        );
      }

      // OBSERVERS (client tables)
      baseCols.push({
        key: "observers",
        header: "OBSERVERS",
        width: "180px",
        minWidth: "180px",
        align: "left",
        render: (task) => {
          if (!task.observers || task.observers.length === 0) {
            return <span className="text-xs text-slate-700">NA</span>;
          }
          const displayNames = task.observers.map((o) => o.name).join(", ");
          return (
            <Tooltip content={task.observers.map((o) => `${o.name}${o.role ? ` (${o.role})` : ""}`).join(", ")}>
              <span className="text-xs text-slate-700 truncate block cursor-default">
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
          <span className="font-mono text-xs text-slate-700 tabular-nums truncate block">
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
          if (clientTab === "my_tasks") {
            const prog = getPersonTaskProgress(task, currentUserName);
            if (prog.total === 0) return <span className="font-mono text-xs text-slate-700 tabular-nums">NA</span>;
            return (
              <span className="font-mono text-xs text-slate-700 tabular-nums">
                {prog.completed}/{prog.total}
              </span>
            );
          } else {
            const overall = getTaskOverallProgress(task);
            if (overall.totalPeopleCount > 1) {
              const tooltipContent = overall.breakdown
                .map((b) => `${b.person.name}: ${b.completed}/${b.total}${b.isFinished ? " (done)" : ""}`)
                .join(", ");
              return (
                <Tooltip content={tooltipContent}>
                  <span className="font-mono text-xs text-slate-700 tabular-nums cursor-default">
                    {overall.finishedPeopleCount}/{overall.totalPeopleCount} finished
                  </span>
                </Tooltip>
              );
            }
            const prog = getPersonTaskProgress(task);
            if (prog.total === 0) return <span className="font-mono text-xs text-slate-700 tabular-nums">NA</span>;
            return (
              <span className="font-mono text-xs text-slate-700 tabular-nums">
                {prog.completed}/{prog.total}
              </span>
            );
          }
        },
      });
    }

    return baseCols;
  }, [isAdmin, clientTab, taskStages, updateTaskStage]);

  const rowActions: TableRowAction<TaskEntity>[] = useMemo(() => {
    const actions: TableRowAction<TaskEntity>[] = [
      {
        label: clientTab === "tasks_by_me" || isAdmin ? "Edit Task" : "View Details",
        onClick: (task) => handleOpenTask(task),
      },
      {
        label: "Mark Completed",
        onClick: (task) => {
          updateTaskStage(task.id, "Task Completed", "task-stg-completed");
          toast.success(`Task ${task.code} marked completed`);
        },
      },
    ];

    // In My Tasks, no delete option is available; delete only in Tasks by me or Admin
    if (isAdmin || clientTab === "tasks_by_me" || isWorkflowFixed) {
      actions.push({
        label: "Delete",
        isDanger: true,
        onClick: (task) => {
          if (window.confirm(`Delete task ${task.code}?`)) {
            deleteTask(task.id);
            toast.success("Task deleted");
          }
        },
      });
    }

    return actions;
  }, [isAdmin, clientTab, updateTaskStage, deleteTask]);

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 w-full space-y-7">
        <PageHeader
          title={isWorkflowFixed ? (matchingFixedWorkflow?.name || activeTaskWorkflow.name || "Task Workflow") : "Tasks"}
          subtitle={
            isWorkflowFixed
              ? `Tasks, checklists, and deadline tracking for ${matchingFixedWorkflow?.name || activeTaskWorkflow.name}`
              : isAdmin
              ? "Corporate operational assignments, cross-organization delegation, and checklists"
              : "Clinical tasks, operational assignments, checklists, and deadline tracking"
          }
          actions={
            <HowItWorksButton
              label={isWorkflowFixed ? `How ${matchingFixedWorkflow?.name || activeTaskWorkflow.name} Works` : "How Tasks Works"}
              onClick={() => setShowHelp(true)}
            />
          }
        />

        {/* ── PageTopBar with Tabs (My Tasks vs Tasks by me), Workflow Switcher, Search, and New Task ── */}
        <PageTopBar
          modes={
            (!isAdmin && !isWorkflowFixed)
              ? [
                  { id: "my_tasks", label: "My Tasks", badge: myTasksCount },
                  { id: "tasks_by_me", label: "Tasks by me", badge: tasksByMeCount },
                ]
              : undefined
          }
          activeMode={clientTab}
          onModeChange={(id) => setClientTab(id as "my_tasks" | "tasks_by_me")}
          leftElement={
            // Workflow switcher only in "Tasks by me" for clients; hidden when workflow is fixed, in "My Tasks", and in Admin
            (!isAdmin && clientTab === "tasks_by_me" && !isWorkflowFixed) ? (
              <div className="flex items-center gap-3">
                {/* Task Workflow Switcher Dropdown */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowWorkflowDropdown((prev) => !prev)}
                    className="h-[36px] px-3.5 flex items-center gap-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 transition-colors shadow-2xs cursor-pointer shrink-0"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                    title="Switch Task Workflow"
                  >
                    <span className="truncate max-w-[200px] font-semibold text-gray-800">
                      {activeTaskWorkflow.name}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform ${showWorkflowDropdown ? "rotate-180" : ""}`} />
                  </button>

                  {showWorkflowDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowWorkflowDropdown(false)}
                      />
                      <div className="absolute top-full left-0 mt-1.5 w-60 bg-white border border-border rounded-xl shadow-xl z-50 py-1.5 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                        {taskWorkflows.map((wf) => {
                          const isSelected = selectedWorkflowId === wf.id;
                          return (
                            <button
                              key={wf.id}
                              type="button"
                              onClick={() => {
                                setSelectedWorkflowId(wf.id);
                                setShowWorkflowDropdown(false);
                              }}
                              className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${
                                isSelected ? "bg-primary/10 text-primary font-semibold" : "text-gray-700 hover:bg-slate-50"
                              }`}
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <span className="truncate">{wf.name}</span>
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
          searchPlaceholder="Search tasks by title, ID, responsible, observer, or project..."
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          primaryAction={
            (!isAdmin && clientTab === "my_tasks" && !isWorkflowFixed)
              ? undefined
              : {
                  label: "New Task",
                  icon: <Plus className="w-4 h-4" />,
                  onClick: () => {
                    if (isAdmin) {
                      setTaskToEdit(null);
                      setQuickDraftForDrawer(null);
                      setShowQuickCreate(true);
                    } else {
                      setQuickDraftForDrawer(null);
                      setShowQuickCreateModal(true);
                    }
                  },
                }
          }
          afterPrimaryAction={
            (!isAdmin && clientTab === "tasks_by_me" && !isWorkflowFixed) ? (
              <WorkflowGearDropdown
                entityType="task"
                processId={activeTaskWorkflow?.id}
                processName={activeTaskWorkflow?.name || "Tasks"}
              />
            ) : undefined
          }
        />

        {/* ── Main Viewport: Standard 32px Table ── */}
        <TableComponent<TaskEntity>
          data={filteredTasks}
          columns={columns}
          getRowId={(t) => t.id}
          rowActions={rowActions}
          onRowClick={(task) => handleOpenTask(task)}
          emptyMessage="No tasks found matching your filters."
        />
      </div>

      {/* ── Quick Create Task Popup ── */}
      <TaskQuickCreateModal
        isOpen={showQuickCreateModal}
        onClose={() => setShowQuickCreateModal(false)}
        onCreateTask={createTask}
        onOpenDetailedForm={(draft) => {
          setShowQuickCreateModal(false);
          setTaskToEdit(null);
          setQuickDraftForDrawer(draft);
          setShowQuickCreate(true);
        }}
        defaultWorkflowId={activeTaskWorkflow?.id}
        defaultWorkflowName={activeTaskWorkflow?.name}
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
        taskToEdit={taskToEdit}
        initialDraft={quickDraftForDrawer}
        isAdmin={isAdmin}
        taskStages={taskStages}
        defaultWorkflowName={activeTaskWorkflow.name}
        defaultWorkflowId={activeTaskWorkflow.id}
      />

      {/* Page-level How It Works Modal */}
      <HowItWorksModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How Tasks Works"
        summary="Tasks help you delegate operational assignments, track clinical checklists, and coordinate with team members across workflow stages."
        bullets={[
          "Track personal assignments in 'My Tasks' and delegated assignments in 'Tasks by me'",
          "Move tasks through customizable pipeline stages with visual progress tracking",
          "Attach interactive checklists and assign items to specific team members",
          "Filter and search tasks by workflow, urgency, priority, and assignees",
        ]}
        guideUrl="/guide/tasks"
      />
    </div>
  );
}
