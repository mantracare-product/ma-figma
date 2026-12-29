import { useEffect, useState } from "react";
import type { TaskAttachedForm, TaskEntity } from "../types/task";
import { getActiveAbdmOrgId, resolveMappedAbdmRecordType, type AbdmRecordType } from "./abdm/recordTypesMapping";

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
  abdmRecordType?: AbdmRecordType;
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
  const abdmRecordType =
    input.abdmRecordType ?? resolveMappedAbdmRecordType(getActiveAbdmOrgId(), `form:${input.formId}`);
  const sub: TaskFormSubmission = {
    ...input,
    ...(abdmRecordType ? { abdmRecordType } : {}),
    id: `tfs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    submittedAt: new Date().toISOString(),
  };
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

/** Whether a given form has already been submitted for this task. */
export function isFormSubmittedForTask(taskId: string, formId: number | string): boolean {
  const numId = Number(formId);
  return getTaskFormSubmissions(taskId).some((s) => s.formId === numId || String(s.formId) === String(formId));
}

/** Required / attached forms (both legacy attachedForms and checklist item form resources) that still have no submission. */
export function getPendingRequiredForms(
  task: Pick<TaskEntity, "id" | "attachedForms" | "studioItems">
): TaskAttachedForm[] {
  const done = new Set(getTaskFormSubmissions(task.id).map((s) => s.formId));
  const pending: TaskAttachedForm[] = [];
  const seen = new Set<number>();

  sortAttachedForms(task.attachedForms || []).forEach((f) => {
    if (f.required && !done.has(f.formId) && !seen.has(f.formId)) {
      seen.add(f.formId);
      pending.push(f);
    }
  });

  (task.studioItems || []).forEach((item, idx) => {
    if (item.resource?.type === "form" && item.resource.value) {
      const fid = Number(item.resource.value);
      if (!Number.isNaN(fid) && !done.has(fid) && !seen.has(fid)) {
        seen.add(fid);
        pending.push({
          formId: fid,
          formName: item.resource.name || "Attached Form",
          required: true,
          order: 1000 + idx,
        });
      }
    }
  });

  return pending;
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
