import React, { useState, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import {
  Plus, Trash2, Search, Clock, Check, Briefcase,
  Layers, Building2, MapPin, Navigation,
  Users, UserCheck, UserPlus, X, CreditCard, ShieldCheck, Video
} from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { InfoTooltip } from "../help/InfoTooltip";
import { FieldInputRenderer } from "../fields/FieldInputRenderer";
import CPTCodeInput from "../ui/CPTCodeInput";
import { codeSystemOf } from "../../../lib/servicesStore";
import type { CodeSystemName } from "../../../lib/cptCodes";
import DraggableOverviewSections, { OverviewSection } from "../profile/DraggableOverviewSections";
import { useFieldRegistry, ALL_MODULES, FieldDefinition } from "../../context/FieldRegistryContext";
import { SelectFieldsModal } from "../help/FieldManager";
import { AdminSectionDrawer } from "../../pages/admin/components/AdminSectionDrawer";
import {
  Service, INIT_FORM, addService, updateService, EMPLOYEES, getStoredServices,
  ServiceDeliveryMode, VideoProviderType,
} from "../../../lib/servicesStore";
import { useTeamMembers } from "../../../lib/teamStore";
import { useOrganization } from "../../context/OrganizationContext";
import { getStoredRooms, syncServiceRooms } from "../../../lib/roomsStore";

export interface AvailabilityRule {
  id: string;
  locationId: string;
  seats: number;
  assignedUserIds: (number | string)[];
  roomNumber?: string;
  roomName?: string;
  direction?: string;
}

export interface ServiceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "add" | "edit";
  service?: Service | null;
  initialAvailableForAppointment?: boolean;
  initialShowInAiReception?: boolean;
  onSaved?: (service: Service) => void;
  zIndex?: number;
}

export default function ServiceDrawer({
  isOpen,
  onClose,
  mode,
  service,
  initialAvailableForAppointment = false,
  initialShowInAiReception = false,
  onSaved,
  zIndex = 600,
}: ServiceDrawerProps) {
  const { teamMembers } = useTeamMembers();
  const { activeOrganization } = useOrganization();

  // Dynamic team members list
  const allTeamEmps = useMemo(() => {
    if (!teamMembers || teamMembers.length === 0) {
      return EMPLOYEES.map((e) => ({
        id: e.id,
        name: e.name,
        role: e.role,
        initials: e.initials,
        email: `${e.name.toLowerCase().replace(/\s+/g, ".")}@example.com`,
      }));
    }
    return teamMembers.map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role || m.department || "Staff",
      initials: m.name
        .split(" ")
        .map((w) => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase() || "TM",
      email: m.email,
    }));
  }, [teamMembers]);

  const fullOrgLocations = useMemo<Array<{ id: string; name: string; address?: string }>>(() => {
    try {
      const saved = localStorage.getItem(`mantra_org_locations_${activeOrganization.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((l: any, idx: number) => ({
            id: l.id || `loc-${idx + 1}`,
            name: l.name || `Location ${idx + 1}`,
            address: l.address,
          }));
        }
      }
    } catch {}
    const locNames = activeOrganization.locations && activeOrganization.locations.length > 0
      ? activeOrganization.locations
      : [activeOrganization.location || "California"];
    return locNames.map((name: string, idx: number) => ({
      id: `loc-${idx + 1}`,
      name,
    }));
  }, [activeOrganization]);

  // Drawer Tabs: "overview" vs "availability"
  const [drawerActiveTab, setDrawerActiveTab] = useState<"overview" | "availability">("overview");
  const [availableForAppointment, setAvailableForAppointment] = useState<boolean>(initialAvailableForAppointment);
  const [showInAiReception, setShowInAiReception] = useState<boolean>(initialShowInAiReception);
  const [slotDuration, setSlotDuration] = useState<number>(30);
  const [deliveryModes, setDeliveryModes] = useState<ServiceDeliveryMode[]>(["inPerson", "video"]);
  const [defaultVideoProvider, setDefaultVideoProvider] = useState<VideoProviderType>("google_meet");
  const [requirePaymentForOnlineJoin, setRequirePaymentForOnlineJoin] = useState<boolean>(false);
  const [isPrepaid, setIsPrepaid] = useState<boolean>(false);
  const [prepaidDepositType, setPrepaidDepositType] = useState<"full" | "deposit">("full");
  const [prepaidDepositAmount, setPrepaidDepositAmount] = useState<number>(0);
  const [availabilityRules, setAvailabilityRules] = useState<AvailabilityRule[]>([]);

  const [activeStaffDropdownLocId, setActiveStaffDropdownLocId] = useState<string | null>(null);
  const [staffSearchQuery, setStaffSearchQuery] = useState("");
  const staffDropdownRef = useRef<HTMLDivElement>(null);

  const [fieldValues, setFieldValues] = useState<Record<string, any>>({
    name: "",
    category: "General",
    cptCode: "",
    description: "",
    duration: 30,
    slotDuration: 30,
    price: 0,
    tax: 0,
    isActive: true,
  });

  // Overview Sections (Slot duration configured in Availability tab)
  const CANONICAL_SERVICE_SECTIONS: OverviewSection[] = useMemo(() => [
    {
      id: "sec-service-info",
      title: "Service Details",
      fieldKeys: ["name", "category", "description"],
    },
    {
      id: "sec-service-billing",
      title: "Billing codes",
      description: "Copied to the encounter, where staff can change them. Diagnosis (ICD-10) is added in the encounter.",
      fieldKeys: ["codeSystem", "cptCode", "defaultModifiers", "defaultUnits", "billTo", "priorAuthRequired"],
    },
    {
      id: "sec-service-pricing",
      title: "Pricing",
      fieldKeys: ["price", "tax"],
    },
  ], []);

  const [serviceSections, setServiceSections] = useState<OverviewSection[]>(CANONICAL_SERVICE_SECTIONS);

  // Field registry
  const {
    getAllFields,
    getAllSections,
    assignFieldToSection,
  } = useFieldRegistry();

  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [targetSectionIdForField, setTargetSectionIdForField] = useState<string | null>(null);
  const [addSectionDrawerOpen, setAddSectionDrawerOpen] = useState(false);

  const [serviceVisibleFieldKeys, setServiceVisibleFieldKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("ma_service_visible_fields");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleApplySelectedFields = (selectedKeys: string[]) => {
    if (!targetSectionIdForField) return;
    selectedKeys.forEach((key) => {
      assignFieldToSection("service", targetSectionIdForField, key);
    });
    setServiceVisibleFieldKeys((prev) => Array.from(new Set([...prev, ...selectedKeys])));
    setFieldModalOpen(false);
    setTargetSectionIdForField(null);
    toast.success("Fields updated in section");
  };

  // Sync sections from registry
  useEffect(() => {
    try {
      const regSections = getAllSections("service");
      if (regSections && regSections.length > 0) {
        setServiceSections((prev) => {
          const map = new Map<string, OverviewSection>();
          CANONICAL_SERVICE_SECTIONS.forEach((s) => map.set(s.id, s));
          regSections
            .filter((rs) => rs.id !== "sec-service-assignment")
            .forEach((rs) => {
              const existing = map.get(rs.id);
              if (existing) {
                map.set(rs.id, {
                  ...existing,
                  title: rs.title || existing.title,
                  fieldKeys: Array.from(new Set([...existing.fieldKeys, ...(rs.fieldKeys || [])])).filter(
                    (k) => k !== "isActive" && k !== "assignedEmployees" && k !== "duration"
                  ),
                });
              } else {
                map.set(rs.id, {
                  id: rs.id,
                  title: rs.title,
                  description: rs.description,
                  isCustom: rs.source !== "system",
                  fieldKeys: (rs.fieldKeys || []).filter(
                    (k) => k !== "isActive" && k !== "assignedEmployees" && k !== "duration"
                  ),
                });
              }
            });
          return Array.from(map.values());
        });
      }
    } catch {}
  }, [isOpen]);

  // Click outside staff dropdown
  useEffect(() => {
    if (!activeStaffDropdownLocId) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (staffDropdownRef.current && !staffDropdownRef.current.contains(e.target as Node)) {
        setActiveStaffDropdownLocId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [activeStaffDropdownLocId]);

  // Reset or load initial data when drawer opens or service changes
  useEffect(() => {
    if (!isOpen) return;

    if (mode === "edit" && service) {
      setAvailableForAppointment(service.availableForAppointment ?? true);
      setDeliveryModes(
        service.deliveryModes && service.deliveryModes.length > 0
          ? service.deliveryModes
          : ["inPerson", "video"]
      );
      setDefaultVideoProvider(service.defaultVideoProvider || "google_meet");
      setRequirePaymentForOnlineJoin(Boolean(service.requirePaymentForOnlineJoin));
      setIsPrepaid(Boolean(service.isPrepaid));
      setShowInAiReception(Boolean(service.showInAiReception));
      setPrepaidDepositType(service.prepaidDepositType || "full");
      setPrepaidDepositAmount(service.prepaidDepositAmount ?? service.price ?? 0);
      const sDuration = service.slotDuration || service.duration || 30;
      setSlotDuration(sDuration);

      const existingRooms = getStoredRooms().filter((r) => String(r.serviceId) === String(service.id));
      const rules: AvailabilityRule[] = [];
      const effectiveLocIds = Array.isArray(service.locationIds) && service.locationIds.length > 0
        ? service.locationIds
        : fullOrgLocations.map((l) => l.id);

      effectiveLocIds.forEach((locId, idx) => {
        const matchedLoc = fullOrgLocations.find((l) => l.id === locId || l.name === locId);
        const locSeats =
          service.locationSeats?.[locId] ??
          (matchedLoc ? service.locationSeats?.[matchedLoc.name] : undefined) ??
          service.maxSeats ??
          1;
        const locEmps =
          service.locationEmployees?.[locId] ??
          (matchedLoc ? service.locationEmployees?.[matchedLoc.name] : undefined) ??
          service.assignedEmployees ??
          [];

        const roomConfig =
          service.locationRooms?.[locId] ??
          (matchedLoc ? service.locationRooms?.[matchedLoc.name] : undefined);
        const matchingStoredRoom = existingRooms.find(
          (r) => r.location === (matchedLoc?.name || locId) || r.location === locId
        );

        rules.push({
          id: `rule-${locId}-${idx}`,
          locationId: locId,
          seats: Number(locSeats) || 1,
          assignedUserIds: Array.isArray(locEmps) ? locEmps : [],
          roomNumber: roomConfig?.roomNumber || matchingStoredRoom?.roomNumber || "",
          roomName: roomConfig?.roomName || matchingStoredRoom?.name || "",
          direction: roomConfig?.direction || matchingStoredRoom?.direction || "",
        });
      });

      if (rules.length === 0 && fullOrgLocations.length > 0) {
        rules.push({
          id: `rule-${fullOrgLocations[0].id}-0`,
          locationId: fullOrgLocations[0].id,
          seats: service.maxSeats || 1,
          assignedUserIds: service.assignedEmployees || [],
          roomNumber: "",
          roomName: "",
          direction: "",
        });
      }

      setAvailabilityRules(rules);
      setFieldValues({
        name: service.name || "",
        category: service.category || "General",
        cptCode: service.cptCode || "",
        codeSystem: codeSystemOf(service),
        defaultModifiers: service.defaultModifiers ?? [],
        defaultUnits: service.defaultUnits ?? 1,
        billTo: service.billTo ?? "medical",
        priorAuthRequired: service.priorAuthRequired ? "Yes" : "No",
        description: service.description || "",
        duration: sDuration,
        slotDuration: sDuration,
        price: service.price ?? 0,
        tax: service.tax ?? 0,
        isActive: service.isActive ?? true,
        ...(service.customFields || {}),
      });
      setDrawerActiveTab("overview");
    } else {
      // Add mode
      const isApptAvail = initialAvailableForAppointment;
      setAvailableForAppointment(isApptAvail);
      setShowInAiReception(initialShowInAiReception);
      setDeliveryModes(["inPerson", "video"]);
      setDefaultVideoProvider("google_meet");
      setRequirePaymentForOnlineJoin(false);
      setIsPrepaid(false);
      setPrepaidDepositType("full");
      setPrepaidDepositAmount(0);
      setSlotDuration(30);
      setDrawerActiveTab("overview");
      setActiveStaffDropdownLocId(null);
      setStaffSearchQuery("");

      const initialRule: AvailabilityRule[] = fullOrgLocations.length > 0 ? [{
        id: `rule-${fullOrgLocations[0].id}-0`,
        locationId: fullOrgLocations[0].id,
        seats: 1,
        assignedUserIds: [],
        roomNumber: "",
        roomName: "",
        direction: "",
      }] : [];
      setAvailabilityRules(initialRule);

      setFieldValues({
        name: "",
        category: "General",
        cptCode: "",
        description: "",
        duration: 30,
        slotDuration: 30,
        price: 0,
        tax: 0,
        isActive: true,
      });
    }
  }, [isOpen, mode, service, initialAvailableForAppointment]);

  const handleAddAvailabilityRule = () => {
    const usedLocs = new Set(availabilityRules.map((r) => r.locationId));
    const nextUnused = fullOrgLocations.find((l) => !usedLocs.has(l.id) && !usedLocs.has(l.name));
    const nextLocId = nextUnused ? nextUnused.id : (fullOrgLocations[0]?.id || "loc-1");

    setAvailabilityRules((prev) => [
      ...prev,
      {
        id: `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        locationId: nextLocId,
        seats: 1,
        assignedUserIds: [],
        roomNumber: "",
        roomName: "",
        direction: "",
      },
    ]);
  };

  const handleUpdateRuleField = (ruleId: string, field: keyof AvailabilityRule, value: any) => {
    setAvailabilityRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, [field]: value } : r))
    );
  };

  const handleToggleRuleUser = (ruleId: string, userId: number | string) => {
    setAvailabilityRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        const strId = String(userId);
        const exists = r.assignedUserIds.some((id) => String(id) === strId);
        const updated = exists
          ? r.assignedUserIds.filter((id) => String(id) !== strId)
          : [...r.assignedUserIds, userId];
        return { ...r, assignedUserIds: updated };
      })
    );
  };

  const handleRemoveRuleUser = (ruleId: string, userId: number | string) => {
    setAvailabilityRules((prev) =>
      prev.map((r) =>
        r.id === ruleId
          ? { ...r, assignedUserIds: r.assignedUserIds.filter((id) => String(id) !== String(userId)) }
          : r
      )
    );
  };

  const handleDeleteRule = (ruleId: string) => {
    setAvailabilityRules((prev) => prev.filter((r) => r.id !== ruleId));
  };

  const handleSave = () => {
    const name = String(fieldValues["name"] || "").trim();
    if (!name) {
      toast.error("Service name is required");
      return;
    }

    if (availableForAppointment && availabilityRules.length === 0) {
      toast.error("Please add at least one location in Availability");
      return;
    }

    const locIdsList: string[] = [];
    const seatsMap: Record<string, number> = {};
    const empsMap: Record<string, (string | number)[]> = {};
    const locationRooms: Record<string, { roomNumber?: string; roomName?: string; direction?: string }> = {};
    const allAssignedIds = new Set<string | number>();

    availabilityRules.forEach((r) => {
      locIdsList.push(r.locationId);
      const matchedLoc = fullOrgLocations.find((l) => l.id === r.locationId || l.name === r.locationId);
      const seats = Math.max(1, r.seats || 1);
      seatsMap[r.locationId] = seats;
      empsMap[r.locationId] = r.assignedUserIds;
      locationRooms[r.locationId] = {
        roomNumber: r.roomNumber || "",
        roomName: r.roomName || "",
        direction: r.direction || "",
      };

      if (matchedLoc) {
        seatsMap[matchedLoc.name] = seats;
        empsMap[matchedLoc.name] = r.assignedUserIds;
        locationRooms[matchedLoc.name] = {
          roomNumber: r.roomNumber || "",
          roomName: r.roomName || "",
          direction: r.direction || "",
        };
      }
      r.assignedUserIds.forEach((id) => allAssignedIds.add(id));
    });

    const locationIds = locIdsList.length > 0 ? locIdsList : undefined;
    const locationSeats = Object.keys(seatsMap).length > 0 ? seatsMap : undefined;
    const locationEmployees = Object.keys(empsMap).length > 0 ? empsMap : undefined;
    const maxSeats = availabilityRules[0]?.seats || 1;
    const assignedEmployees = Array.from(allAssignedIds);
    const nowStr = new Date().toISOString().replace("T", " ").substring(0, 16);

    const SYSTEM_KEYS = new Set([
      "name", "category", "cptCode", "description", "duration", "slotDuration", "price", "tax", "isActive", "assignedEmployees",
      "codeSystem", "defaultModifiers", "defaultUnits", "billTo", "priorAuthRequired",
    ]);
    // Billing codes. With code system None there is no code or modifiers. Never a diagnosis.
    const noCode = fieldValues["codeSystem"] === "None";
    const billing = {
      codeSystem: (fieldValues["codeSystem"] || undefined) as Service["codeSystem"],
      defaultModifiers: noCode ? [] : ((fieldValues["defaultModifiers"] as string[]) || []),
      defaultUnits: Number(fieldValues["defaultUnits"]) > 0 ? Number(fieldValues["defaultUnits"]) : 1,
      billTo: (fieldValues["billTo"] || undefined) as Service["billTo"],
      priorAuthRequired: String(fieldValues["priorAuthRequired"] || "").toLowerCase() === "yes" || fieldValues["priorAuthRequired"] === true,
    };
    const customFields: Record<string, any> = {};
    Object.entries(fieldValues).forEach(([k, v]) => {
      if (!SYSTEM_KEYS.has(k)) {
        customFields[k] = v;
      }
    });

    const effectiveDuration = Number(slotDuration) || Number(fieldValues["duration"]) || 30;
    const calculatedDeposit =
      prepaidDepositType === "deposit"
        ? Math.max(0, Number(prepaidDepositAmount) || 0)
        : Number(fieldValues["price"]) || 0;

    let savedItem: Service;
    if (mode === "edit" && service) {
      updateService(service.id, {
        name,
        description: String(fieldValues["description"] || ""),
        category: String(fieldValues["category"] || "General"),
        cptCode: noCode ? undefined : String(fieldValues["cptCode"] || "").trim() || undefined,
        ...billing,
        duration: effectiveDuration,
        slotDuration: effectiveDuration,
        price: Number(fieldValues["price"]) || 0,
        currency: "USD",
        tax: Number(fieldValues["tax"]) || 0,
        isActive: true,
        availableForAppointment,
        showInAiReception,
        deliveryModes,
        defaultVideoProvider,
        requirePaymentForOnlineJoin: deliveryModes.includes("video") ? requirePaymentForOnlineJoin : false,
        isPrepaid: availableForAppointment ? isPrepaid : false,
        prepaidDepositType: availableForAppointment && isPrepaid ? prepaidDepositType : "full",
        prepaidDepositAmount: availableForAppointment && isPrepaid ? calculatedDeposit : 0,
        assignedEmployees,
        locationIds,
        maxSeats,
        locationSeats,
        locationEmployees,
        locationRooms,
        activity: `Updated ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
        customFields,
      });
      syncServiceRooms(service.id, name, availabilityRules, allTeamEmps, fullOrgLocations);
      savedItem = {
        ...service,
        name,
        description: String(fieldValues["description"] || ""),
        category: String(fieldValues["category"] || "General"),
        cptCode: noCode ? undefined : String(fieldValues["cptCode"] || "").trim() || undefined,
        ...billing,
        duration: effectiveDuration,
        slotDuration: effectiveDuration,
        price: Number(fieldValues["price"]) || 0,
        currency: "USD",
        tax: Number(fieldValues["tax"]) || 0,
        isActive: true,
        availableForAppointment,
        showInAiReception,
        deliveryModes,
        defaultVideoProvider,
        requirePaymentForOnlineJoin: deliveryModes.includes("video") ? requirePaymentForOnlineJoin : false,
        isPrepaid: availableForAppointment ? isPrepaid : false,
        prepaidDepositType: availableForAppointment && isPrepaid ? prepaidDepositType : "full",
        prepaidDepositAmount: availableForAppointment && isPrepaid ? calculatedDeposit : 0,
        assignedEmployees,
        locationIds,
        maxSeats,
        locationSeats,
        locationEmployees,
        locationRooms,
        customFields,
      };
      toast.success(`"${name}" updated`);
    } else {
      savedItem = addService({
        name,
        description: String(fieldValues["description"] || ""),
        category: String(fieldValues["category"] || "General"),
        cptCode: noCode ? undefined : String(fieldValues["cptCode"] || "").trim() || undefined,
        ...billing,
        duration: effectiveDuration,
        slotDuration: effectiveDuration,
        price: Number(fieldValues["price"]) || 0,
        currency: "USD",
        tax: Number(fieldValues["tax"]) || 0,
        isActive: true,
        availableForAppointment,
        showInAiReception,
        deliveryModes,
        defaultVideoProvider,
        requirePaymentForOnlineJoin: deliveryModes.includes("video") ? requirePaymentForOnlineJoin : false,
        isPrepaid: availableForAppointment ? isPrepaid : false,
        prepaidDepositType: availableForAppointment && isPrepaid ? prepaidDepositType : "full",
        prepaidDepositAmount: availableForAppointment && isPrepaid ? calculatedDeposit : 0,
        assignedEmployees,
        locationIds,
        maxSeats,
        locationSeats,
        locationEmployees,
        locationRooms,
        createdAt: nowStr,
        activity: `Created ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
        customFields,
      });
      syncServiceRooms(savedItem.id, savedItem.name, availabilityRules, allTeamEmps, fullOrgLocations);
      toast.success(`"${savedItem.name}" added`);
    }

    onSaved?.(savedItem);
    onClose();
  };

  // Render Drawer Tabs: if availableForAppointment is false, ONLY show Overview!
  const renderDrawerTabs = () => {
    if (!availableForAppointment) {
      return (
        <div className="flex items-center p-1 bg-surface-muted rounded-xl">
          <div
            className="flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs bg-surface text-fg shadow-2xs font-bold"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <Layers className="w-3.5 h-3.5 text-primary-fg-600" />
            <span>Overview</span>
          </div>
        </div>
      );
    }

    return (
      <div className="flex items-center p-1 bg-surface-muted rounded-xl gap-1">
        <button
          type="button"
          onClick={() => setDrawerActiveTab("overview")}
          className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs transition-all cursor-pointer ${
            drawerActiveTab === "overview"
              ? "bg-surface text-fg shadow-2xs font-bold"
              : "text-fg-muted hover:text-fg-soft font-semibold"
          }`}
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          <Layers className="w-3.5 h-3.5 text-primary-fg-600" />
          <span>Overview</span>
        </button>
        <button
          type="button"
          onClick={() => setDrawerActiveTab("availability")}
          className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs transition-all cursor-pointer ${
            drawerActiveTab === "availability"
              ? "bg-surface text-fg shadow-2xs font-bold"
              : "text-fg-muted hover:text-fg-soft font-semibold"
          }`}
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          <Clock className="w-3.5 h-3.5 text-primary-fg-600" />
          <span>Availability</span>
          {availabilityRules.length > 0 && (
            <span className="px-1.5 py-0.2 bg-primary-100 text-primary-fg-700 text-[10px] font-bold rounded-full">
              {availabilityRules.length}
            </span>
          )}
        </button>
      </div>
    );
  };

  /** Billing codes: stacked vertically with human-readable labels, tooltips, and dropdown for Pre-Auth Required. */
  const renderBillingSection = (section: OverviewSection) => {
    if (section.id !== "sec-service-billing") return null;
    const byKey = new Map(getAllFields("service").map((f) => [f.key, f]));
    const sys = (fieldValues["codeSystem"] || "CPT") as CodeSystemName;
    const set = (k: string, v: any) => setFieldValues((prev) => ({ ...prev, [k]: v }));

    const BILLING_LABELS: Record<string, { label: string; tooltip: string }> = {
      codeSystem: {
        label: "Code System",
        tooltip: "Select the billing code system (CPT, HCPCS, CDT, or None).",
      },
      cptCode: {
        label: "CPT / Service Code",
        tooltip: "Standard procedure or service code copied onto encounters and claims.",
      },
      defaultModifiers: {
        label: "Default Modifiers",
        tooltip: "Default billing modifiers (e.g. RT, LT, 25, 59) pre-filled for this service.",
      },
      defaultUnits: {
        label: "Default Units",
        tooltip: "Default number of units billed per encounter.",
      },
      billTo: {
        label: "Bill To",
        tooltip: "Default payer type (Medical, Vision, Dental, or Patient).",
      },
      priorAuthRequired: {
        label: "Pre-Auth Required",
        tooltip: "Whether insurance prior authorization is required before rendering this service.",
      },
    };

    const labelOf = (k: string) => {
      const reg = byKey.get(k);
      const fallback = BILLING_LABELS[k];
      const text = reg?.label && reg.label !== k ? reg.label : fallback?.label || k;
      const tip = reg?.tooltip || fallback?.tooltip;
      return (
        <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-fg-muted">
          <span>
            {text}
            {reg?.required && !(k === "cptCode" && sys === "None") ? (
              <span className="text-danger-fg-500"> *</span>
            ) : null}
          </span>
          {tip && <InfoTooltip text={tip} />}
        </label>
      );
    };

    const BILLING_FALLBACK_FIELDS: Record<string, any> = {
      codeSystem: {
        key: "codeSystem",
        label: "Code System",
        module: "service",
        inputType: "select",
        required: true,
        options: ["CPT", "HCPCS", "CDT", "None"].map((v, i) => ({ id: i + 1, label: v, value: v })),
      },
      defaultModifiers: {
        key: "defaultModifiers",
        label: "Default Modifiers",
        module: "service",
        inputType: "multiselect",
        options: ["RT", "LT", "25", "26", "TC", "50", "59", "GT"].map((v, i) => ({ id: i + 1, label: v, value: v })),
      },
      defaultUnits: {
        key: "defaultUnits",
        label: "Default Units",
        module: "service",
        inputType: "number",
        placeholder: "1",
      },
      billTo: {
        key: "billTo",
        label: "Bill To",
        module: "service",
        inputType: "select",
        options: [
          { id: 1, label: "Medical", value: "medical" },
          { id: 2, label: "Vision", value: "vision" },
          { id: 3, label: "Dental", value: "dental" },
          { id: 4, label: "Patient", value: "patient" },
        ],
      },
      priorAuthRequired: {
        key: "priorAuthRequired",
        label: "Pre-Auth Required",
        module: "service",
        inputType: "select",
        options: [
          { id: 1, label: "No (Not Required)", value: "No" },
          { id: 2, label: "Yes (Required)", value: "Yes" },
        ],
      },
    };

    const field = (k: string) => {
      const reg = byKey.get(k);
      const fb = BILLING_FALLBACK_FIELDS[k];
      const resolvedField =
        k === "priorAuthRequired"
          ? { ...(reg || fb), ...fb }
          : reg && (reg.inputType === fb?.inputType || !fb)
          ? reg
          : { ...(reg || {}), ...fb };
      const rawVal =
        k === "priorAuthRequired"
          ? typeof fieldValues[k] === "boolean"
            ? fieldValues[k]
              ? "Yes"
              : "No"
            : fieldValues[k] || "No"
          : fieldValues[k] ?? "";
      return (
        <div key={k}>
          {labelOf(k)}
          <FieldInputRenderer field={resolvedField as any} value={rawVal} onChange={(v) => set(k, v)} />
        </div>
      );
    };

    return (
      <div className="grid grid-cols-1 gap-4">
        {field("codeSystem")}
        {sys !== "None" && (
          <div>
            {labelOf("cptCode")}
            <CPTCodeInput value={String(fieldValues["cptCode"] || "")} system={sys} onChange={(code) => set("cptCode", code)} />
          </div>
        )}
        {sys !== "None" && field("defaultModifiers")}
        {field("defaultUnits")}
        {field("billTo")}
        {field("priorAuthRequired")}
      </div>
    );
  };

  const renderAvailabilityTab = () => {
    const filteredStaffList = allTeamEmps.filter((e) =>
      e.name.toLowerCase().includes(staffSearchQuery.toLowerCase()) ||
      e.role.toLowerCase().includes(staffSearchQuery.toLowerCase()) ||
      (e.email && e.email.toLowerCase().includes(staffSearchQuery.toLowerCase()))
    );

    return (
      <div className="space-y-4 animate-in fade-in duration-200">
        {/* Availability Header info */}
        <div className="flex items-center justify-between pb-1">
          <div>
            <h3 className="text-xs font-bold text-fg-soft uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
              Appointment Availability & Locations
            </h3>
            <p className="text-[11px] text-fg-muted mt-0.5">
              Configure slot duration and branch availability rules for booking appointments.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-fg-muted bg-surface-muted px-2 py-0.5 rounded-full">
            {availabilityRules.length} {availabilityRules.length === 1 ? "location" : "locations"}
          </span>
        </div>

        {/* ── Slot Duration (Above Locations, Common for All Locations) ── */}
        <div className="bg-surface-subtle/90 border border-line rounded-2xl p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-fg-soft flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
              <Clock className="w-3.5 h-3.5 text-primary-fg-600" />
              <span>Slot Duration <span className="text-accent-rose-fg-500">*</span></span>
            </label>
            <span className="text-[10px] font-medium text-fg-muted bg-surface px-2 py-0.5 rounded-md border border-line/80">
              Common across all locations
            </span>
          </div>
          <p className="text-[11px] text-fg-muted leading-normal">
            The booking slot duration for appointments of this service across all clinic locations.
          </p>
          <div className="flex items-center gap-3 pt-1">
            <div className="relative w-44">
              <input
                type="number"
                min={1}
                step={5}
                value={slotDuration || ""}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  const finalVal = isNaN(val) ? 0 : Math.max(0, val);
                  setSlotDuration(finalVal);
                  setFieldValues((prev) => ({ ...prev, duration: finalVal, slotDuration: finalVal }));
                }}
                className="w-full px-3.5 py-2.5 bg-surface border border-line hover:border-line-strong focus:border-primary-500 focus:ring-2 focus:ring-primary-100 rounded-xl text-xs font-bold text-fg-soft transition-all outline-none shadow-2xs pr-12"
                style={{ fontFamily: "Outfit, sans-serif" }}
                placeholder="30"
              />
              <span className="absolute right-3.5 top-3 text-[11px] font-semibold text-fg-subtle pointer-events-none">
                mins
              </span>
            </div>
          </div>
        </div>

        {/* ── Consultation Mode & Video Settings ── */}
        <div className="bg-surface-subtle/90 border border-line rounded-2xl p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <label className="text-xs font-bold text-fg-soft flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                <Video className="w-3.5 h-3.5 text-primary-fg-600" />
                <span>Consultation Mode & Telehealth</span>
              </label>
              <p className="text-[11px] text-fg-muted mt-0.5">
                Choose whether this service is delivered In-Person, via Online Teleconsultation, or both.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "both", label: "Both Modes", modes: ["inPerson", "video"] as ServiceDeliveryMode[] },
              { id: "video", label: "Online Only", modes: ["video"] as ServiceDeliveryMode[] },
              { id: "inPerson", label: "In-Person Only", modes: ["inPerson"] as ServiceDeliveryMode[] },
            ].map((opt) => {
              const active =
                deliveryModes.length === opt.modes.length &&
                opt.modes.every((m) => deliveryModes.includes(m));
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDeliveryModes(opt.modes)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-emphasis text-fg-on-emphasis border-emphasis shadow-2xs"
                      : "bg-surface text-fg-secondary border-line hover:border-line-strong"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {deliveryModes.includes("video") && (
            <div className="pt-2 border-t border-line/80 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-fg-secondary">Default Video Platform</span>
                <span className="text-[11px] font-semibold text-primary-fg-700 bg-primary-50 px-2.5 py-1 rounded-lg border border-primary-200/60">
                  Google Meet
                </span>
              </div>

              <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-fg-soft block">
                    Lock Video Join Until Paid
                  </span>
                  <span className="text-[10px] text-fg-muted">
                    Withhold Client Portal "Join Call" button until the linked invoice is settled
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={requirePaymentForOnlineJoin}
                  onClick={() => setRequirePaymentForOnlineJoin((v) => !v)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    requirePaymentForOnlineJoin ? "bg-primary-600" : "bg-surface-stronger"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                      requirePaymentForOnlineJoin ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </label>
            </div>
          )}
        </div>

        {/* ── Prepaid Appointment / Upfront Collection Card ── */}
        <div className={`border rounded-2xl p-4 shadow-2xs transition-all space-y-3 ${
          isPrepaid ? "bg-primary-50/50 border-primary-200" : "bg-surface-subtle/90 border-line"
        }`}>
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-fg-soft flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                  <CreditCard className="w-3.5 h-3.5 text-primary-fg-600" />
                  <span>Require Upfront Payment (Prepaid)</span>
                </label>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                  isPrepaid 
                    ? "bg-primary-100 text-primary-fg-800 border-primary-200" 
                    : "bg-surface text-fg-muted border-line/80"
                }`}>
                  {isPrepaid ? "Prepaid Active" : "Pay at Visit (Default)"}
                </span>
              </div>
              <p className="text-[11px] text-fg-muted leading-normal">
                Collect payment from clients upfront when scheduling this appointment in the client portal. When active, booking confirmation is issued only upon successful payment.
              </p>
            </div>

            {/* Toggle Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={isPrepaid}
              onClick={() => setIsPrepaid(!isPrepaid)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 shrink-0 ${
                isPrepaid ? "bg-primary-600" : "bg-surface-stronger"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface shadow-md ring-0 transition duration-200 ease-in-out ${
                  isPrepaid ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Conditional Options when Prepaid is enabled */}
          {isPrepaid && (
            <div className="pt-2 border-t border-primary-100 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-fg-secondary block uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Collection Requirement
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {/* Full Service Price Option */}
                  <label
                    onClick={() => setPrepaidDepositType("full")}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                      prepaidDepositType === "full"
                        ? "bg-surface border-primary-500 shadow-xs ring-1 ring-primary-500/20"
                        : "bg-surface/80 border-line hover:border-line-strong"
                    }`}
                  >
                    <input
                      type="radio"
                      name="prepaidDepositType"
                      checked={prepaidDepositType === "full"}
                      onChange={() => setPrepaidDepositType("full")}
                      className="mt-0.5 text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                    />
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-fg-soft block" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Full Service Amount (${Number(fieldValues.price || 0).toFixed(2)})
                      </span>
                      <span className="text-[10px] text-fg-muted block leading-tight">
                        Client pays total price configured in Overview.
                      </span>
                    </div>
                  </label>

                  {/* Partial Deposit Option */}
                  <label
                    onClick={() => setPrepaidDepositType("deposit")}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                      prepaidDepositType === "deposit"
                        ? "bg-surface border-primary-500 shadow-xs ring-1 ring-primary-500/20"
                        : "bg-surface/80 border-line hover:border-line-strong"
                    }`}
                  >
                    <input
                      type="radio"
                      name="prepaidDepositType"
                      checked={prepaidDepositType === "deposit"}
                      onChange={() => setPrepaidDepositType("deposit")}
                      className="mt-0.5 text-primary-fg-600 focus:ring-primary-500 cursor-pointer"
                    />
                    <div className="space-y-0.5 flex-1">
                      <span className="text-xs font-bold text-fg-soft block" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Partial Deposit Fee
                      </span>
                      <span className="text-[10px] text-fg-muted block leading-tight">
                        Fixed booking deposit to reserve the slot.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Deposit Amount input if "deposit" is selected */}
              {prepaidDepositType === "deposit" && (
                <div className="space-y-1 pt-1 animate-in fade-in duration-150">
                  <label className="text-[11px] font-semibold text-fg-secondary flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                    <span>Deposit Amount <span className="text-accent-rose-fg-500">*</span></span>
                  </label>
                  <div className="relative w-44">
                    <span className="absolute left-3.5 top-2.5 text-xs font-bold text-fg-subtle pointer-events-none">
                      $
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={prepaidDepositAmount || ""}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setPrepaidDepositAmount(isNaN(val) ? 0 : Math.max(0, val));
                      }}
                      className="w-full pl-8 pr-3 py-2 bg-surface border border-line hover:border-line-strong focus:border-primary-500 focus:ring-2 focus:ring-primary-100 rounded-xl text-xs font-bold text-fg-soft transition-all outline-none shadow-2xs"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                      placeholder="50.00"
                    />
                  </div>
                </div>
              )}

              {/* Helpful Banner */}
              <div className="flex items-start gap-2 p-2.5 rounded-xl bg-primary-100/60 border border-primary-200/80 text-[11px] text-primary-fg-900 leading-normal">
                <ShieldCheck className="w-4 h-4 text-primary-fg-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Client Portal View:</strong> In the patient booking screen, clients selecting this service will be guided to a payment step to pay {prepaidDepositType === "full" ? `$${Number(fieldValues.price || 0).toFixed(2)}` : `$${Number(prepaidDepositAmount || 0).toFixed(2)}`} before their appointment booking is confirmed.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Location Availability Rules Cards */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <h4 className="text-[11px] font-bold text-fg-secondary uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
              Location Rules
            </h4>
          </div>

          {availabilityRules.length === 0 ? (
            <div className="p-6 text-center bg-surface-subtle border border-dashed border-line-strong rounded-2xl space-y-2">
              <MapPin className="w-6 h-6 text-fg-subtle mx-auto" />
              <p className="text-xs font-semibold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                No availability locations configured
              </p>
              <p className="text-[11px] text-fg-subtle max-w-xs mx-auto">
                Add an availability rule to define where clients can book this service and who provides it.
              </p>
            </div>
          ) : (
            availabilityRules.map((rule, idx) => {
              const assignedUsers = allTeamEmps.filter((e) =>
                rule.assignedUserIds.some((id) => String(id) === String(e.id))
              );
              const isStaffPickerOpen = activeStaffDropdownLocId === rule.id;

              return (
                <div
                  key={rule.id}
                  className="bg-surface border border-line rounded-2xl p-4 shadow-2xs hover:border-line-strong transition-all space-y-3 relative group"
                >
                  {/* Card Header */}
                  <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-primary-50 text-primary-fg-600 text-[10px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                        {fullOrgLocations.find((l) => l.id === rule.locationId || l.name === rule.locationId)?.name || "Location Configuration"}
                      </span>
                      <span className="text-[10px] font-medium text-fg-muted bg-surface-muted px-1.5 py-0.5 rounded-md">
                        Branch Configuration
                      </span>
                    </div>

                    {/* Delete rule button */}
                    <button
                      type="button"
                      onClick={() => handleDeleteRule(rule.id)}
                      className="p-1 text-fg-subtle hover:text-accent-rose-fg-600 hover:bg-accent-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="Remove this location"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Row 1: Location & Seats */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                    {/* Location */}
                    <div className="sm:col-span-8 space-y-1">
                      <label className="block text-[11px] font-semibold text-fg-secondary flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                        <MapPin className="w-3 h-3 text-primary-fg-600" />
                        <span>Location <span className="text-accent-rose-fg-500">*</span></span>
                      </label>
                      <select
                        value={rule.locationId}
                        onChange={(e) => handleUpdateRuleField(rule.id, "locationId", e.target.value)}
                        className="w-full px-3 py-2 bg-surface-subtle border border-line hover:border-line-strong focus:border-primary-500 rounded-xl text-xs font-semibold text-fg-soft transition-colors cursor-pointer outline-none shadow-2xs"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {fullOrgLocations.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            📍 {loc.name} {loc.name.toLowerCase() === "online" ? "(Virtual)" : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Seat Capacity */}
                    <div className="sm:col-span-4 space-y-1">
                      <label className="block text-[11px] font-semibold text-fg-secondary flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                        <Users className="w-3 h-3 text-primary-fg-600" />
                        <span>Seats <span className="text-accent-rose-fg-500">*</span></span>
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={rule.seats}
                        onChange={(e) => handleUpdateRuleField(rule.id, "seats", parseInt(e.target.value, 10) || 1)}
                        className="w-full px-3 py-2 bg-surface-subtle border border-line hover:border-line-strong focus:border-primary-500 rounded-xl text-xs font-bold text-fg-soft text-center transition-colors outline-none shadow-2xs"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      />
                    </div>
                  </div>

                  {/* Row 2 & 3: Room details (physical) OR Virtual Telehealth note (Online) */}
                  {(() => {
                    const matchedRuleLoc = fullOrgLocations.find(
                      (l) => l.id === rule.locationId || l.name === rule.locationId
                    );
                    const isVirtualLoc =
                      matchedRuleLoc?.name?.toLowerCase() === "online" ||
                      matchedRuleLoc?.name?.toLowerCase().includes("virtual") ||
                      rule.locationId.toLowerCase() === "online";
                    if (isVirtualLoc) {
                      return (
                        <div className="p-3 rounded-xl bg-primary-50/60 border border-primary-200/70 flex items-center gap-2.5 text-xs text-primary-fg-900">
                          <Video className="w-4 h-4 text-primary-fg-600 shrink-0" />
                          <span>
                            Virtual Teleconsultation location — Google Meet link will be generated automatically at booking.
                          </span>
                        </div>
                      );
                    }
                    return (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start pt-1">
                          <div className="sm:col-span-5 space-y-1">
                            <label className="block text-[11px] font-semibold text-fg-secondary flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                              <Building2 className="w-3 h-3 text-primary-fg-600" />
                              <span>Room Number</span>
                            </label>
                            <input
                              type="text"
                              value={rule.roomNumber || ""}
                              onChange={(e) => handleUpdateRuleField(rule.id, "roomNumber", e.target.value)}
                              placeholder="e.g. 101, Suite 4B"
                              className="w-full px-3 py-2 bg-surface-subtle border border-line hover:border-line-strong focus:border-primary-500 rounded-xl text-xs font-medium text-fg-soft transition-colors outline-none shadow-2xs"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            />
                          </div>

                          <div className="sm:col-span-7 space-y-1">
                            <label className="block text-[11px] font-semibold text-fg-secondary flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                              <Layers className="w-3 h-3 text-primary-fg-600" />
                              <span>Label (Name of the room)</span>
                            </label>
                            <input
                              type="text"
                              value={rule.roomName || ""}
                              onChange={(e) => handleUpdateRuleField(rule.id, "roomName", e.target.value)}
                              placeholder="e.g. Consultation Room 1"
                              className="w-full px-3 py-2 bg-surface-subtle border border-line hover:border-line-strong focus:border-primary-500 rounded-xl text-xs font-medium text-fg-soft transition-colors outline-none shadow-2xs"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            />
                          </div>
                        </div>

                        <div className="space-y-1 pt-1">
                          <label className="block text-[11px] font-semibold text-fg-secondary flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                            <Navigation className="w-3 h-3 text-primary-fg-600" />
                            <span>Directions</span>
                          </label>
                          <input
                            type="text"
                            value={rule.direction || ""}
                            onChange={(e) => handleUpdateRuleField(rule.id, "direction", e.target.value)}
                            placeholder="e.g. Ground floor, turn left past main reception desk"
                            className="w-full px-3 py-2 bg-surface-subtle border border-line hover:border-line-strong focus:border-primary-500 rounded-xl text-xs font-medium text-fg-soft transition-colors outline-none shadow-2xs"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          />
                        </div>
                      </>
                    );
                  })()}

                  {/* Assign User Section */}
                  <div className="pt-2 border-t border-line-subtle space-y-2 relative">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-fg-secondary flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                        <UserPlus className="w-3 h-3 text-primary-fg-600" />
                        <span>Assign User(s)</span>
                        {assignedUsers.length > 0 && (
                          <span className="text-[10px] text-fg-subtle font-normal">
                            ({assignedUsers.length} assigned)
                          </span>
                        )}
                      </label>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setStaffSearchQuery("");
                          setActiveStaffDropdownLocId(isStaffPickerOpen ? null : rule.id);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-primary-fg-600 bg-primary-50 hover:bg-primary-100 rounded-lg transition-colors cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>{assignedUsers.length > 0 ? "Edit Users" : "+ Assign User"}</span>
                      </button>
                    </div>

                    {/* Assigned User Chips */}
                    {assignedUsers.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {assignedUsers.map((emp) => (
                          <div
                            key={emp.id}
                            className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 bg-surface-subtle border border-line rounded-lg group/chip hover:border-line-strong transition-colors"
                          >
                            <div className="w-4 h-4 rounded-full bg-emphasis-soft text-fg-on-emphasis text-[8px] font-bold flex items-center justify-center shrink-0">
                              {emp.initials}
                            </div>
                            <span className="text-xs font-semibold text-fg-soft leading-tight" style={{ fontFamily: "Outfit, sans-serif" }}>
                              {emp.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveRuleUser(rule.id, emp.id)}
                              className="ml-0.5 text-fg-subtle hover:text-accent-rose-fg-600 cursor-pointer p-0.5 rounded hover:bg-accent-rose-50 transition-colors"
                              title="Remove user"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-fg-subtle italic">
                        No specific practitioner assigned. Available to all team members.
                      </p>
                    )}

                    {/* Staff Selection Popover */}
                    {isStaffPickerOpen && (
                      <div
                        ref={staffDropdownRef}
                        className="absolute z-50 left-0 right-0 mt-1 bg-surface border border-line rounded-xl shadow-xl p-2.5 space-y-2 animate-in fade-in-80 zoom-in-95 max-w-sm"
                      >
                        <div className="flex items-center justify-between pb-1.5 border-b border-line-subtle">
                          <span className="text-xs font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                            Assign Practitioners
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveStaffDropdownLocId(null)}
                            className="text-fg-subtle hover:text-fg-tertiary p-1 rounded-md cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 top-2.5" />
                          <input
                            type="text"
                            placeholder="Search by name or role..."
                            value={staffSearchQuery}
                            onChange={(e) => setStaffSearchQuery(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 bg-surface-subtle border border-line rounded-lg text-xs font-medium text-fg-soft focus:outline-none focus:ring-1 focus:ring-primary-500 focus:bg-surface"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                            autoFocus
                          />
                        </div>

                        <div className="max-h-48 overflow-y-auto space-y-1">
                          {filteredStaffList.length === 0 ? (
                            <div className="text-center py-3 text-xs text-fg-subtle">
                              No practitioners matching "{staffSearchQuery}"
                            </div>
                          ) : (
                            filteredStaffList.map((emp) => {
                              const isChecked = rule.assignedUserIds.some((id) => String(id) === String(emp.id));
                              return (
                                <button
                                  key={emp.id}
                                  type="button"
                                  onClick={() => handleToggleRuleUser(rule.id, emp.id)}
                                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                                    isChecked ? "bg-primary-50/80 text-primary-fg-900 font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                                      isChecked ? "bg-primary-600 border-primary-600 text-fg-on-emphasis" : "border-line-strong bg-surface"
                                    }`}>
                                      {isChecked && <Check className="w-2.5 h-2.5" />}
                                    </div>
                                    <div className="w-5 h-5 rounded-full bg-emphasis-muted text-fg-on-emphasis text-[9px] font-bold flex items-center justify-center shrink-0">
                                      {emp.initials}
                                    </div>
                                    <div className="text-left">
                                      <span className="text-xs font-bold text-fg-soft block" style={{ fontFamily: "Outfit, sans-serif" }}>
                                        {emp.name}
                                      </span>
                                      <span className="text-[10px] text-fg-subtle block leading-tight">
                                        {emp.role}
                                      </span>
                                    </div>
                                  </div>
                                  {isChecked && <UserCheck className="w-3.5 h-3.5 text-primary-fg-600 shrink-0" />}
                                </button>
                              );
                            })
                          )}
                        </div>

                        <div className="pt-2 border-t border-line-subtle flex items-center justify-between">
                          <span className="text-[11px] text-fg-muted font-medium">
                            {assignedUsers.length} selected
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveStaffDropdownLocId(null)}
                            className="px-3 py-1 bg-emphasis-soft text-fg-on-emphasis text-xs font-semibold rounded-lg hover:bg-emphasis transition-colors cursor-pointer"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Small Add Location Button */}
        <div className="pt-1">
          <button
            type="button"
            onClick={handleAddAvailabilityRule}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-50 hover:bg-primary-100 text-primary-fg-700 text-xs font-semibold rounded-lg border border-primary-200/80 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-98"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <Plus className="w-3.5 h-3.5 text-primary-fg-600" />
            <span>Add Location</span>
          </button>
        </div>
      </div>
    );
  };

  // Footer with "Available for appointment" and "Show in AI Reception" checkboxes
  const renderFooter = () => (
    <div className="flex items-center justify-between w-full gap-3">
      <div className="flex flex-wrap items-center gap-4">
        {/* Available for appointment checkbox */}
        <label className="inline-flex items-center gap-2 cursor-pointer select-none group py-1">
          <input
            type="checkbox"
            checked={availableForAppointment}
            onChange={(e) => {
              const checked = e.target.checked;
              setAvailableForAppointment(checked);
              if (!checked && drawerActiveTab === "availability") {
                setDrawerActiveTab("overview");
              }
            }}
            className="w-4 h-4 rounded text-primary-fg-600 border-line-strong focus:ring-primary-500 cursor-pointer transition-colors"
          />
          <span className="text-xs font-semibold text-fg-secondary group-hover:text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
            Available for appointment
          </span>
        </label>

        {/* Show in AI Reception checkbox */}
        <label className="inline-flex items-center gap-2 cursor-pointer select-none group py-1">
          <input
            type="checkbox"
            checked={showInAiReception}
            onChange={(e) => setShowInAiReception(e.target.checked)}
            className="w-4 h-4 rounded text-primary-fg-600 border-line-strong focus:ring-primary-500 cursor-pointer transition-colors"
          />
          <span className="text-xs font-semibold text-fg-secondary group-hover:text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
            Show in AI Reception
          </span>
        </label>
      </div>

      {/* Primary button */}
      <button
        type="button"
        onClick={handleSave}
        className="flex items-center gap-1.5 px-4 py-2 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-lg text-sm font-medium transition-colors cursor-pointer shadow-xs shrink-0"
        style={{ fontFamily: "Outfit, sans-serif" }}
      >
        {mode === "edit" ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        <span>{mode === "edit" ? "Save Changes" : "Add Product"}</span>
      </button>
    </div>
  );

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title={mode === "edit" ? "Product Details" : "Add New Product"}
        subtitle={mode === "edit" ? (service?.name || "Edit offering") : "Define a product or service offering for your team"}
        icon={mode === "edit" ? <Briefcase className="w-4 h-4 text-primary-fg-600" /> : <Plus className="w-4 h-4 text-primary-fg-600" />}
        width="max-w-xl"
        zIndex={zIndex}
        tabs={renderDrawerTabs()}
        bodyClassName="p-5 sm:p-6 space-y-5"
        footer={renderFooter()}
      >
        {drawerActiveTab === "overview" || !availableForAppointment ? (
          <DraggableOverviewSections
            mode="service"
            customFieldsModule="service"
            sections={serviceSections.filter((s) => s.id !== "sec-service-assignment")}
            onSectionsChange={setServiceSections}
            fieldValues={fieldValues}
            onFieldValueChange={(k, v) => setFieldValues((prev) => ({ ...prev, [k]: v }))}
            renderCustomSection={renderBillingSection}
          />
        ) : (
          renderAvailabilityTab()
        )}
      </DrawerShell>

      {fieldModalOpen && (
        <SelectFieldsModal
          onlyModules={["service"]}
          initiallySelected={
            targetSectionIdForField === "sec-service-info"
              ? serviceVisibleFieldKeys
              : []
          }
          onClose={() => {
            setFieldModalOpen(false);
            setTargetSectionIdForField(null);
          }}
          onApply={handleApplySelectedFields}
        />
      )}

      {addSectionDrawerOpen && (
        <AdminSectionDrawer
          section={null}
          initialModule="service"
          isAdmin={false}
          zIndex={zIndex + 10}
          onClose={() => setAddSectionDrawerOpen(false)}
          onSaved={() => setAddSectionDrawerOpen(false)}
        />
      )}
    </>
  );
}
