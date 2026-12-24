import React, { useMemo, useState } from "react";
import { useParams, useNavigate, useOutletContext } from "react-router";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Star,
  FileText,
  Download,
  AlertTriangle,
  Lock,
  Calendar,
  ExternalLink,
  FileCode,
  Check,
  CheckSquare,
  Play,
  ListTodo,
} from "lucide-react";
import { toast } from "sonner";
import {
  useTasks,
  getPersonTaskProgress,
} from "../../../lib/tasksStore";
import { getEmbedVideoUrl, markNurtureCompleted, markNurtureStarted, isNurtureVisibleTo } from "../../../lib/taskNurtureStore";
import type { Client } from "../../../lib/clientsStore";
import { TaskEntity, TaskStudioItem } from "../../../types/task";
import { CircularProgressRing } from "../../components/ui/CircularProgressRing";
import { CompleteTaskConfirmModal } from "../../components/tasks/CompleteTaskConfirmModal";
import { ArrowRight, ClipboardList } from "lucide-react";
import { getPendingRequiredForms, isFormSubmittedForTask, useTaskFormSubmissions } from "../../../lib/taskFormsStore";
import { getCompletionBlockReason } from "../../../lib/tasksStore";
import PendingFormPromptModal from "../../components/tasks/PendingFormPromptModal";

interface OutletContextType {
  activeClient?: Client;
}

export default function PatientTaskDetailPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const context = useOutletContext<OutletContextType>();
  const activeClient = context?.activeClient;

  const { tasks, toggleStudioItemCompletion, updateTask } = useTasks();
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [pendingFormPrompt, setPendingFormPrompt] = useState<{
    formId: number;
    formName: string;
    itemId?: string;
  } | null>(null);

  const task = useMemo(() => {
    if (!taskId) return null;
    return tasks.find((t) => t.id === taskId) || null;
  }, [taskId, tasks]);

  // Scoping & Patient Security Check
  const isAuthorized = useMemo(() => {
    if (!task) return false;
    // Feature nurture tasks use visibility override (must be live & include "portal" audience)
    if (task.taskType === "feature_nurture") {
      return isNurtureVisibleTo(task, "portal") && Boolean(activeClient);
    }

    // 1. Standard admin tasks must NEVER appear or be accessible in patient portal
    if (task.scopeLevel === "admin") return false;

    // 2. If no active client profile loaded, portal access is restricted
    if (!activeClient) return false;

    const clientNameLower = (activeClient.name || "").toLowerCase().trim();
    const clientId = (activeClient.id || "").toLowerCase().trim();

    const isClientTargeted =
      task.scopeLevel === "portal" ||
      task.assignee?.scopeLevel === "contact" ||
      Boolean(task.assignee?.clientId) ||
      Boolean(task.assignee?.clientName);

    if (!isClientTargeted) return false;

    const assigneeName = (task.assignee?.assigneeName || "").toLowerCase().trim();
    const assigneeClientName = (task.assignee?.clientName || "").toLowerCase().trim();
    const assigneeClientId = (task.assignee?.clientId || "").toLowerCase().trim();

    const matchesAssignee =
      (assigneeClientId && assigneeClientId === clientId) ||
      (assigneeClientName && assigneeClientName.includes(clientNameLower)) ||
      (assigneeName && (assigneeName === clientNameLower || assigneeName.includes(clientNameLower)));

    const matchesInList =
      task.assignees &&
      task.assignees.some((a) => {
        const aId = (a.clientId || "").toLowerCase().trim();
        const aName = (a.clientName || a.assigneeName || "").toLowerCase().trim();
        return (aId && aId === clientId) || (aName && aName.includes(clientNameLower));
      });

    const matchesResponsible =
      task.responsiblePeople &&
      task.responsiblePeople.some((p) => {
        const pId = (p.id || "").toLowerCase().trim();
        const pName = (p.name || "").toLowerCase().trim();
        return (pId && pId === clientId) || (pName && pName.includes(clientNameLower));
      });

    const isGenericPortal = task.scopeLevel === "portal" && !assigneeClientId && !assigneeClientName;

    return matchesAssignee || matchesInList || matchesResponsible || isGenericPortal;
  }, [task, activeClient]);

  // Not Found State
  useTaskFormSubmissions(task?.id || ""); // re-render when a required form is submitted

  if (!task || !isAuthorized) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 sm:px-6">
        <div className="bg-surface border border-line/90 rounded-3xl p-8 text-center shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-surface-muted flex items-center justify-center mx-auto text-fg-muted">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
              Task Not Available
            </h2>
            <p className="text-xs text-fg-muted mt-1">
              This task could not be found or you do not have permission to view it in the patient portal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/patient/tasks")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to My Tasks</span>
          </button>
        </div>
      </div>
    );
  }

  // Sanitize title: remove admin bracket tags, never display TSK-* codes
  const cleanTitle = task.title.replace(/^\[[^\]]+\]\s*/, "").replace(/^TSK-\d+:\s*/i, "");
  const patientId = activeClient?.id || "CL-001";
  const patientName = activeClient?.name || "Patient";

  // Person-specific progress
  const progress = getPersonTaskProgress(task, patientId) || getPersonTaskProgress(task, patientName);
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
  const isCompleted = task.status === "completed" || task.stageName === "Task Completed";
  const isStarted = task.status === "in_progress" || task.stageName === "Task Started";
  const incompleteItems = items.filter(
    (item) => !(item.completion?.[patientId]?.done || item.completion?.[patientName]?.done)
  );
  const completedItemsCount = items.length - incompleteItems.length;

  const handleStartTask = () => {
    if (task.taskType === "feature_nurture") {
      markNurtureStarted(task.id, patientId);
      toast.success("Task started");
      return;
    }
    updateTask(task.id, {
      status: "in_progress",
      stageId: "task-stg-in-progress",
      stageName: "Task Started",
    });
    toast.success("Task started");
  };

  const completeTaskNow = (markRemaining: boolean) => {
    const now = new Date().toLocaleString();
    const updatedStudioItems = markRemaining
      ? items.map((item) => {
          const alreadyDone = !!(item.completion?.[patientId]?.done || item.completion?.[patientName]?.done);
          if (alreadyDone) return item;
          return {
            ...item,
            completion: {
              ...(item.completion || {}),
              [patientId]: { done: true, doneAt: now },
              ...(patientName ? { [patientName]: { done: true, doneAt: now } } : {}),
            },
          };
        })
      : items;

    if (task.taskType === "feature_nurture") {
      if (markRemaining) {
        updateTask(task.id, { studioItems: updatedStudioItems });
      }
      markNurtureCompleted(task.id, patientId);
      setShowCompleteConfirm(false);
      toast.success("Task marked as done");
      return;
    }

    updateTask(task.id, {
      ...(markRemaining ? { studioItems: updatedStudioItems } : {}),
      status: "completed",
      stageId: "task-stg-completed",
      stageName: "Task Completed",
    });
    setShowCompleteConfirm(false);
    toast.success("Task marked as done");
  };

  const blockReason = getCompletionBlockReason(task);

  const handleMarkTaskDoneClick = () => {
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

  const handleToggleItemDone = (item: TaskStudioItem) => {
    const wasDone = !!(item.completion?.[patientId]?.done || item.completion?.[patientName]?.done);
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
    toggleStudioItemCompletion(task.id, item.id, patientId, patientName);
    if (task.taskType === "feature_nurture") {
      if (!wasDone) {
        const remainingOtherIncomplete = items.filter(
          (it) =>
            it.id !== item.id &&
            !(it.completion?.[patientId]?.done || it.completion?.[patientName]?.done)
        );
        if (remainingOtherIncomplete.length === 0) {
          markNurtureCompleted(task.id, patientId);
          toast.success(`Completed "${item.title}" — Feature nurture marked complete ✓`);
          return;
        }
        markNurtureStarted(task.id, patientId);
      } else {
        markNurtureStarted(task.id, patientId);
      }
    }
    if (!wasDone) {
      toast.success(`Completed "${item.title}"`);
    } else {
      toast.info(`Marked "${item.title}" incomplete`);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-16 animate-in fade-in duration-150">
      {/* ── Above the first block: Back button ── */}
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={() => navigate("/patient/tasks")}
          className="inline-flex items-center gap-2 text-xs font-bold text-fg-tertiary hover:text-primary-fg-600 transition-colors cursor-pointer group"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          <ArrowLeft className="w-4 h-4 text-fg-subtle group-hover:text-primary-fg-600 transition-transform group-hover:-translate-x-0.5" />
          <span>Back to My Tasks</span>
        </button>

        {task.isImportant && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-warning-50 text-warning-fg-800 border border-warning-200/80">
            <Star className="w-3 h-3 fill-warning-fg-500 text-warning-fg-500" />
            <span>Important</span>
          </span>
        )}
      </div>

      {/* ── 1. FIRST BLOCK: "TASK INFO" ── */}
      <div className="bg-surface rounded-3xl border border-line/90 p-6 sm:p-7 shadow-xs space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0 flex-1">
            <h1
              className="text-xl sm:text-2xl font-bold text-fg tracking-tight leading-snug"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {cleanTitle}
            </h1>
            <p className="text-xs text-fg-muted">
              Assigned by your clinical care team • {task.createdAt}
            </p>
          </div>

          <div className="shrink-0 flex items-center">
            <CircularProgressRing
              value={progress.completed}
              max={progress.total}
              size={36}
              strokeWidth={3.5}
              indicatorColor={progress.isFinished ? "#10b981" : "#1456f0"}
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
            {task.deadline && (
              <div className="flex items-center gap-1.5 font-medium">
                <Calendar className="w-4 h-4 text-primary-fg-600" />
                <span>Due: {task.deadline}</span>
              </div>
            )}

            {items.length > 0 && (
              <div className="flex items-center gap-1.5 font-medium">
                <Clock className="w-4 h-4 text-fg-subtle" />
                <span>
                  {progress.completed}/{progress.total} items completed ({progress.percent}%)
                </span>
              </div>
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

            {isCompleted ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-success-50 text-success-fg-700 border border-success-200 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 text-success-fg-600" />
                <span>Completed</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleMarkTaskDoneClick}
                aria-disabled={!!blockReason}
                title={blockReason || undefined}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Mark as done</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── 2. BELOW IT: CHECKLISTS ── */}
      {items.length > 0 && (
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h2
            className="text-xs font-bold uppercase tracking-wider text-fg-muted"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Checklists ({items.length})
          </h2>
          <span className="text-xs text-fg-subtle font-medium">
            Check off each item as completed
          </span>
        </div>

        <div className="space-y-4">
          {checklistGroups.map((group) => {
            const groupDone = group.items.filter(
              (it) => !!(it.completion?.[patientId]?.done || it.completion?.[patientName]?.done)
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
            const isDone = !!(
              item.completion?.[patientId]?.done ||
              item.completion?.[patientName]?.done
            );
            const isSequential = task.taskType === "feature_nurture" || Boolean(task.nurture?.enabled);
            const prevItem = index > 0 ? group.items[index - 1] : null;
            const isPrevDone = !prevItem || !!(
              prevItem.completion?.[patientId]?.done ||
              prevItem.completion?.[patientName]?.done
            );
            const isLocked = isSequential && index > 0 && !isPrevDone;

            return (
              <div
                key={item.id}
                className={`bg-surface rounded-3xl border transition-all shadow-xs p-5 space-y-3.5 ${
                  isLocked
                    ? "border-line/70 bg-surface-subtle/70 opacity-65"
                    : isDone
                    ? "border-success-200/80 bg-success-50/20"
                    : "border-line/90 hover:border-line-strong"
                }`}
              >
                {/* Item Row Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${
                        isDone
                          ? "bg-success-600 text-fg-on-emphasis"
                          : "bg-primary-50 text-primary-fg-700 border border-primary-200/70"
                      }`}
                    >
                      {isDone ? "✓" : index + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <h3
                        className={`text-sm font-bold leading-snug ${
                          isDone ? "line-through text-fg-subtle" : "text-fg"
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

                  {/* Star + Mark as Done Button */}
                  <div className="flex items-center gap-2 shrink-0">
                    {item.isImportant && (
                      <Star className="w-4 h-4 text-warning-fg-500 fill-warning-fg-500 shrink-0" />
                    )}
                    {isLocked ? (
                      <span className="px-3 py-1.5 rounded-2xl text-xs font-semibold flex items-center gap-1.5 bg-surface-muted text-fg-muted border border-line shrink-0">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Complete step {index} first</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleItemDone(item)}
                        className={`px-3.5 py-1.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer shrink-0 ${
                          isDone
                            ? "bg-success-600 hover:bg-success-700 text-fg-on-emphasis"
                            : "bg-surface hover:bg-primary-50 text-primary-fg-700 border border-primary-200 hover:border-primary-300"
                        }`}
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {isDone ? (
                          <>
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Completed</span>
                            <span className="text-[10px] opacity-75 font-normal">(Undo)</span>
                          </>
                        ) : (
                          <>
                            <CheckSquare className="w-3.5 h-3.5 text-primary-fg-500" />
                            <span>Mark as done</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Resource Rendering */}
                {!isLocked && item.resource && item.resource.value && (
                  <div className="pt-1 w-full">
                    {/* Image */}
                    {item.resource.type === "image" && (
                      <div className="w-full rounded-xl overflow-hidden border border-line bg-surface-subtle">
                        <img
                          src={item.resource.value}
                          alt={item.title}
                          className="w-full h-auto max-h-[560px] object-contain"
                        />
                      </div>
                    )}

                    {/* Video */}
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

                    {/* URL */}
                    {item.resource.type === "url" && (
                      <a
                        href={item.resource.value}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-primary-50 border border-primary-200 text-xs font-semibold text-primary-fg-700 hover:bg-primary-100 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{item.resource.value}</span>
                      </a>
                    )}

                    {/* File */}
                    {item.resource.type === "file" && (
                      <a
                        href={item.resource.value}
                        download={item.resource.name || "document"}
                        className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-xs font-semibold text-fg-soft transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-primary-fg-600 shrink-0" />
                          <span className="truncate">{item.resource.name || "Download Document"}</span>
                          {item.resource.size && (
                            <span className="text-[10px] text-fg-subtle font-mono">({item.resource.size})</span>
                          )}
                        </div>
                        <Download className="w-3.5 h-3.5 text-primary-fg-600 shrink-0" />
                      </a>
                    )}

                    {/* Form (Checklist item add-on) */}
                    {item.resource.type === "form" && (
                      <div className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-surface-subtle border border-line">
                        <div className="flex items-center gap-2 min-w-0">
                          <ClipboardList className="w-4 h-4 text-brand-fg shrink-0" />
                          <span className="text-xs font-semibold text-fg truncate">
                            {item.resource.name || "Form"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/patient/forms/${item.resource!.value}?taskId=${encodeURIComponent(
                                task.id
                              )}&itemId=${encodeURIComponent(item.id)}`
                            )
                          }
                          className={
                            isDone
                              ? "h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer shrink-0"
                              : "inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0"
                          }
                        >
                          {isDone ? (
                            "View / resubmit"
                          ) : (
                            <>
                              <span>Fill Form</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* HTML Block */}
                    {item.resource.type === "html" && (
                      <div className="w-full rounded-xl border border-line overflow-hidden bg-surface p-3">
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
            className="text-xs font-bold uppercase tracking-wider text-fg-muted px-2"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Resources &amp; Files ({task.attachments.length})
          </h2>
          <div className="bg-surface rounded-3xl border border-line/90 shadow-xs p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {task.attachments.map((att) => {
                const isLibraryResource = att.id.startsWith("lib-");
                const resourceId = isLibraryResource ? att.id.slice(4) : null;
                if (isLibraryResource && resourceId) {
                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => navigate(`/patient/resources?open=${encodeURIComponent(resourceId)}`)}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface-subtle/70 border border-line/80 hover:border-primary-300 hover:bg-primary-50/30 transition-colors text-left cursor-pointer"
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
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface-subtle/70 border border-line/80 hover:border-primary-300 hover:bg-primary-50/30 transition-colors"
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
          navigate(
            `/patient/forms/${formId}?taskId=${encodeURIComponent(task.id)}${
              itemId ? `&itemId=${encodeURIComponent(itemId)}` : ""
            }`
          );
        }}
      />
    </div>
  );
}
