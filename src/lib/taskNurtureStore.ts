import { useState, useEffect, useCallback } from "react";
import type { NurtureSurface, TaskEntity } from "../types/task";
import { getPersonTaskProgress } from "./tasksStore";

export const TASK_NURTURE_STORAGE_KEY = "mantra_task_nurture_state";
export const TASK_NURTURE_EVENT = "mantra-task-nurture-updated";

export type NurtureUserStatus = "new" | "opened" | "started" | "completed" | "snoozed";

export interface TaskNurtureUserState {
  taskId: string;
  userId: string;
  popupShownCount: number;
  lastShownAt?: string; // ISO timestamp
  status: NurtureUserStatus;
}

export function getStoredNurtureStates(): TaskNurtureUserState[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(TASK_NURTURE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredNurtureStates(states: TaskNurtureUserState[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TASK_NURTURE_STORAGE_KEY, JSON.stringify(states));
    window.dispatchEvent(new CustomEvent(TASK_NURTURE_EVENT, { detail: states }));
    window.dispatchEvent(new Event("storage"));
  } catch (err) {
    console.error("Failed to persist task nurture states:", err);
  }
}

function getSessionShownKey(taskId: string, userId: string): string {
  return `mantra_nurture_session_${userId}_${taskId}`;
}

export function wasNurtureShownInSession(taskId: string, userId: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(getSessionShownKey(taskId, userId)) === "1";
  } catch {
    return false;
  }
}

export function markNurtureShownInSession(taskId: string, userId: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(getSessionShownKey(taskId, userId), "1");
  } catch { }
}

export function getNurtureStateForUser(
  taskId: string,
  userId: string,
  states?: TaskNurtureUserState[]
): TaskNurtureUserState | undefined {
  const list = states ?? getStoredNurtureStates();
  return list.find((s) => s.taskId === taskId && s.userId === userId);
}

/**
 * Visibility override for tasks with "Show as popup" enabled:
 * Returns true when nurture is enabled (or legacy taskType === "feature_nurture"),
 * nurture.status === "live", and nurture.audience includes the given surface.
 */
export function isNurtureVisibleTo(task: TaskEntity, surface: NurtureSurface): boolean {
  if (surface === "admin") return false;
  const isPopupEnabled = Boolean(task.nurture?.enabled) || task.taskType === "feature_nurture";
  if (!isPopupEnabled) return false;
  if (task.nurture?.status !== "live") return false;
  const audience = task.nurture?.audience;
  if (!Array.isArray(audience) || audience.length === 0) return false;
  return audience.includes(surface);
}

/**
 * Checks all popup eligibility rules:
 * 1. isNurtureVisibleTo(task, surface) (taskType === "feature_nurture", status === "live", audience includes surface)
 * 2. task is not completed for this user
 * 3. popupShownCount < popup.maxShows
 * 4. now - lastShownAt >= popup.gapDays (or never shown)
 * 5. not already shown in current session (sessionStorage)
 * 6. if stopOnStart is true, user has not started the task
 */
export function isNurturePopupEligible(
  task: TaskEntity,
  userId: string,
  surface: NurtureSurface,
  userName?: string,
  states?: TaskNurtureUserState[],
  currentPath?: string
): boolean {
  if (!isNurtureVisibleTo(task, surface) || !task.nurture) return false;
  if (!userId) return false;

  // Trigger event check (on_login | on_signup | on_page_visit | scheduled)
  const trigger = task.nurture.trigger;
  if (trigger?.event === "on_signup") {
    const justSignedUp =
      typeof window !== "undefined" && sessionStorage.getItem("mantra_just_signed_up") === "1";
    if (!justSignedUp) {
      return false;
    }
  } else if (trigger?.event === "on_page_visit" && trigger.pagePath) {
    const normCurrent = (currentPath || "").toLowerCase().replace(/\/+$/, "") || "/";
    const normTarget = trigger.pagePath.toLowerCase().replace(/\/+$/, "") || "/";
    const isRootTarget = normTarget === "/" || normTarget === "/patient";
    const matches = isRootTarget
      ? normCurrent === normTarget
      : normCurrent === normTarget || normCurrent.startsWith(`${normTarget}/`);
    if (!currentPath || !matches) {
      return false;
    }
  } else if (trigger?.event === "scheduled" && trigger.scheduledAt) {
    const schedMs = Date.parse(trigger.scheduledAt);
    if (!isNaN(schedMs) && Date.now() < schedMs) {
      return false;
    }
  }

  const state = getNurtureStateForUser(task.id, userId, states);

  // Check completion for this user
  const prog = getPersonTaskProgress(task, userId) || (userName ? getPersonTaskProgress(task, userName) : null);
  const isCompletedForUser = Boolean(prog?.isFinished) || state?.status === "completed";
  // Fresh signup session: always welcome the new workspace (the per-session flag below prevents repeats)
  if (trigger?.event !== "on_signup" && isCompletedForUser) {
    return false;
  }

  // Max shows check (bypassed during an active fresh signup session for on_signup tasks)
  const shownCount = state?.popupShownCount ?? 0;
  if (trigger?.event !== "on_signup" && shownCount >= (task.nurture.popup.maxShows || 3)) {
    return false;
  }

  // Session check
  if (wasNurtureShownInSession(task.id, userId)) {
    return false;
  }

  // Stop on start check (bypassed for fresh signup on_signup tasks)
  if (trigger?.event !== "on_signup" && task.nurture.popup.stopOnStart && state?.status === "started") {
    return false;
  }

  // Gap days check (bypassed for fresh signup on_signup tasks)
  if (trigger?.event !== "on_signup" && state?.lastShownAt && (task.nurture.popup.gapDays || 0) > 0) {
    const lastMs = Date.parse(state.lastShownAt);
    if (!isNaN(lastMs)) {
      const diffDays = (Date.now() - lastMs) / (1000 * 60 * 60 * 24);
      if (diffDays < task.nurture.popup.gapDays) {
        return false;
      }
    }
  }

  return true;
}

export function upsertNurtureState(
  taskId: string,
  userId: string,
  updater: (prev: TaskNurtureUserState) => TaskNurtureUserState
): TaskNurtureUserState {
  const list = getStoredNurtureStates();
  const idx = list.findIndex((s) => s.taskId === taskId && s.userId === userId);
  const base: TaskNurtureUserState =
    idx >= 0
      ? list[idx]
      : {
        taskId,
        userId,
        popupShownCount: 0,
        status: "new",
      };
  const updated = updater(base);
  const next = [...list];
  if (idx >= 0) {
    next[idx] = updated;
  } else {
    next.push(updated);
  }
  saveStoredNurtureStates(next);
  return updated;
}

export function recordNurturePopupShown(taskId: string, userId: string): void {
  markNurtureShownInSession(taskId, userId);
  upsertNurtureState(taskId, userId, (prev) => ({
    ...prev,
    popupShownCount: prev.popupShownCount + 1,
    lastShownAt: new Date().toISOString(),
    status: prev.status === "new" ? "opened" : prev.status,
  }));
}

export function markNurtureStarted(taskId: string, userId: string): void {
  upsertNurtureState(taskId, userId, (prev) => ({
    ...prev,
    status: prev.status === "completed" ? "completed" : "started",
  }));
}

export function markNurtureSnoozed(taskId: string, userId: string): void {
  markNurtureShownInSession(taskId, userId);
  upsertNurtureState(taskId, userId, (prev) => ({
    ...prev,
    status: prev.status === "completed" || prev.status === "started" ? prev.status : "snoozed",
  }));
}

export function markNurtureCompleted(taskId: string, userId: string): void {
  upsertNurtureState(taskId, userId, (prev) => ({
    ...prev,
    status: "completed",
  }));
}

export function getNurtureStartedCount(
  taskId: string,
  states?: TaskNurtureUserState[]
): number {
  const list = states ?? getStoredNurtureStates();
  return list.filter(
    (s) => s.taskId === taskId && (s.status === "started" || s.status === "completed")
  ).length;
}

export function getEmbedVideoUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname.startsWith("/embed/")) return trimmed;
      if (u.pathname.startsWith("/shorts/")) {
        const id = u.pathname.split("/")[2];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      const v = u.searchParams.get("v");
      return v ? `https://www.youtube.com/embed/${v}` : null;
    }
    if (host === "vimeo.com") {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function summarizeNurtureResources(task: TaskEntity): string {
  const items = task.studioItems || [];
  if (items.length === 0) return "No checklist items";

  let videos = 0;
  let articles = 0;
  let files = 0;
  let images = 0;
  let html = 0;
  let steps = 0;

  items.forEach((item) => {
    const t = item.resource?.type;
    if (t === "video") videos++;
    else if (t === "url") articles++;
    else if (t === "file") files++;
    else if (t === "image") images++;
    else if (t === "html") html++;
    else steps++;
  });

  const parts: string[] = [];
  if (videos > 0) parts.push(`${videos} video${videos === 1 ? "" : "s"}`);
  if (articles > 0) parts.push(`${articles} article${articles === 1 ? "" : "s"}`);
  if (files > 0) parts.push(`${files} file${files === 1 ? "" : "s"}`);
  if (images > 0) parts.push(`${images} image${images === 1 ? "" : "s"}`);
  if (html > 0) parts.push(`${html} guide${html === 1 ? "" : "s"}`);
  if (steps > 0) parts.push(`${steps} step${steps === 1 ? "" : "s"}`);

  return parts.join(" · ") || `${items.length} step${items.length === 1 ? "" : "s"}`;
}

export function useTaskNurture() {
  const [states, setStates] = useState<TaskNurtureUserState[]>(() => getStoredNurtureStates());

  useEffect(() => {
    const handleUpdate = () => setStates(getStoredNurtureStates());
    window.addEventListener(TASK_NURTURE_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(TASK_NURTURE_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const getState = useCallback(
    (taskId: string, userId: string) => getNurtureStateForUser(taskId, userId, states),
    [states]
  );

  const getStartedCount = useCallback(
    (taskId: string) => getNurtureStartedCount(taskId, states),
    [states]
  );

  return {
    states,
    getState,
    getStartedCount,
    recordPopupShown: recordNurturePopupShown,
    markStarted: markNurtureStarted,
    markSnoozed: markNurtureSnoozed,
    markCompleted: markNurtureCompleted,
  };
}
