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
  children: React.ReactNode;
}

export default function ActivitySidebarShell({
  isCollapsed,
  onCollapsedChange,
  motionKeyPrefix = "activity",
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
              className={`w-6 h-8 bg-white border border-slate-200 border-r-0 rounded-l-md shadow-xs flex items-center justify-center transition-all ${
                isActivityCollapseLocked
                  ? "text-slate-300 cursor-not-allowed"
                  : "hover:border-blue-400 text-slate-500 hover:text-blue-600 cursor-pointer hover:bg-slate-50"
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
              className="w-6 h-7 bg-white border border-slate-200 border-r-0 hover:border-blue-400 text-slate-400 hover:text-blue-600 rounded-l-md shadow-xs flex items-center justify-center transition-all cursor-pointer hover:bg-slate-50"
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
            className="w-full lg:w-[58%] overflow-visible shrink-0 relative"
          >
            {/* Small buttons ON the left vertical border of the activity section */}
            <div className="absolute -left-3.5 top-6 z-30 flex flex-col items-center gap-1.5">
              <button
                type="button"
                disabled={isActivityCollapseLocked}
                onClick={() => {
                  if (!isActivityCollapseLocked) onCollapsedChange(true);
                }}
                className={`w-7 h-7 bg-white border border-slate-200 rounded-full shadow-md flex items-center justify-center transition-all ${
                  isActivityCollapseLocked
                    ? "text-slate-300 cursor-not-allowed"
                    : "hover:border-blue-400 text-slate-500 hover:text-blue-600 cursor-pointer hover:bg-slate-50 hover:scale-105 active:scale-95"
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
                className="w-7 h-7 bg-white border border-slate-200 hover:border-blue-400 text-slate-400 hover:text-blue-600 rounded-full shadow-md flex items-center justify-center transition-all cursor-pointer hover:bg-slate-50 hover:scale-105 active:scale-95"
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
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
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
                className="px-4 py-2 rounded-lg bg-[#1456f0] hover:bg-[#1046c8] text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                Save Settings
              </button>
            </div>
          }
        >
          <div className="space-y-3">
            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 cursor-pointer">
              <div>
                <span className="block text-xs sm:text-sm font-bold text-slate-900">
                  Lock collapsible view
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">
                  Prevent expanding or collapsing the activity panel
                </span>
              </div>
              <input
                type="checkbox"
                checked={draftLockCollapse}
                onChange={(e) => setDraftLockCollapse(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#1456f0] focus:ring-[#1456f0] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 cursor-pointer">
              <div>
                <span className="block text-xs sm:text-sm font-bold text-slate-900">
                  Set as default collapsed
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">
                  Always start with the activity panel collapsed when opening a detail view
                </span>
              </div>
              <input
                type="checkbox"
                checked={draftDefaultCollapsed}
                onChange={(e) => setDraftDefaultCollapsed(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#1456f0] focus:ring-[#1456f0] cursor-pointer"
              />
            </label>
          </div>
        </Modal>
      )}
    </>
  );
}
