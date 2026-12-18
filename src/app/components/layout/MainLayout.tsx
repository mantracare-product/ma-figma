import React, { useState, useEffect, useMemo, useRef } from "react";
import { Menu } from "lucide-react";
import MobileNavDrawer, { MOBILE_NAV_ID } from "./MobileNavDrawer";
import { Outlet, Link } from "react-router";
import Sidebar from "./Sidebar";
import AIAssistantCapsule from "../ai/AIAssistantCapsule";
import logo from "../../../imports/ma_logo.png";
import symbolLogo from "../../../imports/Ma-symbol-mark.png";
import { useSidebar } from "../../context/SidebarContext";
import { useTheme } from "../../context/ThemeContext";
import { useSidebarMenu } from "../../context/SidebarMenuContext";
import TopBarNotificationBell from "./TopBarNotificationBell";
import MobileHeaderSearch from "./mobile/MobileHeaderSearch";
import TeamMemberDrawer, { OPEN_USER_PROFILE_DRAWER_EVENT } from "../TeamMemberDrawer";
import TaskNurturePopup from "../tasks/TaskNurturePopup";
import { useAuth } from "../../context/AuthContext";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { HowItWorksModal } from "../help/HowItWorksModal";
import UpgradeFeatureDrawer from "../billing/UpgradeFeatureDrawer";
import { getPublishedPageFeatureDetail } from "../../../lib/featureUpgradeCmsStore";
import { OPEN_HOW_IT_WORKS_EVENT } from "./PageHeader";

export default function MainLayout() {
  const { collapsed, setCollapsed, mobileNavOpen, setMobileNavOpen } = useSidebar();
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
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
      <header className="app-header h-12 max-lg:h-auto max-lg:flex-wrap max-md:h-[52px] max-md:flex-nowrap max-md:overflow-x-clip max-md:bg-transparent max-md:border-b-0 max-md:pl-[max(6px,env(safe-area-inset-left))] max-md:pr-[max(6px,env(safe-area-inset-right))] bg-header-bg border-b border-line-alt/90 flex items-center shrink-0 z-40 select-none max-lg:pl-[env(safe-area-inset-left)] max-lg:pr-[env(safe-area-inset-right)]">
        {/* Below lg: hamburger + compact logo that opens the off-canvas drawer */}
        <div className="lg:hidden h-12 max-md:h-[52px] flex items-center shrink-0 gap-1 pl-1 pr-2 max-md:p-0">
          <button
            ref={menuTriggerRef}
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            aria-controls={MOBILE_NAV_ID}
            className="h-11 w-11 inline-flex items-center justify-center rounded-xl text-fg-secondary-alt hover:bg-surface-muted-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <Link to="/" className="flex items-center shrink-0 max-md:hidden" aria-label="MantraAssist home">
            <img src={symbolLogo} alt="" width={28} height={28} className="h-7 w-7 object-contain" />
          </Link>
        </div>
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
          <div id="topbar-page-header" className="flex-1 flex items-center justify-between gap-3 min-w-0 max-lg:order-last max-lg:basis-full max-lg:flex-none max-lg:overflow-x-auto max-lg:px-3 max-lg:pb-2 max-lg:[&>*]:min-w-max max-md:order-none max-md:basis-0 max-md:flex-1 max-md:min-w-0 max-md:overflow-hidden max-md:px-1 max-md:pb-0 max-md:[&>*]:min-w-0 scrollbar-hide" />
          <div className="flex items-center gap-2.5 shrink-0 max-lg:ml-auto max-lg:h-12 max-lg:pr-2 max-md:ml-0 max-md:h-[52px] max-md:gap-0.5 max-md:pr-0">
            <MobileHeaderSearch />
            <AIAssistantCapsule />
            <TopBarNotificationBell />
          </div>
        </div>
      </header>

      {/* ── Docked Collapsible / Expandable Sidebar + Main Content Layout ── */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        <MobileNavDrawer triggerRef={menuTriggerRef}>
          <Sidebar />
        </MobileNavDrawer>
        <main className="app-canvas flex-1 overflow-y-auto relative min-w-0 bg-canvas">
          <Outlet />
        </main>
      </div>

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

