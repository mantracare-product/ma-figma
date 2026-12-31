import React, { useState, useEffect, useMemo } from "react";
import { Plus } from "lucide-react";
import {
  getActivity,
  subscribeToActivity,
  type ActivityEntry,
} from "../../../lib/activityEngine";

export interface TableActivityCellProps {
  clientId?: string;
  processId?: string;
  appointmentId?: string;
  invoiceId?: string;
  claimId?: string;
  defaultAssignee?: string;
  onOpenActivity: () => void;
}

function formatDotDateTime(dateStr?: string, timeStr?: string, fallbackIso?: string): string {
  const pad = (n: number) => String(n).padStart(2, "0");

  if (dateStr) {
    // Support YYYY-MM-DD
    const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      const timePart = timeStr ? timeStr.slice(0, 5) : "09:00";
      return `${m[3]}.${m[2]}.${m[1]} ${timePart}`;
    }
  }

  const raw = fallbackIso || dateStr;
  if (raw) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(
        d.getHours()
      )}:${pad(d.getMinutes())}`;
    }
  }

  return "—";
}

function getActivitySummaryText(entry: ActivityEntry): string {
  const anyEntry = entry as any;
  if (entry.type === "reminder") {
    return anyEntry.reminderNote || anyEntry.note || anyEntry.title || anyEntry.details?.primary || "Activity";
  }
  if (entry.type === "note") {
    return anyEntry.title || anyEntry.content || anyEntry.details?.primary || "Note added";
  }
  if (anyEntry.details?.primary) {
    return anyEntry.details.primary;
  }
  if (anyEntry.title) return anyEntry.title;
  return String(entry.type || "Activity").replace(/_/g, " ");
}

function getActivityAssigneeName(entry: ActivityEntry, fallback?: string): string {
  const anyEntry = entry as any;
  if (Array.isArray(anyEntry.assignedMembers) && anyEntry.assignedMembers.length > 0) {
    const first = anyEntry.assignedMembers[0]?.name;
    if (first) {
      return anyEntry.assignedMembers.length > 1
        ? `${first} +${anyEntry.assignedMembers.length - 1}`
        : first;
    }
  }
  if (Array.isArray(anyEntry.assignees) && anyEntry.assignees.length > 0) {
    const first = anyEntry.assignees[0]?.name;
    if (first) return first;
  }
  const candidate =
    anyEntry.createdByName ||
    anyEntry.actorName ||
    anyEntry.doctorName ||
    (typeof anyEntry.assignedTo === "string" && anyEntry.assignedTo !== "user" ? anyEntry.assignedTo : "") ||
    (typeof anyEntry.createdBy === "string" && anyEntry.createdBy !== "user" ? anyEntry.createdBy : "") ||
    fallback ||
    "";
  return candidate;
}

export function TableActivityCell({
  clientId = "",
  processId,
  appointmentId,
  invoiceId,
  claimId,
  defaultAssignee,
  onOpenActivity,
}: TableActivityCellProps) {
  const [entries, setEntries] = useState<ActivityEntry[]>(() =>
    clientId || appointmentId || invoiceId || claimId
      ? getActivity(clientId, processId, { appointmentId, invoiceId, claimId })
      : []
  );

  useEffect(() => {
    if (!clientId && !appointmentId && !invoiceId && !claimId) {
      setEntries([]);
      return;
    }
    setEntries(getActivity(clientId, processId, { appointmentId, invoiceId, claimId }));
    const unsub = subscribeToActivity(
      clientId,
      (updated) => {
        setEntries(
          processId
            ? updated.filter(
                (e) =>
                  (e.processId && e.processId.toLowerCase() === processId.toLowerCase()) ||
                  (e.processName && e.processName.toLowerCase() === processId.toLowerCase()) ||
                  !e.processId
              )
            : updated
        );
      },
      { appointmentId, invoiceId, claimId }
    );
    return unsub;
  }, [clientId, processId, appointmentId, invoiceId, claimId]);

  const latest = useMemo(() => {
    if (entries.length === 0) return null;
    const sorted = [...entries].sort((a, b) => {
      const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      if (diff !== 0) return diff;
      return ((b as any).seq ?? 0) - ((a as any).seq ?? 0);
    });
    return sorted[0];
  }, [entries]);

  if (!latest) {
    return (
      <div className="min-w-[260px]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenActivity();
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-link-alt2 hover:text-primary-fg-800 hover:underline cursor-pointer transition-colors whitespace-nowrap"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add activity</span>
        </button>
      </div>
    );
  }

  const anyLatest = latest as any;
  const dateDisplay = formatDotDateTime(
    anyLatest.reminderDate,
    anyLatest.reminderTime,
    latest.timestamp
  );
  const summaryText = getActivitySummaryText(latest);
  const assigneeName = getActivityAssigneeName(latest, defaultAssignee);

  return (
    <div
      className="flex items-center gap-2 min-w-[300px] max-w-[420px] whitespace-nowrap"
      onClick={(e) => e.stopPropagation()}
      style={{ fontFamily: "Outfit, sans-serif" }}
    >
      <button
        type="button"
        onClick={onOpenActivity}
        className="text-xs font-medium text-link-alt2 border-b border-dashed border-link-alt2/70 hover:text-primary-fg-800 hover:border-primary-800 cursor-pointer tabular-nums shrink-0 leading-tight"
        title="Open activity details"
      >
        {dateDisplay}
      </button>

      <span
        className="text-xs text-fg font-normal truncate min-w-0 leading-tight"
        title={summaryText}
      >
        {summaryText}
      </span>

      {assigneeName && (
        <span className="text-[11px] text-fg-subtle shrink-0 leading-tight">
          for <span className="text-link-alt2 font-medium">{assigneeName}</span>
        </span>
      )}
    </div>
  );
}

export default TableActivityCell;
