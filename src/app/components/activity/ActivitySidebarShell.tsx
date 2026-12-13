import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Settings as SettingsIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Modal } from "../ui/Modal";
import { useIsDesktopNav } from "../../../hooks/useMediaQuery";

const ACTIVITY_COLLAPSIBLE_CONFIG_KEY = "ma_activity_collapsible_config";

export interface ActivitySidebarShellProps {
  isCollapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  activities: any[];
  clientId?: string;
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  processId?: string;
  processName?: string;
  appointmentId?: string;
  claimId?: string;
  invoiceId?: string;
  exportFilenamePrefix?: string;
  motionKeyPrefix?: string;
  /** Keep the open panel in view while the page scrolls (it then scrolls inside itself). */
  sticky?: boolean;
  children: React.ReactNode;
}

export default function ActivitySidebarShell({
  isCollapsed,
  onCollapsedChange,
  motionKeyPrefix = "activity",
  sticky = false,
  children,
}: ActivitySidebarShellProps) {
  const [isActivityCollapseLocked, setIsActivityCollapseLocked] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(ACTIVITY_COLLAPSIBLE_CONFIG_KEY);
      if (saved) return Boolean(JSON.parse(saved).locked);
    } catch {}
    return false;
  });
  const [defaultActivityCollapsed, setDefaultActivityCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(ACTIVITY_COLLAPSIBLE_CONFIG_KEY);
      if (saved) return Boolean(JSON.parse(saved).defaultCollapsed);
    } catch {}
    return false;
  });
  const [showActivityConfigModal, setShowActivityConfigModal] = useState(false);
  const [draftLockCollapse, setDraftLockCollapse] = useState(isActivityCollapseLocked);
  const [draftDefaultCollapsed, setDraftDefaultCollapsed] = useState(defaultActivityCollapsed);

  useEffect(() => {
    if (defaultActivityCollapsed && !isCollapsed) {
      onCollapsedChange(true);
    }
    // Only apply default collapsed on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Phones and tablets stack the panel full width; there is no side column to collapse.
  const isDesktop = useIsDesktopNav();
  if (!isDesktop) return <div className="w-full min-w-0">{children}</div>;

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {isCollapsed ? (
          <motion.div
            key={`collapsed-${motionKeyPrefix}-handle`}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.2 }}
            className="shrink-0 sticky top-6 z-20 flex flex-col items-end gap-1.5"
          >
            <button
              type="button"
              disabled={isActivityCollapseLocked}
              onClick={() => {
                if (!isActivityCollapseLocked) onCollapsedChange(false);
              }}
              className={`w-6 h-8 bg-surface border border-line border-r-0 rounded-l-md shadow-xs flex items-center justify-center transition-all ${
                isActivityCollapseLocked
                  ? "text-fg-faint cursor-not-allowed"
                  : "hover:border-primary-400 text-fg-muted hover:text-primary-fg-600 cursor-pointer hover:bg-surface-subtle"
              }`}
              title={isActivityCollapseLocked ? "Collapsible view is locked" : "Expand Activity"}
              aria-label="Expand Activity"
            >
              {isActivityCollapseLocked ? (
                <Lock className="w-3 h-3" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftLockCollapse(isActivityCollapseLocked);
                setDraftDefaultCollapsed(defaultActivityCollapsed);
                setShowActivityConfigModal(true);
              }}
              className="w-6 h-7 bg-surface border border-line border-r-0 hover:border-primary-400 text-fg-subtle hover:text-primary-fg-600 rounded-l-md shadow-xs flex items-center justify-center transition-all cursor-pointer hover:bg-surface-subtle"
              title="Configure collapsible view"
              aria-label="Configure collapsible view"
            >
              <SettingsIcon className="w-3 h-3" />
            </button>
          </motion.div>
        ) : (
          <motion.div
            key={`${motionKeyPrefix}-activity-sidebar`}
            initial={{ width: 0, opacity: 0, x: 20 }}
            animate={{ width: "58%", opacity: 1, x: 0 }}
            exit={{ width: 0, opacity: 0, x: 20 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className={`w-full lg:w-[58%] overflow-visible shrink-0 ${sticky ? "lg:sticky lg:top-0 self-start z-10" : "relative"}`}
          >
            {/* Small buttons ON the left vertical border of the activity section */}
            <div className="absolute -left-3.5 top-6 z-30 flex flex-col items-center gap-1.5">
              <button
                type="button"
                disabled={isActivityCollapseLocked}
                onClick={() => {
                  if (!isActivityCollapseLocked) onCollapsedChange(true);
                }}
                className={`w-7 h-7 bg-surface border border-line rounded-full shadow-md flex items-center justify-center transition-all ${
                  isActivityCollapseLocked
                    ? "text-fg-faint cursor-not-allowed"
                    : "hover:border-primary-400 text-fg-muted hover:text-primary-fg-600 cursor-pointer hover:bg-surface-subtle hover:scale-105 active:scale-95"
                }`}
                title={isActivityCollapseLocked ? "Collapsible view is locked" : "Collapse Activity"}
                aria-label="Collapse Activity"
              >
                {isActivityCollapseLocked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftLockCollapse(isActivityCollapseLocked);
                  setDraftDefaultCollapsed(defaultActivityCollapsed);
                  setShowActivityConfigModal(true);
                }}
                className="w-7 h-7 bg-surface border border-line hover:border-primary-400 text-fg-subtle hover:text-primary-fg-600 rounded-full shadow-md flex items-center justify-center transition-all cursor-pointer hover:bg-surface-subtle hover:scale-105 active:scale-95"
                title="Configure collapsible view"
                aria-label="Configure collapsible view"
              >
                <SettingsIcon className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="w-full overflow-hidden rounded-xl">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Configure Activity Collapsible View Modal */}
      {showActivityConfigModal && (
        <Modal
          isOpen={true}
          onClose={() => setShowActivityConfigModal(false)}
          title="Configure Collapsible View"
          maxWidth="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setShowActivityConfigModal(false)}
                className="px-4 py-2 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsActivityCollapseLocked(draftLockCollapse);
                  setDefaultActivityCollapsed(draftDefaultCollapsed);
                  if (draftDefaultCollapsed) {
                    onCollapsedChange(true);
                  }
                  try {
                    localStorage.setItem(
                      ACTIVITY_COLLAPSIBLE_CONFIG_KEY,
                      JSON.stringify({
                        locked: draftLockCollapse,
                        defaultCollapsed: draftDefaultCollapsed,
                      })
                    );
                  } catch {}
                  setShowActivityConfigModal(false);
                  toast.success("Collapsible view settings saved");
                }}
                className="px-4 py-2 rounded-lg bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold shadow-xs cursor-pointer"
              >
                Save Settings
              </button>
            </div>
          }
        >
          <div className="space-y-3">
            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-line bg-surface-subtle/50 cursor-pointer">
              <div>
                <span className="block text-xs sm:text-sm font-bold text-fg">
                  Lock collapsible view
                </span>
                <span className="block text-xs text-fg-muted mt-0.5">
                  Prevent expanding or collapsing the activity panel
                </span>
              </div>
              <input
                type="checkbox"
                checked={draftLockCollapse}
                onChange={(e) => setDraftLockCollapse(e.target.checked)}
                className="w-4 h-4 rounded border-line-strong text-brand-fg focus:ring-brand cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-line bg-surface-subtle/50 cursor-pointer">
              <div>
                <span className="block text-xs sm:text-sm font-bold text-fg">
                  Set as default collapsed
                </span>
                <span className="block text-xs text-fg-muted mt-0.5">
                  Always start with the activity panel collapsed when opening a detail view
                </span>
              </div>
              <input
                type="checkbox"
                checked={draftDefaultCollapsed}
                onChange={(e) => setDraftDefaultCollapsed(e.target.checked)}
                className="w-4 h-4 rounded border-line-strong text-brand-fg focus:ring-brand cursor-pointer"
              />
            </label>
          </div>
        </Modal>
      )}
    </>
  );
}
