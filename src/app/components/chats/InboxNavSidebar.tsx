import React, { useState, useEffect } from "react";
import {
  ChevronDown,
  ChevronRight,
  Inbox as InboxIcon,
  MessageCircle,
  MessageSquare,
  Globe,
  BarChart2,
  FileText,
  Bot,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { ChannelType } from "../../../constants/channels";

export type TabKey = "chats" | "campaigns" | "templates" | "chatbot" | "website-settings";

interface ChatsNavSidebarProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  channelFilter: "all" | ChannelType | null;
  setChannelFilter: (v: "all" | ChannelType) => void;
  showChatbotTab?: boolean; // NEW — defaults to true for backward compatibility
}

function NavRow({
  icon,
  label,
  active,
  onClick,
  isSubItem = false,
}: {
  icon?: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  isSubItem?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors ${isSubItem ? "pl-7" : ""
        } ${active
          ? "bg-accent-green-50 text-accent-green-fg-800 font-semibold shadow-xs"
          : "text-fg-secondary-alt hover:bg-surface-muted-alt"
        }`}
      style={{ fontFamily: "Outfit, sans-serif" }}
    >
      {icon}
      <span className="flex-1 text-left truncate">{label}</span>
    </button>
  );
}

export default function InboxNavSidebar({
  activeTab,
  onTabChange,
  channelFilter,
  setChannelFilter,
  showChatbotTab = true,
}: ChatsNavSidebarProps) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("chats_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const [whatsappExpanded, setWhatsappExpanded] = useState<boolean>(true);
  const [websiteExpanded, setWebsiteExpanded] = useState<boolean>(true);

  const toggleCollapsed = () => {
    setCollapsed(prev => {
      const next = !prev;
      try {
        sessionStorage.setItem("chats_sidebar_collapsed", String(next));
      } catch { }
      return next;
    });
  };

  // Derived active flags
  const isWaInboxActive = activeTab === "chats" && channelFilter === "whatsapp";
  const isWaTemplatesActive = activeTab === "templates";
  const isWaCampaignsActive = activeTab === "campaigns";
  const isWhatsAppGroupActive = isWaInboxActive || isWaTemplatesActive || isWaCampaignsActive;
  const isSmsActive = activeTab === "chats" && channelFilter === "sms";
  const isWebsiteInboxActive = activeTab === "chats" && channelFilter === "website";
  const isWebsiteSettingsActive = activeTab === "website-settings";
  const isWebsiteGroupActive = isWebsiteInboxActive || isWebsiteSettingsActive;

  // Auto-expand when deep-linking
  useEffect(() => {
    if (isWhatsAppGroupActive) setWhatsappExpanded(true);
    if (isWebsiteGroupActive) setWebsiteExpanded(true);
  }, [isWhatsAppGroupActive, isWebsiteGroupActive]);

  // Handlers
  const handleWhatsAppInbox = () => { onTabChange("chats"); setChannelFilter("whatsapp"); };
  const handleWhatsAppTemplates = () => { onTabChange("templates"); };
  const handleWhatsAppCampaigns = () => { onTabChange("campaigns"); };
  const handleSms = () => { onTabChange("chats"); setChannelFilter("sms"); };
  const handleWebsiteInbox = () => { onTabChange("chats"); setChannelFilter("website"); };
  const handleWebsiteSettings = () => { onTabChange("website-settings"); setChannelFilter("website"); };

  // ── Collapsed icon-rail ─────────────────────────────────────────────────────
  if (collapsed) {
    return (
      <div className="w-[56px] shrink-0 border-r border-line-alt flex flex-col h-full bg-surface items-center py-3 space-y-4">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="p-2 hover:bg-surface-muted-alt rounded-lg text-fg-muted-alt transition-colors"
          title="Expand sidebar"
        >
          <PanelLeftOpen className="w-5 h-5" />
        </button>

        <div className="w-8 h-px bg-surface-strong-alt" />

        <div className="flex-1 space-y-2 flex flex-col items-center">
          {/* WhatsApp — expands sidebar to reveal Inbox / Templates / Campaigns */}
          <button
            type="button"
            onClick={toggleCollapsed}
            className={`p-2.5 rounded-lg transition-colors ${isWhatsAppGroupActive ? "bg-accent-green-50 text-accent-green-fg-800" : "text-fg-tertiary-alt hover:bg-surface-muted-alt"
              }`}
            title="WhatsApp — expand sidebar to pick Inbox, Templates, or Campaigns"
          >
            <MessageCircle className="w-5 h-5 text-[#25D366]" />
          </button>

          {/* SMS — direct navigate */}
          <button
            type="button"
            onClick={handleSms}
            className={`p-2.5 rounded-lg transition-colors ${isSmsActive ? "bg-accent-green-50 text-accent-green-fg-800" : "text-fg-tertiary-alt hover:bg-surface-muted-alt"
              }`}
            title="SMS"
          >
            <MessageSquare className="w-5 h-5 text-primary-fg-600" />
          </button>

          {/* Website — direct navigate */}
          <button
            type="button"
            onClick={handleWebsiteInbox}
            className={`p-2.5 rounded-lg transition-colors ${isWebsiteGroupActive ? "bg-accent-green-50 text-accent-green-fg-800" : "text-fg-tertiary-alt hover:bg-surface-muted-alt"
              }`}
            title="Website"
          >
            <Globe className="w-5 h-5 text-accent-purple-fg-600" />
          </button>

          {/* Chatbot */}
          {showChatbotTab && (
            <button
              type="button"
              onClick={() => onTabChange("chatbot")}
              className={`p-2.5 rounded-lg transition-colors ${activeTab === "chatbot" ? "bg-accent-green-50 text-accent-green-fg-800" : "text-fg-tertiary-alt hover:bg-surface-muted-alt"
                }`}
              title="Chatbot"
            >
              <Bot className="w-5 h-5 text-accent-purple-fg-600" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── Expanded sidebar ────────────────────────────────────────────────────────
  return (
    <div className="w-[220px] shrink-0 border-r border-line-alt flex flex-col h-full bg-surface select-none">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-line-alt flex items-center justify-between">
        <h3
          className="text-sm font-bold text-fg-alt"
          style={{ fontFamily: "DM Sans, sans-serif" }}
        >
          All Channels
        </h3>
        <button
          type="button"
          onClick={toggleCollapsed}
          className="p-1 hover:bg-surface-muted-alt rounded-lg text-fg-subtle-alt"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-3">
        {/* 1. WHATSAPP — expandable group */}
        <div>
          <div
            onClick={() => setWhatsappExpanded(prev => !prev)}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition-colors ${isWhatsAppGroupActive
                ? "bg-accent-green-50 text-accent-green-fg-800 font-semibold"
                : "text-fg-soft-alt2 hover:bg-surface-muted-alt"
              }`}
          >
            <div
              className="flex items-center gap-2 text-xs font-bold"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              <MessageCircle className="w-4 h-4 text-[#25D366]" />
              <span>WhatsApp</span>
            </div>
            {whatsappExpanded
              ? <ChevronDown className="w-3.5 h-3.5 text-fg-muted-alt" />
              : <ChevronRight className="w-3.5 h-3.5 text-fg-muted-alt" />}
          </div>

          {whatsappExpanded && (
            <div className="mt-1 space-y-0.5">
              <NavRow
                icon={<InboxIcon className="w-4 h-4 text-accent-green-fg-700" />}
                label="Inbox"
                active={isWaInboxActive}
                onClick={handleWhatsAppInbox}
                isSubItem
              />
              <NavRow
                icon={<FileText className="w-4 h-4 text-accent-indigo-fg-600" />}
                label="Templates"
                active={isWaTemplatesActive}
                onClick={handleWhatsAppTemplates}
                isSubItem
              />
              <NavRow
                icon={<BarChart2 className="w-4 h-4 text-primary-fg-600" />}
                label="Campaigns"
                active={isWaCampaignsActive}
                onClick={handleWhatsAppCampaigns}
                isSubItem
              />
            </div>
          )}
        </div>

        {/* 2. SMS — leaf */}
        <button
          type="button"
          onClick={handleSms}
          className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg transition-colors text-xs font-bold ${isSmsActive ? "bg-accent-green-50 text-accent-green-fg-800" : "text-fg-soft-alt2 hover:bg-surface-muted-alt"
            }`}
          style={{ fontFamily: "DM Sans, sans-serif" }}
        >
          <MessageSquare className="w-4 h-4 text-primary-fg-600" />
          <span>SMS</span>
        </button>

        {/* 3. WEBSITE — expandable group */}
        <div>
          <div
            onClick={() => setWebsiteExpanded(prev => !prev)}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition-colors ${isWebsiteGroupActive
                ? "bg-accent-green-50 text-accent-green-fg-800 font-semibold"
                : "text-fg-soft-alt2 hover:bg-surface-muted-alt"
              }`}
          >
            <div
              className="flex items-center gap-2 text-xs font-bold"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              <Globe className="w-4 h-4 text-accent-purple-fg-600" />
              <span>Website</span>
            </div>
            {websiteExpanded
              ? <ChevronDown className="w-3.5 h-3.5 text-fg-muted-alt" />
              : <ChevronRight className="w-3.5 h-3.5 text-fg-muted-alt" />}
          </div>

          {websiteExpanded && (
            <div className="mt-1 space-y-0.5">
              <NavRow
                icon={<InboxIcon className="w-4 h-4 text-accent-purple-fg-700" />}
                label="Inbox"
                active={isWebsiteInboxActive}
                onClick={handleWebsiteInbox}
                isSubItem
              />
              <NavRow
                icon={<BarChart2 className="w-4 h-4 text-accent-purple-fg-600" />}
                label="Widget Settings"
                active={isWebsiteSettingsActive}
                onClick={handleWebsiteSettings}
                isSubItem
              />
            </div>
          )}
        </div>

        {/* 4. CHATBOT — leaf, gated */}
        {showChatbotTab && (
          <button
            type="button"
            onClick={() => onTabChange("chatbot")}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg transition-colors text-xs font-bold ${activeTab === "chatbot" ? "bg-accent-green-50 text-accent-green-fg-800" : "text-fg-soft-alt2 hover:bg-surface-muted-alt"
              }`}
            style={{ fontFamily: "DM Sans, sans-serif" }}
          >
            <Bot className="w-4 h-4 text-accent-purple-fg-600" />
            <span>Chatbot</span>
          </button>
        )}
      </div>
    </div>
  );
}

