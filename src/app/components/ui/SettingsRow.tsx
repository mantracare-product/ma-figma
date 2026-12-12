import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Tooltip } from "./Tooltip";

interface SettingsRowProps {
  icon: React.ReactNode;
  iconBg?: string;
  title: string;
  infoText?: string;
  rightControl?: React.ReactNode;
  expandable?: boolean;
  defaultOpen?: boolean;
  children?: React.ReactNode;
}

export const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  iconBg = "bg-primary-50",
  title,
  infoText,
  rightControl,
  expandable = true,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-line-alt bg-surface overflow-hidden">
      <button
        type="button"
        onClick={() => expandable && setOpen((o) => !o)}
        className={`w-full flex items-center justify-between px-4 py-3.5 ${
          expandable ? "hover:bg-surface-subtle cursor-pointer" : "cursor-default"
        } transition-colors`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg}`}
          >
            {icon}
          </div>
          <span
            className="text-sm font-semibold"
            style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}
          >
            {title}
          </span>
          {infoText && (
            <Tooltip text={infoText}>
              <span className="text-fg-faint-alt text-xs cursor-help select-none">ⓘ</span>
            </Tooltip>
          )}
        </div>
        <div
          className="flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {rightControl}
          {expandable && (
            <ChevronDown
              onClick={() => setOpen((o) => !o)}
              className={`w-4 h-4 text-fg-subtle-alt transition-transform cursor-pointer ${
                open ? "rotate-180" : ""
              }`}
            />
          )}
        </div>
      </button>
      {expandable && open && (
        <div className="border-t border-line-subtle-alt px-4 py-4 space-y-3 bg-surface-subtle/30">
          {children}
        </div>
      )}
    </div>
  );
};
