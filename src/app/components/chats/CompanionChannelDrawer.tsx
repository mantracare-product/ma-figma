import React, { useEffect, useMemo, useRef, useState } from "react";
import DrawerShell from "../ui/DrawerShell";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import portraitAvatar1 from "../../../imports/Professional South Asian Corporate Portrait.png";
import portraitAvatar2 from "../../../imports/Warm Professional Corporate Headshot.png";
import {
  Activity,
  Bot,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Headphones,
  Heart,
  HelpCircle,
  Info,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Search,
  Send,
  ShieldCheck,
  Smile,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  Users,
  X,
  Zap,
} from "lucide-react";
import { Tooltip } from "../ui/Tooltip";
import { toast } from "sonner";
import {
  CompanionChannel,
  CompanionPosition,
  DEFAULT_COMPANION_REQUIREMENTS,
} from "../../../lib/companionWidgetStore";
import { getStoredTeamMembers, TeamMember } from "../../../lib/teamStore";

interface CompanionChannelDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  channel: CompanionChannel | null;
  canDelete?: boolean;
  onSave: (channel: CompanionChannel) => void;
  onDelete?: (channelId: string) => void;
}

const DEFAULT_WIDGET_AVATARS = [portraitAvatar1, portraitAvatar2] as const;
const getDefaultWidgetAvatar = (index: number) =>
  DEFAULT_WIDGET_AVATARS[index % DEFAULT_WIDGET_AVATARS.length];

const PRESET_COLORS = [
  "#1456f0",
  "#0EA5E9",
  "#10B981",
  "#8B5CF6",
  "#F59E0B",
  "#EF4444",
  "#1E293B",
];

export const COMPANION_LAUNCHER_ICONS = [
  { id: "chat", label: "Chat Bubble", keywords: "chat bubble round", Icon: MessageCircle },
  { id: "message", label: "Message Box", keywords: "message square text", Icon: MessageSquare },
  { id: "bot", label: "AI Bot", keywords: "bot robot ai assistant", Icon: Bot },
  { id: "sparkles", label: "Smart AI", keywords: "sparkles magic ai", Icon: Sparkles },
  { id: "headset", label: "Support Desk", keywords: "headset support agent helpdesk", Icon: Headphones },
  { id: "stethoscope", label: "Clinical Care", keywords: "stethoscope medical doctor clinic", Icon: Stethoscope },
  { id: "calendar", label: "Appointments", keywords: "calendar booking schedule", Icon: Calendar },
  { id: "phone", label: "Call & Chat", keywords: "phone call contact", Icon: PhoneCall },
  { id: "help", label: "Help Center", keywords: "help question faq", Icon: HelpCircle },
  { id: "send", label: "Quick Send", keywords: "send paper plane", Icon: Send },
  { id: "smile", label: "Friendly", keywords: "smile greeting welcome", Icon: Smile },
  { id: "heart", label: "Patient Care", keywords: "heart health care", Icon: Heart },
  { id: "shield", label: "Verified Desk", keywords: "shield secure trust", Icon: ShieldCheck },
  { id: "activity", label: "Health Pulse", keywords: "pulse activity vitals", Icon: Activity },
  { id: "globe", label: "Website Web", keywords: "globe web site", Icon: Globe },
  { id: "zap", label: "Instant Reply", keywords: "zap fast instant", Icon: Zap },
] as const;

const POSITION_OPTIONS: Array<{
  id: CompanionPosition;
  label: string;
}> = [
  { id: "top-left", label: "Top Left" },
  { id: "top-center", label: "Top Center" },
  { id: "top-right", label: "Top Right" },
  { id: "bottom-left", label: "Bottom Left" },
  { id: "bottom-center", label: "Bottom Center" },
  { id: "bottom-right", label: "Bottom Right" },
];

function getChatbotInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "HD";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function InfoTip({ text }: { text: string }) {
  return (
    <Tooltip content={text} position="top">
      <span
        tabIndex={0}
        role="button"
        aria-label={text}
        className="inline-flex items-center text-fg-subtle hover:text-fg-tertiary focus:outline-none focus:text-fg-tertiary cursor-help transition-colors ml-1.5"
      >
        <Info className="w-3.5 h-3.5" />
      </span>
    </Tooltip>
  );
}

export default function CompanionChannelDrawer({
  isOpen,
  onClose,
  channel,
  canDelete = false,
  onSave,
  onDelete,
}: CompanionChannelDrawerProps) {
  const orgTeamMembers = useMemo<TeamMember[]>(() => getStoredTeamMembers(), [isOpen]);
  const [openSection, setOpenSection] = useState<number | null>(1);

  // 1. Name
  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("Online · Ready to help");
  const [isDefault, setIsDefault] = useState(false);
  const [errors, setErrors] = useState<{ name?: string }>({});

  // 2. Appearance & Chatbot Profile
  const [botAvatar, setBotAvatar] = useState("");
  const [themeColor, setThemeColor] = useState("#1456f0");
  const [themeMode, setThemeMode] = useState<"light" | "dark">("light");
  const [launcherIcon, setLauncherIcon] = useState<string>("chat");
  const [launcherDropdownOpen, setLauncherDropdownOpen] = useState(false);
  const [launcherIconSearch, setLauncherIconSearch] = useState("");
  const launcherDropdownRef = useRef<HTMLDivElement>(null);

  // 3. Position
  const [position, setPosition] = useState<CompanionPosition>("bottom-right");

  // 4. Team Members
  const [agentQueue, setAgentQueue] = useState<string[]>([]);
  const [customProfiles, setCustomProfiles] = useState<
    Record<string, { name?: string; image?: string }>
  >({});
  const [showOnlineMembers, setShowOnlineMembers] = useState(true);
  const [teamDropdownOpen, setTeamDropdownOpen] = useState(false);
  const teamDropdownRef = useRef<HTMLDivElement>(null);

  // 5. Auto Welcome Message
  const [welcomeMessage, setWelcomeMessage] = useState(
    "Hi there! How can we help you today?"
  );
  const [autoWelcomeDelay, setAutoWelcomeDelay] = useState<
    "immediate" | "3s" | "5s" | "10s" | "30s"
  >("immediate");

  useEffect(() => {
    if (!isOpen) return;
    setOpenSection(1);
    setErrors({});
    setTeamDropdownOpen(false);
    setLauncherDropdownOpen(false);
    setLauncherIconSearch("");

    if (channel) {
      setName(channel.name || channel.botName);
      setHeadline(channel.headline || channel.portalSubtitle || "Online · Ready to help");
      setIsDefault(Boolean(channel.isDefault));
      setBotAvatar(channel.avatarUrl || "");
      setThemeColor(channel.themeColor || "#1456f0");
      setThemeMode(channel.themeMode || "light");
      setLauncherIcon(channel.launcherIcon || "chat");
      setPosition(channel.position || "bottom-right");
      setAgentQueue(
        channel.responsibleMemberIds?.length ? channel.responsibleMemberIds : []
      );
      setCustomProfiles(channel.teamMemberProfiles || {});
      setShowOnlineMembers(channel.showOnlineMembers !== false);
      setWelcomeMessage(
        channel.welcomeMessage || "Hi there! How can we help you today?"
      );
      setAutoWelcomeDelay(channel.autoWelcomeDelay || "immediate");
    } else {
      setName("");
      setHeadline("Online · Ready to help");
      setIsDefault(false);
      setBotAvatar("");
      setThemeColor("#1456f0");
      setThemeMode("light");
      setLauncherIcon("chat");
      setPosition("bottom-right");
      setAgentQueue(orgTeamMembers[0] ? [String(orgTeamMembers[0].id)] : []);
      setCustomProfiles({});
      setShowOnlineMembers(true);
      setWelcomeMessage("Hi there! How can we help you today?");
      setAutoWelcomeDelay("immediate");
    }
  }, [isOpen, channel, orgTeamMembers]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        teamDropdownRef.current &&
        !teamDropdownRef.current.contains(e.target as Node)
      ) {
        setTeamDropdownOpen(false);
      }
      if (
        launcherDropdownRef.current &&
        !launcherDropdownRef.current.contains(e.target as Node)
      ) {
        setLauncherDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedLauncherEntry =
    COMPANION_LAUNCHER_ICONS.find((i) => i.id === launcherIcon) ||
    COMPANION_LAUNCHER_ICONS[0];

  const filteredLauncherIcons = useMemo(() => {
    const q = launcherIconSearch.trim().toLowerCase();
    if (!q) return COMPANION_LAUNCHER_ICONS;
    return COMPANION_LAUNCHER_ICONS.filter(
      (i) =>
        i.label.toLowerCase().includes(q) || i.keywords.toLowerCase().includes(q)
    );
  }, [launcherIconSearch]);

  const handleToggleSection = (sec: number) => {
    setOpenSection((prev) => (prev === sec ? null : sec));
  };

  const handleToggleTeamMember = (memberId: string) => {
    setAgentQueue((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const handleBotAvatarUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setBotAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleTeamMemberAvatarUpload = (memberId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCustomProfiles((prev) => ({
          ...prev,
          [memberId]: {
            ...prev[memberId],
            image: reader.result as string,
          },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const isSection1Valid = Boolean(name.trim());
  const isSection2Valid = Boolean(themeColor);

  const handleSave = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setErrors({ name: "Channel / Chatbot name is required" });
      setOpenSection(1);
      toast.error("Please enter a counselor name");
      return;
    }

    const now = new Date().toISOString();
    onSave({
      id: channel?.id || `comp-bot-${Date.now()}`,
      name: cleanName,
      botName: cleanName,
      headline: headline.trim() || "Online · Ready to help",
      welcomeMessage:
        welcomeMessage.trim() || "Hi there! How can we help you today?",
      autoWelcomeDelay,
      avatarUrl: botAvatar,
      launcherIcon,
      position,
      isDefault,
      themeColor,
      themeMode,
      isActive: channel?.isActive ?? true,
      responsibleMemberIds: agentQueue,
      teamMemberProfiles: customProfiles,
      showOnlineMembers,
      enableRequirementSelect: channel?.enableRequirementSelect ?? false,
      requirements: channel?.requirements?.length
        ? channel.requirements
        : DEFAULT_COMPANION_REQUIREMENTS,
      defaultProcessId: channel?.defaultProcessId || "1",
      autoResponderEnabled: channel?.autoResponderEnabled ?? true,
      firstResponder: channel?.firstResponder || "ai",
      aiHandoffPhrases: channel?.aiHandoffPhrases || "",
      portalHeaderTitle: cleanName,
      portalSubtitle: headline.trim() || "Online · Ready to help",
      createdAt: channel?.createdAt || now,
      updatedAt: now,
    });
    toast.success(channel ? `Updated "${cleanName}"` : `Created "${cleanName}"`);
    onClose();
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={channel ? channel.name : "New Help Desk Counselor"}
      subtitle="Configure chatbot name, appearance, widget position, team members, and welcome message"
      icon={<Bot className="w-4 h-4" />}
      width="max-w-2xl"
      bodyClassName="p-6 space-y-3"
      footer={
        <div className="flex items-center justify-between w-full">
          <div>
            {channel && canDelete && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(channel.id);
                  toast.success(`Deleted "${channel.name}"`);
                  onClose();
                }}
                className="px-3 py-2 text-xs font-semibold text-danger-fg-600 hover:bg-danger-50 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Counselor
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-fg-secondary hover:bg-surface-muted border border-line cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 text-xs font-bold rounded-lg bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {channel ? "Save Changes" : "Create Counselor"}
            </button>
          </div>
        </div>
      }
    >
      {/* ── SECTION 1: NAME ── */}
      <div
        className={`border rounded-lg bg-surface transition-colors ${
          openSection === 1 ? "border-line-strong shadow-2xs" : "border-line"
        }`}
      >
        <button
          type="button"
          onClick={() => handleToggleSection(1)}
          className={`w-full flex items-center justify-between p-4 transition-colors text-left cursor-pointer ${
            openSection === 1
              ? "rounded-t-lg bg-surface-subtle/70 border-b border-line"
              : "rounded-lg bg-surface hover:bg-surface-subtle/80"
          }`}
        >
          <span className="text-sm font-bold text-fg">1. Name</span>
          <div className="flex items-center gap-2">
            {isSection1Valid && <Check className="w-4 h-4 text-success-fg-600" />}
            {openSection === 1 ? (
              <ChevronUp className="w-4 h-4 text-fg-subtle" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fg-subtle" />
            )}
          </div>
        </button>

        {openSection === 1 && (
          <div className="px-4 py-4 border-t border-line-subtle space-y-4">
            <div>
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                <span>Channel / Chatbot name</span>
                <span className="text-danger-fg-500 ml-0.5">*</span>
                <InfoTip text="Shown in the Companion dropdown and in the patient portal chat header." />
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
                }}
                placeholder="e.g. Help Desk Counselor"
                className={`w-full h-10 px-3 py-2 text-sm rounded-lg border bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors ${
                  errors.name ? "border-danger-400 bg-danger-50/20" : "border-line text-fg"
                }`}
              />
              {errors.name && (
                <p className="text-xs text-danger-fg-500 mt-1">{errors.name}</p>
              )}
            </div>

            <div>
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                <span>Headline</span>
                <InfoTip text="Shown directly below the chatbot name inside the patient chat header." />
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Online · Ready to help"
                className="w-full h-10 px-3 py-2 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
              />
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl border border-line bg-surface-subtle/40 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-fg block">
                  Default CareBot in Patient Widget
                </span>
                <span className="text-[11px] text-fg-muted">
                  Show this counselor's avatar, launcher icon, position, and welcome message in the floating patient widget
                </span>
              </div>
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="w-4 h-4 rounded border-line-strong text-brand-fg cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>

      {/* ── SECTION 2: APPEARANCE & CHATBOT PROFILE ── */}
      <div
        className={`border rounded-lg bg-surface transition-colors ${
          openSection === 2 ? "border-line-strong shadow-2xs" : "border-line"
        }`}
      >
        <button
          type="button"
          onClick={() => handleToggleSection(2)}
          className={`w-full flex items-center justify-between p-4 transition-colors text-left cursor-pointer ${
            openSection === 2
              ? "rounded-t-lg bg-surface-subtle/70 border-b border-line"
              : "rounded-lg bg-surface hover:bg-surface-subtle/80"
          }`}
        >
          <span className="text-sm font-bold text-fg">
            2. Appearance &amp; Chatbot Profile
          </span>
          <div className="flex items-center gap-2">
            {isSection2Valid && <Check className="w-4 h-4 text-success-fg-600" />}
            {openSection === 2 ? (
              <ChevronUp className="w-4 h-4 text-fg-subtle" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fg-subtle" />
            )}
          </div>
        </button>

        {openSection === 2 && (
          <div className="px-4 py-4 border-t border-line-subtle space-y-4">
            <div>
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-2">
                <span>Chatbot Profile Picture</span>
              </label>
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-sm font-bold text-fg-on-emphasis border border-line shrink-0"
                  style={{ backgroundColor: botAvatar ? "#ffffff" : themeColor }}
                >
                  {botAvatar ? (
                    <img
                      src={botAvatar}
                      alt={name || "Bot"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{getChatbotInitials(name || "HD")}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {DEFAULT_WIDGET_AVATARS.map((presetUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setBotAvatar(presetUrl)}
                      className={`w-8 h-8 rounded-full overflow-hidden border transition-all cursor-pointer ${
                        botAvatar === presetUrl
                          ? "border-brand ring-2 ring-brand/25"
                          : "border-line opacity-75 hover:opacity-100"
                      }`}
                      title={`Preset avatar ${idx + 1}`}
                    >
                      <img
                        src={presetUrl}
                        alt={`Preset ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                  <label className="px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary flex items-center gap-1.5 cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5 text-fg-muted" />
                    <span>{botAvatar ? "Change" : "Upload"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleBotAvatarUpload(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {botAvatar && (
                    <button
                      type="button"
                      onClick={() => setBotAvatar("")}
                      className="px-2 py-1.5 text-xs font-medium text-fg-muted hover:text-danger-fg-600 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-2">
                <span>Theme Color</span>
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setThemeColor(color)}
                    className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                      themeColor === color
                        ? "border-fg scale-110"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            {/* Launcher Icon Rich Library Dropdown */}
            <div className="relative" ref={launcherDropdownRef}>
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                <span>Launcher icon</span>
                <InfoTip text="Choose an icon from the library for the floating chat button in the patient portal." />
              </label>
              <button
                type="button"
                onClick={() => setLauncherDropdownOpen((v) => !v)}
                className="w-full h-10 px-3 py-2 rounded-lg border border-line bg-surface hover:border-line-strong text-sm text-fg flex items-center justify-between transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <selectedLauncherEntry.Icon className="w-4 h-4 text-brand-fg shrink-0" />
                  <span className="truncate font-medium">
                    {selectedLauncherEntry.label}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-fg-subtle transition-transform ${
                    launcherDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {launcherDropdownOpen && (
                <div className="absolute left-0 bottom-full mb-1.5 w-80 bg-surface border border-line rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                  <div className="p-2 border-b border-line-subtle flex items-center gap-2 bg-surface-subtle/70">
                    <Search className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                    <input
                      type="text"
                      value={launcherIconSearch}
                      onChange={(e) => setLauncherIconSearch(e.target.value)}
                      placeholder="Search icon library..."
                      className="w-full text-xs bg-transparent border-none outline-none text-fg-soft placeholder:text-fg-subtle"
                    />
                  </div>
                  <div className="p-2 grid grid-cols-4 gap-1.5 max-h-56 overflow-y-auto">
                    {filteredLauncherIcons.map(({ id, label, Icon }) => {
                      const active = launcherIcon === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setLauncherIcon(id);
                            setLauncherDropdownOpen(false);
                          }}
                          title={label}
                          className={`p-2 rounded-lg border flex flex-col items-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
                            active
                              ? "border-brand bg-primary-50/80 text-brand-fg"
                              : "border-line/80 bg-surface text-fg-tertiary hover:bg-surface-subtle hover:text-fg"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span className="truncate w-full text-center">
                            {label.split(" ")[0]}
                          </span>
                        </button>
                      );
                    })}
                    {filteredLauncherIcons.length === 0 && (
                      <div className="col-span-4 py-4 text-center text-xs text-fg-subtle">
                        No matching icons
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── SECTION 3: POSITION ── */}
      <div
        className={`border rounded-lg bg-surface transition-colors ${
          openSection === 3 ? "border-line-strong shadow-2xs" : "border-line"
        }`}
      >
        <button
          type="button"
          onClick={() => handleToggleSection(3)}
          className={`w-full flex items-center justify-between p-4 transition-colors text-left cursor-pointer ${
            openSection === 3
              ? "rounded-t-lg bg-surface-subtle/70 border-b border-line"
              : "rounded-lg bg-surface hover:bg-surface-subtle/80"
          }`}
        >
          <span className="text-sm font-bold text-fg">3. Position</span>
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-success-fg-600" />
            {openSection === 3 ? (
              <ChevronUp className="w-4 h-4 text-fg-subtle" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fg-subtle" />
            )}
          </div>
        </button>

        {openSection === 3 && (
          <div className="px-4 py-4 border-t border-line-subtle space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[13px] font-medium text-fg-secondary">
                  Widget screen position
                </label>
                <span className="text-[11px] font-mono text-fg-muted">
                  {position}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {POSITION_OPTIONS.map((pos) => {
                  const active = position === pos.id;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => setPosition(pos.id)}
                      className={`relative h-16 rounded-xl border-2 p-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                        active
                          ? "border-brand bg-primary-50/50 ring-2 ring-brand/15"
                          : "border-line bg-surface-subtle/50 hover:border-line-strong"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-[11px] font-semibold text-fg-secondary">
                          {pos.label}
                        </span>
                        {active && <Check className="w-3 h-3 text-brand-fg" />}
                      </div>
                      {active && (
                        <span
                          className="absolute w-4 h-4 rounded-full shadow-xs"
                          style={{
                            backgroundColor: themeColor,
                            top: pos.id.startsWith("top") ? "6px" : undefined,
                            bottom: pos.id.startsWith("bottom")
                              ? "6px"
                              : undefined,
                            left: pos.id.endsWith("left")
                              ? "8px"
                              : pos.id.endsWith("center")
                              ? "calc(50% - 8px)"
                              : undefined,
                            right: pos.id.endsWith("right") ? "8px" : undefined,
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── SECTION 4: TEAM MEMBERS ── */}
      <div
        className={`border rounded-lg bg-surface transition-colors ${
          openSection === 4 ? "border-line-strong shadow-2xs" : "border-line"
        }`}
      >
        <button
          type="button"
          onClick={() => handleToggleSection(4)}
          className={`w-full flex items-center justify-between p-4 transition-colors text-left cursor-pointer ${
            openSection === 4
              ? "rounded-t-lg bg-surface-subtle/70 border-b border-line"
              : "rounded-lg bg-surface hover:bg-surface-subtle/80"
          }`}
        >
          <span className="text-sm font-bold text-fg">4. Team Members</span>
          <div className="flex items-center gap-2">
            {agentQueue.length > 0 && (
              <Check className="w-4 h-4 text-success-fg-600" />
            )}
            {openSection === 4 ? (
              <ChevronUp className="w-4 h-4 text-fg-subtle" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fg-subtle" />
            )}
          </div>
        </button>

        {openSection === 4 && (
          <div className="px-4 py-4 border-t border-line-subtle space-y-4">
            <div className="space-y-2.5">
              <div>
                <span className="text-[13px] font-medium text-fg-secondary block">
                  Team members
                </span>
                <span className="text-[11px] text-fg-muted">
                  Assign team members to this channel and customize their chat photo or avatar.
                </span>
              </div>

              <div className="relative" ref={teamDropdownRef}>
                <button
                  type="button"
                  onClick={() => setTeamDropdownOpen((o) => !o)}
                  className="w-full h-10 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle/70 flex items-center justify-between text-sm text-fg-secondary cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-fg-subtle" />
                    <span>
                      {agentQueue.length > 0
                        ? `${agentQueue.length} team member${agentQueue.length > 1 ? "s" : ""} selected`
                        : "Select team members"}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-fg-subtle transition-transform ${
                      teamDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {teamDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-line bg-surface shadow-lg p-1.5 max-h-56 overflow-y-auto space-y-0.5">
                    {orgTeamMembers.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-fg-muted">
                        No active team members found.
                      </div>
                    ) : (
                      orgTeamMembers.map((member) => {
                        const memberId = String(member.id);
                        const isSelected = agentQueue.includes(memberId);

                        return (
                          <button
                            key={memberId}
                            type="button"
                            onClick={() => handleToggleTeamMember(memberId)}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-primary-50/70 text-brand-fg font-semibold"
                                : "text-fg-secondary hover:bg-surface-subtle"
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="block truncate">{member.name}</span>
                              <span className="block text-[10px] text-fg-subtle truncate font-normal">
                                {member.role || member.email}
                              </span>
                            </span>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {agentQueue.length > 0 && (
                <div className="space-y-2">
                  {agentQueue.map((memberId, mIdx) => {
                    const member = orgTeamMembers.find(
                      (m) => String(m.id) === memberId
                    );
                    const realName = member?.name || `Team Member #${memberId}`;
                    const displayAlias = customProfiles[memberId]?.name ?? "";
                    const effectiveName = displayAlias.trim() || realName;
                    const memberSub =
                      member?.role || member?.email || "Team Member";
                    const defaultAvatar = getDefaultWidgetAvatar(mIdx);
                    const avatarUrl =
                      customProfiles[memberId]?.image || defaultAvatar;
                    const isCustomUploaded =
                      Boolean(customProfiles[memberId]?.image) &&
                      customProfiles[memberId]?.image !== portraitAvatar1 &&
                      customProfiles[memberId]?.image !== portraitAvatar2;
                    const initials = effectiveName
                      .split(/\s+/)
                      .map((p) => p[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();

                    return (
                      <div
                        key={memberId}
                        className="p-3 rounded-xl border border-line bg-surface space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-9 h-9 rounded-full border border-line overflow-hidden flex items-center justify-center text-xs font-bold text-fg-on-emphasis shrink-0"
                              style={{
                                backgroundColor: avatarUrl ? "#ffffff" : themeColor,
                              }}
                            >
                              {avatarUrl ? (
                                <img
                                  src={avatarUrl}
                                  alt={effectiveName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span>{initials}</span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-fg truncate">
                                {effectiveName}
                                {displayAlias.trim() &&
                                  displayAlias.trim() !== realName && (
                                    <span className="ml-1.5 text-[10px] font-normal text-fg-subtle">
                                      ({realName})
                                    </span>
                                  )}
                              </p>
                              <p className="text-[11px] text-fg-muted truncate">
                                {memberSub}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {DEFAULT_WIDGET_AVATARS.map((presetUrl, presetIdx) => {
                              const isActive = avatarUrl === presetUrl;
                              return (
                                <button
                                  key={presetIdx}
                                  type="button"
                                  onClick={() =>
                                    setCustomProfiles((prev) => ({
                                      ...prev,
                                      [memberId]: {
                                        ...prev[memberId],
                                        image: presetUrl,
                                      },
                                    }))
                                  }
                                  className={`w-7 h-7 rounded-full overflow-hidden border transition-all cursor-pointer shrink-0 ${
                                    isActive
                                      ? "border-brand ring-2 ring-brand/25"
                                      : "border-line opacity-75 hover:opacity-100"
                                  }`}
                                  title={`Use default avatar ${presetIdx + 1}`}
                                >
                                  <img
                                    src={presetUrl}
                                    alt={`Default avatar ${presetIdx + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              );
                            })}

                            <label className="px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-[11px] font-semibold text-fg-secondary flex items-center gap-1.5 cursor-pointer transition-colors">
                              <Upload className="w-3 h-3 text-fg-muted" />
                              <span>{isCustomUploaded ? "Change" : "Upload"}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleTeamMemberAvatarUpload(memberId, f);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                            {isCustomUploaded && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomProfiles((prev) => {
                                    const next = { ...prev };
                                    if (next[memberId]) {
                                      const { image: _removed, ...rest } =
                                        next[memberId];
                                      next[memberId] = rest;
                                    }
                                    return next;
                                  })
                                }
                                className="px-2 py-1.5 rounded-lg text-[11px] font-medium text-fg-muted hover:text-danger-fg-600 cursor-pointer"
                                title="Reset to default avatar"
                              >
                                Reset
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleTeamMember(memberId)}
                              className="p-1.5 rounded-lg text-fg-subtle hover:text-danger-fg-600 hover:bg-danger-50 transition-colors cursor-pointer"
                              title="Remove team member"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-0.5">
                          <span className="text-[11px] font-medium text-fg-muted shrink-0">
                            Display name:
                          </span>
                          <input
                            type="text"
                            value={displayAlias}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomProfiles((prev) => ({
                                ...prev,
                                [memberId]: {
                                  ...prev[memberId],
                                  name: val,
                                },
                              }));
                            }}
                            placeholder={`Public alias (default: ${realName})`}
                            className="flex-1 h-7 px-2.5 text-xs rounded-lg border border-line bg-surface-subtle/70 focus:bg-surface text-fg-soft placeholder:text-fg-subtle focus:outline-none focus:border-line-stronger transition-colors"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <label className="flex items-center justify-between p-3 rounded-xl border border-line bg-surface-subtle/40 cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-fg block">
                    Show available online team members
                  </span>
                  <span className="text-[11px] text-fg-muted">
                    Display available member photos and names inside the chat
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={showOnlineMembers}
                  onChange={(e) => setShowOnlineMembers(e.target.checked)}
                  className="w-4 h-4 rounded border-line-strong text-brand-fg cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* ── SECTION 5: AUTO WELCOME MESSAGE ── */}
      <div
        className={`border rounded-lg bg-surface transition-colors ${
          openSection === 5 ? "border-line-strong shadow-2xs" : "border-line"
        }`}
      >
        <button
          type="button"
          onClick={() => handleToggleSection(5)}
          className={`w-full flex items-center justify-between p-4 transition-colors text-left cursor-pointer ${
            openSection === 5
              ? "rounded-t-lg bg-surface-subtle/70 border-b border-line"
              : "rounded-lg bg-surface hover:bg-surface-subtle/80"
          }`}
        >
          <span className="text-sm font-bold text-fg">
            5. Auto Welcome Message
          </span>
          <div className="flex items-center gap-2">
            {Boolean(welcomeMessage.trim()) && (
              <Check className="w-4 h-4 text-success-fg-600" />
            )}
            {openSection === 5 ? (
              <ChevronUp className="w-4 h-4 text-fg-subtle" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fg-subtle" />
            )}
          </div>
        </button>

        {openSection === 5 && (
          <div className="px-4 py-4 border-t border-line-subtle space-y-4">
            <div>
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                <span>Welcome message</span>
              </label>
              <textarea
                rows={2}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                placeholder="Hello! Welcome to Mantra Health. How can we assist you today?"
                className="w-full p-2.5 text-sm rounded-lg border border-line bg-surface text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none"
              />
            </div>

            <div>
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-1.5">
                <span>Show delay</span>
                <InfoTip text="Delay before the welcome message appears when opening the chat." />
              </label>
              <Select
                value={autoWelcomeDelay}
                onValueChange={(val) =>
                  setAutoWelcomeDelay(
                    val as "immediate" | "3s" | "5s" | "10s" | "30s"
                  )
                }
              >
                <SelectTrigger className="w-full h-10 px-3 rounded-lg border border-line bg-surface text-sm text-fg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[700]">
                  <SelectItem value="immediate">Show immediately</SelectItem>
                  <SelectItem value="3s">After 3 seconds</SelectItem>
                  <SelectItem value="5s">After 5 seconds</SelectItem>
                  <SelectItem value="10s">After 10 seconds</SelectItem>
                  <SelectItem value="30s">After 30 seconds</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>
    </DrawerShell>
  );
}
