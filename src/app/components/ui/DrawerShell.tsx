import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export interface DrawerShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  width?: string; // e.g. "max-w-2xl" | "max-w-3xl"
  zIndex?: number; // e.g. 600, 650, 700, 1000
  headerRight?: React.ReactNode;
  customHeader?: React.ReactNode;
  outsideLeftActions?: React.ReactNode;
  tabs?: React.ReactNode;
  bodyClassName?: string;
  footer?: React.ReactNode;
  isGenerating?: boolean;
  isModal?: boolean;
  children: React.ReactNode;
}

export default function DrawerShell({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  width = "max-w-[70vw]",
  zIndex = 600,
  headerRight,
  customHeader,
  outsideLeftActions,
  tabs,
  bodyClassName,
  footer,
  isGenerating = false,
  isModal = false,
  children,
}: DrawerShellProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAttemptClose = () => {
    if (isGenerating) {
      if (window.confirm("PDF generation in progress — cancel?")) {
        onClose();
      }
    } else {
      onClose();
    }
  };

  const content = isModal ? (
    <div
      className="fixed inset-0 flex items-center justify-center max-sm:items-end max-sm:p-0 p-4 sm:p-6 overflow-hidden"
      style={{ zIndex }}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-scrim/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={handleAttemptClose}
      />

      {/* Modal Popup Panel */}
      <div
        className={`relative w-full ${width || "max-w-2xl"} max-h-[90vh] max-sm:max-h-[92dvh] max-sm:max-w-full max-sm:rounded-b-none bg-surface rounded-2xl shadow-2xl border border-line-alt flex flex-col z-50 overflow-hidden animate-in zoom-in-95 duration-200`}
        style={{ fontFamily: "DM Sans, sans-serif" }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 max-sm:px-4 py-4 border-b border-line-alt bg-surface-subtle flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-fg-700 flex items-center justify-center font-bold flex-shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2
                className="text-base font-bold text-fg-alt truncate"
                style={{ fontFamily: "DM Sans, sans-serif" }}
              >
                {title}
              </h2>
              {subtitle && (
                <p
                  className="text-xs text-fg-muted-alt truncate mt-0.5"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {headerRight}
            <button
              type="button"
              onClick={handleAttemptClose}
              className="w-8 h-8 rounded-lg hover:bg-surface-strong-alt flex items-center justify-center text-fg-muted-alt transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Tabs Bar */}
        {tabs && (
          <div className="flex-shrink-0 bg-surface border-b border-line-alt px-6 py-2.5">
            {tabs}
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className={`flex-1 overflow-y-auto overflow-x-hidden min-h-0 ${bodyClassName !== undefined ? bodyClassName : "p-6 space-y-6"}`}>
          {children}
        </div>

        {/* Modal Sticky Footer */}
        {footer && (
          <div className="flex items-center justify-between p-4 max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-line-alt bg-surface-subtle flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  ) : (
    <div
      className="fixed inset-0 flex justify-end overflow-hidden"
      style={{ zIndex }}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-scrim/40 backdrop-blur-xs transition-opacity"
        onClick={handleAttemptClose}
      />

      {/* Drawer Panel */}
      <div
        data-drawer-panel
        className={`relative w-full ${width} max-md:max-w-none! bg-surface shadow-2xl h-full flex flex-col z-50 transform transition-transform duration-300 ease-out border-l border-line/80 overflow-visible`}
        style={{ fontFamily: "DM Sans, sans-serif" }}
      >
        {/* Floating Outside-Left Close Button & Optional Stacked Actions */}
        <div className="absolute top-4 -left-10 max-md:left-auto max-md:right-3 max-md:top-3 z-50 flex flex-col max-md:flex-row gap-2">
          <button
            type="button"
            onClick={handleAttemptClose}
            className="w-10 h-10 max-md:rounded-full rounded-l-full bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis shadow-lg flex items-center justify-center transition-colors cursor-pointer"
            title="Close (Esc)"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
          {outsideLeftActions}
        </div>

        {/* Pearl-White Drawer Header or Custom Header */}
        {customHeader !== undefined ? (
          customHeader
        ) : (
          <div className={`flex items-center justify-between gap-3 px-6 max-md:pl-4 max-md:pr-16 pt-5 pb-3 bg-surface-subtle-alt flex-shrink-0 ${tabs ? "" : "border-b border-line-subtle pb-4"}`}>
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {icon && (
                <div className="w-9 h-9 rounded-xl bg-primary-50 text-brand-fg flex items-center justify-center font-bold flex-shrink-0">
                  {icon}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2
                  className="text-base font-bold text-fg truncate"
                  style={{ fontFamily: "DM Sans, sans-serif" }}
                >
                  {title}
                </h2>
                {subtitle && (
                  <p
                    className="text-xs text-fg-subtle truncate mt-0.5"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            {headerRight && (
              <div className="flex items-center gap-2 shrink-0">{headerRight}</div>
            )}
          </div>
        )}

        {/* Optional Tabs Bar */}
        {tabs && (
          <div className="flex-shrink-0 bg-surface-subtle-alt border-b border-line-subtle px-6 pt-1 pb-2.5">
            {tabs}
          </div>
        )}

        {/* Drawer Scrollable Body */}
        <div className={`flex-1 overflow-y-auto overflow-x-hidden min-h-0 ${bodyClassName !== undefined ? bodyClassName : "p-6 space-y-6"}`}>
          {children}
        </div>

        {/* Drawer Sticky Footer */}
        {footer && (
          <div className="flex items-center justify-between p-4 border-t border-line-alt bg-surface-subtle flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(content, document.body);
  }

  return content;
}
