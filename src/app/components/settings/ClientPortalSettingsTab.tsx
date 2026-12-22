import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import QRCode from "qrcode";
import {
  Activity,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  MessageSquare,
  Plus,
  Receipt,
  Sparkles,
  Star,
  Trash2,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import {
  ClientPortalFeaturesConfig,
  ClientPortalQRCode,
  DEFAULT_STARRED_FEATURES,
  deriveQRStatus,
  getQRMappings,
  getQRTaskTemplateIds,
  useClientPortalSettings,
} from "../../../lib/clientPortalSettingsStore";
import { useProcessStore } from "../../../lib/useProcessStore";
import { useTaskTemplates } from "../../../lib/taskTemplatesStore";
import { useVideoMeetings } from "../../../lib/videoMeetingsStore";
import { PageTopBar } from "../layout/PageTopBar";
import { TableColumn, TableComponent, TableRowAction } from "../ui/TableComponent";
import QRDetailDrawer from "./QRDetailDrawer";
import {
  StackPhase,
  getVisiblePortalPreviewCards,
  nextStackLoopState,
  shouldAutoAdvancePreview,
} from "./portalPreviewMeta";

const PortalPreviewCardStack = lazy(() => import("./PortalPreviewCardStack"));

export type ContactPortalSection = "features" | "teleconsulting" | "qr-codes";

export interface ClientPortalSettingsTabProps {
  orgId?: string;
  orgName?: string;
}

export function parsePortalSectionFromSearch(search: string): ContactPortalSection {
  try {
    const params = new URLSearchParams(search);
    const raw = (params.get("section") || "").toLowerCase().trim();
    if (raw === "teleconsulting" || raw === "qr-codes" || raw === "features") {
      return raw;
    }
  } catch {
    // ignore malformed query string
  }
  return "features";
}

export function buildPortalSectionUrl(href: string, section: ContactPortalSection): string {
  try {
    const url = new URL(href, "http://localhost");
    url.searchParams.set("section", section);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return `?section=${section}`;
  }
}

interface FeatureCatalogItem {
  key: keyof ClientPortalFeaturesConfig;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FEATURE_ITEMS: FeatureCatalogItem[] = [
  {
    key: "checkIn",
    label: "Visit status & check-in",
    description: "Let contacts check in for upcoming visits and view live status.",
    icon: Activity,
  },
  {
    key: "appointments",
    label: "Appointments & booking",
    description: "Allow contacts to book, reschedule, or cancel appointments.",
    icon: Calendar,
  },
  {
    key: "tasks",
    label: "Tasks & checklists",
    description: "Share assigned tasks and pre-visit checklists with contacts.",
    icon: CheckSquare,
  },
  {
    key: "documents",
    label: "Documents",
    description: "Give contacts access to shared reports, receipts, and files.",
    icon: FolderOpen,
  },
  {
    key: "forms",
    label: "Intake forms",
    description: "Let contacts complete and sign intake forms online.",
    icon: FileText,
  },
  {
    key: "messages",
    label: "Messages",
    description: "Enable direct two-way messaging with your team.",
    icon: MessageSquare,
  },
  {
    key: "billing",
    label: "Billing & payments",
    description: "Allow contacts to view invoices and pay balances online.",
    icon: Receipt,
  },
  {
    key: "resources",
    label: "Resources",
    description: "Share educational guides and care resources with contacts.",
    icon: Sparkles,
  },
  {
    key: "careBot",
    label: "AI assistant",
    description: "Let contacts ask questions and get guided help 24/7.",
    icon: Bot,
  },
];

const CHANNEL_BADGE_STYLES: Record<string, { bg: string; text: string; letter: string }> = {
  zoom: { bg: "bg-[#EFF6FF]", text: "text-[#2563EB]", letter: "Z" },
  google_meet: { bg: "bg-[#ECFDF5]", text: "text-[#059669]", letter: "G" },
  microsoft_teams: { bg: "bg-[#EEF2FF]", text: "text-[#4F46E5]", letter: "T" },
};

function formatShortDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

interface ReadOnlyListItem {
  id: string;
  label: string;
  meta?: string;
}

function ReadOnlyListDropdown({
  items,
  ariaLabel,
}: {
  items: ReadOnlyListItem[];
  ariaLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 220,
  });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const updatePos = () => {
      if (!btnRef.current) return;
      const rect = btnRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 6,
        left: rect.left,
        width: Math.max(rect.width, 220),
      });
    };
    updatePos();
    const onDocClick = (e: MouseEvent) => {
      if (
        btnRef.current?.contains(e.target as Node) ||
        menuRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener("scroll", updatePos, true);
    window.addEventListener("resize", updatePos);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("resize", updatePos);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, [open]);

  const first = items[0];
  const extraCount = items.length - 1;

  return (
    <div onClick={(e) => e.stopPropagation()} className="inline-block">
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="h-9 px-3 rounded-md border border-[var(--border)] bg-[var(--card)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--foreground)] inline-flex items-center justify-between gap-2 min-w-[180px] max-w-[240px] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
      >
        <span className="truncate flex items-center gap-1.5 min-w-0">
          <span className="truncate">{first.label}</span>
          {extraCount > 0 && (
            <span className="shrink-0 px-1.5 py-0.5 rounded bg-[var(--muted)] text-[11px] font-semibold text-[var(--muted-foreground)]">
              +{extraCount}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: coords.top, left: coords.left, minWidth: coords.width }}
            className="fixed z-50 rounded-xl border border-[var(--border)] bg-[var(--popover)] text-[var(--popover-foreground)] shadow-xl p-1.5 max-h-60 overflow-y-auto"
          >
            {items.map((item) => (
              <div
                key={item.id}
                className="px-3 py-2 rounded-lg text-xs text-[var(--foreground)]"
              >
                <div className="font-medium">{item.label}</div>
                {item.meta && (
                  <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">{item.meta}</div>
                )}
              </div>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}

export function ClientPortalSettingsTab({ orgId, orgName }: ClientPortalSettingsTabProps) {
  const navigate = useNavigate();
  const effectiveOrgId = orgId || "org_default";
  const displayOrgName = orgName || "Eye Mantra New";
  const orgInitial = displayOrgName.trim().charAt(0).toUpperCase() || "M";

  const {
    settings,
    updateFeatures,
    updateStarredFeatures,
    updateTeleconsultDefaults,
    addQRCode,
    updateQRCode,
    removeQRCode,
  } = useClientPortalSettings(effectiveOrgId);

  const { processes } = useProcessStore();
  const { templates: taskTemplates } = useTaskTemplates();
  const { connectedProviders, accountsFor } = useVideoMeetings();

  const channels = useMemo(
    () =>
      connectedProviders.map((p) => ({
        providerId: p.id,
        name: p.name,
        color: p.color,
        letter: p.letter,
        accounts: accountsFor(p.id),
      })),
    [connectedProviders, accountsFor]
  );

  const clientWorkflows = useMemo(
    () => (processes || []).filter((p: any) => !p.entityType || p.entityType === "client" || p.entityType === "process"),
    [processes]
  );

  // URL-synced section tab state
  const [activeSection, setActiveSection] = useState<ContactPortalSection>(() =>
    typeof window !== "undefined" ? parsePortalSectionFromSearch(window.location.search) : "features"
  );

  useEffect(() => {
    const onPopState = () => {
      setActiveSection(parsePortalSectionFromSearch(window.location.search));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Copy portal link button state
  const [linkCopied, setLinkCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const portalUrl = useMemo(() => {
    const path = `/patient/login?org=${encodeURIComponent(effectiveOrgId)}`;
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
  }, [effectiveOrgId]);

  const handlePreviewPortal = () => {
    window.open(`/patient/login?org=${encodeURIComponent(effectiveOrgId)}`, "_blank", "noopener,noreferrer");
  };

  const handleCopyPortalLink = async () => {
    try {
      await navigator.clipboard.writeText(portalUrl);
    } catch {
      // Fallback ignored if clipboard blocked
    }
    setLinkCopied(true);
    toast.success("Contact Portal link copied");
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setLinkCopied(false), 1600);
  };

  // Tab 1: Features catalog
  const enabledFeatureCount = useMemo(
    () => FEATURE_ITEMS.filter((f) => Boolean(settings.features[f.key])).length,
    [settings.features]
  );

  const starredFeatures = settings.starredFeatures ?? DEFAULT_STARRED_FEATURES;

  const handleToggleStar = (key: keyof ClientPortalFeaturesConfig) => {
    const isStarred = starredFeatures.includes(key);
    const next = isStarred
      ? starredFeatures.filter((k) => k !== key)
      : [...starredFeatures, key];
    updateStarredFeatures(next);
  };

  const handleToggleFeature = (item: FeatureCatalogItem) => {
    const prev = Boolean(settings.features[item.key]);
    try {
      updateFeatures({ [item.key]: !prev });
    } catch {
      updateFeatures({ [item.key]: prev });
      toast.error(`Failed to update ${item.label}`);
    }
  };

  // Tab 2: Teleconsulting settings (draft + dirty tracking)
  const savedChannelId = settings.defaultTeleconsultChannelId || channels[0]?.providerId || "";
  const savedAccountId = useMemo(() => {
    if (settings.defaultTeleconsultAccountId) return settings.defaultTeleconsultAccountId;
    const ch = channels.find((c) => c.providerId === savedChannelId);
    return ch?.accounts.find((a) => a.isDefault)?.id || ch?.accounts[0]?.id || "";
  }, [channels, savedChannelId, settings.defaultTeleconsultAccountId]);

  const [draftChannelId, setDraftChannelId] = useState<string>(savedChannelId);
  const [draftAccountId, setDraftAccountId] = useState<string>(savedAccountId);

  useEffect(() => {
    setDraftChannelId(savedChannelId);
    setDraftAccountId(savedAccountId);
  }, [savedChannelId, savedAccountId]);

  const isTeleconsultDirty =
    draftChannelId !== savedChannelId ||
    draftAccountId !== savedAccountId;

  const selectedChannelObj = useMemo(
    () => channels.find((c) => c.providerId === draftChannelId) || null,
    [channels, draftChannelId]
  );

  const handleSelectChannel = (providerId: string) => {
    setDraftChannelId(providerId);
    const ch = channels.find((c) => c.providerId === providerId);
    const defAcc = ch?.accounts.find((a) => a.isDefault)?.id || ch?.accounts[0]?.id || "";
    setDraftAccountId(defAcc);
  };

  const handleSaveTeleconsult = () => {
    updateTeleconsultDefaults(draftChannelId || undefined, draftAccountId || undefined);
    toast.success("Teleconsulting settings saved");
  };

  // Tab switching with URL sync + unsaved changes guard
  const tabRefs = useRef<Record<ContactPortalSection, HTMLButtonElement | null>>({
    features: null,
    teleconsulting: null,
    "qr-codes": null,
  });

  const switchSection = useCallback(
    (next: ContactPortalSection) => {
      if (next === activeSection) return;
      if (activeSection === "teleconsulting" && isTeleconsultDirty) {
        const discard = window.confirm("You have unsaved teleconsulting changes. Discard them and switch tabs?");
        if (!discard) return;
        setDraftChannelId(savedChannelId);
        setDraftAccountId(savedAccountId);
      }
      setActiveSection(next);
      if (typeof window !== "undefined") {
        const nextUrl = buildPortalSectionUrl(window.location.href, next);
        window.history.replaceState(null, "", nextUrl);
      }
    },
    [activeSection, isTeleconsultDirty, savedAccountId, savedChannelId]
  );

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const order: ContactPortalSection[] = ["features", "teleconsulting", "qr-codes"];
    let targetIdx: number | null = null;
    if (e.key === "ArrowRight") targetIdx = (idx + 1) % order.length;
    else if (e.key === "ArrowLeft") targetIdx = (idx - 1 + order.length) % order.length;
    else if (e.key === "Home") targetIdx = 0;
    else if (e.key === "End") targetIdx = order.length - 1;
    if (targetIdx !== null) {
      e.preventDefault();
      const target = order[targetIdx];
      switchSection(target);
      tabRefs.current[target]?.focus();
    }
  };

  // Tab 3: QR codes + Drawer
  const [qrSearchQuery, setQrSearchQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingQR, setEditingQR] = useState<ClientPortalQRCode | null>(null);
  const lastOpenerRef = useRef<HTMLElement | null>(null);

  const filteredQRCodes = useMemo(() => {
    const q = qrSearchQuery.trim().toLowerCase();
    if (!q) return settings.qrCodes;
    return settings.qrCodes.filter((qr) => {
      if ((qr.name || "").toLowerCase().includes(q)) return true;
      const wfs = getQRMappings(qr);
      return wfs.some((m) => (m.pipelineName || "").toLowerCase().includes(q));
    });
  }, [settings.qrCodes, qrSearchQuery]);

  const openCreateDrawer = (e?: React.MouseEvent<HTMLElement>) => {
    lastOpenerRef.current = (e?.currentTarget as HTMLElement) || (document.activeElement as HTMLElement | null);
    setDrawerMode("create");
    setEditingQR(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (qr: ClientPortalQRCode, opener?: HTMLElement | null) => {
    lastOpenerRef.current = opener || (document.activeElement as HTMLElement | null);
    setDrawerMode("edit");
    setEditingQR(qr);
    setDrawerOpen(true);
  };

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    const opener = lastOpenerRef.current;
    if (opener && typeof opener.focus === "function") {
      window.setTimeout(() => opener.focus(), 0);
    }
  };

  const handleSaveQR = (
    payload: Omit<ClientPortalQRCode, "id" | "createdAt">,
    editingId: string | null
  ) => {
    if (editingId) {
      updateQRCode(editingId, payload);
      toast.success("QR code updated");
    } else {
      addQRCode(payload);
      toast.success("QR code created");
    }
    handleCloseDrawer();
  };

  const getQRRegisterUrl = useCallback(
    (qr: ClientPortalQRCode) => {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const pipeline = getQRMappings(qr)[0]?.pipelineId || "";
      const params = new URLSearchParams({ qr: qr.id, org: effectiveOrgId, pipeline });
      return `${origin}/patient/register?${params.toString()}`;
    },
    [effectiveOrgId]
  );

  const handleDownloadQR = async (qr: ClientPortalQRCode) => {
    const url = getQRRegisterUrl(qr);
    try {
      const dataUrl = await QRCode.toDataURL(url, { width: 512, margin: 2 });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${(qr.name || "qr-code").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
      a.click();
      toast.success("QR PNG downloaded");
    } catch {
      toast.error("Failed to generate QR image");
    }
  };

  const handleCopyQRLink = async (qr: ClientPortalQRCode) => {
    const url = getQRRegisterUrl(qr);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("QR link copied");
    } catch {
      toast.error("Failed to copy link");
    }
  };

  const handleDeleteQR = (qr: ClientPortalQRCode) => {
    if (!window.confirm(`Delete QR code "${qr.name}"? Printed copies will stop working.`)) return;
    removeQRCode(qr.id);
    toast.success("QR code deleted");
  };

  const qrColumns: TableColumn<ClientPortalQRCode>[] = useMemo(
    () => [
      {
        id: "name",
        header: "Name",
        render: (row) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEditDrawer(row, e.currentTarget);
            }}
            className="text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--ring)] rounded"
          >
            <div className="text-[13px] font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
              {row.name}
            </div>
          </button>
        ),
      },
      {
        id: "workflows",
        header: "Workflows",
        render: (row) => {
          const mappings = getQRMappings(row);
          if (mappings.length === 0) {
            return <span className="text-xs text-[var(--muted-foreground)]">—</span>;
          }
          return (
            <ReadOnlyListDropdown
              ariaLabel={`View workflows for ${row.name}`}
              items={mappings.map((m, idx) => ({
                id: `${m.pipelineId}-${idx}`,
                label: m.pipelineName,
                meta: m.stageName ? `Stage: ${m.stageName}` : undefined,
              }))}
            />
          );
        },
      },
      {
        id: "templates",
        header: "Task templates",
        render: (row) => {
          const ids = getQRTaskTemplateIds(row);
          if (ids.length === 0) {
            return <span className="text-xs text-[var(--muted-foreground)]">None</span>;
          }
          return (
            <ReadOnlyListDropdown
              ariaLabel={`View task templates for ${row.name}`}
              items={ids.map((id) => {
                const tpl = taskTemplates.find((t: any) => t.id === id);
                return {
                  id,
                  label: tpl?.title || id,
                };
              })}
            />
          );
        },
      },
      {
        id: "scans",
        header: "Scans",
        align: "right",
        render: (row) => (
          <span className="font-mono tabular-nums text-xs font-semibold text-[var(--foreground)]">
            {row.scanCount ?? 0}
          </span>
        ),
      },
      {
        id: "created",
        header: "Created",
        render: (row) => <span className="text-xs text-[var(--muted-foreground)]">{formatShortDate(row.createdAt)}</span>,
      },
      {
        id: "status",
        header: "Status",
        render: (row) => {
          const status = deriveQRStatus(row);
          const badgeClass =
            status === "Active"
              ? "bg-[var(--success-bg)] text-[var(--success-fg)] border-[var(--success-border)]"
              : status === "Paused"
              ? "bg-[var(--warning-bg)] text-[var(--warning-fg)] border-[var(--warning-border)]"
              : "bg-[var(--muted)] text-[var(--muted-foreground)] border-[var(--border)]";
          return (
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass}`}>
              {status}
            </span>
          );
        },
      },
      {
        id: "link",
        header: "Link",
        render: (row) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              window.open(getQRRegisterUrl(row), "_blank", "noopener,noreferrer");
            }}
            className="text-xs font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
          >
            <span>Open link</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        ),
      },
      {
        id: "open",
        header: "",
        align: "right",
        width: "44px",
        render: (row) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEditDrawer(row, e.currentTarget);
            }}
            aria-label={`Edit ${row.name}`}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        ),
      },
    ],
    [effectiveOrgId, taskTemplates]
  );

  const qrRowActions: TableRowAction<ClientPortalQRCode>[] = useMemo(
    () => [
      {
        label: "Download",
        icon: <Download className="w-3.5 h-3.5" />,
        onClick: (row) => handleDownloadQR(row),
      },
      {
        label: "Copy link",
        icon: <Copy className="w-3.5 h-3.5" />,
        onClick: (row) => handleCopyQRLink(row),
      },
      {
        label: "Delete",
        icon: <Trash2 className="w-3.5 h-3.5" />,
        isDanger: true,
        onClick: (row) => handleDeleteQR(row),
      },
    ],
    [effectiveOrgId]
  );

  // Banner preview stack state
  const bannerRef = useRef<HTMLElement | null>(null);
  const [hasPainted, setHasPainted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const [isStackPaused, setIsStackPaused] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== "undefined" ? document.hidden : false
  );
  const [isBannerInView, setIsBannerInView] = useState(true);
  const [stackCount, setStackCount] = useState(0);
  const [phase, setPhase] = useState<StackPhase>("resting");
  const [holdMsOverride, setHoldMsOverride] = useState<number | null>(null);
  const [reducedHighlightedIdx, setReducedHighlightedIdx] = useState(0);

  const { cards: previewCards, isStaticFallback } = useMemo(
    () => getVisiblePortalPreviewCards(settings.features),
    [settings.features]
  );

  useEffect(() => {
    setHoldMsOverride(null);
    if (isStaticFallback) {
      setStackCount(1);
      setPhase("holding");
    } else if (reducedMotion) {
      setStackCount(previewCards.length);
      setPhase("holding");
      setReducedHighlightedIdx(0);
    } else {
      setStackCount(0);
      setPhase("resting");
    }
  }, [previewCards.length, isStaticFallback, reducedMotion]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setHasPainted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    const onVis = () => setIsTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const el = bannerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsBannerInView(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const canAutoAdvance = shouldAutoAdvancePreview({
    cardCount: previewCards.length,
    isStaticFallback,
    reducedMotion,
    isPaused: isStackPaused,
    isTabHidden,
    isInView: isBannerInView,
  });

  useEffect(() => {
    if (!hasPainted || !canAutoAdvance) return;

    const { next, delayMs } = nextStackLoopState(
      { stackCount, phase },
      previewCards.length
    );
    const waitMs = holdMsOverride ?? delayMs;

    const timer = window.setTimeout(() => {
      setHoldMsOverride(null);
      setStackCount(next.stackCount);
      setPhase(next.phase);
    }, waitMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [hasPainted, canAutoAdvance, stackCount, phase, holdMsOverride, previewCards.length]);

  const handleSelectPreviewCard = (targetIdx: number) => {
    if (reducedMotion) {
      setReducedHighlightedIdx(targetIdx);
      return;
    }
    setPhase("stacking");
    setStackCount(targetIdx + 1);
    setHoldMsOverride(3000);
  };

  const isHoldState = !reducedMotion && !isStaticFallback && phase === "holding";
  const activeFeatureCard = reducedMotion
    ? previewCards[reducedHighlightedIdx] || previewCards[0]
    : previewCards[Math.max(0, stackCount - 1)] || previewCards[0];

  const captionKey = isHoldState ? "hold-summary" : activeFeatureCard.id;
  const captionTitle = isHoldState
    ? "Everything your contacts need, in one link"
    : activeFeatureCard.title;
  const captionText = isHoldState
    ? "Appointments, forms, payments, messages and an AI assistant."
    : activeFeatureCard.caption;

  return (
    <div className="space-y-6 font-['DM_Sans',sans-serif]">
      <style>{`
        .contact-portal-banner {
          --cpb-bg: linear-gradient(135deg, color-mix(in oklab, var(--primary) 8%, var(--card)) 0%, color-mix(in oklab, var(--primary) 3%, var(--background)) 100%);
          --cpb-border: color-mix(in oklab, var(--primary) 18%, var(--border));
          --cpb-glow: color-mix(in oklab, var(--primary) 22%, transparent);
          --cpb-eyebrow: var(--primary);
          --cpb-fg: var(--foreground);
          --cpb-muted: color-mix(in oklab, var(--foreground) 30%, var(--muted-foreground));
          --cpb-shadow: 0 24px 48px -16px color-mix(in oklab, var(--primary) 30%, transparent);
          --cpb-track: color-mix(in oklab, var(--foreground) 18%, transparent);
          --cpb-ghost-border: color-mix(in oklab, var(--foreground) 28%, transparent);
          --cpb-ghost-hover: color-mix(in oklab, var(--foreground) 8%, transparent);
        }
        :is(html[data-preset="classic"], html:not([data-preset])):not(.dark):not([data-theme="dark"]) .contact-portal-banner {
          --cpb-bg: linear-gradient(135deg, var(--brand-navy, #0f172a) 0%, var(--brand-navy-2, #1e3a5f) 100%);
          --cpb-border: color-mix(in oklab, var(--fg-on-emphasis, #ffffff) 14%, transparent);
          --cpb-glow: color-mix(in oklab, var(--primary) 35%, transparent);
          --cpb-eyebrow: var(--primary-fg-300-alt, #93c5fd);
          --cpb-fg: var(--fg-on-emphasis, #ffffff);
          --cpb-muted: var(--fg-faint, rgba(255, 255, 255, 0.78));
          --cpb-shadow: 0 24px 48px -16px rgba(2, 6, 23, 0.65);
          --cpb-track: rgba(255, 255, 255, 0.24);
          --cpb-ghost-border: rgba(255, 255, 255, 0.35);
          --cpb-ghost-hover: rgba(255, 255, 255, 0.12);
        }
        :is(.dark, html[data-theme="dark"]) .contact-portal-banner {
          --cpb-bg: linear-gradient(135deg, color-mix(in oklab, var(--primary) 26%, var(--background)) 0%, color-mix(in oklab, var(--primary) 10%, var(--background)) 100%);
          --cpb-border: color-mix(in oklab, var(--primary) 30%, transparent);
          --cpb-glow: color-mix(in oklab, var(--primary) 35%, transparent);
          --cpb-eyebrow: color-mix(in oklab, var(--primary) 55%, var(--fg-max));
          --cpb-fg: var(--foreground);
          --cpb-shadow: 0 24px 48px -16px color-mix(in oklab, var(--scrim) 85%, transparent);
        }
        .contact-portal-banner-ghost:hover {
          background-color: var(--cpb-ghost-hover);
        }
      `}</style>

      {/* A. Banner: What is the Contact Portal */}
      <section
        ref={bannerRef}
        aria-label="Contact Portal overview"
        style={{
          background: "var(--cpb-bg)",
          borderColor: "var(--cpb-border)",
        }}
        className="contact-portal-banner relative overflow-hidden rounded-[24px] px-6 py-8 sm:px-12 sm:py-10 min-h-[420px] border"
      >
        <div className="grid grid-cols-1 min-[960px]:grid-cols-[1fr_440px] gap-10 min-[960px]:gap-12 items-center">
          {/* Left column */}
          <div className="min-w-0 flex flex-col gap-4 sm:gap-5">
            <div
              style={{ color: "var(--cpb-eyebrow)" }}
              className="text-[11px] font-semibold tracking-[0.14em] uppercase"
            >
              CONTACT PORTAL
            </div>

            <h2
              style={{ color: "var(--cpb-fg)" }}
              className="m-0 font-['Outfit',sans-serif] text-[22px] sm:text-[26px] xl:text-[28px] leading-[1.2] font-semibold min-[960px]:whitespace-nowrap"
            >
              One secure link where your contacts help themselves
            </h2>

            <p
              style={{ color: "var(--cpb-muted)" }}
              className="m-0 text-[15px] leading-[1.6] max-w-[460px]"
            >
              Book, fill forms, pay and message your team without a phone call.
            </p>

            {/* Feature indicator row */}
            <div className="pt-1 space-y-2.5">
              <div
                key={captionKey}
                className="transition-opacity duration-200"
              >
                <div
                  style={{ color: "var(--cpb-fg)" }}
                  className="text-[14px] font-semibold"
                >
                  {captionTitle}
                </div>
                <div
                  style={{ color: "var(--cpb-muted)" }}
                  className="text-[12px] mt-0.5"
                >
                  {captionText}
                </div>
              </div>

              {!isStaticFallback && (
                <div className="flex items-center gap-2 pt-0.5">
                  {previewCards.map((card, idx) => {
                    const isFilled = reducedMotion
                      ? idx === reducedHighlightedIdx
                      : idx < stackCount;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        aria-label={`Show ${card.title} card`}
                        onClick={() => handleSelectPreviewCard(idx)}
                        style={{ backgroundColor: "var(--cpb-track)" }}
                        className="relative w-6 h-[3px] rounded-[2px] overflow-hidden cursor-pointer border-0 p-0 focus-visible:outline-2 focus-visible:outline-[var(--ring)] focus-visible:outline-offset-2"
                      >
                        <span
                          style={{ backgroundColor: "var(--cpb-fg)" }}
                          className={`block w-full h-full rounded-[2px] transition-opacity duration-200 ${
                            isFilled ? "opacity-100" : "opacity-0"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handlePreviewPortal}
                style={{
                  backgroundColor: "var(--primary)",
                  color: "var(--primary-foreground)",
                }}
                className="h-10 px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--ring)] focus-visible:outline-offset-2"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Preview portal</span>
              </button>
              <button
                type="button"
                onClick={handleCopyPortalLink}
                style={{
                  borderColor: "var(--cpb-ghost-border)",
                  color: "var(--cpb-fg)",
                }}
                className="contact-portal-banner-ghost h-10 px-4 rounded-[10px] border bg-transparent text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--ring)] focus-visible:outline-offset-2"
              >
                {linkCopied ? (
                  <Check style={{ color: "var(--success-fg)" }} className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{linkCopied ? "Link copied" : "Copy portal link"}</span>
              </button>
            </div>
          </div>

          {/* Right column: animated 5-card stack */}
          <div className="flex items-center justify-center">
            {hasPainted ? (
              <Suspense
                fallback={
                  <div
                    style={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                    }}
                    className="w-full max-w-[360px] h-[228px] rounded-[20px] border opacity-40"
                  />
                }
              >
                <PortalPreviewCardStack
                  cards={previewCards}
                  stackCount={stackCount}
                  phase={phase}
                  reducedMotion={reducedMotion}
                  onPauseChange={setIsStackPaused}
                />
              </Suspense>
            ) : (
              <div
                style={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
                className="w-full max-w-[360px] h-[228px] rounded-[20px] border opacity-40"
              />
            )}
          </div>
        </div>
      </section>

      {/* B. Underline Tabs */}
      <div className="border-b border-[var(--border)]">
        <div
          role="tablist"
          aria-label="Contact Portal sections"
          className="flex flex-wrap items-center gap-6"
        >
          {(
            [
              {
                id: "features" as const,
                label: "Features catalog",
                chip: `${enabledFeatureCount}/${FEATURE_ITEMS.length}`,
              },
              {
                id: "teleconsulting" as const,
                label: "Teleconsulting settings",
                chip: null,
              },
              {
                id: "qr-codes" as const,
                label: "QR codes",
                chip: `${settings.qrCodes.length}`,
              },
            ]
          ).map((tab, idx) => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                id={`contact-portal-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`contact-portal-panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => switchSection(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`pb-3 -mb-px inline-flex items-center gap-2 text-[13px] font-semibold border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--ring)] focus-visible:outline-offset-2 ${
                  isActive
                    ? "border-[var(--primary)] text-[var(--foreground)]"
                    : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
              >
                <span>{tab.label}</span>
                {tab.chip !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-semibold ${
                      isActive
                        ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                        : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                    }`}
                  >
                    {tab.chip}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* C. Tab Content */}
      {activeSection === "features" && (
        <div
          role="tabpanel"
          id="contact-portal-panel-features"
          aria-labelledby="contact-portal-tab-features"
          className="bg-[var(--card)] border border-[var(--border)] rounded-[20px] p-6 flex flex-col gap-6"
        >
          <h2 className="m-0 font-['Outfit',sans-serif] text-[15px] sm:text-[16px] font-medium text-[var(--foreground)] leading-snug">
            Toggle features on or off for your contacts, and star the ones you want pinned to the portal bottom bar (Scan QR is shown by default).
          </h2>

          <div className="grid grid-cols-1 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3 gap-[14px]">
            {FEATURE_ITEMS.map((item) => {
              const Icon = item.icon;
              const enabled = Boolean(settings.features[item.key]);
              const isStarred = starredFeatures.includes(item.key);
              return (
                <div
                  key={item.key}
                  className={`rounded-[14px] border border-[var(--border)] p-[18px] transition-colors flex flex-col justify-between gap-3 ${
                    enabled ? "bg-[var(--card)]" : "bg-[var(--surface-subtle)] opacity-80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-[38px] h-[38px] rounded-[10px] flex items-center justify-center shrink-0 ${
                        enabled
                          ? "bg-[var(--primary-subtle-bg)] text-[var(--primary)]"
                          : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-pressed={isStarred}
                        aria-label={isStarred ? `Unstar ${item.label} from bottom bar` : `Star ${item.label} to bottom bar`}
                        title={isStarred ? "Pinned to bottom bar" : "Pin to bottom bar"}
                        onClick={() => handleToggleStar(item.key)}
                        className={`w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--ring)] ${
                          isStarred
                            ? "bg-[var(--warning-bg)] text-[var(--warning-fg)]"
                            : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
                        }`}
                      >
                        <Star className={`w-4 h-4 ${isStarred ? "fill-current" : ""}`} />
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={item.label}
                        onClick={() => handleToggleFeature(item)}
                        className={`relative inline-flex h-[22px] w-10 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[var(--ring)] focus-visible:outline-offset-2 ${
                          enabled ? "bg-[var(--primary)]" : "bg-[var(--line-strong)]"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-[18px] w-[18px] transform rounded-full bg-[var(--card)] shadow transition-transform mt-[2px] ${
                            enabled ? "translate-x-[20px]" : "translate-x-[2px]"
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[14px] font-semibold text-[var(--foreground)]">{item.label}</div>
                    <div className="text-[12px] text-[var(--muted-foreground)] mt-1 leading-snug">
                      {item.description}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeSection === "teleconsulting" && (
        <div
          role="tabpanel"
          id="contact-portal-panel-teleconsulting"
          aria-labelledby="contact-portal-tab-teleconsulting"
          className="bg-[var(--card)] border border-[var(--border)] rounded-[20px] p-6 flex flex-col gap-6"
        >
          <h2 className="m-0 font-['Outfit',sans-serif] text-[15px] sm:text-[16px] font-medium text-[var(--foreground)] leading-snug">
            Choose the video channel and account used for online appointments booked from the portal.
          </h2>

          {/* CHANNEL */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
              Channel
            </div>
            {channels.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[var(--border)] bg-[var(--surface-subtle)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="m-0 text-xs text-[var(--muted-foreground)]">No video conferencing channel connected yet.</p>
                <button
                  type="button"
                  onClick={() => navigate("/settings/integrations?category=video-meetings")}
                  className="h-10 px-4 rounded-[10px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
                >
                  Connect an account
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {channels.map((ch) => {
                  const isSelected = ch.providerId === draftChannelId;
                  const badge = CHANNEL_BADGE_STYLES[ch.providerId] || {
                    bg: "bg-[var(--muted)]",
                    text: "text-[var(--foreground)]",
                    letter: ch.name.charAt(0).toUpperCase() || "V",
                  };
                  return (
                    <button
                      key={ch.providerId}
                      type="button"
                      onClick={() => handleSelectChannel(ch.providerId)}
                      aria-pressed={isSelected}
                      className={`text-left rounded-[14px] p-4 border transition-all cursor-pointer flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-[var(--ring)] ${
                        isSelected
                          ? "border-[1.5px] border-[var(--primary)] bg-[var(--primary-subtle-bg)]"
                          : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-['Outfit',sans-serif] font-bold text-base shrink-0 ${badge.bg} ${badge.text}`}
                      >
                        {badge.letter}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[var(--foreground)] truncate">
                          {ch.name}
                        </div>
                        <div className="text-[12px] text-[var(--muted-foreground)] mt-0.5">
                          {ch.accounts.length} account{ch.accounts.length === 1 ? "" : "s"}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ACCOUNT */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
              Account
            </div>
            {!selectedChannelObj || selectedChannelObj.accounts.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[var(--border)] bg-[var(--surface-subtle)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="m-0 text-xs text-[var(--muted-foreground)]">
                  {selectedChannelObj
                    ? `No ${selectedChannelObj.name} accounts connected yet.`
                    : "Select a video channel to pick a default account."}
                </p>
                <button
                  type="button"
                  onClick={() => navigate("/settings/integrations?category=video-meetings")}
                  className="h-10 px-4 rounded-[10px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
                >
                  Connect an account
                </button>
              </div>
            ) : (
              <div
                role="radiogroup"
                aria-label="Teleconsulting account"
                className="rounded-[14px] border border-[var(--border)] divide-y divide-[var(--border)] overflow-hidden"
              >
                {selectedChannelObj.accounts.map((acc) => {
                  const checked = acc.id === draftAccountId;
                  return (
                    <label
                      key={acc.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3.5 cursor-pointer transition-colors ${
                        checked ? "bg-[var(--primary-subtle-bg)]" : "bg-[var(--card)] hover:bg-[var(--hover)]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="radio"
                          name="teleconsult-account"
                          checked={checked}
                          onChange={() => setDraftAccountId(acc.id)}
                          className="h-4 w-4 accent-[var(--primary)] cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[var(--foreground)] truncate">
                            {acc.displayName}
                          </div>
                          <div className="text-[12px] text-[var(--muted-foreground)] truncate">{acc.email}</div>
                        </div>
                      </div>
                      {acc.isDefault && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--success-bg)] text-[var(--success-fg)] border border-[var(--success-border)] shrink-0">
                          Default
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate("/settings/integrations?category=video-meetings")}
              className="h-10 px-4 rounded-[10px] border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--hover)] text-[var(--foreground)] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
            >
              <Plus className="w-4 h-4" />
              <span>Add teleconsultation integration</span>
            </button>

            <div className="flex items-center gap-3">
              {isTeleconsultDirty && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--warning-fg)]">
                  <span className="w-2 h-2 rounded-full bg-[var(--warning-solid)]" />
                  Unsaved changes
                </span>
              )}
              <button
                type="button"
                onClick={handleSaveTeleconsult}
                className="h-10 px-5 rounded-[10px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-[13px] font-semibold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--ring)] focus-visible:outline-offset-2"
              >
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSection === "qr-codes" && (
        <div
          role="tabpanel"
          id="contact-portal-panel-qr-codes"
          aria-labelledby="contact-portal-tab-qr-codes"
          className="bg-[var(--card)] border border-[var(--border)] rounded-[20px] p-6 flex flex-col gap-6"
        >
          <h2 className="m-0 font-['Outfit',sans-serif] text-[15px] sm:text-[16px] font-medium text-[var(--foreground)] leading-snug">
            Print a QR code for self-registration so contacts are enrolled in selected workflows and assigned tasks.
          </h2>

          <PageTopBar
            showSearch
            searchQuery={qrSearchQuery}
            onSearchChange={setQrSearchQuery}
            searchPlaceholder="Search QR codes..."
            primaryAction={{
              label: "Create QR",
              icon: <Plus className="w-4 h-4" />,
              onClick: () => openCreateDrawer(),
            }}
          />

          {settings.qrCodes.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-[var(--border)] bg-[var(--surface-subtle)] py-12 px-6 text-center space-y-3">
              <div className="text-[15px] font-semibold text-[var(--foreground)]">No QR codes yet</div>
              <p className="m-0 text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
                Create a registration QR code so contacts can check in and join your workflows automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <TableComponent<ClientPortalQRCode>
                data={filteredQRCodes}
                columns={qrColumns}
                getRowId={(row) => row.id}
                rowActions={qrRowActions}
                enableSelection={false}
                enableColumnCustomization={false}
                pagination={false}
                mobileLayout="scroll"
                tableId="contact-portal-qr-codes"
                emptyMessage="No QR codes match your search."
                onRowClick={(row) => openEditDrawer(row)}
              />
            </div>
          )}
        </div>
      )}

      <QRDetailDrawer
        isOpen={drawerOpen}
        mode={drawerMode}
        qr={editingQR}
        orgId={effectiveOrgId}
        clientWorkflows={clientWorkflows}
        taskTemplates={taskTemplates}
        onClose={handleCloseDrawer}
        onSave={handleSaveQR}
      />
    </div>
  );
}

export default ClientPortalSettingsTab;
