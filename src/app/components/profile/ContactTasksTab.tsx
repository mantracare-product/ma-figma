import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ChevronDown, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageTopBar } from "../layout/PageTopBar";
import TableComponent, { type TableColumn, type TableRowAction } from "../ui/TableComponent";
import { Tooltip } from "../ui/Tooltip";
import { SegmentedStageBar } from "../common/SegmentedStageBar";
import TaskQuickCreateDrawer from "../tasks/TaskQuickCreateDrawer";
import TaskQuickCreateModal, { type QuickTaskDraft } from "../tasks/TaskQuickCreateModal";
import TaskFormFillModal from "../tasks/TaskFormFillModal";
import { getPendingRequiredForms } from "../../../lib/taskFormsStore";
import {
  getTaskOverallProgress,
  useTasks,
} from "../../../lib/tasksStore";
import { useTaskTemplates } from "../../../lib/taskTemplatesStore";
import { useProcessStore, DEFAULT_ENTITY_PROCESSES, DEFAULT_TASK_PROCESSES } from "../../../lib/useProcessStore";
import { useTeamMembers } from "../../../lib/teamStore";
import { useAuth } from "../../context/AuthContext";
import type { TaskEntity } from "../../../types/task";

interface ContactTasksTabProps {
  clientId: string;
  clientName: string;
}

export default function ContactTasksTab({ clientId, clientName }: ContactTasksTabProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [pendingFormModal, setPendingFormModal] = useState<{ task: TaskEntity; formId: number } | null>(null);
  const {
    tasks,
    createTask,
    createMultipleTasks,
    updateTask,
    deleteTask,
    updateTaskStage,
  } = useTasks();
  const { createTemplate } = useTaskTemplates();
  const { teamMembers } = useTeamMembers();
  const { processes: allProcesses } = useProcessStore();

  const currentUserName = user?.name || teamMembers[0]?.name || "Admin";

  const taskWorkflows = useMemo(() => {
    const taskProcs = allProcesses.filter(
      (p: any) => (p.targetEntity === "task" || p.id.startsWith("proc-task-")) && p.status !== "paused"
    );
    if (taskProcs.length > 0) return taskProcs;
    return DEFAULT_TASK_PROCESSES;
  }, [allProcesses]);

  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>("all");
  const [showWorkflowDropdown, setShowWorkflowDropdown] = useState(false);

  const activeTaskWorkflow = useMemo(() => {
    if (selectedWorkflowId === "all") return taskWorkflows[0] || DEFAULT_ENTITY_PROCESSES.task;
    return taskWorkflows.find((w) => w.id === selectedWorkflowId) || taskWorkflows[0] || DEFAULT_ENTITY_PROCESSES.task;
  }, [taskWorkflows, selectedWorkflowId]);

  const taskStages = useMemo(() => {
    return activeTaskWorkflow?.stages && activeTaskWorkflow.stages.length > 0
      ? activeTaskWorkflow.stages
      : DEFAULT_ENTITY_PROCESSES.task.stages;
  }, [activeTaskWorkflow]);

  const getTaskStages = (t: TaskEntity) => {
    if (t.workflowId) {
      const match = taskWorkflows.find((w) => w.id === t.workflowId);
      if (match?.stages && match.stages.length > 0) return match.stages;
    }
    return taskStages;
  };

  const [searchQuery, setSearchQuery] = useState("");
  const [showQuickCreateModal, setShowQuickCreateModal] = useState(false);
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [quickDraftForDrawer, setQuickDraftForDrawer] = useState<QuickTaskDraft | null>(null);
  const [taskToEdit, setTaskToEdit] = useState<TaskEntity | null>(null);

  const contactTasks = useMemo(() => {
    const cid = String(clientId);
    const cname = clientName.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.scopeLevel === "admin") return false;
      const matchesClientId =
        String(t.assignee?.clientId || "") === cid ||
        t.responsiblePeople?.some((r) => r.type === "contact" && String(r.id) === cid) ||
        t.assignees?.some((a) => String(a.clientId || "") === cid);
      const matchesPortalName =
        t.scopeLevel === "portal" &&
        Boolean(cname) &&
        (t.assignee?.assigneeName || "").trim().toLowerCase() === cname;
      return Boolean(matchesClientId || matchesPortalName);
    });
  }, [tasks, clientId, clientName]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contactTasks.filter((t) => {
      if (selectedWorkflowId !== "all" && t.workflowId && t.workflowId !== selectedWorkflowId) {
        return false;
      }
      if (!q) return true;
      return `${t.code} ${t.title} ${t.description || ""} ${t.workflowName || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [contactTasks, searchQuery, selectedWorkflowId]);

  const handleOpenTask = (t: TaskEntity) => {
    navigate(`/tasks/${t.id}`);
  };

  const columns: TableColumn<TaskEntity>[] = useMemo(() => {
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

    return [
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
        key: "assignee",
        header: "RESPONSIBLE",
        width: "180px",
        minWidth: "180px",
        align: "left",
        render: (task) => {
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
        width: "170px",
        minWidth: "160px",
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
      },
      {
        key: "observers",
        header: "OBSERVERS",
        width: "170px",
        minWidth: "160px",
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
      },
      {
        key: "deadline",
        header: "DEADLINE",
        width: "150px",
        minWidth: "150px",
        align: "left",
        render: (task) => (
          <span className="font-mono text-xs text-fg-secondary tabular-nums truncate block">
            {task.deadline || "NA"}
          </span>
        ),
      },
      {
        key: "checklists",
        header: "CHECKLIST",
        width: "140px",
        minWidth: "120px",
        align: "left",
        render: (task) => {
          const overall = getTaskOverallProgress(task);
          const completedCount = overall.breakdown.reduce((s, b) => s + b.completed, 0);
          const totalCount = overall.breakdown.reduce((s, b) => s + b.total, 0);
          if (totalCount === 0) {
            return <span className="text-xs text-fg-subtle">—</span>;
          }
          return (
            <span className="text-xs font-medium text-fg-secondary tabular-nums">
              {completedCount}/{totalCount}
            </span>
          );
        },
      },
    ];
  }, [teamMembers, currentUserName, taskWorkflows, taskStages]);

  const rowActions: TableRowAction<TaskEntity>[] = [
    {
      label: "Open Task",
      onClick: (t) => handleOpenTask(t),
    },
    {
      label: "Edit Task",
      onClick: (t) => {
        setTaskToEdit(t);
        setQuickDraftForDrawer(null);
        setShowQuickCreate(true);
      },
    },
    {
      label: "Mark Done",
      onClick: (t) => {
        const pendingForms = getPendingRequiredForms(t);
        if (pendingForms.length > 0) {
          toast.info(`Please fill and submit "${pendingForms[0].formName}" first`);
          setPendingFormModal({ task: t, formId: pendingForms[0].formId });
          return;
        }
        updateTaskStage(t.id, "Task Completed", "task-stg-completed");
        toast.success(`Task ${t.code} marked as done`);
      },
    },
    {
      label: "Delete",
      isDanger: true,
      onClick: (t) => {
        deleteTask(t.id);
        toast.success(`Deleted ${t.code}`);
      },
    },
  ];

  return (
    <div className="space-y-4">
      <PageTopBar
        leftElement={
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
              <ChevronDown
                className={`w-3.5 h-3.5 text-fg-subtle-alt shrink-0 transition-transform ${
                  showWorkflowDropdown ? "rotate-180" : ""
                }`}
              />
            </button>

            {showWorkflowDropdown && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowWorkflowDropdown(false)} />
                <div className="absolute top-full left-0 mt-1.5 w-60 bg-surface border border-border rounded-xl shadow-xl z-50 py-1.5 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedWorkflowId("all");
                      setShowWorkflowDropdown(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${
                      selectedWorkflowId === "all"
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-fg-secondary-alt hover:bg-surface-subtle"
                    }`}
                  >
                    <span>All Categories</span>
                    {selectedWorkflowId === "all" && <Check className="w-3.5 h-3.5" />}
                  </button>
                  {taskWorkflows.map((wf) => (
                    <button
                      key={wf.id}
                      type="button"
                      onClick={() => {
                        setSelectedWorkflowId(wf.id);
                        setShowWorkflowDropdown(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${
                        selectedWorkflowId === wf.id
                          ? "bg-primary/10 text-primary font-semibold"
                          : "text-fg-secondary-alt hover:bg-surface-subtle"
                      }`}
                    >
                      <span className="truncate">
                        {wf.name === "Task Workflow" ? "General Tasks" : wf.name}
                      </span>
                      {selectedWorkflowId === wf.id && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        }
        showSearch={true}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search tasks..."
        primaryAction={{
          label: "New Task",
          icon: <Plus className="w-4 h-4" />,
          onClick: () => setShowQuickCreateModal(true),
        }}
      />

      <TableComponent<TaskEntity>
        data={filteredTasks}
        columns={columns}
        getRowId={(t) => t.id}
        rowActions={rowActions}
        onRowClick={(t) => handleOpenTask(t)}
        emptyMessage={`No tasks assigned to ${clientName} yet. Click '+ New Task' to create one.`}
      />

      {/* Quick Create Task Popup */}
      <TaskQuickCreateModal
        isOpen={showQuickCreateModal}
        onClose={() => setShowQuickCreateModal(false)}
        onCreateTask={createTask}
        onSaveAsTemplate={(tplData) => {
          createTemplate(tplData);
          toast.success(`Template "${tplData.title}" saved`);
        }}
        onOpenDetailedForm={(draft) => {
          setShowQuickCreateModal(false);
          setTaskToEdit(null);
          setQuickDraftForDrawer(draft);
          setShowQuickCreate(true);
        }}
        defaultWorkflowId={selectedWorkflowId === "all" ? taskWorkflows[0]?.id : activeTaskWorkflow?.id}
        defaultWorkflowName={selectedWorkflowId === "all" ? taskWorkflows[0]?.name : activeTaskWorkflow?.name}
        taskStages={taskStages}
        defaultAssigneeContactId={String(clientId)}
      />

      {/* Advanced Settings / Edit Task Drawer */}
      <TaskQuickCreateDrawer
        isOpen={showQuickCreate}
        onClose={() => {
          setShowQuickCreate(false);
          setQuickDraftForDrawer(null);
          setTaskToEdit(null);
        }}
        onCreateTask={createTask}
        onCreateMultipleTasks={createMultipleTasks}
        onUpdateTask={updateTask}
        taskToEdit={taskToEdit}
        initialDraft={quickDraftForDrawer}
        taskStages={taskStages}
        defaultWorkflowName={selectedWorkflowId === "all" ? taskWorkflows[0]?.name : activeTaskWorkflow?.name}
        defaultWorkflowId={selectedWorkflowId === "all" ? taskWorkflows[0]?.id : activeTaskWorkflow?.id}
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
