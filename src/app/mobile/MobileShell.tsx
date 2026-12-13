/**
 * Phone/tablet (< lg) chrome around the same routes: app bar parts, bottom tab bar and the
 * More / Profile / Search sheets. Loaded lazily, so desktop never downloads it.
 */
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ChevronLeft, LayoutGrid, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSidebarMenu } from "../context/SidebarMenuContext";
import { getSidebarIcon } from "../components/layout/ConfigureMenuModal";
import { useApplySidebarLayout } from "../components/layout/useApplySidebarLayout";
import { useKeyboardOpen } from "./device";
import { useMobilePage } from "./pageStore";
import { hasLargeTitle, isActivePath, navSections, parentPath, tabItems, titleFor } from "./nav";
import { useSheetRoute } from "./useSheetRoute";

const MoreSheet = lazy(() => import("./MoreSheet"));
const ProfileSheet = lazy(() => import("./ProfileSheet"));
const SearchOverlay = lazy(() => import("./SearchOverlay"));

function useNavData() {
  const { config } = useSidebarMenu();
  return useMemo(() => {
    const sections = navSections(config);
    return { sections, tabs: tabItems(sections) };
  }, [config]);
}

function useTitle() {
  const { pathname } = useLocation();
  const page = useMobilePage();
  const { sections } = useNavData();
  return page?.title || titleFor(pathname, sections);
}

export function useGoBack() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const parent = parentPath(pathname);
  return {
    canGoBack: parent !== null,
    goBack: () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(parent ?? "/")),
  };
}

/** Left side of the app bar: back button on detail screens, then the title. */
export function AppBarStart() {
  const { pathname } = useLocation();
  const title = useTitle();
  const { canGoBack, goBack } = useGoBack();
  const large = hasLargeTitle(pathname);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const main = document.querySelector("main.app-canvas");
    if (!main) return;
    const onScroll = () => setScrolled(main.scrollTop > 36);
    onScroll();
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => main.removeEventListener("scroll", onScroll);
  }, [pathname]);

  return (
    <div className="flex h-13 min-w-0 flex-1 items-center gap-1 pl-4">
      {canGoBack && (
        <button type="button" onClick={goBack} aria-label="Back" className="-ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>
      )}
      {large ? (
        <span aria-hidden={!scrolled} className={`m-bar-title truncate transition-opacity duration-200 ${scrolled ? "opacity-100" : "opacity-0"}`}>{title}</span>
      ) : (
        <h1 className="m-bar-title truncate">{title}</h1>
      )}
    </div>
  );
}

/** The large title that scrolls away with the content on top-level list screens. */
export function LargeTitle() {
  const { pathname } = useLocation();
  const title = useTitle();
  if (!hasLargeTitle(pathname)) return null;
  return <h1 className="m-large-title truncate px-4 pt-3 font-display">{title}</h1>;
}

export function AppBarSearchButton() {
  const { openSheet } = useSheetRoute();
  return (
    <button type="button" onClick={() => openSheet("search")} aria-label="Search" className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl">
      <Search className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

export function AppBarAvatarButton() {
  const { openSheet } = useSheetRoute();
  const { user } = useAuth();
  const initials = (user?.name || "Admin User").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  return (
    <button type="button" onClick={() => openSheet("profile")} aria-label="Account and organization" className="flex h-11 w-10 shrink-0 items-center justify-center">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emphasis text-xs font-bold text-fg-on-emphasis">{initials}</span>
    </button>
  );
}

/** Bottom tab bar plus the sheets it and the app bar open. */
export function TabBar() {
  const { pathname } = useLocation();
  const { sections, tabs } = useNavData();
  const { sheet, openSheet, closeSheet } = useSheetRoute();
  const keyboardOpen = useKeyboardOpen();
  useApplySidebarLayout();
  const moreActive = !tabs.some((t) => isActivePath(t.path, pathname));

  return (
    <>
      {!keyboardOpen && (
        <nav aria-label="Primary" className="m-tabbar flex shrink-0 items-stretch">
          {tabs.map((tab) => {
            const Icon = getSidebarIcon(tab.iconName);
            const active = sheet !== "more" && isActivePath(tab.path, pathname);
            return (
              <Link key={tab.id} to={tab.path} replace={sheet !== null} aria-current={active ? "page" : undefined} className="m-tab">
                <span className="m-tab-pill"><Icon className="h-5 w-5" /></span>
                <span className="max-w-full truncate">{tab.label}</span>
              </Link>
            );
          })}
          <button type="button" onClick={() => (sheet === "more" ? closeSheet() : openSheet("more"))} aria-haspopup="dialog" aria-expanded={sheet === "more"} aria-current={moreActive ? "page" : undefined} className="m-tab">
            <span className="m-tab-pill"><LayoutGrid className="h-5 w-5" aria-hidden="true" /></span>
            <span>More</span>
          </button>
        </nav>
      )}
      <Suspense fallback={null}>
        {sheet === "more" && <MoreSheet sections={sections} />}
        {sheet === "profile" && <ProfileSheet />}
        {sheet === "search" && <SearchOverlay />}
      </Suspense>
    </>
  );
}
