import React, { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { toast } from "sonner";
import { getStoredForms, type FieldDef } from "../../../data/forms";
import type { TaskEntity } from "../../../types/task";
import {
  getPendingRequiredForms,
  submitTaskForm,
  useTaskFormSubmissions,
} from "../../../lib/taskFormsStore";
import { useTasks } from "../../../lib/tasksStore";

function FieldInput({ f, value, onChange }: { f: FieldDef; value: any; onChange: (v: any) => void }) {
  const base = "w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg";
  switch (f.type) {
    case "textarea":
      return (
        <textarea
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-fg"
          placeholder={f.placeholder}
        />
      );
    case "select":
      return (
        <select value={value || ""} onChange={(e) => onChange(e.target.value)} className={base}>
          <option value="">Select</option>
          {(f.options || []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case "radio":
      return (
        <div className="flex flex-wrap gap-3">
          {(f.options || []).map((o) => (
            <label key={o.value} className="inline-flex items-center gap-1.5 text-xs">
              <input type="radio" checked={value === o.value} onChange={() => onChange(o.value)} />
              {o.label}
            </label>
          ))}
        </div>
      );
    case "multiselect":
      return (
        <div className="flex flex-wrap gap-3">
          {(f.options || []).map((o) => {
            const arr: string[] = Array.isArray(value) ? value : [];
            return (
              <label key={o.value} className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={arr.includes(o.value)}
                  onChange={(e) =>
                    onChange(e.target.checked ? [...arr, o.value] : arr.filter((x) => x !== o.value))
                  }
                />
                {o.label}
              </label>
            );
          })}
        </div>
      );
    case "checkbox":
    case "toggle":
      return (
        <label className="inline-flex items-center gap-1.5 text-xs">
          <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          {f.placeholder || "Yes"}
        </label>
      );
    case "rating":
      return (
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              aria-label={`${n} of 5`}
              className={`w-7 h-7 rounded-md border text-xs cursor-pointer ${
                value >= n ? "bg-primary-50 border-primary-300 text-brand-fg" : "border-line text-fg-muted"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      );
    case "date":
    case "time":
    case "number":
    case "email":
    case "tel":
    case "url":
    case "password":
      return (
        <input
          type={f.type}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className={base}
          placeholder={f.placeholder}
        />
      );
    case "signature":
    case "drawing":
    case "file":
      return (
        <input
          type="text"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className={base}
          placeholder={f.type === "file" ? "File name" : "Type your full name to sign"}
        />
      );
    default:
      return (
        <input
          type="text"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className={base}
          placeholder={f.placeholder}
        />
      );
  }
}

export interface TaskFormFillModalProps {
  task: TaskEntity;
  formId: number;
  itemId?: string;
  onClose: () => void;
  onSubmitted?: () => void;
  submittedBy?: string;
  userId?: string;
  userName?: string;
  autoCompleteIfAllFormsDone?: boolean;
}

export default function TaskFormFillModal({
  task,
  formId,
  itemId,
  onClose,
  onSubmitted,
  submittedBy = "Team member",
  userId,
  userName,
  autoCompleteIfAllFormsDone = true,
}: TaskFormFillModalProps) {
  const { updateTask, markNurtureCompleted } = useTasks();
  const form = getStoredForms().find((f) => f.id === formId);
  const existing = useTaskFormSubmissions(task.id).find((s) => s.formId === formId);
  const [values, setValues] = useState<Record<string, any>>(existing?.values || {});
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!form) return null;

  const submit = () => {
    const errs: Record<string, string> = {};
    form.fields.forEach((f) => {
      const v = values[f.label];
      if (
        f.required &&
        (v === undefined || v === "" || (Array.isArray(v) && v.length === 0) || v === false)
      ) {
        errs[f.label] = "Required";
      }
    });
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const client = task.assignee?.clientId
      ? { id: task.assignee.clientId, name: task.assignee.clientName }
      : undefined;

    submitTaskForm({
      taskId: task.id,
      formId,
      formName: form.name,
      clientId: client?.id,
      clientName: client?.name,
      values,
      submittedBy,
    });

    const nowStr = new Date().toLocaleString();
    const completionKeys = Array.from(
      new Set([userId, userName, client?.id, client?.name, "current-user"].filter(Boolean) as string[])
    );

    const updatedStudioItems = task.studioItems
      ? task.studioItems.map((it) => {
          const matchesItem = itemId ? it.id === itemId : false;
          const matchesForm =
            it.resource?.type === "form" && Number(it.resource.value) === Number(formId);
          if (!matchesItem && !matchesForm) return it;
          const nextComp = { ...(it.completion || {}) };
          completionKeys.forEach((k) => {
            nextComp[k] = { done: true, doneAt: nowStr };
          });
          return { ...it, completion: nextComp };
        })
      : undefined;

    const remainingPending = getPendingRequiredForms({
      ...task,
      studioItems: updatedStudioItems,
    });

    if (autoCompleteIfAllFormsDone && remainingPending.length === 0) {
      updateTask(task.id, {
        ...(updatedStudioItems ? { studioItems: updatedStudioItems } : {}),
        status: "completed",
        stageId: "task-stg-completed",
        stageName: "Task Completed",
      });
      if (task.taskType === "feature_nurture") {
        markNurtureCompleted(task.id, userId || client?.id || "current-user");
      }
      toast.success(`${form.name} submitted — Task marked as done`);
    } else {
      if (updatedStudioItems) {
        updateTask(task.id, { studioItems: updatedStudioItems });
      }
      toast.success(
        remainingPending.length > 0
          ? `${form.name} submitted (${remainingPending.length} form remaining)`
          : `${form.name} submitted`
      );
    }

    onSubmitted?.();
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[30000] flex items-center justify-center p-4 bg-scrim/50"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={form.name}
        className="w-full max-w-[520px] max-h-[88dvh] overflow-y-auto bg-surface rounded-2xl border border-line shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onClose())}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="m-0 text-base font-bold text-fg">{form.name}</h3>
            {form.description && <p className="m-0 mt-0.5 text-xs text-fg-muted">{form.description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-surface-muted cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {form.fields.map((f) => (
          <div key={f.label}>
            <label className="text-xs font-semibold text-fg-secondary block mb-1">
              {f.label}
              {f.required && <span className="text-danger-fg-500"> *</span>}
            </label>
            <FieldInput
              f={f}
              value={values[f.label]}
              onChange={(v) => setValues((p) => ({ ...p, [f.label]: v }))}
            />
            {errors[f.label] && (
              <p className="m-0 mt-1 text-[11px] text-danger-fg-600" role="alert">
                {errors[f.label]}
              </p>
            )}
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-line text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            className="h-9 px-4 rounded-lg bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-bold cursor-pointer"
          >
            {existing ? "Resubmit" : "Submit"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
