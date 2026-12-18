/**
 * AdminLayout.tsx
 * Path: src/app/components/layout/AdminLayout.tsx
 *
 * Dedicated Admin Portal Layout:
 * - Full-width layout with fixed compact top header (h-12).
 * - Hamburger button in top bar toggles the side drawer below the topbar.
 * - Side drawer slides in from the left underneath the header, keeping the top bar visible.
 * - Main content area enjoys 100% full viewport width.
 */

import React, { useState, useEffect, useMemo } from "react";
import { Outlet, Link, useLocation } from "react-router";
import AdminSidebar from "./AdminSidebar";
import logo from "../../../imports/ma_logo.png";
import { Menu, X } from "lucide-react";
import TeamMemberDrawer, { OPEN_USER_PROFILE_DRAWER_EVENT } from "../TeamMemberDrawer";
import TaskNurturePopup from "../tasks/TaskNurturePopup";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { HowItWorksModal } from "../help/HowItWorksModal";
import { OPEN_HOW_IT_WORKS_EVENT } from "./PageHeader";
import MobileHeaderSearch from "./mobile/MobileHeaderSearch";

export default function AdminLayout() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const { resolvedTheme } = useTheme();
  const location = useLocation();
  const { user } = useAuth();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [globalHelpInfo, setGlobalHelpInfo] = useState<{ isOpen: boolean; title: string; subtitle?: string }>({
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
      setGlobalHelpInfo({
        isOpen: true,
        title: detail.title ? `How ${detail.title} Works` : "How It Works",
        subtitle: detail.subtitle || "Learn how this section of MantraAssist works and how to get the most out of your clinical automation workflow.",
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
      id: "current-admin-user",
      name: user?.name || "Admin User",
      email: user?.email || "admin@mantra.care",
      role: user?.role || "SystemAdmin",
      department: "Administration",
      phone: "+1 (555) 019-2834",
      status: true,
      canBookAppointments: true,
    };
  }, [user]);

  // Close drawer on page route navigation
  useEffect(() => {
    setIsDrawerOpen(false);
  }, [location.pathname]);

  // Close drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="app-shell h-screen max-lg:h-dvh flex flex-col overflow-hidden bg-canvas font-sans antialiased text-fg-display">
      {/* ── Fixed Full-Width Compact Top Header (Stays on top) ── */}
      <header className="app-header h-12 max-lg:h-auto max-lg:flex-wrap max-md:h-[52px] max-md:flex-nowrap max-md:overflow-x-clip max-md:bg-transparent max-md:border-b-0 max-md:pl-[max(6px,env(safe-area-inset-left))] max-md:pr-[max(6px,env(safe-area-inset-right))] bg-surface border-b border-line-alt/90 flex items-center shrink-0 z-40 select-none relative max-lg:pl-[env(safe-area-inset-left)] max-lg:pr-[env(safe-area-inset-right)]">
        {/* Left Area: Hamburger Menu Trigger + Brand Logo (Aligned with drawer partition: w-64 / 256px) */}
        <div className="h-full max-lg:h-12 max-md:h-[52px] w-64 min-w-[256px] max-w-[256px] max-lg:w-auto max-lg:min-w-0 max-lg:max-w-none max-lg:border-r-0 px-4 max-lg:px-3 max-md:p-0 flex items-center gap-3 shrink-0 border-r border-line-alt/90">
          <button
            type="button"
            onClick={() => setIsDrawerOpen((prev) => !prev)}
            className={`p-1.5 -ml-1 max-md:m-0 max-md:h-11 max-md:w-11 max-md:p-0 rounded-xl transition-colors cursor-pointer flex items-center justify-center group ${
              isDrawerOpen
                ? "bg-primary-50 text-primary-fg-600"
                : "text-fg-tertiary-alt hover:text-fg-alt hover:bg-surface-muted-alt"
            }`}
            aria-label={isDrawerOpen ? "Close navigation menu" : "Open navigation menu"}
            title={isDrawerOpen ? "Close navigation menu" : "Open navigation menu"}
          >
            {isDrawerOpen ? (
              <X className="w-5 h-5 text-fg-secondary-alt" />
            ) : (
              <Menu className="w-5 h-5 text-fg-secondary-alt group-hover:scale-105 transition-transform" />
            )}
          </button>

          <Link to="/admin/workflows" className="flex items-center shrink-0 max-md:hidden">
            <img
              src={resolvedTheme === "dark" ? "/images/logo-white.svg" : logo}
              alt="MantraAssist"
              className="h-6 w-auto max-w-[140px] object-contain"
            />
          </Link>
        </div>

        {/* Top Bar Page Header Slot */}
        <div className="flex-1 h-full px-3 sm:px-10 flex items-center justify-between gap-3 min-w-0 max-lg:contents">
          <div id="topbar-page-header" className="flex-1 flex items-center justify-between gap-3 min-w-0 max-lg:basis-full max-lg:flex-none max-lg:overflow-x-auto max-lg:px-3 max-lg:pb-2 max-lg:[&>*]:min-w-max max-md:order-none max-md:basis-0 max-md:flex-1 max-md:min-w-0 max-md:overflow-hidden max-md:px-1 max-md:pb-0 max-md:[&>*]:min-w-0 scrollbar-hide" />
        </div>
        <MobileHeaderSearch />
      </header>

      {/* ── Main Content Area + Below-Topbar Slide Drawer ── */}
      <div className="flex-1 flex overflow-hidden min-h-0 relative">
        {/* Slide-Out Side Drawer (Positioned below the h-12 topbar) */}
        {isDrawerOpen && (
          <div className="fixed top-12 max-md:top-[52px] inset-x-0 bottom-0 z-35 flex">
            {/* Backdrop overlay below topbar */}
            <div
              className="fixed top-12 max-md:top-[52px] inset-x-0 bottom-0 bg-emphasis/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
              onClick={() => setIsDrawerOpen(false)}
            />

            {/* Slide Drawer Panel (Anchored to top-12, exactly below the header) */}
            <div className="fixed top-12 max-md:top-[52px] bottom-0 left-0 z-35 w-64 min-w-[256px] max-w-[256px] bg-surface shadow-2xl border-r border-line-alt/90 flex flex-col select-none animate-in slide-in-from-left duration-250 ease-out">
              <AdminSidebar onClose={() => setIsDrawerOpen(false)} />
            </div>
          </div>
        )}

        {/* Main Content Area (100% full width) */}
        <main className="app-canvas w-full flex-1 overflow-y-auto relative min-w-0 bg-canvas">
          <Outlet />
        </main>
      </div>

      {/* Shared User Profile Drawer */}
      <TeamMemberDrawer
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        member={profileMember}
      />

      {/* Feature Nurture Entry Popup (for admin audience) */}
      <TaskNurturePopup
        userId={String((user as any)?.id || user?.email || "admin-1")}
        userName={user?.name || "Platform Administrator"}
        surface="admin"
        baseRoute="/admin/tasks"
      />

      {/* Global How It Works Modal Fallback */}
      <HowItWorksModal
        isOpen={globalHelpInfo.isOpen}
        onClose={() => setGlobalHelpInfo((prev) => ({ ...prev, isOpen: false }))}
        title={globalHelpInfo.title}
        summary={globalHelpInfo.subtitle || "Learn how this section of MantraAssist works and how to get the most out of your clinical automation workflow."}
        bullets={[
          "View real-time clinical and administrative data synchronized across all devices",
          "Automate recurring communications, appointments, and pipeline handoffs",
          "Collaborate with your team using AI-assisted clinical documentation and note generation",
          "Customize visibility, field requirements, and departmental workflows in settings",
        ]}
      />
    </div>
  );
}
