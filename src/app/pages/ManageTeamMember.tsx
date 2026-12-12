import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import { Button } from "../components/ui/Button";
import { toast } from "sonner";
import {
  Save,
  ArrowLeft,
  Calendar,
  Clock,
  CheckCircle2,
  ExternalLink,
  Plus,
  Trash2,
  User,
  Mail,
  Shield,
  CalendarClock,
  CalendarOff,
  Package,
  CheckCircle,
} from "lucide-react";
import MemberLocationScheduleTab from "../components/settings/MemberLocationScheduleTab";

interface DaySchedule {
  enabled: boolean;
  start: string;
  end: string;
}

interface WeeklyAvailability {
  monday: DaySchedule;
  tuesday: DaySchedule;
  wednesday: DaySchedule;
  thursday: DaySchedule;
  friday: DaySchedule;
  saturday: DaySchedule;
  sunday: DaySchedule;
}

export type PermissionLevel = "none" | "view" | "write" | "all";

interface ItemPermissions {
  dashboard: PermissionLevel;
  clients: PermissionLevel;
  calls: PermissionLevel;
  processes: PermissionLevel;
  numbers: PermissionLevel;
  billing: PermissionLevel;
  webhooks: PermissionLevel;
  settings: PermissionLevel;
}

interface Service {
  id: number;
  name: string;
  category: string;
  duration: number;
  price: number;
}

interface User {
  id: number | string;
  name: string;
  email: string;
  role?: string;
  department?: string;
  status: boolean;
  organizationId: string;
  permissions: ItemPermissions;
  canBookAppointments?: boolean;
  calendarConnected?: boolean;
  connectedCalendar?: "google" | "outlook" | null;
  availability?: WeeklyAvailability;
  daysOff?: string[];
  assignedServices?: number[]; // service IDs
}

export default function ManageTeamMember() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = location.state?.user as User;

  // Tab state
  const [activeTab, setActiveTab] = useState<"calendar" | "availability" | "days-off" | "services">("calendar");

  const [userFormData, setUserFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    permissions: user?.permissions || {
      dashboard: "view" as "view" | "write",
      clients: "view" as "view" | "write",
      calls: "view" as "view" | "write",
      processes: "view" as "view" | "write",
      numbers: "view" as "view" | "write",
      billing: "view" as "view" | "write",
      webhooks: "view" as "view" | "write",
      settings: "view" as "view" | "write",
    },
  });

  const [calendarConnected, setCalendarConnected] = useState(user?.calendarConnected || false);
  const [connectedCalendar, setConnectedCalendar] = useState<"google" | "outlook" | null>(
    user?.connectedCalendar || null
  );
  const [availability, setAvailability] = useState<WeeklyAvailability>(
    user?.availability || {
      monday: { enabled: true, start: "09:00", end: "17:00" },
      tuesday: { enabled: true, start: "09:00", end: "17:00" },
      wednesday: { enabled: true, start: "09:00", end: "17:00" },
      thursday: { enabled: true, start: "09:00", end: "17:00" },
      friday: { enabled: true, start: "09:00", end: "17:00" },
      saturday: { enabled: false, start: "09:00", end: "17:00" },
      sunday: { enabled: false, start: "09:00", end: "17:00" },
    }
  );
  const [daysOff, setDaysOff] = useState<string[]>(user?.daysOff || []);
  const [newDayOff, setNewDayOff] = useState("");

  // Services state
  const [assignedServices, setAssignedServices] = useState<number[]>(user?.assignedServices || []);

  // Mock services data (in a real app, this would come from a context or API)
  const availableServices: Service[] = [
    { id: 1, name: "Initial Consultation", category: "Consultation", duration: 60, price: 150 },
    { id: 2, name: "Follow-up Visit", category: "Consultation", duration: 30, price: 75 },
    { id: 3, name: "Dental Cleaning", category: "Dental", duration: 45, price: 120 },
    { id: 4, name: "X-Ray Imaging", category: "Diagnostic", duration: 20, price: 80 },
  ];

  useEffect(() => {
    if (!user) {
      navigate("/settings");
    }
  }, [user, navigate]);

  const handleSaveUser = () => {
    const updatedUser = {
      ...user,
      permissions: userFormData.permissions,
      calendarConnected,
      connectedCalendar,
      availability,
      daysOff,
      assignedServices,
    };

    navigate("/settings", { state: { updatedUser } });
    toast.success("User settings updated successfully");
  };

  const toggleServiceAssignment = (serviceId: number) => {
    if (assignedServices.includes(serviceId)) {
      setAssignedServices(assignedServices.filter((id) => id !== serviceId));
      toast.success("Service removed");
    } else {
      setAssignedServices([...assignedServices, serviceId]);
      toast.success("Service assigned");
    }
  };

  const setSectionPermission = (section: "core" | "operations" | "system", permission: "view" | "write") => {
    const newPermissions = { ...userFormData.permissions };

    if (section === "core") {
      newPermissions.dashboard = permission;
      newPermissions.clients = permission;
      newPermissions.calls = permission;
    } else if (section === "operations") {
      newPermissions.processes = permission;
      newPermissions.numbers = permission;
    } else if (section === "system") {
      newPermissions.billing = permission;
      newPermissions.webhooks = permission;
      newPermissions.settings = permission;
    }

    setUserFormData({ ...userFormData, permissions: newPermissions });
  };

  const getCurrentSectionPermission = (section: "core" | "operations" | "system"): "view" | "write" | "mixed" => {
    let items: (keyof ItemPermissions)[] = [];

    if (section === "core") {
      items = ["dashboard", "clients", "calls"];
    } else if (section === "operations") {
      items = ["processes", "numbers"];
    } else if (section === "system") {
      items = ["billing", "webhooks", "settings"];
    }

    const permissions = items.map((item) => userFormData.permissions[item]);
    const allWrite = permissions.every((p) => p === "write");
    const allView = permissions.every((p) => p === "view");

    if (allWrite) return "write";
    if (allView) return "view";
    return "mixed";
  };

  if (!user) return null;

  const workingDaysCount = Object.values(availability).filter((d) => d.enabled).length;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/settings")}
              className="p-2.5 hover:bg-surface rounded-full transition-all shadow-xs border border-line hover:shadow-sm cursor-pointer"
              style={{ color: "var(--fg-muted-alt2)" }}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-fg-display" style={{ fontFamily: "Outfit, sans-serif" }}>
                Manage Team Member
              </h1>
              <p className="text-sm text-muted-foreground mt-1">Configure settings for {user.name}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => navigate("/settings")}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveUser}>
              <Save className="w-4 h-4" />
              Save Changes
            </Button>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-3 gap-6">
          {/* Left Sidebar - User Info */}
          <div className="space-y-6">
            {/* User Card */}
            <div className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden">
              <div className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-6 pb-8">
                <div className="w-20 h-20 bg-surface rounded-2xl shadow-lg flex items-center justify-center mx-auto mb-4 border-4 border-line-surface">
                  <User className="w-10 h-10 text-primary" />
                </div>
                <h3 className="text-xl font-bold text-center" style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}>
                  {user.name}
                </h3>
                <p className="text-sm text-center text-muted-foreground mt-1">{user.email}</p>
              </div>
              <div className="px-6 py-5 space-y-3 bg-muted/20">
                <div className="flex items-center gap-3 text-sm">
                  <div className="w-8 h-8 bg-surface rounded-lg flex items-center justify-center shadow-sm">
                    <Mail className="w-4 h-4 text-primary" />
                  </div>
                  <span className="text-muted-foreground">Email verified</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <div className="w-8 h-8 bg-surface rounded-lg flex items-center justify-center shadow-sm">
                    <Shield className="w-4 h-4 text-primary" />
                  </div>
                  <span className="text-muted-foreground">Active member</span>
                </div>
                {calendarConnected && (
                  <div className="flex items-center gap-3 text-sm">
                    <div className="w-8 h-8 bg-accent-green-100 rounded-lg flex items-center justify-center shadow-sm">
                      <CalendarClock className="w-4 h-4 text-accent-green-fg-600" />
                    </div>
                    <span className="text-accent-green-fg-700 font-medium">Calendar connected</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Content Area */}
          <div className="col-span-2 space-y-6">
            {/* Horizontal Tab Bar */}
            <div className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden">
              <div className="flex items-center h-11 border-b-2 border-line-alt">
            <button
              onClick={() => setActiveTab("calendar")}
              className={`h-11 px-[18px] text-sm font-medium transition-colors relative ${
                activeTab === "calendar"
                  ? "text-primary-fg-600-alt font-semibold"
                  : "text-fg-muted-alt4 hover:text-fg-alt hover:bg-[rgba(0,0,0,0.03)]"
              }`}
            >
              Calendar
              {activeTab === "calendar" && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary-600-alt"></div>
              )}
            </button>
            {user?.canBookAppointments && (
              <button
                onClick={() => setActiveTab("availability")}
                className={`h-11 px-[18px] text-sm font-medium transition-colors relative ${
                  activeTab === "availability"
                    ? "text-primary-fg-600-alt font-semibold"
                    : "text-fg-muted-alt4 hover:text-fg-alt hover:bg-[rgba(0,0,0,0.03)]"
                }`}
              >
                Availability & Days Off
                {activeTab === "availability" && (
                  <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary-600-alt"></div>
                )}
              </button>
            )}
            <button
              onClick={() => setActiveTab("services")}
              className={`h-11 px-[18px] text-sm font-medium transition-colors relative ${
                activeTab === "services"
                  ? "text-primary-fg-600-alt font-semibold"
                  : "text-fg-muted-alt4 hover:text-fg-alt hover:bg-[rgba(0,0,0,0.03)]"
              }`}
            >
              Services
              {activeTab === "services" && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary-600-alt"></div>
              )}
            </button>
          </div>
        </div>

            {/* Tab Content Areas */}
            {/* TAB 1 - Calendar Connection Section */}
            {activeTab === "calendar" && (
            <div className="bg-surface rounded-2xl border border-border shadow-sm p-8">
              {/* Hero Row */}
              <div className="flex items-start gap-6 mb-8">
                <div className="w-[100px] h-[100px] bg-gradient-to-br from-primary-700-alt to-primary-500-alt rounded-2xl flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-12 h-12 text-fg-on-emphasis" />
                </div>
                <div className="flex-1">
                  <h3 className="text-[20px] font-bold text-fg-alt mb-2">Sync with your Calendar</h3>
                  <p className="text-[13px] text-fg-muted-alt4 max-w-[380px]">
                    Connect your calendar accounts to automatically sync appointments and prevent double bookings across all your platforms.
                  </p>
                </div>
              </div>

              {/* Connected Accounts */}
              <div className="mb-6">
                <h4 className="text-sm font-semibold text-fg-alt mb-3">Connected Accounts</h4>
                <div className="space-y-3">
                  {/* Google Account */}
                  <div className="flex items-center gap-4 p-[14px] border border-line-alt rounded-[10px]">
                    <div className="w-9 h-9 bg-primary-600-alt rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-fg-on-emphasis text-base font-bold">G</span>
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-fg-alt">Google</div>
                      <div className="text-xs text-fg-muted-alt4">john.smith@healthcare.com</div>
                    </div>
                    <button className="text-[13px] font-medium text-danger-fg-500-alt hover:underline">
                      Disconnect
                    </button>
                  </div>

                  {/* Outlook Account */}
                  <div className="flex items-center gap-4 p-[14px] border border-line-alt rounded-[10px]">
                    <div className="w-9 h-9 bg-[#0078D4] rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-fg-on-emphasis text-base font-bold">O</span>
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-fg-alt">Outlook</div>
                      <div className="text-xs text-fg-muted-alt4">john.smith@outlook.com</div>
                    </div>
                    <button className="text-[13px] font-medium text-danger-fg-500-alt hover:underline">
                      Disconnect
                    </button>
                  </div>
                </div>
              </div>

              {/* Divider */}
              <div className="border-t border-line-subtle-alt my-4"></div>

              {/* Connect New Account */}
              <div className="mb-6">
                <div className="text-[13px] text-fg-subtle-alt3 text-center mb-3">Connect New Account</div>
                <div className="grid grid-cols-2 gap-3">
                  {/* Microsoft Button */}
                  <button className="flex items-center gap-3 p-3 border border-line-alt rounded-[10px] bg-surface hover:bg-surface-subtle transition-colors">
                    <div className="w-5 h-5 bg-[#0078D4] rounded"></div>
                    <span className="text-sm font-medium text-fg-alt">Microsoft</span>
                  </button>

                  {/* Apple iCloud Button */}
                  <button className="flex items-center gap-3 p-3 border border-line-alt rounded-[10px] bg-surface hover:bg-surface-subtle transition-colors">
                    <div className="w-5 h-5 bg-scrim rounded-full"></div>
                    <span className="text-sm font-medium text-fg-alt">Apple iCloud</span>
                  </button>
                </div>
              </div>

              {/* Privacy Notice */}
              <div className="flex items-start gap-4 p-[14px] bg-primary-50 border border-primary-200 rounded-[10px]">
                <div className="w-8 h-8 bg-primary-50 rounded-full flex items-center justify-center flex-shrink-0">
                  <Shield className="w-4 h-4 text-primary-fg-600-alt" />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-primary-fg-700-alt mb-1">Your Privacy is Protected</div>
                  <div className="text-xs text-fg-secondary-alt2">
                    We only sync appointment availability. Your personal calendar events and data remain completely private and secure.
                  </div>
                </div>
              </div>
            </div>
            )}

            {/* TAB 2 - Availability & Days Off Section (Location-Specific) */}
            {user?.canBookAppointments && activeTab === "availability" && (
              <MemberLocationScheduleTab
                memberId={user?.id}
                memberName={user?.name}
                canBookAppointments={user?.canBookAppointments}
              />
            )}

            {/* TAB 4 - Assigned Services */}
            {activeTab === "services" && (
            <div className="bg-surface rounded-2xl border border-border shadow-sm p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
                  <Package className="w-5 h-5 text-primary-fg-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold" style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}>
                    Assigned Services
                  </h3>
                  <p className="text-xs text-muted-foreground">Select services this team member can provide</p>
                </div>
                <div className="text-sm font-semibold text-primary-fg-600">
                  {assignedServices.length} / {availableServices.length} selected
                </div>
              </div>

              <div className="space-y-3">
                {availableServices.map((service) => {
                  const isAssigned = assignedServices.includes(service.id);
                  return (
                    <div
                      key={service.id}
                      onClick={() => toggleServiceAssignment(service.id)}
                      className={`group cursor-pointer p-4 rounded-xl border-2 transition-all ${
                        isAssigned
                          ? "border-primary-400 bg-primary-50/50"
                          : "border-border bg-surface hover:border-primary-200 hover:bg-primary-50/30"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                            isAssigned
                              ? "bg-primary-600 border-primary-600"
                              : "border-border group-hover:border-primary-300"
                          }`}
                        >
                          {isAssigned && <CheckCircle className="w-4 h-4 text-fg-on-emphasis" />}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-start justify-between mb-2">
                            <div>
                              <h4 className="text-sm font-semibold" style={{ color: "var(--fg-max-alt)" }}>
                                {service.name}
                              </h4>
                              <span className="inline-block mt-1 px-2 py-0.5 bg-primary/10 text-primary rounded text-xs font-medium">
                                {service.category}
                              </span>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-bold text-primary-fg-600">${service.price}</div>
                              <div className="text-xs text-muted-foreground">{service.duration} min</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {assignedServices.length === 0 && (
                <div className="text-center py-8 border-2 border-dashed border-border rounded-xl bg-muted/20 mt-4">
                  <div className="w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Package className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">No services assigned yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Click on services above to assign them</p>
                </div>
              )}
            </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
