import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Building2,
  MapPin,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  Mic,
  FileText,
  CreditCard,
  ShoppingCart,
  Ticket,
  Plug,
  Tag,
  CheckCircle2,
  ChevronDown,
  GripVertical,
  UserPlus,
  Activity as ActivityIcon,
} from "lucide-react";
import { toast } from "sonner";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import TableComponent, { TableColumn } from "../ui/TableComponent";
import PageTopBar from "../layout/PageTopBar";
import {
  useAdminOrders,
  useAdminSubscriptions,
  type AdminOrderItem,
  type AdminSubscriptionItem,
} from "../../../lib/ordersBillingStore";
import {
  useSupportTickets,
  getAdminTeamMembers,
  type SupportTicket,
  type SupportTicketStatus,
} from "../../../lib/supportStore";
import {
  adminListIntegrationRequests,
  STATUS_LABEL,
  INTEGRATION_REQUESTS_EVENT,
  type IntegrationRequest,
  type RequestStatus,
} from "../../../lib/integrationRequestsStore";
import { getStoredAdminUsers } from "../../pages/admin/AdminUserManagement";
import { getStoredSubscriptions } from "../../../lib/plansBillingStore";
import type { OrganizationItem, OrganizationStatus } from "../../pages/Organizations";
import AdminOrgCallsTab from "./AdminOrgCallsTab";
import AdminOrgIntegrationsTab from "./AdminOrgIntegrationsTab";
import AbdmPlatformSwitch from "../abdm/AbdmPlatformSwitch";

export interface AdminOrgDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Pass a full OrganizationItem when available (e.g. from Organizations table) */
  organization?: OrganizationItem | null;
  /** Or pass any lookup key (e.g. from Orders, Subscriptions, Support) */
  orgId?: string;
  orgCode?: string;
  orgName?: string;
  /** Optional initial tab when opening from a specific context */
  initialTab?: "summary" | "orders" | "support" | "calls" | "integrations";
  /** Optional callback when org is updated (disable/enable, voice provider change) */
  onOrganizationUpdated?: (updated: OrganizationItem) => void;
}

type DrawerTab = "summary" | "orders" | "support" | "calls" | "integrations";
type SummarySectionId = "overview" | "source" | "industry" | "operations";

const TICKET_STATUS_STYLES: Record<SupportTicketStatus, string> = {
  Open: "bg-primary-50 text-primary-fg-700 border-primary-200/80",
  "In Progress": "bg-warning-50 text-warning-fg-700 border-warning-200/80",
  Resolved: "bg-success-50 text-success-fg-700 border-success-200/80",
};

const REQUEST_CHIP_STYLES: Record<RequestStatus, string> = {
  new: "bg-surface-muted text-fg-secondary border-line",
  in_review: "bg-warning-50 text-warning-fg-700 border-warning-200/80",
  planned: "bg-primary-50 text-primary-fg-700 border-primary-200/80",
  live: "bg-success-50 text-success-fg-700 border-success-200/80",
  declined: "bg-accent-rose-50 text-accent-rose-fg-700 border-accent-rose-200/80",
};

function loadStoredOrganizations(): OrganizationItem[] {
  try {
    const raw = localStorage.getItem("mantra_organizations_v1");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AdminOrgDetailDrawer({
  isOpen,
  onClose,
  organization,
  orgId,
  orgCode,
  orgName,
  initialTab = "summary",
  onOrganizationUpdated,
}: AdminOrgDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>(initialTab);
  const [ordersSubTab, setOrdersSubTab] = useState<"orders" | "subscription">("orders");
  const [ordersSearch, setOrdersSearch] = useState("");
  const [supportSubTab, setSupportSubTab] = useState<"requests" | "tickets">("requests");
  const [supportSearch, setSupportSearch] = useState("");
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);
  const [activityFilter, setActivityFilter] = useState<"all" | "orders" | "users" | "support">("all");
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  const [revision, setRevision] = useState(0);

  // Draggable section state (matching DraggableOverviewSections UI)
  const [sectionOrder, setSectionOrder] = useState<SummarySectionId[]>([
    "overview",
    "source",
    "industry",
    "operations",
  ]);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [draggedSectionIdx, setDraggedSectionIdx] = useState<number | null>(null);
  const [dragOverSectionIdx, setDragOverSectionIdx] = useState<number | null>(null);

  const { orders } = useAdminOrders();
  const { subscriptions } = useAdminSubscriptions();
  const { tickets } = useSupportTickets();
  const adminTeamMembers = useMemo(() => getAdminTeamMembers(), []);
  const adminUsers = useMemo(
    () => getStoredAdminUsers().filter((u) => u.status !== "Suspended"),
    []
  );
  const workspaceSubs = useMemo(() => getStoredSubscriptions(), [revision]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setShowVoiceMenu(false);
      setOrdersSearch("");
      setSupportSearch("");
    }
  }, [isOpen, initialTab, organization?.id, orgId, orgCode, orgName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    const bump = () => setRevision((r) => r + 1);
    window.addEventListener("mantra_organization_changed", bump);
    window.addEventListener(INTEGRATION_REQUESTS_EVENT, bump);
    return () => {
      window.removeEventListener("mantra_organization_changed", bump);
      window.removeEventListener(INTEGRATION_REQUESTS_EVENT, bump);
    };
  }, []);

  const resolvedOrg: OrganizationItem | null = useMemo(() => {
    const stored = loadStoredOrganizations();
    const matchFromStore = stored.find((o) => {
      if (organization?.id && o.id === organization.id) return true;
      if (orgId && o.id === orgId) return true;
      if (orgCode && o.orgCode?.toLowerCase() === orgCode.toLowerCase()) return true;
      if (orgName && o.name?.toLowerCase() === orgName.toLowerCase()) return true;
      return false;
    });

    if (matchFromStore) return matchFromStore;
    if (organization) return organization;
    if (!orgId && !orgCode && !orgName) return null;

    return {
      id: orgId || `org-${(orgName || orgCode || "unknown").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      orgCode: orgCode || "ORG-0001",
      name: orgName || orgCode || "Organization",
      email: "contact@organization.com",
      industry: "Healthcare & Clinic",
      specialty: "General Clinic",
      country: "United States",
      currency: "USD",
      aiProvider: "LiveKit",
      status: "Active",
      createdDate: "Jul 06, 2026",
      usersCount: 8,
      lastActivity: "1 hour ago",
      source: "Website Signup",
      devicesInstalled: 4,
      devicesLoggedIn: 3,
      appPlatforms: "Web, iOS",
      sourceDetails: {
        channel: "Organic Web",
        referrer: "mantraassist.com",
        landingPage: "/onboarding",
      },
    };
  }, [organization, orgId, orgCode, orgName, revision]);

  const orgOrders = useMemo(() => {
    if (!resolvedOrg) return [];
    const base = orders.filter(
      (o) =>
        o.orgId === resolvedOrg.id ||
        o.orgCode?.toLowerCase() === resolvedOrg.orgCode?.toLowerCase() ||
        o.orgName?.toLowerCase() === resolvedOrg.name?.toLowerCase()
    );
    const q = ordersSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.type.toLowerCase().includes(q) ||
        o.paymentMethod.toLowerCase().includes(q) ||
        o.items.some((i) => i.title.toLowerCase().includes(q))
    );
  }, [orders, resolvedOrg, ordersSearch]);

  const orgSubscriptions = useMemo(() => {
    if (!resolvedOrg) return [];
    const base = subscriptions.filter(
      (s) =>
        s.orgId === resolvedOrg.id ||
        s.orgCode?.toLowerCase() === resolvedOrg.orgCode?.toLowerCase() ||
        s.orgName?.toLowerCase() === resolvedOrg.name?.toLowerCase()
    );
    const q = ordersSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.planName.toLowerCase().includes(q) ||
        s.status.toLowerCase().includes(q) ||
        s.billingCycle.toLowerCase().includes(q)
    );
  }, [subscriptions, resolvedOrg, ordersSearch]);

  const orgTickets = useMemo(() => {
    if (!resolvedOrg) return [];
    const base = tickets.filter(
      (t) =>
        t.organizationId === resolvedOrg.id ||
        t.organizationName?.toLowerCase() === resolvedOrg.name?.toLowerCase()
    );
    const q = supportSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (t) =>
        t.ticketCode.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.type.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
    );
  }, [tickets, resolvedOrg, supportSearch]);

  const orgRequests = useMemo(() => {
    if (!resolvedOrg) return [];
    const allReqs = adminListIntegrationRequests({ page: 1, pageSize: 100000 }).items;
    const base = allReqs.filter(
      (r) =>
        r.orgId === resolvedOrg.id ||
        r.orgId?.toLowerCase() === resolvedOrg.orgCode?.toLowerCase() ||
        r.orgName?.toLowerCase() === resolvedOrg.name?.toLowerCase()
    );
    const q = supportSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.subject.toLowerCase().includes(q) ||
        r.integrationName.toLowerCase().includes(q) ||
        r.requestedBy.name.toLowerCase().includes(q)
    );
  }, [resolvedOrg, revision, supportSearch]);

  // Organization-level activities (Order created, User added, Subscription updated, Support raised)
  const orgActivities = useMemo(() => {
    if (!resolvedOrg) return [];
    const items: Array<{
      id: string;
      category: "orders" | "users" | "support";
      title: string;
      description: string;
      timestamp: string;
      actor: string;
    }> = [
      ...orders
        .filter(
          (o) =>
            o.orgId === resolvedOrg.id ||
            o.orgCode?.toLowerCase() === resolvedOrg.orgCode?.toLowerCase() ||
            o.orgName?.toLowerCase() === resolvedOrg.name?.toLowerCase()
        )
        .map((o) => ({
          id: `act-ord-${o.id}`,
          category: "orders" as const,
          title: `Order Created · ${o.id}`,
          description: `${o.type}: ${o.items[0]?.title || "Plan"} — $${(o.amount || 0).toFixed(2)} (${o.paymentStatus})`,
          timestamp: o.createdDate,
          actor: "Billing System",
        })),
      ...subscriptions
        .filter(
          (s) =>
            s.orgId === resolvedOrg.id ||
            s.orgCode?.toLowerCase() === resolvedOrg.orgCode?.toLowerCase() ||
            s.orgName?.toLowerCase() === resolvedOrg.name?.toLowerCase()
        )
        .map((s) => ({
          id: `act-sub-${s.id}`,
          category: "orders" as const,
          title: `Subscription ${s.status} · ${s.planName}`,
          description: `${s.billingCycle} cycle · $${(s.mrr || 0).toFixed(2)}/mo · ${s.creditsIncluded.toLocaleString()} credits`,
          timestamp: s.renewalDate,
          actor: "Subscriptions",
        })),
      {
        id: `act-usr-${resolvedOrg.id}`,
        category: "users",
        title: `User Added · ${resolvedOrg.usersCount ?? 1} Active Seats`,
        description: `Team workspace provisioned with ${resolvedOrg.devicesLoggedIn ?? 3} logged-in devices across ${resolvedOrg.devicesInstalled ?? 4} installs.`,
        timestamp: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
        actor: "Workspace Admin",
      },
      {
        id: `act-org-created-${resolvedOrg.id}`,
        category: "users",
        title: "Organization Onboarded",
        description: `${resolvedOrg.name} (${resolvedOrg.orgCode}) created via ${resolvedOrg.source || "Website Signup"}.`,
        timestamp: resolvedOrg.createdAt || new Date(Date.now() - 86400000 * 3).toISOString(),
        actor: "System",
      },
      ...tickets
        .filter(
          (t) =>
            t.organizationId === resolvedOrg.id ||
            t.organizationName?.toLowerCase() === resolvedOrg.name?.toLowerCase()
        )
        .map((t) => ({
          id: `act-tkt-${t.id}`,
          category: "support" as const,
          title: `Ticket Created · ${t.ticketCode}`,
          description: `${t.subject} (${t.status})`,
          timestamp: t.createdAt,
          actor: t.raisedByName,
        })),
    ];

    return items.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [resolvedOrg, orders, subscriptions, tickets]);

  const filteredActivities = useMemo(() => {
    if (activityFilter === "all") return orgActivities;
    return orgActivities.filter((a) => a.category === activityFilter);
  }, [orgActivities, activityFilter]);

  if (!isOpen || !resolvedOrg) return null;

  const persistOrgUpdate = (patch: Partial<OrganizationItem>, toastMsg: string) => {
    const updatedOrg: OrganizationItem = { ...resolvedOrg, ...patch };
    try {
      const stored = loadStoredOrganizations();
      const exists = stored.some((o) => o.id === resolvedOrg.id);
      const nextList = exists
        ? stored.map((o) => (o.id === resolvedOrg.id ? updatedOrg : o))
        : [updatedOrg, ...stored];
      localStorage.setItem("mantra_organizations_v1", JSON.stringify(nextList));
      window.dispatchEvent(new CustomEvent("mantra_organization_changed"));
    } catch (e) {
      console.error("Failed to persist organization update", e);
    }
    setRevision((r) => r + 1);
    onOrganizationUpdated?.(updatedOrg);
    toast.success(toastMsg);
  };

  const handleToggleDisableOrg = () => {
    const isDisabled = resolvedOrg.status === "Suspended";
    const nextStatus: OrganizationStatus = isDisabled ? "Active" : "Suspended";
    persistOrgUpdate(
      { status: nextStatus },
      isDisabled
        ? `${resolvedOrg.name} has been enabled.`
        : `${resolvedOrg.name} has been disabled.`
    );
  };

  const handleChangeVoiceProvider = (provider: "LiveKit" | "Dograh") => {
    setShowVoiceMenu(false);
    if ((resolvedOrg.aiProvider || "LiveKit") === provider) return;
    persistOrgUpdate(
      { aiProvider: provider },
      `Voice provider changed to ${provider} for ${resolvedOrg.name}.`
    );
  };

  const isDisabled = resolvedOrg.status === "Suspended";
  const currentProvider = resolvedOrg.aiProvider || "LiveKit";
  const responsibleMembers = adminTeamMembers.filter((m) =>
    (resolvedOrg.responsibleMemberIds || []).includes(m.id)
  );
  const locations =
    resolvedOrg.locations && resolvedOrg.locations.length > 0
      ? resolvedOrg.locations
      : resolvedOrg.location
        ? [resolvedOrg.location]
        : [];
  const activeSub = workspaceSubs[resolvedOrg.id];
  const planName =
    activeSub?.planName ||
    resolvedOrg.assignedPlanName ||
    resolvedOrg.createdPlanName ||
    "No plan";

  const statusBadgeStyles: Record<OrganizationStatus, string> = {
    "Invite sent": "bg-warning-50 text-warning-fg-700 border-warning-200/80",
    Onboarding: "bg-primary-50 text-primary-fg-700 border-primary-200/80",
    Active: "bg-success-50 text-success-fg-700 border-success-200/80",
    Suspended: "bg-accent-rose-50 text-accent-rose-fg-700 border-accent-rose-200/80",
  };

  const handleSectionDrop = (targetIdx: number) => {
    if (draggedSectionIdx === null || draggedSectionIdx === targetIdx) {
      setDraggedSectionIdx(null);
      setDragOverSectionIdx(null);
      return;
    }
    const next = [...sectionOrder];
    const [moved] = next.splice(draggedSectionIdx, 1);
    next.splice(targetIdx, 0, moved);
    setSectionOrder(next);
    setDraggedSectionIdx(null);
    setDragOverSectionIdx(null);
  };

  const toggleSectionCollapse = (id: SummarySectionId) => {
    setCollapsedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Exact same table columns as AdminOrders.tsx
  const orderColumns: TableColumn<AdminOrderItem>[] = [
    {
      key: "id",
      header: "ORDER ID",
      render: (row) => (
        <span className="font-mono font-bold text-fg-alt text-xs tabular-nums">
          {row.id}
        </span>
      ),
    },
    {
      key: "createdDate",
      header: "DATE",
      render: (row) => (
        <span className="text-xs text-fg-tertiary-alt font-mono tabular-nums whitespace-nowrap">
          {new Date(row.createdDate).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
      ),
    },
    {
      key: "orgCode",
      header: "ORG ID",
      render: (row) => (
        <span className="font-mono text-xs font-medium text-fg-tertiary tabular-nums">
          {row.orgCode}
        </span>
      ),
    },
    {
      key: "orgName",
      header: "ORGANIZATION",
      render: (row) => (
        <span
          className="text-xs font-medium text-fg-alt truncate max-w-[170px] block"
          title={row.orgName}
        >
          {row.orgName}
        </span>
      ),
    },
    {
      key: "type",
      header: "ORDER TYPE",
      render: (row) => {
        let badgeColor = "bg-surface-muted text-fg-secondary";
        if (row.type === "New plan")
          badgeColor = "bg-success-50 text-success-fg-800 border border-success-200/60";
        if (row.type === "Plan upgrade")
          badgeColor = "bg-accent-indigo-50 text-accent-indigo-fg-800 border border-accent-indigo-200/60";
        if (row.type === "Credits top-up")
          badgeColor = "bg-primary-50 text-primary-fg-800 border border-primary-200/60";
        if (row.type === "Team member package")
          badgeColor = "bg-warning-50 text-warning-fg-800 border border-warning-200/60";
        if (row.type === "Add-on")
          badgeColor = "bg-accent-purple-50 text-accent-purple-fg-800 border border-accent-purple-200/60";

        return (
          <span
            className={`inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full ${badgeColor}`}
          >
            {row.type}
          </span>
        );
      },
    },
    {
      key: "items",
      header: "ITEMS",
      render: (row) => (
        <span
          className="text-xs text-fg-secondary-alt truncate max-w-[180px] inline-block"
          title={row.items.map((i) => `${i.title} (${i.quantity})`).join(", ")}
        >
          {row.items[0]?.title}{" "}
          {row.items.length > 1 ? `+${row.items.length - 1} more` : ""}
        </span>
      ),
    },
    {
      key: "amount",
      header: "AMOUNT",
      align: "right",
      render: (row) => (
        <span className="text-xs font-mono font-bold text-fg-alt tabular-nums">
          ${(row.amount || 0).toFixed(2)}
        </span>
      ),
    },
    {
      key: "paymentStatus",
      header: "PAYMENT",
      render: (row) => {
        if (row.paymentStatus === "Paid") {
          return (
            <span className="text-[11px] font-semibold text-success-fg-700 bg-success-50 px-2 py-0.5 rounded-full border border-success-200/60">
              Paid
            </span>
          );
        }
        if (row.paymentStatus === "Pending") {
          return (
            <span className="text-[11px] font-semibold text-warning-fg-700 bg-warning-50 px-2 py-0.5 rounded-full border border-warning-200/60">
              Pending
            </span>
          );
        }
        if (row.paymentStatus === "Refunded") {
          return (
            <span className="text-[11px] font-semibold text-accent-rose-fg-700 bg-accent-rose-50 px-2 py-0.5 rounded-full border border-accent-rose-200/60">
              Refunded
            </span>
          );
        }
        return (
          <span className="text-[11px] font-medium text-fg-tertiary bg-surface-muted px-2 py-0.5 rounded-full">
            {row.paymentStatus}
          </span>
        );
      },
    },
    {
      key: "paymentMethod",
      header: "PAYMENT METHOD",
      render: (row) => (
        <span className="text-xs text-fg-tertiary-alt font-mono text-[11px] tabular-nums">
          {row.paymentMethod}
        </span>
      ),
    },
  ];

  // Exact same table columns as AdminSubscriptions.tsx
  const subscriptionColumns: TableColumn<AdminSubscriptionItem>[] = [
    {
      key: "orgCode",
      header: "ORG ID",
      render: (row) => (
        <span className="font-mono text-xs font-medium text-fg-tertiary tabular-nums">
          {row.orgCode}
        </span>
      ),
    },
    {
      key: "orgName",
      header: "ORGANIZATION",
      render: (row) => (
        <span
          className="text-xs font-medium text-fg-alt truncate max-w-[170px] block"
          title={row.orgName}
        >
          {row.orgName}
        </span>
      ),
    },
    {
      key: "planName",
      header: "CURRENT PLAN",
      render: (row) => (
        <span className="text-xs font-semibold text-fg-soft">{row.planName}</span>
      ),
    },
    {
      key: "billingCycle",
      header: "CYCLE",
      render: (row) => (
        <span className="text-xs text-fg-tertiary-alt font-medium">
          {row.billingCycle}
        </span>
      ),
    },
    {
      key: "status",
      header: "STATUS",
      render: (row) => {
        if (row.status === "Active") {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success-fg-700 bg-success-50 px-2 py-0.5 rounded-full border border-success-200/60">
              <span className="w-1.5 h-1.5 rounded-full bg-success-500 animate-pulse" />
              Active
            </span>
          );
        }
        if (row.status === "Trial") {
          return (
            <span className="inline-flex items-center text-[11px] font-semibold text-primary-fg-700 bg-primary-50 px-2 py-0.5 rounded-full border border-primary-200/60">
              Trial
            </span>
          );
        }
        if (row.status === "Past due") {
          return (
            <span className="inline-flex items-center text-[11px] font-semibold text-accent-rose-fg-700 bg-accent-rose-50 px-2 py-0.5 rounded-full border border-accent-rose-200/60">
              Past Due
            </span>
          );
        }
        return (
          <span className="inline-flex items-center text-[11px] font-medium text-fg-tertiary bg-surface-muted px-2 py-0.5 rounded-full">
            {row.status}
          </span>
        );
      },
    },
    {
      key: "mrr",
      header: "MRR",
      align: "right",
      render: (row) => (
        <span className="text-xs font-mono font-bold text-fg-alt tabular-nums">
          ${(row.mrr || 0).toFixed(2)}
        </span>
      ),
    },
    {
      key: "creditsIncluded",
      header: "CREDITS USAGE",
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="text-xs text-fg-secondary-alt font-mono tabular-nums">
            {row.creditsUsed.toLocaleString()} / {row.creditsIncluded.toLocaleString()}
          </span>
        </div>
      ),
    },
    {
      key: "renewalDate",
      header: "RENEWAL / TRIAL END",
      render: (row) => (
        <span className="text-xs text-fg-tertiary-alt font-mono tabular-nums whitespace-nowrap">
          {new Date(row.renewalDate).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
      ),
    },
  ];

  // Exact same table columns as AdminIntegrationRequests.tsx
  const requestColumns: TableColumn<IntegrationRequest>[] = [
    {
      id: "subject",
      header: "SUBJECT",
      width: "24%",
      render: (r) => (
        <span className="text-xs font-semibold text-fg truncate block max-w-[280px]">
          {r.subject}
        </span>
      ),
    },
    {
      id: "integration",
      header: "INTEGRATION",
      width: "14%",
      render: (r) => (
        <span className="text-xs font-medium text-fg-secondary">{r.integrationName}</span>
      ),
    },
    {
      id: "org",
      header: "ORGANIZATION",
      width: "15%",
      render: (r) => (
        <span className="text-xs text-fg-secondary">{r.orgName || r.orgId}</span>
      ),
    },
    {
      id: "by",
      header: "REQUESTED BY",
      width: "15%",
      render: (r) => <span className="text-xs text-fg-secondary">{r.requestedBy.name}</span>,
    },
    {
      id: "date",
      header: "DATE",
      width: "10%",
      render: (r) => (
        <span className="text-xs tabular-nums text-fg-tertiary">
          {new Date(r.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </span>
      ),
    },
    {
      id: "status",
      header: "STATUS",
      width: "10%",
      render: (r) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
            REQUEST_CHIP_STYLES[r.status]
          }`}
        >
          {STATUS_LABEL[r.status]}
        </span>
      ),
    },
    {
      id: "assigned",
      header: "ASSIGNED TO",
      width: "12%",
      render: (r) => (
        <span className="text-xs text-fg-tertiary">
          {adminUsers.find((a) => a.id === r.assignedTo)?.name || "—"}
        </span>
      ),
    },
  ];

  // Exact same table columns as AdminSupportTickets.tsx
  const ticketColumns: TableColumn<SupportTicket>[] = [
    {
      id: "ticketCode",
      header: "Ticket ID",
      width: "120px",
      render: (t) => (
        <span className="font-mono text-xs font-bold text-fg-soft">{t.ticketCode}</span>
      ),
    },
    {
      id: "subject",
      header: "Subject",
      width: "28%",
      render: (t) => (
        <span className="text-xs font-semibold text-fg truncate block max-w-[300px]">
          {t.subject}
        </span>
      ),
    },
    {
      id: "type",
      header: "Type",
      width: "140px",
      render: (t) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted text-fg-secondary border border-line/80 whitespace-nowrap">
          {t.type}
        </span>
      ),
    },
    {
      id: "organizationName",
      header: "Organization",
      width: "180px",
      render: (t) => (
        <span className="text-xs font-medium text-fg-secondary truncate block">
          {t.organizationName}
        </span>
      ),
    },
    {
      id: "raisedByName",
      header: "Raised By",
      width: "150px",
      render: (t) => (
        <span className="text-xs text-fg-tertiary truncate block">{t.raisedByName}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      width: "120px",
      render: (t) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
            TICKET_STATUS_STYLES[t.status]
          }`}
        >
          {t.status}
        </span>
      ),
    },
    {
      id: "createdAt",
      header: "Created",
      width: "130px",
      render: (t) => (
        <span className="text-xs font-medium text-fg-tertiary-alt tabular-nums whitespace-nowrap">
          {new Date(t.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
            year: "numeric",
          })}
        </span>
      ),
    },
  ];

  const initials = resolvedOrg.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  const sectionMeta: Record<
    SummarySectionId,
    { title: string; badge?: string; content: React.ReactNode }
  > = {
    overview: {
      title: "Organization Overview",
      content: (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-fg-subtle">Organization Name</span>
            <p className="font-semibold text-fg mt-0.5">{resolvedOrg.name}</p>
          </div>
          <div>
            <span className="text-fg-subtle">Org ID</span>
            <p className="font-mono font-semibold text-fg-soft mt-0.5">
              {resolvedOrg.orgCode}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Email</span>
            <p className="font-medium text-fg-soft mt-0.5 break-all">
              {resolvedOrg.email || "—"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Website</span>
            <p className="font-medium text-fg-soft mt-0.5 break-all">
              {resolvedOrg.website || "—"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Country</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.country || "—"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Currency</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.currency || "—"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">No. of Users</span>
            <p className="font-semibold text-fg mt-0.5 tabular-nums">
              {resolvedOrg.usersCount ?? 0}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Last Activity</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.lastActivity || "Recently"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Created</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.createdDate || "—"}
            </p>
          </div>
        </div>
      ),
    },
    source: {
      title: "Source & Devices",
      badge: resolvedOrg.source || "Website Signup",
      content: (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-fg-subtle">Source</span>
            <p className="font-semibold text-fg mt-0.5">
              {resolvedOrg.source || "Website Signup"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Channel</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.sourceDetails?.channel || "Organic Web"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Devices Installed</span>
            <p className="font-semibold text-fg mt-0.5 tabular-nums">
              {resolvedOrg.devicesInstalled ?? 4}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Devices Logged In</span>
            <p className="font-semibold text-fg mt-0.5 tabular-nums">
              {resolvedOrg.devicesLoggedIn ?? 3}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">App Platforms</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.appPlatforms || "Web, iOS"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Referrer</span>
            <p className="font-medium text-fg-soft mt-0.5 truncate">
              {resolvedOrg.sourceDetails?.referrer || "mantraassist.com"}
            </p>
          </div>
        </div>
      ),
    },
    industry: {
      title: "Industry, AI Voice & Plan",
      content: (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-fg-subtle">Industry Category</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.industryCategory || "—"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Industry</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.industry || "—"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Specialty</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.specialty || resolvedOrg.serviceCategory || "—"}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">AI Voice Provider</span>
            <p className="font-semibold text-fg mt-0.5">{currentProvider}</p>
          </div>
          <div>
            <span className="text-fg-subtle">Assigned Plan</span>
            <p className="font-semibold text-fg mt-0.5">
              {planName}
              {resolvedOrg.assignedPlanCategory
                ? ` (${resolvedOrg.assignedPlanCategory})`
                : ""}
            </p>
          </div>
          <div>
            <span className="text-fg-subtle">Telephony Choice</span>
            <p className="font-medium text-fg-soft mt-0.5">
              {resolvedOrg.telephonyChoice || "default"}
            </p>
          </div>
        </div>
      ),
    },
    operations: {
      title: "Operations, Locations & Team",
      content: (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-fg-subtle">Team Size</span>
              <p className="font-medium text-fg-soft mt-0.5">
                {resolvedOrg.teamSize || "—"}
              </p>
            </div>
            <div>
              <span className="text-fg-subtle">Primary Location</span>
              <p className="font-medium text-fg-soft mt-0.5">
                {resolvedOrg.primaryLocation || locations[0] || "—"}
              </p>
            </div>
            <div>
              <span className="text-fg-subtle">Operating Hours</span>
              <p className="font-medium text-fg-soft mt-0.5">
                {resolvedOrg.operatingHours || "—"}
              </p>
            </div>
            <div>
              <span className="text-fg-subtle">Call Volume</span>
              <p className="font-medium text-fg-soft mt-0.5">
                {resolvedOrg.callVolume || "—"}
              </p>
            </div>
            <div>
              <span className="text-fg-subtle">International Calls</span>
              <p className="font-medium text-fg-soft mt-0.5">
                {resolvedOrg.internationalCalls ? "Yes" : "No"}
              </p>
            </div>
            <div>
              <span className="text-fg-subtle">Responsible Members</span>
              <p className="font-medium text-fg-soft mt-0.5">
                {responsibleMembers.length > 0
                  ? responsibleMembers.map((m) => m.name).join(", ")
                  : "Unassigned"}
              </p>
            </div>
          </div>

          {resolvedOrg.primaryRequirements &&
            resolvedOrg.primaryRequirements.length > 0 && (
              <div className="pt-3 border-t border-line-subtle">
                <span className="text-[11px] text-fg-subtle block mb-1.5">
                  Primary Requirements
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {resolvedOrg.primaryRequirements.map((req) => (
                    <span
                      key={req}
                      className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface-muted text-fg-secondary border border-line/80"
                    >
                      {req}
                    </span>
                  ))}
                </div>
              </div>
            )}

          {resolvedOrg.uploadedDocuments &&
            resolvedOrg.uploadedDocuments.length > 0 && (
              <div className="pt-3 border-t border-line-subtle">
                <span className="text-[11px] text-fg-subtle block mb-1.5">
                  Knowledge Base Documents
                </span>
                <div className="flex flex-wrap gap-2">
                  {resolvedOrg.uploadedDocuments.map((doc) => (
                    <span
                      key={doc.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-surface-subtle text-fg-secondary border border-line"
                    >
                      <FileText className="w-3 h-3 text-fg-muted" />
                      <span>{doc.name}</span>
                      <span className="text-fg-subtle">({doc.sizeLabel})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
        </div>
      ),
    },
  };

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-scrim/30 z-40" onClick={onClose} />

      {/* Drawer panel (Matches ContactDetailDrawer / ClientProfile) */}
      <div
        data-drawer-panel
        className="fixed right-0 top-0 h-full w-[92vw] lg:w-[84vw] xl:w-[76vw] max-w-[1340px] min-w-[780px] bg-surface-subtle z-50 shadow-2xl flex flex-col overflow-visible border-l border-line/80"
      >
        {/* Floating Outside-Left Action Rail */}
        <div className="absolute top-4 -left-10 z-50 flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-l-full bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis shadow-lg flex items-center justify-center transition-colors cursor-pointer"
            title="Close (Esc)"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pearl-White Header: organization identity + action buttons */}
        <div className="px-7 pt-5 pb-3 flex-shrink-0 bg-surface-subtle-alt">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <div
                className="w-12 h-12 bg-gradient-to-br from-brand to-primary-800-alt5 text-fg-on-emphasis rounded-full flex items-center justify-center text-base font-bold flex-shrink-0 shadow-sm"
                style={{ fontFamily: "DM Sans, sans-serif" }}
              >
                {initials || "OR"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2
                    className="text-[17px] font-bold text-fg truncate leading-snug"
                    style={{ fontFamily: "DM Sans, sans-serif" }}
                  >
                    {resolvedOrg.name}
                  </h2>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      statusBadgeStyles[resolvedOrg.status] || statusBadgeStyles.Active
                    }`}
                  >
                    {resolvedOrg.status}
                  </span>
                </div>
                <p
                  className="text-xs text-fg-subtle mt-0.5 truncate"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {[
                    resolvedOrg.orgCode,
                    resolvedOrg.email,
                    resolvedOrg.specialty || resolvedOrg.industry,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            {/* Header Actions: Change Voice Provider + Disable/Enable Organization */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowVoiceMenu((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-fg-secondary transition-colors cursor-pointer shadow-2xs"
                >
                  <Mic className="w-3.5 h-3.5 text-brand-fg" />
                  <span>Voice Provider: {currentProvider}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-subtle" />
                </button>
                {showVoiceMenu && (
                  <div className="absolute right-0 top-full mt-1.5 w-44 bg-surface border border-line rounded-xl shadow-xl p-1 z-50">
                    {(["LiveKit", "Dograh"] as const).map((prov) => (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => handleChangeVoiceProvider(prov)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          currentProvider === prov
                            ? "bg-primary-50 text-primary-fg-700"
                            : "text-fg-secondary hover:bg-surface-subtle"
                        }`}
                      >
                        <span>{prov}</span>
                        {currentProvider === prov && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-fg-600" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleToggleDisableOrg}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer shadow-2xs ${
                  isDisabled
                    ? "bg-success-50 hover:bg-success-100 text-success-fg-700 border-success-200"
                    : "bg-accent-rose-50 hover:bg-accent-rose-100 text-accent-rose-fg-700 border-accent-rose-200"
                }`}
              >
                {isDisabled ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Enable Organization</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Disable Organization</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Clean SaaS Tab Navigation */}
        <div className="border-b border-line-subtle overflow-x-auto flex-shrink-0 bg-surface-subtle-alt px-7">
          <div className="flex items-center gap-7">
            {(
              [
                { id: "summary" as const, label: "Summary" },
                { id: "orders" as const, label: "Orders & Subscription" },
                { id: "support" as const, label: "Support" },
                { id: "calls" as const, label: "Calls" },
                { id: "integrations" as const, label: "Integrations" },
              ] as const
            ).map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-3 text-[13px] whitespace-nowrap transition-colors relative cursor-pointer ${
                    isSelected
                      ? "text-brand-fg font-semibold"
                      : "text-fg-subtle hover:text-fg-secondary font-medium"
                  }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {tab.label}
                  {isSelected && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-6 relative flex-1 overflow-y-auto bg-surface-subtle">
          {/* ── Summary Tab (DraggableOverviewSections UI + Collapsible Org Activity Shutter) ── */}
          {activeTab === "summary" && (
            <div className="flex flex-col lg:flex-row gap-6 items-start relative">
              {/* LEFT COLUMN: Draggable Sections matching DraggableOverviewSections UI */}
              <div className="flex-1 min-w-0 space-y-4 w-full transition-all duration-300">
                <AbdmPlatformSwitch orgId={resolvedOrg.id} country={resolvedOrg.country} />
                {sectionOrder.map((secId, sIdx) => {
                  const sec = sectionMeta[secId];
                  const isCollapsed = Boolean(collapsedSections[secId]);
                  const isDragged = draggedSectionIdx === sIdx;
                  const isDragOver = dragOverSectionIdx === sIdx && draggedSectionIdx !== sIdx;

                  return (
                    <div
                      key={secId}
                      draggable
                      onDragStart={() => setDraggedSectionIdx(sIdx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverSectionIdx !== sIdx) setDragOverSectionIdx(sIdx);
                      }}
                      onDragLeave={() => setDragOverSectionIdx(null)}
                      onDrop={() => handleSectionDrop(sIdx)}
                      onDragEnd={() => {
                        setDraggedSectionIdx(null);
                        setDragOverSectionIdx(null);
                      }}
                      className={`bg-surface rounded-xl border transition-all shadow-xs overflow-hidden ${
                        isDragged
                          ? "opacity-40 border-2 border-dashed border-primary-500"
                          : isDragOver
                            ? "border-primary-500 ring-2 ring-primary-500/20 bg-primary-50/30"
                            : "border-line hover:border-line-strong"
                      }`}
                    >
                      {/* Section Header (Matches DraggableOverviewSections) */}
                      <div className="p-4 border-b border-line-subtle flex items-center justify-between gap-3 bg-surface">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="cursor-grab active:cursor-grabbing text-fg-faint hover:text-fg-tertiary transition-colors p-1 -ml-1 rounded"
                            title="Drag to reorder this section"
                          >
                            <GripVertical className="w-4 h-4" />
                          </span>
                          <h3
                            className="text-xs font-bold text-fg-secondary uppercase tracking-wider truncate"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            {sec.title}
                          </h3>
                          {sec.badge && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary-50 text-primary-fg-700 border border-primary-200/80">
                              {sec.badge}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSectionCollapse(secId)}
                          className="p-1 rounded-lg text-fg-subtle hover:text-fg hover:bg-surface-muted transition-colors cursor-pointer"
                          title={isCollapsed ? "Expand section" : "Collapse section"}
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform duration-200 ${
                              isCollapsed ? "-rotate-90" : ""
                            }`}
                          />
                        </button>
                      </div>

                      {!isCollapsed && <div className="p-4">{sec.content}</div>}
                    </div>
                  );
                })}
              </div>

              {/* RIGHT COLUMN: Animated Collapsible Organization Activity Shutter */}
              <ActivitySidebarShell
                isCollapsed={isActivityCollapsed}
                onCollapsedChange={setIsActivityCollapsed}
                activities={orgActivities as any[]}
                clientId={resolvedOrg.id}
                clientName={resolvedOrg.name}
                clientEmail={resolvedOrg.email}
                exportFilenamePrefix={resolvedOrg.name}
                motionKeyPrefix="admin-org"
              >
                <div className="w-full min-w-[360px] bg-surface rounded-xl border border-line p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4
                      className="text-xs font-bold text-fg-secondary uppercase tracking-wider flex items-center gap-1.5"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <ActivityIcon className="w-3.5 h-3.5 text-brand-fg" />
                      <span>Organization Activity</span>
                    </h4>
                  </div>

                  {/* Organization Activity Filter Pills */}
                  <div className="flex items-center gap-1 flex-wrap">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "orders", label: "Orders" },
                        { id: "users", label: "Users" },
                        { id: "support", label: "Support" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setActivityFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                          activityFilter === f.id
                            ? "bg-emphasis-soft-alt3 text-fg-on-emphasis"
                            : "bg-surface-muted text-fg-tertiary hover:text-fg"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Organization-level Activity Timeline */}
                  <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                    {filteredActivities.length === 0 ? (
                      <p className="text-xs text-fg-subtle py-6 text-center">
                        No organization activity yet.
                      </p>
                    ) : (
                      filteredActivities.map((item) => {
                        const icon =
                          item.category === "orders" ? (
                            <ShoppingCart className="w-3.5 h-3.5 text-primary-fg-600" />
                          ) : item.category === "users" ? (
                            <UserPlus className="w-3.5 h-3.5 text-success-fg-600" />
                          ) : (
                            <Ticket className="w-3.5 h-3.5 text-warning-fg-600" />
                          );
                        return (
                          <div
                            key={item.id}
                            className="p-3 rounded-xl border border-line-subtle bg-surface-subtle/60 space-y-1"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-6 h-6 rounded-lg bg-surface border border-line flex items-center justify-center shrink-0">
                                  {icon}
                                </span>
                                <span className="text-xs font-semibold text-fg truncate">
                                  {item.title}
                                </span>
                              </div>
                              <span className="text-[10px] text-fg-subtle whitespace-nowrap tabular-nums">
                                {new Date(item.timestamp).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                })}
                              </span>
                            </div>
                            <p className="text-[11px] text-fg-secondary pl-8 leading-relaxed">
                              {item.description}
                            </p>
                            <p className="text-[10px] text-fg-subtle pl-8">
                              By {item.actor}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </ActivitySidebarShell>
            </div>
          )}

          {/* ── Orders & Subscription Tab (with PageTopBar + Search + Toggles) ── */}
          {activeTab === "orders" && (
            <div className="space-y-4">
              <PageTopBar
                searchQuery={ordersSearch}
                onSearchChange={setOrdersSearch}
                searchPlaceholder={
                  ordersSubTab === "orders"
                    ? "Search order ID, items, or payment method..."
                    : "Search plan, status, or billing cycle..."
                }
                leftElement={
                  <div className="inline-flex items-center p-0.5 bg-surface-muted-alt/80 border border-line-alt/80 rounded-xl gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setOrdersSubTab("orders")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        ordersSubTab === "orders"
                          ? "bg-surface text-fg shadow-2xs border border-line-alt/60"
                          : "text-fg-tertiary hover:text-fg"
                      }`}
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>Orders ({orgOrders.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrdersSubTab("subscription")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        ordersSubTab === "subscription"
                          ? "bg-surface text-fg shadow-2xs border border-line-alt/60"
                          : "text-fg-tertiary hover:text-fg"
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Subscription ({orgSubscriptions.length})</span>
                    </button>
                  </div>
                }
                onClearAllFilters={() => setOrdersSearch("")}
              />

              {ordersSubTab === "orders" ? (
                <TableComponent
                  data={orgOrders}
                  columns={orderColumns}
                  keyExtractor={(item) => item.id}
                  emptyState={{
                    icon: ShoppingCart,
                    title: "No orders for this organization",
                    description: "Orders placed by this organization will appear here.",
                  }}
                />
              ) : (
                <TableComponent
                  data={orgSubscriptions}
                  columns={subscriptionColumns}
                  keyExtractor={(item) => item.id}
                  emptyState={{
                    icon: CreditCard,
                    title: "No subscriptions for this organization",
                    description:
                      "Active and past subscriptions for this organization will appear here.",
                  }}
                />
              )}
            </div>
          )}

          {/* ── Support Tab (with PageTopBar + Search + Toggles) ── */}
          {activeTab === "support" && (
            <div className="space-y-4">
              <PageTopBar
                searchQuery={supportSearch}
                onSearchChange={setSupportSearch}
                searchPlaceholder={
                  supportSubTab === "requests"
                    ? "Search integration requests..."
                    : "Search ticket ID, subject, or type..."
                }
                leftElement={
                  <div className="inline-flex items-center p-0.5 bg-surface-muted-alt/80 border border-line-alt/80 rounded-xl gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSupportSubTab("requests")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        supportSubTab === "requests"
                          ? "bg-surface text-fg shadow-2xs border border-line-alt/60"
                          : "text-fg-tertiary hover:text-fg"
                      }`}
                    >
                      <Plug className="w-3.5 h-3.5" />
                      <span>Request ({orgRequests.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSupportSubTab("tickets")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        supportSubTab === "tickets"
                          ? "bg-surface text-fg shadow-2xs border border-line-alt/60"
                          : "text-fg-tertiary hover:text-fg"
                      }`}
                    >
                      <Ticket className="w-3.5 h-3.5" />
                      <span>Tickets ({orgTickets.length})</span>
                    </button>
                  </div>
                }
                onClearAllFilters={() => setSupportSearch("")}
              />

              {supportSubTab === "requests" ? (
                <TableComponent
                  data={orgRequests}
                  columns={requestColumns}
                  keyExtractor={(r) => r.id}
                  emptyState={{
                    icon: Plug,
                    title: "No integration requests",
                    description:
                      "Integration requests submitted by this organization will appear here.",
                  }}
                />
              ) : (
                <TableComponent
                  data={orgTickets}
                  columns={ticketColumns}
                  keyExtractor={(t) => t.id}
                  emptyState={{
                    icon: Ticket,
                    title: "No support tickets",
                    description:
                      "Support tickets raised by this organization will appear here.",
                  }}
                />
              )}
            </div>
          )}

          {/* ── Calls Tab ── */}
          {activeTab === "calls" && (
            <AdminOrgCallsTab
              orgId={resolvedOrg.id}
              orgName={resolvedOrg.name}
            />
          )}

          {/* ── Integrations Tab ── */}
          {activeTab === "integrations" && (
            <AdminOrgIntegrationsTab
              orgId={resolvedOrg.id}
              orgName={resolvedOrg.name}
              onSwitchToCalls={() => setActiveTab("calls")}
            />
          )}
        </div>
      </div>
    </>
  );
}

export default AdminOrgDetailDrawer;
