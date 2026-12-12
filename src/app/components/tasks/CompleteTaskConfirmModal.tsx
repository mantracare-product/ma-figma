import React from "react";
import { X, ListTodo, CheckSquare } from "lucide-react";

interface CompleteTaskConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalCount: number;
  completedCount: number;
  incompleteItems: Array<{ id: string; title: string }>;
  onConfirm: () => void;
}

export function CompleteTaskConfirmModal({
  isOpen,
  onClose,
  totalCount,
  completedCount,
  incompleteItems,
  onConfirm,
}: CompleteTaskConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-emphasis/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-xl shadow-xl border border-line/90 w-full max-w-[440px] p-6 relative animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top icon */}
        <div className="flex justify-center mb-3.5">
          <div className="w-11 h-11 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-brand-fg">
            <CheckSquare className="w-5 h-5" />
          </div>
        </div>

        {/* Heading & subtitle */}
        <div className="text-center space-y-1.5 mb-5">
          <h2
            className="text-base sm:text-lg font-bold text-fg tracking-tight"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Looks like there&apos;s more to do
          </h2>
          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed max-w-sm mx-auto">
            There are incomplete checklist items. Completing this task will automatically mark all remaining items as completed.
          </p>
        </div>

        {/* Checklist summary card */}
        <div className="rounded-lg border border-line bg-surface-subtle/50 p-4 space-y-3 mb-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-fg-soft">
              <ListTodo className="w-4 h-4 text-brand-fg shrink-0" />
              <span>Checklist</span>
            </div>
            <span className="text-xs text-fg-muted font-medium">
              {completedCount} of {totalCount} completed
            </span>
          </div>

          <ul className="max-h-40 overflow-y-auto space-y-1.5 pt-1 pr-1.5 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-surface-stronger/80 hover:[&::-webkit-scrollbar-thumb]:bg-neutral-solid-muted">
            {incompleteItems.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-2.5 text-xs sm:text-sm text-fg-secondary"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-neutral-solid-muted mt-1.5 shrink-0" />
                <span className="leading-snug">{item.title}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs sm:text-sm font-medium text-fg-secondary transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            Complete task
          </button>
        </div>
      </div>
    </div>
  );
}
