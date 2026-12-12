import React, { useMemo } from "react";
import { Check, Download, ExternalLink, FileText, Star } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import type { FeatureGateResult } from "../../../lib/featureGating";
import {
  useFeatureUpgradeCms,
  type FeatureUpgradeBenefitItem,
  type FeatureUpgradeCmsEntry,
  type FeatureUpgradeSection,
} from "../../../lib/featureUpgradeCmsStore";
import { getEmbedVideoUrl } from "../../../lib/taskNurtureStore";

export interface UpgradeFeatureDrawerProps {
  gate: FeatureGateResult | null;
  featureLabel?: string;
  showUpgradeBanner?: boolean;
  fallbackSummary?: string;
  fallbackBullets?: string[];
  entryOverride?: FeatureUpgradeCmsEntry | null;
  previewMode?: "normal" | "upgrade";
  onPreviewModeChange?: (mode: "normal" | "upgrade") => void;
  onClose: () => void;
  onExplorePlans: (category: string, tier: string) => void;
}

export const UpgradeFeatureDrawer: React.FC<UpgradeFeatureDrawerProps> = ({
  gate,
  featureLabel,
  showUpgradeBanner = true,
  fallbackSummary,
  fallbackBullets,
  entryOverride,
  previewMode,
  onPreviewModeChange,
  onClose,
  onExplorePlans,
}) => {
  const { entries } = useFeatureUpgradeCms();

  const cmsContent = useMemo(() => {
    if (entryOverride) return entryOverride;
    if (!gate || gate.allowed) return null;
    const activeEntries = entries.filter(
      (e) => e.isActive && e.featureKey !== "__unassigned__"
    );
    if (gate.moduleId) {
      const targetMod = gate.moduleId.toLowerCase();
      const byModule = activeEntries.find(
        (e) =>
          e.featureKey === gate.moduleId ||
          e.moduleId === gate.moduleId ||
          (e.featureKey && e.featureKey.toLowerCase().endsWith(`.${targetMod}`))
      );
      if (byModule) return byModule;
    }
    const label = (featureLabel || gate.moduleName || "").trim().toLowerCase();
    if (label) {
      return (
        activeEntries.find(
          (e) =>
            e.featureName.trim().toLowerCase() === label ||
            (e.featureKey && e.featureKey.toLowerCase().endsWith(`.${label}`))
        ) || null
      );
    }
    return null;
  }, [entries, gate, featureLabel]);

  if (!gate || gate.allowed) return null;

  const targetCategory = gate.targetCategory || "AI Receptionist";
  const targetTier = gate.targetTier || "Starter";
  const displayFeature = featureLabel || cmsContent?.featureName || gate.moduleName || "This feature";
  const headerTitle = cmsContent?.headerTitle?.trim() || displayFeature;
  const headerDescription =
    cmsContent?.headerDescription?.trim() || cmsContent?.summary || fallbackSummary || "";
  const headerImageUrl = cmsContent?.headerImageUrl?.trim();
  const rating = cmsContent?.rating?.trim();
  const isRecommended = Boolean(cmsContent?.isRecommended);
  const includedInPlan = Boolean(cmsContent?.includedInPlan);

  const fallbackPoints: FeatureUpgradeBenefitItem[] =
    cmsContent?.benefitItems && cmsContent.benefitItems.length > 0
      ? cmsContent.benefitItems
      : (
          cmsContent?.bullets && cmsContent.bullets.length > 0
            ? cmsContent.bullets
            : fallbackBullets && fallbackBullets.length > 0
              ? fallbackBullets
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
              fallbackSummary ||
              `${displayFeature} helps clinical and operations teams automate routine tasks and keep patient workflows organized.`,
            keyPoints: fallbackPoints,
          },
        ];

  const customHeader = showUpgradeBanner ? (
    <section className="relative p-5 bg-gradient-to-r from-brand-navy to-brand-navy-2 text-fg-on-emphasis border-b border-line-on-emphasis/10 flex flex-col items-center text-center gap-3 shrink-0">
      <span className="inline-flex items-center bg-fg-on-emphasis/10 border border-line-on-emphasis/15 text-fg-on-emphasis text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
        {targetCategory} · {targetTier}
      </span>

      <h2
        id="upgrade-drawer-title"
        style={{ fontFamily: "Outfit, sans-serif" }}
        className="text-lg font-semibold text-fg-on-emphasis leading-snug px-8"
      >
        Upgrade your plan to use {displayFeature}
      </h2>

      <p className="text-xs text-fg-faint leading-relaxed max-w-md">
        {displayFeature} is included in {targetCategory} · {targetTier} and above.
      </p>

      <button
        type="button"
        onClick={() => onExplorePlans(targetCategory, targetTier)}
        className="px-4 py-1.5 !rounded-lg bg-brand hover:bg-primary-700-alt text-fg-on-emphasis text-xs font-semibold shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-surface focus-visible:ring-offset-2 focus-visible:ring-offset-brand-navy"
      >
        Upgrade now
      </button>
    </section>
  ) : (
    <section className="relative px-6 py-4 bg-surface border-b border-line flex flex-col gap-1.5 shrink-0">
      {/* Row 1: Optional Circle Image + Heading + Star Rating */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {headerImageUrl && (
            <img
              src={headerImageUrl}
              alt=""
              className="w-10 h-10 rounded-full object-cover border border-line shrink-0"
            />
          )}
          <h2
            id="upgrade-drawer-title"
            style={{ fontFamily: "Outfit, sans-serif" }}
            className="m-0 text-lg font-semibold text-fg-soft-alt leading-snug truncate"
          >
            {headerTitle}
          </h2>
        </div>
        {(() => {
          const num = Number.parseFloat(rating || "");
          const filled = Number.isFinite(num) && num > 0 ? Math.max(1, Math.min(5, Math.round(num))) : 0;
          if (!filled) return null;
          return (
            <div className="inline-flex items-center gap-1.5 shrink-0 tabular-nums" aria-label={`${rating} out of 5 stars`}>
              <div className="inline-flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    className={`w-3.5 h-3.5 ${
                      idx < filled ? "fill-warning-fg-400 text-warning-fg-500" : "fill-fg-on-emphasis-muted text-fg-on-emphasis-muted"
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-semibold text-fg-soft-alt">{rating}</span>
            </div>
          );
        })()}
      </div>

      {/* Row 2: Description */}
      {headerDescription && (
        <p className="m-0 text-xs text-fg-tertiary-alt2 leading-[1.45]">
          {headerDescription}
        </p>
      )}

      {/* Row 3: Tags */}
      {(isRecommended || includedInPlan) && (
        <div className="flex items-center gap-2 flex-wrap pt-0.5">
          {isRecommended && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary-50 text-primary-fg-700-alt">
              Recommended
            </span>
          )}
          {includedInPlan && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-success-50 text-success-fg-700-alt">
              Included in your plan
            </span>
          )}
        </div>
      )}
    </section>
  );

  const footer = showUpgradeBanner ? (
    <div className="w-full flex items-center justify-end">
      <button
        type="button"
        onClick={() => onExplorePlans(targetCategory, targetTier)}
        className="h-9 px-5 rounded-xl bg-brand hover:bg-primary-700-alt text-fg-on-emphasis text-xs font-semibold shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
      >
        Upgrade now
      </button>
    </div>
  ) : undefined;

  return (
    <DrawerShell
      isOpen={Boolean(gate && !gate.allowed)}
      onClose={onClose}
      title={headerTitle}
      width="max-w-[540px]"
      zIndex={99999}
      customHeader={customHeader}
      bodyClassName="p-5 space-y-5 bg-surface-subtle/50"
      footer={footer}
    >
      {previewMode && onPreviewModeChange && (
        <div className="flex items-center justify-between gap-2 bg-surface border border-line rounded-xl px-3.5 py-2 shadow-2xs">
          <span className="text-[11px] font-semibold text-fg-tertiary-alt2">Preview mode</span>
          <div className="inline-flex items-center p-0.5 bg-surface-muted rounded-lg border border-line/80">
            <button
              type="button"
              onClick={() => onPreviewModeChange("normal")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                previewMode === "normal"
                  ? "bg-surface text-fg-soft-alt shadow-2xs"
                  : "text-fg-muted-alt2 hover:text-fg-soft-alt"
              }`}
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => onPreviewModeChange("upgrade")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                previewMode === "upgrade"
                  ? "bg-surface text-fg-soft-alt shadow-2xs"
                  : "text-fg-muted-alt2 hover:text-fg-soft-alt"
              }`}
            >
              Plan upgrade mode
            </button>
          </div>
        </div>
      )}

      {sections.map((section) => (
            <div
              key={section.id}
              className="bg-surface rounded-2xl border border-line p-5 shadow-xs space-y-4"
            >
              {(section.heading || section.description) && (
                <div className="space-y-1.5">
                  {section.heading && (
                    <h3
                      style={{ fontFamily: "Outfit, sans-serif" }}
                      className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt"
                    >
                      {section.heading}
                    </h3>
                  )}
                  {section.description && (
                    <p className="text-xs text-fg-tertiary-alt2 leading-relaxed">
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
                        className="rounded-2xl border border-line bg-surface p-4 space-y-3"
                      >
                        <div className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-success-fg-700-alt shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-fg-soft-alt2 leading-snug">
                              {item.title}
                            </p>
                            {item.description && (
                              <p className="text-xs text-fg-muted-alt2 mt-1 leading-relaxed">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {item.resourceType !== "none" && item.resourceValue && (
                          <div className="pl-6">
                            {item.resourceType === "image" && (
                              <div className="w-full rounded-xl overflow-hidden border border-line bg-surface-subtle">
                                <img
                                  src={item.resourceValue}
                                  alt={item.title}
                                  className="w-full h-auto max-h-[280px] object-contain"
                                />
                              </div>
                            )}

                            {item.resourceType === "video" && (
                              <div className="w-full rounded-xl overflow-hidden border border-line bg-scrim">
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
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-xs font-semibold text-primary-fg-600-alt hover:text-primary-fg-700-alt transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{item.resourceValue}</span>
                              </a>
                            )}

                            {item.resourceType === "file" && (
                              <a
                                href={item.resourceValue}
                                download={item.resourceName || "resource"}
                                className="w-full flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-xs font-semibold text-primary-fg-600-alt hover:text-primary-fg-700-alt transition-colors"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <FileText className="w-3.5 h-3.5 text-fg-muted-alt2 shrink-0" />
                                  <span className="truncate">
                                    {item.resourceName || "Download resource"}
                                  </span>
                                </span>
                                <Download className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            )}

                            {item.resourceType === "html" && (
                              <div
                                className="w-full rounded-xl border border-line bg-surface-subtle/50 p-3 text-xs text-fg-tertiary-alt2"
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
    </DrawerShell>
  );
};

export default UpgradeFeatureDrawer;
