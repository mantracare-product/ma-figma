import React from "react";
import { Check } from "lucide-react";

export interface StageStep {
  id: string;
  label: string;
  status: "done" | "current" | "upcoming";
}

interface StageTrackProps {
  steps: StageStep[];
  className?: string;
  onSelectStep?: (stepId: string) => void;
}

export default function StageTrack({
  steps,
  className = "",
  onSelectStep,
}: StageTrackProps) {
  if (!steps || steps.length === 0) return null;

  return (
    <div className={`w-full select-none ${className}`}>
      {/* Top Segmented Progress Bar */}
      <div className="flex items-center gap-1.5 w-full mb-3">
        {steps.map((step, index) => {
          const isDone = step.status === "done";
          const isCurrent = step.status === "current";

          return (
            <div
              key={`bar-${step.id || index}`}
              className="h-1.5 flex-1 rounded-full transition-all duration-300 overflow-hidden"
              style={{
                backgroundColor: isDone
                  ? "#10B981"
                  : isCurrent
                  ? "#2563EB"
                  : "rgba(148, 163, 184, 0.25)",
              }}
            >
              {isCurrent && (
                <div className="h-full w-full bg-primary-400/50 animate-pulse" />
              )}
            </div>
          );
        })}
      </div>

      {/* Step Indicators Grid */}
      <div
        className="grid gap-1.5 sm:gap-2"
        style={{
          gridTemplateColumns: `repeat(${Math.min(steps.length, 6)}, minmax(0, 1fr))`,
        }}
      >
        {steps.map((step, index) => {
          const isDone = step.status === "done";
          const isCurrent = step.status === "current";
          const isClickable = Boolean(onSelectStep);

          return (
            <button
              type="button"
              key={step.id || index}
              onClick={() => onSelectStep && onSelectStep(step.id)}
              disabled={!isClickable}
              className={`flex flex-col items-center text-center rounded-xl p-1.5 transition-all ${
                isClickable
                  ? "cursor-pointer hover:bg-surface-muted/70 active:scale-95"
                  : "cursor-default"
              } ${
                isCurrent
                  ? "bg-primary-50/80 ring-1 ring-primary-200/90"
                  : ""
              }`}
            >
              {/* Indicator Circle */}
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-all mb-1 ${
                  isDone
                    ? "bg-success-500 text-fg-on-emphasis shadow-xs"
                    : isCurrent
                    ? "bg-primary-600 text-fg-on-emphasis shadow-sm ring-3 ring-primary-500/20"
                    : "bg-surface-muted text-fg-subtle border border-line/80"
                }`}
              >
                {isDone ? (
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                ) : (
                  <span>{index + 1}</span>
                )}
              </div>

              {/* Step Label */}
              <span
                className={`text-[10px] sm:text-xs leading-tight transition-colors text-center line-clamp-2 ${
                  isCurrent
                    ? "font-semibold text-fg"
                    : isDone
                    ? "font-medium text-fg-secondary"
                    : "font-normal text-fg-subtle"
                }`}
              >
                {step.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
