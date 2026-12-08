import React, { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Check, Download, ExternalLink, FileText, X } from "lucide-react";
import type { FeatureGateResult } from "../../../lib/featureGating";
import {
  useFeatureUpgradeCms,
  type FeatureUpgradeBenefitItem,
  type FeatureUpgradeSection,
} from "../../../lib/featureUpgradeCmsStore";
import { getEmbedVideoUrl } from "../../../lib/taskNurtureStore";

export interface UpgradeFeatureDrawerProps {
  gate: FeatureGateResult | null;
  featureLabel?: string;
  onClose: () => void;
  onExplorePlans: (category: string, tier: string) => void;
}

export const UpgradeFeatureDrawer: React.FC<UpgradeFeatureDrawerProps> = ({
  gate,
  featureLabel,
  onClose,
  onExplorePlans,
}) => {
  const { entries } = useFeatureUpgradeCms();

  useEffect(() => {
    if (!gate || gate.allowed) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gate, onClose]);

  const cmsContent = useMemo(() => {
    if (!gate || gate.allowed) return null;
    const activeEntries = entries.filter((e) => e.isActive);
    if (gate.moduleId) {
      const byModule = activeEntries.find((e) => e.moduleId === gate.moduleId);
      if (byModule) return byModule;
    }
    const label = (featureLabel || gate.moduleName || "").trim().toLowerCase();
    if (label) {
      return activeEntries.find((e) => e.featureName.trim().toLowerCase() === label) || null;
    }
    return null;
  }, [entries, gate, featureLabel]);

  if (!gate || gate.allowed) return null;

  const targetCategory = gate.targetCategory || "AI Receptionist";
  const targetTier = gate.targetTier || "Starter";
  const displayFeature = featureLabel || cmsContent?.featureName || gate.moduleName || "This feature";

  const fallbackPoints: FeatureUpgradeBenefitItem[] =
    cmsContent?.benefitItems && cmsContent.benefitItems.length > 0
      ? cmsContent.benefitItems
      : (
          cmsContent?.bullets && cmsContent.bullets.length > 0
            ? cmsContent.bullets
            : [
                `Access ${displayFeature} across your workspace`,
                "Sync activity with existing patient records and pipelines",
                "Maintain team-wide visibility across clinical operations",
              ]
        ).map((title, idx) => ({
          id: `fallback-${idx}`,
          title,
          resourceType: "none",
        }));

  const sections: FeatureUpgradeSection[] =
    cmsContent?.sections && cmsContent.sections.length > 0
      ? cmsContent.sections
      : [
          {
            id: "default-section",
            heading: cmsContent?.sectionHeading || `What ${displayFeature} does for your team`,
            description:
              cmsContent?.summary ||
              `${displayFeature} helps clinical and operations teams automate routine tasks and keep patient workflows organized.`,
            keyPoints: fallbackPoints,
          },
        ];

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] bg-slate-900/25 backdrop-blur-[1px] animate-in fade-in duration-200 motion-reduce:animate-none"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-drawer-title"
        style={{ fontFamily: "DM Sans, sans-serif" }}
        className="fixed inset-y-0 right-0 z-50 w-full sm:w-[540px] max-w-[580px] bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 ease-out motion-reduce:animate-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header / Hero Section (DESIGN.md §7 + §1.1 Dark Slate Navy) ── */}
        <section className="relative p-5 bg-gradient-to-r from-[#181e25] to-[#2c3e50] text-white border-b border-white/10 flex flex-col items-center text-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3.5 right-3.5 w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#181e25]"
          >
            <X className="w-4 h-4" />
          </button>

          <span className="inline-flex items-center bg-white/10 border border-white/15 text-white text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
            {targetCategory} · {targetTier}
          </span>

          <h2
            id="upgrade-drawer-title"
            style={{ fontFamily: "Outfit, sans-serif" }}
            className="text-lg font-semibold text-white leading-snug px-8"
          >
            Upgrade your plan to use {displayFeature}
          </h2>

          <p className="text-xs text-slate-300 leading-relaxed max-w-md">
            {displayFeature} is included in {targetCategory} · {targetTier} and above.
          </p>

          <button
            type="button"
            onClick={() => onExplorePlans(targetCategory, targetTier)}
            className="px-4 py-1.5 !rounded-lg bg-[#1456f0] hover:bg-[#1d4ed8] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#181e25]"
          >
            Upgrade now
          </button>
        </section>

        {/* ── Body (DESIGN.md §7.3 & §4 Cards) ── */}
        <section className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/50">
          {sections.map((section) => (
            <div
              key={section.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs space-y-4"
            >
              {(section.heading || section.description) && (
                <div className="space-y-1.5">
                  {section.heading && (
                    <h3
                      style={{ fontFamily: "Outfit, sans-serif" }}
                      className="text-xs font-bold uppercase tracking-wider text-[#1E293B]"
                    >
                      {section.heading}
                    </h3>
                  )}
                  {section.description && (
                    <p className="text-xs text-[#475569] leading-relaxed">
                      {section.description}
                    </p>
                  )}
                </div>
              )}

              {section.keyPoints && section.keyPoints.length > 0 && (
                <ul className="space-y-2">
                  {section.keyPoints.map((item) => {
                    const itemEmbedUrl =
                      item.resourceType === "video" && item.resourceValue
                        ? getEmbedVideoUrl(item.resourceValue)
                        : null;

                    return (
                      <li
                        key={item.id}
                        className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3"
                      >
                        <div className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-gray-800 leading-snug">
                              {item.title}
                            </p>
                            {item.description && (
                              <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {item.resourceType !== "none" && item.resourceValue && (
                          <div className="pl-6">
                            {item.resourceType === "image" && (
                              <div className="w-full rounded-xl overflow-hidden border border-[#E2E8F0] bg-slate-50">
                                <img
                                  src={item.resourceValue}
                                  alt={item.title}
                                  className="w-full h-auto max-h-[280px] object-contain"
                                />
                              </div>
                            )}

                            {item.resourceType === "video" && (
                              <div className="w-full rounded-xl overflow-hidden border border-[#E2E8F0] bg-black">
                                {itemEmbedUrl ? (
                                  <iframe
                                    src={itemEmbedUrl}
                                    title={item.title}
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    allowFullScreen
                                    className="w-full aspect-video max-h-[260px] border-0"
                                  />
                                ) : (
                                  <video
                                    src={item.resourceValue}
                                    controls
                                    className="w-full aspect-video max-h-[260px]"
                                  />
                                )}
                              </div>
                            )}

                            {item.resourceType === "url" && (
                              <a
                                href={item.resourceValue}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-xs font-semibold text-[#2563eb] hover:text-[#1d4ed8] transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{item.resourceValue}</span>
                              </a>
                            )}

                            {item.resourceType === "file" && (
                              <a
                                href={item.resourceValue}
                                download={item.resourceName || "resource"}
                                className="w-full flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-xs font-semibold text-[#2563eb] hover:text-[#1d4ed8] transition-colors"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <FileText className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                                  <span className="truncate">
                                    {item.resourceName || "Download resource"}
                                  </span>
                                </span>
                                <Download className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            )}

                            {item.resourceType === "html" && (
                              <div
                                className="w-full rounded-xl border border-[#E2E8F0] bg-slate-50/50 p-3 text-xs text-[#475569]"
                                dangerouslySetInnerHTML={{ __html: item.resourceValue }}
                              />
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </section>

        {/* ── Sticky Bottom Footer ── */}
        <footer className="sticky bottom-0 px-5 py-3.5 bg-white border-t border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-[#64748B]">
            Included in <span className="font-semibold text-[#1E293B]">{targetCategory} · {targetTier}</span> &amp; above
          </span>
          <button
            type="button"
            onClick={() => onExplorePlans(targetCategory, targetTier)}
            className="px-4 py-1.5 !rounded-lg bg-[#1456f0] hover:bg-[#1d4ed8] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0] focus-visible:ring-offset-2 shrink-0"
          >
            Upgrade now
          </button>
        </footer>
      </aside>
    </div>,
    document.body
  );
};

export default UpgradeFeatureDrawer;
