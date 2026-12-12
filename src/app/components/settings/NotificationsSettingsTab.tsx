import React, { useState, useEffect } from "react";
import {
  Bell,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Calendar,
  Receipt,
  PhoneCall,
  MessageCircle,
  Users,
  LayoutDashboard,
  FileText,
  GitBranch,
  BookOpen,
  Workflow,
  CheckSquare,
  Settings as SettingsIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  useNotificationSettings,
  ROLE_NOTIFICATION_MODULES,
} from "../../../lib/notificationSettingsStore";
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
  BrowserNotificationStatus,
} from "../../../lib/browserPushNotifications";

export default function NotificationsSettingsTab() {
  const { settings, modules, toggleModule, setAllModules } = useNotificationSettings();
  const [permissionStatus, setPermissionStatus] = useState<BrowserNotificationStatus>("default");
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    setPermissionStatus(getBrowserNotificationPermission());
  }, []);

  const handleRequestPush = async () => {
    setIsRequesting(true);
    const newStatus = await requestBrowserNotificationPermission();
    setPermissionStatus(newStatus);
    setIsRequesting(false);

    if (newStatus === "granted") {
      toast.success("Desktop push notifications enabled!");
      sendBrowserNotification("Notifications Active", {
        body: "MantraAssist will alert you when tasks or clinical events occur.",
      });
    } else if (newStatus === "denied") {
      toast.error("Notifications blocked by browser. Please allow in browser site settings.");
    }
  };

  const handleResetDefaults = () => {
    setAllModules(true);
    toast.success("Notification preferences reset to defaults.");
  };

  const getModuleIcon = (id: string) => {
    switch (id) {
      case "appointments":
        return <Calendar className="w-4 h-4 text-info-fg-600" />;
      case "billings":
        return <Receipt className="w-4 h-4 text-success-fg-600" />;
      case "calls":
        return <PhoneCall className="w-4 h-4 text-accent-violet-fg-600" />;
      case "chats":
        return <MessageCircle className="w-4 h-4 text-accent-teal-fg-600" />;
      case "clients":
        return <Users className="w-4 h-4 text-accent-indigo-fg-600" />;
      case "dashboard":
        return <LayoutDashboard className="w-4 h-4 text-primary-fg-600" />;
      case "documentTemplates":
        return <FileText className="w-4 h-4 text-warning-fg-600" />;
      case "integrations":
        return <GitBranch className="w-4 h-4 text-accent-rose-fg-600" />;
      case "knowledgeBase":
        return <BookOpen className="w-4 h-4 text-accent-purple-fg-600" />;
      case "processes":
        return <Workflow className="w-4 h-4 text-accent-cyan-fg-600" />;
      case "tasks":
        return <CheckSquare className="w-4 h-4 text-primary-fg-600" />;
      default:
        return <SettingsIcon className="w-4 h-4 text-fg-tertiary" />;
    }
  };

  const activeCount = modules.filter((m) => settings[m.id]).length;

  return (
    <div className="space-y-6 w-full" style={{ fontFamily: "DM Sans, sans-serif" }}>
      {/* ── Page Header Strip ── */}
      <div className="bg-surface rounded-2xl border border-line p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2
            className="text-base font-bold text-fg tracking-tight"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Notification Preferences
          </h2>
          <p className="text-xs text-fg-muted mt-0.5">
            Choose what you're notified about and where. Changes save automatically and apply to this organization.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetDefaults}
          className="px-3.5 py-1.5 rounded-xl border border-line-alt hover:bg-surface-subtle text-xs font-semibold text-fg-secondary transition-colors flex items-center gap-1.5 shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-fg-subtle" />
          <span>Reset to defaults</span>
        </button>
      </div>

      {/* ── Card 1: Browser Push Notifications ── */}
      <div className="bg-surface rounded-2xl border border-line p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-fg-tertiary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
              Browser Push Notifications
            </h3>
          </div>

          <div className="flex items-center gap-2">
            {permissionStatus === "granted" ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-success-50 text-success-fg-700 border border-success-200/80">
                <CheckCircle2 className="w-3 h-3 text-success-fg-600" />
                Push is ON
              </span>
            ) : permissionStatus === "denied" ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-accent-rose-50 text-accent-rose-fg-700 border border-accent-rose-200/80">
                <AlertCircle className="w-3 h-3 text-accent-rose-fg-600" />
                Blocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-muted text-fg-tertiary border border-line">
                Push is OFF
              </span>
            )}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-subtle/80 border border-line/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-fg-soft">
              {permissionStatus === "granted"
                ? "This browser is configured to receive desktop notifications"
                : permissionStatus === "denied"
                ? "Notifications are blocked by your browser settings"
                : "This browser: Push is off"}
            </p>
            <p className="text-[11px] text-fg-muted mt-0.5">
              {permissionStatus === "granted"
                ? "You will receive real-time notifications even when working in another tab or application."
                : permissionStatus === "denied"
                ? "Click the lock icon in your browser address bar to allow notifications for this site."
                : "Turn on browser push notifications to get alerts while MantraAssist is open in the background."}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {permissionStatus === "default" && (
              <button
                type="button"
                disabled={isRequesting}
                onClick={handleRequestPush}
                className="px-4 py-2 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis-soft text-fg-on-emphasis text-xs font-semibold transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span>{isRequesting ? "Requesting..." : "Turn on push"}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Card 2: Per-Module Notification Permissions (13 Modules) ── */}
      <div className="bg-surface rounded-2xl border border-line p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-fg-soft-alt">
              Module Notification Channels
            </h3>
            <p className="text-[11px] text-fg-muted mt-0.5">
              {activeCount} of {modules.length} modules enabled to send notifications
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setAllModules(true);
                toast.success("All module notifications enabled");
              }}
              className="font-semibold text-brand-fg hover:underline cursor-pointer"
            >
              Enable All
            </button>
            <span className="text-fg-faint">|</span>
            <button
              type="button"
              onClick={() => {
                setAllModules(false);
                toast.info("All module notifications disabled");
              }}
              className="font-semibold text-fg-muted hover:text-fg-soft hover:underline cursor-pointer"
            >
              Disable All
            </button>
          </div>
        </div>

        <div className="divide-y divide-line-subtle-alt border border-line-subtle-alt rounded-xl overflow-hidden">
          {modules.map((mod) => {
            const isEnabled = Boolean(settings[mod.id]);
            return (
              <div
                key={mod.id}
                className="p-3.5 px-4 flex items-center justify-between gap-3 bg-surface hover:bg-surface-subtle/70 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-surface-subtle border border-line/80 flex items-center justify-center shrink-0">
                    {getModuleIcon(mod.id)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-fg truncate">{mod.label}</h4>
                    <p className="text-[11px] text-fg-muted truncate">{mod.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`text-[11px] font-mono font-bold tracking-wider uppercase transition-colors ${
                      isEnabled ? "text-fg-soft-alt" : "text-fg-subtle"
                    }`}
                  >
                    {isEnabled ? "ON" : "OFF"}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isEnabled}
                    onClick={() => {
                      toggleModule(mod.id);
                      toast.success(
                        `${mod.label} notifications turned ${!isEnabled ? "ON" : "OFF"}`
                      );
                    }}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isEnabled ? "bg-emphasis-soft-alt3" : "bg-surface-stronger"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow-sm ring-0 transition duration-200 ease-in-out ${
                        isEnabled ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

