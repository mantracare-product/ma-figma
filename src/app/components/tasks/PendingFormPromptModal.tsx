import React from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ClipboardList, X } from "lucide-react";

export interface PendingFormPromptModalProps {
  isOpen: boolean;
  formName: string;
  onClose: () => void;
  onFillForm: () => void;
}

export default function PendingFormPromptModal({
  isOpen,
  formName,
  onClose,
  onFillForm,
}: PendingFormPromptModalProps) {
  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[30000] flex items-center justify-center p-4 bg-scrim/50"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Complete Attached Form First"
        className="w-full max-w-[420px] bg-surface rounded-2xl border border-line shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onClose())}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary-50 text-brand-fg flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <h3 className="m-0 text-sm font-bold text-fg">Complete Attached Form First</h3>
              <p className="m-0 mt-0.5 text-xs text-fg-muted">
                Please fill and submit the attached form before marking this task as done.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-surface-muted cursor-pointer text-fg-muted"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl border border-line bg-surface-subtle px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-fg truncate">{formName}</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-warning-fg-700 bg-warning-50 border border-warning-200 px-2 py-0.5 rounded-full shrink-0">
            Pending
          </span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onFillForm}
            className="h-9 px-4 rounded-xl bg-brand hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Fill Form</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
