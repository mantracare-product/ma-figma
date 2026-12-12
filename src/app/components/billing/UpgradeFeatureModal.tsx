import React from "react";
import { createPortal } from "react-dom";
import { Lock, ArrowRight, X } from "lucide-react";
import type { FeatureGateResult } from "../../../lib/featureGating";

export interface UpgradeFeatureModalProps {
  gate: FeatureGateResult | null;
  featureLabel?: string;
  onClose: () => void;
  onExplorePlans: (category: string, tier: string) => void;
}

export const UpgradeFeatureModal: React.FC<UpgradeFeatureModalProps> = ({
  gate,
  featureLabel,
  onClose,
  onExplorePlans,
}) => {
  if (!gate || gate.allowed) return null;

  const targetCategory = gate.targetCategory || "AI Receptionist";
  const targetTier = gate.targetTier || "Starter";
  const displayFeature = featureLabel || gate.moduleName || "This feature";

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] bg-emphasis/40 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-feature-title"
        className="w-full max-w-sm rounded-[20px] bg-surface border border-line shadow-2xl p-6 space-y-4 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-10 h-10 rounded-[12px] bg-accent-indigo-50-alt border border-line-alt2 flex items-center justify-center text-[#043570]">
          <Lock className="w-4.5 h-4.5" />
        </div>

        <div className="space-y-1.5">
          <h3
            id="upgrade-feature-title"
            className="text-[16px] font-semibold text-fg leading-snug"
          >
            Upgrade your plan to use this feature
          </h3>
          <p className="text-[13px] text-fg-tertiary-alt2 leading-relaxed">
            <span className="font-medium text-fg">{displayFeature}</span> is included in{" "}
            <span className="font-medium text-fg">
              {targetCategory} · {targetTier}
            </span>{" "}
            and above.
          </p>
        </div>

        <div className="pt-1 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onExplorePlans(targetCategory, targetTier)}
            className="w-full h-11 rounded-[12px] bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>Explore plans</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full h-9 rounded-[10px] text-[12.5px] font-medium text-fg-tertiary-alt2 hover:text-fg hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default UpgradeFeatureModal;
