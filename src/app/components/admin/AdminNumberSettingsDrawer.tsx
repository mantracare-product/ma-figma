import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  HelpCircle,
  Phone,
  RefreshCw,
  RotateCcw,
  Sliders,
} from "lucide-react";
import { toast } from "sonner";
import DrawerShell from "../ui/DrawerShell";
import { Tooltip } from "../ui/Tooltip";
import { Button } from "../ui/Button";
import { Switch } from "../ui/switch";
import { useAuth } from "../../context/AuthContext";
import { orgUsage, type Health } from "../../../lib/platform/metrics";
import { DEFAULT_LIMITS } from "../../../lib/platform/seed";
import {
  resetLimits,
  setInRotation,
  setLimits,
  setRotation,
  updateNumberConfig,
  usePlatformSnapshot,
} from "../../../lib/platform/store";
import {
  canEditLimitsAndRotationRole,
  canManageNumbersRole,
} from "../../../lib/platform/integrationsView";
import type { NumberDirection } from "../../../lib/platform/types";

const HEALTH_BADGE: Record<Health, { label: string; cls: string }> = {
  healthy: { label: "Healthy", cls: "bg-success-50 text-success-fg-700 border-success-200/80" },
  warning: { label: "Warning", cls: "bg-warning-50 text-warning-fg-700 border-warning-200/80" },
  at_limit: { label: "At limit", cls: "bg-danger-50 text-danger-fg-700 border-danger-200/80" },
};

const TARGET_COUNTRY_OPTIONS = [
  "United States",
  "India",
  "United Kingdom",
  "Canada",
  "Australia",
  "Germany",
  "France",
  "Singapore",
];

export interface AdminNumberSettingsDrawerProps {
  numberId: string | null;
  onClose: () => void;
  orgName?: string;
}

export default function AdminNumberSettingsDrawer({
  numberId,
  onClose,
  orgName,
}: AdminNumberSettingsDrawerProps) {
  const { role } = useAuth();
  const snapshot = usePlatformSnapshot();

  const settingsTarget = useMemo(
    () => snapshot.numbers.find((n) => n.id === numberId && !n.releasedAt) ?? null,
    [snapshot.numbers, numberId]
  );
  const orgId = settingsTarget?.orgId ?? null;

  const canManageNumbers = canManageNumbersRole(role);
  const canEditLimitsAndRotation = canEditLimitsAndRotationRole(role);

  const [drawerCountriesOpen, setDrawerCountriesOpen] = useState(false);
  const [limitConcurrent, setLimitConcurrent] = useState("10");
  const [limitPer10, setLimitPer10] = useState("60");
  const [limitPer30, setLimitPer30] = useState("150");
  const [limitPerDay, setLimitPerDay] = useState("500");
  const [limitAvgMin, setLimitAvgMin] = useState("6");

  const orgNumbers = useMemo(
    () => (orgId ? snapshot.numbers.filter((n) => n.orgId === orgId && !n.releasedAt) : []),
    [snapshot.numbers, orgId]
  );
  const spareNumbers = useMemo(
    () => snapshot.numbers.filter((n) => n.orgId === null && !n.releasedAt),
    [snapshot.numbers]
  );
  const usageInfo = useMemo(
    () => (orgId ? orgUsage(snapshot, orgId) : null),
    [snapshot, orgId]
  );
  const rotSettings = (orgId ? snapshot.rotation[orgId] : undefined) || {
    enabled: false,
    autoReplace: false,
  };

  useEffect(() => {
    setDrawerCountriesOpen(false);
    if (!usageInfo?.limits) return;
    setLimitConcurrent(String(usageInfo.limits.concurrent));
    setLimitPer10(String(usageInfo.limits.per10Min));
    setLimitPer30(String(usageInfo.limits.per30Min));
    setLimitPerDay(String(usageInfo.limits.perDay));
    setLimitAvgMin(String(Math.max(1, Math.round(usageInfo.limits.avgCallAlertSec / 60))));
  }, [numberId, usageInfo?.limits]);

  const rotationStatusText = useMemo(() => {
    if (!rotSettings.enabled) return { text: "Off", tone: "text-fg-muted" };
    if (
      orgNumbers.length > 0 &&
      orgNumbers.every((n) => n.reputation === "Flagged")
    ) {
      return { text: "No clean number left", tone: "text-danger-fg-700" };
    }
    if (rotSettings.autoReplace) {
      const flaggedCountries = new Set(
        orgNumbers.filter((n) => n.reputation === "Flagged").map((n) => n.country)
      );
      const missingSpare = Array.from(flaggedCountries).some(
        (c) => !spareNumbers.some((s) => s.country === c && s.reputation === "Clean")
      );
      if (missingSpare) return { text: "No spare number", tone: "text-warning-fg-700" };
    }
    return { text: "On", tone: "text-success-fg-700" };
  }, [rotSettings, orgNumbers, spareNumbers]);

  const displayOrgName = orgName || orgId || "Unassigned";

  return (
    <DrawerShell
      isOpen={!!settingsTarget}
      onClose={onClose}
      title="Number Settings"
      subtitle={
        settingsTarget
          ? `${settingsTarget.number} · ${settingsTarget.provider} · ${settingsTarget.country}`
          : displayOrgName
      }
      width="max-w-lg"
      zIndex={700}
      bodyClassName="p-5 space-y-4 bg-surface-subtle/40"
      footer={
        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {settingsTarget && (
        <>
          {/* Number Configuration */}
          <div className="bg-surface border border-line-alt/90 rounded-xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
              <h4 className="text-xs font-bold text-fg uppercase tracking-wider flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-fg-muted" />
                <span>Number Configuration</span>
              </h4>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                  settingsTarget.reputation === "Flagged"
                    ? "bg-danger-50 text-danger-fg-700 border-danger-200/80"
                    : "bg-success-50 text-success-fg-700 border-success-200/80"
                }`}
              >
                {settingsTarget.reputation}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-fg-muted block">Label</label>
                <input
                  type="text"
                  disabled={!canManageNumbers}
                  value={settingsTarget.label ?? settingsTarget.links.map((l) => l.name).join(", ")}
                  placeholder="e.g. Primary Outbound Line"
                  onChange={(e) => updateNumberConfig(settingsTarget.id, { label: e.target.value })}
                  className="w-full text-xs p-2.5 bg-surface-subtle border border-line-alt rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand text-fg font-medium"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <label className="text-[11px] font-semibold text-fg-muted">Number Type</label>
                  <Tooltip text="Custom numbers bought by the user are excluded from organization rotation.">
                    <HelpCircle className="w-3.5 h-3.5 text-fg-muted cursor-help" />
                  </Tooltip>
                </div>
                <select
                  disabled={!canManageNumbers}
                  value={settingsTarget.numberSource ?? "default"}
                  onChange={(e) => {
                    const nextSource = e.target.value as "default" | "custom";
                    updateNumberConfig(settingsTarget.id, { numberSource: nextSource });
                    if (nextSource === "custom" && settingsTarget.inRotation) {
                      setInRotation(settingsTarget.id, false);
                    }
                  }}
                  className="w-full text-xs font-semibold text-fg bg-surface-subtle border border-line-alt rounded-xl p-2.5 cursor-pointer focus:outline-none"
                >
                  <option value="default">Default number</option>
                  <option value="custom">Custom number (User bought)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-fg-muted block">Direction</label>
                <select
                  disabled={!canManageNumbers}
                  value={settingsTarget.direction}
                  onChange={(e) =>
                    updateNumberConfig(settingsTarget.id, {
                      direction: e.target.value as NumberDirection,
                    })
                  }
                  className="w-full text-xs font-semibold text-fg bg-surface-subtle border border-line-alt rounded-xl p-2.5 cursor-pointer focus:outline-none"
                >
                  <option value="Both">Both (Inbound &amp; Outbound)</option>
                  <option value="Outbound">Outbound</option>
                  <option value="Inbound">Inbound</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-fg-muted block">Priority</label>
                <input
                  type="number"
                  min={0}
                  disabled={!canManageNumbers}
                  value={settingsTarget.priority ?? 1}
                  onChange={(e) =>
                    updateNumberConfig(settingsTarget.id, {
                      priority: Math.max(0, parseInt(e.target.value, 10) || 0),
                    })
                  }
                  className="w-full text-xs p-2.5 bg-surface-subtle border border-line-alt rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand font-mono tabular-nums text-fg font-semibold"
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-surface-subtle border border-line-alt rounded-xl text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-fg">Active Status</span>
                  <Tooltip text="Enable or pause calling on this number.">
                    <HelpCircle className="w-3.5 h-3.5 text-fg-muted cursor-help" />
                  </Tooltip>
                </div>
                <Switch
                  checked={settingsTarget.active !== false}
                  disabled={!canManageNumbers}
                  onCheckedChange={(checked) => {
                    updateNumberConfig(settingsTarget.id, { active: checked });
                    toast.success(checked ? "Number activated" : "Number deactivated");
                  }}
                />
              </div>

              <div className="space-y-1 relative">
                <label className="text-[11px] font-semibold text-fg-muted block">
                  Targeted Countries
                </label>
                <button
                  type="button"
                  disabled={!canManageNumbers}
                  onClick={() => setDrawerCountriesOpen((o) => !o)}
                  className="w-full min-h-[38px] px-3 py-2 text-xs border border-line-alt rounded-xl bg-surface-subtle hover:border-line-strong text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate text-fg-soft font-medium">
                    {(settingsTarget.targetCountries || []).length > 0
                      ? (settingsTarget.targetCountries || []).join(", ")
                      : "Select countries..."}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                </button>
                {drawerCountriesOpen && (
                  <div className="mt-1 bg-surface border border-line rounded-xl shadow-md p-1.5 space-y-0.5 max-h-44 overflow-y-auto">
                    {TARGET_COUNTRY_OPTIONS.map((country) => {
                      const checked = (settingsTarget.targetCountries || []).includes(country);
                      return (
                        <label
                          key={country}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-surface-subtle cursor-pointer text-xs text-fg-secondary"
                        >
                          <input
                            type="checkbox"
                            disabled={!canManageNumbers}
                            checked={checked}
                            onChange={(e) => {
                              const current = settingsTarget.targetCountries || [];
                              const next = e.target.checked
                                ? [...current, country]
                                : current.filter((c) => c !== country);
                              updateNumberConfig(settingsTarget.id, { targetCountries: next });
                            }}
                            className="w-3.5 h-3.5 rounded border-line-strong accent-emphasis-soft"
                          />
                          <span>{country}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Rotation settings for this number (closed for user-bought custom numbers) */}
          {orgId && (
            <div className="bg-surface border border-line-alt/90 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                <h4 className="text-xs font-bold text-fg uppercase tracking-wider flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-fg-muted" />
                  <span>Rotation Settings</span>
                </h4>
                <span
                  className={`text-[11px] font-semibold ${
                    settingsTarget.numberSource === "custom"
                      ? "text-fg-muted"
                      : rotationStatusText.tone
                  }`}
                >
                  {settingsTarget.numberSource === "custom"
                    ? "Closed (User bought)"
                    : `Org rotation: ${rotationStatusText.text}`}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 bg-surface-subtle border border-line-alt rounded-xl text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-fg">Include in outbound rotation</span>
                  <Tooltip
                    text={
                      settingsTarget.numberSource === "custom"
                        ? "Organization rotation is closed for numbers bought by the user."
                        : `Include ${settingsTarget.number} in outbound rotation.`
                    }
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-fg-muted cursor-help" />
                  </Tooltip>
                </div>
                <Switch
                  checked={
                    settingsTarget.numberSource === "custom" ? false : settingsTarget.inRotation
                  }
                  disabled={!canEditLimitsAndRotation || settingsTarget.numberSource === "custom"}
                  onCheckedChange={(checked) => {
                    setInRotation(settingsTarget.id, checked);
                    toast.success(
                      `${settingsTarget.number} ${checked ? "added to" : "removed from"} rotation`
                    );
                  }}
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-surface-subtle border border-line-alt rounded-xl text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-fg">Organization rotation pool</span>
                  <Tooltip
                    text={
                      settingsTarget.numberSource === "custom"
                        ? "Organization rotation is closed for numbers bought by the user."
                        : "Rotate outbound calls across clean numbers."
                    }
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-fg-muted cursor-help" />
                  </Tooltip>
                </div>
                <Switch
                  checked={settingsTarget.numberSource === "custom" ? false : rotSettings.enabled}
                  disabled={!canEditLimitsAndRotation || settingsTarget.numberSource === "custom"}
                  onCheckedChange={(checked) => {
                    setRotation(orgId, { ...rotSettings, enabled: checked });
                    toast.success(`Number rotation ${checked ? "enabled" : "disabled"}`);
                  }}
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-surface-subtle border border-line-alt rounded-xl text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-fg">Replace flagged numbers automatically</span>
                  <Tooltip text="Swap in a clean spare from the same country.">
                    <HelpCircle className="w-3.5 h-3.5 text-fg-muted cursor-help" />
                  </Tooltip>
                </div>
                <Switch
                  checked={rotSettings.autoReplace}
                  disabled={!canEditLimitsAndRotation || settingsTarget.numberSource === "custom"}
                  onCheckedChange={(checked) => {
                    setRotation(orgId, { ...rotSettings, autoReplace: checked });
                    toast.success(`Auto-replace ${checked ? "enabled" : "disabled"}`);
                  }}
                />
              </div>
            </div>
          )}

          {/* Edit limits inline inside Settings */}
          {orgId &&
            usageInfo &&
            (() => {
              const isWhole = (raw: string) =>
                /^\d+$/.test(raw.trim()) && Number(raw.trim()) >= 1;
              const limitFields = [
                {
                  key: "concurrent" as const,
                  label: "Concurrent calls",
                  value: limitConcurrent,
                  setValue: setLimitConcurrent,
                  current: usageInfo.usage.concurrent,
                  defaultVal: DEFAULT_LIMITS.concurrent,
                },
                {
                  key: "per10Min" as const,
                  label: "Calls per 10 minutes",
                  value: limitPer10,
                  setValue: setLimitPer10,
                  current: usageInfo.usage.per10Min,
                  defaultVal: DEFAULT_LIMITS.per10Min,
                },
                {
                  key: "per30Min" as const,
                  label: "Calls per 30 minutes",
                  value: limitPer30,
                  setValue: setLimitPer30,
                  current: usageInfo.usage.per30Min,
                  defaultVal: DEFAULT_LIMITS.per30Min,
                },
                {
                  key: "perDay" as const,
                  label: "Max calls per day",
                  value: limitPerDay,
                  setValue: setLimitPerDay,
                  current: usageInfo.usage.perDay,
                  defaultVal: DEFAULT_LIMITS.perDay,
                },
              ];
              const allLimitsValid =
                limitFields.every((f) => isWhole(f.value)) && isWhole(limitAvgMin);
              const anyBelowUsage = limitFields.some(
                (f) => isWhole(f.value) && Number(f.value) < f.current
              );

              return (
                <div className="bg-surface border border-line-alt/90 rounded-xl p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                    <h4 className="text-xs font-bold text-fg uppercase tracking-wider flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-fg-muted" />
                      <span>Edit Limits</span>
                      <Tooltip text="Demo defaults are assumptions for this prototype, not provider limits.">
                        <HelpCircle className="w-3.5 h-3.5 text-fg-muted cursor-help" />
                      </Tooltip>
                    </h4>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                        HEALTH_BADGE[usageInfo.health].cls
                      }`}
                    >
                      {HEALTH_BADGE[usageInfo.health].label}
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    {limitFields.map((f) => {
                      const valid = isWhole(f.value);
                      const belowUsage = valid && Number(f.value) < f.current;
                      return (
                        <div key={f.key} className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <label className="text-[11px] font-semibold text-fg-muted">
                              {f.label}
                            </label>
                            <span className="text-[10px] text-fg-subtle font-mono tabular-nums">
                              Use {f.current} · Def {f.defaultVal}
                            </span>
                          </div>
                          <input
                            type="text"
                            inputMode="numeric"
                            disabled={!canEditLimitsAndRotation}
                            value={f.value}
                            onChange={(e) => f.setValue(e.target.value)}
                            className={`w-full text-xs p-2.5 bg-surface-subtle border rounded-xl font-mono tabular-nums font-semibold focus:bg-surface focus:outline-none ${
                              valid ? "border-line-alt focus:border-brand" : "border-danger-500"
                            }`}
                          />
                          {!valid && (
                            <p className="text-[10px] text-danger-fg-700">Whole number ≥ 1</p>
                          )}
                          {belowUsage && (
                            <p className="text-[10px] text-warning-fg-700">Below current usage</p>
                          )}
                        </div>
                      );
                    })}

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label className="text-[11px] font-semibold text-fg-muted">
                          Average call time alert (minutes)
                        </label>
                        <span className="text-[10px] text-fg-subtle font-mono tabular-nums">
                          Default: 6 min
                        </span>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={!canEditLimitsAndRotation}
                        value={limitAvgMin}
                        onChange={(e) => setLimitAvgMin(e.target.value)}
                        className={`w-full text-xs p-2.5 bg-surface-subtle border rounded-xl font-mono tabular-nums font-semibold focus:bg-surface focus:outline-none ${
                          isWhole(limitAvgMin)
                            ? "border-line-alt focus:border-brand"
                            : "border-danger-500"
                        }`}
                      />
                    </div>
                  </div>

                  {anyBelowUsage && (
                    <div className="rounded-xl border border-warning-200 bg-warning-50 p-2.5 flex items-center gap-2 text-[11px] font-medium text-warning-fg-700">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        One or more limits are below current usage. Saving is still allowed.
                      </span>
                    </div>
                  )}

                  {canEditLimitsAndRotation && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-line-subtle">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          resetLimits(orgId);
                          toast.success(`Reset limits to defaults for ${displayOrgName}`);
                        }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset to defaults
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={!allLimitsValid}
                        onClick={() => {
                          if (!allLimitsValid) return;
                          const res = setLimits(orgId, {
                            concurrent: Number(limitConcurrent),
                            per10Min: Number(limitPer10),
                            per30Min: Number(limitPer30),
                            perDay: Number(limitPerDay),
                            avgCallAlertSec: Number(limitAvgMin) * 60,
                          });
                          if (!res.ok) {
                            toast.error(res.error || "Could not update limits.");
                            return;
                          }
                          toast.success(`Saved call limits for ${displayOrgName}`);
                        }}
                      >
                        Save limits
                      </Button>
                    </div>
                  )}
                </div>
              );
            })()}
        </>
      )}
    </DrawerShell>
  );
}
