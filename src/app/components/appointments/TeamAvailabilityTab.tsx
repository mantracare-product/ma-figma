import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Clock,
  Calendar,
  CalendarOff,
  Plus,
  Trash2,
  ChevronDown,
  X,
  Building2,
  User,
  Check,
} from "lucide-react";
import { Button } from "../ui/Button";
import { toast } from "sonner";
import { useOrganization } from "../../context/OrganizationContext";
import TargetUserDropdown from "./TargetUserDropdown";
import { useTeamMembers, TEAM_STORE_EVENT } from "../../../lib/teamStore";
import ClockTimePicker from "../ui/ClockTimePicker";
import TargetUserLocationBar from "./TargetUserLocationBar";

export interface DayTimeSlot {
  start: string; // "09:00"
  end: string;   // "17:00"
  durationMinutes: number; // 30
}

export interface DayAvailability {
  enabled: boolean;
  slots: DayTimeSlot[];
}

export type WeeklySlots = Record<string, DayAvailability>;

export interface TeamMemberDayOff {
  id: string | number;
  date: string; // YYYY-MM-DD
  duration: "All Day" | "Morning (Until 1 PM)" | "Afternoon (After 1 PM)";
  reason?: string;
}

export interface TeamMember {
  id: number | string;
  name: string;
  email: string;
  role?: string;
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

const TIME_OPTIONS: string[] = [];
for (let h = 6; h <= 22; h++) {
  const hh = String(h).padStart(2, "0");
  TIME_OPTIONS.push(`${hh}:00`);
  TIME_OPTIONS.push(`${hh}:30`);
}

const DURATION_OPTIONS = [
  { value: 15, label: "15m" },
  { value: 30, label: "30m" },
  { value: 45, label: "45m" },
  { value: 60, label: "60m" },
];

function timeToMinutes(t: string): number {
  if (!t) return 0;
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToTime(m: number): string {
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function getDefaultWeekSlotsForLocation(locWorkingHours?: any): WeeklySlots {
  const result: WeeklySlots = {};
  WEEKDAYS.forEach(({ key }) => {
    const locDay = locWorkingHours?.[key];
    if (locDay && locDay.enabled) {
      result[key] = {
        enabled: true,
        slots: [{
          start: locDay.start || "09:00",
          end: locDay.end || "17:00",
          durationMinutes: 30,
        }],
      };
    } else if (locDay && !locDay.enabled) {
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

function sanitizeSlotsWithLocationHours(slots: WeeklySlots, locWorkingHours?: any): WeeklySlots {
  if (!locWorkingHours) return slots;
  const result: WeeklySlots = {};

  WEEKDAYS.forEach(({ key }) => {
    const locDay = locWorkingHours[key];
    const userDay = slots[key];

    // If location is closed on this day, member must be unavailable
    if (locDay && !locDay.enabled) {
      result[key] = { enabled: false, slots: [] };
      return;
    }

    if (!userDay || !userDay.enabled || !userDay.slots || userDay.slots.length === 0) {
      result[key] = { enabled: false, slots: [] };
      return;
    }

    const locStartMin = locDay?.start ? timeToMinutes(locDay.start) : timeToMinutes("00:00");
    const locEndMin = locDay?.end ? timeToMinutes(locDay.end) : timeToMinutes("23:59");

    const clampedSlots: DayTimeSlot[] = [];
    userDay.slots.forEach((s) => {
      let sMin = Math.max(timeToMinutes(s.start), locStartMin);
      let eMin = Math.min(timeToMinutes(s.end), locEndMin);

      if (sMin >= eMin) {
        sMin = locStartMin;
        eMin = locEndMin;
      }

      clampedSlots.push({
        start: minutesToTime(sMin),
        end: minutesToTime(eMin),
        durationMinutes: s.durationMinutes || 30,
      });
    });

    result[key] = {
      enabled: clampedSlots.length > 0,
      slots: clampedSlots,
    };
  });
  return result;
}

function createDefaultWeekSlots(): WeeklySlots {
  return getDefaultWeekSlotsForLocation();
}

function formatDateText(dStr: string): string {
  if (!dStr) return "";
  const parts = dStr.split("-").map(Number);
  if (parts.length === 3) {
    const [yr, mo, dy] = parts;
    const dateObj = new Date(yr, mo - 1, dy);
    return dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  return dStr;
}

function formatDisplayDayOff(dateStr: string): string {
  if (!dateStr) return "";
  if (dateStr.includes(" to ")) {
    const [start, end] = dateStr.split(" to ");
    return `${formatDateText(start)} - ${formatDateText(end)}`;
  }
  const formatted = formatDateText(dateStr);
  return `${formatted} - ${formatted}`;
}

export interface TeamAvailabilityTabProps {
  employees?: TeamMember[];
  selectedUserId?: string | number;
  onSelectUser?: (userId: string | number) => void;
  selectedLocationId?: string;
  onSelectLocation?: (locationId: string) => void;
  activeTab?: "slots" | "days-off";
  onTabChange?: (tab: "slots" | "days-off") => void;
}

export default function TeamAvailabilityTab({
  employees: propEmployees,
  selectedUserId: propSelectedUserId,
  onSelectUser: propOnSelectUser,
  selectedLocationId: propSelectedLocationId,
  onSelectLocation: propOnSelectLocation,
  activeTab: propActiveTab,
  onTabChange,
}: TeamAvailabilityTabProps) {
  const { activeOrganization } = useOrganization();

  // Internal state when not controlled
  const [internalActiveTab, setInternalActiveTab] = useState<"slots" | "days-off">("slots");
  const effectiveActiveTab = propActiveTab !== undefined ? propActiveTab : internalActiveTab;

  // Fallback default team members
  const defaultEmployees: TeamMember[] = useMemo(
    () => [
      { id: 1, name: "FARDEEN S KHADRI", email: "fardeen@mantra.care", role: "Team Member" },
      { id: 2, name: "Sarah Johnson", email: "sarah.j@healthcare.com", role: "Specialist" },
      { id: 4, name: "Emily Davis", email: "emily.d@healthcare.com", role: "Nurse Practitioner" },
      { id: 5, name: "Dr. Robert Martinez", email: "robert.m@dentalcare.com", role: "Dental Surgeon" },
      { id: 6, name: "Lisa Anderson", email: "lisa.a@dentalcare.com", role: "Hygienist" },
    ],
    []
  );

  const { bookableMembers } = useTeamMembers();

  const teamList = useMemo(() => {
    if (bookableMembers && bookableMembers.length > 0) {
      return bookableMembers.map((m) => ({
        id: Number(m.id) || m.id,
        name: m.name,
        email: m.email,
        role: m.role || "Team Member",
      }));
    }
    return propEmployees && propEmployees.length > 0 ? propEmployees : defaultEmployees;
  }, [bookableMembers, propEmployees, defaultEmployees]);

  // Selected Target User
  const [internalSelectedUserId, setInternalSelectedUserId] = useState<string | number>(
    () => teamList[0]?.id || 1
  );

  const effectiveUserId =
    propSelectedUserId !== undefined ? propSelectedUserId : internalSelectedUserId;

  const handleUserSelect = (userId: string | number) => {
    setInternalSelectedUserId(userId);
    if (propOnSelectUser) {
      propOnSelectUser(userId);
    }
  };

  const selectedUser =
    teamList.find((u) => String(u.id) === String(effectiveUserId)) || teamList[0];

  // Track location store updates
  const [activeLocVersion, setActiveLocVersion] = useState(0);
  useEffect(() => {
    const handleUpdate = () => setActiveLocVersion((v) => v + 1);
    window.addEventListener("storage", handleUpdate);
    window.addEventListener(TEAM_STORE_EVENT, handleUpdate);
    return () => {
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener(TEAM_STORE_EVENT, handleUpdate);
    };
  }, []);

  // 1. Organization Full Locations + Online
  const orgLocations = useMemo<Array<{ id: string; name: string; workingHours?: any; daysOff?: any[] }>>(() => {
    const list: Array<{ id: string; name: string; workingHours?: any; daysOff?: any[] }> = [];
    const seen = new Set<string>();

    try {
      const saved = localStorage.getItem(`mantra_org_locations_${activeOrganization.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          parsed.forEach((l: any, idx: number) => {
            if (!seen.has(l.name.toLowerCase())) {
              seen.add(l.name.toLowerCase());
              list.push({
                id: l.id || `loc-${idx + 1}`,
                name: l.name,
                workingHours: l.workingHours,
                daysOff: l.daysOff,
              });
            }
          });
        }
      }
    } catch {}

    if (list.length === 0) {
      const orgLocs =
        activeOrganization.locations && activeOrganization.locations.length > 0
          ? activeOrganization.locations
          : [activeOrganization.location || "California"];

      orgLocs.forEach((name, idx) => {
        const isOnline = name.toLowerCase() === "online" || name.toLowerCase().includes("virtual");
        const formatted = isOnline
          ? "Online"
          : name.includes("Center") || name.includes("Clinic") || name.includes("Branch")
          ? name
          : `${name} Branch`;
        if (!seen.has(formatted.toLowerCase())) {
          seen.add(formatted.toLowerCase());
          list.push({
            id: `loc-${idx + 1}`,
            name: formatted,
          });
        }
      });
    }

    if (!list.some((l) => l.name.toLowerCase() === "online")) {
      list.push({ id: "loc-online", name: "Online" });
    }

    return list;
  }, [activeOrganization, activeLocVersion]);

  // Locations available ONLY for this team member
  const locations = useMemo<Array<{ id: string; name: string; workingHours?: any; daysOff?: any[] }>>(() => {
    const locActiveKey = `mantra_user_loc_active_map_${effectiveUserId}_${activeOrganization.id}`;
    let activeMap: Record<string, boolean> | null = null;
    try {
      const saved = localStorage.getItem(locActiveKey);
      if (saved) {
        activeMap = JSON.parse(saved);
      }
    } catch {}

    const currentMember = bookableMembers.find((m) => String(m.id) === String(effectiveUserId));
    const memberLocsList = currentMember?.locations || (currentMember as any)?.availableLocations;

    if (activeMap && Object.keys(activeMap).length > 0) {
      const filtered = orgLocations.filter((loc) => activeMap![loc.id] === true);
      if (filtered.length > 0) return filtered;
    }

    if (Array.isArray(memberLocsList) && memberLocsList.length > 0) {
      const filtered = orgLocations.filter(
        (loc) => memberLocsList.includes(loc.name) || memberLocsList.includes(loc.id)
      );
      if (filtered.length > 0) return filtered;
    }

    // Default: if no specific restriction is saved, show the primary/first location
    return orgLocations.slice(0, 1);
  }, [effectiveUserId, activeOrganization.id, orgLocations, bookableMembers, activeLocVersion]);

  // Selected Location
  const [internalSelectedLocationId, setInternalSelectedLocationId] = useState<string>(
    () => locations[0]?.id || "loc-1"
  );

  const effectiveLocationId =
    propSelectedLocationId !== undefined ? propSelectedLocationId : internalSelectedLocationId;

  const handleLocationSelect = (locId: string) => {
    setInternalSelectedLocationId(locId);
    if (propOnSelectLocation) {
      propOnSelectLocation(locId);
    }
  };

  const selectedLocation = useMemo(() => {
    return (
      locations.find((l) => l.id === effectiveLocationId) ||
      locations[0] ||
      orgLocations[0] || { id: "loc-1", name: "Primary Location" }
    );
  }, [locations, effectiveLocationId, orgLocations]);

  const selectedTeamMemberObj = useMemo(() => {
    const fromStore = bookableMembers.find((m) => String(m.id) === String(effectiveUserId));
    if (fromStore) return fromStore;
    return {
      id: selectedUser?.id,
      name: selectedUser?.name || "Team Member",
      email: selectedUser?.email || "",
      role: selectedUser?.role,
      canBookAppointments: true,
    };
  }, [bookableMembers, effectiveUserId, selectedUser]);

  // 2. Weekly Availability Slots for [User + Location]
  const slotsKey = `mantra_user_loc_slots_${effectiveUserId}_${effectiveLocationId}_${activeOrganization.id}`;
  const [weekSlots, setWeekSlots] = useState<WeeklySlots>(() => {
    try {
      const saved = localStorage.getItem(slotsKey);
      if (saved) {
        return sanitizeSlotsWithLocationHours(JSON.parse(saved), selectedLocation?.workingHours);
      }
    } catch {}
    return getDefaultWeekSlotsForLocation(selectedLocation?.workingHours);
  });

  // Reload slots when user or location changes, always sanitized with location operating hours
  useEffect(() => {
    try {
      const saved = localStorage.getItem(
        `mantra_user_loc_slots_${effectiveUserId}_${effectiveLocationId}_${activeOrganization.id}`
      );
      if (saved) {
        const sanitized = sanitizeSlotsWithLocationHours(JSON.parse(saved), selectedLocation?.workingHours);
        setWeekSlots(sanitized);
        return;
      }
    } catch {}
    setWeekSlots(getDefaultWeekSlotsForLocation(selectedLocation?.workingHours));
  }, [effectiveUserId, effectiveLocationId, activeOrganization.id, selectedLocation]);

  // 3. Common Days Off for selected User (Universal across all locations)
  const daysOffKey = `mantra_member_common_days_off_${effectiveUserId}_${activeOrganization.id}`;
  const [daysOff, setDaysOff] = useState<TeamMemberDayOff[]>(() => {
    try {
      const saved = localStorage.getItem(daysOffKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  // Reload days off when user changes
  useEffect(() => {
    try {
      const saved = localStorage.getItem(
        `mantra_member_common_days_off_${effectiveUserId}_${activeOrganization.id}`
      );
      if (saved) {
        setDaysOff(JSON.parse(saved));
        return;
      }
    } catch {}
    setDaysOff([]);
  }, [effectiveUserId, activeOrganization.id]);

  // Day Off Inline Form states (replaces popup)
  const [showAddDayOffInline, setShowAddDayOffInline] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [draftStartTime, setDraftStartTime] = useState("00:00");
  const [draftEndDate, setDraftEndDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [draftEndTime, setDraftEndTime] = useState("23:59");
  const [draftReason, setDraftReason] = useState("");
  const [draftRepeatYearly, setDraftRepeatYearly] = useState(false);

  const resetDayOffDraft = () => {
    const today = new Date().toISOString().split("T")[0];
    setDraftStartDate(today);
    setDraftStartTime("00:00");
    setDraftEndDate(today);
    setDraftEndTime("23:59");
    setDraftReason("");
    setDraftRepeatYearly(false);
  };

  // Toggle day enabled/disabled (cannot enable if location is closed on that day)
  const handleToggleDayEnabled = (dayKey: string, enabled: boolean) => {
    const locDay = selectedLocation?.workingHours?.[dayKey];
    if (enabled && locDay && !locDay.enabled) {
      toast.error(`${selectedLocation.name} is closed on ${dayKey.charAt(0).toUpperCase() + dayKey.slice(1)}s.`);
      return;
    }

    setWeekSlots((prev) => {
      const day = prev[dayKey] || { enabled: false, slots: [] };
      if (!enabled) {
        return {
          ...prev,
          [dayKey]: {
            ...day,
            enabled: false,
          },
        };
      }
      const defaultStart = locDay?.start || "09:00";
      const defaultEnd = locDay?.end || "17:00";
      return {
        ...prev,
        [dayKey]: {
          enabled: true,
          slots: day.slots.length > 0 ? day.slots : [{ start: defaultStart, end: defaultEnd, durationMinutes: 30 }],
        },
      };
    });
  };

  // Add slot for a specific day
  const handleAddSlot = (dayKey: string) => {
    const locDay = selectedLocation?.workingHours?.[dayKey];
    if (locDay && !locDay.enabled) {
      toast.error(`${selectedLocation.name} is closed on ${dayKey.charAt(0).toUpperCase() + dayKey.slice(1)}s.`);
      return;
    }
    const defaultStart = locDay?.start || "09:00";
    const defaultEnd = locDay?.end || "17:00";

    setWeekSlots((prev) => {
      const day = prev[dayKey] || { enabled: false, slots: [] };
      const newSlot: DayTimeSlot = { start: defaultStart, end: defaultEnd, durationMinutes: 30 };
      return {
        ...prev,
        [dayKey]: {
          enabled: true,
          slots: [...day.slots, newSlot],
        },
      };
    });
  };

  // Remove slot
  const handleRemoveSlot = (dayKey: string, slotIdx: number) => {
    setWeekSlots((prev) => {
      const day = prev[dayKey];
      if (!day) return prev;
      const updatedSlots = [...day.slots];
      updatedSlots.splice(slotIdx, 1);
      return {
        ...prev,
        [dayKey]: {
          enabled: updatedSlots.length > 0,
          slots: updatedSlots,
        },
      };
    });
  };

  // Update slot field with location bounds clamping
  const handleUpdateSlot = (dayKey: string, slotIdx: number, field: keyof DayTimeSlot, value: any) => {
    const locDay = selectedLocation?.workingHours?.[dayKey];
    let sanitizedVal = value;

    if (locDay && locDay.enabled) {
      const dayLabel = dayKey.charAt(0).toUpperCase() + dayKey.slice(1);
      if (field === "start") {
        if (timeToMinutes(value) < timeToMinutes(locDay.start)) {
          sanitizedVal = locDay.start;
          toast.info(`${dayLabel} opens at ${locDay.start} for ${selectedLocation.name}`);
        }
      } else if (field === "end") {
        if (timeToMinutes(value) > timeToMinutes(locDay.end)) {
          sanitizedVal = locDay.end;
          toast.info(`${dayLabel} closes at ${locDay.end} for ${selectedLocation.name}`);
        }
      }
    }

    setWeekSlots((prev) => {
      const day = prev[dayKey];
      if (!day) return prev;
      const updatedSlots = [...day.slots];
      updatedSlots[slotIdx] = {
        ...updatedSlots[slotIdx],
        [field]: sanitizedVal,
      };
      return {
        ...prev,
        [dayKey]: {
          ...day,
          slots: updatedSlots,
        },
      };
    });
  };

  // Save Availability with non-overlapping multi-location conflict check
  const handleSaveAvailability = () => {
    // Check for overlap conflicts across other locations for the same user
    let conflictMessage = "";

    for (const otherLoc of locations) {
      if (otherLoc.id === effectiveLocationId) continue;
      try {
        const otherSaved = localStorage.getItem(
          `mantra_user_loc_slots_${effectiveUserId}_${otherLoc.id}_${activeOrganization.id}`
        );
        if (!otherSaved) continue;
        const otherSlots: WeeklySlots = JSON.parse(otherSaved);

        for (const { key, label } of WEEKDAYS) {
          const thisDay = weekSlots[key];
          const thatDay = otherSlots[key];
          if (!thisDay?.enabled || !thatDay?.enabled) continue;

          for (const sA of thisDay.slots) {
            const startA = timeToMinutes(sA.start);
            const endA = timeToMinutes(sA.end);

            for (const sB of thatDay.slots) {
              const startB = timeToMinutes(sB.start);
              const endB = timeToMinutes(sB.end);

              if (startA < endB && startB < endA) {
                conflictMessage = `Overlap detected on ${label}: ${selectedLocation.name} (${sA.start}–${sA.end}) overlaps with ${otherLoc.name} (${sB.start}–${sB.end}). A team member cannot be at two different locations at the same time.`;
                break;
              }
            }
            if (conflictMessage) break;
          }
          if (conflictMessage) break;
        }
      } catch {}
      if (conflictMessage) break;
    }

    if (conflictMessage) {
      toast.error(conflictMessage);
      return;
    }

    // Save to storage
    try {
      localStorage.setItem(
        `mantra_user_loc_slots_${effectiveUserId}_${effectiveLocationId}_${activeOrganization.id}`,
        JSON.stringify(weekSlots)
      );

      // Also keep legacy member location schedule sync so drawer picks it up
      const schedKey = `mantra_member_loc_schedules_${effectiveUserId}_${activeOrganization.id}`;
      let legacyMap: Record<string, any> = {};
      try {
        const existing = localStorage.getItem(schedKey);
        if (existing) legacyMap = JSON.parse(existing);
      } catch {}

      const convertedWorkingHours: any = {};
      WEEKDAYS.forEach(({ key }) => {
        const d = weekSlots[key];
        const s = d?.slots?.[0];
        convertedWorkingHours[key] = {
          enabled: d?.enabled && d.slots.length > 0,
          start: s?.start || "09:00",
          end: s?.end || "17:00",
        };
      });

      legacyMap[effectiveLocationId] = {
        locationId: effectiveLocationId,
        locationName: selectedLocation.name,
        isAvailableAtLocation: Object.values(convertedWorkingHours).some((x: any) => x.enabled),
        workingHours: convertedWorkingHours,
      };
      localStorage.setItem(schedKey, JSON.stringify(legacyMap));

      toast.success(`Availability saved for ${selectedUser.name} at ${selectedLocation.name}`);
    } catch (e) {
      console.error(e);
      toast.error("Failed to save availability");
    }
  };

  // Add Day Off from inline section
  const handleSaveDayOff = () => {
    if (!draftStartDate) {
      toast.error("Please select a start date");
      return;
    }
    const dateLabel =
      draftStartDate === draftEndDate
        ? draftStartDate
        : `${draftStartDate} to ${draftEndDate}`;

    if (daysOff.some((d) => d.date === dateLabel)) {
      toast.error("This date or range is already marked as a day off");
      return;
    }

    let durationStr: "All Day" | "Morning (Until 1 PM)" | "Afternoon (After 1 PM)" = "All Day";
    if (draftStartTime === "00:00" && draftEndTime === "23:59") {
      durationStr = "All Day";
    } else {
      durationStr = draftStartTime < "13:00" && draftEndTime <= "13:00" ? "Morning (Until 1 PM)" : "Afternoon (After 1 PM)";
    }

    const fullReason = [
      draftReason.trim(),
      draftRepeatYearly ? "(Repeats yearly)" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const newDay: TeamMemberDayOff = {
      id: `do-${Date.now()}`,
      date: dateLabel,
      duration: durationStr,
      reason: fullReason || undefined,
    };

    const updated = [...daysOff, newDay].sort((a, b) => a.date.localeCompare(b.date));
    setDaysOff(updated);
    try {
      localStorage.setItem(daysOffKey, JSON.stringify(updated));
    } catch {}

    // Reset and remove the inline section
    resetDayOffDraft();
    setShowAddDayOffInline(false);
    toast.success(`Day off added for ${selectedUser.name} (applies across all locations)`);
  };

  // Remove Day Off
  const handleRemoveDayOff = (id: string | number) => {
    const updated = daysOff.filter((d) => d.id !== id);
    setDaysOff(updated);
    try {
      localStorage.setItem(daysOffKey, JSON.stringify(updated));
    } catch {}
    toast.success("Day off removed");
  };

  return (
    <div className="space-y-6">
      {/* 1. Target User & Location Bar with integrated Manage Slots & Days Off */}
      <TargetUserLocationBar
        selectedUserId={effectiveUserId}
        onSelectUser={handleUserSelect}
        selectedLocationId={effectiveLocationId}
        onSelectLocation={handleLocationSelect}
        activeTab={effectiveActiveTab}
        onTabChange={(t) => (onTabChange ? onTabChange(t) : setInternalActiveTab(t))}
      />

      {/* ==================================================================== */}
      {/* TAB 1: MANAGE SLOTS                                                  */}
      {/* ==================================================================== */}
      {effectiveActiveTab === "slots" && (
        <div className="space-y-5">
          {/* 7-Day Availability List (Days View) */}
          <div className="bg-surface rounded-2xl border border-line/80 shadow-xs divide-y divide-line-subtle overflow-hidden">
            {WEEKDAYS.map(({ key, label }) => {
              const day = weekSlots[key] || { enabled: false, slots: [] };
              const hasSlots = day.enabled && day.slots.length > 0;
              const locDay = selectedLocation?.workingHours?.[key];
              const isLocClosed = locDay && !locDay.enabled;

              return (
                <div
                  key={key}
                  className={`flex flex-col lg:flex-row lg:items-center p-3.5 sm:px-4 gap-4 transition-colors ${
                    hasSlots ? "bg-surface hover:bg-surface-subtle/40" : "bg-surface-subtle/30 hover:bg-surface-subtle/60"
                  }`}
                >
                  {/* Left Column: Day Checkbox, Day Label & Location Operating Hours */}
                  <div className="w-44 shrink-0">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        id={`toggle-${key}`}
                        checked={hasSlots}
                        disabled={isLocClosed}
                        onChange={(e) => handleToggleDayEnabled(key, e.target.checked)}
                        className={`w-4 h-4 rounded border-line-strong text-primary focus:ring-primary/20 ${
                          isLocClosed ? "opacity-30 cursor-not-allowed" : "cursor-pointer"
                        }`}
                      />
                      <label
                        htmlFor={`toggle-${key}`}
                        className={`text-sm font-bold select-none ${
                          isLocClosed ? "text-fg-subtle cursor-not-allowed" : "text-fg-soft cursor-pointer"
                        }`}
                        style={{ fontFamily: "DM Sans, sans-serif" }}
                      >
                        {label}
                      </label>
                    </div>
                    <div className="ml-6.5 mt-0.5">
                      {isLocClosed ? (
                        <span className="inline-block text-[10px] font-semibold text-warning-fg-600 bg-warning-50 px-1.5 py-0.5 rounded border border-warning-200/60">
                          Location Closed
                        </span>
                      ) : locDay ? (
                        <span className="text-[11px] text-fg-subtle font-medium">
                          Open {locDay.start}–{locDay.end}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Middle Column: In front of the day, show slots (2 in a row allowed) */}
                  <div className="flex-1 min-w-0">
                    {!hasSlots ? (
                      <span className="text-xs font-medium text-fg-subtle italic">
                        Unavailable
                      </span>
                    ) : (
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                        {day.slots.map((slot, slotIdx) => (
                          <div
                            key={slotIdx}
                            className="flex items-center gap-2.5 p-2 rounded-xl bg-surface-subtle/70 border border-line/70 shadow-2xs"
                          >
                            {/* Start Time with Subtext */}
                            <div className="flex flex-col gap-1">
                              <span
                                className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider pl-0.5"
                                style={{ fontFamily: "Outfit, sans-serif" }}
                              >
                                Start Time
                              </span>
                              <ClockTimePicker
                                value={slot.start}
                                onChange={(newTime) => handleUpdateSlot(key, slotIdx, "start", newTime)}
                              />
                            </div>

                            <span className="text-xs text-fg-subtle font-medium mt-4">–</span>

                            {/* End Time with Subtext */}
                            <div className="flex flex-col gap-1">
                              <span
                                className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider pl-0.5"
                                style={{ fontFamily: "Outfit, sans-serif" }}
                              >
                                End Time
                              </span>
                              <ClockTimePicker
                                value={slot.end}
                                onChange={(newTime) => handleUpdateSlot(key, slotIdx, "end", newTime)}
                              />
                            </div>

                            {/* Remove Slot */}
                            <button
                              type="button"
                              onClick={() => handleRemoveSlot(key, slotIdx)}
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

                  {/* Right Corner: Add Slot Button */}
                  <div className="shrink-0 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => handleAddSlot(key)}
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

          {/* Bottom Save Action */}
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleSaveAvailability}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-brand hover:bg-primary-800-alt2 text-fg-on-emphasis font-semibold text-xs transition-all shadow-xs cursor-pointer active:scale-98"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <Check className="w-4 h-4" />
              Save Availability
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: DAYS OFF (Common across all locations)                         */}
      {/* ==================================================================== */}
      {effectiveActiveTab === "days-off" && (
        <div className="bg-surface rounded-3xl border border-line/80 shadow-xs p-6 space-y-6">
          {/* Scheduled Days Off Section */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-5 h-5 text-link-alt3 flex items-center justify-center shrink-0 mt-0.5">
                  <Calendar className="w-4 h-4 text-link-alt3" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Scheduled Days Off
                  </h4>
                  <p className="text-xs text-fg-subtle mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                    Block out entire days where no appointments can be booked
                  </p>
                </div>
              </div>

              {!showAddDayOffInline && (
                <button
                  type="button"
                  onClick={() => setShowAddDayOffInline(true)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#1A73E8] hover:bg-primary-700 text-fg-on-emphasis rounded-full text-xs font-semibold transition-all cursor-pointer shadow-2xs self-start sm:self-auto"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Day Off
                </button>
              )}
            </div>

            {/* Divider Line directly under header */}
            <div className="border-b border-line-subtle" />

            {/* INLINE NEW DAY OFF SECTION */}
            {showAddDayOffInline && (
              <div className="p-5 rounded-2xl border border-line bg-surface-subtle-alt shadow-2xs space-y-4 animate-in fade-in duration-200">
                <h5 className="text-xs font-bold text-link-alt3" style={{ fontFamily: "DM Sans, sans-serif" }}>
                  New Day Off
                </h5>

                {/* Dates and Times Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                  {/* Start Date */}
                  <div>
                    <label className="text-[11px] text-fg-muted font-medium block mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={draftStartDate}
                      onChange={(e) => setDraftStartDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-surface border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-primary text-fg-soft"
                    />
                  </div>

                  {/* Start Time */}
                  <div>
                    <label className="text-[11px] text-fg-muted font-medium block mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Time
                    </label>
                    <input
                      type="time"
                      value={draftStartTime}
                      onChange={(e) => setDraftStartTime(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-surface border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-primary text-fg-soft"
                    />
                  </div>

                  {/* End Date */}
                  <div>
                    <label className="text-[11px] text-fg-muted font-medium block mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                      End Date
                    </label>
                    <input
                      type="date"
                      value={draftEndDate}
                      onChange={(e) => setDraftEndDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-surface border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-primary text-fg-soft"
                    />
                  </div>

                  {/* End Time */}
                  <div>
                    <label className="text-[11px] text-fg-muted font-medium block mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Time
                    </label>
                    <input
                      type="time"
                      value={draftEndTime}
                      onChange={(e) => setDraftEndTime(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-surface border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-primary text-fg-soft"
                    />
                  </div>
                </div>

                {/* Reason (Optional) - Full Width rounded input */}
                <div>
                  <label className="text-[11px] text-fg-muted font-medium block mb-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                    Reason (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Vacation, Public Holiday"
                    value={draftReason}
                    onChange={(e) => setDraftReason(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs bg-surface border border-line rounded-full focus:outline-none focus:ring-2 focus:ring-primary text-fg-soft placeholder:text-fg-subtle"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  />
                </div>

                {/* Repeat Yearly Checkbox */}
                <div className="flex items-center gap-2 pt-0.5">
                  <input
                    type="checkbox"
                    id="repeat-yearly"
                    checked={draftRepeatYearly}
                    onChange={(e) => setDraftRepeatYearly(e.target.checked)}
                    className="w-4 h-4 rounded border-line-strong text-primary focus:ring-primary cursor-pointer"
                  />
                  <label
                    htmlFor="repeat-yearly"
                    className="text-xs text-fg-tertiary select-none cursor-pointer"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Repeat yearly
                  </label>
                </div>

                {/* Actions: Cancel & Save Day Off */}
                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      resetDayOffDraft();
                      setShowAddDayOffInline(false);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-fg-tertiary hover:text-fg border border-line rounded-full hover:bg-surface-subtle transition-colors cursor-pointer bg-surface"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveDayOff}
                    className="px-5 py-2 text-xs font-semibold text-fg-on-emphasis bg-[#1A73E8] hover:bg-primary-700 rounded-full shadow-xs transition-colors cursor-pointer"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Save Day Off
                  </button>
                </div>
              </div>
            )}

            {/* Days Off Content: Empty state or Cards matching screenshot */}
            {daysOff.length === 0 ? (
              <div className="text-center py-16 border border-dashed border-line rounded-2xl bg-surface-subtle/50">
                <div className="w-12 h-12 rounded-2xl bg-surface border border-line flex items-center justify-center mx-auto mb-3 shadow-2xs text-fg-subtle">
                  <CalendarOff className="w-6 h-6" />
                </div>
                <h5 className="text-sm font-bold text-fg-soft">
                  No days off scheduled
                </h5>
                <p className="text-xs text-fg-subtle mt-1 max-w-sm mx-auto" style={{ fontFamily: "Outfit, sans-serif" }}>
                  You haven&apos;t set any days off. You are available during your regular slot hours.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {daysOff.map((d) => (
                  <div
                    key={d.id}
                    className="group relative bg-surface-subtle-alt2 hover:bg-surface-muted/80 rounded-2xl px-5 py-4 w-fit min-w-[280px] max-w-[340px] transition-all flex items-start justify-between gap-3 cursor-default"
                  >
                    <div>
                      <div className="text-xs font-semibold text-fg-soft" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        {formatDisplayDayOff(d.date)}
                      </div>
                      <div className="text-[11px] text-fg-subtle mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>
                        {d.reason || "No reason specified"}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveDayOff(d.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-fg-subtle hover:text-accent-rose-fg-600 hover:bg-accent-rose-50 rounded-lg transition-all cursor-pointer shrink-0 ml-2"
                      title="Remove Day Off"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
