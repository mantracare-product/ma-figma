import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileText,
  ListTodo,
  Play,
  Star,
  X,
} from "lucide-react";
import { useTasks } from "../../../lib/tasksStore";
import { isFormSubmittedForTask } from "../../../lib/taskFormsStore";
import TaskFormFillModal from "./TaskFormFillModal";
import type { NurtureSurface } from "../../../types/task";
import {
  getEmbedVideoUrl,
  isNurturePopupEligible,
  markNurtureCompleted,
  markNurtureSnoozed,
  markNurtureStarted,
  recordNurturePopupShown,
  useTaskNurture,
} from "../../../lib/taskNurtureStore";

interface TaskNurturePopupProps {
  userId: string;
  userName?: string;
  surface: NurtureSurface;
  baseRoute?: "/admin/tasks" | "/tasks" | "/patient/tasks";
}

export default function TaskNurturePopup({
  userId,
  userName,
  surface,
  baseRoute = "/tasks",
}: TaskNurturePopupProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { tasks, updateTask } = useTasks();
  const { states } = useTaskNurture();

  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [pendingFormModal, setPendingFormModal] = useState<{ formId: number; itemId?: string } | null>(null);
  const recordedIdsRef = useRef<Set<string>>(new Set());
  // Only one popup per mount: recording "shown" re-renders the list and would otherwise swap in the next task
  const hasShownRef = useRef(false);

  const eligibleTask = useMemo(() => {
    if (!userId) return null;
    const justSignedUp =
      typeof window !== "undefined" && sessionStorage.getItem("mantra_just_signed_up") === "1";
    const eligible = tasks.filter((t) =>
      isNurturePopupEligible(t, userId, surface, userName, states, location.pathname)
    );
    if (justSignedUp) {
      const signupTask = eligible.find((t) => t.nurture?.trigger?.event === "on_signup");
      if (signupTask) return signupTask;
      // Do not surface unrelated scheduled/login tasks during a fresh signup session
      return null;
    }
    return eligible[0] || null;
  }, [tasks, userId, surface, userName, states, location.pathname]);

  useEffect(() => {
    if (!eligibleTask || !userId) return;
    if (recordedIdsRef.current.has(eligibleTask.id)) return;
    // Never swap an open popup for another task; on fresh signup show just one
    const freshSignup = sessionStorage.getItem("mantra_just_signed_up") === "1";
    if (activeTaskId || (freshSignup && hasShownRef.current)) return;

    hasShownRef.current = true;
    recordedIdsRef.current.add(eligibleTask.id);
    setActiveTaskId(eligibleTask.id);
    setSlideIndex(0);
    recordNurturePopupShown(eligibleTask.id, userId);
  }, [eligibleTask, userId, activeTaskId]);

  const activeTask = useMemo(() => {
    if (!activeTaskId) return null;
    return tasks.find((t) => t.id === activeTaskId) || null;
  }, [activeTaskId, tasks]);

  if (!activeTask) return null;

  const items = activeTask.studioItems || [];
  const safeSlideIndex = Math.min(slideIndex, Math.max(0, items.length - 1));
  const currentSlide = items[safeSlideIndex];
  const description = activeTask.nurture?.description || activeTask.description;

  const isItemDone = (it?: (typeof items)[number]) =>
    Boolean(
      it &&
        (it.completion?.[userId]?.done ||
          (userName && it.completion?.[userName]?.done))
    );

  const completedCount = items.filter((it) => isItemDone(it)).length;
  const progressPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;
  const isCurrentSlideDone = isItemDone(currentSlide);

  const handleViewResources = () => {
    setActiveTaskId(null);
    navigate(`${baseRoute}/${activeTask.id}`);
  };

  const handleStart = () => {
    markNurtureStarted(activeTask.id, userId);
    setActiveTaskId(null);
    navigate(`${baseRoute}/${activeTask.id}`);
  };

  const handleMarkDone = () => {
    if (currentSlide) {
      const nowStr = new Date().toLocaleString([], { dateStyle: "short", timeStyle: "short" });
      const updatedItems = items.map((it) =>
        it.id === currentSlide.id
          ? {
              ...it,
              completion: {
                ...(it.completion || {}),
                [userId]: { done: true, doneAt: nowStr },
                ...(userName ? { [userName]: { done: true, doneAt: nowStr } } : {}),
              },
            }
          : it
      );

      const allItemsDone = updatedItems.every((it) => isItemDone(it));
      updateTask(activeTask.id, {
        studioItems: updatedItems,
        ...(allItemsDone
          ? {
              status: "completed",
              stageId: "task-stg-completed",
              stageName: "Task Completed",
            }
          : {}),
      });

      if (!allItemsDone) {
        markNurtureStarted(activeTask.id, userId);
        // Smoothly slide to the next item (or next incomplete item) without closing/re-opening the popup
        if (safeSlideIndex < items.length - 1) {
          setSlideIndex(safeSlideIndex + 1);
        } else {
          const nextIncompleteIdx = updatedItems.findIndex((it) => !isItemDone(it));
          if (nextIncompleteIdx !== -1) setSlideIndex(nextIncompleteIdx);
        }
        return;
      }
    } else {
      updateTask(activeTask.id, {
        status: "completed",
        stageId: "task-stg-completed",
        stageName: "Task Completed",
      });
    }

    markNurtureCompleted(activeTask.id, userId);
    setActiveTaskId(null);
  };

  const handleDismiss = () => {
    markNurtureSnoozed(activeTask.id, userId);
    setActiveTaskId(null);
  };

  return (
    <div
      className="fixed inset-0 z-[900] flex items-center justify-center bg-emphasis/50 backdrop-blur-[2px] p-4 sm:p-6 animate-in fade-in duration-150"
      style={{ fontFamily: "Outfit, sans-serif" }}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-surface border border-line/90 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Top Progress Bar */}
        {items.length > 0 && (
          <div className="h-1 w-full bg-surface-muted shrink-0">
            <div
              className="h-full bg-brand transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {/* Header (Static — stays anchored while checklist items slide) */}
        <div className="px-6 pt-5 pb-4 border-b border-line-subtle flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-fg leading-snug tracking-tight">
                {activeTask.title}
              </h2>
              {items.length > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-surface-muted text-fg-tertiary text-[11px] font-semibold tabular-nums">
                  {completedCount}/{items.length} completed
                </span>
              )}
            </div>
            {description && (
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body: Smooth Horizontal Sliding Checklist Track */}
        <div className="px-6 py-5 overflow-y-auto flex-1 space-y-4">
          {items.length > 0 ? (
            <>
              <div className="overflow-hidden rounded-xl border border-line/90 bg-surface-subtle/60">
                <div
                  className="flex transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ transform: `translateX(-${safeSlideIndex * 100}%)` }}
                >
                  {items.map((slideItem) => {
                    const slideChecklistKey =
                      slideItem.checklistId || slideItem.checklistTitle || "default";
                    const slideGroupItems = items.filter(
                      (it) => (it.checklistId || it.checklistTitle || "default") === slideChecklistKey
                    );
                    const slideGroupIdx = Math.max(
                      0,
                      slideGroupItems.findIndex((it) => it.id === slideItem.id)
                    );
                    const slideChecklistTitle =
                      slideItem.checklistTitle ||
                      activeTask.checklists?.find((c) => c.id === slideItem.checklistId)?.title ||
                      activeTask.checklists?.[0]?.title ||
                      "Checklist";
                    const slideDone = isItemDone(slideItem);

                    return (
                      <div key={slideItem.id} className="w-full shrink-0 p-4 sm:p-5 space-y-4">
                        {/* Slide Header & Navigation */}
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface border border-line text-xs font-semibold text-fg-soft tabular-nums shadow-2xs">
                              <ListTodo className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                              <span>
                                {slideChecklistTitle}
                                {slideGroupItems.length > 1
                                  ? ` · ${slideGroupIdx + 1}/${slideGroupItems.length}`
                                  : ""}
                              </span>
                            </span>
                            {slideItem.isImportant && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-50 border border-warning-200/70 text-[11px] font-semibold text-warning-fg-700">
                                <Star className="w-3 h-3 text-warning-fg-500 fill-warning-fg-500" />
                                Important
                              </span>
                            )}
                            {slideDone && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-50 border border-success-200/80 text-[11px] font-bold text-success-fg-700">
                                <CheckCircle2 className="w-3 h-3 text-success-fg-600" />
                                Done
                              </span>
                            )}
                          </div>

                          {items.length > 1 && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={safeSlideIndex === 0}
                                onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                                className="p-1.5 rounded-lg border border-line bg-surface text-fg-secondary hover:bg-surface-muted disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors shadow-2xs"
                                aria-label="Previous step"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={safeSlideIndex >= items.length - 1}
                                onClick={() => setSlideIndex((i) => Math.min(items.length - 1, i + 1))}
                                className="p-1.5 rounded-lg border border-line bg-surface text-fg-secondary hover:bg-surface-muted disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors shadow-2xs"
                                aria-label="Next step"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Slide Title & Description */}
                        <div>
                          <h4 className="text-base font-bold text-fg leading-snug">
                            {slideItem.title}
                          </h4>
                          {slideItem.description && (
                            <p className="text-xs sm:text-sm text-fg-tertiary mt-1.5 leading-relaxed">
                              {slideItem.description}
                            </p>
                          )}
                        </div>

                        {/* Slide Resource Preview */}
                        {slideItem.resource?.type === "video" &&
                          (slideItem.resource.value ? (
                            (() => {
                              const embedUrl = getEmbedVideoUrl(slideItem.resource.value);
                              return embedUrl ? (
                                <div className="rounded-xl overflow-hidden border border-emphasis-soft bg-scrim shadow-xs">
                                  <iframe
                                    src={embedUrl}
                                    title={slideItem.title}
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    allowFullScreen
                                    className="w-full aspect-video max-h-[320px] border-0"
                                  />
                                </div>
                              ) : (
                                <div className="rounded-xl overflow-hidden border border-emphasis-soft bg-scrim shadow-xs">
                                  <video
                                    src={slideItem.resource.value}
                                    controls
                                    className="w-full aspect-video max-h-[320px]"
                                  />
                                </div>
                              );
                            })()
                          ) : (
                            <div className="w-full rounded-xl bg-emphasis aspect-video max-h-[300px] flex flex-col items-center justify-center text-fg-on-emphasis border border-emphasis-soft">
                              <div className="w-12 h-12 rounded-full bg-surface/95 text-brand-fg flex items-center justify-center shadow-lg">
                                <Play className="w-5 h-5 fill-current ml-0.5" />
                              </div>
                            </div>
                          ))}

                        {slideItem.resource?.type === "image" && slideItem.resource.value && (
                          <div className="rounded-xl overflow-hidden border border-line bg-surface p-1.5">
                            <img
                              src={slideItem.resource.value}
                              alt={slideItem.title}
                              className="w-full max-h-[300px] object-contain rounded-lg"
                            />
                          </div>
                        )}

                        {slideItem.resource?.type === "url" && slideItem.resource.value && (
                          <a
                            href={slideItem.resource.value}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-surface border border-line hover:border-primary-300 text-sm text-brand-fg font-semibold transition-colors"
                          >
                            <span className="truncate">{slideItem.resource.value}</span>
                            <ExternalLink className="w-4 h-4 shrink-0" />
                          </a>
                        )}

                        {slideItem.resource?.type === "file" && slideItem.resource.value && (
                          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-surface border border-line text-sm text-fg-soft font-semibold">
                            <FileText className="w-4 h-4 text-brand-fg shrink-0" />
                            <span className="truncate">{slideItem.resource.name || slideItem.title}</span>
                            {slideItem.resource.size && (
                              <span className="text-xs text-fg-subtle ml-auto shrink-0">
                                {slideItem.resource.size}
                              </span>
                            )}
                          </div>
                        )}

                        {slideItem.resource?.type === "form" && slideItem.resource.value && (
                          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-surface border border-line text-sm text-fg-soft font-semibold">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ClipboardList className="w-4 h-4 text-brand-fg shrink-0" />
                              <span className="truncate">{slideItem.resource.name || "Attached Form"}</span>
                            </div>
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                                isFormSubmittedForTask(activeTask.id, slideItem.resource.value)
                                  ? "bg-success-50 text-success-fg-700 border border-success-200"
                                  : "bg-warning-50 text-warning-fg-700 border border-warning-200"
                              }`}
                            >
                              {isFormSubmittedForTask(activeTask.id, slideItem.resource.value)
                                ? "Submitted"
                                : "Form Required"}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step Dots */}
              {items.length > 1 && (
                <div className="flex items-center justify-center gap-2 pt-0.5">
                  {items.map((it, idx) => {
                    const done = isItemDone(it);
                    const isCurrent = idx === safeSlideIndex;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setSlideIndex(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                          isCurrent
                            ? done
                              ? "w-6 bg-success-600"
                              : "w-6 bg-brand"
                            : done
                            ? "w-2.5 bg-success-500 hover:bg-success-600"
                            : "w-2 bg-surface-stronger hover:bg-neutral-solid-muted"
                        }`}
                        title={done ? `${it.title} (Done)` : it.title}
                        aria-label={`Go to step ${idx + 1}`}
                      />
                    );
                  })}
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-surface-subtle/80 border-t border-line-subtle flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleViewResources}
            className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-fg-secondary text-xs font-semibold transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View resources</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleStart}
              className="py-2 px-3.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-fg-secondary text-xs font-semibold transition-colors cursor-pointer"
            >
              Start
            </button>
            {(() => {
              const formIdNum =
                currentSlide?.resource?.type === "form" && currentSlide.resource.value
                  ? Number(currentSlide.resource.value)
                  : null;
              const isFormPending =
                Boolean(formIdNum && !Number.isNaN(formIdNum)) &&
                !isFormSubmittedForTask(activeTask.id, formIdNum!) &&
                !isCurrentSlideDone;

              if (isFormPending && formIdNum) {
                return (
                  <button
                    type="button"
                    onClick={() => {
                      if (surface === "portal") {
                        setActiveTaskId(null);
                        navigate(
                          `/patient/forms/${formIdNum}?taskId=${encodeURIComponent(
                            activeTask.id
                          )}&itemId=${encodeURIComponent(currentSlide!.id)}`
                        );
                      } else {
                        setPendingFormModal({ formId: formIdNum, itemId: currentSlide?.id });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 py-2 px-4 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer bg-brand hover:bg-primary-700 text-fg-on-emphasis"
                  >
                    <span>Fill Form</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                );
              }

              return (
                <button
                  type="button"
                  onClick={handleMarkDone}
                  className={`inline-flex items-center gap-1.5 py-2 px-4 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer ${
                    isCurrentSlideDone
                      ? "bg-success-600 hover:bg-success-700 text-fg-on-emphasis"
                      : "bg-brand hover:bg-primary-700 text-fg-on-emphasis"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isCurrentSlideDone ? "Done ✓" : "Mark done"}</span>
                </button>
              );
            })()}
          </div>
        </div>
      </div>

      {pendingFormModal && (
        <TaskFormFillModal
          task={activeTask}
          formId={pendingFormModal.formId}
          itemId={pendingFormModal.itemId}
          submittedBy={userName || "Team member"}
          userId={userId}
          userName={userName}
          onClose={() => setPendingFormModal(null)}
        />
      )}
    </div>
  );
}
