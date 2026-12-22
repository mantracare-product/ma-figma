import React, { useState, useEffect, useRef, useMemo } from "react";
import { Outlet, NavLink, useNavigate, useLocation, useParams } from "react-router";
import {
  Calendar,
  Receipt,
  User,
  ChevronsUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  FileText,
  LogOut,
  Building2,
  Sparkles,
  ShieldCheck,
  FlaskConical,
  Menu,
  X,
  ClipboardList,
  Bot,
  MessageSquare,
  CheckSquare,
  BookOpen,
  QrCode,
} from "lucide-react";
import { toast } from "sonner";
import maLogo from "../../../imports/ma_logo-1.png";
import symbolLogo from "../../../imports/Ma-symbol-mark.png";
import { useClients, getStoredClients, saveStoredClients, Client, CLIENTS_STORE_EVENT, findClientsByPhone, findClientsAcrossAllOrgs } from "../../../lib/clientsStore";
import {
  useClientPortalSettings,
  DEFAULT_STARRED_FEATURES,
  ClientPortalFeaturesConfig,
} from "../../../lib/clientPortalSettingsStore";
import { updateProcessCallLogStage } from "../../../lib/processLogsStore";
import {
  getProcessesForPatientPortal,
  Process,
  PROCESS_STORE_EVENT,
} from "../../../lib/useProcessStore";
import { useOrganization } from "../../context/OrganizationContext";
import DevPatientSwitcherModal from "./components/DevPatientSwitcherModal";
import TopBarNotificationBell from "../../components/layout/TopBarNotificationBell";
import TaskNurturePopup from "../../components/tasks/TaskNurturePopup";
import { useCompanionChannels } from "../../../lib/companionWidgetStore";
import { COMPANION_LAUNCHER_ICONS } from "../../components/chats/CompanionChannelDrawer";

export const STAGE_ROUTES: Record<string, string> = {
  "Client Checked In": "/patient/book",
  "Book Appointment": "/patient/book",
  "Move to Pharmacy": "/patient/pharmacy",
  "Pay Bill": "/patient/bill",
  "Payment Done": "/patient/pay",
};

export default function PatientPortalLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { clientId: routeClientId } = useParams<{ clientId?: string }>();
  const { clients } = useClients();
  const { organizations, activeOrganization, setActiveOrganization } = useOrganization();
  const { settings: portalSettings } = useClientPortalSettings(activeOrganization?.id);
  const { defaultChannel: defaultCareBot } = useCompanionChannels();
  const [showWelcomeBubble, setShowWelcomeBubble] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);

  useEffect(() => {
    if (welcomeDismissed || !defaultCareBot?.welcomeMessage) {
      setShowWelcomeBubble(false);
      return;
    }
    const delayMap: Record<string, number> = {
      immediate: 0,
      "3s": 3000,
      "5s": 5000,
      "10s": 10000,
      "30s": 30000,
    };
    const ms = delayMap[defaultCareBot.autoWelcomeDelay || "immediate"] ?? 0;
    const timer = window.setTimeout(() => setShowWelcomeBubble(true), ms);
    return () => window.clearTimeout(timer);
  }, [defaultCareBot?.id, defaultCareBot?.welcomeMessage, defaultCareBot?.autoWelcomeDelay, welcomeDismissed]);

  // If on login or register screen, render without portal wrapper/sidebar
  const isAuthPage = location.pathname === "/patient/login" || location.pathname === "/patient/register";

  const [isDevSwitcherOpen, setIsDevSwitcherOpen] = useState(false);
  const [isNavDrawerOpen, setIsNavDrawerOpen] = useState(false);
  const [showOrgDropdown, setShowOrgDropdown] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const orgMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close drawer on page route navigation
  useEffect(() => {
    setIsNavDrawerOpen(false);
  }, [location.pathname]);

  // Close org dropdown or user menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (orgMenuRef.current && !orgMenuRef.current.contains(e.target as Node)) {
        setShowOrgDropdown(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    sessionStorage.removeItem("patient_portal_active_client_id");
    localStorage.removeItem("patient_portal_active_client_id");
    toast.success("Signed out successfully");
    navigate("/patient/login");
  };

  // Find active processes connected to Patient Portal
  const [portalProcesses, setPortalProcesses] = useState<Process[]>(() => getProcessesForPatientPortal());

  useEffect(() => {
    const handleProcesses = () => {
      setPortalProcesses(getProcessesForPatientPortal());
    };
    window.addEventListener(PROCESS_STORE_EVENT, handleProcesses);
    window.addEventListener("storage", handleProcesses);
    return () => {
      window.removeEventListener(PROCESS_STORE_EVENT, handleProcesses);
      window.removeEventListener("storage", handleProcesses);
    };
  }, []);

  // Selected patient state (persisted in sessionStorage)
  const [selectedClientId, setSelectedClientId] = useState<string>(() => {
    if (routeClientId) return routeClientId;
    const pathParts = window.location.pathname.split("/patient/");
    const firstSegment = pathParts[1]?.split("/")[0]?.toLowerCase();
    const reservedRoutes = ["login", "register", "book", "tasks", "documents", "forms", "pharmacy", "bill", "pay", "status", "profile", "checkin", "messages", "care-bot", "bot"];
    if (firstSegment && !reservedRoutes.includes(firstSegment)) {
      return pathParts[1];
    }
    const params = new URLSearchParams(window.location.search);
    const paramId = params.get("clientId") || params.get("id");
    if (paramId) return paramId;
    return sessionStorage.getItem("patient_portal_active_client_id") || localStorage.getItem("patient_portal_active_client_id") || "CL-001";
  });

  // Watch URL params / path for client ID
  useEffect(() => {
    if (routeClientId && routeClientId !== selectedClientId) {
      setSelectedClientId(routeClientId);
      sessionStorage.setItem("patient_portal_active_client_id", routeClientId);
      localStorage.setItem("patient_portal_active_client_id", routeClientId);
    } else {
      const pathParts = location.pathname.split("/patient/");
      const firstSegment = pathParts[1]?.split("/")[0]?.toLowerCase();
      const reservedRoutes = ["login", "register", "book", "tasks", "documents", "forms", "pharmacy", "bill", "pay", "status", "profile", "checkin", "messages", "care-bot", "bot"];
      if (firstSegment && !reservedRoutes.includes(firstSegment)) {
        if (pathParts[1] !== selectedClientId) {
          setSelectedClientId(pathParts[1]);
          sessionStorage.setItem("patient_portal_active_client_id", pathParts[1]);
        }
      }
    }
    const params = new URLSearchParams(location.search);
    const paramId = params.get("clientId") || params.get("id");
    if (paramId && paramId !== selectedClientId) {
      setSelectedClientId(paramId);
      sessionStorage.setItem("patient_portal_active_client_id", paramId);
    }
  }, [routeClientId, location.pathname, location.search, selectedClientId]);

  // Listen for patient_portal_client_changed events (fired when user registers or switches patient)
  useEffect(() => {
    const handlePortalClientChange = (e?: any) => {
      const targetId = e?.detail || sessionStorage.getItem("patient_portal_active_client_id") || localStorage.getItem("patient_portal_active_client_id");
      if (targetId) {
        setSelectedClientId(targetId);
      }
    };
    window.addEventListener("patient_portal_client_changed", handlePortalClientChange);
    window.addEventListener("storage", handlePortalClientChange);
    return () => {
      window.removeEventListener("patient_portal_client_changed", handlePortalClientChange);
      window.removeEventListener("storage", handlePortalClientChange);
    };
  }, []);

  const normalizedSelectedId = (selectedClientId || "").trim().toLowerCase().replace(/^#/, "");

  const activeClient: Client =
    clients.find((c) => {
      const cId = (c.id || "").trim().toLowerCase().replace(/^#/, "");
      return cId === normalizedSelectedId;
    }) ||
    clients[0] || {
      id: "CL-001",
      name: "Sarah Johnson",
      email: "sarah.j@example.com",
      phone: "+1 (555) 123-4567",
      country: "US",
      countryCode: "+1",
      countryFlag: "🇺🇸",
      processes: ["Patient Encounter"],
      stage: "Client Checked In",
      responsible: "Dr. John Smith",
      lastContact: new Date().toISOString().split("T")[0],
      status: "Active",
    };

  const handleSelectClient = (id: string) => {
    setSelectedClientId(id);
    sessionStorage.setItem("patient_portal_active_client_id", id);
    localStorage.setItem("patient_portal_active_client_id", id);
    window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: id }));
    navigate(`/patient/${id}`);
  };

  const activeProcess = portalProcesses.find(
    (p) =>
      Boolean(p.connectedToPatientPortal) &&
      activeClient?.processes?.some((pNameOrId) => pNameOrId === p.name || pNameOrId === p.id)
  );

  const stages = activeProcess?.stages || [];
  const currentStageName = activeClient?.stage;
  const currentStageIndex = currentStageName
    ? stages.findIndex(
      (s) =>
        s.name.toLowerCase() === currentStageName.toLowerCase() ||
        s.id.toLowerCase() === currentStageName.toLowerCase()
    )
    : -1;
  const activeIdx = currentStageIndex >= 0 ? currentStageIndex : -1;

  const outletContext = useMemo(() => ({
    activeClient,
    activeProcess,
    currentStageName,
    currentStageIndex: activeIdx,
    stages,
    onStageChange: (newStageName: string) => {
      if (!activeClient) return;
      const procName = activeProcess?.name || "Patient Encounter";
      const cid = String(activeClient.id);
      const all = getStoredClients();
      const updated = all.map((c) =>
        c.id === activeClient.id
          ? {
            ...c,
            stage: newStageName,
            lastUpdatedProcess: procName,
            processStagesMap: { ...(c.processStagesMap || {}), [procName]: newStageName },
            processes: Array.from(new Set([procName, ...(c.processes || [])])),
          }
          : c
      );
      saveStoredClients(updated);
      updateProcessCallLogStage(cid, procName, newStageName);
      window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: cid }));
    },
  }), [activeClient, activeProcess, currentStageName, activeIdx, stages]);

  const linkedProfiles = useMemo(
    () => findClientsByPhone(clients, activeClient?.phone),
    [clients, activeClient?.phone]
  );

  const clientOrgs = useMemo(() => {
    const query = activeClient?.phone || activeClient?.email || activeClient?.id || "";
    const matches = query ? findClientsAcrossAllOrgs(organizations, query) : [];
    const orgIds = new Set<string>();
    if (activeOrganization?.id) orgIds.add(activeOrganization.id);
    for (const m of matches) {
      orgIds.add(m.orgId);
    }
    const filtered = organizations.filter((o) => orgIds.has(o.id));
    if (filtered.length > 0) return filtered;
    return activeOrganization ? [activeOrganization] : organizations.slice(0, 1);
  }, [organizations, activeOrganization, activeClient?.phone, activeClient?.email, activeClient?.id]);

  // If on login or register screen, render without portal wrapper/sidebar
  if (isAuthPage) {
    return <Outlet context={outletContext} />;
  }

  const overviewPath = activeClient?.id ? `/patient/${activeClient.id}` : "/patient";

  const handleSwitchProfile = (profile: Client) => {
    setSelectedClientId(profile.id);
    sessionStorage.setItem("patient_portal_active_client_id", profile.id);
    localStorage.setItem("patient_portal_active_client_id", profile.id);
    window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: profile.id }));
    setShowUserMenu(false);
    toast.success(`Switched profile to ${profile.name}`);
    navigate(`/patient/${encodeURIComponent(profile.id)}`);
  };

  const navItems = [
    ...(portalSettings.features.checkIn ? [{ to: overviewPath, label: "Today", icon: LayoutDashboard, exact: true }] : []),
    ...(portalSettings.features.appointments ? [{ to: "/patient/book", label: "Visits", icon: Calendar }] : []),
    ...(portalSettings.features.tasks ? [{ to: "/patient/tasks", label: "Tasks", icon: CheckSquare }] : []),
    ...(portalSettings.features.documents ? [{ to: "/patient/documents", label: "Documents", icon: FileText }] : []),
    ...(portalSettings.features.forms ? [{ to: "/patient/forms", label: "Forms", icon: ClipboardList }] : []),
    ...(portalSettings.features.billing ? [{ to: "/patient/bill", label: "Billing", icon: Receipt }] : []),
    ...(portalSettings.features.resources ? [{ to: "/patient/resources", label: "Resources", icon: BookOpen }] : []),
    { to: "/patient/scan-qr", label: "Scan QR", icon: QrCode },
    ...(portalSettings.features.messages ? [{ to: "/patient/messages", label: "Messages", icon: MessageSquare }] : []),
  ];

  const clientInitials = (activeClient.name || "Patient")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const starredKeys = portalSettings.starredFeatures ?? DEFAULT_STARRED_FEATURES;
  const featureNavMap: Partial<
    Record<
      keyof ClientPortalFeaturesConfig,
      { to?: string; label: string; icon: React.ComponentType<{ className?: string }>; exact?: boolean }
    >
  > = {
    checkIn: { to: overviewPath, label: "Today", icon: LayoutDashboard, exact: true },
    appointments: { to: "/patient/book", label: "Visits", icon: Calendar },
    tasks: { to: "/patient/tasks", label: "Tasks", icon: CheckSquare },
    documents: { to: "/patient/documents", label: "Documents", icon: FileText },
    forms: { to: "/patient/forms", label: "Forms", icon: ClipboardList },
    billing: { to: "/patient/bill", label: "Billing", icon: Receipt },
    resources: { to: "/patient/resources", label: "Resources", icon: BookOpen },
    messages: { to: "/patient/messages", label: "Messages", icon: MessageSquare },
    careBot: { label: "AI", icon: Bot },
  };

  const starredBottomItems = starredKeys
    .filter((k) => Boolean(portalSettings.features[k]) && Boolean(featureNavMap[k]))
    .map((k) => ({ key: k, ...featureNavMap[k]! }));

  const leftBottomItems = starredBottomItems.slice(0, Math.ceil(starredBottomItems.length / 2));
  const rightBottomItems = starredBottomItems.slice(Math.ceil(starredBottomItems.length / 2));

  const renderBottomBarItem = (item: {
    key: keyof ClientPortalFeaturesConfig;
    to?: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    exact?: boolean;
  }) => {
    const Icon = item.icon;
    if (!item.to) {
      return (
        <button
          key={item.key}
          type="button"
          onClick={() => setShowWelcomeBubble(true)}
          className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold text-fg-muted hover:text-fg bg-transparent border-0 cursor-pointer"
        >
          <Icon className="w-4 h-4" />
          <span>{item.label}</span>
        </button>
      );
    }
    return (
      <NavLink
        key={item.key}
        to={item.to}
        end={item.exact}
        className={({ isActive }) =>
          `flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold no-underline transition-colors ${
            isActive ? "text-brand-fg" : "text-fg-muted hover:text-fg"
          }`
        }
      >
        <Icon className="w-4 h-4" />
        <span>{item.label}</span>
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen h-screen flex flex-col overflow-hidden bg-surface-subtle text-fg font-sans antialiased selection:bg-accent-indigo-100 selection:text-primary-fg-700-alt">
      {/* ── Slide-Out Navigation Drawer on Right Side (Both Web and Mobile) ── */}
      {isNavDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-emphasis/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
            onClick={() => setIsNavDrawerOpen(false)}
          />

          {/* Drawer Panel (Right Side) with Floating Outside Close Capsule */}
          <div className="relative flex h-full z-10 animate-in slide-in-from-right duration-250 ease-out select-none">
            <div className="absolute top-5 right-full z-20">
              <button
                type="button"
                onClick={() => setIsNavDrawerOpen(false)}
                className="w-10 h-10 rounded-l-full rounded-r-none bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis shadow-lg flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close navigation"
                title="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-72 sm:w-80 bg-surface h-full shadow-2xl border-l border-line flex flex-col">
              {/* Drawer Header */}
              <div className="h-16 px-4 flex items-center justify-between border-b border-line-subtle shrink-0">
                <NavLink
                  to={overviewPath}
                  onClick={() => setIsNavDrawerOpen(false)}
                  className="flex items-center"
                >
                  <img src={maLogo} alt="MantraAssist" className="h-6 w-auto object-contain" />
                </NavLink>
              </div>

            {/* Clinic Switcher / Organization Badge */}
            <div className="p-3" ref={orgMenuRef}>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    if (clientOrgs.length > 1) setShowOrgDropdown(!showOrgDropdown);
                  }}
                  className={`w-full flex items-center justify-between rounded-2xl p-2.5 bg-surface-subtle/80 border border-line/70 transition-all ${
                    clientOrgs.length > 1 ? "hover:bg-surface-muted/90 cursor-pointer" : "cursor-default"
                  }`}
                  title={activeOrganization?.name || "Demo Mantra Care"}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-emphasis text-fg-on-emphasis flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                      {activeOrganization?.name ? activeOrganization.name.charAt(0).toUpperCase() : "M"}
                    </div>
                    <div className="flex flex-col text-left min-w-0">
                      <span className="text-[9px] text-fg-subtle font-bold uppercase tracking-wider leading-none">
                        Clinic
                      </span>
                      <span className="text-xs font-bold text-fg truncate mt-0.5">
                        {activeOrganization?.name || "Demo Mantra Care"}
                      </span>
                    </div>
                  </div>
                  {clientOrgs.length > 1 && <ChevronsUpDown className="w-3.5 h-3.5 text-fg-subtle shrink-0" />}
                </button>

                {/* Org Switcher Menu (shows ONLY organizations this client belongs to) */}
                {showOrgDropdown && clientOrgs.length > 1 && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-surface/95 backdrop-blur-xl border border-line rounded-2xl shadow-xl p-1.5 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle px-2 py-1">
                      Switch Clinic
                    </p>
                    {clientOrgs.map((org) => {
                      const isCurrent = activeOrganization?.id === org.id;
                      return (
                        <button
                          key={org.id}
                          type="button"
                          onClick={() => {
                            setActiveOrganization(org);
                            setShowOrgDropdown(false);
                            const query = activeClient?.phone || activeClient?.email || activeClient?.id || "";
                            const orgMatches = findClientsAcrossAllOrgs([org], query);
                            const activeName = (activeClient?.name || "").trim().toLowerCase();
                            const activeEmail = (activeClient?.email || "").trim().toLowerCase();
                            const exactMatch =
                              orgMatches.find(
                                (m) =>
                                  (activeEmail && (m.client.email || "").trim().toLowerCase() === activeEmail) ||
                                  (activeName && (m.client.name || "").trim().toLowerCase() === activeName)
                              ) || orgMatches[0];
                            if (exactMatch?.client) {
                              const nextClient = exactMatch.client;
                              setSelectedClientId(nextClient.id);
                              sessionStorage.setItem("patient_portal_active_client_id", nextClient.id);
                              localStorage.setItem("patient_portal_active_client_id", nextClient.id);
                              window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: nextClient.id }));
                              navigate(`/patient/${encodeURIComponent(nextClient.id)}`);
                            }
                          }}
                          className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${isCurrent ? "bg-primary-50 text-primary-fg-700" : "text-fg-secondary hover:bg-surface-subtle"
                            }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <div className="w-5 h-5 rounded-lg bg-emphasis text-fg-on-emphasis flex items-center justify-center text-[10px] font-bold">
                              {org.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="truncate">{org.name}</span>
                          </div>
                          {isCurrent && <Check className="w-3.5 h-3.5 text-primary-fg-600" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Screen Switcher Navigation Links */}
            <div className="flex-1 overflow-y-auto py-2 px-3 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle px-3 py-1">
                Navigation
              </p>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.exact}
                    onClick={() => setIsNavDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all ${isActive
                        ? "bg-primary-600 text-fg-on-emphasis shadow-sm shadow-primary-500/25"
                        : "text-fg-tertiary hover:text-fg hover:bg-surface-muted/80"
                      }`
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>
                  </NavLink>
                );
              })}

            </div>

            {/* Drawer Bottom Profile & Dev Switcher Footer */}
            <div className="p-3 border-t border-line-subtle bg-surface relative space-y-2" ref={userMenuRef}>
              {/* Dev Switcher Pill */}
              <button
                type="button"
                onClick={() => {
                  setIsNavDrawerOpen(false);
                  setIsDevSwitcherOpen(true);
                }}
                className="w-full py-2 px-2.5 rounded-xl border border-dashed border-warning-200 bg-warning-50/70 hover:bg-warning-100/80 text-warning-fg-800 text-[11px] font-bold flex items-center justify-between transition-colors cursor-pointer"
                title="Fast switch patient profile (Dev tool)"
              >
                <div className="flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5 text-warning-fg-600 shrink-0" />
                  <span>Switch Patient</span>
                </div>
                <span className="text-[9px] uppercase tracking-wider font-mono bg-warning-200/80 px-1.5 py-0.2 rounded-md">
                  Dev
                </span>
              </button>

              {/* User Upward Dropdown */}
              {showUserMenu && (
                <div className="absolute bottom-full left-3 right-3 mb-2 bg-surface/95 backdrop-blur-xl border border-line rounded-2xl shadow-xl p-1.5 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      setIsNavDrawerOpen(false);
                      navigate("/patient/profile");
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fg-secondary hover:text-fg hover:bg-surface-muted transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-fg-muted" />
                    <span>Profile Settings</span>
                  </button>

                  <div className="border-t border-line-subtle pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        setIsNavDrawerOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-danger-fg-600 hover:bg-danger-50 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-danger-fg-500" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Patient Card Trigger */}
              <button
                type="button"
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="w-full flex items-center justify-between p-2 rounded-2xl hover:bg-surface-muted/80 transition-all cursor-pointer group"
                aria-label="Patient user menu"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-emphasis text-fg-on-emphasis flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                    {clientInitials}
                  </div>
                  <div className="flex flex-col text-left min-w-0">
                    <span className="text-xs font-bold text-fg truncate">
                      {activeClient.name}
                    </span>
                    <span className="text-[10px] text-fg-subtle font-mono truncate">
                      #{activeClient.id}
                    </span>
                  </div>
                </div>
                <ChevronsUpDown className="w-3.5 h-3.5 text-fg-subtle group-hover:text-fg-tertiary shrink-0" />
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Viewport Area ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Top Header */}
        <header className="h-16 bg-surface/90 backdrop-blur-md border-b border-line/80 flex items-center justify-between px-4 sm:px-6 lg:px-8 shrink-0 z-20">
          <div className="flex items-center gap-3">
            {/* Brand Logo */}
            <NavLink to={overviewPath} className="flex items-center">
              {/* Desktop & Tablet: Full logo */}
              <img
                src={maLogo}
                alt="MantraAssist"
                className="h-6 w-auto object-contain hidden md:block"
              />
              {/* Mobile: Symbol mark */}
              <img
                src={symbolLogo}
                alt="MantraAssist"
                className="h-7 w-auto object-contain block md:hidden"
              />
            </NavLink>
          </div>

          {/* Right Header items */}
          <div className="flex items-center gap-2.5">
            {/* In-App Notifications Bell */}
            <TopBarNotificationBell />

            {/* Profile Level Dropdown (Account Switcher + View Profile + Sign Out) */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setShowUserMenu((prev) => !prev)}
                className={`flex items-center gap-2 p-1 pl-2.5 rounded-full transition-all cursor-pointer ${
                  location.pathname === "/patient/profile" || showUserMenu
                    ? "bg-primary-100 text-primary-fg-900 ring-2 ring-primary-500/20"
                    : "bg-surface-muted hover:bg-surface-strong/80 text-fg-secondary"
                }`}
                title={`${activeClient.name} - Account & Profile`}
                aria-label="Account Menu"
              >
                <span className="hidden sm:inline text-xs font-bold pr-0.5 truncate max-w-[120px]">
                  {activeClient.name.split(" ")[0]}
                </span>
                <div className="w-7 h-7 rounded-full bg-emphasis text-fg-on-emphasis flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                  {clientInitials}
                </div>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-surface border border-line shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3.5 py-2 border-b border-line-subtle">
                    <div className="text-xs font-bold text-fg truncate">{activeClient.name}</div>
                    <div className="text-[11px] text-fg-muted truncate">
                      {activeClient.phone || activeClient.email || activeClient.id}
                    </div>
                  </div>

                  {linkedProfiles.length > 1 && (
                    <div className="py-1 border-b border-line-subtle">
                      <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                        Switch Account ({linkedProfiles.length})
                      </div>
                      {linkedProfiles.map((prof) => {
                        const isCurrent = prof.id === activeClient.id;
                        const rel = (prof as any).primaryPhoneRelation;
                        return (
                          <button
                            key={prof.id}
                            type="button"
                            onClick={() => handleSwitchProfile(prof)}
                            className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 text-xs hover:bg-surface-muted cursor-pointer ${
                              isCurrent ? "bg-primary-50/40 font-bold text-primary-700" : "text-fg"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-6 h-6 rounded-full bg-surface-strong text-fg font-bold text-[10px] flex items-center justify-center shrink-0">
                                {prof.name.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="truncate">{prof.name}</div>
                                {rel && <div className="text-[10px] text-fg-muted">{rel}</div>}
                              </div>
                            </div>
                            {isCurrent && <Check className="w-3.5 h-3.5 text-primary-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        navigate("/patient/profile");
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-xs font-medium text-fg hover:bg-surface-muted cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5 text-fg-muted" />
                      <span>View Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        handleLogout();
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right-Side Hamburger Button */}
            <button
              type="button"
              onClick={() => setIsNavDrawerOpen(true)}
              className="p-2 rounded-xl text-fg-secondary hover:text-fg-max hover:bg-surface-muted transition-colors cursor-pointer"
              aria-label="Open navigation menu"
              title="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* ── Main Scrollable Viewport ── */}
        <main
          className={`flex-1 ${location.pathname.includes("messages") || location.pathname.includes("care-bot") || location.pathname.includes("/bot")
              ? "overflow-hidden bg-surface-subtle flex flex-col max-md:pb-16"
              : "overflow-y-auto bg-surface-subtle p-4 sm:p-6 lg:p-8 pb-24 md:pb-12"
            }`}
        >
          <div
            className={
              location.pathname.includes("messages") || location.pathname.includes("care-bot") || location.pathname.includes("/bot")
                ? "w-full h-full flex flex-col min-h-0"
                : "max-w-4xl mx-auto w-full"
            }
          >
            <Outlet context={outletContext} />
          </div>
        </main>
      </div>

      {/* Floating Care Bot Launcher Button & Welcome Bubble (hides when on care-bot or messages) */}
      {!location.pathname.includes("care-bot") && !location.pathname.includes("bot") && !location.pathname.includes("messages") && (() => {
        const pos = defaultCareBot?.position || "bottom-right";
        const isTop = pos.startsWith("top");
        const isLeft = pos.endsWith("left");
        const isCenter = pos.endsWith("center");
        const posClass = isLeft
          ? "left-5 sm:left-6"
          : isCenter
          ? "left-1/2 -translate-x-1/2"
          : "right-5 sm:right-6";
        const containerStyle: React.CSSProperties = isTop
          ? { top: "5rem" }
          : { bottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" };
        const LauncherIcon =
          COMPANION_LAUNCHER_ICONS.find((i) => i.id === defaultCareBot?.launcherIcon)?.Icon || Bot;
        const botName = defaultCareBot?.name || "Help Desk Counselor";
        const initials = botName
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || "")
          .join("") || "HD";

        return (
          <div
            className={`fixed ${posClass} z-40 flex ${isLeft ? "flex-row-reverse" : "flex-row"} items-center gap-3 ${!isTop ? "max-md:!bottom-20" : ""}`}
            style={containerStyle}
          >
            {/* Welcome Message Bubble */}
            {showWelcomeBubble && !welcomeDismissed && defaultCareBot?.welcomeMessage && (
              <div className="relative max-w-[280px] bg-surface border border-line rounded-2xl shadow-xl p-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setWelcomeDismissed(true);
                  }}
                  className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-surface border border-line shadow-xs flex items-center justify-center text-fg-muted hover:text-fg cursor-pointer"
                  aria-label="Dismiss welcome message"
                >
                  <X className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/patient/care-bot")}
                  className="flex items-start gap-2.5 text-left w-full cursor-pointer"
                >
                  <div
                    className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-[11px] font-bold text-fg-on-emphasis shrink-0 border border-line/60"
                    style={{
                      backgroundColor: defaultCareBot?.avatarUrl
                        ? "#ffffff"
                        : defaultCareBot?.themeColor || "#1456f0",
                    }}
                  >
                    {defaultCareBot?.avatarUrl ? (
                      <img
                        src={defaultCareBot.avatarUrl}
                        alt={botName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{initials}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-fg truncate">
                      {botName}
                    </p>
                    <p className="text-xs text-fg-secondary leading-snug line-clamp-3 mt-0.5">
                      {defaultCareBot.welcomeMessage}
                    </p>
                  </div>
                </button>
              </div>
            )}

            {/* Launcher Button (always shows LauncherIcon, never bot avatar) */}
            <button
              type="button"
              onClick={() => navigate("/patient/care-bot")}
              className="w-12 h-12 rounded-full bg-primary-600 text-fg-on-emphasis shadow-lg flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
              style={{
                backgroundColor: defaultCareBot?.themeColor || undefined,
              }}
              title={`Open ${botName}`}
              aria-label={`Open ${botName}`}
            >
              <LauncherIcon className="w-5 h-5" />
            </button>
          </div>
        );
      })()}

      {/* Dev Patient Switcher Modal */}
      <DevPatientSwitcherModal
        isOpen={isDevSwitcherOpen}
        onClose={() => setIsDevSwitcherOpen(false)}
        onSelectPatient={(id) => handleSelectClient(id)}
        activePatientId={activeClient.id}
      />

      {/* Mobile Bottom Footer Navigation with Centered Scan QR */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line px-2 py-1.5 flex items-center justify-around"
        style={{ paddingBottom: "calc(0.375rem + env(safe-area-inset-bottom, 0px))" }}
      >
        {leftBottomItems.map(renderBottomBarItem)}

        {/* Centered Prominent Scan QR Action (always shown by default) */}
        <NavLink
          to="/patient/scan-qr"
          className="flex flex-col items-center -mt-4 no-underline"
          aria-label="Scan QR"
        >
          <div className="w-12 h-12 rounded-full bg-emphasis text-fg-on-emphasis shadow-lg border-4 border-surface flex items-center justify-center">
            <QrCode className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold text-fg mt-0.5">Scan QR</span>
        </NavLink>

        {rightBottomItems.map(renderBottomBarItem)}

        <button
          type="button"
          onClick={() => setIsNavDrawerOpen(true)}
          className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold text-fg-muted hover:text-fg bg-transparent border-0 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {/* Feature Nurture Entry Popup */}
      <TaskNurturePopup
        userId={activeClient.id}
        userName={activeClient.name}
        surface="portal"
        baseRoute="/patient/tasks"
      />
    </div>
  );
}
