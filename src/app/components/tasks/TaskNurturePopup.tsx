import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Play,
  Star,
  X,
} from "lucide-react";
import { useTasks } from "../../../lib/tasksStore";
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
  const recordedIdsRef = useRef<Set<string>>(new Set());

  const eligibleTask = useMemo(() => {
    if (!userId) return null;
    return (
      tasks.find((t) =>
        isNurturePopupEligible(t, userId, surface, userName, states, location.pathname)
      ) || null
    );
  }, [tasks, userId, surface, userName, states, location.pathname]);

  useEffect(() => {
    if (!eligibleTask || !userId) return;
    if (recordedIdsRef.current.has(eligibleTask.id)) return;

    recordedIdsRef.current.add(eligibleTask.id);
    setActiveTaskId(eligibleTask.id);
    setSlideIndex(0);
    recordNurturePopupShown(eligibleTask.id, userId);
  }, [eligibleTask, userId]);

  const activeTask = useMemo(() => {
    if (!activeTaskId) return null;
    return tasks.find((t) => t.id === activeTaskId) || null;
  }, [activeTaskId, tasks]);

  if (!activeTask) return null;

  const items = activeTask.studioItems || [];
  const safeSlideIndex = Math.min(slideIndex, Math.max(0, items.length - 1));
  const currentSlide = items[safeSlideIndex];
  const description = activeTask.nurture?.description || activeTask.description;

  const currentChecklistKey = currentSlide
    ? currentSlide.checklistId || currentSlide.checklistTitle || "default"
    : "default";
  const checklistGroupItems = currentSlide
    ? items.filter((it) => (it.checklistId || it.checklistTitle || "default") === currentChecklistKey)
    : [];
  const checklistItemIdx = currentSlide
    ? Math.max(0, checklistGroupItems.findIndex((it) => it.id === currentSlide.id))
    : 0;
  const currentChecklistTitle =
    currentSlide?.checklistTitle ||
    activeTask.checklists?.find((c) => c.id === currentSlide?.checklistId)?.title ||
    activeTask.checklists?.[0]?.title ||
    "Checklist";

  const handleViewResources = () => {
    setActiveTaskId(null);
    navigate(`${baseRoute}/${activeTask.id}`);
  };

  const handleStart = () => {
    markNurtureStarted(activeTask.id, userId);
    setActiveTaskId(null);
    navigate(`${baseRoute}/${activeTask.id}`);
  };

  const isItemDone = (it?: (typeof items)[number]) =>
    Boolean(
      it &&
        (it.completion?.[userId]?.done ||
          (userName && it.completion?.[userName]?.done))
    );

  const isCurrentSlideDone = isItemDone(currentSlide);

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
              },
            }
          : it
      );
      updateTask(activeTask.id, { studioItems: updatedItems });

      const allItemsDone = updatedItems.every((it) => isItemDone(it));
      if (!allItemsDone) {
        markNurtureStarted(activeTask.id, userId);
        // Move to the next slide (or next incomplete slide)
        if (safeSlideIndex < items.length - 1) {
          setSlideIndex(safeSlideIndex + 1);
        } else {
          const nextIncompleteIdx = updatedItems.findIndex((it) => !isItemDone(it));
          if (nextIncompleteIdx !== -1) setSlideIndex(nextIncompleteIdx);
        }
        return;
      }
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
      className="fixed inset-0 z-[900] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 sm:p-6 animate-in fade-in duration-150"
      style={{ fontFamily: "Outfit, sans-serif" }}
    >
      <div className="w-full max-w-2xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1.5 min-w-0">
            <h2 className="text-xl font-bold text-slate-900 leading-snug">
              {activeTask.title}
            </h2>
            {description && (
              <p className="text-sm text-slate-500 leading-relaxed">
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body: Checklist Item Slides */}
        <div className="px-6 py-5 overflow-y-auto flex-1 space-y-4">
          {items.length > 0 && currentSlide ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
              {/* Slide Header & Navigation */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-800 tabular-nums shadow-2xs">
                    {currentChecklistTitle}
                    {checklistGroupItems.length > 1
                      ? ` · ${checklistItemIdx + 1}/${checklistGroupItems.length}`
                      : ""}
                  </span>
                  {currentSlide.isImportant && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/70 text-[11px] font-semibold text-amber-700">
                      <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                      Important
                    </span>
                  )}
                  {isCurrentSlideDone && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Done
                    </span>
                  )}
                </div>

                {items.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeSlideIndex === 0}
                      onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                      className="p-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors shadow-2xs"
                      aria-label="Previous step"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={safeSlideIndex >= items.length - 1}
                      onClick={() => setSlideIndex((i) => Math.min(items.length - 1, i + 1))}
                      className="p-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors shadow-2xs"
                      aria-label="Next step"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Slide Resource Preview */}
              {currentSlide.resource?.type === "video" && (
                currentSlide.resource.value ? (() => {
                  const embedUrl = getEmbedVideoUrl(currentSlide.resource.value);
                  return embedUrl ? (
                    <div className="rounded-2xl overflow-hidden border border-slate-800 bg-black shadow-sm">
                      <iframe
                        key={currentSlide.id}
                        src={embedUrl}
                        title={currentSlide.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full aspect-video max-h-[340px] border-0"
                      />
                    </div>
                  ) : (
                    <div className="rounded-2xl overflow-hidden border border-slate-800 bg-black shadow-sm">
                      <video
                        key={currentSlide.id}
                        src={currentSlide.resource.value}
                        controls
                        className="w-full aspect-video max-h-[340px]"
                      />
                    </div>
                  );
                })() : (
                  <div
                    className="w-full rounded-2xl bg-slate-900 aspect-video max-h-[320px] flex flex-col items-center justify-center text-white border border-slate-800"
                  >
                    <div className="w-14 h-14 rounded-full bg-white/95 text-[#1456f0] flex items-center justify-center shadow-lg">
                      <Play className="w-6 h-6 fill-current ml-0.5" />
                    </div>
                  </div>
                )
              )}

              {currentSlide.resource?.type === "image" && currentSlide.resource.value && (
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white p-2">
                  <img
                    src={currentSlide.resource.value}
                    alt={currentSlide.title}
                    className="w-full max-h-[320px] object-contain rounded-xl"
                  />
                </div>
              )}

              {currentSlide.resource?.type === "url" && currentSlide.resource.value && (
                <a
                  href={currentSlide.resource.value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-sm text-[#1456f0] font-semibold transition-colors"
                >
                  <span className="truncate">{currentSlide.resource.value}</span>
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </a>
              )}

              {currentSlide.resource?.type === "file" && currentSlide.resource.value && (
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 font-semibold">
                  <FileText className="w-4 h-4 text-[#1456f0] shrink-0" />
                  <span className="truncate">{currentSlide.resource.name || currentSlide.title}</span>
                  {currentSlide.resource.size && (
                    <span className="text-xs text-slate-400 ml-auto shrink-0">
                      {currentSlide.resource.size}
                    </span>
                  )}
                </div>
              )}

              {/* Slide Title & Description */}
              <div>
                <h4 className="text-base font-bold text-slate-900 leading-snug">
                  {currentSlide.title}
                </h4>
                {currentSlide.description && (
                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                    {currentSlide.description}
                  </p>
                )}
              </div>

              {/* Step Dots (shows completed items in emerald green) */}
              {items.length > 1 && (
                <div className="flex items-center justify-center gap-2 pt-1">
                  {items.map((it, idx) => {
                    const done = isItemDone(it);
                    const isCurrent = idx === safeSlideIndex;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setSlideIndex(idx)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          isCurrent
                            ? done
                              ? "w-6 bg-emerald-600"
                              : "w-6 bg-[#1456f0]"
                            : done
                            ? "w-2.5 bg-emerald-500 hover:bg-emerald-600"
                            : "w-2 bg-slate-300 hover:bg-slate-400"
                        }`}
                        title={done ? `${it.title} (Done)` : it.title}
                        aria-label={`Go to step ${idx + 1}`}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleViewResources}
            className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View resources</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleStart}
              className="py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              Start
            </button>
            <button
              type="button"
              onClick={handleMarkDone}
              className={`inline-flex items-center gap-2 py-2.5 px-5 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer ${
                isCurrentSlideDone
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-[#1456f0] hover:bg-blue-700 text-white"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isCurrentSlideDone ? "Done ✓" : "Mark done"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
