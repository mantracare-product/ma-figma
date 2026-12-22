import React, { useMemo } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, CheckCircle2, ExternalLink, FileText, Star } from "lucide-react";
import DrawerShell from "../../../../components/ui/DrawerShell";
import { CATEGORY_LABEL_MAP } from "../integrationsMeta";
import { useFeatureUpgradeCms, type FeatureUpgradeBenefitItem, type FeatureUpgradeSection } from "../../../../../lib/featureUpgradeCmsStore";
import { useAdminIntegrations } from "../../../../../lib/adminIntegrationsStore";
import { getEmbedVideoUrl } from "../../../../../lib/taskNurtureStore";
import type { IntegrationListItem } from "../useIntegrationStatus";
import IntegrationLogo from "./IntegrationLogo";

interface IntegrationDetailsDrawerProps {
  isOpen: boolean;
  integration: IntegrationListItem | null;
  connected: boolean;
  onClose: () => void;
  onBackToCategory?: () => void;
  onContinueOrManage: (integrationId: string) => void;
  /** Provider-config content for integrations that are not managed through the CMS (e.g. video meetings). */
  staticContent?: { rating?: string; sections: FeatureUpgradeSection[] };
  /** Footer label when not connected. Defaults to "Continue". */
  connectLabel?: string;
}

export default function IntegrationDetailsDrawer({
  isOpen,
  integration,
  connected,
  onClose,
  onBackToCategory,
  onContinueOrManage,
  staticContent,
  connectLabel = "Continue",
}: IntegrationDetailsDrawerProps) {
  const navigate = useNavigate();
  const { entries: cmsEntries } = useFeatureUpgradeCms();
  const { states: adminStates } = useAdminIntegrations();
  const platformState = integration ? adminStates[integration.id] : undefined;
  const isPausedByAdmin = Boolean(
    connected && platformState && !platformState.active && platformState.pauseExisting
  );

  const cmsEntry = useMemo(() => {
    if (!integration) return null;
    return (
      cmsEntries.find((e) => e.isActive && e.moduleId === integration.id) || null
    );
  }, [cmsEntries, integration]);

  const cmsSections = useMemo<FeatureUpgradeSection[]>(() => {
    if (integration && !cmsEntry && staticContent) return staticContent.sections;
    if (!integration || !cmsEntry) return [];
    if (cmsEntry.sections && cmsEntry.sections.length > 0) {
      return cmsEntry.sections;
    }
    const items: FeatureUpgradeBenefitItem[] =
      cmsEntry.benefitItems && cmsEntry.benefitItems.length > 0
        ? cmsEntry.benefitItems
        : (cmsEntry.bullets || []).map((title, idx) => ({
            id: `cms-pt-${idx}`,
            title,
            resourceType: "none",
          }));
    if (!cmsEntry.sectionHeading && !cmsEntry.summary && items.length === 0) {
      return [];
    }
    return [
      {
        id: "cms-default",
        heading: cmsEntry.sectionHeading || `${integration.name} details`,
        description: cmsEntry.summary || "",
        keyPoints: items,
      },
    ];
  }, [cmsEntry, integration, staticContent]);

  if (!integration) return null;

  const headerTitle = cmsEntry?.headerTitle?.trim() || integration.name;
  const headerDescription =
    cmsEntry?.headerDescription?.trim() || integration.description;
  const rating = cmsEntry?.rating?.trim() || staticContent?.rating?.trim();
  const isRecommended = Boolean(cmsEntry?.isRecommended);
  const includedInPlan = Boolean(cmsEntry?.includedInPlan);
  const requiresUpgrade = !includedInPlan && !connected;
  const categoryLabel = CATEGORY_LABEL_MAP[integration.category] || "Integrations";

  const handleUpgradeNow = () => {
    onClose();
    navigate("/settings/billing/plans");
  };

  const numericRating = Number.parseFloat(rating || "");
  const filledStars =
    Number.isFinite(numericRating) && numericRating > 0
      ? Math.max(1, Math.min(5, Math.round(numericRating)))
      : 0;

  const customHeader = (
    <div className="shrink-0">
      {requiresUpgrade && (
        <section className="relative p-5 bg-gradient-to-r from-brand-navy to-brand-navy-2 text-fg-on-emphasis border-b border-line-on-emphasis/10 flex flex-col items-center text-center gap-3">
          <span className="inline-flex items-center bg-fg-on-emphasis/10 border border-line-on-emphasis/15 text-fg-on-emphasis text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
            {categoryLabel} · Growth
          </span>

          <h2
            style={{ fontFamily: "Outfit, sans-serif" }}
            className="m-0 text-lg font-semibold text-fg-on-emphasis leading-snug px-6"
          >
            Upgrade your plan to use {headerTitle}
          </h2>

          <p className="m-0 text-xs text-fg-faint leading-relaxed max-w-md">
            {headerTitle} is not included in your current plan. Upgrade to unlock and connect it.
          </p>

          <button
            type="button"
            onClick={handleUpgradeNow}
            className="px-4 py-1.5 !rounded-lg bg-brand hover:bg-primary-700-alt text-fg-on-emphasis text-xs font-semibold shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-surface focus-visible:ring-offset-2 focus-visible:ring-offset-brand-navy"
          >
            Upgrade now
          </button>
        </section>
      )}

      <div className="bg-surface border-b border-line px-6 py-4 flex items-start gap-3.5">
        <IntegrationLogo
          id={integration.id}
          name={headerTitle}
          size="md"
          className="mt-0.5 shrink-0"
        />
        <div className="flex flex-col gap-1.5 min-w-0 flex-1">
          {/* Row 1: Heading + Star Rating */}
          <div className="flex items-center justify-between gap-3">
            <h2
              className="m-0 text-lg font-semibold text-fg-soft-alt truncate"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {headerTitle}
            </h2>

            {filledStars > 0 && (
              <div
                className="inline-flex items-center gap-1.5 shrink-0 tabular-nums"
                aria-label={`${rating} out of 5 stars`}
              >
                <div className="inline-flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`w-3.5 h-3.5 ${
                        idx < filledStars
                          ? ""
                          : "fill-fg-on-emphasis-muted text-fg-on-emphasis-muted"
                      }`}
                      style={idx < filledStars ? { color: "#FACC15", fill: "#FACC15" } : undefined}
                    />
                  ))}
                </div>
                <span className="text-xs font-semibold text-fg-soft-alt">{rating}</span>
              </div>
            )}
          </div>

          {/* Row 2: Description */}
          <p className="m-0 text-xs text-fg-tertiary-alt2 leading-[1.45]">
            {headerDescription}
          </p>

          {/* Row 3: Tags */}
          <div className="flex items-center gap-2 flex-wrap pt-0.5">
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                connected
                  ? "bg-success-50 text-success-fg-700-alt"
                  : "bg-surface-muted text-fg-muted-alt2"
              }`}
            >
              {connected ? "Connected" : "Not connected"}
            </span>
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
        </div>
      </div>
    </div>
  );

  const outsideLeftActions = onBackToCategory ? (
    <button
      type="button"
      onClick={onBackToCategory}
      title="Back to category"
      aria-label="Back to category"
      className="w-10 h-10 rounded-l-full bg-surface hover:bg-surface-subtle text-brand-fg border border-r-0 border-line shadow-lg flex items-center justify-center transition-colors cursor-pointer"
    >
      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
    </button>
  ) : undefined;

  const footer = (
    <div className="w-full flex items-center justify-end">
      {requiresUpgrade ? (
        <button
          type="button"
          onClick={handleUpgradeNow}
          className="h-9 px-5 rounded-xl bg-brand hover:bg-primary-700-alt text-fg-on-emphasis text-xs font-semibold shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Upgrade now
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onContinueOrManage(integration.id)}
          className="h-9 px-5 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {connected ? "Manage" : connectLabel}
        </button>
      )}
    </div>
  );

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={headerTitle}
      width="max-w-[540px]"
      zIndex={10050}
      customHeader={customHeader}
      outsideLeftActions={outsideLeftActions}
      bodyClassName="p-5 space-y-5 bg-surface-subtle/50"
      footer={footer}
    >
      {isPausedByAdmin && (
        <div className="rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-xs text-warning-fg-900">
          This integration is temporarily paused by platform administration. Existing syncs are currently skipped.
        </div>
      )}
      {cmsSections.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-line p-6 text-center text-xs text-fg-muted-alt2">
          No feature details configured for {integration.name} yet.
        </div>
      ) : (
        cmsSections.map((section) => (
          <div
            key={section.id}
            className="bg-surface rounded-2xl border border-line p-5 shadow-xs space-y-4"
          >
            {(section.heading || section.description) && (
              <div className="space-y-1.5">
                {section.heading && (
                  <h3
                    style={{ fontFamily: "Outfit, sans-serif" }}
                    className="m-0 text-xs font-bold uppercase tracking-wider text-fg-soft-alt"
                  >
                    {section.heading}
                  </h3>
                )}
                {section.description && (
                  <p className="m-0 text-xs text-fg-muted-alt2 leading-relaxed">
                    {section.description}
                  </p>
                )}
              </div>
            )}

            {section.keyPoints.length > 0 && (
              <ul className="space-y-2.5 m-0 p-0 list-none">
                {section.keyPoints.map((point) => {
                  const hasResource =
                    point.resourceType &&
                    point.resourceType !== "none" &&
                    Boolean(point.resourceValue);
                  const embedUrl =
                    point.resourceType === "video" && point.resourceValue
                      ? getEmbedVideoUrl(point.resourceValue)
                      : null;

                  return (
                    <li
                      key={point.id}
                      className="rounded-xl border border-line bg-surface overflow-hidden"
                    >
                      <div className="px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-fg-soft-alt">
                        <CheckCircle2 className="w-4 h-4 text-success-fg-700-alt shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="font-medium leading-snug">{point.title}</div>
                          {point.description && (
                            <div className="text-[11px] text-fg-muted-alt2 leading-relaxed">
                              {point.description}
                            </div>
                          )}
                        </div>
                      </div>

                      {hasResource && point.resourceValue && (
                        <div className="border-t border-line bg-surface-subtle overflow-hidden">
                          {point.resourceType === "image" && (
                            <img
                              src={point.resourceValue}
                              alt={point.resourceName || point.title}
                              className="w-full max-h-56 object-cover"
                            />
                          )}

                          {point.resourceType === "video" &&
                            (embedUrl ? (
                              <div className="aspect-video w-full bg-emphasis">
                                <iframe
                                  src={embedUrl}
                                  title={point.resourceName || point.title}
                                  className="w-full h-full border-0"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              </div>
                            ) : (
                              <video
                                src={point.resourceValue}
                                controls
                                className="w-full max-h-56 bg-emphasis"
                              />
                            ))}

                          {point.resourceType === "url" && (
                            <a
                              href={point.resourceValue}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs font-medium text-brand-fg hover:bg-primary-50/60 transition-colors"
                            >
                              <span className="truncate">
                                {point.resourceName || point.resourceValue}
                              </span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          )}

                          {point.resourceType === "file" && (
                            <a
                              href={point.resourceValue}
                              download={point.resourceName || "attachment"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs font-medium text-fg-soft-alt hover:bg-surface-muted/80 transition-colors"
                            >
                              <span className="flex items-center gap-2 truncate">
                                <FileText className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                                <span className="truncate">
                                  {point.resourceName || "Download resource"}
                                </span>
                              </span>
                              <ExternalLink className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                            </a>
                          )}

                          {point.resourceType === "html" && (
                            <div
                              className="p-3.5 text-xs text-fg-secondary-alt4 leading-relaxed prose prose-slate max-w-none"
                              dangerouslySetInnerHTML={{ __html: point.resourceValue }}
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
        ))
      )}
    </DrawerShell>
  );
}
