import React, { useState, useEffect, useMemo, useRef } from "react";
import ClientPortalSettingsTab from "./ClientPortalSettingsTab";
import {
  X,
  Building2,
  Globe,
  Mail,
  Phone,
  Clock,
  MapPin,
  CreditCard,
  Plus,
  Edit2,
  Edit3,
  Trash2,
  Check,
  ChevronDown,
  ChevronRight,
  Save,
  Layers,
  Sparkles,
  ExternalLink,
  Shield,
  FileText,
  Type,
  Hash,
  Calendar,
  DollarSign,
  Tag,
  AlignLeft,
  User,
  Sliders,
  GripVertical,
  PhoneCall,
  Settings as SettingsIcon,
  Camera,
  PhoneOff,
  Ban,
  ShieldCheck,
  Lock,
  RotateCcw,
  Info,
  Copy,
  Briefcase,
} from "lucide-react";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { Tooltip } from "../ui/Tooltip";
import { Switch } from "../ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { toast } from "sonner";
import {
  useFieldRegistry,
  FieldDefinition,
  SectionDefinition,
} from "../../context/FieldRegistryContext";
import { SelectFieldsModal, CreateFieldModal } from "../help/FieldManager";
import { InfoTooltip } from "../help/InfoTooltip";
import { AdminSectionDrawer } from "../../pages/admin/components/AdminSectionDrawer";
import { AdminFieldDrawer } from "../../pages/admin/components/AdminFieldDrawer";
import { AddOrganizationDrawer } from "./AddOrganizationDrawer";
import {
  INITIAL_CATEGORIES,
  STANDARD_LOCATIONS,
  getIndustriesForCategory,
} from "../../../data/industryReferenceData";
import { COUNTRIES, TIMEZONES } from "../../pages/settings-constants";
import ClockTimePicker from "../ui/ClockTimePicker";

export interface CustomFieldItem {
  id: string;
  key: string;
  label: string;
  type: string;
  value: string;
  required?: boolean;
}

export interface CustomSectionItem {
  id: string;
  title: string;
  description?: string;
  iconName?: string;
  fields: CustomFieldItem[];
}

export interface OrganizationDetail {
  id: string;
  name: string;
  logo?: string;
  flag?: string;
  email: string;
  phone?: string;
  industryCategory?: string;
  industry: string;
  location?: string;
  locations?: string[];
  preferredTime?: string;
  timezone?: string;
  defaultCallingCountry?: string;
  address?: string;
  billingContactName?: string;
  billingContactEmail?: string;
  registrationIdType?: string;
  registrationNumber?: string;
  website?: string;
  socialMediaUrl?: string;
  language?: string;
  status: "Active" | "Inactive";
  users?: number;
  createdDate?: string;
  customSections?: CustomSectionItem[];
  customFields?: Record<string, any>;
}

export interface LocationDayTimeSlot {
  start: string;
  end: string;
  durationMinutes?: number;
}

export interface LocationDayAvailability {
  enabled: boolean;
  slots: LocationDayTimeSlot[];
}

export type LocationWeeklySlots = Record<string, LocationDayAvailability>;

export interface OrganizationLocationItem {
  id: string;
  name: string;
  type?: "physical" | "online";
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  timezone?: string;
  isPrimary: boolean;
  workingHours?: any;
  weeklySlots?: LocationWeeklySlots;
  daysOff?: any[];
}

const WEEKDAYS = [
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
  { key: "saturday", label: "Saturday" },
  { key: "sunday", label: "Sunday" },
];

function createDefaultLocationWeeklySlots(): LocationWeeklySlots {
  const result: LocationWeeklySlots = {};
  WEEKDAYS.forEach(({ key }) => {
    const isWeekend = key === "saturday" || key === "sunday";
    result[key] = {
      enabled: !isWeekend,
      slots: isWeekend ? [] : [{ start: "09:00", end: "17:00", durationMinutes: 30 }],
    };
  });
  return result;
}

function convertWorkingHoursToWeeklySlots(workingHours?: any): LocationWeeklySlots {
  if (!workingHours) return createDefaultLocationWeeklySlots();
  const result: LocationWeeklySlots = {};
  WEEKDAYS.forEach(({ key }) => {
    const wh = workingHours[key];
    if (wh && wh.enabled) {
      result[key] = {
        enabled: true,
        slots: [
          {
            start: wh.start || "09:00",
            end: wh.end || "17:00",
            durationMinutes: 30,
          },
        ],
      };
    } else if (wh && !wh.enabled) {
      result[key] = { enabled: false, slots: [] };
    } else {
      const isWeekend = key === "saturday" || key === "sunday";
      result[key] = {
        enabled: !isWeekend,
        slots: isWeekend ? [] : [{ start: "09:00", end: "17:00", durationMinutes: 30 }],
      };
    }
  });
  return result;
}

function convertWeeklySlotsToWorkingHours(slots: LocationWeeklySlots): any {
  const wh: any = {};
  WEEKDAYS.forEach(({ key }) => {
    const day = slots[key];
    const first = day?.slots?.[0];
    const last = day?.slots?.[day.slots.length - 1];
    wh[key] = {
      enabled: !!day?.enabled && (day.slots?.length || 0) > 0,
      start: first?.start || "09:00",
      end: last?.end || "17:00",
    };
  });
  return wh;
}

interface OrganizationDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  organization: OrganizationDetail | null;
  onSave: (updated: OrganizationDetail) => void;
  inline?: boolean;
}

export default function OrganizationDetailDrawer({
  isOpen,
  onClose,
  organization,
  onSave,
  inline = false,
}: OrganizationDetailDrawerProps) {
  const [formData, setFormData] = useState<OrganizationDetail | null>(null);

  // Field Registry hooks (linked with Admin Custom Fields)
  const {
    getAllFields,
    getAllSections,
    addCustomSection,
    updateCustomSection,
    deleteCustomSection,
    updateCustomField,
  } = useFieldRegistry();

  const allOrgFields = useMemo(() => getAllFields("organization"), [getAllFields]);
  const allOrgSections = useMemo(() => getAllSections("organization"), [getAllSections]);

  const BUILTIN_ORGANIZATION_SECTION_TITLES = useMemo(
    () => new Set(["basic info", "organization locations", "billing info", "contact & billing", "custom fields"]),
    []
  );

  const customOrgSections = useMemo(() => {
    const BUILTIN_SEC_IDS = new Set(["sec-org-basic", "sec-org-locations", "sec-org-contact-billing", "sec-org-custom"]);
    return allOrgSections.filter((s) => {
      if (s.source === "system") return false;
      if (BUILTIN_SEC_IDS.has(s.id)) return false;
      if (s.id.startsWith("sec-org-")) return false;
      const lower = (s.title || "").toLowerCase().trim();
      if (BUILTIN_ORGANIZATION_SECTION_TITLES.has(lower)) return false;
      return true;
    });
  }, [allOrgSections, BUILTIN_ORGANIZATION_SECTION_TITLES]);

  // Registry modals state
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [createFieldModalOpen, setCreateFieldModalOpen] = useState(false);
  const [addSectionDrawerOpen, setAddSectionDrawerOpen] = useState(false);
  const [editingSectionDef, setEditingSectionDef] = useState<SectionDefinition | null>(null);
  const [editingFieldDef, setEditingFieldDef] = useState<FieldDefinition | null>(null);
  const [targetSectionIdForField, setTargetSectionIdForField] = useState<string | null>(null);

  // Custom fields in standard sections
  const [basicCustomFieldKeys, setBasicCustomFieldKeys] = useState<string[]>([]);
  const [billingCustomFieldKeys, setBillingCustomFieldKeys] = useState<string[]>([]);
  const [languageCustomFieldKeys, setLanguageCustomFieldKeys] = useState<string[]>([]);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const [npiError, setNpiError] = useState<string | null>(null);

  const systemBasicSec = allOrgSections.find((s) => s.id === "sec-org-basic");
  const effectiveBasicCustomKeys = useMemo(() => {
    const CORE_BASIC_KEYS = ["org_name", "industryCategory", "industry", "location"];
    const fromRegistry = (systemBasicSec?.fieldKeys || []).filter((k) => !CORE_BASIC_KEYS.includes(k));
    return Array.from(new Set([...fromRegistry, ...basicCustomFieldKeys]));
  }, [systemBasicSec, basicCustomFieldKeys]);

  const systemBillingSec = allOrgSections.find((s) => s.id === "sec-org-contact-billing");
  const effectiveBillingCustomKeys = useMemo(() => {
    const CORE_BILLING_KEYS = ["email", "phone", "timezone", "address", "billing_address", "billingContactName", "billingContactEmail", "registrationNumber", "website"];
    const fromRegistry = (systemBillingSec?.fieldKeys || []).filter((k) => !CORE_BILLING_KEYS.includes(k));
    return Array.from(new Set([...fromRegistry, ...billingCustomFieldKeys]));
  }, [systemBillingSec, billingCustomFieldKeys]);

  useEffect(() => {
    if (organization) {
      setFormData({
        ...organization,
        phone: organization.phone || "+1 (555) 019-2834",
        preferredTime: organization.preferredTime || "2:00 PM · IST",
        timezone: organization.timezone || "UTC-08:00 (Pacific Time)",
        defaultCallingCountry: organization.defaultCallingCountry || "United States",
        address: organization.address || "123 Innovation Blvd, Suite 400, San Francisco, CA 94107",
        billingContactName: organization.billingContactName || "Finance Lead",
        billingContactEmail: organization.billingContactEmail || organization.email,
        registrationIdType: organization.registrationIdType || "EIN / Tax ID",
        registrationNumber: organization.registrationNumber || "XX-XXXXXXX",
        website: organization.website || "https://example.com",
        socialMediaUrl: organization.socialMediaUrl || "https://linkedin.com/company",
        language: organization.language || "English",
        customSections: organization.customSections || [],
      });
      setCustomFieldValues({
        ...((organization as any).customFields || {}),
        ...((organization as any).npi ? { npi: (organization as any).npi } : {}),
      });
      setNpiError(null);
    }
  }, [organization]);

  // Active Tab: General | Availability | Security | Contact Portal
  const [activeTab, setActiveTab] = useState<"general" | "availability" | "security" | "client_portal">(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("tab")?.toLowerCase();
      if (t === "client-portal" || t === "client_portal" || t === "contact-portal" || t === "contact_portal") {
        return "client_portal";
      }
      if (t === "availability" || t === "security" || t === "general") return t;
    }
    return "general";
  });

  const handleSelectOrgTab = (tab: "general" | "availability" | "security" | "client_portal") => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab === "client_portal" ? "contact-portal" : tab);
      if (tab !== "client_portal") url.searchParams.delete("section");
      window.history.replaceState({}, "", url.toString());
    }
  };
  const [isAddOrgDrawerOpen, setIsAddOrgDrawerOpen] = useState(false);

  // Logo upload ref & handlers
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("File size must be under 2MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormData((prev) => {
        if (!prev) return prev;
        const next = { ...prev, logo: reader.result as string };
        if (inline) onSave(next);
        return next;
      });
      toast.success("Organization logo uploaded");
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setFormData((prev) => {
      if (!prev) return prev;
      const next = { ...prev, logo: undefined };
      if (inline) onSave(next);
      return next;
    });
    toast.success("Organization logo removed");
  };

  // Availability / Weekly Schedule State (Location-wise with Multi-slot Support)
  const initialOrgId = organization?.id || "eye-mantra";

const INDIA_STATE_CITIES: Record<string, string[]> = {
  "Delhi": ["New Delhi", "Delhi", "Dwarka", "Rohini", "Saket"],
  "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Thane", "Nashik"],
  "Karnataka": ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi"],
  "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem"],
  "Telangana": ["Hyderabad", "Warangal", "Nizamabad", "Karimnagar"],
  "Uttar Pradesh": ["Noida", "Lucknow", "Kanpur", "Ghaziabad", "Varanasi", "Agra"],
  "Haryana": ["Gurugram", "Faridabad", "Panipat", "Ambala"],
  "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot"],
  "West Bengal": ["Kolkata", "Howrah", "Siliguri", "Durgapur"],
  "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota"],
  "Kerala": ["Kochi", "Thiruvananthapuram", "Kozhikode", "Thrissur"],
  "Punjab": ["Chandigarh", "Ludhiana", "Amritsar", "Jalandhar"],
};
const INDIA_STATES = Object.keys(INDIA_STATE_CITIES);
const isIndianStateName = (s?: string) =>
  Boolean(s && INDIA_STATES.some((st) => st.toLowerCase() === s.trim().toLowerCase() || s.trim().toLowerCase().includes("delhi")));

const buildDefaultLocationsForOrg = (orgId: string, org?: OrganizationDetail | null): OrganizationLocationItem[] => {
  const isInd = orgId === "demo" || /^(india|in)$/i.test(((org as any)?.country || "").trim());
  if (isInd) {
    return [
      {
        id: "loc-1",
        name: "New Delhi Branch",
        type: "physical",
        address: "Connaught Place, Block B",
        city: "New Delhi",
        state: "Delhi",
        zip: "110001",
        country: "India",
        timezone: "Asia/Kolkata (IST - UTC+05:30)",
        isPrimary: true,
        weeklySlots: createDefaultLocationWeeklySlots(),
      },
      {
        id: "loc-2",
        name: "Mumbai Branch",
        type: "physical",
        address: "Nariman Point, Marine Drive",
        city: "Mumbai",
        state: "Maharashtra",
        zip: "400001",
        country: "India",
        timezone: "Asia/Kolkata (IST - UTC+05:30)",
        isPrimary: false,
        weeklySlots: createDefaultLocationWeeklySlots(),
      },
      {
        id: "loc-3",
        name: "Bengaluru Branch",
        type: "physical",
        address: "MG Road, Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        zip: "560001",
        country: "India",
        timezone: "Asia/Kolkata (IST - UTC+05:30)",
        isPrimary: false,
        weeklySlots: createDefaultLocationWeeklySlots(),
      },
      {
        id: "loc-4",
        name: "Online",
        type: "online",
        address: "Virtual / Telehealth Consultation",
        city: "",
        state: "",
        zip: "",
        country: "India",
        timezone: "Asia/Kolkata (IST - UTC+05:30)",
        isPrimary: false,
        weeklySlots: createDefaultLocationWeeklySlots(),
      },
    ];
  }
  return [
    {
      id: "loc-1",
      name: "California Branch",
      type: "physical",
      address: "123 Healthcare Ave, Suite 100",
      city: "San Francisco",
      state: "CA",
      zip: "94102",
      country: (org as any)?.country || "United States",
      timezone: "America/Los_Angeles (Pacific Time - UTC-08:00)",
      isPrimary: true,
      weeklySlots: createDefaultLocationWeeklySlots(),
    },
    {
      id: "loc-2",
      name: "New York Branch",
      type: "physical",
      address: "450 Lexington Ave, Suite 240",
      city: "New York",
      state: "NY",
      zip: "10017",
      country: (org as any)?.country || "United States",
      timezone: "America/New_York (Eastern Time - UTC-05:00)",
      isPrimary: false,
      weeklySlots: createDefaultLocationWeeklySlots(),
    },
    {
      id: "loc-3",
      name: "Online",
      type: "online",
      address: "Virtual / Telehealth Consultation",
      city: "",
      state: "",
      zip: "",
      country: (org as any)?.country || "United States",
      timezone: "America/Los_Angeles (Pacific Time - UTC-08:00)",
      isPrimary: false,
      weeklySlots: createDefaultLocationWeeklySlots(),
    },
  ];
};

  const [locations, setLocations] = useState<OrganizationLocationItem[]>(() => {
    try {
      const saved = localStorage.getItem(`mantra_org_locations_${initialOrgId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const isDemoLegacyUS =
            initialOrgId === "demo" &&
            parsed.some((l: any) => /california|new york/i.test(String(l?.name || ""))) &&
            !parsed.some((l: any) => /delhi|mumbai|bengaluru|bangalore/i.test(String(l?.name || "")));
          if (!isDemoLegacyUS) {
            return parsed.map((loc: any, idx: number) => ({
              ...loc,
              id: loc.id || `loc-${idx + 1}`,
              name: loc.name || `Location ${idx + 1}`,
              type: loc.type || (loc.name?.toLowerCase().includes("online") ? "online" : "physical"),
              address: loc.address || "",
              city: loc.city || "",
              state: loc.state || "",
              zip: loc.zip || "",
              country: isIndianStateName(loc.state) || initialOrgId === "demo" ? "India" : loc.country || (organization as any)?.country || "India",
              timezone: loc.timezone || organization?.timezone || "Asia/Kolkata (IST - UTC+05:30)",
              weeklySlots: loc.weeklySlots || convertWorkingHoursToWeeklySlots(loc.workingHours),
            }));
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
    return buildDefaultLocationsForOrg(initialOrgId, organization);
  });

  const [expandedLocs, setExpandedLocs] = useState<Record<string, boolean>>(() => {
    return { "loc-1": true };
  });

  // Sync to localStorage whenever locations change
  useEffect(() => {
    if (!formData?.id || locations.length === 0) return;
    try {
      localStorage.setItem(`mantra_org_locations_${formData.id}`, JSON.stringify(locations));
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("mantra_locations_changed"));
    } catch (e) {
      console.error(e);
    }
  }, [locations, formData?.id]);

  // Reload locations if organization changes
  useEffect(() => {
    if (!formData?.id) return;
    try {
      const saved = localStorage.getItem(`mantra_org_locations_${formData.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const isDemoLegacyUS =
            formData.id === "demo" &&
            parsed.some((l: any) => /california|new york/i.test(String(l?.name || ""))) &&
            !parsed.some((l: any) => /delhi|mumbai|bengaluru|bangalore/i.test(String(l?.name || "")));
          const list = isDemoLegacyUS
            ? buildDefaultLocationsForOrg(formData.id, formData as any)
            : parsed.map((loc: any, idx: number) => ({
                ...loc,
                id: loc.id || `loc-${idx + 1}`,
                name: loc.name || `Location ${idx + 1}`,
                type: loc.type || (loc.name?.toLowerCase().includes("online") ? "online" : "physical"),
                address: loc.address || "",
                city: loc.city || "",
                state: loc.state || "",
                zip: loc.zip || "",
                country: isIndianStateName(loc.state) || formData.id === "demo" ? "India" : loc.country || (formData as any)?.country || "India",
                timezone: loc.timezone || formData?.timezone || "Asia/Kolkata (IST - UTC+05:30)",
                weeklySlots: loc.weeklySlots || convertWorkingHoursToWeeklySlots(loc.workingHours),
              }));
          setLocations(list);
          setExpandedLocs((prev) => (Object.keys(prev).length === 0 ? { [list[0].id]: true } : prev));
        }
      }
    } catch { }
  }, [formData?.id]);

  // Handlers for Per-Location Availability
  const handleUpdateTimezone = (locId: string, newTz: string) => {
    setLocations((prev) =>
      prev.map((loc) => (loc.id === locId ? { ...loc, timezone: newTz } : loc))
    );
    const locName = locations.find((l) => l.id === locId)?.name || "Location";
    toast.success(`Updated timezone for ${locName}`);
  };

  const handleToggleDay = (locId: string, dayKey: string, enabled: boolean) => {
    setLocations((prev) =>
      prev.map((loc) => {
        if (loc.id !== locId) return loc;
        const currentSlots = loc.weeklySlots || createDefaultLocationWeeklySlots();
        const currentDay = currentSlots[dayKey] || { enabled: false, slots: [] };
        const updatedSlots = enabled
          ? currentDay.slots && currentDay.slots.length > 0
            ? currentDay.slots
            : [{ start: "09:00", end: "17:00", durationMinutes: 30 }]
          : currentDay.slots;

        const updatedWeeklySlots: LocationWeeklySlots = {
          ...currentSlots,
          [dayKey]: {
            enabled,
            slots: updatedSlots,
          },
        };

        return {
          ...loc,
          weeklySlots: updatedWeeklySlots,
          workingHours: convertWeeklySlotsToWorkingHours(updatedWeeklySlots),
        };
      })
    );
  };

  const handleAddSlot = (locId: string, dayKey: string) => {
    setLocations((prev) =>
      prev.map((loc) => {
        if (loc.id !== locId) return loc;
        const currentSlots = loc.weeklySlots || createDefaultLocationWeeklySlots();
        const currentDay = currentSlots[dayKey] || { enabled: false, slots: [] };

        let start = "09:00";
        let end = "17:00";
        if (currentDay.slots && currentDay.slots.length > 0) {
          const lastSlot = currentDay.slots[currentDay.slots.length - 1];
          const [lastH, lastM] = (lastSlot.end || "17:00").split(":").map(Number);
          const lastEndMin = (lastH || 0) * 60 + (lastM || 0);
          if (lastEndMin + 60 <= 22 * 60) {
            const nextStart = lastEndMin + 30;
            const nextEnd = Math.min(lastEndMin + 180, 22 * 60);
            start = `${String(Math.floor(nextStart / 60)).padStart(2, "0")}:${String(nextStart % 60).padStart(2, "0")}`;
            end = `${String(Math.floor(nextEnd / 60)).padStart(2, "0")}:${String(nextEnd % 60).padStart(2, "0")}`;
          } else {
            start = "18:00";
            end = "21:00";
          }
        }

        const updatedWeeklySlots: LocationWeeklySlots = {
          ...currentSlots,
          [dayKey]: {
            enabled: true,
            slots: [...(currentDay.slots || []), { start, end, durationMinutes: 30 }],
          },
        };

        return {
          ...loc,
          weeklySlots: updatedWeeklySlots,
          workingHours: convertWeeklySlotsToWorkingHours(updatedWeeklySlots),
        };
      })
    );
  };

  const handleRemoveSlot = (locId: string, dayKey: string, slotIdx: number) => {
    setLocations((prev) =>
      prev.map((loc) => {
        if (loc.id !== locId) return loc;
        const currentSlots = loc.weeklySlots || createDefaultLocationWeeklySlots();
        const currentDay = currentSlots[dayKey] || { enabled: false, slots: [] };
        const updatedSlots = [...(currentDay.slots || [])];
        updatedSlots.splice(slotIdx, 1);

        const updatedWeeklySlots: LocationWeeklySlots = {
          ...currentSlots,
          [dayKey]: {
            enabled: updatedSlots.length > 0,
            slots: updatedSlots,
          },
        };

        return {
          ...loc,
          weeklySlots: updatedWeeklySlots,
          workingHours: convertWeeklySlotsToWorkingHours(updatedWeeklySlots),
        };
      })
    );
  };

  const handleUpdateSlot = (
    locId: string,
    dayKey: string,
    slotIdx: number,
    field: "start" | "end",
    val: string
  ) => {
    setLocations((prev) =>
      prev.map((loc) => {
        if (loc.id !== locId) return loc;
        const currentSlots = loc.weeklySlots || createDefaultLocationWeeklySlots();
        const currentDay = currentSlots[dayKey] || { enabled: false, slots: [] };
        const updatedSlots = [...(currentDay.slots || [])];
        if (!updatedSlots[slotIdx]) return loc;

        updatedSlots[slotIdx] = {
          ...updatedSlots[slotIdx],
          [field]: val,
        };

        const updatedWeeklySlots: LocationWeeklySlots = {
          ...currentSlots,
          [dayKey]: {
            ...currentDay,
            slots: updatedSlots,
          },
        };

        return {
          ...loc,
          weeklySlots: updatedWeeklySlots,
          workingHours: convertWeeklySlotsToWorkingHours(updatedWeeklySlots),
        };
      })
    );
  };

  const handleApplyMonFri = (locId: string) => {
    setLocations((prev) =>
      prev.map((loc) => {
        if (loc.id !== locId) return loc;
        const currentSlots = loc.weeklySlots || createDefaultLocationWeeklySlots();
        const mon = currentSlots["monday"];
        if (!mon) return loc;

        const updatedWeeklySlots: LocationWeeklySlots = { ...currentSlots };
        ["tuesday", "wednesday", "thursday", "friday"].forEach((d) => {
          updatedWeeklySlots[d] = {
            enabled: mon.enabled,
            slots: mon.slots.map((s) => ({ ...s })),
          };
        });

        return {
          ...loc,
          weeklySlots: updatedWeeklySlots,
          workingHours: convertWeeklySlotsToWorkingHours(updatedWeeklySlots),
        };
      })
    );
    const locName = locations.find((l) => l.id === locId)?.name || "Location";
    toast.success(`Applied Monday hours to all weekdays for ${locName}`);
  };

  const handleSaveLocation = (locId: string) => {
    if (!formData?.id) return;
    try {
      localStorage.setItem(`mantra_org_locations_${formData.id}`, JSON.stringify(locations));
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("mantra_locations_changed"));
      const locName = locations.find((l) => l.id === locId)?.name || "Location";
      toast.success(`Availability saved for ${locName}`);
    } catch {
      toast.error("Failed to save availability");
    }
  };

  const handleDeleteLocation = (locId: string) => {
    if (locations.length <= 1) {
      toast.error("Organization must have at least one location");
      return;
    }
    const locToDelete = locations.find((l) => l.id === locId);
    if (locToDelete?.isPrimary) {
      toast.error("Cannot delete the primary location");
      return;
    }
    const updatedList = locations.filter((l) => l.id !== locId);
    setLocations(updatedList);

    const locNames = updatedList.map((l) => l.name);
    handleFieldChange("locations", locNames);

    if (formData?.id) {
      try {
        localStorage.setItem(`mantra_org_locations_${formData.id}`, JSON.stringify(updatedList));
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new Event("mantra_locations_changed"));
      } catch { }
    }
    toast.success(`Location "${locToDelete?.name || ""}" deleted`);
  };

  const handleUpdateLocationField = (locId: string, patch: Partial<OrganizationLocationItem>) => {
    setLocations((prev) =>
      prev.map((loc) => {
        if (loc.id !== locId) return loc;
        const updated = { ...loc, ...patch };
        return updated;
      })
    );
  };

  const handleSetPrimaryLocation = (locId: string) => {
    setLocations((prev) =>
      prev.map((loc) => ({
        ...loc,
        isPrimary: loc.id === locId,
      }))
    );
    const locName = locations.find((l) => l.id === locId)?.name || "Location";
    toast.success(`Set "${locName}" as primary location`);
  };

  const handleAddLocationInline = () => {
    const primaryIdx = locations.findIndex((l) => l.isPrimary);
    const insertIdx = primaryIdx >= 0 ? primaryIdx + 1 : 1;
    const newLocId = `loc-${Date.now()}`;
    const newLocNum = locations.length + 1;
    const newSlots = createDefaultLocationWeeklySlots();
    const newLoc: OrganizationLocationItem = {
      id: newLocId,
      name: `Branch ${newLocNum}`,
      type: "physical",
      address: "",
      city: "",
      state: "",
      zip: "",
      country: formData?.id === "demo" || /^(india|in)$/i.test(((formData as any)?.country || "").trim()) ? "India" : (formData as any)?.country || "India",
      timezone: formData?.timezone || "Asia/Kolkata (IST - UTC+05:30)",
      isPrimary: false,
      weeklySlots: newSlots,
      workingHours: convertWeeklySlotsToWorkingHours(newSlots),
      daysOff: [],
    };

    const updated = [...locations];
    updated.splice(insertIdx, 0, newLoc);
    setLocations(updated);

    // Expand the newly created location dropdown immediately
    setExpandedLocs((prev) => ({
      ...prev,
      [newLocId]: true,
    }));

    const locNames = updated.map((l) => l.name);
    handleFieldChange("locations", locNames);

    if (formData?.id) {
      try {
        localStorage.setItem(`mantra_org_locations_${formData.id}`, JSON.stringify(updated));
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new Event("mantra_locations_changed"));
      } catch { }
    }

    toast.success(`Added "${newLoc.name}" below primary location`);
  };

  // Security Settings State
  const [roboCallEnabled, setRoboCallEnabled] = useState(true);
  const [autoBlockSpam, setAutoBlockSpam] = useState(true);

  const [enforce2FA, setEnforce2FA] = useState(false);
  const [preferredMfaMethod, setPreferredMfaMethod] = useState("");

  const [sessionTimeout, setSessionTimeout] = useState("30m");
  const [lockOnIdle, setLockOnIdle] = useState(true);

  const [minPasswordLength, setMinPasswordLength] = useState(8);
  const [requireSpecialChars, setRequireSpecialChars] = useState(true);
  const [requireNumbers, setRequireNumbers] = useState(true);

  const [blockedNumbers, setBlockedNumbers] = useState<Array<{ id: string; countryCode: string; phoneNumber: string; note: string }>>([
    { id: "1", countryCode: "+1", phoneNumber: "(800) 555-0199", note: "Known spam telemarketer" },
    { id: "2", countryCode: "+1", phoneNumber: "(888) 420-9912", note: "Aggressive robocall" },
  ]);
  const [newBlockedNumber, setNewBlockedNumber] = useState({ countryCode: "+1", phoneNumber: "", note: "" });

  const [expandedSecurityRow, setExpandedSecurityRow] = useState<string | null>("robocall");

  const toggleSecurityRow = (rowId: string) => {
    setExpandedSecurityRow((prev) => (prev === rowId ? null : rowId));
  };

  // Draggable section order (persisted per organization) - declared before early return
  const [sectionOrder, setSectionOrder] = useState<string[]>(["basic", "billing"]);
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);

  useEffect(() => {
    const baseIds = ["basic", "billing", ...customOrgSections.map((s) => s.id)];
    if (!organization?.id) {
      setSectionOrder(baseIds);
      return;
    }
    try {
      const saved = localStorage.getItem(`mantra_org_section_order_${organization.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((id: string) => baseIds.includes(id));
          const missing = baseIds.filter((id) => !valid.includes(id));
          setSectionOrder([...valid, ...missing]);
          return;
        }
      }
    } catch { }
    setSectionOrder(baseIds);
  }, [organization?.id, customOrgSections]);

  if (!isOpen || !formData) return null;

  const handleFieldChange = (field: keyof OrganizationDetail, value: any) => {
    setFormData((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [field]: value };
      if (inline) {
        onSave({ ...next, customFields: customFieldValues });
      }
      return next;
    });
  };

  const handleReorderSection = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setSectionOrder((prev) => {
      const next = [...prev];
      const fromIdx = next.indexOf(fromId);
      const toIdx = next.indexOf(toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      if (formData?.id) {
        try {
          localStorage.setItem(`mantra_org_section_order_${formData.id}`, JSON.stringify(next));
        } catch { }
      }
      return next;
    });
    toast.success("Section order updated");
  };

  const handleOpenAddField = (sectionId: string) => {
    setTargetSectionIdForField(sectionId);
    setFieldModalOpen(true);
  };

  const handleApplySelectedFields = (selectedKeys: string[]) => {
    if (!targetSectionIdForField) return;

    if (targetSectionIdForField === "sec_basic") {
      setBasicCustomFieldKeys((prev) => Array.from(new Set([...prev, ...selectedKeys])));
    } else if (targetSectionIdForField === "sec_billing") {
      setBillingCustomFieldKeys((prev) => Array.from(new Set([...prev, ...selectedKeys])));
    } else if (targetSectionIdForField === "sec_language") {
      setLanguageCustomFieldKeys((prev) => Array.from(new Set([...prev, ...selectedKeys])));
    } else {
      const targetSec = allOrgSections.find((s) => s.id === targetSectionIdForField);
      if (targetSec) {
        updateCustomSection("organization", targetSec.id, {
          fieldKeys: Array.from(new Set([...(targetSec.fieldKeys || []), ...selectedKeys])),
        });
      }
    }
    setFieldModalOpen(false);
    setTargetSectionIdForField(null);
    toast.success("Fields updated");
  };

  const handleRemoveFieldFromSection = (sectionId: string, fieldKey: string) => {
    if (sectionId === "sec_basic") {
      setBasicCustomFieldKeys((prev) => prev.filter((k) => k !== fieldKey));
    } else if (sectionId === "sec_billing") {
      setBillingCustomFieldKeys((prev) => prev.filter((k) => k !== fieldKey));
    } else if (sectionId === "sec_language") {
      setLanguageCustomFieldKeys((prev) => prev.filter((k) => k !== fieldKey));
    } else {
      const targetSec = allOrgSections.find((s) => s.id === sectionId);
      if (targetSec) {
        updateCustomSection("organization", targetSec.id, {
          fieldKeys: (targetSec.fieldKeys || []).filter((k) => k !== fieldKey),
        });
      }
    }
    toast.success("Field removed");
  };

  const handleCustomFieldValueChange = (fieldKey: string, value: any) => {
    setCustomFieldValues((prev) => ({ ...prev, [fieldKey]: value }));
  };

  const handleSave = () => {
    if (!formData.name.trim()) {
      toast.error("Organization name is required");
      return;
    }

    const rawNpi = String(customFieldValues.npi ?? "").trim();
    if (rawNpi && !/^\d{10}$/.test(rawNpi)) {
      setNpiError("NPI must be 10 digits");
      toast.error("NPI must be 10 digits");
      return;
    }
    setNpiError(null);

    if (formData.id && locations.length > 0) {
      try {
        localStorage.setItem(`mantra_org_locations_${formData.id}`, JSON.stringify(locations));
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new Event("mantra_locations_changed"));
      } catch { }
    }

    const locNames = locations.map((l) => l.name);
    const primaryLoc = locations.find((l) => l.isPrimary) || locations[0];
    const updatedForm: OrganizationDetail = {
      ...formData,
      locations: locNames,
      location: primaryLoc?.name || locNames[0] || formData.location,
      timezone: primaryLoc?.timezone || formData.timezone,
      ...(rawNpi ? { npi: rawNpi } : { npi: "" }),
      customFields: {
        ...((formData as any).customFields || {}),
        ...customFieldValues,
        npi: rawNpi,
      },
    } as any;

    onSave(updatedForm);
    toast.success("Organization details saved successfully");
    onClose();
  };

  return (
    <>
      {/* Backdrop (drawer mode only) */}
      {!inline && (
        <div
          className="fixed inset-0 bg-scrim/40 backdrop-blur-xs z-50 transition-opacity animate-in fade-in"
          onClick={onClose}
        />
      )}

      {/* Slide-out Drawer OR Inline Main-Background Panel */}
      <div
        className={
          inline
            ? "w-full flex flex-col"
            : "fixed inset-y-0 right-0 z-50 w-full max-w-[1020px] bg-canvas shadow-2xl flex flex-col border-l border-line/80 overflow-visible animate-in slide-in-from-right duration-300"
        }
        style={{ fontFamily: "Outfit, sans-serif" }}
      >
        {/* Hidden file input for org logo upload (shared across inline & drawer) */}
        <input
          ref={logoInputRef}
          type="file"
          accept="image/*"
          onChange={handleLogoUpload}
          className="hidden"
        />

        {/* Floating Outside-Left Action Rail (drawer mode only) */}
        {!inline && (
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
            <button
              type="button"
              onClick={handleSave}
              className="w-10 h-10 rounded-l-full bg-brand hover:bg-primary-800-alt text-fg-on-emphasis shadow-md flex items-center justify-center transition-colors cursor-pointer"
              title="Save Changes"
              aria-label="Save Changes"
            >
              <Save className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Header + Tabs Topbar */}
        {inline ? (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 shrink-0">
            <div className="min-w-0">
              <h2
                className="text-2xl font-bold text-fg truncate"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {formData.name}
              </h2>
              <p
                className="text-xs sm:text-sm text-fg-muted mt-0.5 truncate"
                style={{ fontFamily: "DM Sans, sans-serif" }}
              >
                {[formData.email, formData.industry || formData.industryCategory || "Healthcare"].filter(Boolean).join(" · ")}
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap max-md:flex-nowrap max-md:w-full self-start lg:self-auto shrink-0">
              <div className="inline-flex p-1 bg-surface-muted/90 rounded-full border border-line/70 flex-wrap gap-1 max-md:flex-nowrap max-md:min-w-0 max-md:flex-1 max-md:overflow-x-auto max-md:scrollbar-hide">
                {(["general", "availability", "security", "client_portal"] as const).map((tab) => {
                  const isSelected = activeTab === tab;
                  const label = tab === "client_portal" ? "Contact Portal" : tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => handleSelectOrgTab(tab)}
                      className={`px-4 max-md:px-3 max-md:shrink-0 max-md:whitespace-nowrap py-1.5 rounded-full text-xs transition-all cursor-pointer capitalize ${isSelected
                        ? "bg-surface text-fg font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.08),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-emphasis/[0.04]"
                        : "bg-transparent text-fg-muted hover:text-fg-soft hover:bg-surface/60 font-medium"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setIsAddOrgDrawerOpen(true)}
                aria-label="Add Organization"
                title="Add Organization"
                className="mtb-hit inline-flex items-center justify-center gap-1.5 px-3.5 py-2 max-md:h-10 max-md:w-10 max-md:shrink-0 max-md:p-0 rounded-full max-md:rounded-xl bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <Plus className="w-3.5 h-3.5 max-md:w-5 max-md:h-5" />
                <span className="max-md:sr-only">Add Organization</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="bg-surface-subtle-alt px-7 pt-5 pb-3 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative group shrink-0">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    title="Click to upload or change organization logo"
                    className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emphasis-soft-alt3 to-emphasis-muted-alt4 text-fg-on-emphasis flex items-center justify-center font-bold text-sm shadow-xs overflow-hidden border border-line cursor-pointer relative"
                  >
                    {formData.logo ? (
                      <img src={formData.logo} alt={formData.name} className="w-full h-full object-cover" />
                    ) : formData.flag ? (
                      <span className="text-lg select-none">{formData.flag}</span>
                    ) : (
                      <Building2 className="w-5 h-5 text-fg-on-emphasis" />
                    )}
                    <div className="absolute inset-0 bg-scrim/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-fg-on-emphasis">
                      <Camera className="w-4 h-4" />
                    </div>
                  </button>
                </div>
                <div className="min-w-0">
                  <h2 className="text-[17px] font-bold text-fg truncate leading-snug">
                    {formData.name}
                  </h2>
                  <p className="text-xs text-fg-muted truncate mt-0.5">
                    {[formData.email, formData.industry || formData.industryCategory || "Healthcare"].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
            </div>

            {/* Clean SaaS Tab Switcher Topbar (drawer mode) */}
            <div className="bg-surface-subtle-alt px-7 border-b border-line-subtle flex items-center gap-7 shrink-0">
              {(["general", "availability", "security", "client_portal"] as const).map((tab) => {
                const isSelected = activeTab === tab;
                const label = tab === "client_portal" ? "Contact Portal" : tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => handleSelectOrgTab(tab)}
                    className={`py-3 text-[13px] relative transition-colors cursor-pointer capitalize ${isSelected
                      ? "text-brand-fg font-semibold"
                      : "text-fg-subtle hover:text-fg-secondary font-medium"
                      }`}
                  >
                    {label}
                    {isSelected && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* Body */}
        <div className={inline ? "pt-5" : "flex-1 overflow-y-auto p-6 bg-surface-subtle"}>
          <div className={inline ? "space-y-4" : "grid grid-cols-1 md:grid-cols-[280px_1fr] gap-6 items-start"}>
            {/* Left Column: Organization Sticky Identity Card (drawer mode only) */}
            {!inline && (
              <div className="space-y-4 md:sticky md:top-0 md:max-h-[calc(100vh-140px)] md:overflow-y-auto">
                {/* Mobile/Tablet Compact View */}
                <div className="md:hidden bg-surface rounded-2xl border border-line p-4 shadow-xs flex items-center gap-4">
                  <div
                    onClick={() => logoInputRef.current?.click()}
                    className="w-14 h-14 rounded-2xl border border-line flex items-center justify-center relative overflow-hidden shrink-0 cursor-pointer shadow-2xs bg-emphasis-soft-alt"
                  >
                    {formData.logo ? (
                      <img src={formData.logo} alt="Organization Logo" className="w-full h-full object-cover" />
                    ) : (
                      <Building2 className="w-6 h-6 text-fg-on-emphasis" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-fg truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                      {formData.name}
                    </h3>
                    <p className="text-xs text-fg-muted mt-0.5 truncate">
                      {formData.industry || formData.industryCategory || "Healthcare"}
                    </p>
                  </div>
                </div>

                {/* Desktop Full Structured Identity Card */}
                <div className="hidden md:flex flex-col bg-surface rounded-2xl border border-line shadow-xs divide-y divide-line-subtle overflow-hidden relative">
                  {/* 1. Profile / Logo Section (Centered) */}
                  <div className="p-5 flex flex-col items-center text-center">
                    <div className="relative group">
                      <div
                        onClick={() => logoInputRef.current?.click()}
                        className="w-24 h-24 rounded-2xl border-2 border-line flex items-center justify-center relative overflow-hidden transition-all hover:opacity-95 cursor-pointer shadow-sm bg-gradient-to-tr from-emphasis-soft-alt3 to-emphasis-muted-alt4"
                        title="Click to change organization logo"
                      >
                        {formData.logo ? (
                          <img src={formData.logo} alt="Organization Logo" className="w-full h-full object-cover" />
                        ) : formData.flag ? (
                          <span className="text-3xl select-none">{formData.flag}</span>
                        ) : (
                          <Building2 className="w-10 h-10 text-fg-on-emphasis/90" />
                        )}
                        <div className="absolute inset-0 bg-scrim/45 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-fg-on-emphasis text-[10px] font-semibold">
                          <Camera className="w-5 h-5 mb-0.5" />
                          <span>Change</span>
                        </div>
                      </div>

                      {/* Dedicated visible Camera Icon button to upload logo */}
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          logoInputRef.current?.click();
                        }}
                        className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary-600 text-fg-on-emphasis flex items-center justify-center shadow-md border-2 border-line-surface hover:bg-primary-700 cursor-pointer transition-transform hover:scale-105"
                        title="Upload logo"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </div>
                    </div>

                    {formData.logo && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="mt-2 text-[11px] font-medium text-accent-rose-fg-600 hover:text-accent-rose-fg-700 hover:underline cursor-pointer"
                      >
                        Remove logo
                      </button>
                    )}

                    {/* Name */}
                    <div className="mt-3 w-full px-2">
                      <Tooltip content={formData.name}>
                        <h3 className="text-base font-bold text-fg truncate leading-snug" style={{ fontFamily: "Outfit, sans-serif" }}>
                          {formData.name}
                        </h3>
                      </Tooltip>
                    </div>

                    {/* Status Badge */}
                    <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-success-50 text-success-fg-700 border border-success-200/60 shadow-2xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-success-500 animate-pulse" />
                      <span>{formData.status || "Active"}</span>
                    </div>
                  </div>

                  {/* 2. Contact & Org Details */}
                  <div className="p-4 space-y-3 text-xs text-left">
                    {/* Industry */}
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-5 h-5 rounded-md bg-surface-muted text-fg-muted flex items-center justify-center shrink-0 mt-0.5">
                        <Briefcase className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Industry</div>
                        <div className="text-fg-soft font-medium truncate">
                          {formData.industry || formData.industryCategory || "Healthcare"}
                        </div>
                      </div>
                    </div>

                    {/* Org ID */}
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-5 h-5 rounded-md bg-surface-muted text-fg-muted flex items-center justify-center shrink-0 mt-0.5">
                        <Hash className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Org ID</div>
                        <div className="text-fg-soft font-mono text-[11px] font-semibold truncate">
                          {formData.id || "ORG-0001"}
                        </div>
                      </div>
                    </div>

                    {/* Phone */}
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-5 h-5 rounded-md bg-surface-muted text-fg-muted flex items-center justify-center shrink-0 mt-0.5">
                        <Phone className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Phone</div>
                        <div className="text-fg-soft font-medium truncate">
                          {formData.phone || "+1 (800) 555-0199"}
                        </div>
                      </div>
                    </div>

                    {/* Email */}
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-5 h-5 rounded-md bg-surface-muted text-fg-muted flex items-center justify-center shrink-0 mt-0.5">
                        <Mail className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Email</div>
                        <div className="text-fg-soft font-medium truncate" title={formData.email}>
                          {formData.email}
                        </div>
                      </div>
                    </div>

                    {/* Location */}
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-5 h-5 rounded-md bg-surface-muted text-fg-muted flex items-center justify-center shrink-0 mt-0.5">
                        <MapPin className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Location</div>
                        <div className="text-fg-soft font-medium truncate">
                          {formData.location || "California, US"}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Quick Actions */}
                  <div className="p-4 space-y-2 bg-surface">
                    <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider mb-2">Quick Actions</p>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(formData.id || "ORG-0001");
                        toast.success("Organization ID copied to clipboard");
                      }}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-fg-muted" />
                      <span>Copy Org ID</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Right Column: Forms & Custom Sections */}
            <div className="space-y-4 min-w-0">
              {activeTab === "general" && (
                <div className="flex flex-col gap-4">
                  {/* SECTION 1: BASIC INFO */}
                  <div
                    key="basic"
                    style={{ order: sectionOrder.indexOf("basic") }}
                    className="bg-surface rounded-2xl border border-line p-5 shadow-xs transition-all"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
                          BASIC INFO
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSectionDef(
                            systemBasicSec || {
                              id: "sec-org-basic",
                              module: "organization",
                              title: "Basic Info",
                              fieldKeys: ["org_name", "industryCategory", "industry", "location"],
                              source: "system",
                            } as SectionDefinition
                          );
                          setAddSectionDrawerOpen(true);
                        }}
                        className="p-1 text-fg-subtle hover:text-primary-fg-600 hover:bg-primary-50 rounded-md transition-colors cursor-pointer"
                        title="Section Settings"
                      >
                        <SettingsIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-col gap-3.5">
                      {/* Organization Logo */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            ORGANIZATION LOGO
                          </label>
                        </div>
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            {formData.logo && (
                              <div
                                onClick={() => logoInputRef.current?.click()}
                                className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center shrink-0 overflow-hidden border border-line cursor-pointer"
                              >
                                <img src={formData.logo} alt={formData.name} className="w-full h-full object-cover" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-fg-soft truncate">
                                {formData.logo ? "Custom organization logo uploaded" : "No logo uploaded"}
                              </p>
                              <p className="text-[11px] text-fg-subtle">PNG, JPG or SVG up to 2MB</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {formData.logo && (
                              <button
                                type="button"
                                onClick={handleRemoveLogo}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-accent-rose-fg-600 hover:bg-accent-rose-50 transition-colors cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => logoInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-fg-secondary transition-colors cursor-pointer"
                            >
                              <Camera className="w-3.5 h-3.5 text-fg-muted" />
                              <span>{formData.logo ? "Change" : "Upload Logo"}</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Organization Name */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            ORGANIZATION NAME
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <input
                            type="text"
                            value={formData.name}
                            onChange={(e) => handleFieldChange("name", e.target.value)}
                            placeholder="Enter organization name"
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                          />
                          <Building2 className="w-4 h-4 text-fg-subtle" />
                        </div>
                      </div>

                      {/* Industry Category (Fetched from Admin scope: INITIAL_CATEGORIES) */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            INDUSTRY CATEGORY
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <select
                            value={formData.industryCategory || "Healthcare"}
                            onChange={(e) => {
                              const cat = e.target.value;
                              const indList = getIndustriesForCategory(cat);
                              setFormData((prev) => prev ? {
                                ...prev,
                                industryCategory: cat,
                                industry: indList[0] || "",
                              } : prev);
                            }}
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none cursor-pointer appearance-none pr-5"
                          >
                            {INITIAL_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-3 pointer-events-none" />
                        </div>
                      </div>

                      {/* Industry (Fetched dynamically based on selected Category) */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            INDUSTRY
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <select
                            value={formData.industry || "General Physician"}
                            onChange={(e) => handleFieldChange("industry", e.target.value)}
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none cursor-pointer appearance-none pr-5"
                          >
                            {getIndustriesForCategory(formData.industryCategory || "Healthcare").map((ind) => (
                              <option key={ind} value={ind}>
                                {ind}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-3 pointer-events-none" />
                        </div>
                      </div>

                      {/* Location (Fetched from Admin scope: STANDARD_LOCATIONS) */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            LOCATION
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <select
                            value={formData.location || "California"}
                            onChange={(e) => {
                              const loc = e.target.value;
                              handleFieldChange("location", loc);
                              handleFieldChange("locations", [loc]);
                            }}
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none cursor-pointer appearance-none pr-5"
                          >
                            {STANDARD_LOCATIONS.map((loc) => (
                              <option key={loc} value={loc}>
                                {loc}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-3 pointer-events-none" />
                        </div>
                      </div>

                      {/* Custom Fields added to Basic Info */}
                      {effectiveBasicCustomKeys.map((fieldKey) => {
                        const fieldDef = allOrgFields.find((f) => f.key === fieldKey);
                        const fieldLabel = fieldDef?.label || fieldKey;
                        return (
                          <div key={fieldKey}>
                            <div className="flex items-center justify-between mb-1.5">
                              <div className="flex items-center gap-1.5">
                                <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                                  {fieldLabel}
                                </label>
                              </div>
                              <div className="flex items-center gap-1">
                                {fieldDef && (
                                  <button
                                    type="button"
                                    onClick={() => setEditingFieldDef(fieldDef)}
                                    className="text-[10px] text-fg-subtle hover:text-primary-fg-600 p-0.5 rounded cursor-pointer"
                                    title="Edit field settings"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFieldFromSection("sec_basic", fieldKey)}
                                  className="text-[10px] text-fg-faint hover:text-danger-fg-500 cursor-pointer"
                                  title="Remove from section"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                              <input
                                type="text"
                                value={customFieldValues[fieldKey] ?? ""}
                                onChange={(e) =>
                                  handleCustomFieldValueChange(fieldKey, e.target.value)
                                }
                                className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                                placeholder={`Enter ${fieldLabel.toLowerCase()}...`}
                              />
                              <Tag className="w-4 h-4 text-fg-subtle" />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* + Add Field inside Basic Info */}
                    <div className="flex justify-end mt-4 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenAddField("sec_basic")}
                        className="text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Field
                      </button>
                    </div>
                  </div>

                  {/* SECTION 2: BILLING INFO */}
                  <div
                    key="billing"
                    style={{ order: sectionOrder.indexOf("billing") }}
                    className="bg-surface rounded-2xl border border-line p-5 shadow-xs transition-all"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
                          BILLING INFO
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSectionDef(
                            systemBillingSec || {
                              id: "sec-org-contact-billing",
                              module: "organization",
                              title: "Billing Info",
                              fieldKeys: ["email", "phone", "timezone", "address"],
                              source: "system",
                            } as SectionDefinition
                          );
                          setAddSectionDrawerOpen(true);
                        }}
                        className="p-1 text-fg-subtle hover:text-primary-fg-600 hover:bg-primary-50 rounded-md transition-colors cursor-pointer"
                        title="Section Settings"
                      >
                        <SettingsIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-3.5">
                      {/* Address as a Group Field */}
                      <div className="p-3.5 rounded-xl border border-line bg-surface-subtle/50 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-fg-secondary uppercase tracking-wider">
                            Billing Address
                          </span>
                          <span className="text-[10px] text-fg-muted bg-surface px-2 py-0.5 rounded border border-line">
                            Country: United States
                          </span>
                        </div>

                        <div>
                          <label className="text-[10px] font-semibold text-fg-muted block mb-1">STREET ADDRESS</label>
                          <Input
                            placeholder="123 Healthcare Ave, Suite 100"
                            value={formData.address || ""}
                            onChange={(e) => handleFieldChange("address", e.target.value)}
                            className="w-full text-xs bg-surface"
                          />
                        </div>

                        <div className="space-y-3">
                          <div>
                            <label className="text-[10px] font-semibold text-fg-muted block mb-1">CITY</label>
                            <Input
                              placeholder="San Francisco"
                              defaultValue="San Francisco"
                              className="w-full text-xs bg-surface"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-semibold text-fg-muted block mb-1">STATE / PROVINCE</label>
                            <Input
                              placeholder="CA"
                              defaultValue="CA"
                              className="w-full text-xs bg-surface"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-semibold text-fg-muted block mb-1">ZIP / POSTAL CODE</label>
                            <Input
                              placeholder="94102"
                              defaultValue="94102"
                              className="w-full text-xs bg-surface"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Billing Contact Name */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            BILLING CONTACT NAME
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <input
                            type="text"
                            value={formData.billingContactName || "John Smith"}
                            onChange={(e) => handleFieldChange("billingContactName", e.target.value)}
                            placeholder="John Smith"
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                          />
                          <User className="w-4 h-4 text-fg-subtle" />
                        </div>
                      </div>

                      {/* Billing Contact Email */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            BILLING CONTACT EMAIL
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <input
                            type="email"
                            value={formData.billingContactEmail || formData.email}
                            onChange={(e) => handleFieldChange("billingContactEmail", e.target.value)}
                            placeholder="billing@healthcare.com"
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                          />
                          <Mail className="w-4 h-4 text-fg-subtle" />
                        </div>
                      </div>

                      {/* Custom Fields added to Billing Info */}
                      {effectiveBillingCustomKeys.map((fieldKey) => {
                        const fieldDef = allOrgFields.find((f) => f.key === fieldKey);
                        const fieldLabel = fieldDef?.label || fieldKey;
                        return (
                          <div key={fieldKey}>
                            <div className="flex items-center justify-between mb-1.5">
                              <div className="flex items-center gap-1.5">
                                <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                                  {fieldLabel}
                                </label>
                                {fieldDef?.helpText && <InfoTooltip content={fieldDef.helpText} />}
                              </div>
                              <div className="flex items-center gap-1">
                                {fieldDef && (
                                  <button
                                    type="button"
                                    onClick={() => setEditingFieldDef(fieldDef)}
                                    className="text-[10px] text-fg-subtle hover:text-primary-fg-600 p-0.5 rounded cursor-pointer"
                                    title="Edit field settings"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFieldFromSection("sec_billing", fieldKey)}
                                  className="text-[10px] text-fg-faint hover:text-danger-fg-500 cursor-pointer"
                                  title="Remove from section"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <div
                              className={`relative flex items-center rounded-xl border bg-surface px-3.5 py-2 transition-all ${
                                fieldKey === "npi" && npiError
                                  ? "border-danger-500 ring-1 ring-danger-500"
                                  : "border-line hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10"
                              }`}
                            >
                              <input
                                type="text"
                                inputMode={fieldKey === "npi" ? "numeric" : undefined}
                                maxLength={fieldKey === "npi" ? 10 : undefined}
                                value={customFieldValues[fieldKey] ?? ""}
                                onChange={(e) => {
                                  if (fieldKey === "npi") {
                                    const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                                    const invalid = Boolean(digits && !/^\d{10}$/.test(digits));
                                    setNpiError(invalid ? "NPI must be 10 digits" : null);
                                    handleCustomFieldValueChange(fieldKey, digits);
                                    if (!invalid && formData?.id) {
                                      onSave({
                                        ...formData,
                                        npi: digits,
                                        customFields: {
                                          ...((formData as any).customFields || {}),
                                          ...customFieldValues,
                                          npi: digits,
                                        },
                                      } as any);
                                    }
                                    return;
                                  }
                                  handleCustomFieldValueChange(fieldKey, e.target.value);
                                }}
                                className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                                placeholder={fieldDef?.placeholder || `Enter ${fieldLabel.toLowerCase()}...`}
                              />
                              <Tag className="w-4 h-4 text-fg-subtle" />
                            </div>
                            {fieldKey === "npi" && npiError && (
                              <p className="mt-1 text-[11px] text-danger-fg-600">{npiError}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* + Add Field inside section */}
                    <div className="flex justify-end mt-4 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenAddField("sec_billing")}
                        className="text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Field
                      </button>
                    </div>
                  </div>



                  {/* DYNAMIC CUSTOM SECTIONS */}
                  {customOrgSections.map((section) => (
                    <div
                      key={section.id}
                      style={{ order: sectionOrder.indexOf(section.id) }}
                      className="bg-surface rounded-2xl border border-line p-5 shadow-xs transition-all"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
                            {section.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSectionDef(section);
                              setAddSectionDrawerOpen(true);
                            }}
                            className="p-1 text-fg-subtle hover:text-primary-fg-600 hover:bg-primary-50 rounded-md transition-colors cursor-pointer"
                            title="Section Settings"
                          >
                            <SettingsIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteCustomSection("organization", section.id);
                              toast.success(`Section "${section.title}" deleted`);
                            }}
                            className="p-1 text-fg-subtle hover:text-danger-fg-500 rounded-md transition-colors cursor-pointer"
                            title="Delete section"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {!section.fieldKeys || section.fieldKeys.length === 0 ? (
                        <div className="py-4 text-center border border-dashed border-line rounded-xl">
                          <p className="text-xs text-fg-subtle">No fields in this section yet.</p>
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {(section.fieldKeys || []).map((fieldKey) => {
                            const fieldDef = allOrgFields.find((f) => f.key === fieldKey);
                            const fieldLabel = fieldDef?.label || fieldKey;
                            return (
                              <div key={fieldKey}>
                                <div className="flex items-center justify-between mb-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                                      {fieldLabel}
                                    </label>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    {fieldDef && (
                                      <button
                                        type="button"
                                        onClick={() => setEditingFieldDef(fieldDef)}
                                        className="text-[10px] text-fg-subtle hover:text-primary-fg-600 p-0.5 rounded cursor-pointer"
                                        title="Edit field settings"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveFieldFromSection(section.id, fieldKey)}
                                      className="text-[10px] text-fg-faint hover:text-danger-fg-500 cursor-pointer"
                                      title="Remove from section"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                                  <input
                                    type="text"
                                    value={customFieldValues[fieldKey] ?? ""}
                                    onChange={(e) =>
                                      handleCustomFieldValueChange(fieldKey, e.target.value)
                                    }
                                    className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                                    placeholder={`Enter ${fieldLabel.toLowerCase()}...`}
                                  />
                                  <Tag className="w-4 h-4 text-fg-subtle" />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* + Add Field inside section */}
                      <div className="flex justify-end mt-4 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenAddField(section.id)}
                          className="text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Field
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* + Add Section Button at bottom right */}
                  <div className="flex justify-end pt-2 pb-2" style={{ order: 999 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSectionDef(null);
                        setAddSectionDrawerOpen(true);
                      }}
                      className="text-xs font-semibold text-fg-muted hover:text-fg-secondary hover:underline flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Add Section
                    </button>
                  </div>
                </div>
              )}

              {/* ── TAB 2: AVAILABILITY & OPERATING HOURS (LOCATION ACCORDIONS) ───── */}
              {activeTab === "availability" && (
                <div className="space-y-4">
                  {/* Header Bar: Title on Left, Add Location on the Far Right Corner */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-4 rounded-2xl border border-line/80 shadow-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-primary-50 border border-primary-100/80 flex items-center justify-center text-primary-fg-600 shrink-0 shadow-2xs">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
                          OPERATING HOURS & AVAILABILITY
                        </h3>
                        <p className="text-[11px] text-fg-subtle mt-0.5">
                          Configure location-wise weekly schedule & multiple time slots
                        </p>
                      </div>
                    </div>

                    {/* Right Corner: Add Location button outside the dropdown */}
                    <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                      <button
                        type="button"
                        onClick={handleAddLocationInline}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-semibold shadow-xs transition-all cursor-pointer active:scale-98"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Location</span>
                      </button>
                    </div>
                  </div>

                  {/* List of Location Dropdown Accordions (Call Trigger Settings UI) */}
                  <div className="space-y-3">
                    {locations.map((loc) => {
                      const isOpen = !!expandedLocs[loc.id];
                      const slots = loc.weeklySlots || createDefaultLocationWeeklySlots();
                      const openDaysCount = WEEKDAYS.filter((d) => slots[d.key]?.enabled && (slots[d.key]?.slots?.length || 0) > 0).length;

                      return (
                        <div
                          key={loc.id}
                          className="border border-line/80 rounded-2xl overflow-hidden bg-surface shadow-xs transition-all"
                        >
                          {/* Dropdown Header (Call Trigger Settings style - in the label only keep location name) */}
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLocs((prev) => ({
                                ...prev,
                                [loc.id]: !prev[loc.id],
                              }))
                            }
                            className="w-full flex items-center justify-between p-4 bg-surface hover:bg-surface-subtle/80 transition-colors text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-8 h-8 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-fg-600 shrink-0">
                                {loc.type === "online" ? (
                                  <Globe className="w-4 h-4" />
                                ) : (
                                  <Building2 className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0 flex items-center gap-2 flex-wrap">
                                <span
                                  className="text-sm font-bold text-fg-display"
                                  style={{ fontFamily: "Outfit, sans-serif" }}
                                >
                                  {loc.name}
                                </span>
                                {loc.isPrimary && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-success-50 text-success-fg-700 border border-success-200/60 shrink-0">
                                    Primary
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0 ml-3">
                              {/* Delete icon */}
                              {!loc.isPrimary && locations.length > 1 && (
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteLocation(loc.id);
                                  }}
                                  className="p-1.5 text-fg-subtle hover:text-accent-rose-fg-600 hover:bg-accent-rose-50 rounded-lg transition-colors cursor-pointer"
                                  title="Delete location"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </div>
                              )}

                              {/* Chevron toggle */}
                              <ChevronDown
                                className={`w-5 h-5 text-fg-subtle transition-transform duration-200 ${isOpen ? "rotate-180" : ""
                                  }`}
                              />
                            </div>
                          </button>

                          {/* Dropdown Content when Open: Specific Settings for this Location */}
                          {isOpen && (
                            <div className="p-4 sm:p-5 border-t border-line-subtle bg-surface-subtle-alt space-y-4">
                              {/* Boundary Card 1: Location Information (Call Trigger Settings style) */}
                              <div className="bg-surface rounded-xl border border-line/80 p-4 shadow-2xs space-y-3.5">
                                <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                                  <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-lg bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-fg-600">
                                      <Building2 className="w-3.5 h-3.5" />
                                    </div>
                                    <span className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
                                      Location Details
                                    </span>
                                  </div>
                                  {loc.isPrimary ? (
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-success-50 text-success-fg-700 border border-success-200">
                                      Primary Location
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleSetPrimaryLocation(loc.id)}
                                      className="text-[11px] font-semibold text-primary-fg-600 hover:text-primary-fg-700 hover:underline cursor-pointer transition-colors"
                                    >
                                      Set as Primary
                                    </button>
                                  )}
                                </div>

                                {/* Location Name Field */}
                                <div>
                                  <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider block mb-1.5">
                                    Location Name *
                                  </label>
                                  <input
                                    type="text"
                                    value={loc.name}
                                    onChange={(e) => handleUpdateLocationField(loc.id, { name: e.target.value })}
                                    placeholder="e.g. California Branch, Downtown Care Center"
                                    className="w-full h-9 px-3 rounded-xl border border-line bg-surface text-xs text-fg-soft font-medium outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500/20"
                                  />
                                </div>

                                {/* Location Type Field */}
                                <div>
                                  <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider block mb-1.5">
                                    Location Type
                                  </label>
                                  <div className="grid grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateLocationField(loc.id, { type: "physical" })}
                                      className={`h-9 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${loc.type !== "online"
                                        ? "bg-primary-50 border-primary-500 text-primary-fg-700 shadow-2xs"
                                        : "border-line bg-surface text-fg-tertiary hover:bg-surface-subtle"
                                        }`}
                                    >
                                      <Building2 className="w-3.5 h-3.5" />
                                      Physical Clinic
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateLocationField(loc.id, { type: "online" })}
                                      className={`h-9 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${loc.type === "online"
                                        ? "bg-accent-purple-50 border-accent-purple-500 text-accent-purple-fg-700 shadow-2xs"
                                        : "border-line bg-surface text-fg-tertiary hover:bg-surface-subtle"
                                        }`}
                                    >
                                      <Globe className="w-3.5 h-3.5" />
                                      Online / Virtual
                                    </button>
                                  </div>
                                </div>

                                {/* Address fields (if physical clinic) */}
                                {loc.type !== "online" && (
                                  <div className="space-y-2.5 pt-0.5">
                                    <div>
                                      <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider block mb-1.5">
                                        Street Address
                                      </label>
                                      <input
                                        type="text"
                                        value={loc.address || ""}
                                        onChange={(e) => handleUpdateLocationField(loc.id, { address: e.target.value })}
                                        placeholder="e.g. 123 Healthcare Ave, Suite 100"
                                        className="w-full h-9 px-3 rounded-xl border border-line bg-surface text-xs text-fg-soft font-medium outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500/20"
                                      />
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                      <div>
                                        <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider block mb-1.5">
                                          State
                                        </label>
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild>
                                            <button
                                              type="button"
                                              className="w-full h-9 px-3 rounded-xl border border-line bg-surface hover:border-line-strong text-xs text-fg-soft font-medium flex items-center justify-between gap-2 outline-none focus:border-primary-500 cursor-pointer"
                                            >
                                              <span className={loc.state ? "truncate" : "text-fg-subtle truncate"}>
                                                {loc.state || "Select state..."}
                                              </span>
                                              <ChevronDown className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                                            </button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent
                                            align="start"
                                            className="w-56 max-h-64 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[200]"
                                          >
                                            {INDIA_STATES.map((st) => {
                                              const isSelected = loc.state === st;
                                              return (
                                                <DropdownMenuItem
                                                  key={st}
                                                  onClick={() => {
                                                    const cities = INDIA_STATE_CITIES[st] || [];
                                                    handleUpdateLocationField(loc.id, {
                                                      state: st,
                                                      city: cities.length > 0 && !cities.includes(loc.city || "") ? cities[0] : loc.city,
                                                      ...(isIndianStateName(st) ? { country: "India" } : {}),
                                                    });
                                                  }}
                                                  className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                                                    isSelected
                                                      ? "bg-primary-50 text-primary-fg-700 font-semibold"
                                                      : "text-fg-secondary hover:bg-surface-subtle"
                                                  }`}
                                                >
                                                  <span className="truncate">{st}</span>
                                                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                                                </DropdownMenuItem>
                                              );
                                            })}
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      </div>
                                      <div>
                                        <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider block mb-1.5">
                                          City
                                        </label>
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild>
                                            <button
                                              type="button"
                                              disabled={!loc.state}
                                              className="w-full h-9 px-3 rounded-xl border border-line bg-surface hover:border-line-strong text-xs text-fg-soft font-medium flex items-center justify-between gap-2 outline-none focus:border-primary-500 cursor-pointer disabled:opacity-50"
                                            >
                                              <span className={loc.city ? "truncate" : "text-fg-subtle truncate"}>
                                                {loc.city || (loc.state ? "Select city..." : "Select state first")}
                                              </span>
                                              <ChevronDown className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                                            </button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent
                                            align="start"
                                            className="w-56 max-h-64 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[200]"
                                          >
                                            {(INDIA_STATE_CITIES[loc.state || ""] || []).map((c) => {
                                              const isSelected = loc.city === c;
                                              return (
                                                <DropdownMenuItem
                                                  key={c}
                                                  onClick={() => handleUpdateLocationField(loc.id, { city: c })}
                                                  className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                                                    isSelected
                                                      ? "bg-primary-50 text-primary-fg-700 font-semibold"
                                                      : "text-fg-secondary hover:bg-surface-subtle"
                                                  }`}
                                                >
                                                  <span className="truncate">{c}</span>
                                                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                                                </DropdownMenuItem>
                                              );
                                            })}
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      </div>
                                      <div>
                                        <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider block mb-1.5">
                                          ZIP / PIN
                                        </label>
                                        <input
                                          type="text"
                                          value={loc.zip || ""}
                                          onChange={(e) => handleUpdateLocationField(loc.id, { zip: e.target.value })}
                                          placeholder="110001"
                                          className="w-full h-9 px-3 rounded-xl border border-line bg-surface text-xs text-fg-soft font-medium outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500/20"
                                        />
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* Location Timezone */}
                                <div>
                                  <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider block mb-1.5">
                                    Location Timezone
                                  </label>
                                  <select
                                    value={loc.timezone || "America/Los_Angeles (Pacific Time - UTC-08:00)"}
                                    onChange={(e) => handleUpdateTimezone(loc.id, e.target.value)}
                                    className="w-full h-9 px-3 rounded-xl border border-line bg-surface text-xs text-fg-soft font-medium outline-none focus:border-primary-500 cursor-pointer"
                                  >
                                    <option value="America/Los_Angeles (Pacific Time - UTC-08:00)">America/Los_Angeles (Pacific Time - UTC-08:00)</option>
                                    <option value="America/New_York (Eastern Time - UTC-05:00)">America/New_York (Eastern Time - UTC-05:00)</option>
                                    <option value="America/Chicago (Central Time - UTC-06:00)">America/Chicago (Central Time - UTC-06:00)</option>
                                    <option value="America/Denver (Mountain Time - UTC-07:00)">America/Denver (Mountain Time - UTC-07:00)</option>
                                    <option value="Europe/London (GMT - UTC+00:00)">Europe/London (GMT - UTC+00:00)</option>
                                    <option value="Europe/Paris (CET - UTC+01:00)">Europe/Paris (CET - UTC+01:00)</option>
                                    <option value="Asia/Dubai (GST - UTC+04:00)">Asia/Dubai (GST - UTC+04:00)</option>
                                    <option value="Asia/Kolkata (IST - UTC+05:30)">Asia/Kolkata (IST - UTC+05:30)</option>
                                    <option value="Asia/Singapore (SGT - UTC+08:00)">Asia/Singapore (SGT - UTC+08:00)</option>
                                    <option value="Asia/Tokyo (JST - UTC+09:00)">Asia/Tokyo (JST - UTC+09:00)</option>
                                    <option value="Australia/Sydney (AEDT - UTC+11:00)">Australia/Sydney (AEDT - UTC+11:00)</option>
                                  </select>
                                </div>
                              </div>

                              {/* Boundary Card 2: Operating Hours & Availability (Call Trigger Settings boundary div) */}
                              <div className="bg-surface rounded-xl border border-line/80 p-4 shadow-2xs space-y-3.5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-line-subtle pb-2.5">
                                  <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-lg bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-fg-600">
                                      <Clock className="w-3.5 h-3.5" />
                                    </div>
                                    <div>
                                      <span className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt block">
                                        Operating Hours & Availability
                                      </span>
                                      <span className="text-[11px] text-fg-subtle">
                                        Configure multiple time slots per day for this location
                                      </span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleApplyMonFri(loc.id)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line hover:border-line-strong bg-surface text-fg-secondary hover:text-fg text-xs font-semibold transition-all cursor-pointer shadow-2xs self-start sm:self-auto"
                                    title="Copy Monday operating hours to Tue-Fri for this location"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5 text-primary-fg-600" />
                                    <span>Apply Mon-Fri</span>
                                  </button>
                                </div>

                                {/* 7-Day Multi-slot Availability Schedule matching Appointments UI */}
                                <div className="rounded-xl border border-line/80 divide-y divide-line-subtle overflow-hidden bg-surface">
                                  {WEEKDAYS.map(({ key, label }) => {
                                    const day = slots[key] || { enabled: false, slots: [] };
                                    const hasSlots = day.enabled && day.slots.length > 0;
                                    const summary = hasSlots ? day.slots.map((s) => `${s.start}–${s.end}`).join(", ") : "";

                                    return (
                                      <div
                                        key={key}
                                        className={`flex flex-col lg:flex-row lg:items-center p-3.5 sm:px-4 gap-4 transition-colors ${hasSlots ? "bg-surface hover:bg-surface-subtle/40" : "bg-surface-subtle/30 hover:bg-surface-subtle/60"
                                          }`}
                                      >
                                        {/* Left: Checkbox & Day Label */}
                                        <div className="w-44 shrink-0">
                                          <div className="flex items-center gap-2.5">
                                            <input
                                              type="checkbox"
                                              id={`loc-${loc.id}-toggle-${key}`}
                                              checked={hasSlots}
                                              onChange={(e) => handleToggleDay(loc.id, key, e.target.checked)}
                                              style={{ accentColor: "var(--primary)" }}
                                              className="w-4 h-4 rounded border-line-strong text-primary-fg-600 focus:ring-primary-500/20 cursor-pointer"
                                            />
                                            <label
                                              htmlFor={`loc-${loc.id}-toggle-${key}`}
                                              className="text-sm font-bold select-none text-fg-soft cursor-pointer"
                                              style={{ fontFamily: "Outfit, sans-serif" }}
                                            >
                                              {label}
                                            </label>
                                          </div>
                                          <div className="ml-6.5 mt-0.5">
                                            {hasSlots ? (
                                              <span className="text-[11px] text-fg-subtle font-medium">
                                                Open {summary}
                                              </span>
                                            ) : (
                                              <span className="inline-block text-[10px] font-semibold text-warning-fg-600 bg-warning-50 px-1.5 py-0.5 rounded border border-warning-200/60">
                                                Location Closed
                                              </span>
                                            )}
                                          </div>
                                        </div>

                                        {/* Middle: Slots or Unavailable */}
                                        <div className="flex-1 min-w-0">
                                          {!hasSlots ? (
                                            <span className="text-xs font-medium text-fg-subtle italic">
                                              Unavailable
                                            </span>
                                          ) : (
                                            <div className="flex flex-wrap gap-3">
                                              {day.slots.map((slot, slotIdx) => (
                                                <div
                                                  key={slotIdx}
                                                  className="flex items-center gap-2.5 p-2 rounded-xl bg-surface-subtle/70 border border-line/70 shadow-2xs"
                                                >
                                                  {/* Start Time */}
                                                  <div className="flex flex-col gap-1">
                                                    <span
                                                      className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider pl-0.5"
                                                      style={{ fontFamily: "Outfit, sans-serif" }}
                                                    >
                                                      Start Time
                                                    </span>
                                                    <ClockTimePicker
                                                      value={slot.start}
                                                      onChange={(newTime) =>
                                                        handleUpdateSlot(loc.id, key, slotIdx, "start", newTime)
                                                      }
                                                    />
                                                  </div>

                                                  <span className="text-xs text-fg-subtle font-medium mt-4">–</span>

                                                  {/* End Time */}
                                                  <div className="flex flex-col gap-1">
                                                    <span
                                                      className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider pl-0.5"
                                                      style={{ fontFamily: "Outfit, sans-serif" }}
                                                    >
                                                      End Time
                                                    </span>
                                                    <ClockTimePicker
                                                      value={slot.end}
                                                      onChange={(newTime) =>
                                                        handleUpdateSlot(loc.id, key, slotIdx, "end", newTime)
                                                      }
                                                    />
                                                  </div>

                                                  {/* Remove Slot */}
                                                  <button
                                                    type="button"
                                                    onClick={() => handleRemoveSlot(loc.id, key, slotIdx)}
                                                    className="mt-4 p-1.5 text-fg-subtle hover:text-accent-rose-fg-600 transition-colors cursor-pointer rounded-lg hover:bg-accent-rose-50"
                                                    title="Remove slot"
                                                  >
                                                    <Trash2 className="w-4 h-4" />
                                                  </button>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>

                                        {/* Right: Add Slot Button */}
                                        <div className="shrink-0 flex items-center justify-end">
                                          <button
                                            type="button"
                                            onClick={() => handleAddSlot(loc.id, key)}
                                            className="p-1.5 rounded-lg text-primary-fg-600 hover:bg-primary-50 transition-colors cursor-pointer"
                                            title={`Add slot for ${label}`}
                                          >
                                            <Plus className="w-4 h-4" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Bottom Save Action for this Location */}
                              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                                <p className="text-xs text-fg-subtle">
                                  Schedules for <span className="font-semibold text-fg-secondary">{loc.name}</span> apply to bookings and routing.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => handleSaveLocation(loc.id)}
                                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis font-semibold text-xs transition-all shadow-xs cursor-pointer active:scale-98 shrink-0"
                                  style={{ fontFamily: "Outfit, sans-serif" }}
                                >
                                  <Check className="w-4 h-4" />
                                  Save {loc.name} Availability
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── TAB 3: SECURITY & ACCESS SETTINGS ─────────────────────────────── */}
              {activeTab === "security" && (
                <div className="space-y-3">
                  {/* Card 1: Robo Call Detection & Shielding (Direct Toggle — matching WhatsApp Agent Settings) */}
                  <div className="bg-surface rounded-2xl border border-line overflow-hidden shadow-xs">
                    <div className="flex items-center justify-between p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary-50 border border-primary-100/80 text-brand-fg flex items-center justify-center shrink-0">
                          <PhoneOff className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-fg">Robo Call Detection & Shielding</span>
                            <Tooltip text="Detects telemarketers, robocalls, and spoofed callers automatically before answering.">
                              <Info className="w-3.5 h-3.5 text-fg-subtle cursor-pointer" />
                            </Tooltip>
                          </div>
                          <p className="text-[11px] text-fg-muted">Auto-filter malicious & automated inbound calls</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${roboCallEnabled
                            ? "bg-success-50 text-success-fg-700 border border-success-200/60"
                            : "bg-surface-muted text-fg-muted"
                            }`}
                        >
                          {roboCallEnabled ? "Active" : "Disabled"}
                        </span>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={roboCallEnabled}
                            onChange={(e) => setRoboCallEnabled(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-surface-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Blocked Numbers */}
                  <div className="bg-surface rounded-2xl border border-line overflow-hidden shadow-xs transition-all">
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-subtle/60 transition-colors"
                      onClick={() => toggleSecurityRow("blocked")}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary-50 border border-primary-100/80 text-brand-fg flex items-center justify-center shrink-0">
                          <Ban className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-fg">Blocked Phone Numbers</span>
                            <Tooltip text="Inbound calls and SMS from these numbers are instantly disconnected.">
                              <Info className="w-3.5 h-3.5 text-fg-subtle cursor-pointer" />
                            </Tooltip>
                          </div>
                          <p className="text-[11px] text-fg-muted">Manage blacklisted numbers for this organization</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-surface-muted text-fg-secondary border border-line/70">
                          {blockedNumbers.length} Blocked
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-fg-subtle transition-transform duration-200 ${expandedSecurityRow === "blocked" ? "rotate-180" : ""
                            }`}
                        />
                      </div>
                    </div>

                    {expandedSecurityRow === "blocked" && (
                      <div className="px-5 pb-5 pt-3 border-t border-line-subtle space-y-3 bg-surface-subtle/30">
                        {/* Add new number row */}
                        <div className="flex items-center gap-2 bg-surface p-2.5 rounded-xl border border-line">
                          <select
                            value={newBlockedNumber.countryCode}
                            onChange={(e) => setNewBlockedNumber({ ...newBlockedNumber, countryCode: e.target.value })}
                            className="h-8 px-2 bg-surface-subtle border border-line rounded-lg text-xs font-medium"
                          >
                            <option value="+1">+1 (US/CA)</option>
                            <option value="+44">+44 (UK)</option>
                            <option value="+91">+91 (IN)</option>
                            <option value="+61">+61 (AU)</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Phone number..."
                            value={newBlockedNumber.phoneNumber}
                            onChange={(e) => setNewBlockedNumber({ ...newBlockedNumber, phoneNumber: e.target.value })}
                            className="flex-1 h-8 px-2.5 border border-line rounded-lg text-xs outline-none"
                          />
                          <input
                            type="text"
                            placeholder="Reason (optional)..."
                            value={newBlockedNumber.note}
                            onChange={(e) => setNewBlockedNumber({ ...newBlockedNumber, note: e.target.value })}
                            className="flex-1 h-8 px-2.5 border border-line rounded-lg text-xs outline-none"
                          />
                          <Button
                            size="sm"
                            onClick={() => {
                              if (!newBlockedNumber.phoneNumber.trim()) {
                                toast.error("Please enter a phone number");
                                return;
                              }
                              setBlockedNumbers([
                                ...blockedNumbers,
                                {
                                  id: String(Date.now()),
                                  countryCode: newBlockedNumber.countryCode,
                                  phoneNumber: newBlockedNumber.phoneNumber.trim(),
                                  note: newBlockedNumber.note.trim() || "Manual block",
                                },
                              ]);
                              setNewBlockedNumber({ countryCode: "+1", phoneNumber: "", note: "" });
                              toast.success("Phone number added to blocklist");
                            }}
                            className="h-8 text-xs font-semibold px-3 bg-accent-rose-600 hover:bg-accent-rose-700 text-fg-on-emphasis shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5 mr-1" />
                            Block
                          </Button>
                        </div>

                        {/* Blocked numbers list */}
                        <div className="space-y-1.5 max-h-52 overflow-y-auto">
                          {blockedNumbers.map((bn) => (
                            <div
                              key={bn.id}
                              className="flex items-center justify-between p-2.5 rounded-xl bg-surface border border-line text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-fg-soft">
                                  {bn.countryCode} {bn.phoneNumber}
                                </span>
                                {bn.note && <span className="text-[11px] text-fg-subtle">· {bn.note}</span>}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setBlockedNumbers(blockedNumbers.filter((n) => n.id !== bn.id));
                                  toast.success("Number removed from blocklist");
                                }}
                                className="text-fg-subtle hover:text-accent-rose-fg-600 p-1 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card 3: Organization 2FA Policy */}
                  <div className="bg-surface rounded-2xl border border-line overflow-hidden shadow-xs transition-all">
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-subtle/60 transition-colors"
                      onClick={() => toggleSecurityRow("twoFa")}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary-50 border border-primary-100/80 text-brand-fg flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-fg">Two-Factor Authentication (2FA) Policy</span>
                            <Tooltip text="Mandates two-factor authentication for all clinic and organization staff.">
                              <Info className="w-3.5 h-3.5 text-fg-subtle cursor-pointer" />
                            </Tooltip>
                          </div>
                          <p className="text-[11px] text-fg-muted">Require multi-factor login for all team members</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${enforce2FA
                            ? "bg-primary-50 text-brand-fg border border-primary-200/60"
                            : "bg-surface-muted text-fg-muted"
                            }`}
                        >
                          {enforce2FA ? "Enforced" : "Optional"}
                        </span>
                        <div onClick={(e) => e.stopPropagation()}>
                          <Switch checked={enforce2FA} onCheckedChange={setEnforce2FA} />
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-fg-subtle transition-transform duration-200 ${expandedSecurityRow === "twoFa" ? "rotate-180" : ""
                            }`}
                        />
                      </div>
                    </div>

                    {expandedSecurityRow === "twoFa" && (
                      <div className="px-5 pb-5 pt-3 border-t border-line-subtle bg-surface-subtle/30">
                        <div className="space-y-1.5 max-w-md">
                          <label className="block text-[11px] font-bold text-fg-secondary uppercase tracking-wider">
                            Preferred MFA Method
                          </label>
                          <div className="relative">
                            <select
                              value={preferredMfaMethod}
                              onChange={(e) => setPreferredMfaMethod(e.target.value)}
                              className="w-full h-10 px-3.5 pr-8 bg-surface border border-line hover:border-line-strong focus:border-primary-500 focus:ring-1 focus:ring-primary-500/20 rounded-xl text-xs font-semibold text-fg-soft transition-colors outline-none appearance-none cursor-pointer shadow-2xs"
                            >
                              <option value="">Select option</option>
                              <option value="totp">Authenticator App (TOTP)</option>
                              <option value="sms">SMS</option>
                              <option value="email">Email</option>
                            </select>
                            <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card 4: Session Inactivity Timeout */}
                  <div className="bg-surface rounded-2xl border border-line overflow-hidden shadow-xs transition-all">
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-subtle/60 transition-colors"
                      onClick={() => toggleSecurityRow("session")}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary-50 border border-primary-100/80 text-brand-fg flex items-center justify-center shrink-0">
                          <Lock className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-fg">Session Inactivity Timeout</span>
                            <Tooltip text="Automatically locks the workspace when inactive to protect patient HIPAA data.">
                              <Info className="w-3.5 h-3.5 text-fg-subtle cursor-pointer" />
                            </Tooltip>
                          </div>
                          <p className="text-[11px] text-fg-muted">Auto-lock idle sessions across the organization</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-surface-muted text-fg-secondary border border-line/70">
                          {sessionTimeout}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-fg-subtle transition-transform duration-200 ${expandedSecurityRow === "session" ? "rotate-180" : ""
                            }`}
                        />
                      </div>
                    </div>

                    {expandedSecurityRow === "session" && (
                      <div className="px-5 pb-5 pt-2 border-t border-line-subtle space-y-4 bg-surface-subtle/30">
                        <div className="flex items-center justify-between py-2 border-b border-line-subtle">
                          <div>
                            <div className="text-xs font-bold text-fg-soft">Idle Duration</div>
                            <div className="text-[11px] text-fg-muted">Sign out or lock screen after this period of inactivity</div>
                          </div>
                          <select
                            value={sessionTimeout}
                            onChange={(e) => setSessionTimeout(e.target.value)}
                            className="h-8 px-2.5 rounded-lg border border-line bg-surface text-xs font-semibold text-fg-secondary focus:outline-none"
                          >
                            <option value="15m">15 minutes</option>
                            <option value="30m">30 minutes (Recommended)</option>
                            <option value="1h">1 hour</option>
                            <option value="4h">4 hours</option>
                            <option value="8h">8 hours</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between py-2">
                          <div>
                            <div className="text-xs font-bold text-fg-soft">Lock Screen on Idle</div>
                            <div className="text-[11px] text-fg-muted">Require password entry to resume without losing unsubmitted data</div>
                          </div>
                          <Switch checked={lockOnIdle} onCheckedChange={setLockOnIdle} />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card 5: Password Complexity Policy */}
                  <div className="bg-surface rounded-2xl border border-line overflow-hidden shadow-xs transition-all">
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-subtle/60 transition-colors"
                      onClick={() => toggleSecurityRow("password")}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary-50 border border-primary-100/80 text-brand-fg flex items-center justify-center shrink-0">
                          <Lock className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-fg">Password Complexity Policy</span>
                            <Tooltip text="Sets credential rules when creating or updating team member passwords.">
                              <Info className="w-3.5 h-3.5 text-fg-subtle cursor-pointer" />
                            </Tooltip>
                          </div>
                          <p className="text-[11px] text-fg-muted">Enforce strong credentials across all accounts</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-surface-muted text-fg-secondary border border-line/70">
                          Min {minPasswordLength} chars
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-fg-subtle transition-transform duration-200 ${expandedSecurityRow === "password" ? "rotate-180" : ""
                            }`}
                        />
                      </div>
                    </div>

                    {expandedSecurityRow === "password" && (
                      <div className="px-5 pb-5 pt-2 border-t border-line-subtle space-y-4 bg-surface-subtle/30">
                        <div className="flex items-center justify-between py-2 border-b border-line-subtle">
                          <div>
                            <div className="text-xs font-bold text-fg-soft">Minimum Password Length</div>
                            <div className="text-[11px] text-fg-muted">At least this many characters</div>
                          </div>
                          <select
                            value={minPasswordLength}
                            onChange={(e) => setMinPasswordLength(Number(e.target.value))}
                            className="h-8 px-2.5 rounded-lg border border-line bg-surface text-xs font-semibold text-fg-secondary focus:outline-none"
                          >
                            <option value={8}>8 characters</option>
                            <option value={10}>10 characters</option>
                            <option value={12}>12 characters (Recommended)</option>
                            <option value={16}>16 characters (High Security)</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between py-2 border-b border-line-subtle">
                          <div>
                            <div className="text-xs font-bold text-fg-soft">Require Special Characters</div>
                            <div className="text-[11px] text-fg-muted">Must include at least one symbol (!@#$%^&*)</div>
                          </div>
                          <Switch checked={requireSpecialChars} onCheckedChange={setRequireSpecialChars} />
                        </div>

                        <div className="flex items-center justify-between py-2">
                          <div>
                            <div className="text-xs font-bold text-fg-soft">Require Numbers</div>
                            <div className="text-[11px] text-fg-muted">Must include at least one numerical digit (0-9)</div>
                          </div>
                          <Switch checked={requireNumbers} onCheckedChange={setRequireNumbers} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── TAB 4: CONTACT PORTAL SETTINGS & QR REGISTRATION ────────────────── */}
              {activeTab === "client_portal" && (
                <ClientPortalSettingsTab orgId={formData.id} orgName={formData.name} />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Select Fields Modal (Admin linked) ─────────────────────────────── */}
      {fieldModalOpen && (
        <SelectFieldsModal
          onlyModules={["organization"]}
          currentFieldKeys={
            targetSectionIdForField === "sec_basic"
              ? basicCustomFieldKeys
              : targetSectionIdForField === "sec_billing"
                ? billingCustomFieldKeys
                : targetSectionIdForField === "sec_language"
                  ? languageCustomFieldKeys
                  : allOrgSections.find((s) => s.id === targetSectionIdForField)?.fieldKeys || []
          }
          onOpenCreateModal={() => {
            setFieldModalOpen(false);
            setCreateFieldModalOpen(true);
          }}
          isAdmin={false}
          onClose={() => {
            setFieldModalOpen(false);
            setTargetSectionIdForField(null);
          }}
          onApply={handleApplySelectedFields}
        />
      )}

      {/* ── Create Custom Field Modal (Admin linked) ───────────────────────── */}
      {createFieldModalOpen && (
        <CreateFieldModal
          lockModule="organization"
          isAdmin={false}
          onClose={() => setCreateFieldModalOpen(false)}
          onCreated={(newField) => {
            if (targetSectionIdForField) {
              handleApplySelectedFields([newField.key]);
            }
          }}
        />
      )}

      {/* ── Add/Edit Section Drawer (Admin linked) ─────────────────────────── */}
      {addSectionDrawerOpen && (
        <AdminSectionDrawer
          section={editingSectionDef}
          initialModule="organization"
          isAdmin={false}
          zIndex={10001}
          onClose={() => {
            setAddSectionDrawerOpen(false);
            setEditingSectionDef(null);
          }}
          onSaved={(savedSection) => {
            setAddSectionDrawerOpen(false);
            setEditingSectionDef(null);
            toast.success(`Section "${savedSection.title}" saved`);
          }}
        />
      )}

      {/* ── Edit Custom Field Drawer (Admin linked) ────────────────────────── */}
      {editingFieldDef && (
        <AdminFieldDrawer
          field={editingFieldDef}
          initialModule="organization"
          lockModule={true}
          isAdmin={false}
          onClose={() => setEditingFieldDef(null)}
          onSaved={(savedField) => {
            setEditingFieldDef(null);
            toast.success(`Field "${savedField.label}" updated`);
          }}
        />
      )}

      {/* ── Add Organization (Onboarding + Payment) Drawer ──────────────────── */}
      <AddOrganizationDrawer
        isOpen={isAddOrgDrawerOpen}
        onClose={() => setIsAddOrgDrawerOpen(false)}
      />
    </>
  );
}
