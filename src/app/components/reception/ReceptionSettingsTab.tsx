/**
 * ReceptionSettingsTab.tsx
 * Path: src/app/components/reception/ReceptionSettingsTab.tsx
 *
 * Centralized AI Receptionist Settings inside Client Settings:
 * 1. Kiosk & Terminals: Clinic & persona branding, Kiosk feature toggles, and Multi-terminal Launch
 * 2. Clinic Rooms & Desks: Unified PageTopBar + TableComponent combining Products & Services rooms (with attached service) and standalone AI Receptionist rooms (no product/service attached)
 * 3. Queue & Onboarding Rules: Arrival windows, anti-starvation aging cap, and default onboarding process (without token numbering prefixes)
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Plus,
  Edit,
  Trash2,
  Building2,
  Sparkles,
  Monitor,
  ExternalLink,
  RefreshCw,
  Save,
  ShieldCheck,
  MapPin,
  Phone,
  Mail,
  CheckCircle2,
  Palette,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";
import { useOrganization } from "../../context/OrganizationContext";
import { PageTopBar } from "../layout/PageTopBar";
import DrawerShell from "../ui/DrawerShell";
import { TableComponent, type TableColumn, type TableRowAction } from "../ui/TableComponent";
import ServiceDrawer from "../services/ServiceDrawer";
import {
  getStoredServices,
  getCurrencySymbol,
  type Service,
} from "../../../lib/servicesStore";
import {
  getStoredRooms,
  updateRoom,
  deleteRoom,
  ROOMS_CHANGED_EVENT,
  type Room,
} from "../../../lib/roomsStore";
import {
  DEFAULT_RECEPTION_FEATURES,
  DEFAULT_RECEPTION_ORG_ID,
  buildDefaultReceptionConfig,
  getStoredReceptionConfig,
  saveReceptionConfig,
} from "../../../lib/receptionSettingsStore";
import AppearanceEditor from "./AppearanceEditor";
import { BUILT_IN_APPEARANCE, type KioskAppearance } from "../../../config/receptionAppearance";
import { pruneBackgroundImages } from "../../../reception/lib/appearance/backgroundImages";
import type {
  Station,
  ReceptionConfig,
  ReceptionFeatureFlags,
  ReceptionTerminal,
  StationType,
} from "../../../reception/types/reception";

const STATIONS_STORAGE_KEY = "ma_reception_stations";

const KIOSK_FEATURE_LIST: Array<{
  key: keyof ReceptionFeatureFlags;
  label: string;
  description: string;
}> = [
    { key: "walkIn", label: "Walk-in", description: "Allow walk-in registration from the kiosk" },
    { key: "faceCheckin", label: "Face check-in", description: "Show face recognition check-in" },
    { key: "qrCheckin", label: "QR check-in", description: "Allow scanning appointment QR codes" },
    { key: "voice", label: "Voice", description: "Enable voice intents on the avatar" },
    { key: "payments", label: "Payments", description: "Show pay-my-bill entry points" },
    { key: "printToken", label: "Print token", description: "Offer printed queue tokens" },
  ];

type RoomSource = "services" | "reception";

interface UnifiedRoomRow {
  rowKey: string;
  id: string;
  source: RoomSource;
  name: string;
  roomNumber?: string;
  stationType?: StationType;
  location?: string;
  direction?: string;
  serviceName?: string;
  providerName?: string;
  active: boolean;
}

export default function ReceptionSettingsTab() {
  const { activeOrganization } = useOrganization();
  const orgId = activeOrganization?.id || DEFAULT_RECEPTION_ORG_ID;

  const orgMeta = useMemo(
    () => ({
      name: activeOrganization?.name,
      phone: activeOrganization?.phone,
      email: activeOrganization?.email,
    }),
    [activeOrganization?.name, activeOrganization?.phone, activeOrganization?.email]
  );

  const [subTab, setSubTab] = useState<"general" | "rooms" | "services">("general");
  const [isDirty, setIsDirty] = useState(false);

  // --- AI Receptionist Services State (synced from Products & Services store) ---
  const [allServices, setAllServices] = useState<Service[]>(getStoredServices);
  const [serviceSearchQuery, setServiceSearchQuery] = useState("");
  const [serviceDrawerOpen, setServiceDrawerOpen] = useState(false);
  const [serviceDrawerMode, setServiceDrawerMode] = useState<"add" | "edit">("add");
  const [editingService, setEditingService] = useState<Service | null>(null);

  useEffect(() => {
    const syncServices = () => setAllServices(getStoredServices());
    window.addEventListener("ma_services_changed", syncServices);
    return () => window.removeEventListener("ma_services_changed", syncServices);
  }, []);

  const aiReceptionServices = useMemo(
    () => allServices.filter((s) => Boolean(s.showInAiReception)),
    [allServices]
  );

  const filteredAiServices = useMemo(() => {
    const q = serviceSearchQuery.trim().toLowerCase();
    if (!q) return aiReceptionServices;
    return aiReceptionServices.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.category || "").toLowerCase().includes(q) ||
        (s.description || "").toLowerCase().includes(q)
    );
  }, [aiReceptionServices, serviceSearchQuery]);

  const serviceColumns: TableColumn<Service>[] = useMemo(
    () => [
      {
        id: "name",
        header: "Product / Service",
        accessorKey: "name",
        render: (row) => (
          <div className="min-w-0">
            <p className="text-xs font-semibold text-fg truncate">{row.name}</p>
            {row.description && (
              <p className="text-[11px] text-fg-muted truncate max-w-[280px]">{row.description}</p>
            )}
          </div>
        ),
      },
      {
        id: "category",
        header: "Category",
        accessorKey: "category",
        render: (row) => (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface-muted text-fg-secondary border border-line">
            {row.category || "General"}
          </span>
        ),
      },
      {
        id: "duration",
        header: "Duration",
        accessorKey: "duration",
        render: (row) => (
          <span className="text-xs font-mono tabular-nums text-fg-secondary">
            {row.duration || 0} min
          </span>
        ),
      },
      {
        id: "price",
        header: "Price",
        accessorKey: "price",
        render: (row) => (
          <span className="text-xs font-mono tabular-nums font-semibold text-fg">
            {getCurrencySymbol(row.currency || "USD")}
            {Number(row.price || 0).toFixed(2)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        accessorKey: "isActive",
        render: (row) => (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${row.isActive !== false
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
              : "bg-surface-muted text-fg-muted border border-line"
              }`}
          >
            {row.isActive !== false ? "Active" : "Inactive"}
          </span>
        ),
      },
    ],
    []
  );

  const getServiceRowActions = (row: Service): TableRowAction<Service>[] => [
    {
      label: "Edit",
      icon: <Edit className="w-3.5 h-3.5" />,
      onClick: () => {
        setEditingService(row);
        setServiceDrawerMode("edit");
        setServiceDrawerOpen(true);
      },
    },
  ];

  // --- Centralized Rooms State (Products & Services rooms + AI Receptionist standalone rooms) ---
  const [serviceRooms, setServiceRooms] = useState<Room[]>(getStoredRooms);
  const [receptionStations, setReceptionStations] = useState<Station[]>([]);
  const [roomSearchQuery, setRoomSearchQuery] = useState("");
  const [roomSourceFilter, setRoomSourceFilter] = useState<"all" | "services" | "reception" | "active">("all");
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<UnifiedRoomRow | null>(null);
  const [roomFormData, setRoomFormData] = useState<{
    name: string;
    type: StationType;
    roomNumber: string;
    location: string;
    direction: string;
    providerName: string;
    active: boolean;
  }>({
    name: "",
    type: "doctor_room",
    roomNumber: "",
    location: "",
    direction: "",
    providerName: "",
    active: true,
  });

  // --- Centralized AI Receptionist Config State ---
  const [config, setConfig] = useState<ReceptionConfig>(() =>
    buildDefaultReceptionConfig(orgId, orgMeta)
  );

  const loadStations = useCallback(() => {
    try {
      const saved = localStorage.getItem(STATIONS_STORAGE_KEY);
      if (saved) setReceptionStations(JSON.parse(saved));
    } catch (err) {
      console.error("Failed to load reception stations:", err);
    }
  }, []);

  const loadSettingsFromStore = useCallback(
    (showToast = false) => {
      loadStations();
      setServiceRooms(getStoredRooms());
      setConfig(getStoredReceptionConfig(orgId, orgMeta));
      setIsDirty(false);
      if (showToast) {
        toast.success("AI Receptionist settings refreshed");
      }
    },
    [loadStations, orgId, orgMeta]
  );

  useEffect(() => {
    loadSettingsFromStore(false);
  }, [loadSettingsFromStore]);

  useEffect(() => {
    const syncRooms = () => setServiceRooms(getStoredRooms());
    window.addEventListener(ROOMS_CHANGED_EVENT, syncRooms);
    window.addEventListener("storage", syncRooms);
    return () => {
      window.removeEventListener(ROOMS_CHANGED_EVENT, syncRooms);
      window.removeEventListener("storage", syncRooms);
    };
  }, []);

  // Merge Products & Services rooms + standalone AI Receptionist rooms without duplicates
  const unifiedRooms = useMemo<UnifiedRoomRow[]>(() => {
    const serviceIds = new Set(serviceRooms.map((r) => r.id));
    const serviceNumbers = new Set(
      serviceRooms
        .map((r) => (r.roomNumber || "").trim().toLowerCase())
        .filter(Boolean)
    );

    const mappedServiceRooms: UnifiedRoomRow[] = serviceRooms.map((rm) => ({
      rowKey: `svc:${rm.id}`,
      id: rm.id,
      source: "services",
      name: rm.name,
      roomNumber: rm.roomNumber,
      location: rm.location,
      direction: rm.direction,
      serviceName: rm.serviceName || undefined,
      providerName: rm.responsibleName || undefined,
      active: rm.isActive !== false,
    }));

    // Only keep reception stations that are NOT mirrors of Products & Services rooms;
    // rooms configured at AI Receptionist never carry an attached product or service.
    const mappedReceptionRooms: UnifiedRoomRow[] = receptionStations
      .filter((st) => {
        if (serviceIds.has(st.id)) return false;
        const rn = (st.roomNumber || "").trim().toLowerCase();
        if (rn && serviceNumbers.has(rn)) return false;
        return true;
      })
      .map((st) => ({
        rowKey: `rec:${st.id}`,
        id: st.id,
        source: "reception",
        name: st.name,
        roomNumber: st.roomNumber,
        stationType: st.type,
        location: st.floorWing,
        direction: st.directions,
        serviceName: undefined,
        providerName: st.providerName,
        active: st.active,
      }));

    return [...mappedReceptionRooms, ...mappedServiceRooms];
  }, [serviceRooms, receptionStations]);

  const filteredRooms = useMemo(() => {
    const q = roomSearchQuery.trim().toLowerCase();
    return unifiedRooms.filter((rm) => {
      if (roomSourceFilter === "services" && rm.source !== "services") return false;
      if (roomSourceFilter === "reception" && rm.source !== "reception") return false;
      if (roomSourceFilter === "active" && !rm.active) return false;

      if (!q) return true;
      return (
        rm.name.toLowerCase().includes(q) ||
        (rm.roomNumber || "").toLowerCase().includes(q) ||
        (rm.direction || "").toLowerCase().includes(q) ||
        (rm.location || "").toLowerCase().includes(q) ||
        (rm.providerName || "").toLowerCase().includes(q) ||
        (rm.serviceName || "").toLowerCase().includes(q)
      );
    });
  }, [unifiedRooms, roomSearchQuery, roomSourceFilter]);

  const persistStations = (updated: Station[]) => {
    setReceptionStations(updated);
    localStorage.setItem(STATIONS_STORAGE_KEY, JSON.stringify(updated));
  };

  const persistConfig = (nextConfig: ReceptionConfig, message = "AI Receptionist settings saved") => {
    try {
      saveReceptionConfig(orgId, nextConfig);
      setConfig({ ...nextConfig, orgId });
      setIsDirty(false);
      toast.success(message);
    } catch (err) {
      console.error("Failed to save reception config:", err);
      toast.error("Failed to save settings");
    }
  };

  const updateDraft = (updater: (prev: ReceptionConfig) => ReceptionConfig) => {
    setConfig((prev) => updater(prev));
    setIsDirty(true);
  };

  const handleToggleFeature = (key: keyof ReceptionFeatureFlags) => {
    updateDraft((prev) => {
      const currentFeatures = prev.features || DEFAULT_RECEPTION_FEATURES;
      return {
        ...prev,
        features: {
          ...currentFeatures,
          [key]: !currentFeatures[key],
        },
      };
    });
  };

  const handleAddTerminal = () => {
    updateDraft((prev) => {
      const existing = prev.terminals || [];
      const nextNum = existing.length + 1;
      return {
        ...prev,
        terminals: [
          ...existing,
          {
            id: `term_${Date.now()}`,
            name: `Reception Terminal ${nextNum}`,
            locationLabel: `Desk ${nextNum}`,
            createdAt: new Date().toISOString(),
            appearance: { ...BUILT_IN_APPEARANCE },
          },
        ],
      };
    });
  };

  const handleTerminalChange = (terminalId: string, field: "name" | "locationLabel", value: string) => {
    updateDraft((prev) => ({
      ...prev,
      terminals: (prev.terminals || []).map((t) =>
        t.id === terminalId ? { ...t, [field]: value } : t
      ),
    }));
  };

  const handleRemoveTerminal = (terminalId: string) => {
    updateDraft((prev) => ({
      ...prev,
      terminals: (prev.terminals || []).filter((t) => t.id !== terminalId),
    }));
  };

  // --- Kiosk appearance ---
  /** The terminal whose editor is open. */
  const [openAppearance, setOpenAppearance] = useState<string | null>(null);
  const appearanceDirty = useRef(false);
  const handleAppearanceDirty = useCallback((dirty: boolean) => {
    appearanceDirty.current = dirty;
  }, []);

  const toggleAppearance = (key: string) => {
    if (appearanceDirty.current && !confirm("Discard the unsaved appearance changes?")) return;
    setOpenAppearance((open) => (open === key ? null : key));
  };

  /** Saves one appearance without committing other unsaved edits on the page. */
  const saveAppearance = (terminalId: string, appearance: KioskAppearance) => {
    const apply = (base: ReceptionConfig): ReceptionConfig => {
      // Older settings carried a clinic-wide default, which no longer exists.
      const { defaultAppearance: _old, ...rest } = base as ReceptionConfig & { defaultAppearance?: unknown };
      return { ...rest, terminals: (rest.terminals || []).map((t) => (t.id === terminalId ? { ...t, appearance } : t)) };
    };
    const stored = getStoredReceptionConfig(orgId, orgMeta);
    // A terminal that was just added has to exist before it can have a look.
    const added = (config.terminals || []).find(
      (t) => t.id === terminalId && !(stored.terminals || []).some((s) => s.id === terminalId)
    );
    const next = apply(added ? { ...stored, terminals: [...(stored.terminals || []), added] } : stored);
    saveReceptionConfig(orgId, next);
    setConfig(apply);
    pruneBackgroundImages(orgId, (next.terminals || []).map((t) => t.appearance));
  };

  const handleLaunchTerminal = (terminal: ReceptionTerminal) => {
    saveReceptionConfig(orgId, config);
    const params = new URLSearchParams({
      terminal: terminal.id,
      terminalName: terminal.name || "Kiosk",
      location: terminal.locationLabel || "",
      org: orgId,
    });
    window.open(`/reception?${params.toString()}`, "_blank", "noopener,noreferrer");
  };

  // --- Room Actions ---
  const handleOpenAddRoom = () => {
    setEditingRoom(null);
    setRoomFormData({
      name: "",
      type: "doctor_room",
      roomNumber: "",
      location: "",
      direction: "",
      providerName: "",
      active: true,
    });
    setShowRoomModal(true);
  };

  const handleOpenEditRoom = (row: UnifiedRoomRow) => {
    setEditingRoom(row);
    setRoomFormData({
      name: row.name,
      type: row.stationType || "doctor_room",
      roomNumber: row.roomNumber || "",
      location: row.location || "",
      direction: row.direction || "",
      providerName: row.providerName || "",
      active: row.active,
    });
    setShowRoomModal(true);
  };

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomFormData.name.trim()) {
      toast.error("Please enter a room name");
      return;
    }

    if (editingRoom?.source === "services") {
      updateRoom(editingRoom.id, {
        name: roomFormData.name.trim(),
        roomNumber: roomFormData.roomNumber.trim() || editingRoom.roomNumber || "",
        location: roomFormData.location.trim() || editingRoom.location || "",
        direction: roomFormData.direction.trim() || editingRoom.direction || "",
        responsibleName: roomFormData.providerName.trim() || undefined,
        isActive: roomFormData.active,
      });
      toast.success("Room updated successfully");
    } else if (editingRoom?.source === "reception") {
      const updated = receptionStations.map((s) =>
        s.id === editingRoom.id
          ? {
            ...s,
            name: roomFormData.name.trim(),
            type: roomFormData.type,
            roomNumber: roomFormData.roomNumber.trim() || undefined,
            floorWing: roomFormData.location.trim() || undefined,
            directions: roomFormData.direction.trim() || undefined,
            providerName: roomFormData.providerName.trim() || undefined,
            active: roomFormData.active,
          }
          : s
      );
      persistStations(updated);
      toast.success("Room updated successfully");
    } else {
      // Rooms configured directly in AI Receptionist never have a Product or Service attached
      const newStation: Station = {
        id: `room_${Date.now()}`,
        orgId,
        name: roomFormData.name.trim(),
        type: roomFormData.type,
        roomNumber: roomFormData.roomNumber.trim() || undefined,
        floorWing: roomFormData.location.trim() || undefined,
        directions: roomFormData.direction.trim() || undefined,
        providerName: roomFormData.providerName.trim() || undefined,
        active: roomFormData.active,
        createdAt: new Date().toISOString(),
      };
      persistStations([newStation, ...receptionStations]);
      toast.success("AI Receptionist room added (no service attached)");
    }

    setShowRoomModal(false);
  };

  const handleDeleteRoom = (row: UnifiedRoomRow) => {
    if (!confirm(`Remove "${row.name}"?`)) return;
    if (row.source === "services") {
      deleteRoom(row.id);
      toast.success("Room removed from Products & Services");
    } else {
      persistStations(receptionStations.filter((s) => s.id !== row.id));
      toast.success("Room removed");
    }
  };

  const handleToggleRoomStatus = (row: UnifiedRoomRow) => {
    if (row.source === "services") {
      updateRoom(row.id, { isActive: !row.active });
    } else {
      persistStations(
        receptionStations.map((s) => (s.id === row.id ? { ...s, active: !s.active } : s))
      );
    }
    toast.success(`Room ${!row.active ? "activated" : "disabled"}`);
  };

  const roomColumns: TableColumn<UnifiedRoomRow>[] = [
    {
      id: "name",
      header: "Room Label",
      minWidth: 200,
      render: (row) => (
        <span className="text-xs font-semibold text-fg-alt">{row.name}</span>
      ),
    },
    {
      id: "roomNumber",
      header: "Room Number",
      minWidth: 130,
      render: (row) =>
        row.roomNumber ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-muted-alt border border-line-alt font-mono text-xs font-semibold text-fg-secondary-alt">
            #{row.roomNumber}
          </span>
        ) : (
          <span className="text-xs text-fg-subtle-alt">—</span>
        ),
    },
    {
      id: "direction",
      header: "Direction",
      minWidth: 260,
      render: (row) => (
        <span className="text-xs text-fg-secondary-alt line-clamp-2 max-w-md" title={row.direction || row.location || ""}>
          {row.direction || row.location || "—"}
        </span>
      ),
    },
    {
      id: "responsible",
      header: "Responsible",
      minWidth: 150,
      render: (row) => (
        <span className="text-xs font-medium text-fg-secondary-alt whitespace-nowrap">{row.providerName || "—"}</span>
      ),
    },
    {
      id: "active",
      header: "Active",
      minWidth: 110,
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleRoomStatus(row);
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${row.active
            ? "bg-success-50 text-success-fg-700 border border-success-200 hover:bg-success-100"
            : "bg-surface-muted-alt text-fg-muted-alt border border-line-alt hover:bg-surface-strong-alt"
            }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${row.active ? "bg-success-600" : "bg-neutral-solid-muted-alt"}`} />
          {row.active ? "Active" : "Inactive"}
        </button>
      ),
    },
  ];

  const getRoomRowActions = (row: UnifiedRoomRow): TableRowAction<UnifiedRoomRow>[] => [
    {
      label: "Edit Room",
      icon: <Edit className="w-3.5 h-3.5" />,
      onClick: handleOpenEditRoom,
    },
    {
      label: row.active ? "Disable Room" : "Activate Room",
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      onClick: handleToggleRoomStatus,
    },
    {
      label: "Delete Room",
      icon: <Trash2 className="w-3.5 h-3.5" />,
      onClick: handleDeleteRoom,
      isDanger: true,
    },
  ];

  const features = config.features || DEFAULT_RECEPTION_FEATURES;
  const terminals = config.terminals || [];

  return (
    <div className="w-full space-y-7 pb-8">
      {/* Unified PageTopBar Switcher + Search/Filters + Primary Actions */}
      <PageTopBar
        modes={[
          {
            id: "general",
            label: "Kiosk & Terminals",
            icon: <Monitor className="w-3.5 h-3.5 text-brand-fg" />,
          },
          {
            id: "rooms",
            label: "Clinic Rooms & Desks",
            icon: <Building2 className="w-3.5 h-3.5 text-brand-fg" />,
            badge: unifiedRooms.length,
          },
          {
            id: "services",
            label: "Services",
            icon: <Briefcase className="w-3.5 h-3.5 text-brand-fg" />,
            badge: aiReceptionServices.length,
          },
        ]}
        activeMode={subTab}
        onModeChange={(mode) => {
          if (appearanceDirty.current && !confirm("Discard the unsaved appearance changes?")) return;
          setOpenAppearance(null);
          setSubTab(mode as "general" | "rooms" | "services");
        }}
        showSearch={subTab === "rooms" || subTab === "services"}
        searchQuery={subTab === "services" ? serviceSearchQuery : roomSearchQuery}
        onSearchChange={subTab === "services" ? setServiceSearchQuery : setRoomSearchQuery}
        searchPlaceholder={
          subTab === "services"
            ? "Search services, categories, or descriptions..."
            : "Search rooms, room #, providers, locations, or services..."
        }
        resultsCount={subTab === "services" ? filteredAiServices.length : filteredRooms.length}
        filterPresets={
          subTab === "rooms"
            ? [
              {
                id: "all",
                label: "All Rooms",
                count: unifiedRooms.length,
                isActive: roomSourceFilter === "all",
                onClick: () => setRoomSourceFilter("all"),
              },
              {
                id: "services",
                label: "Products & Services",
                count: unifiedRooms.filter((r) => r.source === "services").length,
                isActive: roomSourceFilter === "services",
                onClick: () => setRoomSourceFilter("services"),
              },
              {
                id: "reception",
                label: "AI Receptionist",
                count: unifiedRooms.filter((r) => r.source === "reception").length,
                isActive: roomSourceFilter === "reception",
                onClick: () => setRoomSourceFilter("reception"),
              },
              {
                id: "active",
                label: "Active Only",
                count: unifiedRooms.filter((r) => r.active).length,
                isActive: roomSourceFilter === "active",
                onClick: () => setRoomSourceFilter("active"),
              },
            ]
            : undefined
        }
        secondaryActions={
          subTab === "general" ? (
            <div className="flex items-center gap-2 shrink-0">
              {isDirty && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-warning-50 text-warning-fg-700 border border-warning-200/70">
                  <span className="w-1.5 h-1.5 rounded-full bg-warning-500" />
                  Unsaved changes
                </span>
              )}
              <button
                type="button"
                onClick={() => loadSettingsFromStore(true)}
                className="h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-full text-xs font-semibold border border-border bg-surface hover:bg-surface-subtle text-fg-secondary transition-colors cursor-pointer shadow-2xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>
          ) : undefined
        }
        primaryAction={
          subTab === "rooms"
            ? {
                label: "Add Room",
                icon: <Plus className="w-4 h-4" />,
                onClick: handleOpenAddRoom,
              }
            : subTab === "services"
              ? {
                  label: "Add Product / Service",
                  icon: <Plus className="w-4 h-4" />,
                  onClick: () => {
                    setEditingService(null);
                    setServiceDrawerMode("add");
                    setServiceDrawerOpen(true);
                  },
                }
              : {
                  label: "Save settings",
                  icon: <Save className="w-3.5 h-3.5" />,
                  onClick: () => persistConfig(config),
                  className: isDirty ? "!bg-brand hover:!bg-primary-800-alt" : "",
                }
        }
      />

      {/* --- SUB-TAB 1: KIOSK & TERMINALS (HORIZONTAL FULL-WIDTH SECTIONS) --- */}
      {subTab === "general" && (
        <div className="space-y-6">
          {/* Section 1: Clinic & persona (Horizontal) */}
          <div className="bg-surface border border-line-alt/90 rounded-2xl p-6 space-y-5 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary-50 text-brand-fg flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                  Clinic &amp; persona
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-fg-muted-alt mb-1.5">
                  Clinic Name
                </label>
                <input
                  type="text"
                  value={config.clinicName || ""}
                  onChange={(e) => updateDraft((prev) => ({ ...prev, clinicName: e.target.value }))}
                  placeholder="e.g. Navodya Eye Clinic"
                  className="w-full px-3.5 py-2.5 border border-line-alt rounded-xl text-sm text-fg-alt focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-fg-muted-alt mb-1.5">
                  Support Phone
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-fg-subtle-alt absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={config.supportPhone || ""}
                    onChange={(e) => updateDraft((prev) => ({ ...prev, supportPhone: e.target.value }))}
                    placeholder="+91-9876543210"
                    className="w-full pl-9 pr-3.5 py-2.5 border border-line-alt rounded-xl text-sm text-fg-alt focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-fg-muted-alt mb-1.5">
                  Support Email
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-fg-subtle-alt absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={config.supportEmail || ""}
                    onChange={(e) => updateDraft((prev) => ({ ...prev, supportEmail: e.target.value }))}
                    placeholder="desk@clinic.test"
                    className="w-full pl-9 pr-3.5 py-2.5 border border-line-alt rounded-xl text-sm text-fg-alt focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-all"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-fg-muted-alt mb-1.5">
                Greeting Phrase
              </label>
              <textarea
                rows={2}
                value={config.greetingPhrase || ""}
                onChange={(e) => updateDraft((prev) => ({ ...prev, greetingPhrase: e.target.value }))}
                placeholder="Welcome to our clinic. How can I help you today?"
                className="w-full px-3.5 py-2.5 border border-line-alt rounded-xl text-sm text-fg-alt focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-all resize-y"
              />
            </div>
          </div>

          {/* Section 2: Kiosk features (Horizontal Grid) */}
          <div className="bg-surface border border-line-alt/90 rounded-2xl p-6 space-y-5 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-success-50 text-success-fg-600 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                  Kiosk features
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {KIOSK_FEATURE_LIST.map((item) => {
                const enabled = Boolean(features[item.key]);
                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl border transition-all ${enabled
                      ? "border-primary-100 bg-primary-50/20 hover:border-primary-200"
                      : "border-line-alt/90 bg-surface hover:border-line-strong-alt"
                      }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-fg-alt">{item.label}</p>
                      <p className="text-xs text-fg-muted-alt mt-0.5">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={item.label}
                      onClick={() => handleToggleFeature(item.key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${enabled ? "bg-brand" : "bg-surface-strong-alt"
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-surface shadow-xs transition-transform ${enabled ? "translate-x-6" : "translate-x-1"
                          }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 3: Receptionist terminals (Horizontal) */}
          <div className="bg-surface border border-line-alt/90 rounded-2xl p-6 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-surface-muted text-fg-secondary flex items-center justify-center">
                  <Monitor className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Receptionist terminals
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={handleAddTerminal}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-line-alt bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-soft-alt2 transition-colors cursor-pointer shrink-0 shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Add terminal
              </button>
            </div>

            {terminals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line-alt bg-surface-subtle/60 px-6 py-8 text-center">
                <p className="text-xs font-medium text-fg-muted-alt">
                  No terminals configured yet. Click &quot;+ Add terminal&quot; to provision a kiosk station.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {terminals.map((terminal) => (
                  <div
                    key={terminal.id}
                    className="space-y-4 rounded-2xl border border-line bg-surface p-4 shadow-2xs"
                  >
                    <div className="flex flex-col md:flex-row items-stretch md:items-end gap-4">
                      <div className="flex-1 min-w-0">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-fg-muted-alt mb-1.5">
                          Terminal Name
                        </label>
                        <input
                          type="text"
                          value={terminal.name}
                          onChange={(e) => handleTerminalChange(terminal.id, "name", e.target.value)}
                          placeholder="e.g. Front Desk"
                          className="w-full px-3.5 py-2 border border-line-alt rounded-xl text-sm text-fg-alt bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-fg-muted-alt mb-1.5">
                          Location Label
                        </label>
                        <div className="relative">
                          <MapPin className="w-3.5 h-3.5 text-fg-subtle-alt absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={terminal.locationLabel}
                            onChange={(e) => handleTerminalChange(terminal.id, "locationLabel", e.target.value)}
                            placeholder="e.g. Lobby"
                            className="w-full pl-8 pr-3.5 py-2 border border-line-alt rounded-xl text-sm text-fg-alt bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          aria-expanded={openAppearance === terminal.id}
                          onClick={() => toggleAppearance(terminal.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-line-alt bg-surface hover:bg-surface-subtle text-fg-soft-alt2 rounded-xl text-xs font-semibold transition-colors cursor-pointer aria-expanded:border-transparent aria-expanded:ring-2 aria-expanded:ring-primary"
                        >
                          <Palette className="w-3.5 h-3.5" />
                          {openAppearance === terminal.id ? "Close" : "Customize"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLaunchTerminal(terminal)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emphasis-soft-alt3 hover:bg-scrim text-fg-on-emphasis rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                        >
                          <Monitor className="w-3.5 h-3.5" />
                          Launch
                          <ExternalLink className="w-3 h-3 opacity-80" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveTerminal(terminal.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-line-alt bg-surface hover:bg-danger-50 hover:text-danger-fg-600 hover:border-danger-200 text-fg-secondary-alt rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                    {openAppearance === terminal.id && (
                      <AppearanceEditor
                        orgId={orgId}
                        key={terminal.id}
                        terminalId={terminal.id}
                        terminalName={terminal.name}
                        locationLabel={terminal.locationLabel}
                        saved={terminal.appearance}
                        onSave={(appearance) => saveAppearance(terminal.id, appearance)}
                        onDirtyChange={handleAppearanceDirty}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- SUB-TAB 2: CLINIC ROOMS & DESKS (TABLE COMPONENT) --- */}
      {subTab === "rooms" && (
        <TableComponent<UnifiedRoomRow>
          data={filteredRooms}
          columns={roomColumns}
          getRowId={(row) => row.rowKey}
          rowActions={getRoomRowActions}
          enableSelection={false}
          enableColumnCustomization={true}
          defaultRowsPerPage={20}
          emptyMessage="No rooms match your filter. Click Add Room to configure an AI Receptionist room."
          onRowClick={handleOpenEditRoom}
          tableId="ai_receptionist_rooms_table"
        />
      )}

      {/* --- SUB-TAB 3: SERVICES (ONLY SERVICES WITH AI RECEPTION TOGGLE ON) --- */}
      {subTab === "services" && (
        <TableComponent<Service>
          data={filteredAiServices}
          columns={serviceColumns}
          getRowId={(row) => String(row.id)}
          rowActions={getServiceRowActions}
          enableSelection={false}
          enableColumnCustomization={true}
          defaultRowsPerPage={20}
          emptyMessage="No products or services are enabled for AI Reception yet. Click Add Product / Service or turn on the Show in AI Reception toggle in Products & Services."
          onRowClick={(row) => {
            setEditingService(row);
            setServiceDrawerMode("edit");
            setServiceDrawerOpen(true);
          }}
          tableId="ai_receptionist_services_table"
        />
      )}

      {/* --- ADD / EDIT ROOM DRAWER --- */}
      <DrawerShell
        isOpen={showRoomModal}
        onClose={() => setShowRoomModal(false)}
        title={editingRoom ? "Edit Room" : "Add Room"}
        subtitle={
          editingRoom?.source === "services"
            ? `Products & Services room${editingRoom.serviceName ? ` · Attached to ${editingRoom.serviceName}` : ""}`
            : "AI Receptionist room · No product or service attached"
        }
        icon={<Building2 className="w-4 h-4" />}
        width="max-w-lg"
        zIndex={900}
        footer={
          <div className="w-full flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowRoomModal(false)}
              className="px-4 py-2 border border-line-alt bg-surface text-fg-secondary-alt rounded-xl text-xs font-semibold hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reception-room-drawer-form"
              className="px-4 py-2 bg-emphasis-soft-alt3 text-fg-on-emphasis rounded-xl text-xs font-semibold hover:bg-scrim transition-colors cursor-pointer shadow-xs"
            >
              {editingRoom ? "Save Changes" : "Create Room"}
            </button>
          </div>
        }
      >
        <form id="reception-room-drawer-form" onSubmit={handleSaveRoom} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">Room Label *</label>
            <input
              type="text"
              required
              value={roomFormData.name}
              onChange={(e) => setRoomFormData({ ...roomFormData, name: e.target.value })}
              placeholder="e.g. Waiting Lounge Reception Desk"
              className="w-full px-3.5 py-2.5 border border-line-alt rounded-xl text-xs text-fg-alt focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {(!editingRoom || editingRoom.source === "reception") && (
              <div>
                <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">Type</label>
                <select
                  value={roomFormData.type}
                  onChange={(e) => setRoomFormData({ ...roomFormData, type: e.target.value as StationType })}
                  className="w-full px-3.5 py-2.5 border border-line-alt rounded-xl text-xs bg-surface text-fg-alt focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all cursor-pointer"
                >
                  <option value="doctor_room">Doctor Room</option>
                  <option value="pharmacy">Pharmacy</option>
                  <option value="lab">Diagnostic Lab</option>
                  <option value="billing">Billing Desk</option>
                  <option value="desk">Front Desk</option>
                </select>
              </div>
            )}
            <div className={editingRoom?.source === "services" ? "col-span-2" : ""}>
              <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">Room Number</label>
              <input
                type="text"
                value={roomFormData.roomNumber}
                onChange={(e) => setRoomFormData({ ...roomFormData, roomNumber: e.target.value })}
                placeholder="e.g. 101, Counter A"
                className="w-full px-3.5 py-2.5 border border-line-alt rounded-xl text-xs text-fg-alt focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">Direction</label>
            <textarea
              rows={3}
              value={roomFormData.direction}
              onChange={(e) => setRoomFormData({ ...roomFormData, direction: e.target.value })}
              placeholder="e.g. Walk past main desk and turn left down corridor B."
              className="w-full px-3.5 py-2.5 border border-line-alt rounded-xl text-xs text-fg-alt focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">Location / Floor Wing</label>
            <input
              type="text"
              value={roomFormData.location}
              onChange={(e) => setRoomFormData({ ...roomFormData, location: e.target.value })}
              placeholder="e.g. Ground Floor, Main Lobby"
              className="w-full px-3.5 py-2.5 border border-line-alt rounded-xl text-xs text-fg-alt focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">Responsible</label>
            <input
              type="text"
              value={roomFormData.providerName}
              onChange={(e) => setRoomFormData({ ...roomFormData, providerName: e.target.value })}
              placeholder="e.g. Dr. Ananya Sharma"
              className="w-full px-3.5 py-2.5 border border-line-alt rounded-xl text-xs text-fg-alt focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all"
            />
          </div>

          <div className="flex items-center justify-between px-3.5 py-3 rounded-xl border border-line-alt bg-surface-subtle/70">
            <label htmlFor="stationActive" className="text-xs font-semibold text-fg-soft-alt2 cursor-pointer">
              Active
            </label>
            <input
              type="checkbox"
              id="stationActive"
              checked={roomFormData.active}
              onChange={(e) => setRoomFormData({ ...roomFormData, active: e.target.checked })}
              className="w-4 h-4 rounded border-line-strong-alt text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
            />
          </div>
        </form>
      </DrawerShell>

      <ServiceDrawer
        isOpen={serviceDrawerOpen}
        onClose={() => setServiceDrawerOpen(false)}
        mode={serviceDrawerMode}
        service={editingService}
        initialShowInAiReception={true}
        onSaved={() => setAllServices(getStoredServices())}
        zIndex={900}
      />
    </div>
  );
}
