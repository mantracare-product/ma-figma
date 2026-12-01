import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  Settings as SettingsIcon,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { appendActivity, getActivity } from "../../../lib/activityEngine";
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

const SAMPLE_ACTIVITY_CSV_ROWS: Array<{
  activity: string;
  dueDate: string;
  dueTime: string;
  status: "pending" | "completed";
  assignedMembers: string;
  process: string;
  createdBy: string;
  timestamp: string;
}> = [
  {
    activity: "Call patient to confirm pre-op fasting instructions",
    dueDate: "2026-12-03",
    dueTime: "10:00",
    status: "pending",
    assignedMembers: "Akshita Sharma",
    process: "Patient Intake",
    createdBy: "Admin User",
    timestamp: "2026-12-01T09:00:00.000Z",
  },
  {
    activity: "Verify insurance pre-authorization approval before surgery",
    dueDate: "2026-12-04",
    dueTime: "14:30",
    status: "pending",
    assignedMembers: "Alice; Charu Arora",
    process: "Insurance and Claims",
    createdBy: "Admin User",
    timestamp: "2026-12-01T10:15:00.000Z",
  },
  {
    activity: "Send post-visit care summary and prescription copy",
    dueDate: "2026-12-01",
    dueTime: "16:00",
    status: "completed",
    assignedMembers: "Akshita Sharma",
    process: "Patient Intake",
    createdBy: "Admin User",
    timestamp: "2026-12-01T11:30:00.000Z",
  },
];

export default function ActivitySidebarShell({
  isCollapsed,
  onCollapsedChange,
  activities,
  clientId,
  clientName,
  clientEmail,
  clientPhone,
  processId,
  processName,
  appointmentId,
  claimId,
  invoiceId,
  exportFilenamePrefix,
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
  const [showActivityImportModal, setShowActivityImportModal] = useState(false);
  const activityCsvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (defaultActivityCollapsed && !isCollapsed) {
      onCollapsedChange(true);
    }
    // Only apply default collapsed on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownloadSampleActivityCsv = () => {
    const escapeCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "Activity",
      "Due Date",
      "Due Time",
      "Status",
      "Assigned Members",
      "Process",
      "Created By",
      "Timestamp",
    ];
    const lines = [
      headers.join(","),
      ...SAMPLE_ACTIVITY_CSV_ROWS.map((r) =>
        [
          r.activity,
          r.dueDate,
          r.dueTime,
          r.status,
          r.assignedMembers,
          r.process,
          r.createdBy,
          r.timestamp,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "activity-cards-sample.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Downloaded sample Activity cards CSV");
  };

  const handleExportActivityCsv = () => {
    const engineRows = clientId ? getActivity(String(clientId), processId) : [];
    const mergedMap = new Map<string, any>();
    [...(activities || []), ...engineRows].forEach((r: any, idx: number) => {
      const key = r?.id ? String(r.id) : `row-${idx}`;
      if (!mergedMap.has(key)) mergedMap.set(key, r);
    });
    const rows = Array.from(mergedMap.values()).filter((r: any) => r?.type === "reminder");
    if (rows.length === 0) {
      toast.info("No Activity cards to export");
      return;
    }
    const escapeCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "Activity",
      "Due Date",
      "Due Time",
      "Status",
      "Assigned Members",
      "Process",
      "Created By",
      "Timestamp",
    ];
    const lines = [
      headers.join(","),
      ...rows.map((r: any) =>
        [
          r.reminderNote || r.details?.primary || r.title || "",
          r.reminderDate || "",
          r.reminderTime || "",
          r.status || "pending",
          Array.isArray(r.assignedMembers)
            ? r.assignedMembers.map((m: any) => m?.name).filter(Boolean).join("; ")
            : "",
          r.processName || "",
          r.createdByName || r.createdBy || "user",
          r.timestamp || r.date || "",
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const prefix = (exportFilenamePrefix || clientName || "contact").toLowerCase().replace(/\s+/g, "-");
    link.download = `${prefix}-activity-cards.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} Activity card${rows.length === 1 ? "" : "s"}`);
  };

  const importActivityCsvFile = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const parseCsvLine = (line: string): string[] => {
        const out: string[] = [];
        let cur = "";
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
              cur += '"';
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (ch === "," && !inQuotes) {
            out.push(cur);
            cur = "";
          } else {
            cur += ch;
          }
        }
        out.push(cur);
        return out.map((s) => s.trim());
      };

      const rawLines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (rawLines.length === 0) {
        toast.error("CSV file is empty");
        return;
      }

      const firstCols = parseCsvLine(rawLines[0]).map((c) => c.toLowerCase());
      const hasHeader =
        firstCols.includes("activity") ||
        firstCols.includes("due date") ||
        firstCols.includes("status") ||
        firstCols.includes("assigned members");
      const dataLines = hasHeader ? rawLines.slice(1) : rawLines;

      let importedCount = 0;
      const todayStr = new Date().toISOString().slice(0, 10);
      const maxExistingTime = (activities || []).reduce((max, item: any) => {
        const t = new Date(item?.timestamp || item?.date || "").getTime();
        return !isNaN(t) && t > max ? t : max;
      }, Date.now());
      const importBaseTime = Math.max(Date.now(), maxExistingTime + 60_000);

      dataLines.forEach((line, rowIdx) => {
        const cols = parseCsvLine(line);
        if (cols.every((c) => !c)) return;
        const col = (name: string, fallbackIdx: number) => {
          if (!hasHeader) return cols[fallbackIdx] || "";
          const found = firstCols.indexOf(name);
          return found >= 0 ? cols[found] || "" : "";
        };
        const reminderNote = col("activity", 0) || col("title", 0) || "Imported activity";
        const reminderDate = col("due date", 1) || todayStr;
        const reminderTime = col("due time", 2) || undefined;
        const rawStatus = (col("status", 3) || "pending").toLowerCase();
        const status: "pending" | "completed" = rawStatus === "completed" ? "completed" : "pending";
        const rawMembers = col("assigned members", 4);
        const assignedMembers = rawMembers
          .split(/[;,]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((name, mIdx) => ({
            id: `csv-member-${Date.now()}-${rowIdx}-${mIdx}`,
            name,
          }));
        const rowProcessName = col("process", 5) || processName || undefined;
        const createdByName = col("created by", 6) || "Admin User";
        const rawTimestamp = col("timestamp", 7);
        const parsedRawTime = rawTimestamp ? new Date(rawTimestamp).getTime() : NaN;
        const timestamp =
          !isNaN(parsedRawTime) && parsedRawTime >= importBaseTime
            ? new Date(parsedRawTime).toISOString()
            : new Date(importBaseTime + (dataLines.length - rowIdx) * 1000).toISOString();

        appendActivity({
          type: "reminder",
          clientId,
          clientName,
          processId,
          processName: rowProcessName,
          appointmentId,
          claimId,
          invoiceId,
          status,
          timestamp,
          createdBy: "user",
          createdByName,
          reminderNote,
          reminderDate,
          ...(reminderTime ? { reminderTime } : {}),
          assignedMembers,
          details: {
            primary: reminderNote,
          },
        });
        importedCount++;
      });

      if (importedCount > 0) {
        setShowActivityImportModal(false);
        toast.success(`Imported ${importedCount} Activity card${importedCount === 1 ? "" : "s"}`);
      } else {
        toast.error("No valid Activity card rows found in CSV");
      }
    };
    reader.readAsText(file);
  };

  const handleImportActivityCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) importActivityCsvFile(file);
    e.target.value = "";
  };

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
            <button
              type="button"
              onClick={() => setShowActivityImportModal(true)}
              className="w-6 h-7 bg-white border border-slate-200 border-r-0 hover:border-blue-400 text-slate-400 hover:text-blue-600 rounded-l-md shadow-xs flex items-center justify-center transition-all cursor-pointer hover:bg-slate-50"
              title="Import Activity Logs (CSV)"
              aria-label="Import Activity Logs (CSV)"
            >
              <Upload className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={handleExportActivityCsv}
              className="w-6 h-7 bg-white border border-slate-200 border-r-0 hover:border-blue-400 text-slate-400 hover:text-blue-600 rounded-l-md shadow-xs flex items-center justify-center transition-all cursor-pointer hover:bg-slate-50"
              title="Export Activity Logs (CSV)"
              aria-label="Export Activity Logs (CSV)"
            >
              <Download className="w-3 h-3" />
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
              <button
                type="button"
                onClick={() => setShowActivityImportModal(true)}
                className="w-7 h-7 bg-white border border-slate-200 hover:border-blue-400 text-slate-400 hover:text-blue-600 rounded-full shadow-md flex items-center justify-center transition-all cursor-pointer hover:bg-slate-50 hover:scale-105 active:scale-95"
                title="Import Activity Logs (CSV)"
                aria-label="Import Activity Logs (CSV)"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleExportActivityCsv}
                className="w-7 h-7 bg-white border border-slate-200 hover:border-blue-400 text-slate-400 hover:text-blue-600 rounded-full shadow-md flex items-center justify-center transition-all cursor-pointer hover:bg-slate-50 hover:scale-105 active:scale-95"
                title="Export Activity Logs (CSV)"
                aria-label="Export Activity Logs (CSV)"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="w-full overflow-hidden rounded-xl">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>

      <input
        ref={activityCsvInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={handleImportActivityCsv}
      />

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

      {/* Import Activity Cards (CSV) Modal */}
      {showActivityImportModal && (
        <Modal
          isOpen={true}
          onClose={() => setShowActivityImportModal(false)}
          title="Import Activity Cards"
          maxWidth="lg"
        >
          <div className="space-y-5">
            <p className="text-xs sm:text-sm text-slate-600">
              Upload a CSV file to import Activity cards. Make sure your file follows the correct format.
            </p>

            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-slate-900">Need a template?</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Download our sample CSV file for Activity cards
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleActivityCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer transition-colors shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                Template
              </button>
            </div>

            <div className="space-y-2.5">
              <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                UPLOAD CSV FILE
              </label>
              <div
                role="button"
                tabIndex={0}
                onClick={() => activityCsvInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    activityCsvInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const file = e.dataTransfer.files?.[0];
                  if (file) importActivityCsvFile(file);
                }}
                className="border-2 border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/20 rounded-2xl px-6 py-10 flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
                  <Upload className="w-4 h-4" />
                </div>
                <p className="text-xs sm:text-sm text-slate-600">
                  <span className="font-semibold text-[#1456f0]">Click to upload</span>{" "}
                  or drag and drop
                </p>
                <p className="text-xs text-slate-400 mt-1">CSV files only</p>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
