import React from "react";
import PremiumSelect from "../ui/PremiumSelect";
import type { EntityType, StagePaymentConfig } from "../../../lib/useProcessStore";

export type StageCategoryOption = "in_progress" | "success" | "lost" | "payment";

interface StagePaymentSettingsCardProps {
  entityType?: EntityType | string;
  stageCategory: StageCategoryOption;
  onStageCategoryChange: (cat: StageCategoryOption) => void;
  paymentConfig?: StagePaymentConfig;
  onPaymentConfigChange: (cfg: StagePaymentConfig) => void;
  showCategorySelect?: boolean;
  showPaymentSettings?: boolean;
}

export function StagePaymentSettingsCard({
  entityType,
  stageCategory,
  onStageCategoryChange,
  paymentConfig,
  onPaymentConfigChange,
  showCategorySelect = true,
  showPaymentSettings = true,
}: StagePaymentSettingsCardProps) {
  const isPaymentsWorkflow = String(entityType || "").toLowerCase() === "payment";
  const isAppointmentWorkflow = String(entityType || "").toLowerCase() === "appointment";

  const cfg: StagePaymentConfig = {
    amountMode: paymentConfig?.amountMode || "full",
    amountValue: paymentConfig?.amountValue ?? (paymentConfig?.amountMode === "percent" ? 25 : 0),
    holdMinutes: paymentConfig?.holdMinutes ?? 30,
  };

  const options = [
    { value: "in_progress", label: "In Progress" },
    { value: "success", label: "Success" },
    { value: "lost", label: "Lost" },
    ...(!isPaymentsWorkflow ? [{ value: "payment", label: "Payment" }] : []),
  ];

  return (
    <div className="space-y-3">
      {showCategorySelect && (
        <div>
          <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
            Stage Category <span className="text-danger-fg-500">*</span>
          </label>
          <PremiumSelect
            ariaLabel="Stage Category"
            value={stageCategory}
            options={options}
            onChange={(val) => onStageCategoryChange(val as StageCategoryOption)}
          />
        </div>
      )}

      {showPaymentSettings && stageCategory === "payment" && !isPaymentsWorkflow && (
        <div className="rounded-xl border border-primary-200 bg-primary-50/40 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-fg-secondary">
              Payment Settings
            </span>
          </div>
          <p className="text-xs text-fg-muted m-0">
            Products and services linked to this record will be charged.
          </p>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">
              Amount to collect
            </label>
            <PremiumSelect
              ariaLabel="Amount to collect"
              value={cfg.amountMode}
              options={[
                { value: "full", label: "Full total of linked items" },
                { value: "percent", label: "Percent of linked items total" },
                { value: "fixed", label: "Fixed amount" },
              ]}
              onChange={(val) =>
                onPaymentConfigChange({
                  ...cfg,
                  amountMode: val as StagePaymentConfig["amountMode"],
                  amountValue: val === "percent" ? cfg.amountValue || 25 : val === "fixed" ? cfg.amountValue || 50 : undefined,
                })
              }
            />
          </div>

          {(cfg.amountMode === "percent" || cfg.amountMode === "fixed") && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-secondary">
                {cfg.amountMode === "percent" ? "Percent (%)" : "Fixed Amount"}
              </label>
              <input
                type="number"
                min={cfg.amountMode === "percent" ? 1 : 0}
                max={cfg.amountMode === "percent" ? 100 : undefined}
                step="0.01"
                value={cfg.amountValue ?? ""}
                onChange={(e) =>
                  onPaymentConfigChange({
                    ...cfg,
                    amountValue: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-line rounded-xl bg-surface text-fg focus:outline-none focus:border-line-stronger"
              />
            </div>
          )}

          {isAppointmentWorkflow && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg-secondary">
                Payment hold time (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={cfg.holdMinutes ?? 30}
                onChange={(e) =>
                  onPaymentConfigChange({
                    ...cfg,
                    holdMinutes: Math.max(1, Number(e.target.value) || 30),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-line rounded-xl bg-surface text-fg focus:outline-none focus:border-line-stronger"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default StagePaymentSettingsCard;
