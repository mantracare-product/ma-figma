import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ArrowRight, CheckCircle2, ClipboardList } from "lucide-react";
import type { TaskEntity } from "../../../types/task";
import { sortAttachedForms, useTaskFormSubmissions } from "../../../lib/taskFormsStore";
import { fmtDate } from "../../../lib/dateFmt";
import TaskFormFillModal from "./TaskFormFillModal";

/** Task detail: attached forms with submission state. Submissions are stored against the task and the contact. */
export default function TaskFormsSection({ task, submittedBy = "Team member" }: { task: TaskEntity; submittedBy?: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isPatientPortal = location.pathname.startsWith("/patient");
  const subs = useTaskFormSubmissions(task.id);
  const [filling, setFilling] = useState<number | null>(null);
  const forms = sortAttachedForms(task.attachedForms);
  if (forms.length === 0) return null;
  const pending = forms.filter((f) => f.required && !subs.some((s) => s.formId === f.formId)).length;

  return (
    <section className="rounded-xl border border-line bg-surface p-4 space-y-2.5" aria-label="Forms" data-testid="task-forms-section">
      <div className="flex items-center justify-between">
        <h4 className="m-0 inline-flex items-center gap-1.5 text-sm font-bold text-fg"><ClipboardList className="w-4 h-4 text-fg-muted" aria-hidden="true" />Forms</h4>
        {pending > 0 ? <span className="text-[11px] font-semibold text-warning-fg-700">{pending} required to complete</span> : <span className="text-[11px] text-success-fg-700 font-semibold">All required forms done</span>}
      </div>
      {forms.map((f) => {
        const sub = subs.find((s) => s.formId === f.formId);
        return (
          <div key={f.formId} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface-subtle px-3 py-2">
            {sub ? <CheckCircle2 className="w-4 h-4 text-success-fg-600 shrink-0" aria-hidden="true" /> : <span className="w-4 h-4 rounded-full border border-line-strong shrink-0" aria-hidden="true" />}
            <div className="flex-1 min-w-0">
              <p className="m-0 text-xs font-semibold text-fg truncate">{f.formName}{f.required && <span className="ml-1.5 text-[10px] font-bold text-danger-fg-600">Required</span>}</p>
              <p className="m-0 text-[11px] text-fg-muted">{sub ? `Submitted ${fmtDate(sub.submittedAt.slice(0, 10))} by ${sub.submittedBy}` : "Not submitted"}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isPatientPortal) {
                  navigate(`/patient/forms/${f.formId}?taskId=${encodeURIComponent(task.id)}`);
                } else {
                  setFilling(f.formId);
                }
              }}
              className={
                sub
                  ? "h-8 px-3 rounded-lg border border-line bg-surface text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
                  : "inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0"
              }
            >
              {sub ? (
                "View / resubmit"
              ) : (
                <>
                  <span>Fill Form</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        );
      })}
      {filling !== null && <TaskFormFillModal task={task} formId={filling} onClose={() => setFilling(null)} submittedBy={submittedBy} />}
    </section>
  );
}
