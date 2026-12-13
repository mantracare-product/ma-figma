import { ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import { InfoTooltip } from "../help/InfoTooltip";
import { HowItWorksButton } from "../help/HowItWorksModal";
import TopBarGlobalSearch from "./TopBarGlobalSearch";
import { useIsDesktopNav } from "../../../hooks/useMediaQuery";
import { publishMobilePage } from "../../mobile/pageStore";
import { getPublishedPageFeatureDetail, useFeatureUpgradeCms } from "../../../lib/featureUpgradeCmsStore";

export const OPEN_HOW_IT_WORKS_EVENT = "open-how-it-works";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  children?: ReactNode;
  actions?: ReactNode;
  badge?: ReactNode;
  onHowItWorks?: () => void;
  howItWorksLabel?: string;
  hideHowItWorks?: boolean;
}

export default function PageHeader({
  title,
  subtitle,
  children,
  actions,
  onHowItWorks,
  howItWorksLabel,
  hideHowItWorks = false,
  // badge is intentionally omitted to remove "Directory" and category capsules from the UI
}: PageHeaderProps) {
  const [mounted, setMounted] = useState(false);
  const location = useLocation();
  const { entries: _cmsEntries } = useFeatureUpgradeCms();

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDesktop = useIsDesktopNav();
  const onHowItWorksRef = useRef(onHowItWorks);
  onHowItWorksRef.current = onHowItWorks;
  const hasHelp = !hideHowItWorks && !location.pathname.startsWith("/admin") && Boolean(getPublishedPageFeatureDetail(location.pathname, title));

  // Below lg the app bar shows the title, search and help, so only the actions stay in the slot.
  useEffect(() => {
    if (isDesktop) return;
    return publishMobilePage({
      title,
      helpLabel: howItWorksLabel || `How ${title} works`,
      onHelp: hasHelp
        ? () =>
            onHowItWorksRef.current
              ? onHowItWorksRef.current()
              : window.dispatchEvent(new CustomEvent(OPEN_HOW_IT_WORKS_EVENT, { detail: { title, subtitle } }))
        : undefined,
    });
  }, [isDesktop, title, subtitle, howItWorksLabel, hasHelp]);

  if (typeof document === "undefined" || !mounted) {
    return null;
  }

  const container = document.getElementById("topbar-page-header");
  if (!container) {
    return null;
  }

  const isAdmin = location.pathname.startsWith("/admin");
  const hasCustomActions = Boolean(actions || children);
  const hasPublishedFeatureDetail = Boolean(
    getPublishedPageFeatureDetail(location.pathname, title)
  );
  const showDefaultHowItWorks =
    !hasCustomActions && !hideHowItWorks && !isAdmin && hasPublishedFeatureDetail;

  const handleHowItWorksClick = () => {
    if (onHowItWorks) {
      onHowItWorks();
    } else {
      window.dispatchEvent(
        new CustomEvent(OPEN_HOW_IT_WORKS_EVENT, {
          detail: { title, subtitle },
        })
      );
    }
  };

  // The admin shell has no phone app bar, so it keeps the full header.
  if (!isDesktop && !isAdmin) {
    return actions || children
      ? createPortal(<div className="m-page-actions flex items-center gap-2 min-w-0">{actions}{children}</div>, container)
      : null;
  }

  const content = (
    <div className="flex items-center justify-between w-full gap-3 min-w-0">
      {/* Page Heading & Subtext Tooltip */}
      <div className="flex items-center gap-1.5 min-w-0">
        <h1
          className="text-sm sm:text-[15px] font-bold text-fg-alt tracking-tight shrink-0 whitespace-nowrap"
          style={{ fontFamily: "Outfit, sans-serif" }}
          title={subtitle}
        >
          {title}
        </h1>
        {subtitle && (
          <InfoTooltip text={subtitle} placement="bottom" size="sm" />
        )}
      </div>

      {/* Global Search, Page Actions & How It Works Button */}
      <div className="flex items-center gap-3 shrink-0">
        <TopBarGlobalSearch />
        {actions}
        {children}
        {showDefaultHowItWorks && (
          <HowItWorksButton
            label={howItWorksLabel || (title ? `How ${title} Works` : "How it works")}
            onClick={handleHowItWorksClick}
          />
        )}
      </div>
    </div>
  );

  return createPortal(content, container);
}

