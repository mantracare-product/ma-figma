import { useState, useEffect, useRef, useMemo } from "react";
import { Drawer } from "./ui/drawer";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Modal } from "./ui/Modal";
import { Tooltip } from "./ui/Tooltip";
import { InfoTooltip } from "./help/InfoTooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./ui/accordion";
import { Switch } from "./ui/switch";
import { toast } from "sonner";
import MemberLocationScheduleTab from "./settings/MemberLocationScheduleTab";
import SecurityTab from "./settings/SecurityTab";
import MemberHprDrawer from "./abdm/MemberHprDrawer";
import { getStoredTeamMembers, saveStoredTeamMembers, TeamMember } from "../../lib/teamStore";
import { getStoredDepartments } from "../../lib/departmentStore";
import { useAuth } from "../context/AuthContext";
import { useOrganization } from "../context/OrganizationContext";
import { useAbdm } from "../../lib/abdm/useAbdm";
import {
  useFieldRegistry,
  FieldDefinition,
  SectionDefinition,
} from "../context/FieldRegistryContext";
import { SelectFieldsModal, CreateFieldModal } from "./help/FieldManager";
import { AdminSectionDrawer } from "../pages/admin/components/AdminSectionDrawer";
import { AdminFieldDrawer } from "../pages/admin/components/AdminFieldDrawer";
import { FieldInputRenderer } from "./fields/FieldInputRenderer";
import {
  User,
  CheckCircle2,
  CalendarClock,
  Calendar,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  Trash2,
  Package,
  CheckCircle,
  Shield,
  X,
  Check,
  Search,
  Info,
  Mail,
  Phone,
  Globe,
  Tag,
  Sparkles,
  Layers,
  GripVertical,
  Edit2,
  Edit3,
  Camera,
  ChevronsRight,
  Briefcase,
  RotateCcw,
  Send,
  Building2,
  Copy,
} from "lucide-react";

export const OPEN_USER_PROFILE_DRAWER_EVENT = "mantra-open-user-profile-drawer";

export interface MemberCustomFieldItem {
  id: string;
  key: string;
  label: string;
  type: string;
  value: string;
}

export interface MemberCustomSectionItem {
  id: string;
  title: string;
  description?: string;
  fields: MemberCustomFieldItem[];
}

export interface TeamMemberDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  member: (Partial<TeamMember> & {
    id?: string | number;
    name: string;
    email: string;
    phone?: string;
    role?: string;
    department?: string;
    canBookAppointments?: boolean;
    locations?: string[];
    [key: string]: any;
  }) | null;
  zIndex?: number;
  initialTab?: "personal-info" | "calendar" | "availability" | "days-off" | "services" | "security" | "hpr";
  onSave?: (updated?: any) => void;
}

// ---- Date helpers (used by the Calendar tab) ----
const getDaysInMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

const getFirstDayOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1).getDay();

const toISODate = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const buildMonthCells = (viewDate: Date) => {
  const firstDay = getFirstDayOfMonth(viewDate);
  const daysInMonth = getDaysInMonth(viewDate);
  const daysInPrevMonth = getDaysInMonth(
    new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1)
  );
  const cells: { date: Date; isCurrentMonth: boolean }[] = [];

  for (let i = 0; i < firstDay; i++) {
    const d = daysInPrevMonth - firstDay + 1 + i;
    cells.push({
      date: new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, d),
      isCurrentMonth: false,
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      date: new Date(viewDate.getFullYear(), viewDate.getMonth(), d),
      isCurrentMonth: true,
    });
  }
  let nextDay = 1;
  while (cells.length < 35 || cells.length % 7 !== 0) {
    cells.push({
      date: new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, nextDay),
      isCurrentMonth: false,
    });
    nextDay++;
  }
  return cells;
};

const getWeekDates = (viewDate: Date) => {
  const day = viewDate.getDay();
  const sunday = new Date(viewDate);
  sunday.setDate(viewDate.getDate() - day);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + i);
    return d;
  });
};

const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function TeamMemberDrawer({
  isOpen,
  onClose,
  member,
  zIndex = 9999,
  initialTab = "personal-info",
  onSave,
}: TeamMemberDrawerProps) {
  // Current user & authentication context for permission gating
  const { user: currentUser } = useAuth();
  const { activeOrganization } = useOrganization();
  const { on: abdmHprEnabled } = useAbdm();
  const [myHprDrawerOpen, setMyHprDrawerOpen] = useState(false);
  const isOwnProfile =
    Boolean(
      currentUser?.id &&
        member?.id &&
        String(currentUser.id) === String(member.id)
    ) ||
    Boolean(
      currentUser?.email &&
        member?.email &&
        currentUser.email.toLowerCase() === member.email.toLowerCase()
    ) ||
    Boolean(
      currentUser?.name &&
        member?.name &&
        currentUser.name.toLowerCase() === member.name.toLowerCase()
    );

  // Tab state
  const [activeTab, setActiveTab] = useState<"personal-info" | "calendar" | "availability" | "days-off" | "services" | "security" | "hpr">(initialTab);

  // Actions dropdown state
  const [showActionsDropdown, setShowActionsDropdown] = useState(false);
  const actionsDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (actionsDropdownRef.current && !actionsDropdownRef.current.contains(e.target as Node)) {
        setShowActionsDropdown(false);
      }
    };
    if (showActionsDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showActionsDropdown]);

  // Permission check: Administrator via ModulePermissionConfig delete on settings/users
  const canRemoveMember = useMemo(() => {
    if (!currentUser || !member) return false;

    // Self-removal protection: cannot remove self
    const isSelf =
      ((currentUser as any).id && member.id && String((currentUser as any).id) === String(member.id)) ||
      (currentUser.email && member.email && currentUser.email.toLowerCase() === member.email.toLowerCase()) ||
      (currentUser.name && member.name && currentUser.name.toLowerCase() === member.name.toLowerCase());

    if (isSelf) return false;

    const userRoleStr = (currentUser.role || "").toLowerCase();
    if (userRoleStr.includes("super admin") || userRoleStr.includes("platform administrator") || userRoleStr.includes("administrator")) {
      return true;
    }

    try {
      const rawRoles = localStorage.getItem("ma_admin_roles_store_v2");
      if (rawRoles) {
        const roles = JSON.parse(rawRoles);
        const matched = roles.find(
          (r: any) =>
            (r.roleName || "").toLowerCase() === userRoleStr ||
            (r.name || "").toLowerCase() === userRoleStr
        );
        if (matched?.permissions) {
          const perm = matched.permissions.settings || matched.permissions.users || matched.permissions.team;
          if (perm && perm.delete === true) {
            return true;
          }
        }
      }
    } catch (e) {
      console.error("Error evaluating role permissions:", e);
    }
    return false;
  }, [currentUser, member]);

  const handleRemoveMember = () => {
    if (!member) return;
    setShowActionsDropdown(false);
    const confirmMsg = `Are you sure you want to remove ${member.name} from the team?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const allMembers = getStoredTeamMembers();
      const updated = allMembers.filter(
        (m) =>
          String(m.id) !== String(member.id) &&
          m.email?.toLowerCase() !== member.email?.toLowerCase()
      );
      saveStoredTeamMembers(updated);
      toast.success(`${member.name} was removed from the team`);
      onClose();
      if (onSave) onSave();
    } catch (err) {
      toast.error("Failed to remove team member");
    }
  };

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Only team members who are eligible for appointments have availability & days off
  const isBookable = useMemo(() => {
    if (member?.canBookAppointments !== undefined) return member.canBookAppointments;
    try {
      const allMembers = getStoredTeamMembers();
      const found = allMembers.find(
        (m) =>
          (member?.id && String(m.id) === String(member.id)) ||
          (member?.email && m.email.toLowerCase() === member.email.toLowerCase())
      );
      if (found) return found.canBookAppointments === true;
    } catch {}
    return false;
  }, [member]);

  // Personal Information Form State
  const [personalInfo, setPersonalInfo] = useState(() => {
    const memberDepts: string[] = [];
    if (Array.isArray(member?.departments) && member.departments.length > 0) {
      member.departments.forEach((d) => {
        if (typeof d === "string" && d.trim() && !memberDepts.includes(d.trim())) memberDepts.push(d.trim());
      });
    } else if (member?.department) {
      member.department.split(",").map((s: string) => s.trim()).filter(Boolean).forEach((d: string) => {
        if (!memberDepts.includes(d)) memberDepts.push(d);
      });
    }
    if (Array.isArray(member?.assignedDepartments)) {
      member.assignedDepartments.forEach((ad: any) => {
        if (ad && ad.department && typeof ad.department === "string" && !memberDepts.includes(ad.department.trim())) {
          memberDepts.push(ad.department.trim());
        }
      });
    }
    return {
      fullName: member?.name || "",
      email: member?.email || "",
      phone: member?.phone || "",
      gender: "Male",
      dateOfBirth: "1990-01-15",
      role: member?.role || "Admin",
      registrationNumber: member?.registrationNumber || "",
      department: memberDepts.join(", ") || member?.department || "Clinical Operations",
      departments: memberDepts.length > 0 ? memberDepts : ["Clinical Operations"],
      language: "English",
      country: "USA",
      timezone: "UTC",
      status: true,
    };
  });

  // Generic helper: update a personal info field and flag unsaved changes
  const updatePersonalInfo = (patch: Partial<typeof personalInfo>) => {
    setPersonalInfo((prev) => ({ ...prev, ...patch }));
    setHasUnsavedChanges(true);
  };

  // Field Registry hooks (linked with Admin Custom Fields)
  const {
    getAllFields,
    getAllSections,
    addCustomSection,
    updateCustomSection,
    deleteCustomSection,
    updateCustomField,
  } = useFieldRegistry();

  const allTeamMemberFields = useMemo(() => getAllFields("teamMember"), [getAllFields]);
  const allTeamMemberSections = useMemo(() => getAllSections("teamMember"), [getAllSections]);

  const BUILTIN_TEAM_SECTION_TITLES = useMemo(
    () => new Set(["basic info", "custom fields"]),
    []
  );

  const customTeamMemberSections = useMemo(() => {
    const BUILTIN_SEC_IDS = new Set(["sec-team-basic", "sec-team-custom"]);
    return allTeamMemberSections.filter((s) => {
      if (s.id === "sec-team-billing") return true;
      if (s.source === "system") return false;
      if (BUILTIN_SEC_IDS.has(s.id)) return false;
      if (s.id.startsWith("sec-team-")) return false;
      const lower = (s.title || "").toLowerCase().trim();
      if (BUILTIN_TEAM_SECTION_TITLES.has(lower)) return false;
      return true;
    });
  }, [allTeamMemberSections, BUILTIN_TEAM_SECTION_TITLES]);

  // Registry-backed custom field values for this team member
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>(() => ({
    ...((member as any)?.customFields || {}),
    ...((member as any)?.npi ? { npi: (member as any).npi } : {}),
  }));
  const [npiError, setNpiError] = useState<string | null>(null);

  useEffect(() => {
    setCustomFieldValues({
      ...((member as any)?.customFields || {}),
      ...((member as any)?.npi ? { npi: (member as any).npi } : {}),
    });
    setNpiError(null);
  }, [member]);

  // Basic Info custom field keys
  const [basicMemberCustomFieldKeys, setBasicMemberCustomFieldKeys] = useState<string[]>([]);

  const systemBasicTeamSec = allTeamMemberSections.find((s) => s.id === "sec-team-basic");
  const effectiveTeamMemberBasicCustomKeys = useMemo(() => {
    const CORE_TEAM_KEYS = ["name", "email", "phone", "gender", "date_of_birth", "role", "department", "language", "country", "timezone", "status"];
    const fromRegistry = (systemBasicTeamSec?.fieldKeys || []).filter((k) => !CORE_TEAM_KEYS.includes(k));
    return Array.from(new Set([...fromRegistry, ...basicMemberCustomFieldKeys]));
  }, [systemBasicTeamSec, basicMemberCustomFieldKeys]);

  // Modals for central Field & Section registry
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [createFieldModalOpen, setCreateFieldModalOpen] = useState(false);
  const [addSectionDrawerOpen, setAddSectionDrawerOpen] = useState(false);
  const [editingSectionDef, setEditingSectionDef] = useState<SectionDefinition | null>(null);
  const [editingFieldDef, setEditingFieldDef] = useState<FieldDefinition | null>(null);
  const [targetSectionIdForField, setTargetSectionIdForField] = useState<string | null>(null);

  const handleOpenAddField = (sectionId: string) => {
    setTargetSectionIdForField(sectionId);
    setFieldModalOpen(true);
  };

  const handleApplySelectedFields = (selectedKeys: string[]) => {
    if (!targetSectionIdForField) return;

    if (targetSectionIdForField === "sec_basic") {
      setBasicMemberCustomFieldKeys((prev) => Array.from(new Set([...prev, ...selectedKeys])));
    } else {
      const targetSec = allTeamMemberSections.find((s) => s.id === targetSectionIdForField);
      if (targetSec) {
        updateCustomSection("teamMember", targetSec.id, {
          fieldKeys: Array.from(new Set([...(targetSec.fieldKeys || []), ...selectedKeys])),
        });
      }
    }
    setFieldModalOpen(false);
    setTargetSectionIdForField(null);
    setHasUnsavedChanges(true);
    toast.success("Fields updated");
  };

  const handleRemoveFieldFromSection = (sectionId: string, fieldKey: string) => {
    if (sectionId === "sec_basic") {
      setBasicMemberCustomFieldKeys((prev) => prev.filter((k) => k !== fieldKey));
    } else {
      const targetSec = allTeamMemberSections.find((s) => s.id === sectionId);
      if (targetSec) {
        updateCustomSection("teamMember", targetSec.id, {
          fieldKeys: (targetSec.fieldKeys || []).filter((k) => k !== fieldKey),
        });
      }
    }
    setHasUnsavedChanges(true);
    toast.success("Field removed");
  };

  const handleCustomFieldValueChange = (fieldKey: string, value: any) => {
    setCustomFieldValues((prev) => ({ ...prev, [fieldKey]: value }));
    setHasUnsavedChanges(true);
  };

  // Department Combobox State
  const [deptList, setDeptList] = useState<string[]>(() => {
    try {
      const stored = getStoredDepartments();
      if (stored && stored.length > 0) return stored.map((d) => d.name);
    } catch {}
    return [
      "Clinical Operations",
      "Administration",
      "Customer Support",
      "Engineering",
      "Sales",
      "Marketing",
    ];
  });
  const [deptComboboxOpen, setDeptComboboxOpen] = useState(false);
  const [deptSearch, setDeptSearch] = useState("");

  const handleToggleDept = (deptName: string) => {
    const trimmed = deptName.trim();
    if (!trimmed) return;
    const currentDepts: string[] = Array.isArray(personalInfo.departments)
      ? personalInfo.departments
      : personalInfo.department
      ? personalInfo.department.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    const exists = currentDepts.some((d) => d.toLowerCase() === trimmed.toLowerCase());
    const nextDepts = exists
      ? currentDepts.filter((d) => d.toLowerCase() !== trimmed.toLowerCase())
      : [...currentDepts, trimmed];

    updatePersonalInfo({
      departments: nextDepts,
      department: nextDepts.join(", "),
    });
  };

  const handleRemoveDept = (deptName: string) => {
    const currentDepts: string[] = Array.isArray(personalInfo.departments)
      ? personalInfo.departments
      : personalInfo.department
      ? personalInfo.department.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    const nextDepts = currentDepts.filter((d) => d.toLowerCase() !== deptName.toLowerCase());
    updatePersonalInfo({
      departments: nextDepts,
      department: nextDepts.join(", "),
    });
  };

  const handleCreateAndSelectDept = (deptName: string) => {
    const trimmed = deptName.trim();
    if (!trimmed) return;
    if (!deptList.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
      const updated = [...deptList, trimmed];
      setDeptList(updated);
      try {
        const raw = localStorage.getItem("ma_departments");
        const stored = raw ? JSON.parse(raw) : [];
        const exists = stored.some((d: any) => (d.name || d).toLowerCase() === trimmed.toLowerCase());
        if (!exists) {
          stored.push({ id: "dept_" + Date.now(), name: trimmed });
          localStorage.setItem("ma_departments", JSON.stringify(stored));
        }
      } catch {}
    }
    handleToggleDept(trimmed);
    setDeptSearch("");
    toast.success(`Department "${trimmed}" toggled.`);
  };

  // Calendar View State
  const [calendarView, setCalendarView] = useState<"day" | "week" | "month" | "schedule">("month");
  const [viewDate, setViewDate] = useState<Date>(new Date(2026, 4, 25)); // May 25, 2026
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [newEvent, setNewEvent] = useState({
    name: "",
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
    allDay: false,
    calendar: "Calendar",
    repeat: "Don't repeat",
    location: "",
    attendees: [] as string[],
  });
  const [calendarEvents, setCalendarEvents] = useState<Array<{ id: string; name: string; start: Date; end: Date; color: string }>>([]);

  const navigateCalendar = (direction: 1 | -1) => {
    const next = new Date(viewDate);
    if (calendarView === "month") next.setMonth(next.getMonth() + direction);
    else if (calendarView === "week") next.setDate(next.getDate() + direction * 7);
    else next.setDate(next.getDate() + direction);
    setViewDate(next);
  };

  const openCreateEventForDate = (date: Date) => {
    setNewEvent((prev) => ({ ...prev, startDate: toISODate(date) }));
    setShowCreateEventModal(true);
  };

  // Connected Calendar Accounts State
  const [connectedAccounts, setConnectedAccounts] = useState([
    { id: "google", provider: "Google", email: "john.smith@healthcare.com", initial: "G", color: "bg-primary-600" },
    { id: "outlook", provider: "Outlook", email: "john.smith@outlook.com", initial: "O", color: "bg-accent-orange-500" },
  ]);

  const connectableProviders = [
    { id: "microsoft", name: "Microsoft", color: "bg-primary-700", rounded: "rounded" },
    { id: "apple", name: "Apple iCloud", color: "bg-scrim", rounded: "rounded-full" },
    { id: "google", name: "Google", color: "bg-primary-600", rounded: "rounded-full" },
    { id: "outlook", name: "Outlook", color: "bg-primary-500", rounded: "rounded" },
  ];

  const handleDisconnectAccount = (id: string) => {
    const account = connectedAccounts.find((a) => a.id === id);
    setConnectedAccounts((prev) => prev.filter((a) => a.id !== id));
    setHasUnsavedChanges(true);
    if (account) toast.success(`Disconnected ${account.provider}`);
  };

  const handleConnectAccount = (providerId: string, providerName: string) => {
    if (connectedAccounts.some((a) => a.id === providerId)) {
      toast.info(`${providerName} is already connected`);
      return;
    }
    const provider = connectableProviders.find((p) => p.id === providerId);
    setConnectedAccounts((prev) => [
      ...prev,
      {
        id: providerId,
        provider: providerName,
        email: `${(member?.name || "user").toLowerCase().replace(/\s+/g, ".")}@${providerId}.com`,
        initial: providerName.charAt(0),
        color: provider?.color || "bg-neutral-solid-strong-alt",
      },
    ]);
    setHasUnsavedChanges(true);
    toast.success(`Connected to ${providerName}`);
  };

  // Profile Picture Upload
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const profilePictureInputRef = useRef<HTMLInputElement>(null);

  // Availability State
  const [availability, setAvailability] = useState<Record<string, { available: boolean; start: string; end: string }>>({
    Monday: { available: true, start: "9:00 AM", end: "5:00 PM" },
    Tuesday: { available: true, start: "9:00 AM", end: "5:00 PM" },
    Wednesday: { available: true, start: "9:00 AM", end: "5:00 PM" },
    Thursday: { available: true, start: "9:00 AM", end: "5:00 PM" },
    Friday: { available: true, start: "9:00 AM", end: "5:00 PM" },
    Saturday: { available: true, start: "9:00 AM", end: "5:00 PM" },
    Sunday: { available: false, start: "9:00 AM", end: "5:00 PM" },
  });
  const [showAddSlotModal, setShowAddSlotModal] = useState(false);
  const [newSlot, setNewSlot] = useState({ day: "Monday", start: "9:00 AM", end: "5:00 PM" });

  const handleRemoveAvailability = (day: string) => {
    setAvailability((prev) => ({ ...prev, [day]: { ...prev[day], available: false } }));
    setHasUnsavedChanges(true);
    toast.success(`${day} marked unavailable`);
  };

  const handleAddSlot = () => {
    setAvailability((prev) => ({
      ...prev,
      [newSlot.day]: { available: true, start: newSlot.start, end: newSlot.end },
    }));
    setHasUnsavedChanges(true);
    setShowAddSlotModal(false);
    toast.success(`Time slot added for ${newSlot.day}`);
  };

  // Days Off State
  const [daysOff, setDaysOff] = useState<Array<{ id: string; date: string; duration: string; repeat: string }>>([
    { id: "1", date: "Oct 25, 2023", duration: "Full Day", repeat: "None" },
  ]);
  const [showAddDayOffModal, setShowAddDayOffModal] = useState(false);
  const [newDayOff, setNewDayOff] = useState({ date: "", duration: "Full Day", repeat: "None" });

  const handleRemoveDayOff = (id: string) => {
    setDaysOff((prev) => prev.filter((d) => d.id !== id));
    setHasUnsavedChanges(true);
    toast.success("Day off removed");
  };

  const handleAddDayOff = () => {
    if (!newDayOff.date) {
      toast.error("Please select a date");
      return;
    }
    const formatted = new Date(newDayOff.date + "T00:00").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    setDaysOff((prev) => [
      ...prev,
      { id: Date.now().toString(), date: formatted, duration: newDayOff.duration, repeat: newDayOff.repeat },
    ]);
    setHasUnsavedChanges(true);
    setShowAddDayOffModal(false);
    setNewDayOff({ date: "", duration: "Full Day", repeat: "None" });
    toast.success("Day off added");
  };

  // Services State
  const [services, setServices] = useState([
    { id: "1", name: "Initial Consultation", category: "Consultation", duration: 60, price: 150, selected: true },
    { id: "2", name: "Follow-up Visit", category: "Consultation", duration: 30, price: 75, selected: true },
  ]);

  const toggleService = (id: string) => {
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, selected: !s.selected } : s))
    );
    setHasUnsavedChanges(true);
  };

  // Permissions State (per individual item)
  const [itemPermissions, setItemPermissions] = useState<Record<string, "none" | "view" | "write" | "all">>({
    Dashboard: "view",
    Clients: "view",
    Calls: "view",
    Processes: "view",
    Numbers: "view",
    Billing: "view",
    Webhooks: "view",
    Settings: "view",
  });

  const setItemPermissionLevel = (item: string, level: "none" | "view" | "write" | "all") => {
    setItemPermissions((prev) => ({ ...prev, [item]: level }));
    setHasUnsavedChanges(true);
  };

  // Save state tracking
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved">("idle");

  // Update personal info when member changes or drawer opens
  useEffect(() => {
    if (member) {
      const memberDepts: string[] = [];
      if (Array.isArray(member.departments) && member.departments.length > 0) {
        member.departments.forEach((d) => {
          if (typeof d === "string" && d.trim() && !memberDepts.includes(d.trim())) memberDepts.push(d.trim());
        });
      } else if (member.department) {
        member.department.split(",").map((s: string) => s.trim()).filter(Boolean).forEach((d: string) => {
          if (!memberDepts.includes(d)) memberDepts.push(d);
        });
      }
      if (Array.isArray(member.assignedDepartments)) {
        member.assignedDepartments.forEach((ad: any) => {
          if (ad && ad.department && typeof ad.department === "string" && !memberDepts.includes(ad.department.trim())) {
            memberDepts.push(ad.department.trim());
          }
        });
      }

      setPersonalInfo((prev) => ({
        ...prev,
        fullName: member.name || "",
        email: member.email || "",
        phone: member.phone || "",
        role: member.role || prev.role || "Admin",
        registrationNumber: member.registrationNumber || "",
        department: memberDepts.join(", ") || prev.department || "Clinical Operations",
        departments: memberDepts.length > 0 ? memberDepts : (prev as any).departments || ["Clinical Operations"],
      }));
      setHasUnsavedChanges(false);
    }
  }, [member, isOpen]);

  const monthCells = buildMonthCells(viewDate);
  const weekDates = getWeekDates(viewDate);

  const isSameDate = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  const eventsForDate = (date: Date) =>
    calendarEvents.filter((event) => isSameDate(new Date(event.start), date));

  const monthLabel = viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const weekLabel = `${weekDates[0].toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${weekDates[6].toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
  const dayLabel = viewDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="max-w-[1020px] w-full"
        zIndex={zIndex}
        title={
          <div className="w-full">
            <div className="flex items-center gap-3.5">
              <div className="relative group cursor-pointer">
                <input
                  ref={profilePictureInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setProfilePicture(reader.result as string);
                        setHasUnsavedChanges(true);
                        toast.success("Profile picture updated");
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                />
                <div
                  onClick={() => profilePictureInputRef.current?.click()}
                  className="w-11 h-11 rounded-full flex items-center justify-center relative overflow-hidden transition-all group-hover:opacity-90 cursor-pointer shadow-sm"
                  style={{ backgroundColor: "var(--emphasis-soft-alt)" }}
                >
                  {profilePicture ? (
                    <img src={profilePicture} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-fg-on-emphasis text-sm font-bold select-none">
                      {(member?.name || "?").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                    </span>
                  )}
                  <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-surface rounded-full flex items-center justify-center border border-line-alt shadow-xs">
                    <svg className="w-2 h-2 text-fg-tertiary-alt" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-[17px] font-bold text-fg leading-snug truncate">{member?.name}</h3>
                <p className="text-xs text-fg-subtle leading-tight truncate mt-0.5">{member?.email}</p>
              </div>
            </div>
          </div>
        }
        tabs={
          member ? (
            <div className="overflow-x-auto scrollbar-none flex items-center">
              <div className="flex items-center gap-7 whitespace-nowrap min-w-max">
                <button
                  onClick={() => setActiveTab("personal-info")}
                  className={`py-3 text-[13px] relative transition-colors whitespace-nowrap flex-shrink-0 cursor-pointer ${activeTab === "personal-info"
                      ? "text-brand-fg font-semibold"
                      : "text-fg-subtle hover:text-fg-secondary font-medium"
                    }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Personal Info
                  {activeTab === "personal-info" && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                  )}
                </button>
                <button
                  onClick={() => setActiveTab("calendar")}
                  className={`py-3 text-[13px] relative transition-colors whitespace-nowrap flex-shrink-0 cursor-pointer ${activeTab === "calendar"
                      ? "text-brand-fg font-semibold"
                      : "text-fg-subtle hover:text-fg-secondary font-medium"
                    }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Calendar
                  {activeTab === "calendar" && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                  )}
                </button>
                {isBookable && (
                  <button
                    onClick={() => setActiveTab("availability")}
                    className={`py-3 text-[13px] relative transition-colors whitespace-nowrap flex-shrink-0 cursor-pointer ${activeTab === "availability" || activeTab === "days-off"
                        ? "text-brand-fg font-semibold"
                        : "text-fg-subtle hover:text-fg-secondary font-medium"
                      }`}
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Availability &amp; Days Off
                    {(activeTab === "availability" || activeTab === "days-off") && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                    )}
                  </button>
                )}
                <button
                  onClick={() => setActiveTab("services")}
                  className={`py-3 text-[13px] relative transition-colors whitespace-nowrap flex-shrink-0 cursor-pointer ${activeTab === "services"
                      ? "text-brand-fg font-semibold"
                      : "text-fg-subtle hover:text-fg-secondary font-medium"
                    }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Services
                  {activeTab === "services" && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                  )}
                </button>
                <button
                  onClick={() => setActiveTab("security")}
                  className={`py-3 text-[13px] relative transition-colors whitespace-nowrap flex-shrink-0 cursor-pointer ${activeTab === "security"
                      ? "text-brand-fg font-semibold"
                      : "text-fg-subtle hover:text-fg-secondary font-medium"
                    }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Security
                  {activeTab === "security" && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />
                  )}
                </button>
              </div>
            </div>
          ) : undefined
        }
      >
        {member && (
          <div className="relative">
            <div className="space-y-6 pb-20">

              {/* Two-Column Layout (Left Column Fixed across ALL Tabs) */}
              <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-6 items-start">
                {/* Left Column: Identity Card (Sticky across all tabs) */}
                <div className="space-y-4 md:sticky md:top-0 md:max-h-[calc(100vh-140px)] md:overflow-y-auto">
                  {/* Mobile/Tablet Compact View */}
                  <div className="md:hidden bg-surface rounded-2xl border border-line p-4 shadow-xs flex items-center gap-4">
                    <div
                      onClick={() => profilePictureInputRef.current?.click()}
                      className="w-14 h-14 rounded-full border border-line flex items-center justify-center relative overflow-hidden shrink-0 cursor-pointer shadow-2xs bg-emphasis-soft-alt group"
                    >
                      {profilePicture ? (
                        <img src={profilePicture} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-fg-on-emphasis text-base font-bold select-none">
                          {(personalInfo.fullName || member?.name || "?").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-fg truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                        {personalInfo.fullName || member?.name || "Team Member"}
                      </h3>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs text-fg-muted font-medium">{personalInfo.department || "General"}</span>
                        {(personalInfo.role || member?.role || "").toLowerCase().includes("admin") && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emphasis text-fg-on-emphasis text-[9px] font-bold uppercase tracking-wider">
                            <ChevronsRight className="w-2.5 h-2.5 text-primary-fg-400" />
                            ADMIN
                          </span>
                        )}
                        {isOwnProfile && abdmHprEnabled && (
                          <button
                            type="button"
                            onClick={() => setMyHprDrawerOpen(true)}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border border-primary-200 bg-primary-50/60 hover:bg-primary-100/70 text-primary-fg-700 text-[11px] font-semibold cursor-pointer"
                          >
                            <Shield className="w-3 h-3 text-primary-fg-600" />
                            <span>My HPR</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Desktop Full Structured Card */}
                  <div className="hidden md:flex flex-col bg-surface rounded-2xl border border-line shadow-xs divide-y divide-line-subtle overflow-hidden relative">
                    {/* Admin Corner Chevron Ribbon (when admin) */}
                    {(personalInfo.role || member?.role || "").toLowerCase().includes("admin") && (
                      <div className="absolute top-0 right-0 overflow-hidden w-20 h-20 pointer-events-none rounded-tr-2xl z-10">
                        <div className="bg-gradient-to-r from-primary-600 to-accent-indigo-600 text-fg-on-emphasis text-[8px] font-extrabold uppercase py-0.5 tracking-wider text-center rotate-45 transform translate-x-5 translate-y-3 shadow-xs flex items-center justify-center gap-0.5">
                          <ChevronsRight className="w-2.5 h-2.5" />
                          <span>ADMIN</span>
                        </div>
                      </div>
                    )}

                    {/* 1. Profile Section (Centered) */}
                    <div className="p-5 flex flex-col items-center text-center">
                      <div className="relative group">
                        <div
                          onClick={() => profilePictureInputRef.current?.click()}
                          className="w-24 h-24 rounded-full border-2 border-line flex items-center justify-center relative overflow-hidden transition-all hover:opacity-95 cursor-pointer shadow-sm bg-emphasis-soft-alt"
                          title="Click to change profile picture"
                        >
                          {profilePicture ? (
                            <img src={profilePicture} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-fg-on-emphasis text-2xl font-bold select-none tracking-tight">
                              {(personalInfo.fullName || member?.name || "?").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                            </span>
                          )}
                          <div className="absolute inset-0 bg-scrim/45 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-fg-on-emphasis text-[10px] font-semibold">
                            <Camera className="w-5 h-5 mb-0.5" />
                            <span>Change</span>
                          </div>
                        </div>

                        {/* Dedicated visible Camera Icon button to upload image */}
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            profilePictureInputRef.current?.click();
                          }}
                          className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-primary-600 text-fg-on-emphasis flex items-center justify-center shadow-md border-2 border-line-surface hover:bg-primary-700 cursor-pointer transition-transform hover:scale-105"
                          title="Upload photo"
                        >
                          <Camera className="w-3.5 h-3.5" />
                        </div>

                        {profilePicture && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setProfilePicture(null);
                              toast.success("Profile photo removed");
                            }}
                            className="block mx-auto mt-2 text-[11px] font-medium text-accent-rose-fg-600 hover:text-accent-rose-fg-700 hover:underline cursor-pointer"
                          >
                            Remove photo
                          </button>
                        )}
                      </div>

                      {/* Name */}
                      <div className="mt-3 w-full px-2">
                        <Tooltip content={personalInfo.fullName || member?.name || "Team Member"}>
                          <h3 className="text-base font-bold text-fg truncate leading-snug" style={{ fontFamily: "Outfit, sans-serif" }}>
                            {personalInfo.fullName || member?.name || "Team Member"}
                          </h3>
                        </Tooltip>
                      </div>

                      {/* Admin Chevron Ribbon on the Profile */}
                      {(personalInfo.role || member?.role || "").toLowerCase().includes("admin") && (
                        <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emphasis text-fg-on-emphasis text-[10px] font-bold tracking-wider uppercase shadow-xs border border-emphasis-muted">
                          <ChevronsRight className="w-3.5 h-3.5 text-primary-fg-400" />
                          <span>ADMINISTRATOR</span>
                        </div>
                      )}
                    </div>

                    {/* 2. Contact and Work Details (Department, Role, Phone, Email only) */}
                    <div className="p-4 space-y-3 text-xs text-left">
                      {/* Department */}
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-5 h-5 rounded-md bg-accent-purple-50 text-accent-purple-fg-600 flex items-center justify-center shrink-0 mt-0.5 border border-accent-purple-200">
                          <Building2 className="w-3 h-3" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Department</div>
                          <div className="text-fg-soft font-semibold truncate">
                            {personalInfo.department || member?.department || "General"}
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
                          <div className="text-fg-soft font-medium truncate font-mono text-[11px]">
                            {personalInfo.phone || member?.phone || "+1 (555) 000-0000"}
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
                          <div className="text-fg-soft font-medium truncate" title={personalInfo.email || member?.email}>
                            {personalInfo.email || member?.email || "user@mantra.care"}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 3. Quick Actions */}
                    <div className="p-4 space-y-2 bg-surface">
                      <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider mb-2">Quick Actions</p>

                      {/* My HPR (signed-in user's own profile only, no ABDM settings access needed) */}
                      {isOwnProfile && abdmHprEnabled && (
                        <button
                          type="button"
                          onClick={() => setMyHprDrawerOpen(true)}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-primary-200 bg-primary-50/50 hover:bg-primary-100/60 text-primary-fg-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                        >
                          <Shield className="w-3.5 h-3.5 text-primary-fg-600" />
                          <span>My HPR</span>
                        </button>
                      )}

                      {/* Reset Password */}
                      <button
                        type="button"
                        onClick={() => toast.success(`Password reset link sent to ${personalInfo.email || member?.email}`)}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-fg-muted" />
                        <span>Reset password</span>
                      </button>

                      {/* Resend Invite (if Invited) */}
                      {((member as any)?.status === "Invited" || !personalInfo.status) && (
                        <button
                          type="button"
                          onClick={() => toast.success(`Invitation email resent to ${personalInfo.email}`)}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-primary-200 bg-primary-50/50 hover:bg-primary-100/60 text-primary-fg-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5 text-primary-fg-600" />
                          <span>Resend invite</span>
                        </button>
                      )}

                      {/* Suspend or Reactivate */}
                      <button
                        type="button"
                        onClick={() => {
                          const next = !personalInfo.status;
                          updatePersonalInfo({ status: next });
                          toast.success(next ? "Account reactivated" : "Account suspended");
                        }}
                        className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold shadow-2xs transition-colors cursor-pointer ${
                          personalInfo.status
                            ? "border-warning-200 bg-warning-50/40 hover:bg-warning-100/60 text-warning-fg-800"
                            : "border-success-200 bg-success-50/40 hover:bg-success-100/60 text-success-fg-800"
                        }`}
                      >
                        <span>{personalInfo.status ? "Suspend account" : "Reactivate account"}</span>
                      </button>

                      {/* Remove Member */}
                      {canRemoveMember && (
                        <button
                          type="button"
                          onClick={handleRemoveMember}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-accent-rose-200 bg-accent-rose-50/40 hover:bg-accent-rose-100/60 text-accent-rose-fg-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-accent-rose-fg-500" />
                          <span>Remove team member</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column: Dynamic Content per Active Tab */}
                <div className="space-y-4 min-w-0">
                  {/* Personal Info Tab */}
                  {activeTab === "personal-info" && (
                    <div className="space-y-4">
                    {/* SECTION 1: BASIC INFO */}
                    <div className="bg-surface rounded-2xl border border-line p-5 shadow-xs">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <GripVertical className="w-3.5 h-3.5 text-fg-faint" />
                          <h3 className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
                            BASIC INFO
                          </h3>
                        </div>
                      </div>

                    <div className="flex flex-col gap-3.5">
                      {/* Full Name */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            FULL NAME
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <input
                            type="text"
                            value={personalInfo.fullName}
                            onChange={(e) => updatePersonalInfo({ fullName: e.target.value })}
                            placeholder="Enter full name"
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                          />
                          <User className="w-4 h-4 text-fg-subtle" />
                        </div>
                      </div>

                      {/* Email */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            EMAIL
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <input
                            type="email"
                            value={personalInfo.email}
                            onChange={(e) => updatePersonalInfo({ email: e.target.value })}
                            placeholder="name@healthcare.com"
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                          />
                          <Mail className="w-4 h-4 text-fg-subtle" />
                        </div>
                      </div>

                      {/* Phone */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            PHONE
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <input
                            type="tel"
                            value={personalInfo.phone}
                            onChange={(e) => updatePersonalInfo({ phone: e.target.value })}
                            placeholder="+1 (555) 000-0000"
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                          />
                          <Phone className="w-4 h-4 text-fg-subtle" />
                        </div>
                      </div>

                      {/* Professional registration number */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            PROFESSIONAL REGISTRATION NUMBER
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <input
                            type="text"
                            value={personalInfo.registrationNumber}
                            onChange={(e) => updatePersonalInfo({ registrationNumber: e.target.value })}
                            placeholder="e.g. MCI-12345"
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                          />
                        </div>
                      </div>

                      {/* Gender */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            GENDER
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <select
                            value={personalInfo.gender}
                            onChange={(e) => updatePersonalInfo({ gender: e.target.value })}
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none cursor-pointer appearance-none pr-5"
                          >
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                            <option value="Prefer not to say">Prefer not to say</option>
                          </select>
                          <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-3 pointer-events-none" />
                        </div>
                      </div>

                      {/* Date of Birth */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            DATE OF BIRTH
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <input
                            type="date"
                            value={personalInfo.dateOfBirth}
                            onChange={(e) => updatePersonalInfo({ dateOfBirth: e.target.value })}
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none cursor-pointer"
                          />
                        </div>
                      </div>

                      {/* Department(s) */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <GripVertical className="w-3 h-3 text-fg-faint" />
                            <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                              DEPARTMENTS
                            </label>
                          </div>
                          {(() => {
                            const cur = Array.isArray(personalInfo.departments)
                              ? personalInfo.departments
                              : personalInfo.department
                              ? personalInfo.department.split(",").map((s) => s.trim()).filter(Boolean)
                              : [];
                            return cur.length > 0 ? (
                              <span className="text-[10px] text-accent-purple-fg-600 font-semibold">
                                {cur.length} assigned
                              </span>
                            ) : null;
                          })()}
                        </div>

                        {/* Selected Department Capsules */}
                        {(() => {
                          const cur = Array.isArray(personalInfo.departments)
                            ? personalInfo.departments
                            : personalInfo.department
                            ? personalInfo.department.split(",").map((s) => s.trim()).filter(Boolean)
                            : [];
                          if (cur.length === 0) return null;
                          return (
                            <div className="flex flex-wrap gap-1.5 mb-2">
                              {cur.map((d) => (
                                <span
                                  key={d}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent-purple-50 border border-accent-purple-200 text-xs font-semibold text-accent-purple-fg-800 shadow-2xs"
                                >
                                  <Building2 className="w-3 h-3 text-accent-purple-fg-600 shrink-0" />
                                  <span>{d}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveDept(d)}
                                    className="text-accent-purple-fg-400 hover:text-accent-rose-fg-500 cursor-pointer p-0.5 rounded hover:bg-accent-purple-100 transition-colors"
                                    title={`Remove ${d}`}
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          );
                        })()}

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setDeptComboboxOpen((v) => !v)}
                            className="w-full flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus:outline-none transition-all cursor-pointer"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <Building2 className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                              <span className={personalInfo.department ? "text-xs font-medium text-fg-soft-alt truncate" : "text-xs text-fg-subtle-alt"}>
                                {personalInfo.department || "Assign departments..."}
                              </span>
                            </div>
                            <ChevronDown className={`w-4 h-4 text-fg-subtle transition-transform ${deptComboboxOpen ? "rotate-180" : ""}`} />
                          </button>

                          {deptComboboxOpen && (
                            <div className="absolute z-50 top-full mt-1.5 left-0 w-full bg-surface border border-line rounded-xl shadow-xl overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150">
                              <div className="p-2 border-b border-line-subtle bg-surface-subtle/50 relative flex items-center">
                                <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-4" />
                                <input
                                  type="text"
                                  value={deptSearch}
                                  onChange={(e) => setDeptSearch(e.target.value)}
                                  placeholder="Type or search department..."
                                  className="w-full pl-7 pr-3 py-1.5 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:border-accent-indigo-500"
                                  autoFocus
                                />
                              </div>
                              <div className="max-h-48 overflow-y-auto divide-y divide-line-faint p-1">
                                {(() => {
                                  const currentDepts: string[] = Array.isArray(personalInfo.departments)
                                    ? personalInfo.departments
                                    : personalInfo.department
                                    ? personalInfo.department.split(",").map((s) => s.trim()).filter(Boolean)
                                    : [];
                                  const filtered = deptList.filter((d) =>
                                    d.toLowerCase().includes(deptSearch.trim().toLowerCase())
                                  );
                                  const exactMatch = deptList.some(
                                    (d) => d.toLowerCase() === deptSearch.trim().toLowerCase()
                                  );
                                  return (
                                    <>
                                      {filtered.map((d) => {
                                        const isChecked = currentDepts.some(
                                          (cd) => cd.toLowerCase() === d.toLowerCase()
                                        );
                                        return (
                                          <button
                                            key={d}
                                            type="button"
                                            onClick={() => handleToggleDept(d)}
                                            className={`w-full text-left px-3 py-2 text-xs rounded-lg flex items-center justify-between transition-colors cursor-pointer ${
                                              isChecked
                                                ? "bg-accent-purple-50 text-accent-purple-fg-900 font-semibold"
                                                : "hover:bg-surface-muted text-fg-secondary"
                                            }`}
                                          >
                                            <div className="flex items-center gap-2">
                                              <div
                                                className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                                                  isChecked
                                                    ? "bg-accent-purple-600 border-accent-purple-600 text-fg-on-emphasis"
                                                    : "border-line-strong bg-surface"
                                                }`}
                                              >
                                                {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                              </div>
                                              <span>{d}</span>
                                            </div>
                                            {isChecked && (
                                              <span className="text-[10px] text-accent-purple-fg-600 font-medium">Assigned</span>
                                            )}
                                          </button>
                                        );
                                      })}
                                      {deptSearch.trim() !== "" && !exactMatch && (
                                        <button
                                          type="button"
                                          onClick={() => handleCreateAndSelectDept(deptSearch.trim())}
                                          className="w-full text-left px-3 py-2 text-xs font-bold text-accent-indigo-fg-600 bg-accent-indigo-50/70 hover:bg-accent-indigo-100 rounded-lg flex items-center gap-1.5 transition-colors mt-1 cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                          + Add "{deptSearch.trim()}" Department
                                        </button>
                                      )}
                                      {filtered.length === 0 && exactMatch && (
                                        <div className="px-3 py-3 text-xs text-fg-subtle italic text-center">
                                          No departments found
                                        </div>
                                      )}
                                    </>
                                  );
                                })()}
                              </div>
                              <div className="p-2 border-t border-line-subtle bg-surface-subtle flex items-center justify-between text-[11px]">
                                {(() => {
                                  const count = (personalInfo.departments || []).length;
                                  return (
                                    <>
                                      <span className="text-fg-muted font-medium">{count} department(s) selected</span>
                                      <button
                                        type="button"
                                        onClick={() => setDeptComboboxOpen(false)}
                                        className="px-2.5 py-1 text-xs font-semibold bg-emphasis text-fg-on-emphasis rounded-lg hover:bg-emphasis-soft transition-colors cursor-pointer"
                                      >
                                        Done
                                      </button>
                                    </>
                                  );
                                })()}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Language */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            LANGUAGE
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <select
                            value={personalInfo.language}
                            onChange={(e) => updatePersonalInfo({ language: e.target.value })}
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none cursor-pointer appearance-none pr-5"
                          >
                            <option value="English">English</option>
                            <option value="Hindi">Hindi</option>
                            <option value="Spanish">Spanish</option>
                            <option value="French">French</option>
                            <option value="German">German</option>
                          </select>
                          <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-3 pointer-events-none" />
                        </div>
                      </div>

                      {/* Country */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            COUNTRY
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <select
                            value={personalInfo.country}
                            onChange={(e) => updatePersonalInfo({ country: e.target.value })}
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none cursor-pointer appearance-none pr-5"
                          >
                            <option value="India">India</option>
                            <option value="USA">USA</option>
                            <option value="UK">UK</option>
                            <option value="Canada">Canada</option>
                            <option value="Australia">Australia</option>
                          </select>
                          <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-3 pointer-events-none" />
                        </div>
                      </div>

                      {/* Timezone */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            TIMEZONE
                          </label>
                        </div>
                        <div className="relative flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10 transition-all">
                          <select
                            value={personalInfo.timezone}
                            onChange={(e) => updatePersonalInfo({ timezone: e.target.value })}
                            className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none cursor-pointer appearance-none pr-5"
                          >
                            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                            <option value="UTC">UTC</option>
                            <option value="America/New_York">America/New_York (EST)</option>
                            <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                            <option value="Europe/London">Europe/London (GMT)</option>
                          </select>
                          <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-3 pointer-events-none" />
                        </div>
                      </div>

                      {/* Status */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <GripVertical className="w-3 h-3 text-fg-faint" />
                          <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                            STATUS
                          </label>
                        </div>
                        <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2">
                          <span className="text-xs text-fg-secondary-alt font-medium">{personalInfo.status ? "Active" : "Inactive"}</span>
                          <Switch
                            checked={personalInfo.status}
                            onCheckedChange={(checked) => updatePersonalInfo({ status: checked })}
                          />
                        </div>
                      </div>

                      {/* Custom Fields added to Basic Info */}
                      {effectiveTeamMemberBasicCustomKeys.map((fieldKey) => {
                        const fieldDef = allTeamMemberFields.find((f) => f.key === fieldKey);
                        const fieldLabel = fieldDef?.label || fieldKey;
                        return (
                          <div key={fieldKey}>
                            <div className="flex items-center justify-between mb-1.5">
                              <div className="flex items-center gap-1.5">
                                <GripVertical className="w-3 h-3 text-fg-faint" />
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

                  {/* DYNAMIC CUSTOM SECTIONS (FROM REGISTRY) */}
                  {customTeamMemberSections.map((section) => {
                    const sectionFields = (section.fieldKeys || [])
                      .map((k) => allTeamMemberFields.find((f) => f.key === k))
                      .filter(Boolean) as FieldDefinition[];

                    return (
                      <div
                        key={section.id}
                        className="bg-surface rounded-2xl border border-line p-5 shadow-xs"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                            <GripVertical className="w-3.5 h-3.5 text-fg-faint" />
                            <div>
                              <h3 className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
                                {section.title}
                              </h3>
                              {section.description && (
                                <p className="text-[11px] text-fg-muted-alt font-normal">{section.description}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSectionDef(section);
                                setAddSectionDrawerOpen(true);
                              }}
                              className="p-1 text-fg-subtle hover:text-primary-fg-600 rounded-md transition-colors cursor-pointer"
                              title="Edit section"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteCustomSection("teamMember", section.id);
                                setHasUnsavedChanges(true);
                                toast.success("Section removed");
                              }}
                              className="p-1 text-fg-subtle hover:text-danger-fg-500 rounded-md transition-colors cursor-pointer"
                              title="Delete section"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {sectionFields.length === 0 ? (
                          <div className="py-4 text-center border border-dashed border-line rounded-xl">
                            <p className="text-xs text-fg-subtle">No fields in this section yet.</p>
                          </div>
                        ) : (
                          <div className="space-y-3.5">
                            {sectionFields.map((field) => (
                              <div key={field.id || field.key}>
                                <div className="flex items-center justify-between mb-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <GripVertical className="w-3 h-3 text-fg-faint" />
                                    <label className="text-[11px] font-bold text-fg-tertiary-alt2 uppercase tracking-wider">
                                      {field.label}
                                    </label>
                                    {field.helpText && <InfoTooltip content={field.helpText} />}
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => setEditingFieldDef(field)}
                                      className="text-[10px] text-fg-subtle hover:text-primary-fg-600 p-0.5 rounded cursor-pointer"
                                      title="Edit field settings"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveFieldFromSection(section.id, field.key)}
                                      className="text-[10px] text-fg-faint hover:text-danger-fg-500 cursor-pointer"
                                      title="Remove from section"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                <div
                                  className={`relative flex items-center rounded-xl border bg-surface px-3.5 py-2 transition-all ${
                                    field.key === "npi" && npiError
                                      ? "border-danger-500 ring-1 ring-danger-500"
                                      : "border-line hover:border-line-strong focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/10"
                                  }`}
                                >
                                  <input
                                    type="text"
                                    inputMode={field.key === "npi" ? "numeric" : undefined}
                                    maxLength={field.key === "npi" ? 10 : undefined}
                                    value={customFieldValues[field.key] ?? ""}
                                    onChange={(e) => {
                                      if (field.key === "npi") {
                                        const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                                        setNpiError(digits && !/^\d{10}$/.test(digits) ? "NPI must be 10 digits" : null);
                                        handleCustomFieldValueChange(field.key, digits);
                                        return;
                                      }
                                      handleCustomFieldValueChange(field.key, e.target.value);
                                    }}
                                    className="flex-1 text-xs text-fg-soft-alt font-medium bg-transparent border-none outline-none"
                                    placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`}
                                  />
                                  <Tag className="w-4 h-4 text-fg-subtle" />
                                </div>
                                {field.key === "npi" && npiError && (
                                  <p className="mt-1 text-[11px] text-danger-fg-600">{npiError}</p>
                                )}
                              </div>
                            ))}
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
                    );
                  })}

                  {/* + Add Section Button at bottom right */}
                  <div className="flex justify-end pt-2 pb-2">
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

            {/* Security Tab */}
            {activeTab === "security" && (
              <div className="pt-2">
                <SecurityTab member={member} />
              </div>
            )}

            {/* Calendar Tab */}
              {activeTab === "calendar" && (
                <div className="space-y-6">
                  {/* Sync with Calendar Hero Section */}
                  <div className="flex items-start gap-6 p-6 bg-gradient-to-br from-primary-50 to-accent-indigo-50 rounded-xl border border-primary-100">
                    <div className="w-20 h-20 bg-gradient-to-br from-primary-500 to-accent-indigo-600 rounded-2xl flex items-center justify-center flex-shrink-0">
                      <Calendar className="w-10 h-10 text-fg-on-emphasis" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-fg-alt mb-2">Sync with your Calendar</h3>
                      <p className="text-sm text-fg-tertiary-alt">
                        Connect your calendar accounts to automatically sync appointments and prevent double bookings across all your platforms.
                      </p>
                    </div>
                  </div>

                  {/* Full Calendar View */}
                  <div className="border border-line-alt rounded-lg overflow-hidden bg-surface">
                    {/* Calendar Header */}
                    <div className="p-4 border-b border-line-alt flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setCalendarView("day")}
                          className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${calendarView === "day"
                              ? "bg-primary text-fg-on-emphasis"
                              : "bg-surface-muted-alt text-fg-secondary-alt hover:bg-surface-strong-alt"
                            }`}
                        >
                          Day
                        </button>
                        <button
                          onClick={() => setCalendarView("week")}
                          className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${calendarView === "week"
                              ? "bg-primary text-fg-on-emphasis"
                              : "bg-surface-muted-alt text-fg-secondary-alt hover:bg-surface-strong-alt"
                            }`}
                        >
                          Week
                        </button>
                        <button
                          onClick={() => setCalendarView("month")}
                          className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${calendarView === "month"
                              ? "bg-primary text-fg-on-emphasis"
                              : "bg-surface-muted-alt text-fg-secondary-alt hover:bg-surface-strong-alt"
                            }`}
                        >
                          Month
                        </button>
                        <button
                          onClick={() => setCalendarView("schedule")}
                          className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${calendarView === "schedule"
                              ? "bg-primary text-fg-on-emphasis"
                              : "bg-surface-muted-alt text-fg-secondary-alt hover:bg-surface-strong-alt"
                            }`}
                        >
                          Schedule
                        </button>
                      </div>
                      <Button
                        variant="primary"
                        onClick={() => {
                          setNewEvent((prev) => ({ ...prev, startDate: toISODate(viewDate) }));
                          setShowCreateEventModal(true);
                        }}
                        className="text-sm"
                      >
                        <Plus className="w-4 h-4 mr-1" />
                        Create
                      </Button>
                    </div>

                    {/* Calendar Body */}
                    <div className="p-4">
                      {calendarView === "month" ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between mb-4">
                            <button onClick={() => navigateCalendar(-1)} className="p-1 hover:bg-surface-muted-alt rounded">
                              <ChevronLeft className="w-5 h-5 text-fg-tertiary-alt" />
                            </button>
                            <div className="text-center text-sm font-semibold text-fg-alt">
                              {monthLabel}
                            </div>
                            <button onClick={() => navigateCalendar(1)} className="p-1 hover:bg-surface-muted-alt rounded">
                              <ChevronRight className="w-5 h-5 text-fg-tertiary-alt" />
                            </button>
                          </div>
                          {/* Day headers */}
                          <div className="grid grid-cols-7 gap-1 mb-2">
                            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
                              <div key={day} className="text-center text-xs font-semibold text-fg-secondary-alt py-2">
                                {day}
                              </div>
                            ))}
                          </div>
                          {/* Calendar grid */}
                          <div className="grid grid-cols-7 gap-1">
                            {monthCells.map((cell, i) => {
                              const dayEvents = eventsForDate(cell.date);
                              const isSelected = isSameDate(cell.date, viewDate);

                              return (
                                <div
                                  key={i}
                                  onClick={() => {
                                    setViewDate(cell.date);
                                    openCreateEventForDate(cell.date);
                                  }}
                                  className={`min-h-[80px] p-1 flex flex-col items-start text-sm rounded-lg hover:bg-surface-subtle cursor-pointer border border-line-subtle-alt ${cell.isCurrentMonth ? "bg-surface" : "bg-surface-subtle"
                                    } ${isSelected ? "border-primary border-2" : ""}`}
                                >
                                  <div className={`text-xs font-semibold mb-1 ${cell.isCurrentMonth ? "text-fg-alt" : "text-fg-subtle-alt"} ${isSelected ? "text-primary" : ""}`}>
                                    {cell.date.getDate()}
                                  </div>
                                  <div className="w-full space-y-0.5">
                                    {dayEvents.slice(0, 2).map(event => (
                                      <div
                                        key={event.id}
                                        className="text-xs px-1 py-0.5 rounded truncate text-fg-on-emphasis"
                                        style={{ backgroundColor: event.color }}
                                        title={event.name}
                                      >
                                        {event.name}
                                      </div>
                                    ))}
                                    {dayEvents.length > 2 && (
                                      <div className="text-xs text-fg-muted-alt px-1">
                                        +{dayEvents.length - 2} more
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : calendarView === "week" ? (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between mb-4">
                            <button onClick={() => navigateCalendar(-1)} className="p-1 hover:bg-surface-muted-alt rounded">
                              <ChevronLeft className="w-5 h-5 text-fg-tertiary-alt" />
                            </button>
                            <div className="text-center text-sm font-semibold text-fg-alt">
                              {weekLabel}
                            </div>
                            <button onClick={() => navigateCalendar(1)} className="p-1 hover:bg-surface-muted-alt rounded">
                              <ChevronRight className="w-5 h-5 text-fg-tertiary-alt" />
                            </button>
                          </div>
                          {/* Week View with Day Rows */}
                          <div className="space-y-2">
                            {weekDates.map((date, idx) => (
                              <div key={idx} className="flex items-start gap-3">
                                <div className="w-24 flex-shrink-0 text-sm font-semibold text-fg-alt pt-2">
                                  {WEEKDAY_NAMES[(date.getDay() + 6) % 7]}
                                  <div className="text-xs text-fg-muted-alt font-normal">
                                    {date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                                  </div>
                                </div>
                                <div
                                  onClick={() => openCreateEventForDate(date)}
                                  className="flex-1 min-h-[80px] bg-surface-subtle rounded-lg border border-line-alt p-3 relative cursor-pointer hover:bg-surface-muted-alt"
                                >
                                  {eventsForDate(date).map((event) => (
                                    <div
                                      key={event.id}
                                      className="p-2 rounded text-xs font-medium text-fg-on-emphasis mb-1"
                                      style={{ backgroundColor: event.color }}
                                    >
                                      {event.name}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : calendarView === "schedule" ? (
                        <div className="space-y-3">
                          <div className="text-center text-sm font-semibold text-fg-alt mb-4">
                            Upcoming Events
                          </div>
                          {calendarEvents.length === 0 ? (
                            <div className="text-center py-12 text-fg-muted-alt">
                              <Calendar className="w-12 h-12 mx-auto mb-3 text-fg-subtle-alt" />
                              <p className="text-sm">No scheduled events</p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {calendarEvents
                                .slice()
                                .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
                                .map((event) => (
                                  <div key={event.id} className="border-l-4 pl-4 py-2 group relative" style={{ borderColor: event.color }}>
                                    <div className="text-xs font-semibold text-fg-muted-alt mb-1">
                                      {new Date(event.start).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                                    </div>
                                    <div className="text-sm font-semibold text-fg-alt">{event.name}</div>
                                    <div className="text-xs text-fg-tertiary-alt mt-1">
                                      {new Date(event.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} –{" "}
                                      {new Date(event.end).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                                    </div>
                                    <button
                                      onClick={() => {
                                        setCalendarEvents((prev) => prev.filter((e) => e.id !== event.id));
                                        toast.success("Event removed");
                                      }}
                                      className="absolute top-2 right-0 text-fg-subtle-alt hover:text-danger-fg-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between mb-4">
                            <button onClick={() => navigateCalendar(-1)} className="p-1 hover:bg-surface-muted-alt rounded">
                              <ChevronLeft className="w-5 h-5 text-fg-tertiary-alt" />
                            </button>
                            <div className="text-center text-sm font-semibold text-fg-alt">
                              {dayLabel}
                            </div>
                            <button onClick={() => navigateCalendar(1)} className="p-1 hover:bg-surface-muted-alt rounded">
                              <ChevronRight className="w-5 h-5 text-fg-tertiary-alt" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-2">
                            {Array.from({ length: 12 }, (_, i) => i + 8).map((hour) => (
                              <div key={hour} className="flex items-start gap-2 border-t border-line-subtle-alt pt-2">
                                <div className="w-16 text-xs text-fg-muted-alt">{hour}:00 {hour < 12 ? 'AM' : 'PM'}</div>
                                <div
                                  onClick={() => {
                                    setNewEvent((prev) => ({
                                      ...prev,
                                      startDate: toISODate(viewDate),
                                      startTime: `${String(hour).padStart(2, "0")}:00`,
                                    }));
                                    setShowCreateEventModal(true);
                                  }}
                                  className="flex-1 h-12 bg-surface-subtle rounded relative cursor-pointer hover:bg-surface-muted-alt"
                                >
                                  {calendarEvents
                                    .filter((event) => {
                                      const eventDate = new Date(event.start);
                                      return isSameDate(eventDate, viewDate) && eventDate.getHours() === hour;
                                    })
                                    .map((event) => (
                                      <div
                                        key={event.id}
                                        className="absolute inset-x-0 top-0 p-2 rounded text-xs font-medium text-fg-on-emphasis"
                                        style={{ backgroundColor: event.color }}
                                      >
                                        {event.name}
                                        <div className="text-xs opacity-90 mt-0.5">
                                          {new Date(event.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                                        </div>
                                      </div>
                                    ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                  </div>

                  {/* Account Settings Section */}
                  <div className="border-t border-line-strong-alt pt-6">
                    <h3 className="text-sm font-semibold text-fg-alt mb-4">Account Settings</h3>
                    <Accordion type="single" collapsible className="w-full">
                      <AccordionItem value="connected-accounts" className="border border-line-alt rounded-lg mb-3 px-4">
                        <AccordionTrigger className="text-sm font-medium text-fg-alt">
                          Connected Accounts
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="space-y-3 pt-2">
                            {connectedAccounts.length === 0 && (
                              <p className="text-sm text-fg-muted-alt py-2">No accounts connected yet.</p>
                            )}
                            {connectedAccounts.map((account) => (
                              <div key={account.id} className="flex items-center gap-4 p-3 border border-line-alt rounded-lg bg-surface">
                                <div className={`w-8 h-8 ${account.color} rounded-full flex items-center justify-center flex-shrink-0`}>
                                  <span className="text-fg-on-emphasis text-sm font-bold">{account.initial}</span>
                                </div>
                                <div className="flex-1">
                                  <div className="text-sm font-semibold text-fg-alt">{account.provider}</div>
                                  <div className="text-xs text-fg-muted-alt">{account.email}</div>
                                </div>
                                <button
                                  onClick={() => handleDisconnectAccount(account.id)}
                                  className="text-sm font-medium text-danger-fg-600 hover:text-danger-fg-700"
                                >
                                  Disconnect
                                </button>
                              </div>
                            ))}
                          </div>
                        </AccordionContent>
                      </AccordionItem>

                      <AccordionItem value="connect-new" className="border border-line-alt rounded-lg px-4">
                        <AccordionTrigger className="text-sm font-medium text-fg-alt">
                          Connect New Account
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="grid grid-cols-2 gap-3 pt-2">
                            {connectableProviders.map((provider) => {
                              const isConnected = connectedAccounts.some((a) => a.id === provider.id);
                              return (
                                <button
                                  key={provider.id}
                                  onClick={() => handleConnectAccount(provider.id, provider.name)}
                                  disabled={isConnected}
                                  className={`flex items-center gap-3 p-3 border border-line-alt rounded-lg bg-surface transition-colors ${isConnected ? "opacity-50 cursor-not-allowed" : "hover:bg-surface-subtle"
                                    }`}
                                >
                                  <div className={`w-6 h-6 ${provider.color} ${provider.rounded}`}></div>
                                  <span className="text-sm font-medium text-fg-alt">
                                    {provider.name}{isConnected ? " (connected)" : ""}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  </div>
                </div>
              )}

              {/* Availability & Days Off Tab (Merged & Location-Specific) */}
              {isBookable && (activeTab === "availability" || activeTab === "days-off") && (
                <MemberLocationScheduleTab
                  memberId={member?.id || member?.email || "default"}
                  memberName={member?.name || "Team Member"}
                  canBookAppointments={isBookable}
                />
              )}

              {/* Services Tab */}
              {activeTab === "services" && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 p-4 bg-primary-50 rounded-lg">
                    <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
                      <Package className="w-5 h-5 text-primary-fg-600" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-base font-semibold text-fg-alt">Assigned Services</h3>
                      <p className="text-xs text-fg-tertiary-alt">Select services this team member can provide</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {services.map((service) => (
                      <div
                        key={service.id}
                        onClick={() => toggleService(service.id)}
                        className={`p-4 border-2 rounded-xl cursor-pointer transition-colors ${service.selected ? "border-primary-400 bg-primary-50" : "border-line-alt bg-surface hover:bg-surface-subtle"
                          }`}
                      >
                        <div className="flex items-start gap-4">
                          <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center flex-shrink-0 ${service.selected ? "bg-primary-600 border-primary-600" : "bg-surface border-line-strong-alt"
                            }`}>
                            {service.selected && <CheckCircle className="w-4 h-4 text-fg-on-emphasis" />}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-start justify-between mb-2">
                              <div>
                                <h4 className="text-sm font-semibold text-fg-alt">{service.name}</h4>
                                <span className="inline-block mt-1 px-2 py-0.5 bg-primary-100 text-primary-fg-700 rounded text-xs font-medium">
                                  {service.category}
                                </span>
                              </div>
                              <div className="text-right">
                                <div className="text-sm font-bold text-primary-fg-600">${service.price}</div>
                                <div className="text-xs text-fg-muted-alt">{service.duration} min</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>



            {/* Create Event Modal */}
            {showCreateEventModal && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-scrim/30">
                <div className="bg-surface rounded-lg shadow-xl max-w-lg w-full mx-4 max-h-[80vh] overflow-y-auto">
                  <div className="sticky top-0 bg-surface border-b border-line-alt px-6 py-4 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-fg-alt">New Event</h3>
                    <button
                      onClick={() => {
                        setShowCreateEventModal(false);
                        setNewEvent({
                          name: "",
                          startDate: "",
                          startTime: "",
                          endDate: "",
                          endTime: "",
                          allDay: false,
                          calendar: "Calendar",
                          repeat: "Don't repeat",
                          location: "",
                          attendees: [],
                        });
                      }}
                      className="text-fg-subtle-alt hover:text-fg-tertiary-alt"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="p-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Event name</label>
                      <Input
                        value={newEvent.name}
                        onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })}
                        placeholder="Enter event name"
                        className="w-full"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Start date</label>
                        <Input
                          type="date"
                          value={newEvent.startDate}
                          onChange={(e) => setNewEvent({ ...newEvent, startDate: e.target.value })}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Start time</label>
                        <Input
                          type="time"
                          value={newEvent.startTime}
                          onChange={(e) => setNewEvent({ ...newEvent, startTime: e.target.value })}
                          disabled={newEvent.allDay}
                          className="w-full"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">End date</label>
                        <Input
                          type="date"
                          value={newEvent.endDate}
                          onChange={(e) => setNewEvent({ ...newEvent, endDate: e.target.value })}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">End time</label>
                        <Input
                          type="time"
                          value={newEvent.endTime}
                          onChange={(e) => setNewEvent({ ...newEvent, endTime: e.target.value })}
                          disabled={newEvent.allDay}
                          className="w-full"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Switch
                        checked={newEvent.allDay}
                        onCheckedChange={(checked) => setNewEvent({ ...newEvent, allDay: checked })}
                      />
                      <span className="text-sm text-fg-secondary-alt">All day</span>
                    </label>
                    <div>
                      <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Location</label>
                      <Input
                        value={newEvent.location}
                        onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                        placeholder="Add a location"
                        className="w-full"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Calendar</label>
                        <Select value={newEvent.calendar} onValueChange={(value) => setNewEvent({ ...newEvent, calendar: value })}>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Calendar">Calendar</SelectItem>
                            <SelectItem value="Work">Work</SelectItem>
                            <SelectItem value="Personal">Personal</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Repeat</label>
                        <Select value={newEvent.repeat} onValueChange={(value) => setNewEvent({ ...newEvent, repeat: value })}>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Don't repeat">Don't repeat</SelectItem>
                            <SelectItem value="Daily">Daily</SelectItem>
                            <SelectItem value="Weekly">Weekly</SelectItem>
                            <SelectItem value="Monthly">Monthly</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-4 border-t border-line-alt">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setShowCreateEventModal(false);
                          setNewEvent({
                            name: "",
                            startDate: "",
                            startTime: "",
                            endDate: "",
                            endTime: "",
                            allDay: false,
                            calendar: "Calendar",
                            repeat: "Don't repeat",
                            location: "",
                            attendees: [],
                          });
                        }}
                        className="text-sm"
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        onClick={() => {
                          if (!newEvent.name || !newEvent.startDate) {
                            toast.error("Please fill in required fields");
                            return;
                          }

                          // Create the event with proper date/time handling
                          const startDateTime = newEvent.allDay
                            ? new Date(`${newEvent.startDate}T00:00`)
                            : newEvent.startTime
                              ? new Date(`${newEvent.startDate}T${newEvent.startTime}`)
                              : new Date(`${newEvent.startDate}T09:00`);

                          const endDateTime = newEvent.allDay
                            ? new Date(`${newEvent.endDate || newEvent.startDate}T23:59`)
                            : newEvent.endDate && newEvent.endTime
                              ? new Date(`${newEvent.endDate}T${newEvent.endTime}`)
                              : new Date(startDateTime.getTime() + 60 * 60 * 1000); // Default 1 hour duration

                          // Add event to calendar
                          const newCalendarEvent = {
                            id: Date.now().toString(),
                            name: newEvent.name,
                            start: startDateTime,
                            end: endDateTime,
                            color: "#3B82F6" // Blue color for events
                          };

                          setCalendarEvents([...calendarEvents, newCalendarEvent]);
                          setShowCreateEventModal(false);
                          setNewEvent({
                            name: "",
                            startDate: "",
                            startTime: "",
                            endDate: "",
                            endTime: "",
                            allDay: false,
                            calendar: "Calendar",
                            repeat: "Don't repeat",
                            location: "",
                            attendees: [],
                          });
                          setHasUnsavedChanges(true);
                          toast.success("Event created successfully");
                        }}
                        className="text-sm"
                      >
                        Create Event
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Add Time Slot Modal */}
            {showAddSlotModal && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-scrim/30">
                <div className="bg-surface rounded-lg shadow-xl max-w-md w-full mx-4">
                  <div className="border-b border-line-alt px-6 py-4 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-fg-alt">Add Time Slot</h3>
                    <button onClick={() => setShowAddSlotModal(false)} className="text-fg-subtle-alt hover:text-fg-tertiary-alt">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="p-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Day</label>
                      <Select value={newSlot.day} onValueChange={(value) => setNewSlot({ ...newSlot, day: value })}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {WEEKDAY_NAMES.map((d) => (
                            <SelectItem key={d} value={d}>{d}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Start time</label>
                        <Input
                          type="time"
                          value={newSlot.start}
                          onChange={(e) => setNewSlot({ ...newSlot, start: e.target.value })}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">End time</label>
                        <Input
                          type="time"
                          value={newSlot.end}
                          onChange={(e) => setNewSlot({ ...newSlot, end: e.target.value })}
                          className="w-full"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-4 border-t border-line-alt">
                      <Button variant="outline" onClick={() => setShowAddSlotModal(false)} className="text-sm">
                        Cancel
                      </Button>
                      <Button variant="primary" onClick={handleAddSlot} className="text-sm">
                        Add Slot
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Add Day Off Modal */}
            {showAddDayOffModal && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-scrim/30">
                <div className="bg-surface rounded-lg shadow-xl max-w-md w-full mx-4">
                  <div className="border-b border-line-alt px-6 py-4 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-fg-alt">Add Day Off</h3>
                    <button onClick={() => setShowAddDayOffModal(false)} className="text-fg-subtle-alt hover:text-fg-tertiary-alt">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="p-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Date</label>
                      <Input
                        type="date"
                        value={newDayOff.date}
                        onChange={(e) => setNewDayOff({ ...newDayOff, date: e.target.value })}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Duration</label>
                      <Select value={newDayOff.duration} onValueChange={(value) => setNewDayOff({ ...newDayOff, duration: value })}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Full Day">Full Day</SelectItem>
                          <SelectItem value="Morning">Morning</SelectItem>
                          <SelectItem value="Afternoon">Afternoon</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-fg-secondary-alt mb-1.5">Repeat</label>
                      <Select value={newDayOff.repeat} onValueChange={(value) => setNewDayOff({ ...newDayOff, repeat: value })}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="None">None</SelectItem>
                          <SelectItem value="Weekly">Weekly</SelectItem>
                          <SelectItem value="Yearly">Yearly</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-4 border-t border-line-alt">
                      <Button variant="outline" onClick={() => setShowAddDayOffModal(false)} className="text-sm">
                        Cancel
                      </Button>
                      <Button variant="primary" onClick={handleAddDayOff} className="text-sm">
                        Add Day Off
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
                </div>
              </div>
          </div>
        )}

        {/* Fixed Save / Action Footer at Bottom */}
        {member && (
          <div className="absolute bottom-0 left-0 right-0 px-6 py-3 bg-surface border-t border-line-alt flex items-center justify-end gap-3 z-20 shadow-md">
            <Button
              variant="outline"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-fg-secondary-alt hover:bg-surface-subtle border-line-strong-alt rounded-lg cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setSaveStatus("saved");
                setHasUnsavedChanges(false);
                const userDepts: string[] =
                  Array.isArray((personalInfo as any).departments) && (personalInfo as any).departments.length > 0
                    ? (personalInfo as any).departments
                    : personalInfo.department
                    ? personalInfo.department.split(",").map((s: string) => s.trim()).filter(Boolean)
                    : [];

                const rawNpi = String(customFieldValues.npi ?? "").trim();
                if (rawNpi && !/^\d{10}$/.test(rawNpi)) {
                  setNpiError("NPI must be 10 digits");
                  toast.error("NPI must be 10 digits");
                  return;
                }
                setNpiError(null);

                if (member?.id) {
                  const updatedMemberData = {
                    ...member,
                    name: personalInfo.fullName,
                    email: personalInfo.email,
                    phone: personalInfo.phone,
                    role: personalInfo.role,
                    registrationNumber: personalInfo.registrationNumber.trim(),
                    department: userDepts.join(", ") || personalInfo.department,
                    departments: userDepts,
                    assignedDepartments: userDepts.map((d: string) => ({
                      department: d,
                      role: personalInfo.role || "Member",
                    })),
                    status: personalInfo.status,
                    npi: rawNpi,
                    customFields: { ...customFieldValues, npi: rawNpi },
                  };
                  try {
                    const all = getStoredTeamMembers();
                    const next = all.map((m) =>
                      String(m.id) === String(member.id) ? { ...m, ...updatedMemberData } : m
                    );
                    saveStoredTeamMembers(next);
                  } catch (e) {
                    console.error("Failed to update team member store:", e);
                  }
                  if (onSave) {
                    onSave(updatedMemberData);
                  }
                } else if (onSave) {
                  onSave({
                    name: personalInfo.fullName,
                    email: personalInfo.email,
                    phone: personalInfo.phone,
                    role: personalInfo.role,
                    registrationNumber: personalInfo.registrationNumber.trim(),
                    department: userDepts.join(", ") || personalInfo.department,
                    departments: userDepts,
                    assignedDepartments: userDepts.map((d: string) => ({
                      department: d,
                      role: personalInfo.role || "Member",
                    })),
                    status: personalInfo.status,
                    npi: rawNpi,
                    customFields: { ...customFieldValues, npi: rawNpi },
                  });
                }
                toast.success("Profile updated successfully");
                setTimeout(() => setSaveStatus("idle"), 2500);
              }}
              className={`px-5 py-2 text-sm font-medium rounded-lg shadow-sm cursor-pointer transition-all flex items-center gap-1.5 ${
                hasUnsavedChanges ? "bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis" : "bg-emphasis-soft-alt/80 hover:bg-emphasis-soft-alt text-fg-on-emphasis"
              }`}
            >
              {saveStatus === "saved" ? (
                <>
                  <Check className="w-4 h-4" />
                  Saved
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        )}
        {/* ── Select Fields Modal ────────────────────────────────────────────── */}
        {fieldModalOpen && (
          <SelectFieldsModal
            onlyModules={["teamMember"]}
            initiallySelected={
              targetSectionIdForField === "sec_basic"
                ? basicMemberCustomFieldKeys
                : (allTeamMemberSections.find((s) => s.id === targetSectionIdForField)?.fieldKeys || [])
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
            lockModule="teamMember"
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
            initialModule="teamMember"
            isAdmin={false}
            zIndex={10001}
            onClose={() => {
              setAddSectionDrawerOpen(false);
              setEditingSectionDef(null);
            }}
            onSaved={(savedSection) => {
              setAddSectionDrawerOpen(false);
              setEditingSectionDef(null);
              setHasUnsavedChanges(true);
              toast.success(`Section "${savedSection.title}" saved`);
            }}
          />
        )}

        {/* ── Edit Custom Field Drawer (Admin linked) ────────────────────────── */}
        {editingFieldDef && (
          <AdminFieldDrawer
            field={editingFieldDef}
            initialModule="teamMember"
            lockModule={true}
            isAdmin={false}
            onClose={() => setEditingFieldDef(null)}
            onSaved={(savedField) => {
              setEditingFieldDef(null);
              toast.success(`Field "${savedField.label}" updated`);
            }}
          />
        )}
      </Drawer>

      {isOwnProfile && abdmHprEnabled && (
        <MemberHprDrawer
          isOpen={myHprDrawerOpen}
          onClose={() => setMyHprDrawerOpen(false)}
          orgId={activeOrganization?.id || ""}
          initialMemberId={String(member?.id ?? "")}
          selfOnly={true}
          zIndex={zIndex + 20}
        />
      )}
    </>
  );
}

export default TeamMemberDrawer;