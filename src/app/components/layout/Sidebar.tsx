/**
 * Sidebar.tsx
 * Path: src/app/components/layout/Sidebar.tsx
 *
 * Client Portal Sidebar navigation:
 * - Docked inline navigation (collapsible & expandable).
 * - Collapsed state: icon-only view (w-[68px]) with hover tooltips portaled to document.body (relative to page, z-index 999999).
 * - Expanded state: full view (w-64) with organization switcher, accordion categories, and user footer.
 * - Flat SETTINGS hierarchy: all 9 settings pages listed directly under single SETTINGS heading.
 */

import { OPEN_APPEARANCE_EVENT } from "../../../theme/events";
import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router";
import { Palette,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  ChevronsUpDown,
  Check,
  Plus,
  Pencil,
  Trash2,
  X,
  User,
  SlidersHorizontal,
  LogOut,
  LayoutDashboard,
  Users,
  Calendar,
  Phone,
  MessageCircle,
  Stethoscope,
  RefreshCw,
  FileText,
  Database,
  Receipt,
  ShieldCheck,
  Package,
  BarChart3,
  Building2,
  UserCog,
  CreditCard,
  Volume2,
  Hash,
  Layers,
  Link as LinkIcon,
  ScrollText,
  Star,
  Eye,
  EyeOff,
  RotateCcw,
  GripVertical,
  Settings,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useOrganization } from "../../context/OrganizationContext";
import { useSidebar } from "../../context/SidebarContext";
import { useIsDesktopNav } from "../../../hooks/useMediaQuery";
import { useSidebarMenu, doesProcOrWfMatch } from "../../context/SidebarMenuContext";
import { getSidebarIcon } from "./ConfigureMenuModal";
import { ListOrdered } from "lucide-react";
import { useAbdm } from "../../../lib/abdm/useAbdm";
import AddToSidebarModal from "./AddToSidebarModal";
import { getWorkspaceFeatureGate, FeatureGateResult } from "../../../lib/featureGating";
import UpgradeFeatureDrawer from "../billing/UpgradeFeatureDrawer";
import ChooseLayoutControl from "../common/ChooseLayoutControl";
import { isOrgAdminRole, resolveEffectiveLayout, saveUserLayoutPreference } from "../../../lib/layoutTemplatesStore";
import { toast } from "sonner";
import { OPEN_USER_PROFILE_DRAWER_EVENT } from "../TeamMemberDrawer";

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
  badge?: string;
  isFeatured?: boolean;
  linkType?: "internal" | "external";
  url?: string;
}

interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

/**
 * Tooltip that renders via createPortal onto document.body
 * so it is positioned relative to the whole viewport and never clipped by sidebar overflow or page z-index.
 */
function SidebarPortalTooltip({
  text,
  badge,
  children,
}: {
  text: string;
  badge?: string;
  children: React.ReactNode;
}) {
  const [isVisible, setIsVisible] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);

  const showTooltip = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.top + rect.height / 2,
        left: rect.right + 10,
      });
      setIsVisible(true);
    }
  };

  const hideTooltip = () => {
    setIsVisible(false);
  };

  return (
    <div
      ref={triggerRef}
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
      className="relative flex items-center justify-center w-full"
    >
      {children}
      {isVisible &&
        createPortal(
          <div
            className="fixed -translate-y-1/2 px-2.5 py-1.5 bg-emphasis text-fg-on-emphasis text-[11px] font-medium rounded-lg shadow-2xl pointer-events-none flex items-center gap-1.5 border border-emphasis-muted/60 whitespace-nowrap animate-in fade-in zoom-in-95 duration-100"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              zIndex: 999999,
            }}
          >
            <span>{text}</span>
            {badge && (
              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-success-500/20 text-success-fg-400">
                {badge}
              </span>
            )}
            {/* Left arrow pointing towards icon */}
            <div className="absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-y-4 border-y-transparent border-r-4 border-r-emphasis" />
          </div>,
          document.body
        )}
    </div>
  );
}

/**
 * Collapsed Organization Avatar Button with Portaled Flyout Menu
 */
function CollapsedOrgSwitcher({
  activeOrganization,
  organizations,
  setActiveOrganization,
}: {
  activeOrganization: any;
  organizations: any[];
  setActiveOrganization: (org: any) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const toggleOpen = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.top,
        left: rect.right + 10,
      });
    }
    setIsOpen((v) => !v);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  return (
    <div className="p-3 flex justify-center">
      <SidebarPortalTooltip text={activeOrganization?.name || "Demo Mantra"}>
        <button
          ref={triggerRef}
          type="button"
          onClick={toggleOpen}
          className="w-10 h-10 rounded-xl bg-emphasis-soft-alt3 text-fg-on-emphasis flex items-center justify-center font-bold text-xs shadow-2xs hover:ring-2 hover:ring-brand/30 transition-all cursor-pointer"
        >
          {activeOrganization?.name ? activeOrganization.name.charAt(0).toUpperCase() : "D"}
        </button>
      </SidebarPortalTooltip>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed w-56 bg-surface/95 backdrop-blur-xl border border-line-alt/90 rounded-2xl shadow-2xl p-2 space-y-1 animate-in fade-in zoom-in-95 duration-150"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              zIndex: 999999,
            }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle-alt px-2.5 py-1">
              Organizations
            </p>
            {organizations.map((org) => {
              const isCurrent = activeOrganization?.id === org.id;
              return (
                <button
                  key={org.id}
                  onClick={() => {
                    setActiveOrganization(org);
                    setIsOpen(false);
                    toast.success(`Switched to ${org.name}`);
                  }}
                  className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${isCurrent
                      ? "bg-primary-50 text-brand-fg"
                      : "text-fg-secondary-alt hover:bg-surface-subtle"
                    }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <div className="w-5 h-5 rounded-md bg-emphasis-soft-alt3 text-fg-on-emphasis flex items-center justify-center text-[10px] font-bold">
                      {org.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="truncate">{org.name}</span>
                  </div>
                  {isCurrent && <Check className="w-3.5 h-3.5 text-brand-fg" />}
                </button>
              );
            })}
            <div className="border-t border-line-subtle-alt pt-1">
              <Link
                to="/settings/organization"
                onClick={() => setIsOpen(false)}
                className="w-full flex items-center gap-2 p-2 text-xs font-medium text-fg-tertiary-alt hover:text-brand-fg hover:bg-primary-50/50 rounded-xl transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Manage Organizations</span>
              </Link>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

/**
 * Collapsed User Avatar Button with Portaled Flyout Menu
 */
function CollapsedUserMenu({
  user,
  onSignOut,
  onNavigate,
  onOpenConfigure,
}: {
  user: any;
  onSignOut: () => void;
  onNavigate: (path: string) => void;
  onOpenConfigure: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ bottom: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const toggleOpen = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        bottom: window.innerHeight - rect.bottom,
        left: rect.right + 10,
      });
    }
    setIsOpen((v) => !v);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  return (
    <div className="shrink-0 p-3 border-t border-line-subtle-alt bg-canvas flex justify-center">
      <SidebarPortalTooltip text={user?.name || "Admin User"}>
        <button
          ref={triggerRef}
          type="button"
          onClick={toggleOpen}
          className="w-10 h-10 rounded-full bg-gradient-to-tr from-emphasis-soft-alt3 to-emphasis-muted-alt4 text-fg-on-emphasis flex items-center justify-center font-bold text-xs shadow-2xs hover:ring-2 hover:ring-brand/30 transition-all cursor-pointer"
        >
          {user?.name
            ? user.name
              .split(" ")
              .map((n: string) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()
            : "AU"}
        </button>
      </SidebarPortalTooltip>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed w-52 bg-surface/95 backdrop-blur-xl border border-line-alt/90 rounded-2xl shadow-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150"
            style={{
              bottom: `${coords.bottom}px`,
              left: `${coords.left}px`,
              zIndex: 999999,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                window.dispatchEvent(new CustomEvent(OPEN_USER_PROFILE_DRAWER_EVENT));
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fg-secondary-alt hover:text-brand-fg hover:bg-primary-50/60 transition-colors cursor-pointer"
            >
              <User className="w-4 h-4 text-fg-muted-alt" />
              <span>Profile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                window.dispatchEvent(new CustomEvent(OPEN_APPEARANCE_EVENT));
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fg-secondary-alt hover:text-brand-fg hover:bg-primary-50/60 transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4 text-fg-muted-alt" />
              <span>Appearance</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenConfigure();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fg-secondary-alt hover:text-fg-alt hover:bg-surface-muted-alt transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-fg-muted-alt" />
              <span>Configure menu</span>
            </button>

            <div className="border-t border-line-subtle-alt pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onSignOut();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-danger-fg-600 hover:bg-danger-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-danger-fg-500" />
                <span>Log out</span>
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { organizations, activeOrganization, setActiveOrganization } = useOrganization();
  const { collapsed: desktopCollapsed, setCollapsed } = useSidebar();
  // The drawer below lg is always full width; the icon-only rail is a desktop-only state.
  const isDesktopNav = useIsDesktopNav();
  const collapsed = desktopCollapsed && isDesktopNav;
  const {
    config,
    defaultStartPage,
    setDefaultStartPage,
    isConfiguring,
    setIsConfiguring,
    toggleItemVisibility,
    toggleItemFeatured,
    reorderSectionItems,
    moveItem,
    resetToDefault,
    addSection,
    renameSection,
    renameItem,
    reorderSections,
    deleteSection,
    addToSidebar,
    updateConfig,
  } = useSidebarMenu();

  const sidebarLayoutAppliedRef = useRef<string>("");
  useEffect(() => {
    const orgId = activeOrganization?.id || "org-default";
    const userId = String(user?.id || user?.email || "admin-1");
    const key = `${orgId}::${userId}`;
    if (sidebarLayoutAppliedRef.current === key) return;
    sidebarLayoutAppliedRef.current = key;

    const resolved = resolveEffectiveLayout(
      "sidebar",
      orgId,
      userId,
      (user as any)?.department || "",
      isOrgAdminRole(user?.role)
    );
    if (resolved && resolved.payload && Array.isArray(resolved.payload.sections)) {
      updateConfig(resolved.payload);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrganization, user?.id, user?.email, user?.role]);

  const [isAddingSection, setIsAddingSection] = useState(false);
  const [showAddToSidebarModal, setShowAddToSidebarModal] = useState(false);
  const [upgradeGate, setUpgradeGate] = useState<{ gate: FeatureGateResult; label: string } | null>(null);
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingSectionTitle, setEditingSectionTitle] = useState("");
  const [editingItemId, setEditingItemId] = useState<{ sectionId: string; itemId: string } | null>(null);
  const [editingItemLabel, setEditingItemLabel] = useState("");

  const handleConfirmAddSection = () => {
    if (!newSectionTitle.trim()) return;
    addSection(newSectionTitle.trim());
    toast.success(`Section "${newSectionTitle.trim().toUpperCase()}" created`);
    setNewSectionTitle("");
    setIsAddingSection(false);
  };

  const handleSaveSectionTitle = (sectionId: string) => {
    if (!editingSectionTitle.trim()) {
      setEditingSectionId(null);
      return;
    }
    renameSection(sectionId, editingSectionTitle.trim());
    toast.success(`Section renamed to "${editingSectionTitle.trim().toUpperCase()}"`);
    setEditingSectionId(null);
  };

  const handleSaveItemLabel = (sectionId: string, itemId: string) => {
    if (!editingItemLabel.trim()) {
      setEditingItemId(null);
      return;
    }
    renameItem(sectionId, itemId, editingItemLabel.trim());
    toast.success(`Page renamed to "${editingItemLabel.trim()}"`);
    setEditingItemId(null);
  };

  const [draggedItem, setDraggedItem] = useState<{ sectionId: string; index: number } | null>(null);
  const [dragOverItem, setDragOverItem] = useState<{ sectionId: string; index: number } | null>(null);

  const [openGearItem, setOpenGearItem] = useState<{
    sectionId: string;
    item: { id: string; label: string; path: string; visible: boolean; isFeatured?: boolean; iconName?: string };
    coords: { top: number; left: number };
  } | null>(null);
  const gearMenuRef = useRef<HTMLDivElement>(null);

  const [showOrgDropdown, setShowOrgDropdown] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const orgMenuRef = useRef<HTMLDivElement>(null);

  const startConfiguring = () => {
    setCollapsed(false);
    setIsConfiguring(true);
  };

  // The ABDM queue is added while rendering, so saved menu layouts are never changed.
  const { on: abdmOn } = useAbdm();
  const queueItem = { id: "abdm-queue", label: "Queue", icon: ListOrdered, path: "/queue", isFeatured: true } as NavItem & { isFeatured?: boolean };

  // Dynamic sections mapped from config (Settings is now a dedicated single-page button above User Profile)
  const sections = React.useMemo(() => {
    const mapped = config.sections
      .filter((sec) => sec.id !== "settings")
      .map((sec) => {
        const rawItems = sec.items.filter((item) => item.visible && item.id !== "settings-security");
        return {
          id: sec.id,
          title: sec.title || (sec.id === "billing" ? "REVENUE & INSIGHTS" : sec.id === "automation" ? "CUSTOMIZATIONS" : sec.id.toUpperCase()),
          items: rawItems.map((item) => ({
            id: item.id,
            label: item.label,
            icon: getSidebarIcon(item.iconName),
            path: item.path,
            badge: item.badge,
            isFeatured: item.isFeatured,
            linkType: item.linkType,
            url: item.url,
          })),
        };
      })
      .filter((sec) => sec.items.length > 0);
    if (abdmOn && mapped.length) {
      const target = mapped.find((sec) => sec.items.some((item) => item.path === "/appointments")) ?? mapped[0];
      const after = target.items.findIndex((item) => item.path === "/appointments");
      target.items.splice(after < 0 ? target.items.length : after + 1, 0, queueItem as (typeof target.items)[number]);
    }
    return mapped;
  }, [config, abdmOn]);

  // Collapsed mode items: all items marked visible AND featured (excluding settings)
  const collapsedItems = React.useMemo(() => {
    const list: Array<NavItem & { isFeatured?: boolean }> = [];
    const seenIds = new Set<string>();

    config.sections.forEach((sec) => {
      if (sec.id === "settings") return;
      sec.items.forEach((item) => {
        if (item.visible && item.isFeatured && !seenIds.has(item.id)) {
          seenIds.add(item.id);
          list.push({
            id: item.id,
            label: item.label,
            icon: getSidebarIcon(item.iconName),
            path: item.path,
            badge: item.badge,
            isFeatured: item.isFeatured,
            linkType: item.linkType,
            url: item.url,
          });
        }
      });
    });

    if (abdmOn) list.push(queueItem);
    return list;
  }, [config, abdmOn]);

  // Auto-collapse main sidebar when Settings page is opened
  const wasInSettingsRef = useRef(false);
  useEffect(() => {
    const inSettings = location.pathname.startsWith("/settings");
    if (inSettings && !wasInSettingsRef.current) {
      setCollapsed(true);
    }
    wasInSettingsRef.current = inSettings;
  }, [location.pathname, setCollapsed]);

  // Accordion state for expanded sidebar initialized with section defaults
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    config.sections.forEach((s) => {
      init[s.id] = s.defaultExpanded;
    });
    return init;
  });

  const toggleSection = (secId: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [secId]: !prev[secId],
    }));
  };

  const handleSignOut = () => {
    logout();
    toast.success("Logged out successfully");
    navigate("/login");
  };

  // Close menus on outside click for expanded mode
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
      if (orgMenuRef.current && !orgMenuRef.current.contains(e.target as Node)) {
        setShowOrgDropdown(false);
      }
      if (gearMenuRef.current && !gearMenuRef.current.contains(e.target as Node)) {
        setOpenGearItem(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isPathActive = (itemPath?: string, itemId?: string): boolean => {
    if (!itemPath) return false;
    const currentPath = location.pathname;
    const currentSearch = location.search;

    if (itemPath === "/") {
      return currentPath === "/" && !currentSearch;
    }

    // Exact full match including query
    const currentFull = `${currentPath}${currentSearch}`;
    if (decodeURIComponent(itemPath).toLowerCase() === decodeURIComponent(currentFull).toLowerCase()) {
      return true;
    }

    // Check query params if itemPath includes '?'
    if (itemPath.includes("?")) {
      const [itemBase, itemQueryStr] = itemPath.split("?");
      if (currentPath !== itemBase) return false;

      const itemParams = new URLSearchParams(itemQueryStr);
      const currentParams = new URLSearchParams(currentSearch);

      // Check if item process or workflow matches current URL process or workflow
      const itemProc =
        itemParams.get("process") ||
        itemParams.get("processName") ||
        itemParams.get("processId") ||
        itemParams.get("workflow") ||
        itemParams.get("workflowId") ||
        itemParams.get("workflowName");
      const currentProc =
        currentParams.get("process") ||
        currentParams.get("processName") ||
        currentParams.get("processId") ||
        currentParams.get("workflow") ||
        currentParams.get("workflowId") ||
        currentParams.get("workflowName");
      if (itemProc && doesProcOrWfMatch(itemProc, currentProc)) {
        return true;
      }

      // Check category / tab / channel query params (e.g. /clients?category=Lead, /chats?channel=website)
      const itemCategory = itemParams.get("category");
      const currentCategory = currentParams.get("category");
      if (itemCategory) {
        return Boolean(currentCategory && itemCategory.toLowerCase() === currentCategory.toLowerCase());
      }
      const itemChannel = itemParams.get("channel");
      const currentChannel = currentParams.get("channel");
      if (itemChannel) {
        return Boolean(currentChannel && itemChannel.toLowerCase() === currentChannel.toLowerCase());
      }
      const itemTab = itemParams.get("tab");
      const currentTab = currentParams.get("tab");
      if (itemTab) {
        return Boolean(currentTab && itemTab.toLowerCase() === currentTab.toLowerCase());
      }
      return false;
    }

    // If itemPath has NO query params (e.g. generic /clients, /deals, /appointments, /claims, /tasks):
    // If the current URL HAS a specific process/workflow/category/tab/channel query param, check if any other item specifically matches that query.
    // If another item matches, this generic item should NOT be highlighted!
    const curParams = new URLSearchParams(currentSearch);
    const hasCurProcessParam = Boolean(
      curParams.get("process") ||
      curParams.get("processName") ||
      curParams.get("processId") ||
      curParams.get("workflow") ||
      curParams.get("workflowId") ||
      curParams.get("workflowName")
    );
    const curCategoryParam = curParams.get("category");
    const curChannelParam = curParams.get("channel");
    const curTabParam = curParams.get("tab");

    if (curCategoryParam || curChannelParam || curTabParam) {
      const hasSpecificParamMatch = sections.some((sec) =>
        sec.items.some((it) => {
          if (!it.path || !it.path.includes("?")) return false;
          const [b, q] = it.path.split("?");
          if (b !== currentPath) return false;
          const itP = new URLSearchParams(q);
          if (curCategoryParam && itP.get("category")?.toLowerCase() === curCategoryParam.toLowerCase()) return true;
          if (curChannelParam && itP.get("channel")?.toLowerCase() === curChannelParam.toLowerCase()) return true;
          if (curTabParam && itP.get("tab")?.toLowerCase() === curTabParam.toLowerCase()) return true;
          return false;
        })
      );
      if (hasSpecificParamMatch) {
        return false;
      }
    }

    if (
      hasCurProcessParam &&
      (itemId === "processes" ||
        itemId === "deals" ||
        itemId === "appointments" ||
        itemId === "invoices" ||
        itemId === "insurance-claims" ||
        itemId === "tasks")
    ) {
      const curProcVal =
        curParams.get("process") ||
        curParams.get("processName") ||
        curParams.get("processId") ||
        curParams.get("workflow") ||
        curParams.get("workflowId") ||
        curParams.get("workflowName");
      const hasSpecificMatchingItem = sections.some((sec) =>
        sec.items.some((it) => {
          if (!it.path || !it.path.includes("?")) return false;
          const [b, q] = it.path.split("?");
          if (b !== currentPath) return false;
          const itP = new URLSearchParams(q);
          const itProcVal =
            itP.get("process") ||
            itP.get("processName") ||
            itP.get("processId") ||
            itP.get("workflow") ||
            itP.get("workflowId") ||
            itP.get("workflowName");
          return doesProcOrWfMatch(itProcVal, curProcVal);
        })
      );
      if (hasSpecificMatchingItem) {
        return false;
      }
    }

    if (itemId === "processes" || itemId === "deals") {
      return currentPath.startsWith("/deals");
    }
    if (itemId === "workflows") {
      return currentPath.startsWith("/process");
    }

    return currentPath === itemPath || (itemPath !== "/" && currentPath.startsWith(itemPath));
  };

  // Auto-expand section containing current active path
  useEffect(() => {
    sections.forEach((sec) => {
      const hasActive = sec.items.some((it) => it.linkType !== "external" && isPathActive(it.path, it.id));
      if (hasActive) {
        setExpandedSections((prev) => ({
          ...prev,
          [sec.id]: true,
        }));
      }
    });
  }, [location.pathname, location.search, sections]);

  // Auto-collapse sidebar when navigating to workflow page if currently expanded
  useEffect(() => {
    if (location.pathname.startsWith("/process") || location.pathname.startsWith("/workflows")) {
      setCollapsed(true);
    }
  }, [location.pathname, setCollapsed]);

  return (
    <aside
      className={`app-sidebar h-full bg-sidebar-bg border-r border-line-alt/90 flex flex-col shrink-0 select-none transition-[width] duration-300 ease-in-out z-30 relative ${collapsed && !isConfiguring ? "w-[68px] min-w-[68px] max-w-[68px]" : "w-64 min-w-[256px] max-w-[256px]"
        }`}
    >
      {/* Floating Circular Collapse/Expand Toggle Button on the dividing border (hidden during configure mode) */}
      {!isConfiguring && (
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="max-lg:hidden absolute -right-2.5 top-[60px] w-5 h-5 rounded-full bg-surface border border-line-alt/90 shadow-xs hover:shadow-sm flex items-center justify-center text-fg-muted-alt hover:text-fg-alt hover:bg-surface-subtle transition-all z-40 cursor-pointer"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="w-3 h-3 text-fg-tertiary-alt" />
          ) : (
            <ChevronLeft className="w-3 h-3 text-fg-tertiary-alt" />
          )}
        </button>
      )}

      <div className="h-full w-full flex flex-col justify-between overflow-hidden">
        {/* ── Top Organization Switcher Header ── */}
        {collapsed && !isConfiguring ? (
          <CollapsedOrgSwitcher
            activeOrganization={activeOrganization}
            organizations={organizations}
            setActiveOrganization={setActiveOrganization}
          />
        ) : (
          /* Expanded Org Card */
          <div className="p-4 pb-1" ref={orgMenuRef}>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowOrgDropdown(!showOrgDropdown)}
                className="w-full bg-surface border border-line-alt/90 hover:border-line-strong-alt rounded-xl p-2.5 px-3 flex items-center justify-between shadow-2xs transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-emphasis-soft-alt3 text-fg-on-emphasis flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                    {activeOrganization?.name ? activeOrganization.name.charAt(0).toUpperCase() : "D"}
                  </div>
                  <span
                    className="text-xs font-bold text-fg-alt truncate"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    {activeOrganization?.name || "Demo Mantra"}
                  </span>
                </div>
                <ChevronsUpDown className="w-3.5 h-3.5 text-fg-subtle-alt group-hover:text-fg-tertiary-alt shrink-0" />
              </button>

              {/* Organization Dropdown */}
              {showOrgDropdown && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-surface/95 backdrop-blur-xl border border-line-alt/90 rounded-2xl shadow-xl p-2 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle-alt px-2.5 py-1">
                    Organizations
                  </p>
                  {organizations.map((org) => {
                    const isCurrent = activeOrganization?.id === org.id;
                    return (
                      <button
                        key={org.id}
                        onClick={() => {
                          setActiveOrganization(org);
                          setShowOrgDropdown(false);
                          toast.success(`Switched to ${org.name}`);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${isCurrent
                            ? "bg-primary-50 text-brand-fg"
                            : "text-fg-secondary-alt hover:bg-surface-subtle"
                          }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <div className="w-5 h-5 rounded-md bg-emphasis-soft-alt3 text-fg-on-emphasis flex items-center justify-center text-[10px] font-bold">
                            {org.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="truncate">{org.name}</span>
                        </div>
                        {isCurrent && <Check className="w-3.5 h-3.5 text-brand-fg" />}
                      </button>
                    );
                  })}
                  <div className="border-t border-line-subtle-alt pt-1">
                    <Link
                      to="/settings/organization"
                      onClick={() => setShowOrgDropdown(false)}
                      className="w-full flex items-center gap-2 p-2 text-xs font-medium text-fg-tertiary-alt hover:text-brand-fg hover:bg-primary-50/50 rounded-xl transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Manage Organizations</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Middle Scrollable Body (Configure Mode OR Normal Navigation) ── */}
        {isConfiguring ? (
          /* Configuring Body List */
          <div className="flex-1 overflow-y-auto scrollbar-thin-clean px-3 py-3 space-y-4 min-h-0">
            {/* Top Add Section Header / Button */}
            {isAddingSection ? (
              <div className="p-2.5 bg-primary-50/70 border border-primary-200 rounded-xl space-y-1.5 animate-in fade-in duration-150">
                <div className="flex items-center justify-between text-[11px] font-semibold text-primary-fg-800">
                  <span>Create New Section</span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingSection(false);
                      setNewSectionTitle("");
                    }}
                    className="text-fg-subtle-alt hover:text-fg-tertiary-alt cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newSectionTitle}
                    onChange={(e) => setNewSectionTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleConfirmAddSection();
                      if (e.key === "Escape") {
                        setIsAddingSection(false);
                        setNewSectionTitle("");
                      }
                    }}
                    placeholder="e.g. OPERATIONS"
                    autoFocus
                    className="flex-1 min-w-0 px-2.5 py-1 text-xs bg-surface border border-primary-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-500 uppercase font-semibold text-fg-soft-alt2 placeholder:normal-case placeholder:font-normal"
                  />
                  <button
                    type="button"
                    onClick={handleConfirmAddSection}
                    disabled={!newSectionTitle.trim()}
                    className="w-7 h-7 flex items-center justify-center bg-brand hover:bg-primary-700 disabled:opacity-50 text-fg-on-emphasis rounded-lg transition-colors cursor-pointer shrink-0 shadow-2xs"
                    title="Add section"
                    aria-label="Add section"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsAddingSection(true)}
                  className="py-1.5 px-2 border border-dashed border-line-strong-alt hover:border-primary-400 hover:bg-primary-50/40 rounded-xl text-[11px] font-semibold text-fg-tertiary-alt hover:text-primary-fg-600 transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Section</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddToSidebarModal(true)}
                  className="py-1.5 px-2 border border-dashed border-primary-300 bg-primary-50/30 hover:border-primary-500 hover:bg-primary-50 rounded-xl text-[11px] font-semibold text-brand-fg transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Item</span>
                </button>
              </div>
            )}

            {config.sections.map((section, secIdx) => {
              const isEditingThisSection = editingSectionId === section.id;
              const isFirstSec = secIdx === 0;
              const isLastSec = secIdx === config.sections.length - 1;

              return (
                <div key={section.id} className="space-y-1.5 group/sec">
                  {/* Section Title Row (Interactive: Rename + Reposition) */}
                  <div className="px-1 flex items-center justify-between text-[11px] font-bold text-fg-secondary-alt uppercase tracking-wider">
                    {isEditingThisSection ? (
                      <div className="flex items-center gap-1 flex-1 mr-1">
                        <input
                          type="text"
                          value={editingSectionTitle}
                          onChange={(e) => setEditingSectionTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveSectionTitle(section.id);
                            if (e.key === "Escape") setEditingSectionId(null);
                          }}
                          autoFocus
                          className="flex-1 px-1.5 py-0.5 text-xs bg-surface border border-primary-400 rounded focus:outline-none uppercase font-bold text-fg-alt"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSectionTitle(section.id)}
                          className="p-1 text-success-fg-600 hover:bg-success-50 rounded cursor-pointer"
                          title="Save section title"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSectionId(null)}
                          className="p-1 text-fg-subtle-alt hover:bg-surface-muted-alt rounded cursor-pointer"
                          title="Cancel"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate">{section.title}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSectionId(section.id);
                            setEditingSectionTitle(section.title);
                          }}
                          className="opacity-0 group-hover/sec:opacity-100 p-0.5 text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt rounded transition-opacity cursor-pointer"
                          title="Rename section"
                        >
                          <Pencil className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    )}

                    {/* Section Action Controls: Move Up, Move Down, Delete (if custom or empty) */}
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => reorderSections(secIdx, secIdx - 1)}
                        disabled={isFirstSec}
                        className={`p-1 rounded transition-colors ${isFirstSec
                            ? "text-fg-faint-alt cursor-not-allowed"
                            : "text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt cursor-pointer"
                          }`}
                        title="Move section up"
                      >
                        <ChevronUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => reorderSections(secIdx, secIdx + 1)}
                        disabled={isLastSec}
                        className={`p-1 rounded transition-colors ${isLastSec
                            ? "text-fg-faint-alt cursor-not-allowed"
                            : "text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt cursor-pointer"
                          }`}
                        title="Move section down"
                      >
                        <ChevronDown className="w-3 h-3" />
                      </button>
                      {(section.id.startsWith("section-") || section.items.length === 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            deleteSection(section.id);
                            toast.success(`Section "${section.title}" deleted`);
                          }}
                          className="p-1 text-fg-subtle-alt hover:text-accent-rose-fg-600 hover:bg-accent-rose-50 rounded transition-colors cursor-pointer"
                          title="Delete section"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    {section.items.length === 0 ? (
                      <div className="p-3 border border-dashed border-line-alt rounded-xl text-center text-xs text-fg-subtle-alt bg-surface-subtle/50">
                        Drag items here
                      </div>
                    ) : (
                      section.items.map((item, idx) => {
                        const Icon = getSidebarIcon(item.iconName);
                        const isDragging = draggedItem?.sectionId === section.id && draggedItem?.index === idx;
                        const isOver = dragOverItem?.sectionId === section.id && dragOverItem?.index === idx;
                        const isGearOpen = openGearItem?.item.id === item.id;
                        const isEditingThisItem = editingItemId?.sectionId === section.id && editingItemId?.itemId === item.id;

                        return (
                          <div
                            key={item.id}
                            draggable={!isEditingThisItem}
                            onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = "move";
                              setDraggedItem({ sectionId: section.id, index: idx });
                            }}
                            onDragEnd={() => {
                              setDraggedItem(null);
                              setDragOverItem(null);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = "move";
                              if (!dragOverItem || dragOverItem.sectionId !== section.id || dragOverItem.index !== idx) {
                                setDragOverItem({ sectionId: section.id, index: idx });
                              }
                            }}
                            onDragLeave={() => {
                              if (dragOverItem?.sectionId === section.id && dragOverItem?.index === idx) {
                                setDragOverItem(null);
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (draggedItem) {
                                moveItem(draggedItem.sectionId, section.id, draggedItem.index, idx);
                                setDraggedItem(null);
                                setDragOverItem(null);
                              }
                            }}
                            className={`flex items-center justify-between p-1.5 px-2 rounded-xl text-xs transition-all border select-none ${isDragging
                                ? "opacity-30 border-primary-400 bg-primary-50/30 scale-98"
                                : isOver
                                  ? "border-primary-500 bg-primary-50/60 shadow-xs ring-1 ring-primary-500/20"
                                  : item.visible
                                    ? "bg-surface border-line-alt text-fg-soft-alt2 shadow-2xs hover:border-line-strong-alt"
                                    : "bg-surface-subtle/70 border-dashed border-line-alt text-fg-subtle-alt opacity-60"
                              }`}
                          >
                            {/* Drag Handle + Icon + Title (or Edit input) */}
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              <div
                                className="p-1 -ml-0.5 text-fg-subtle-alt hover:text-fg-secondary-alt cursor-grab active:cursor-grabbing shrink-0 transition-colors"
                                title="Drag to reorder"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </div>

                              <div
                                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${item.visible ? "bg-primary-50 text-brand-fg" : "bg-surface-muted-alt text-fg-subtle-alt"
                                  }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                              </div>

                              {isEditingThisItem ? (
                                <div className="flex items-center gap-1 flex-1 mr-1">
                                  <input
                                    type="text"
                                    value={editingItemLabel}
                                    onChange={(e) => setEditingItemLabel(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") handleSaveItemLabel(section.id, item.id);
                                      if (e.key === "Escape") setEditingItemId(null);
                                    }}
                                    autoFocus
                                    className="flex-1 px-1.5 py-0.5 text-xs bg-surface border border-primary-400 rounded focus:outline-none text-fg-alt font-medium"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveItemLabel(section.id, item.id)}
                                    className="p-1 text-success-fg-600 hover:bg-success-50 rounded cursor-pointer"
                                    title="Save page name"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemId(null)}
                                    className="p-1 text-fg-subtle-alt hover:bg-surface-muted-alt rounded cursor-pointer"
                                    title="Cancel"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <span
                                  className={`truncate text-xs font-medium ${item.visible ? "text-fg-soft-alt2" : "text-fg-subtle-alt line-through"
                                    }`}
                                >
                                  {item.label}
                                </span>
                              )}
                            </div>

                            {/* Action: Gear Settings Button */}
                            <div className="flex items-center shrink-0 ml-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  if (isGearOpen) {
                                    setOpenGearItem(null);
                                  } else {
                                    setOpenGearItem({
                                      sectionId: section.id,
                                      item,
                                      coords: {
                                        top: rect.top,
                                        left: rect.right + 10,
                                      },
                                    });
                                  }
                                }}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isGearOpen
                                    ? "bg-surface-strong-alt text-fg-alt shadow-2xs"
                                    : "text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt"
                                  }`}
                                title="Menu options"
                              >
                                <Settings className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : collapsed ? (
          /* Collapsed Icon-Only Navigation: Workspace items + Featured items + "v" Expand button */
          <div className="flex-1 overflow-y-auto scrollbar-thin-clean py-3 px-2 flex flex-col items-center gap-1.5 min-h-0">
            {collapsedItems.map((item) => {
              const Icon = item.icon;
              if (item.linkType === "external") {
                return (
                  <SidebarPortalTooltip key={item.id} text={`${item.label} (opens in a new tab)`} badge={item.badge}>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${item.label} (opens in a new tab)`}
                      className="w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer text-fg-tertiary-alt2 hover:text-fg hover:bg-surface-muted-alt"
                    >
                      <Icon className="w-4.5 h-4.5 shrink-0 text-fg-muted-alt2" />
                    </a>
                  </SidebarPortalTooltip>
                );
              }
              const active = isPathActive(item.path, item.id);
              const gate = getWorkspaceFeatureGate(
                activeOrganization?.id,
                item.path,
                (activeOrganization as any)?.industryCategory || (activeOrganization as any)?.default_category
              );

              return (
                <SidebarPortalTooltip key={item.id} text={item.label} badge={item.badge}>
                  <Link
                    to={item.path}
                    onClick={(e) => {
                      if (!gate.allowed) {
                        e.preventDefault();
                        setUpgradeGate({ gate, label: item.label });
                      }
                    }}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer relative ${active
                        ? "bg-sidebar-item-active-bg text-sidebar-item-active-fg shadow-xs"
                        : "text-fg-tertiary-alt2 hover:text-fg hover:bg-surface-muted-alt"
                      }`}
                  >
                    <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? "text-sidebar-item-active-fg" : "text-fg-muted-alt2"}`} />
                  </Link>
                </SidebarPortalTooltip>
              );
            })}

            {/* "v" Chevron Button to Open Sidebar completely */}
            <SidebarPortalTooltip text="View more">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-fg-muted-alt hover:text-fg-alt hover:bg-surface-muted-alt transition-all cursor-pointer group mt-1"
                aria-label="View more"
              >
                <ChevronDown className="w-4.5 h-4.5 transition-transform group-hover:translate-y-0.5" />
              </button>
            </SidebarPortalTooltip>
          </div>
        ) : (
          /* Expanded Accordion Navigation */
          <div className="flex-1 overflow-y-auto scrollbar-thin-clean p-4 space-y-4 min-h-0">
            {sections.map((section) => {
              const isExpanded = !!expandedSections[section.id];

              return (
                <div key={section.id} className="space-y-1.5">
                  {/* Accordion Header Button */}
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    className="w-full px-3 py-1.5 flex items-center justify-between text-[11px] font-bold tracking-wider text-fg-secondary-alt hover:text-fg-alt rounded-lg hover:bg-surface-subtle/80 transition-all cursor-pointer"
                  >
                    <span>{section.title}</span>
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-fg-subtle-alt" />
                    )}
                  </button>

                  {/* Accordion Body Items */}
                  {isExpanded && (
                    <div className="pt-1 pb-2 space-y-1 pl-1">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        if (item.linkType === "external") {
                          return (
                            <a
                              key={item.id}
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-all text-fg-tertiary-alt2 hover:text-fg hover:bg-surface-subtle"
                            >
                              <Icon className="w-4 h-4 shrink-0 text-fg-muted-alt2" />
                              <span className="truncate flex-1">{item.label}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 text-fg-subtle-alt4" aria-hidden="true" />
                              <span className="sr-only">(opens in a new tab)</span>
                            </a>
                          );
                        }
                        const active = isPathActive(item.path, item.id);
                        const gate = getWorkspaceFeatureGate(
                          activeOrganization?.id,
                          item.path,
                          (activeOrganization as any)?.industryCategory || (activeOrganization as any)?.default_category
                        );

                        return (
                          <Link
                            key={item.id}
                            to={item.path}
                            onClick={(e) => {
                              if (!gate.allowed) {
                                e.preventDefault();
                                setUpgradeGate({ gate, label: item.label });
                              }
                            }}
                            className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-all ${active
                                ? "bg-sidebar-item-active-bg text-sidebar-item-active-fg font-semibold shadow-xs"
                                : "text-fg-tertiary-alt2 hover:text-fg hover:bg-surface-subtle"
                              }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${active ? "text-sidebar-item-active-fg" : "text-fg-muted-alt2"
                                }`}
                            />
                            <span className="truncate flex-1">{item.label}</span>
                            {item.badge ? (
                              <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-success-50 text-success-fg-700">
                                {item.badge}
                              </span>
                            ) : null}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Portaled Gear Action Popover Menu */}
        {openGearItem &&
          createPortal(
            <div
              ref={gearMenuRef}
              className="fixed w-56 bg-surface/98 backdrop-blur-md rounded-2xl shadow-2xl border border-line-alt/90 p-1.5 z-[999999] space-y-0.5 animate-in fade-in zoom-in-95 duration-100 text-fg-soft-alt2"
              style={{
                top: `${Math.min(openGearItem.coords.top, window.innerHeight - 175)}px`,
                left: `${Math.min(openGearItem.coords.left, window.innerWidth - 240)}px`,
              }}
            >
              {/* Hide / Show from Menu */}
              <button
                type="button"
                onClick={() => {
                  toggleItemVisibility(openGearItem.sectionId, openGearItem.item.id);
                  toast.success(
                    `${openGearItem.item.label} ${openGearItem.item.visible ? "hidden from menu" : "shown in menu"}`
                  );
                  setOpenGearItem(null);
                }}
                className="w-full text-left px-3 py-2 text-xs font-medium text-fg-secondary-alt hover:text-fg-alt hover:bg-surface-subtle rounded-xl transition-colors cursor-pointer flex items-center justify-between"
              >
                <span>{openGearItem.item.visible ? "Hide from menu" : "Show in menu"}</span>
                {openGearItem.item.visible ? (
                  <EyeOff className="w-3.5 h-3.5 text-fg-subtle-alt" />
                ) : (
                  <Eye className="w-3.5 h-3.5 text-primary-fg-600" />
                )}
              </button>

              {/* Show while collapsed */}
              <button
                type="button"
                onClick={() => {
                  toggleItemFeatured(openGearItem.sectionId, openGearItem.item.id);
                  toast.success(
                    `${openGearItem.item.label} ${openGearItem.item.isFeatured ? "hidden when collapsed" : "set to show while collapsed"
                    }`
                  );
                  setOpenGearItem(null);
                }}
                className="w-full text-left px-3 py-2 text-xs font-medium text-fg-secondary-alt hover:text-fg-alt hover:bg-surface-subtle rounded-xl transition-colors cursor-pointer flex items-center justify-between"
              >
                <span>{openGearItem.item.isFeatured ? "Hide while collapsed" : "Show while collapsed"}</span>
                <Star
                  className={`w-3.5 h-3.5 ${openGearItem.item.isFeatured
                      ? "fill-warning-fg-400 text-warning-fg-500"
                      : "text-fg-subtle-alt"
                    }`}
                />
              </button>

              {/* Rename page */}
              <button
                type="button"
                onClick={() => {
                  setEditingItemId({
                    sectionId: openGearItem.sectionId,
                    itemId: openGearItem.item.id,
                  });
                  setEditingItemLabel(openGearItem.item.label);
                  setOpenGearItem(null);
                }}
                className="w-full text-left px-3 py-2 text-xs font-medium text-fg-secondary-alt hover:text-fg-alt hover:bg-surface-subtle rounded-xl transition-colors cursor-pointer flex items-center justify-between"
              >
                <span>Rename page</span>
                <Pencil className="w-3.5 h-3.5 text-fg-subtle-alt" />
              </button>
            </div>,
            document.body
          )}

        {/* ── Fixed/Pinned Bottom Controls (Configure controls OR User Dropdown) ── */}
        {isConfiguring ? (
          /* Configuring Sticky Bottom Bar */
          <div className="p-3 border-t border-line-alt/90 bg-surface space-y-2 shrink-0">
            <ChooseLayoutControl
              entity="sidebar"
              currentPayload={config}
              onApplyPayload={(nextCfg) => updateConfig(nextCfg)}
              onResetToStandard={() => resetToDefault()}
              compact
              align="left"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  resetToDefault();
                  saveUserLayoutPreference(
                    "sidebar",
                    activeOrganization?.id || "org-default",
                    String(user?.id || user?.email || "admin-1"),
                    {
                      selectedLayoutId: "__standard__",
                      updatedAt: new Date().toISOString(),
                    }
                  );
                  toast.success("Sidebar reset to Standard Layout");
                }}
                className="px-3 py-1.5 text-xs font-semibold text-fg-tertiary-alt hover:text-fg-alt border border-line-alt rounded-xl hover:bg-surface-subtle transition-colors cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsConfiguring(false);
                  toast.success("Sidebar navigation saved");
                }}
                className="flex-1 px-4 py-1.5 bg-emphasis-soft-alt3 hover:bg-scrim text-fg-on-emphasis text-xs font-semibold rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Done</span>
              </button>
            </div>
          </div>
        ) : collapsed ? (
          <>
            <div className="shrink-0 px-2 pb-2 pt-1 flex justify-center">
              <SidebarPortalTooltip text="Settings">
                <Link
                  to="/settings/organization"
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer ${location.pathname.startsWith("/settings")
                      ? "bg-sidebar-item-active-bg text-sidebar-item-active-fg shadow-xs"
                      : "text-fg-tertiary-alt2 hover:text-fg hover:bg-surface-muted-alt"
                    }`}
                  aria-label="Settings"
                >
                  <Settings className="w-4.5 h-4.5" />
                </Link>
              </SidebarPortalTooltip>
            </div>
            <CollapsedUserMenu
              user={user}
              onSignOut={handleSignOut}
              onNavigate={(path) => navigate(path)}
              onOpenConfigure={startConfiguring}
            />
          </>
        ) : (
          /* Expanded Settings Button (outside profile card) + User Profile Card */
          <>
            <div className="shrink-0 px-3 pb-2 pt-1 bg-surface">
              <Link
                to="/settings/organization"
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${location.pathname.startsWith("/settings")
                    ? "bg-sidebar-item-active-bg text-sidebar-item-active-fg shadow-xs"
                    : "text-fg-secondary-alt hover:text-fg-alt hover:bg-surface-muted-alt"
                  }`}
              >
                <Settings className={`w-4 h-4 shrink-0 ${location.pathname.startsWith("/settings") ? "text-fg-on-emphasis" : "text-fg-muted-alt"}`} />
                <span>Settings</span>
              </Link>
            </div>
            <div className="shrink-0 p-3 border-t border-line-subtle-alt bg-canvas relative" ref={userMenuRef}>
              {/* Upward Dropdown Menu */}
              {showUserMenu && (
                <div className="absolute bottom-full left-3 right-3 mb-2 bg-surface/95 backdrop-blur-xl border border-line-alt/90 rounded-2xl shadow-xl p-1.5 z-50 space-y-1 animate-in fade-in slide-in-from-bottom-2 duration-150">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      window.dispatchEvent(new CustomEvent(OPEN_USER_PROFILE_DRAWER_EVENT));
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fg-secondary-alt hover:text-brand-fg hover:bg-primary-50/60 transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-fg-muted-alt" />
                    <span>Profile</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      window.dispatchEvent(new CustomEvent(OPEN_APPEARANCE_EVENT));
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fg-secondary-alt hover:text-brand-fg hover:bg-primary-50/60 transition-colors cursor-pointer"
                  >
                    <Palette className="w-4 h-4 text-fg-muted-alt" />
                    <span>Appearance</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      startConfiguring();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-fg-secondary-alt hover:text-fg-alt hover:bg-surface-muted-alt transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-fg-muted-alt" />
                    <span>Configure menu</span>
                  </button>

                  <div className="border-t border-line-subtle-alt pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        handleSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-danger-fg-600 hover:bg-danger-50 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-danger-fg-500" />
                      <span>Log out</span>
                    </button>
                  </div>
                </div>
              )}

              {/* User card trigger button */}
              <button
                type="button"
                onClick={() => setShowUserMenu((v) => !v)}
                className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-surface-muted-alt transition-all cursor-pointer group"
                aria-expanded={showUserMenu}
                aria-label="User menu"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-emphasis-soft-alt3 to-emphasis-muted-alt4 text-fg-on-emphasis flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs ring-1 ring-scrim/5">
                    {user?.name
                      ? user.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()
                      : "AU"}
                  </div>
                  <div className="flex flex-col text-left min-w-0">
                    <span
                      className="text-xs font-bold text-fg-alt truncate group-hover:text-black"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {user?.name || "Admin User"}
                    </span>
                    <span className="text-[11px] text-fg-subtle-alt truncate">
                      {user?.role || "SystemAdmin"}
                    </span>
                  </div>
                </div>
                <ChevronsUpDown className="w-3.5 h-3.5 text-fg-subtle-alt group-hover:text-fg-tertiary-alt shrink-0" />
              </button>
            </div>
          </>
        )}
      </div>

      <AddToSidebarModal
        isOpen={showAddToSidebarModal}
        onClose={() => setShowAddToSidebarModal(false)}
        sections={config.sections}
        onAdd={(sectionId, item) => {
          addToSidebar(sectionId, item);
          toast.success(`Added "${item.label}" to sidebar`);
        }}
      />

      <UpgradeFeatureDrawer
        gate={upgradeGate?.gate || null}
        featureLabel={upgradeGate?.label}
        onClose={() => setUpgradeGate(null)}
        onExplorePlans={(category, tier) => {
          setUpgradeGate(null);
          navigate(
            `/settings/billing/plans?category=${encodeURIComponent(category)}&tier=${encodeURIComponent(tier)}`
          );
        }}
      />
    </aside>
  );
}
