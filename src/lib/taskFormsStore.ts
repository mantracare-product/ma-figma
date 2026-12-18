import { useEffect, useState } from "react";
import type { TaskAttachedForm, TaskEntity } from "../types/task";

const KEY = "mantra_task_form_submissions_v1";
export const TASK_FORMS_EVENT = "mantra_task_forms_updated";

/** One submission of one attached form, stored against the task AND the contact it concerns. */
export interface TaskFormSubmission {
  id: string;
  taskId: string;
  formId: number;
  formName: string;
  clientId?: string;
  clientName?: string;
  values: Record<string, any>;
  submittedAt: string;
  submittedBy: string;
}

function read(): TaskFormSubmission[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getTaskFormSubmissions(taskId: string): TaskFormSubmission[] {
  return read().filter((s) => s.taskId === taskId);
}

export function getContactFormSubmissions(clientId: string): TaskFormSubmission[] {
  return read().filter((s) => s.clientId === clientId);
}

export function submitTaskForm(input: Omit<TaskFormSubmission, "id" | "submittedAt">): TaskFormSubmission {
  const sub: TaskFormSubmission = { ...input, id: `tfs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, submittedAt: new Date().toISOString() };
  // one live submission per (task, form): a resubmit replaces the previous one
  const rest = read().filter((s) => !(s.taskId === input.taskId && s.formId === input.formId));
  try {
    localStorage.setItem(KEY, JSON.stringify([sub, ...rest]));
    window.dispatchEvent(new Event(TASK_FORMS_EVENT));
  } catch {}
  return sub;
}

export function sortAttachedForms(forms: TaskAttachedForm[] = []): TaskAttachedForm[] {
  return [...forms].sort((a, b) => a.order - b.order);
}

/** Required forms that still have no submission. Used to block Mark complete. */
export function getPendingRequiredForms(task: Pick<TaskEntity, "id" | "attachedForms">): TaskAttachedForm[] {
  const forms = task.attachedForms || [];
  if (forms.length === 0) return [];
  const done = new Set(getTaskFormSubmissions(task.id).map((s) => s.formId));
  return sortAttachedForms(forms).filter((f) => f.required && !done.has(f.formId));
}

export function useTaskFormSubmissions(taskId: string) {
  const [subs, setSubs] = useState<TaskFormSubmission[]>(() => getTaskFormSubmissions(taskId));
  useEffect(() => {
    const sync = () => setSubs(getTaskFormSubmissions(taskId));
    sync();
    window.addEventListener(TASK_FORMS_EVENT, sync);
    return () => window.removeEventListener(TASK_FORMS_EVENT, sync);
  }, [taskId]);
  return subs;
}
