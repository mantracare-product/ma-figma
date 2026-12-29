import React, { useState, useEffect } from "react";
import {
  MapPin,
  Clock,
  Calendar,
  Plus,
  Trash2,
  ChevronDown,
  X,
  Building2,
  Info,
  Lock,
  Video,
  Check,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Tooltip } from "../ui/Tooltip";
import { toast } from "sonner";
import { useOrganization } from "../../context/OrganizationContext";
import { WeeklyAvailability } from "../../pages/Settings";
import { createDefaultAvailability } from "../../pages/settings-constants";

export interface LocationDayOff {
  id: string;
  date: string; // YYYY-MM-DD
  label?: string;
}

export interface OrganizationLocationItem {
  id: string;
  name: string;
  type?: "physical" | "online";
  address: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  isPrimary: boolean;
  workingHours: WeeklyAvailability;
  daysOff?: LocationDayOff[];
}

const DAYS_OF_WEEK: Array<{ key: keyof WeeklyAvailability; label: string; short: string }> = [
  { key: "monday", label: "Monday", short: "Mon" },
  { key: "tuesday", label: "Tuesday", short: "Tue" },
  { key: "wednesday", label: "Wednesday", short: "Wed" },
  { key: "thursday", label: "Thursday", short: "Thu" },
  { key: "friday", label: "Friday", short: "Fri" },
  { key: "saturday", label: "Saturday", short: "Sat" },
  { key: "sunday", label: "Sunday", short: "Sun" },
];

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
const isIndiaCountry = (c?: string) => /^(india|in)$/i.test((c ?? "").trim());

interface OrganizationLocationsSectionProps {
  isEditing?: boolean;
  organizationId?: string;
}

export default function OrganizationLocationsSection({ isEditing = false, organizationId }: OrganizationLocationsSectionProps) {
  const { activeOrganization, updateOrganization, organizations } = useOrganization();
  const currentOrg = organizationId ? (organizations.find(o => o.id === organizationId) || activeOrganization) : activeOrganization;
  const storageKey = `mantra_org_locations_${currentOrg.id}`;

  const defaultOrgCountry = isIndiaCountry(currentOrg.country) || currentOrg.id === "demo" ? "India" : currentOrg.country || "India";

  const [locations, setLocations] = useState<OrganizationLocationItem[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const isDemoLegacyUS =
            currentOrg.id === "demo" &&
            parsed.some((l: any) => /california|new york/i.test(String(l?.name || ""))) &&
            !parsed.some((l: any) => /delhi|mumbai|bengaluru|bangalore/i.test(String(l?.name || "")));
          if (!isDemoLegacyUS) {
            return parsed.map((l: any) => {
              const inferredIndia = isIndiaCountry(l.country) || isIndianStateName(l.state) || defaultOrgCountry === "India";
              return {
                id: l.id || `loc-${Math.random()}`,
                name: l.name || "Location",
                type: l.type || (l.name?.toLowerCase().includes("online") ? "online" : "physical"),
                address: l.address || "",
                city: l.city || "",
                state: l.state || "",
                zip: l.zip || "",
                country: inferredIndia ? "India" : l.country || defaultOrgCountry,
                isPrimary: !!l.isPrimary,
                workingHours: l.workingHours || createDefaultAvailability(),
                daysOff: l.daysOff || [
                  { id: `do-1`, date: "2026-12-25", label: "Christmas Day" },
                  { id: `do-2`, date: "2027-01-01", label: "New Year's Day" },
                ],
              };
            });
          }
        }
      }
    } catch (e) {
      console.error("Failed to parse locations from localStorage", e);
    }

    const orgLocs =
      currentOrg.id === "demo"
        ? ["New Delhi", "Mumbai", "Bengaluru"]
        : activeOrganization.locations && activeOrganization.locations.length > 0
        ? [...activeOrganization.locations]
        : [activeOrganization.location || "New Delhi"];

    if (!orgLocs.some((l) => l.toLowerCase() === "online" || l.toLowerCase().includes("virtual"))) {
      orgLocs.push("Online");
    }

    const defaultCityStateZip = (locName: string, idx: number) => {
      const lower = locName.toLowerCase();
      if (lower.includes("delhi")) return { city: "New Delhi", state: "Delhi", zip: "110001", address: "Connaught Place, Block B, New Delhi" };
      if (lower.includes("mumbai")) return { city: "Mumbai", state: "Maharashtra", zip: "400001", address: "Nariman Point, Marine Drive, Mumbai" };
      if (lower.includes("bengaluru") || lower.includes("bangalore")) return { city: "Bengaluru", state: "Karnataka", zip: "560001", address: "MG Road, Indiranagar, Bengaluru" };
      if (defaultOrgCountry === "India") return { city: "New Delhi", state: "Delhi", zip: "110001", address: `${locName} Clinic` };
      return {
        city: idx === 0 ? "San Francisco" : "New York",
        state: idx === 0 ? "CA" : "NY",
        zip: idx === 0 ? "94102" : "10017",
        address: idx === 0 ? "123 Healthcare Ave, Suite 100" : "450 Lexington Ave, Suite 240",
      };
    };

    return orgLocs.map((locName, idx) => {
      const isOnline = locName.toLowerCase() === "online" || locName.toLowerCase().includes("virtual");
      const geo = defaultCityStateZip(locName, idx);
      return {
        id: `loc-${idx + 1}-${Date.now()}`,
        name: isOnline
          ? "Online"
          : locName.includes("Center") || locName.includes("Clinic") || locName.includes("Branch")
          ? locName
          : `${locName} Branch`,
        type: isOnline ? ("online" as const) : ("physical" as const),
        address: isOnline ? "Virtual / Telehealth Consultation" : geo.address,
        city: isOnline ? "" : geo.city,
        state: isOnline ? "" : geo.state,
        zip: isOnline ? "" : geo.zip,
        country: defaultOrgCountry,
        isPrimary: idx === 0,
        workingHours: createDefaultAvailability(),
        daysOff: [
          { id: `do-1-${idx}`, date: "2026-12-25", label: "Christmas Day" },
          { id: `do-2-${idx}`, date: "2027-01-01", label: "New Year's Day" },
        ],
      };
    });
  });

  const [expandedLocationId, setExpandedLocationId] = useState<string | null>(null);

  // Active sub-tab inside expanded location card: "hours" | "days-off"
  const [activeLocSubTab, setActiveLocSubTab] = useState<Record<string, "hours" | "days-off">>({});

  // Inline Add Day Off State per location
  const [addingDayOffForLoc, setAddingDayOffForLoc] = useState<string | null>(null);
  const [newDayOffDate, setNewDayOffDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [newDayOffLabel, setNewDayOffLabel] = useState("");

  // Add Location Form State
  const [showAddLocationInline, setShowAddLocationInline] = useState(false);
  const [newLocationType, setNewLocationType] = useState<"physical" | "online">("physical");
  const [newLocationName, setNewLocationName] = useState("");
  const [newLocationAddress, setNewLocationAddress] = useState("");
  const [newLocationCity, setNewLocationCity] = useState("");
  const [newLocationState, setNewLocationState] = useState("");
  const [newLocationZip, setNewLocationZip] = useState("");
  const [newLocationIsPrimary, setNewLocationIsPrimary] = useState(false);
  const [newLocationWorkingHours, setNewLocationWorkingHours] = useState<WeeklyAvailability>(() =>
    createDefaultAvailability()
  );
  const [newLocationDaysOff, setNewLocationDaysOff] = useState<LocationDayOff[]>([
    { id: "do-init-1", date: "2026-12-25", label: "Christmas Day" },
    { id: "do-init-2", date: "2027-01-01", label: "New Year's Day" },
  ]);
  const [newLocationTab, setNewLocationTab] = useState<"hours" | "days-off">("hours");
  const [newLocationHoursOpen, setNewLocationHoursOpen] = useState(true);

  // Auto-sync storage whenever locations change
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(locations));
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("mantra_locations_changed"));
    } catch (e) {
      console.error("Failed to write locations to localStorage", e);
    }
  }, [locations, storageKey]);

  // Reload when switching organizations
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`mantra_org_locations_${activeOrganization.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        setLocations(parsed);
      }
    } catch (e) {
      console.error("Failed to load organization locations", e);
    }
  }, [activeOrganization.id]);

  // Toggle day in existing location
  const handleToggleDay = (locId: string, dayKey: keyof WeeklyAvailability, enabled: boolean) => {
    setLocations((prev) =>
      prev.map((loc) => {
        if (loc.id !== locId) return loc;
        return {
          ...loc,
          workingHours: {
            ...loc.workingHours,
            [dayKey]: {
              ...loc.workingHours[dayKey],
              enabled,
            },
          },
        };
      })
    );
  };

  // Change time in existing location
  const handleTimeChange = (
    locId: string,
    dayKey: keyof WeeklyAvailability,
    field: "start" | "end",
    value: string
  ) => {
    setLocations((prev) =>
      prev.map((loc) => {
        if (loc.id !== locId) return loc;
        return {
          ...loc,
          workingHours: {
            ...loc.workingHours,
            [dayKey]: {
              ...loc.workingHours[dayKey],
              [field]: value,
            },
          },
        };
      })
    );
  };

  // Toggle day in New Location form
  const handleNewLocToggleDay = (dayKey: keyof WeeklyAvailability, enabled: boolean) => {
    setNewLocationWorkingHours((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        enabled,
      },
    }));
  };

  // Change time in New Location form
  const handleNewLocTimeChange = (
    dayKey: keyof WeeklyAvailability,
    field: "start" | "end",
    value: string
  ) => {
    setNewLocationWorkingHours((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        [field]: value,
      },
    }));
  };

  // Quick preset: Apply 9am-5pm to weekdays in New Location form
  const handleNewLocApplyWeekdayHours = () => {
    const updated = { ...newLocationWorkingHours };
    (["monday", "tuesday", "wednesday", "thursday", "friday"] as Array<keyof WeeklyAvailability>).forEach((d) => {
      updated[d] = { enabled: true, start: "09:00", end: "17:00" };
    });
    setNewLocationWorkingHours(updated);
    toast.success("Applied 9:00 AM – 5:00 PM (Mon–Fri)");
  };

  // Quick preset: Apply 9am-5pm to weekdays in existing location
  const handleApplyWeekdayHours = (locId: string) => {
    setLocations((prev) =>
      prev.map((loc) => {
        if (loc.id !== locId) return loc;
        const updated = { ...loc.workingHours };
        (["monday", "tuesday", "wednesday", "thursday", "friday"] as Array<keyof WeeklyAvailability>).forEach((d) => {
          updated[d] = { enabled: true, start: "09:00", end: "17:00" };
        });
        return { ...loc, workingHours: updated };
      })
    );
    toast.success("Applied 9:00 AM – 5:00 PM (Mon–Fri)");
  };

  // Add Day Off to an existing location
  const handleAddDayOff = (locId: string) => {
    if (!newDayOffDate) {
      toast.error("Please select a date for the day off");
      return;
    }

    const loc = locations.find((l) => l.id === locId);
    if (loc?.daysOff?.some((d) => d.date === newDayOffDate)) {
      toast.error("This date is already marked as a day off");
      return;
    }

    const newDay: LocationDayOff = {
      id: `do-${Date.now()}`,
      date: newDayOffDate,
      label: newDayOffLabel.trim() || "Location Closed",
    };

    setLocations((prev) =>
      prev.map((l) => {
        if (l.id !== locId) return l;
        const updatedDaysOff = [...(l.daysOff || []), newDay].sort((a, b) => a.date.localeCompare(b.date));
        return { ...l, daysOff: updatedDaysOff };
      })
    );

    setNewDayOffLabel("");
    setAddingDayOffForLoc(null);
    toast.success(`Added day off for ${newDayOffDate}`);
  };

  // Remove Day Off from an existing location
  const handleRemoveDayOff = (locId: string, dayOffId: string) => {
    setLocations((prev) =>
      prev.map((l) => {
        if (l.id !== locId) return l;
        return { ...l, daysOff: (l.daysOff || []).filter((d) => d.id !== dayOffId) };
      })
    );
    toast.success("Day off removed");
  };

  // Create new location
  const handleCreateLocation = () => {
    const isOnline = newLocationType === "online";
    const locName = isOnline ? (newLocationName.trim() || "Online") : newLocationName.trim();

    if (!locName) {
      toast.error("Location name is required");
      return;
    }

    const fullAddress = isOnline
      ? "Virtual / Telehealth Consultation"
      : [newLocationAddress.trim(), newLocationCity.trim(), newLocationState.trim(), newLocationZip.trim()]
          .filter(Boolean)
          .join(", ") || newLocationAddress.trim() || "";

    const newLoc: OrganizationLocationItem = {
      id: `loc-${Date.now()}`,
      name: locName,
      type: newLocationType,
      address: fullAddress,
      city: newLocationCity.trim(),
      state: newLocationState.trim(),
      zip: newLocationZip.trim(),
      country: isIndianStateName(newLocationState) || defaultOrgCountry === "India" ? "India" : defaultOrgCountry,
      isPrimary: newLocationIsPrimary || locations.length === 0,
      workingHours: newLocationWorkingHours,
      daysOff: newLocationDaysOff,
    };

    let updated = [...locations, newLoc];
    if (newLocationIsPrimary) {
      updated = updated.map((l) => (l.id === newLoc.id ? l : { ...l, isPrimary: false }));
    }

    setLocations(updated);
    setExpandedLocationId(null);

    // Sync to OrganizationContext
    const locNames = updated.map((l) => l.name);
    updateOrganization(activeOrganization.id, {
      locations: locNames,
      location: updated.find((l) => l.isPrimary)?.name || locNames[0],
    });

    // Reset form
    setNewLocationName("");
    setNewLocationAddress("");
    setNewLocationCity("");
    setNewLocationState("");
    setNewLocationZip("");
    setNewLocationType("physical");
    setNewLocationIsPrimary(false);
    setNewLocationWorkingHours(createDefaultAvailability());
    setNewLocationDaysOff([
      { id: "do-init-1", date: "2026-12-25", label: "Christmas Day" },
      { id: "do-init-2", date: "2027-01-01", label: "New Year's Day" },
    ]);
    setShowAddLocationInline(false);
    toast.success(`Location "${newLoc.name}" added successfully`);
  };

  // Update field in existing location
  const handleUpdateLocationField = (
    locId: string,
    field: keyof OrganizationLocationItem,
    value: any
  ) => {
    setLocations((prev) => {
      let updated = prev.map((loc) => {
        if (loc.id !== locId) return loc;
        return { ...loc, [field]: value };
      });

      if (field === "isPrimary" && value === true) {
        updated = updated.map((loc) => ({
          ...loc,
          isPrimary: loc.id === locId,
        }));
      }

      const locNames = updated.map((l) => l.name);
      const primaryName = updated.find((l) => l.isPrimary)?.name || locNames[0];
      updateOrganization(activeOrganization.id, {
        locations: locNames,
        location: primaryName,
      });

      return updated;
    });
  };

  // Delete location
  const handleDeleteLocation = (locId: string) => {
    if (locations.length <= 1) {
      toast.error("An organization must have at least one location");
      return;
    }
    const locToDelete = locations.find((l) => l.id === locId);
    if (!locToDelete) return;

    if (!window.confirm(`Are you sure you want to delete "${locToDelete.name}"?`)) {
      return;
    }

    let updated = locations.filter((l) => l.id !== locId);
    if (locToDelete.isPrimary && updated.length > 0) {
      updated[0].isPrimary = true;
    }

    setLocations(updated);
    if (expandedLocationId === locId) {
      setExpandedLocationId(null);
    }

    const locNames = updated.map((l) => l.name);
    updateOrganization(activeOrganization.id, {
      locations: locNames,
      location: updated.find((l) => l.isPrimary)?.name || locNames[0],
    });

    toast.success(`Removed location "${locToDelete.name}"`);
  };

  return (
    <div className="bg-surface/90 rounded-[20px] p-6 border border-line/70 shadow-2xs space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
        <div className="flex items-center gap-2">
          <h3 className="font-bold text-xs uppercase tracking-wider font-display text-fg-muted">
            ORGANIZATION LOCATIONS
          </h3>
          <Tooltip text="Manage physical clinic addresses or Online / Virtual location with availability hours and days off for each.">
            <Info className="w-3.5 h-3.5 text-fg-subtle hover:text-fg-tertiary transition-colors cursor-pointer" />
          </Tooltip>
          <span
            className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-primary-50 text-primary-fg-700 border border-primary-100"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {locations.length} {locations.length === 1 ? "Location" : "Locations"}
          </span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setShowAddLocationInline(true);
            setNewLocationType("physical");
            setNewLocationWorkingHours(createDefaultAvailability());
          }}
          className="flex items-center gap-1.5 font-semibold border-primary/30 text-primary hover:bg-primary/5 cursor-pointer text-xs"
        >
          <Plus className="w-4 h-4" />
          Add Location
        </Button>
      </div>

      {/* Add New Location Form (Inline) */}
      {showAddLocationInline && (
        <div className="border border-primary-200 rounded-2xl p-5 bg-primary-50/20 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-line/60">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary-100 flex items-center justify-center text-primary">
                <Plus className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                Add New Location
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setShowAddLocationInline(false)}
              className="p-1 text-fg-subtle hover:text-fg-secondary rounded-lg hover:bg-surface-muted transition-colors cursor-pointer"
              title="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3.5">
            {/* Location Type Selector */}
            <div>
              <label className="text-xs font-semibold text-fg-secondary mb-1.5 block">
                Location Type
              </label>
              <div className="relative max-w-md">
                <select
                  value={newLocationType}
                  onChange={(e) => {
                    const val = e.target.value as "physical" | "online";
                    setNewLocationType(val);
                    if (val === "online" && !newLocationName) setNewLocationName("Online");
                    if (val === "physical" && newLocationName === "Online") setNewLocationName("");
                  }}
                  className="w-full text-xs font-semibold text-fg-soft bg-surface border border-line rounded-xl px-3.5 py-2.5 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 appearance-none cursor-pointer pr-9 shadow-2xs"
                >
                  <option value="physical">Physical Clinic</option>
                  <option value="online">Online / Virtual</option>
                </select>
                <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Location Name */}
            <div>
              <label className="text-xs font-semibold text-fg-secondary mb-1 block">
                Location Name *
              </label>
              <Input
                placeholder={newLocationType === "online" ? "e.g. Online" : "e.g. California Branch"}
                value={newLocationName}
                onChange={(e) => setNewLocationName(e.target.value)}
                className="w-full text-xs bg-surface"
                autoFocus
              />
            </div>

            {/* Address fields (Only for physical location) */}
            {newLocationType === "physical" && (
              <div className="p-3.5 rounded-xl border border-line bg-surface space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-fg-soft flex items-center gap-1.5" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    <MapPin className="w-3.5 h-3.5 text-primary" />
                    Address
                  </span>
                  <span className="text-[11px] text-fg-muted flex items-center gap-1 bg-surface-subtle px-2 py-0.5 rounded-md border border-line">
                    <Lock className="w-3 h-3 text-fg-subtle" />
                    Country: <strong>{isIndianStateName(newLocationState) || defaultOrgCountry === "India" ? "India" : defaultOrgCountry}</strong>
                  </span>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-fg-tertiary block mb-1">Street Address</label>
                  <Input
                    placeholder="e.g. 789 Medical Center Blvd, Suite 200"
                    value={newLocationAddress}
                    onChange={(e) => setNewLocationAddress(e.target.value)}
                    className="w-full text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-fg-tertiary block mb-1">State</label>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:border-line-strong text-xs text-fg font-medium flex items-center justify-between gap-2 outline-none focus:border-primary cursor-pointer"
                        >
                          <span className={newLocationState ? "truncate" : "text-fg-subtle truncate"}>
                            {newLocationState || "Select state..."}
                          </span>
                          <ChevronDown className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56 max-h-64 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[200]">
                        {INDIA_STATES.map((st) => (
                          <DropdownMenuItem
                            key={st}
                            onClick={() => {
                              setNewLocationState(st);
                              const cities = INDIA_STATE_CITIES[st] || [];
                              setNewLocationCity(cities[0] || "");
                            }}
                            className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                              newLocationState === st ? "bg-primary-50 text-primary-fg-700 font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                            }`}
                          >
                            <span className="truncate">{st}</span>
                            {newLocationState === st && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-fg-tertiary block mb-1">City</label>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          disabled={!newLocationState}
                          className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:border-line-strong text-xs text-fg font-medium flex items-center justify-between gap-2 outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                        >
                          <span className={newLocationCity ? "truncate" : "text-fg-subtle truncate"}>
                            {newLocationCity || (newLocationState ? "Select city..." : "Select state first")}
                          </span>
                          <ChevronDown className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56 max-h-64 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[200]">
                        {(INDIA_STATE_CITIES[newLocationState] || []).map((c) => (
                          <DropdownMenuItem
                            key={c}
                            onClick={() => setNewLocationCity(c)}
                            className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                              newLocationCity === c ? "bg-primary-50 text-primary-fg-700 font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                            }`}
                          >
                            <span className="truncate">{c}</span>
                            {newLocationCity === c && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-fg-tertiary block mb-1">ZIP / PIN Code</label>
                    <input
                      type="text"
                      placeholder="e.g. 110001"
                      value={newLocationZip}
                      onChange={(e) => setNewLocationZip(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 1: WORKING HOURS (Separate, not toggle) */}
            <div className="border border-line rounded-xl overflow-hidden bg-surface">
              <div className="flex items-center justify-between p-3 border-b border-line-subtle bg-surface-subtle-alt">
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-primary-fg-600" />
                  <span className="text-xs font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Working Hours
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleNewLocApplyWeekdayHours}
                  className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
                >
                  Set Mon–Fri (9 AM – 5 PM)
                </button>
              </div>

              <div className="p-3 bg-surface space-y-1.5">
                {DAYS_OF_WEEK.map(({ key, label }) => {
                  const sched = newLocationWorkingHours[key];
                  return (
                    <div
                      key={key}
                      className={`p-2 rounded-lg border flex items-center justify-between gap-2 text-xs transition-all ${
                        sched.enabled
                          ? "bg-surface border-line"
                          : "bg-surface-subtle border-line/50 opacity-60"
                      }`}
                    >
                      <label className="flex items-center gap-2 min-w-[100px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sched.enabled}
                          onChange={(e) => handleNewLocToggleDay(key, e.target.checked)}
                          className="w-3.5 h-3.5 text-primary rounded border-line-strong focus:ring-primary/20 cursor-pointer"
                        />
                        <span className={`font-semibold ${sched.enabled ? "text-fg" : "text-fg-muted"}`}>
                          {label}
                        </span>
                      </label>

                      {sched.enabled ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="time"
                            value={sched.start}
                            onChange={(e) => handleNewLocTimeChange(key, "start", e.target.value)}
                            className="px-1.5 py-0.5 text-xs bg-surface border border-line rounded focus:outline-none focus:ring-1 focus:ring-primary font-medium text-fg"
                          />
                          <span className="text-fg-subtle text-[11px]">to</span>
                          <input
                            type="time"
                            value={sched.end}
                            onChange={(e) => handleNewLocTimeChange(key, "end", e.target.value)}
                            className="px-1.5 py-0.5 text-xs bg-surface border border-line rounded focus:outline-none focus:ring-1 focus:ring-primary font-medium text-fg"
                          />
                        </div>
                      ) : (
                        <span className="text-[11px] text-fg-subtle italic">Closed</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* SECTION 2: DAYS OFF (Separate, not toggle) */}
            <div className="border border-line rounded-xl overflow-hidden bg-surface">
              <div className="flex items-center justify-between p-3 border-b border-line-subtle bg-surface-subtle-alt">
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-accent-rose-fg-500" />
                  <span className="text-xs font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Days Off ({newLocationDaysOff.length})
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const today = new Date().toISOString().split("T")[0];
                    setNewLocationDaysOff((prev) => [
                      ...prev,
                      { id: `do-${Date.now()}`, date: today, label: "Day Off" },
                    ]);
                  }}
                  className="flex items-center gap-1 text-[11px] text-primary hover:underline font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Day Off
                </button>
              </div>

              <div className="p-3 bg-surface space-y-2">
                {newLocationDaysOff.length === 0 ? (
                  <div className="text-xs text-fg-subtle py-2 text-center">No days off configured for this location</div>
                ) : (
                  newLocationDaysOff.map((d) => (
                    <div key={d.id} className="p-2 rounded-lg border border-line bg-surface-subtle/50 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 flex-1 mr-2">
                        <Calendar className="w-3.5 h-3.5 text-accent-rose-fg-500 shrink-0" />
                        <input
                          type="date"
                          value={d.date}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewLocationDaysOff((prev) => prev.map((x) => (x.id === d.id ? { ...x, date: val } : x)));
                          }}
                          className="px-2 py-0.5 bg-surface border border-line rounded text-xs font-medium"
                        />
                        <input
                          type="text"
                          placeholder="e.g. Holiday / Maintenance"
                          value={d.label || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewLocationDaysOff((prev) => prev.map((x) => (x.id === d.id ? { ...x, label: val } : x)));
                          }}
                          className="flex-1 px-2 py-0.5 bg-surface border border-line rounded text-xs font-medium"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setNewLocationDaysOff((prev) => prev.filter((x) => x.id !== d.id))}
                        className="text-fg-subtle hover:text-accent-rose-fg-600 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-2 flex items-center justify-between border-t border-line/60">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newLocationIsPrimary}
                  onChange={(e) => setNewLocationIsPrimary(e.target.checked)}
                  className="w-3.5 h-3.5 text-primary rounded border-line-strong focus:ring-primary"
                />
                <span className="text-xs font-medium text-fg-secondary">Set as Primary Location</span>
              </label>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowAddLocationInline(false)}
                  className="text-xs h-8 px-3"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={handleCreateLocation}
                  className="text-xs h-8 px-3"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Save Location
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Locations List */}
      <div className="space-y-3">
        {locations.map((loc) => {
          const isExpanded = expandedLocationId === loc.id;
          const isLocOnline = loc.type === "online" || loc.name.toLowerCase() === "online";
          const locDaysOff = loc.daysOff || [];

          return (
            <div
              key={loc.id}
              className="border border-line rounded-2xl overflow-hidden bg-surface shadow-2xs transition-all"
            >
              {/* Clean Minimal Location Header Row */}
              <div
                onClick={() => setExpandedLocationId(isExpanded ? null : loc.id)}
                className="p-4 flex items-center justify-between gap-3 bg-surface hover:bg-surface-subtle/70 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isLocOnline
                        ? "bg-primary-50 border border-primary-100 text-primary-fg-600"
                        : "bg-surface-muted border border-line text-fg-secondary"
                    }`}
                  >
                    {isLocOnline ? <Video className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
                  </div>

                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="text-sm font-bold text-fg truncate"
                      style={{ fontFamily: "DM Sans, sans-serif" }}
                    >
                      {loc.name}
                    </span>

                    {isLocOnline ? (
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-primary-50 text-primary-fg-700 border border-primary-100">
                        Online
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-surface-muted text-fg-tertiary border border-line">
                        Physical
                      </span>
                    )}

                    {loc.isPrimary && (
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-primary-100 text-primary-fg-800">
                        Primary
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Side Actions */}
                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {locations.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteLocation(loc.id)}
                      className="p-1.5 text-fg-subtle hover:text-accent-rose-fg-600 hover:bg-accent-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="Delete Location"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedLocationId(isExpanded ? null : loc.id)}
                    className="p-1.5 text-fg-subtle hover:text-fg-secondary rounded-lg transition-colors cursor-pointer"
                    title={isExpanded ? "Collapse" : "Edit"}
                  >
                    <ChevronDown
                      className={`w-4 h-4 text-fg-subtle transition-transform duration-200 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Clean Expanded Content */}
              {isExpanded && (
                <div className="border-t border-line-subtle bg-surface-subtle-alt p-4 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Location Name */}
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted block mb-1">
                        Location Name
                      </label>
                      <Input
                        value={loc.name}
                        onChange={(e) => handleUpdateLocationField(loc.id, "name", e.target.value)}
                        placeholder={isLocOnline ? "Online" : "e.g. California Branch"}
                        className="w-full text-xs bg-surface"
                      />
                    </div>

                    {/* Location Type */}
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted block mb-1">
                        Location Type
                      </label>
                      <div className="relative">
                        <select
                          value={loc.type || "physical"}
                          onChange={(e) => handleUpdateLocationField(loc.id, "type", e.target.value)}
                          className="w-full text-xs font-semibold text-fg-soft bg-surface border border-line rounded-xl px-3 py-2 outline-none focus:border-primary-500 appearance-none cursor-pointer pr-8 shadow-2xs"
                        >
                          <option value="physical">Physical Clinic</option>
                          <option value="online">Online / Virtual</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-fg-subtle absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Physical Address Section — Only when not Online */}
                  {!isLocOnline ? (
                    <div className="p-3.5 rounded-xl border border-line bg-surface space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-fg-soft flex items-center gap-1.5" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          <MapPin className="w-3.5 h-3.5 text-primary" />
                          Address
                        </span>
                        <span className="text-[11px] text-fg-muted flex items-center gap-1 bg-surface-subtle px-2 py-0.5 rounded-md border border-line">
                          <Lock className="w-3 h-3 text-fg-subtle" />
                          Country: <strong>{loc.country || defaultOrgCountry}</strong>
                        </span>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-fg-tertiary block mb-1">Street Address</label>
                        <Input
                          value={loc.address}
                          onChange={(e) => handleUpdateLocationField(loc.id, "address", e.target.value)}
                          placeholder="e.g. 123 Healthcare Ave, Suite 100"
                          className="w-full text-xs"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="text-[11px] font-semibold text-fg-tertiary block mb-1">State</label>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:border-line-strong text-xs text-fg font-medium flex items-center justify-between gap-2 outline-none focus:border-primary cursor-pointer"
                              >
                                <span className={loc.state ? "truncate" : "text-fg-subtle truncate"}>
                                  {loc.state || "Select state..."}
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-56 max-h-64 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[200]">
                              {INDIA_STATES.map((st) => (
                                <DropdownMenuItem
                                  key={st}
                                  onClick={() => {
                                    handleUpdateLocationField(loc.id, "state", st);
                                    const cities = INDIA_STATE_CITIES[st] || [];
                                    if (cities.length > 0 && !cities.includes(loc.city || "")) {
                                      handleUpdateLocationField(loc.id, "city", cities[0]);
                                    }
                                    if (isIndianStateName(st)) {
                                      handleUpdateLocationField(loc.id, "country", "India");
                                    }
                                  }}
                                  className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                                    loc.state === st ? "bg-primary-50 text-primary-fg-700 font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                                  }`}
                                >
                                  <span className="truncate">{st}</span>
                                  {loc.state === st && <Check className="w-3.5 h-3.5 shrink-0" />}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-fg-tertiary block mb-1">City</label>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                disabled={!loc.state}
                                className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:border-line-strong text-xs text-fg font-medium flex items-center justify-between gap-2 outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                              >
                                <span className={loc.city ? "truncate" : "text-fg-subtle truncate"}>
                                  {loc.city || (loc.state ? "Select city..." : "Select state first")}
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-56 max-h-64 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[200]">
                              {(INDIA_STATE_CITIES[loc.state || ""] || []).map((c) => (
                                <DropdownMenuItem
                                  key={c}
                                  onClick={() => handleUpdateLocationField(loc.id, "city", c)}
                                  className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                                    loc.city === c ? "bg-primary-50 text-primary-fg-700 font-semibold" : "text-fg-secondary hover:bg-surface-subtle"
                                  }`}
                                >
                                  <span className="truncate">{c}</span>
                                  {loc.city === c && <Check className="w-3.5 h-3.5 shrink-0" />}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-fg-tertiary block mb-1">ZIP / PIN Code</label>
                          <input
                            type="text"
                            value={loc.zip || ""}
                            onChange={(e) => handleUpdateLocationField(loc.id, "zip", e.target.value)}
                            placeholder="e.g. 110001"
                            className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl border border-primary-100 bg-primary-50/30 flex items-center gap-2 text-xs text-primary-fg-900">
                      <Video className="w-4 h-4 text-primary-fg-600 shrink-0" />
                      <span>Online consultation location. No physical street address required.</span>
                    </div>
                  )}

                  {/* SECTION 1: WORKING HOURS (Separate, not toggle) */}
                  <div className="border border-line rounded-xl overflow-hidden bg-surface">
                    <div className="flex items-center justify-between p-3 border-b border-line-subtle bg-surface-subtle-alt">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-primary-fg-600" />
                        <span className="text-xs font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Working Hours
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleApplyWeekdayHours(loc.id)}
                        className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
                      >
                        Set Mon–Fri (9 AM – 5 PM)
                      </button>
                    </div>

                    <div className="p-3 bg-surface space-y-1.5">
                      {DAYS_OF_WEEK.map(({ key, label }) => {
                        const sched = loc.workingHours[key];
                        return (
                          <div
                            key={key}
                            className={`p-2 rounded-lg border flex items-center justify-between gap-2 text-xs transition-all ${
                              sched.enabled
                                ? "bg-surface border-line"
                                : "bg-surface-subtle border-line/50 opacity-60"
                            }`}
                          >
                            <label className="flex items-center gap-2 min-w-[100px] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={sched.enabled}
                                onChange={(e) => handleToggleDay(loc.id, key, e.target.checked)}
                                className="w-3.5 h-3.5 text-primary rounded border-line-strong focus:ring-primary/20 cursor-pointer"
                              />
                              <span className={`font-semibold ${sched.enabled ? "text-fg" : "text-fg-muted"}`}>
                                {label}
                              </span>
                            </label>

                            {sched.enabled ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="time"
                                  value={sched.start}
                                  onChange={(e) => handleTimeChange(loc.id, key, "start", e.target.value)}
                                  className="px-1.5 py-0.5 text-xs bg-surface border border-line rounded focus:outline-none focus:ring-1 focus:ring-primary font-medium text-fg"
                                />
                                <span className="text-fg-subtle text-[11px]">to</span>
                                <input
                                  type="time"
                                  value={sched.end}
                                  onChange={(e) => handleTimeChange(loc.id, key, "end", e.target.value)}
                                  className="px-1.5 py-0.5 text-xs bg-surface border border-line rounded focus:outline-none focus:ring-1 focus:ring-primary font-medium text-fg"
                                />
                              </div>
                            ) : (
                              <span className="text-[11px] text-fg-subtle italic">Closed</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* SECTION 2: DAYS OFF (Separate, not toggle) */}
                  <div className="border border-line rounded-xl overflow-hidden bg-surface">
                    <div className="flex items-center justify-between p-3 border-b border-line-subtle bg-surface-subtle-alt">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-accent-rose-fg-500" />
                        <span className="text-xs font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Days Off ({locDaysOff.length})
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setAddingDayOffForLoc(loc.id);
                          setNewDayOffDate(new Date().toISOString().split("T")[0]);
                          setNewDayOffLabel("");
                        }}
                        className="flex items-center gap-1 text-[11px] text-primary hover:underline font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Day Off
                      </button>
                    </div>

                    <div className="p-3 bg-surface space-y-2">
                      {/* Inline Add Day Off Form */}
                      {addingDayOffForLoc === loc.id && (
                        <div className="p-3 rounded-xl border border-primary-200 bg-primary-50/30 space-y-2 mb-2">
                          <div className="text-xs font-bold text-fg-soft">Add Location Day Off</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="text-[10px] font-semibold text-fg-tertiary block mb-0.5">Date *</label>
                              <input
                                type="date"
                                value={newDayOffDate}
                                onChange={(e) => setNewDayOffDate(e.target.value)}
                                className="w-full px-2 py-1 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:ring-1 focus:ring-primary"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-semibold text-fg-tertiary block mb-0.5">Reason / Holiday Name</label>
                              <input
                                type="text"
                                placeholder="e.g. Christmas Day, Renovation"
                                value={newDayOffLabel}
                                onChange={(e) => setNewDayOffLabel(e.target.value)}
                                className="w-full px-2 py-1 text-xs bg-surface border border-line rounded-lg focus:outline-none focus:ring-1 focus:ring-primary"
                              />
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setAddingDayOffForLoc(null)}
                              className="h-7 px-2.5 text-xs"
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => handleAddDayOff(loc.id)}
                              className="h-7 px-2.5 text-xs"
                            >
                              Add Day Off
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* List of Days Off */}
                      <div className="space-y-1.5">
                        {locDaysOff.length === 0 ? (
                          <div className="text-xs text-fg-subtle py-3 text-center">
                            No days off scheduled for {loc.name}. Click &quot;Add Day Off&quot; above to block dates.
                          </div>
                        ) : (
                          locDaysOff.map((d) => (
                            <div
                              key={d.id}
                              className="p-2.5 rounded-xl border border-line bg-surface flex items-center justify-between text-xs hover:bg-surface-subtle transition-colors shadow-2xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-6 h-6 rounded-lg bg-accent-rose-50 border border-accent-rose-100 flex items-center justify-center text-accent-rose-fg-500 shrink-0">
                                  <Calendar className="w-3.5 h-3.5" />
                                </div>
                                <div className="truncate">
                                  <span className="font-bold text-fg mr-2">{d.date}</span>
                                  <span className="text-fg-muted font-medium">{d.label || "Closed"}</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveDayOff(loc.id, d.id)}
                                className="p-1 text-fg-subtle hover:text-accent-rose-fg-600 hover:bg-accent-rose-50 rounded-lg transition-colors cursor-pointer shrink-0 ml-2"
                                title="Remove Day Off"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Primary Location Toggle */}
                  <div className="pt-2 flex items-center justify-between border-t border-line/60">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={loc.isPrimary}
                        onChange={(e) => handleUpdateLocationField(loc.id, "isPrimary", e.target.checked)}
                        className="w-3.5 h-3.5 text-primary rounded border-line-strong focus:ring-primary"
                      />
                      <span className="text-xs font-semibold text-fg-soft">Set as Primary Location</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
