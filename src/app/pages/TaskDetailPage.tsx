import React, { useRef, useMemo, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router";
import {
  ArrowLeft,
  Check,
  CheckSquare,
  CheckCircle2,
  Star,
  Trash2,
  FileCode,
  AlertTriangle,
  Lock,
  Share2,
  Calendar,
  Clock,
  Eye,
  User,
  Users,
  ExternalLink,
  Download,
  FileText,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Play,
  ListTodo,
} from "lucide-react";
import PageHeader from "../components/layout/PageHeader";
import {
  useTasks,
  getPersonTaskProgress,
  getTaskOverallProgress,
} from "../../lib/tasksStore";
import { getEmbedVideoUrl, markNurtureCompleted, markNurtureStarted, isNurtureVisibleTo } from "../../lib/taskNurtureStore";
import { TaskEntity, TaskStatus, TaskStudioItem } from "../../types/task";
import { useProcessStore, DEFAULT_TASK_PROCESSES, DEFAULT_ENTITY_PROCESSES, Stage } from "../../lib/useProcessStore";
import { useTeamMembers } from "../../lib/teamStore";
import { useAuth } from "../context/AuthContext";
import ShareTaskDrawer from "../components/tasks/ShareTaskDrawer";
import { CompleteTaskConfirmModal } from "../components/tasks/CompleteTaskConfirmModal";
import TaskFormsSection from "../components/tasks/TaskFormsSection";
import TaskFormFillModal from "../components/tasks/TaskFormFillModal";
import PendingFormPromptModal from "../components/tasks/PendingFormPromptModal";
import { getPendingRequiredForms, isFormSubmittedForTask, useTaskFormSubmissions } from "../../lib/taskFormsStore";
import { getCompletionBlockReason } from "../../lib/tasksStore";
import { CircularProgressRing } from "../components/ui/CircularProgressRing";
import { toast } from "sonner";

export default function TaskDetailPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");
  const { user } = useAuth();
  const { teamMembers } = useTeamMembers();

  const {
    tasks,
    updateTask,
    deleteTask,
    toggleTaskStatus,
    updateTaskStage,
    toggleStudioItemCompletion,
  } = useTasks();
  const [pendingFormModal, setPendingFormModal] = useState<{ formId: number; itemId?: string } | null>(null);
  const [pendingFormPrompt, setPendingFormPrompt] = useState<{
    formId: number;
    formName: string;
    itemId?: string;
  } | null>(null);

  const { processes } = useProcessStore();
  const taskWorkflows = useMemo(() => {
    const list = processes.filter((p) => p.entityType === "task");
    return list.length > 0 ? list : DEFAULT_TASK_PROCESSES;
  }, [processes]);

  const task = useMemo(() => {
    if (!taskId) return null;
    return tasks.find((t) => t.id === taskId) || null;
  }, [taskId, tasks]);

  // Current persona for permission scoping & completion
  const currentUserName = user?.name || (isAdmin ? "Platform Administrator" : "Dr. Alistair Mehta");
  const currentUserId = (user as any)?.id || (isAdmin ? "admin-1" : "usr-lead-physician");

  const isAssignedToUser = (t: TaskEntity) => {
    if (!isAdmin && t.scopeLevel === "admin") {
      return true;
    }
    if (isNurtureVisibleTo(t, isAdmin ? "admin" : "client")) {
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
      t.responsiblePeople &&
      t.responsiblePeople.some((p) => {
        const pName = (p.name || "").toLowerCase();
        return pName.includes(u) || u.includes(pName) || pName.includes("alistair");
      })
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
    return false;
  };

  // "for the task that i created show the task edititng drawere only , for the task assigned to me show pages"
  React.useEffect(() => {
    if (task && !isAssignedToUser(task)) {
      navigate(isAdmin ? `/admin/tasks?editTaskId=${task.id}` : `/tasks?editTaskId=${task.id}`, { replace: true });
    }
  }, [task, isAdmin, navigate]);

  // Determine stage options
  const taskStages = useMemo<Stage[]>(() => {
    if (task?.workflowId) {
      const match = taskWorkflows.find((w) => w.id === task.workflowId);
      if (match?.stages && match.stages.length > 0) return match.stages;
    }
    return DEFAULT_ENTITY_PROCESSES.task?.stages || [
      { id: "task-stg-created", name: "Task Created", description: "Created", status: "active" },
      { id: "task-stg-in-progress", name: "Task Started", description: "In Progress", status: "active" },
      { id: "task-stg-completed", name: "Task Completed", description: "Completed", status: "active" },
      { id: "task-stg-overdue", name: "Task Overdue", description: "Overdue", status: "active" },
    ];
  }, [task, taskWorkflows]);

  const [showShareDrawer, setShowShareDrawer] = useState(false);
  const [showPeopleBreakdown, setShowPeopleBreakdown] = useState(false);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  useTaskFormSubmissions(task?.id || ""); // re-render when a required form is submitted

  const backUrl = isAdmin ? "/admin/tasks" : "/tasks";

  // 1. Not Found State
  if (!task) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="bg-surface border border-line rounded-2xl p-8 max-w-md w-full text-center shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-surface-muted flex items-center justify-center mx-auto text-fg-muted">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
              Task Not Found
            </h2>
            <p className="text-xs text-fg-muted mt-1">
              The task you are attempting to view may have been removed or does not exist.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(backUrl)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis-soft text-fg-on-emphasis text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Tasks</span>
          </button>
        </div>
      </div>
    );
  }

  // 2. Permission Check
  const isAssigned = isAssignedToUser(task);
  const isMyTask = !isAdmin && isAssigned;
  const isCompleted = task.status === "completed";

  // Progress computations
  const myProgress = getPersonTaskProgress(task, currentUserId) || getPersonTaskProgress(task, currentUserName);
  const overallProgress = getTaskOverallProgress(task);

  // Mark item done handler (per-person)
  const handleToggleItemDone = (item: TaskStudioItem) => {
    const wasDone = !!(item.completion?.[currentUserId]?.done || item.completion?.[currentUserName]?.done);
    if (!wasDone && item.resource?.type === "form" && item.resource.value) {
      if (!isFormSubmittedForTask(task.id, item.resource.value)) {
        setPendingFormPrompt({
          formId: Number(item.resource.value),
          formName: item.resource.name || "Attached Form",
          itemId: item.id,
        });
        return;
      }
    }
    toggleStudioItemCompletion(task.id, item.id, currentUserId, currentUserName);
    if (task.taskType === "feature_nurture") {
      if (!wasDone) {
        const remainingOtherIncomplete = items.filter(
          (it) =>
            it.id !== item.id &&
            !(it.completion?.[currentUserId]?.done || it.completion?.[currentUserName]?.done)
        );
        if (remainingOtherIncomplete.length === 0) {
          markNurtureCompleted(task.id, currentUserId);
          toast.success(`Completed "${item.title}" — Feature nurture marked complete ✓`);
          return;
        }
        markNurtureStarted(task.id, currentUserId);
      } else {
        markNurtureStarted(task.id, currentUserId);
      }
    }
    if (!wasDone) {
      toast.success(`Completed "${item.title}"`);
    } else {
      toast.info(`Marked "${item.title}" incomplete`);
    }
  };

  const items: TaskStudioItem[] =
    task.studioItems && task.studioItems.length > 0
      ? task.studioItems
      : (task.checklists || []).flatMap((chk, cIdx) =>
          (chk.items || []).map((c, iIdx) => ({
            id: c.id,
            title: c.text,
            description: c.description,
            checklistId: chk.id,
            checklistTitle: chk.title || "Checklist",
            resource: c.resource,
            isImportant: c.isImportant,
            order: cIdx * 100 + iIdx,
          }))
        );
  const checklistGroups = (() => {
    const groups: Array<{ id: string; title: string; items: TaskStudioItem[] }> = [];
    const map = new Map<string, { id: string; title: string; items: TaskStudioItem[] }>();
    items.forEach((item) => {
      const key = item.checklistId || item.checklistTitle || "default";
      const title = item.checklistTitle || "Checklist #1";
      let group = map.get(key);
      if (!group) {
        group = { id: key, title, items: [] };
        map.set(key, group);
        groups.push(group);
      }
      group.items.push(item);
    });
    return groups;
  })();
  const isStarted = task.status === "in_progress" || task.stageName === "Task Started";
  const incompleteItems = items.filter(
    (item) => !(item.completion?.[currentUserId]?.done || item.completion?.[currentUserName]?.done)
  );
  const completedItemsCount = items.length - incompleteItems.length;

  const handleStartTask = () => {
    if (task.taskType === "feature_nurture") {
      markNurtureStarted(task.id, currentUserId);
      toast.success("Task started");
      return;
    }
    const inProgressStage = taskStages.find(
      (s) => s.systemCategory === "in_progress" || s.name.toLowerCase() === "task started"
    );
    updateTask(task.id, {
      status: "in_progress",
      stageId: inProgressStage?.id || "task-stg-in-progress",
      stageName: inProgressStage?.name || "Task Started",
    });
    toast.success("Task started");
  };

  const completeTaskNow = (markRemaining: boolean) => {
    const now = new Date().toLocaleString();
    if (task.taskType === "feature_nurture") {
      const updatedStudioItems = markRemaining
        ? items.map((item) => {
            const alreadyDone = !!(
              item.completion?.[currentUserId]?.done || item.completion?.[currentUserName]?.done
            );
            if (alreadyDone) return item;
            return {
              ...item,
              completion: {
                ...(item.completion || {}),
                [currentUserId]: { done: true, doneAt: now },
              },
            };
          })
        : items;
      updateTask(task.id, {
        studioItems: updatedStudioItems,
        status: "completed",
        stageId: "task-stg-completed",
        stageName: "Task Completed",
      });
      markNurtureCompleted(task.id, currentUserId);
      toast.success("Task marked as completed");
      return;
    }
    const completedStage = taskStages.find(
      (s) => s.systemCategory === "completed" || s.name.toLowerCase() === "task completed"
    );
    const updatedStudioItems = markRemaining
      ? items.map((item) => {
          const alreadyDone = !!(
            item.completion?.[currentUserId]?.done || item.completion?.[currentUserName]?.done
          );
          if (alreadyDone) return item;
          return {
            ...item,
            completion: {
              ...(item.completion || {}),
              [currentUserId]: { done: true, doneAt: now },
              ...(currentUserName ? { [currentUserName]: { done: true, doneAt: now } } : {}),
            },
          };
        })
      : items;

    updateTask(task.id, {
      ...(markRemaining ? { studioItems: updatedStudioItems } : {}),
      status: "completed",
      stageId: completedStage?.id || "task-stg-completed",
      stageName: completedStage?.name || "Task Completed",
    });
    setShowCompleteConfirm(false);
    toast.success("Task marked as done");
  };

  const blockReason = task ? getCompletionBlockReason(task) : null;

  const handleMarkTaskDoneClick = () => {
    if (task) {
      const pendingForms = getPendingRequiredForms(task);
      if (pendingForms.length > 0) {
        const firstForm = pendingForms[0];
        const matchingItem = items.find(
          (it) => it.resource?.type === "form" && Number(it.resource.value) === firstForm.formId
        );
        setPendingFormPrompt({
          formId: firstForm.formId,
          formName: firstForm.formName,
          itemId: matchingItem?.id,
        });
        return;
      }
    }
    if (blockReason) {
      toast.error(blockReason);
      return;
    }
    if (incompleteItems.length > 0) {
      setShowCompleteConfirm(true);
    } else {
      completeTaskNow(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas pb-16">
      <PageHeader
        title={task.code ? `${task.code}: ${task.title}` : task.title}
        hideHowItWorks
        subtitle={
          isMyTask
            ? `Assigned to you • Created ${task.createdAt}`
            : `Workflow: ${task.workflowName || "Clinical & Operational Tasks"} • Created ${task.createdAt}`
        }
      />

      {/* ── Main Viewport: ONE CENTERED COLUMN (No right sidebar anywhere) ── */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-in fade-in duration-150">
        {/* Above the first block: Back button & Top Actions */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate(backUrl)}
            className="inline-flex items-center gap-2 text-xs font-bold text-fg-tertiary hover:text-fg transition-colors cursor-pointer group"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <ArrowLeft className="w-4 h-4 text-fg-subtle group-hover:text-fg-secondary transition-transform group-hover:-translate-x-0.5" />
            <span>Back to Tasks</span>
          </button>

          <div className="flex items-center gap-2">
            {/* Share & Delete: ONLY in Tasks by me or Admin; NEVER in My Tasks */}
            {!isMyTask && (
              <>
                <button
                  type="button"
                  onClick={() => setShowShareDrawer(true)}
                  className="px-3 py-1.5 rounded-xl border border-line-alt bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Share task"
                >
                  <Share2 className="w-3.5 h-3.5 text-fg-muted" />
                  <span>Share</span>
                </button>

                {(isAdmin || task.creator?.name?.toLowerCase().includes("admin")) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Permanently delete task ${task.code}?`)) {
                        deleteTask(task.id);
                        toast.success("Task deleted");
                        navigate(backUrl);
                      }
                    }}
                    className="p-1.5 rounded-xl border border-line-alt bg-surface hover:bg-accent-rose-50 text-fg-subtle hover:text-accent-rose-fg-600 transition-colors cursor-pointer shadow-2xs"
                    title="Delete Task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </>
            )}

            {/* Important badge (single star pill; clickable to toggle when !isMyTask) */}
            {(task.isImportant || !isMyTask) && (
              <button
                type="button"
                disabled={isMyTask}
                onClick={() => {
                  if (isMyTask) return;
                  updateTask(task.id, { isImportant: !task.isImportant });
                  toast.success(task.isImportant ? "Unmarked important" : "Marked as important");
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors ${
                  task.isImportant
                    ? "bg-warning-50 text-warning-fg-800 border-warning-200/80"
                    : "bg-surface text-fg-muted border-line hover:border-warning-200 hover:text-warning-fg-600"
                } ${!isMyTask ? "cursor-pointer" : "cursor-default"}`}
                title={task.isImportant ? "Important" : "Mark as important"}
              >
                <Star className={`w-3 h-3 ${task.isImportant ? "fill-warning-fg-500 text-warning-fg-500" : "text-fg-subtle"}`} />
                <span>Important</span>
              </button>
            )}
          </div>
        </div>

        {/* ── 1. FIRST BLOCK: "TASK INFO" (Matches clean Client Portal card) ── */}
        <div className="bg-surface rounded-3xl border border-line/90 p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[11px] font-semibold text-fg-muted">
                  {task.code}
                </span>
                {!isMyTask && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary-50 text-brand-fg border border-primary-200/60">
                    {task.stageName || "Task Created"}
                  </span>
                )}
              </div>

              <h1
                className="text-xl sm:text-2xl font-bold text-fg tracking-tight leading-snug"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {task.title}
              </h1>

              <p className="text-xs text-fg-muted">
                Assigned by {task.creator?.name || "your team"} • {task.createdAt}
              </p>
            </div>

            <div className="shrink-0 flex items-center">
              <CircularProgressRing
                value={isMyTask ? myProgress.completed : overallProgress.finishedPeopleCount}
                max={isMyTask ? myProgress.total : overallProgress.totalPeopleCount}
                size={36}
                strokeWidth={3.5}
                indicatorColor={
                  (isMyTask ? myProgress.isFinished : overallProgress.isAllDone)
                    ? "#10b981"
                    : "#1456f0"
                }
              />
            </div>
          </div>

          {/* Description */}
          {task.description && (
            <div className="px-4 py-3 rounded-lg bg-surface-subtle/80 border border-line/80 text-xs sm:text-sm text-fg-secondary leading-relaxed">
              {task.description}
            </div>
          )}

          {/* Task Details Strip & Actions */}
          <div className="flex items-center justify-between gap-4 flex-wrap pt-2 border-t border-line-subtle text-xs text-fg-tertiary">
            <div className="flex items-center gap-4 flex-wrap">
              {!isAdmin && task.deadline && (
                <div className="flex items-center gap-1.5 font-medium">
                  <Calendar className="w-4 h-4 text-primary-fg-600" />
                  <span>Due: {task.deadline}</span>
                </div>
              )}

              {items.length > 0 && (
                <div className="flex items-center gap-1.5 font-medium">
                  <Clock className="w-4 h-4 text-fg-subtle" />
                  <span>
                    {isMyTask
                      ? `${myProgress.completed}/${myProgress.total} items completed (${myProgress.percent}%)`
                      : `${overallProgress.finishedPeopleCount}/${overallProgress.totalPeopleCount} people finished`}
                  </span>
                </div>
              )}

              {task.observers && task.observers.length > 0 && (
                <div className="flex items-center gap-1.5 font-medium">
                  <Eye className="w-4 h-4 text-warning-fg-500" />
                  <span>
                    Observers: {task.observers.map((o) => o.name).join(", ")}
                  </span>
                </div>
              )}

              {!isMyTask && overallProgress.breakdown.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowPeopleBreakdown(!showPeopleBreakdown)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-fg hover:underline cursor-pointer"
                >
                  <span>{showPeopleBreakdown ? "Hide breakdown" : "View breakdown"}</span>
                  {showPeopleBreakdown ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isStarted && !isCompleted && (
                <button
                  type="button"
                  onClick={handleStartTask}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-brand-fg" />
                  <span>Start</span>
                </button>
              )}

              {!isCompleted ? (
                <button
                  type="button"
                  onClick={handleMarkTaskDoneClick}
                  title={blockReason || undefined}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Mark as done</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-success-50 text-success-fg-700 border border-success-200/80">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success-fg-600" />
                  <span>Completed</span>
                </span>
              )}
            </div>
          </div>

          {/* Expandable Per-Person Breakdown (Tasks by me) */}
          {!isMyTask && showPeopleBreakdown && (
            <div className="pt-3 border-t border-line/60 space-y-2 animate-in fade-in duration-150">
                {overallProgress.breakdown.map((b) => (
                  <div
                    key={b.person.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-surface border border-line/80 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-emphasis-soft text-fg-on-emphasis flex items-center justify-center font-bold text-[9px]">
                        {b.person.name.charAt(0)}
                      </div>
                      <span className="font-semibold text-fg-soft">{b.person.name}</span>
                      {b.person.role && <span className="text-[10px] text-fg-subtle">({b.person.role})</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-fg-tertiary tabular-nums">
                        {b.completed}/{b.total} items
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          b.isFinished
                            ? "bg-success-50 text-success-fg-700 border border-success-200"
                            : "bg-surface-muted text-fg-tertiary"
                        }`}
                      >
                        {b.isFinished ? "Done" : `${b.percent}%`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
        </div>

        {/* ── Forms attached to this task ── */}
        <TaskFormsSection task={task} submittedBy={currentUserName || "Team member"} />

        {/* ── 2. BELOW IT: CHECKLISTS ── */}
        {items.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2
              className="text-xs font-bold uppercase tracking-wider text-fg-muted"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Checklists ({items.length})
            </h2>
            <span className="text-xs text-fg-subtle">
              Each member completes their own copy
            </span>
          </div>

          <div className="space-y-4">
            {checklistGroups.map((group) => {
              const groupDone = group.items.filter(
                (it) => !!(it.completion?.[currentUserId]?.done || it.completion?.[currentUserName]?.done)
              ).length;
              return (
                <div
                  key={group.id}
                  className="bg-surface rounded-2xl border border-line/90 shadow-xs p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
                    <div className="flex items-center gap-2">
                      <ListTodo className="w-4 h-4 text-brand-fg" />
                      <span className="text-xs sm:text-sm font-bold text-fg">{group.title}</span>
                    </div>
                    <span className="text-[11px] font-medium text-fg-muted">
                      {groupDone}/{group.items.length} done
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {group.items.map((item, index) => {
              const isDoneByMe = !!(
                item.completion?.[currentUserId]?.done ||
                item.completion?.[currentUserName]?.done
              );
              const isSequential = task.taskType === "feature_nurture" || Boolean(task.nurture?.enabled);
              const prevItem = index > 0 ? group.items[index - 1] : null;
              const isPrevDone = !prevItem || !!(
                prevItem.completion?.[currentUserId]?.done ||
                prevItem.completion?.[currentUserName]?.done
              );
              const isLocked = isSequential && index > 0 && !isPrevDone;

              return (
                <div
                  key={item.id}
                  className={`bg-surface rounded-2xl border transition-all shadow-xs p-5 space-y-3.5 ${
                    isLocked
                      ? "border-line/70 bg-surface-subtle/70 opacity-65"
                      : isDoneByMe
                      ? "border-success-200/80 bg-success-50/20"
                      : "border-line/90 hover:border-line-strong"
                  }`}
                >
                  {/* Item Row Header: Number, Star, Title, and Mark As Done Button */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 mt-0.5 ${
                          isDoneByMe
                            ? "bg-success-600 text-fg-on-emphasis"
                            : "bg-surface-muted text-fg-secondary border border-line"
                        }`}
                      >
                        {isDoneByMe ? "✓" : index + 1}
                      </span>

                      <div className="min-w-0 flex-1">
                        <h3
                          className={`text-sm font-bold leading-snug ${
                            isDoneByMe ? "line-through text-fg-muted" : "text-fg"
                          }`}
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          {item.title}
                        </h3>

                        {item.description && (
                          <p className="text-xs text-fg-tertiary mt-1 leading-relaxed">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Star + Action: Mark as done / Undo button */}
                    <div className="flex items-center gap-2 shrink-0">
                      {item.isImportant && (
                        <Star className="w-4 h-4 text-warning-fg-500 fill-warning-fg-500 shrink-0" />
                      )}
                      {isLocked ? (
                        <span className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 bg-surface-muted text-fg-muted border border-line shrink-0">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Complete step {index} first</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleItemDone(item)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer shrink-0 ${
                            isDoneByMe
                              ? "bg-success-600 hover:bg-success-700 text-fg-on-emphasis"
                              : "bg-surface hover:bg-success-50 text-fg-secondary border border-line-strong hover:border-success-300 hover:text-success-fg-700"
                          }`}
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          {isDoneByMe ? (
                            <>
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>Done</span>
                              <span className="text-[10px] opacity-75 ml-0.5">(Undo)</span>
                            </>
                          ) : (
                            <>
                              <CheckSquare className="w-3.5 h-3.5 text-fg-subtle" />
                              <span>Mark as done</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* ── Resource Rendering ── */}
                  {!isLocked && item.resource && item.resource.value && (
                    <div className="pt-1 w-full">
                      {/* Image Resource */}
                      {item.resource.type === "image" && (
                        <div className="w-full rounded-xl overflow-hidden border border-line bg-surface-subtle">
                          <img
                            src={item.resource.value}
                            alt={item.title}
                            className="w-full h-auto max-h-[560px] object-contain"
                          />
                        </div>
                      )}

                      {/* Video Resource */}
                      {item.resource.type === "video" && (() => {
                        const embedUrl = getEmbedVideoUrl(item.resource.value);
                        return embedUrl ? (
                          <div className="w-full rounded-xl overflow-hidden border border-line bg-scrim">
                            <iframe
                              src={embedUrl}
                              title={item.title}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              className="w-full aspect-video max-h-[560px] border-0"
                            />
                          </div>
                        ) : (
                          <div className="w-full rounded-xl overflow-hidden border border-line bg-scrim">
                            <video
                              src={item.resource.value}
                              controls
                              className="w-full aspect-video max-h-[560px]"
                            />
                          </div>
                        );
                      })()}

                      {/* URL Resource */}
                      {item.resource.type === "url" && (
                        <a
                          href={item.resource.value}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-primary-50/70 border border-primary-200/70 text-xs font-semibold text-brand-fg hover:bg-primary-100/60 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{item.resource.value}</span>
                        </a>
                      )}

                      {/* File Resource */}
                      {item.resource.type === "file" && (
                        <a
                          href={item.resource.value}
                          download={item.resource.name || "document"}
                          className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-xs font-medium text-fg-soft transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 text-fg-muted shrink-0" />
                            <span className="truncate font-semibold">{item.resource.name || "Download Attachment"}</span>
                            {item.resource.size && (
                              <span className="text-[10px] text-fg-subtle font-mono">({item.resource.size})</span>
                            )}
                          </div>
                          <Download className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                        </a>
                      )}

                      {/* HTML Block Resource */}
                      {item.resource.type === "html" && (
                        <div className="w-full rounded-xl border border-line/90 overflow-hidden bg-surface p-3">
                          <iframe
                            srcDoc={`<style>html,body{margin:0!important;padding:0!important;width:100%!important;height:auto!important;min-height:0!important;box-sizing:border-box;font-family:Inter,system-ui,sans-serif;}*,*::before,*::after{box-sizing:border-box;}body>div,body>table,body>section,body>article,body>main,body>center{max-width:100%!important;width:100%!important;margin:0!important;}img,table,video{max-width:100%;height:auto;}</style>${item.resource.value}`}
                            sandbox="allow-same-origin"
                            title={item.title}
                            onLoad={(e) => {
                              const doc = e.currentTarget.contentWindow?.document;
                              const h = doc?.body?.scrollHeight || doc?.documentElement?.scrollHeight;
                              if (h) {
                                e.currentTarget.style.height = `${h}px`;
                              }
                            }}
                            className="w-full block border-0"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* ── RESOURCES & FILES ── */}
        {task.attachments && task.attachments.length > 0 && (
          <div className="space-y-3">
            <h2
              className="text-xs font-bold uppercase tracking-wider text-fg-muted px-1"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Resources &amp; Files ({task.attachments.length})
            </h2>
            <div className="bg-surface rounded-2xl border border-line/90 shadow-xs p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {task.attachments.map((att) => {
                  const isLibraryResource = att.id.startsWith("lib-");
                  const resourceId = isLibraryResource ? att.id.slice(4) : null;
                  if (isLibraryResource && resourceId) {
                    return (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() =>
                          navigate(
                            `${isAdmin ? "/admin/resources" : "/resources"}?open=${encodeURIComponent(resourceId)}`
                          )
                        }
                        className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-subtle/70 border border-line/80 hover:border-primary-300 hover:bg-primary-50/30 transition-colors text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary-fg-600 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-fg truncate">{att.name}</p>
                            {att.size && <p className="text-[11px] text-fg-subtle">{att.size}</p>}
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-primary-fg-600 shrink-0" />
                      </button>
                    );
                  }
                  return (
                    <a
                      key={att.id}
                      href={att.url}
                      download={att.name}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-subtle/70 border border-line/80 hover:border-primary-300 hover:bg-primary-50/30 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary-fg-600 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-fg truncate">{att.name}</p>
                          {att.size && <p className="text-[11px] text-fg-subtle">{att.size}</p>}
                        </div>
                      </div>
                      <Download className="w-4 h-4 text-fg-subtle shrink-0" />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Share Task Drawer */}
      <ShareTaskDrawer
        isOpen={showShareDrawer}
        onClose={() => setShowShareDrawer(false)}
        task={task}
      />

      <CompleteTaskConfirmModal
        isOpen={showCompleteConfirm}
        onClose={() => setShowCompleteConfirm(false)}
        totalCount={items.length}
        completedCount={completedItemsCount}
        incompleteItems={incompleteItems.map((i) => ({ id: i.id, title: i.title }))}
        onConfirm={() => completeTaskNow(true)}
      />

      <PendingFormPromptModal
        isOpen={Boolean(pendingFormPrompt)}
        formName={pendingFormPrompt?.formName || "Attached Form"}
        onClose={() => setPendingFormPrompt(null)}
        onFillForm={() => {
          if (!pendingFormPrompt) return;
          const { formId, itemId } = pendingFormPrompt;
          setPendingFormPrompt(null);
          setPendingFormModal({ formId, itemId });
        }}
      />

      {pendingFormModal && task && (
        <TaskFormFillModal
          task={task}
          formId={pendingFormModal.formId}
          itemId={pendingFormModal.itemId}
          submittedBy={currentUserName}
          userId={currentUserId}
          userName={currentUserName}
          onClose={() => setPendingFormModal(null)}
        />
      )}
    </div>
  );
}
