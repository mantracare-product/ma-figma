import React, { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { Outlet, Link } from "react-router";
import Sidebar from "./Sidebar";
import AIAssistantCapsule from "../ai/AIAssistantCapsule";
import logo from "../../../imports/ma_logo.png";
import symbolLogo from "../../../imports/Ma-symbol-mark.png";
import { useSidebar } from "../../context/SidebarContext";
import { useTheme } from "../../context/ThemeContext";
import { useSidebarMenu } from "../../context/SidebarMenuContext";
import TopBarNotificationBell from "./TopBarNotificationBell";
import TeamMemberDrawer, { OPEN_USER_PROFILE_DRAWER_EVENT } from "../TeamMemberDrawer";
import TaskNurturePopup from "../tasks/TaskNurturePopup";
import { useAuth } from "../../context/AuthContext";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { HowItWorksModal } from "../help/HowItWorksModal";
import UpgradeFeatureDrawer from "../billing/UpgradeFeatureDrawer";
import { getPublishedPageFeatureDetail } from "../../../lib/featureUpgradeCmsStore";
import { OPEN_HOW_IT_WORKS_EVENT } from "./PageHeader";
import { useIsDesktopNav } from "../../../hooks/useMediaQuery";
import { useOnline } from "../../mobile/device";
import { useMobileShellEffects } from "../../mobile/useMobileShellEffects";

const shell = () => import("../../mobile/MobileShell");
const AppBarStart = lazy(() => shell().then((m) => ({ default: m.AppBarStart })));
const AppBarSearchButton = lazy(() => shell().then((m) => ({ default: m.AppBarSearchButton })));
const AppBarAvatarButton = lazy(() => shell().then((m) => ({ default: m.AppBarAvatarButton })));
const LargeTitle = lazy(() => shell().then((m) => ({ default: m.LargeTitle })));
const TabBar = lazy(() => shell().then((m) => ({ default: m.TabBar })));

export default function MainLayout() {
  const { collapsed, setCollapsed } = useSidebar();
  const isDesktop = useIsDesktopNav();
  const online = useOnline();
  useMobileShellEffects(!isDesktop);
  const { resolvedTheme } = useTheme();
  const { isConfiguring } = useSidebarMenu();
  const isCollapsed = collapsed && !isConfiguring;
  const { user } = useAuth();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [globalHelpInfo, setGlobalHelpInfo] = useState<{
    isOpen: boolean;
    moduleId?: string;
    title: string;
    subtitle?: string;
  }>({
    isOpen: false,
    title: "",
    subtitle: "",
  });

  useEffect(() => {
    const handleOpen = () => setIsProfileOpen(true);
    window.addEventListener(OPEN_USER_PROFILE_DRAWER_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_USER_PROFILE_DRAWER_EVENT, handleOpen);
  }, []);

  useEffect(() => {
    const handleGlobalHelp = (e: any) => {
      const detail = e.detail || {};
      const matched = getPublishedPageFeatureDetail(
        typeof window !== "undefined" ? window.location.pathname : "",
        detail.title
      );
      if (!matched) return;
      setGlobalHelpInfo({
        isOpen: true,
        moduleId: matched.moduleId,
        title: matched.headerTitle || matched.featureName || detail.title || "Feature Details",
        subtitle: matched.headerDescription || matched.summary || detail.subtitle,
      });
    };
    window.addEventListener(OPEN_HOW_IT_WORKS_EVENT, handleGlobalHelp);
    return () => window.removeEventListener(OPEN_HOW_IT_WORKS_EVENT, handleGlobalHelp);
  }, []);

  const profileMember = useMemo(() => {
    const members = getStoredTeamMembers();
    const found = members.find(
      (m) =>
        (user?.email && m.email?.toLowerCase() === user.email.toLowerCase()) ||
        (user?.name && m.name?.toLowerCase() === user.name.toLowerCase())
    );
    if (found) return found;
    return {
      id: "current-user",
      name: user?.name || "Admin User",
      email: user?.email || "admin@mantra.care",
      role: user?.role || "SystemAdmin",
      department: "Administration",
      phone: "+1 (555) 019-2834",
      status: true,
      canBookAppointments: true,
    };
  }, [user]);

  return (
    <div className="app-shell h-screen max-lg:h-dvh flex flex-col overflow-hidden bg-canvas font-sans antialiased text-fg-display">
      {/* ── Fixed Compact Top Header ── */}
      <header className="app-header h-12 max-lg:h-auto max-lg:flex-wrap bg-header-bg border-b border-line-alt/90 flex items-center shrink-0 z-40 select-none max-lg:pl-[env(safe-area-inset-left)] max-lg:pr-[env(safe-area-inset-right)]">
        {!isDesktop && (
          <Suspense fallback={<div className="h-13 flex-1" />}>
            <AppBarStart />
          </Suspense>
        )}
        {/* Left Brand / Nav Toggle Area (Aligned with Sidebar) */}
        <div
          className={`app-chrome-logo max-lg:hidden h-full flex items-center shrink-0 transition-[width] duration-300 ease-in-out border-r border-line-alt/90 ${
            isCollapsed
              ? "w-[68px] min-w-[68px] max-w-[68px] justify-center px-2"
              : "w-64 min-w-[256px] max-w-[256px] justify-between px-4"
          }`}
        >
          {isCollapsed ? (
            /* Collapsed State: Ma-symbol-mark.png (Clickable to expand sidebar) */
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="p-1 rounded-xl hover:bg-surface-muted-alt transition-all cursor-pointer flex items-center justify-center group"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <img
                src={symbolLogo}
                alt="MantraAssist"
                className="h-7 w-7 object-contain transition-transform group-hover:scale-105"
              />
            </button>
          ) : (
            /* Expanded State: Full ma_logo.png cleanly positioned */
            <Link to="/" className="flex items-center shrink-0">
              <img
                src={resolvedTheme === "dark" ? "/images/logo-white.svg" : logo}
                alt="MantraAssist"
                className="h-6 w-auto max-w-[140px] object-contain"
              />
            </Link>
          )}
        </div>

        {/* Top Bar Page Header Slot */}
        {/* Below lg the slot wrapper is display:contents so the page title/actions can wrap onto a second, scrollable row */}
        <div className="flex-1 h-full px-3 sm:px-10 flex items-center justify-between gap-3 min-w-0 max-lg:contents">
          <div id="topbar-page-header" className="flex-1 flex items-center justify-between gap-3 min-w-0 max-lg:order-last max-lg:basis-full max-lg:flex-none max-lg:overflow-x-auto max-lg:px-4 max-lg:pb-2 max-lg:[&>*]:min-w-max max-lg:empty:hidden scrollbar-hide" />
          <div className="flex items-center gap-2.5 shrink-0 max-lg:ml-auto max-lg:h-13 max-lg:gap-0.5 max-lg:pr-2">
            {!isDesktop && (
              <Suspense fallback={null}>
                <AppBarSearchButton />
              </Suspense>
            )}
            <AIAssistantCapsule />
            <TopBarNotificationBell />
            {!isDesktop && (
              <Suspense fallback={null}>
                <AppBarAvatarButton />
              </Suspense>
            )}
          </div>
        </div>
      </header>

      {/* ── Docked Collapsible / Expandable Sidebar + Main Content Layout ── */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {isDesktop && <Sidebar />}
        <main className="app-canvas flex-1 overflow-y-auto relative min-w-0 bg-canvas">
          {!isDesktop && (
            <>
              {!online && (
                <div role="status" className="m-offline sticky top-0 z-30 px-4 py-2 text-center text-xs font-semibold">
                  You are offline. Changes may not sync.
                </div>
              )}
              <Suspense fallback={null}>
                <LargeTitle />
              </Suspense>
            </>
          )}
          <Outlet />
        </main>
      </div>

      {!isDesktop && (
        <Suspense fallback={<div className="m-tabbar shrink-0" />}>
          <TabBar />
        </Suspense>
      )}

      {/* Shared User Profile Drawer */}
      <TeamMemberDrawer
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        member={profileMember}
      />

      {/* Feature Nurture Entry Popup */}
      <TaskNurturePopup
        userId={String((user as any)?.id || user?.email || "usr-lead-physician")}
        userName={user?.name || "Dr. Alistair Mehta"}
        surface="client"
        baseRoute="/tasks"
      />

      {/* Feature Details Drawer for Client Topbar "How it works" */}
      <UpgradeFeatureDrawer
        gate={
          globalHelpInfo.isOpen
            ? {
                allowed: false,
                moduleId: globalHelpInfo.moduleId,
                moduleName: globalHelpInfo.title,
              }
            : null
        }
        featureLabel={globalHelpInfo.title}
        showUpgradeBanner={false}
        onClose={() => setGlobalHelpInfo((prev) => ({ ...prev, isOpen: false }))}
        onExplorePlans={() => {}}
      />
    </div>
  );
}

