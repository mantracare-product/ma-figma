import { useEffect, useState } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../ui/DrawerShell";
import { Button } from "../ui/Button";
import { DEFAULT_LIMITS } from "../../../lib/platform/seed";
import { resetLimits, setLimits } from "../../../lib/platform/store";
import type { LimitKey } from "../../../lib/platform/metrics";
import type { OrgLimits } from "../../../lib/platform/types";

export interface AdminOrgEditLimitsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  orgName: string;
  limits: OrgLimits;
  usage: Record<LimitKey, number>;
}

const isPositiveWhole = (raw: string) => {
  if (!/^\d+$/.test(raw.trim())) return false;
  const n = Number(raw.trim());
  return Number.isInteger(n) && n >= 1;
};

export default function AdminOrgEditLimitsDrawer({
  isOpen,
  onClose,
  orgId,
  orgName,
  limits,
  usage,
}: AdminOrgEditLimitsDrawerProps) {
  const [concurrent, setConcurrent] = useState("10");
  const [per10Min, setPer10Min] = useState("60");
  const [per30Min, setPer30Min] = useState("150");
  const [perDay, setPerDay] = useState("500");
  const [avgCallMin, setAvgCallMin] = useState("6");

  useEffect(() => {
    if (!isOpen) return;
    setConcurrent(String(limits.concurrent));
    setPer10Min(String(limits.per10Min));
    setPer30Min(String(limits.per30Min));
    setPerDay(String(limits.perDay));
    setAvgCallMin(String(Math.max(1, Math.round(limits.avgCallAlertSec / 60))));
  }, [isOpen, limits]);

  const fields = [
    {
      key: "concurrent" as const,
      label: "Concurrent calls",
      value: concurrent,
      setValue: setConcurrent,
      current: usage.concurrent,
      defaultVal: DEFAULT_LIMITS.concurrent,
      hint: `Default: ${DEFAULT_LIMITS.concurrent}`,
    },
    {
      key: "per10Min" as const,
      label: "Calls per 10 minutes",
      value: per10Min,
      setValue: setPer10Min,
      current: usage.per10Min,
      defaultVal: DEFAULT_LIMITS.per10Min,
      hint: `Default: ${DEFAULT_LIMITS.per10Min}`,
    },
    {
      key: "per30Min" as const,
      label: "Calls per 30 minutes",
      value: per30Min,
      setValue: setPer30Min,
      current: usage.per30Min,
      defaultVal: DEFAULT_LIMITS.per30Min,
      hint: `Default: ${DEFAULT_LIMITS.per30Min}`,
    },
    {
      key: "perDay" as const,
      label: "Max calls per day",
      value: perDay,
      setValue: setPerDay,
      current: usage.perDay,
      defaultVal: DEFAULT_LIMITS.perDay,
      hint: `Default: ${DEFAULT_LIMITS.perDay}`,
    },
  ];

  const allValid =
    fields.every((f) => isPositiveWhole(f.value)) && isPositiveWhole(avgCallMin);

  const anyBelowUsage = fields.some(
    (f) => isPositiveWhole(f.value) && Number(f.value) < f.current
  );

  const handleSave = () => {
    if (!allValid) return;
    const res = setLimits(orgId, {
      concurrent: Number(concurrent),
      per10Min: Number(per10Min),
      per30Min: Number(per30Min),
      perDay: Number(perDay),
      avgCallAlertSec: Number(avgCallMin) * 60,
    });
    if (!res.ok) {
      toast.error(res.error || "Could not update limits.");
      return;
    }
    toast.success(`Saved call limits for ${orgName}`);
    onClose();
  };

  const handleReset = () => {
    resetLimits(orgId);
    toast.success(`Reset limits to defaults for ${orgName}`);
    onClose();
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Edit limits"
      subtitle={orgName}
      width="max-w-md"
      zIndex={700}
      bodyClassName="p-5 space-y-4"
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to defaults
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!allValid} onClick={handleSave}>
              Save limits
            </Button>
          </div>
        </div>
      }
    >
      <p className="text-xs text-fg-muted">
        Demo defaults are assumptions for this prototype, not provider limits.
      </p>

      <div className="space-y-3">
        {fields.map((f) => {
          const valid = isPositiveWhole(f.value);
          const below = valid && Number(f.value) < f.current;
          return (
            <div key={f.key} className="bg-surface rounded-xl border border-line p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-fg">{f.label}</label>
                <span className="text-[11px] font-mono text-fg-muted tabular-nums">
                  Current usage: {f.current} · {f.hint}
                </span>
              </div>
              <input
                type="number"
                min={1}
                step={1}
                value={f.value}
                onChange={(e) => f.setValue(e.target.value)}
                className={`w-full h-9 px-3 text-xs rounded-lg border bg-surface text-fg font-mono tabular-nums outline-none ${
                  valid ? "border-line focus:border-brand" : "border-danger-500"
                }`}
              />
              {!valid && (
                <p className="text-[11px] text-danger-fg-600">
                  Enter a whole number of 1 or more.
                </p>
              )}
              {below && (
                <p className="text-[11px] text-warning-fg-700 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Current usage is above this value. New outbound calls will queue.</span>
                </p>
              )}
            </div>
          );
        })}

        <div className="bg-surface rounded-xl border border-line p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-fg">Average call time alert (minutes)</label>
            <span className="text-[11px] font-mono text-fg-muted tabular-nums">
              Default: {Math.round(DEFAULT_LIMITS.avgCallAlertSec / 60)} min
            </span>
          </div>
          <input
            type="number"
            min={1}
            step={1}
            value={avgCallMin}
            onChange={(e) => setAvgCallMin(e.target.value)}
            className={`w-full h-9 px-3 text-xs rounded-lg border bg-surface text-fg font-mono tabular-nums outline-none ${
              isPositiveWhole(avgCallMin) ? "border-line focus:border-brand" : "border-danger-500"
            }`}
          />
          {!isPositiveWhole(avgCallMin) ? (
            <p className="text-[11px] text-danger-fg-600">Enter a whole number of 1 or more.</p>
          ) : (
            <p className="text-[11px] text-fg-muted">
              Raises an alert only when today&apos;s average exceeds this value. Does not affect health or queue calls.
            </p>
          )}
        </div>
      </div>

      {anyBelowUsage && (
        <div className="rounded-xl border border-warning-200 bg-warning-50 px-3 py-2 text-xs text-warning-fg-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>One or more limits are below current usage. Saving is still allowed.</span>
        </div>
      )}
    </DrawerShell>
  );
}
