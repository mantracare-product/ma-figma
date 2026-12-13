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
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { Tooltip } from "../ui/Tooltip";
import { toast } from "sonner";
import {
  CompanionChannel,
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

function getChatbotInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "CB";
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
  const [errors, setErrors] = useState<{ name?: string }>({});

  // 2. Appearance & Chatbot Profile
  const [botAvatar, setBotAvatar] = useState("");
  const [themeColor, setThemeColor] = useState("#1456f0");
  const [themeMode, setThemeMode] = useState<"light" | "dark">("light");

  // 3. Team Members
  const [agentQueue, setAgentQueue] = useState<string[]>([]);
  const [customProfiles, setCustomProfiles] = useState<
    Record<string, { name?: string; image?: string }>
  >({});
  const [showOnlineMembers, setShowOnlineMembers] = useState(true);
  const [teamDropdownOpen, setTeamDropdownOpen] = useState(false);
  const teamDropdownRef = useRef<HTMLDivElement>(null);

  // 4. Auto Welcome Message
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

    if (channel) {
      setName(channel.name || channel.botName);
      setHeadline(channel.headline || channel.portalSubtitle || "Online · Ready to help");
      setBotAvatar(channel.avatarUrl || "");
      setThemeColor(channel.themeColor || "#1456f0");
      setThemeMode(channel.themeMode || "light");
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
      setBotAvatar("");
      setThemeColor("#1456f0");
      setThemeMode("light");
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
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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
      toast.error("Please enter a chatbot name");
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
      title={channel ? channel.name : "New Companion Bot"}
      subtitle="Configure chatbot name, appearance, team members, and welcome message"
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
                Delete Bot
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
              {channel ? "Save Changes" : "Create Bot"}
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
                <InfoTip text="Shown in the Companion bot dropdown and in the patient portal chat header." />
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
                }}
                placeholder="e.g. Care Bot"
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
                    <span>{getChatbotInitials(name || "CB")}</span>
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

            <div>
              <label className="flex items-center text-[13px] font-medium text-fg-secondary mb-2">
                <span>Theme Mode</span>
              </label>
              <div className="inline-flex rounded-lg border border-line p-0.5 bg-surface-subtle">
                {(["light", "dark"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setThemeMode(mode)}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer ${
                      themeMode === mode
                        ? "bg-surface text-fg shadow-2xs"
                        : "text-fg-muted hover:text-fg"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── SECTION 3: TEAM MEMBERS (EXACT WEBSITE CHAT SETTINGS) ── */}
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
          <span className="text-sm font-bold text-fg">3. Team Members</span>
          <div className="flex items-center gap-2">
            {agentQueue.length > 0 && (
              <Check className="w-4 h-4 text-success-fg-600" />
            )}
            {openSection === 3 ? (
              <ChevronUp className="w-4 h-4 text-fg-subtle" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fg-subtle" />
            )}
          </div>
        </button>

        {openSection === 3 && (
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

      {/* ── SECTION 4: AUTO WELCOME MESSAGE ── */}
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
          <span className="text-sm font-bold text-fg">
            4. Auto Welcome Message
          </span>
          <div className="flex items-center gap-2">
            {Boolean(welcomeMessage.trim()) && (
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
