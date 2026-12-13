import { useEffect, useState } from "react";

export const COMPANION_WIDGET_CONFIG_EVENT = "companionWidgetConfig_updated";
export const COMPANION_CHANNELS_EVENT = "mantra_companion_channels_updated";
export const COMPANION_GENERAL_EVENT = "mantra_companion_general_updated";

const STORAGE_KEY = "companionWidgetConfig";
const CHANNELS_STORAGE_KEY = "mantra_companion_channels_v2";
const ACTIVE_CHANNEL_STORAGE_KEY = "mantra_companion_active_channel_v1";
const GENERAL_SETTINGS_STORAGE_KEY = "mantra_companion_general_settings_v1";

export interface CompanionRequirementItem {
  id: string;
  label: string;
  processId: string;
}

export interface CompanionWidgetConfig {
  botName: string;
  welcomeMessage: string;
  avatarUrl?: string;
  themeColor: string;
  enableRequirementSelect: boolean;
  requirements: CompanionRequirementItem[];
  defaultProcessId: string;
  autoResponderEnabled: boolean;
  firstResponder: "ai" | "human";
  aiHandoffPhrases: string;
  assignedStaffId?: string;
  portalHeaderTitle: string;
  portalSubtitle: string;
  requireAuthBypass: boolean;
  updatedAt?: string;
}

export interface CompanionChannel {
  id: string;
  name: string;
  botName: string;
  headline?: string;
  welcomeMessage: string;
  autoWelcomeDelay?: "immediate" | "3s" | "5s" | "10s" | "30s";
  avatarUrl?: string;
  themeColor: string;
  themeMode?: "light" | "dark";
  isActive: boolean;
  responsibleMemberIds: string[];
  teamMemberProfiles?: Record<string, { name?: string; image?: string }>;
  showOnlineMembers?: boolean;
  enableRequirementSelect: boolean;
  requirements: CompanionRequirementItem[];
  defaultProcessId: string;
  autoResponderEnabled: boolean;
  firstResponder: "ai" | "human";
  aiHandoffPhrases: string;
  portalHeaderTitle: string;
  portalSubtitle: string;
  createdAt: string;
  updatedAt: string;
}

export type CompanionResponsibleEntity =
  | "process"
  | "client"
  | "appointment"
  | "task"
  | "invoice"
  | "insurance"
  | "claim";

export interface CompanionGeneralSettings {
  autoCreateOneOnOneRoom: boolean;
  autoAddToGroup: boolean;
  responsibleSourceEntity: CompanionResponsibleEntity;
  responsiblePipelineId: string;
  updatedAt?: string;
}

export const DEFAULT_COMPANION_REQUIREMENTS: CompanionRequirementItem[] = [
  { id: "req-1", label: "Book an Appointment", processId: "1" },
  { id: "req-2", label: "Billing & Payment Inquiry", processId: "3" },
  { id: "req-3", label: "Medical Intake & Questionnaires", processId: "1" },
  { id: "req-4", label: "Consultation & Care Team Query", processId: "2" },
];

export const DEFAULT_COMPANION_CONFIG: CompanionWidgetConfig = {
  botName: "Care Bot",
  welcomeMessage: "Hi there! How can we help you today?",
  avatarUrl: "",
  themeColor: "#2563EB",
  enableRequirementSelect: true,
  requirements: DEFAULT_COMPANION_REQUIREMENTS,
  defaultProcessId: "1",
  autoResponderEnabled: true,
  firstResponder: "ai",
  aiHandoffPhrases: "talk to doctor, speak to human, reception, emergency, urgent",
  assignedStaffId: "1",
  portalHeaderTitle: "MantraCare Companion",
  portalSubtitle: "Your personal 24/7 clinical assistant",
  requireAuthBypass: true,
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_COMPANION_CHANNELS: CompanionChannel[] = [
  {
    id: "comp-bot-care",
    name: "Maya : Intake Bot",
    botName: "Maya : Intake Bot",
    welcomeMessage: "Hi there! I'm Maya, your intake assistant. How can I help you today?",
    avatarUrl: "",
    themeColor: "#2563EB",
    isActive: true,
    responsibleMemberIds: ["1"],
    enableRequirementSelect: true,
    requirements: DEFAULT_COMPANION_REQUIREMENTS,
    defaultProcessId: "1",
    autoResponderEnabled: true,
    firstResponder: "ai",
    aiHandoffPhrases: "talk to doctor, speak to human, reception, emergency, urgent",
    portalHeaderTitle: "Maya : Intake Bot",
    portalSubtitle: "24/7 intake & patient onboarding",
    createdAt: "2026-01-15T10:00:00Z",
    updatedAt: "2026-01-15T10:00:00Z",
  },
  {
    id: "comp-bot-billing",
    name: "Noah : Billing & Scheduling Bot",
    botName: "Noah : Billing & Scheduling Bot",
    welcomeMessage: "Hello! I'm Noah. Ask me about appointments, receipts, or insurance pre-authorizations.",
    avatarUrl: "",
    themeColor: "#0EA5E9",
    isActive: true,
    responsibleMemberIds: ["1"],
    enableRequirementSelect: true,
    requirements: [
      { id: "req-b1", label: "Reschedule Appointment", processId: "1" },
      { id: "req-b2", label: "Invoice & Insurance Query", processId: "3" },
    ],
    defaultProcessId: "3",
    autoResponderEnabled: true,
    firstResponder: "ai",
    aiHandoffPhrases: "refund, billing manager, speak to human",
    portalHeaderTitle: "Noah : Billing & Scheduling Bot",
    portalSubtitle: "24/7 appointment & billing support",
    createdAt: "2026-01-20T10:00:00Z",
    updatedAt: "2026-01-20T10:00:00Z",
  },
];

export const DEFAULT_COMPANION_GENERAL_SETTINGS: CompanionGeneralSettings = {
  autoCreateOneOnOneRoom: true,
  autoAddToGroup: false,
  responsibleSourceEntity: "process",
  responsiblePipelineId: "1",
};

function notifyConfigChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(COMPANION_WIDGET_CONFIG_EVENT));
  }
}

export function getStoredCompanionChannels(): CompanionChannel[] {
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(CHANNELS_STORAGE_KEY) : null;
    if (!raw) return DEFAULT_COMPANION_CHANNELS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_COMPANION_CHANNELS;
  } catch {
    return DEFAULT_COMPANION_CHANNELS;
  }
}

export function saveCompanionChannels(channels: CompanionChannel[]) {
  try {
    if (typeof window !== "undefined") {
      localStorage.setItem(CHANNELS_STORAGE_KEY, JSON.stringify(channels));
      window.dispatchEvent(new Event(COMPANION_CHANNELS_EVENT));
    }
  } catch (err) {
    console.warn("saveCompanionChannels error:", err);
  }
}

export function getActiveCompanionChannelId(): string {
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(ACTIVE_CHANNEL_STORAGE_KEY) : null;
    if (raw) return raw;
  } catch {}
  return getStoredCompanionChannels()[0]?.id || "comp-bot-care";
}

export function setActiveCompanionChannelId(id: string) {
  try {
    if (typeof window !== "undefined") {
      localStorage.setItem(ACTIVE_CHANNEL_STORAGE_KEY, id);
      window.dispatchEvent(new Event(COMPANION_CHANNELS_EVENT));
    }
  } catch {}
}

export function useCompanionChannels() {
  const [channels, setChannels] = useState<CompanionChannel[]>(() => getStoredCompanionChannels());
  const [activeChannelId, setActiveChannelIdState] = useState<string>(() => getActiveCompanionChannelId());

  useEffect(() => {
    const sync = () => {
      setChannels(getStoredCompanionChannels());
      setActiveChannelIdState(getActiveCompanionChannelId());
    };
    window.addEventListener(COMPANION_CHANNELS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(COMPANION_CHANNELS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const activeChannel =
    channels.find((c) => c.id === activeChannelId) || channels[0] || DEFAULT_COMPANION_CHANNELS[0];

  const selectChannel = (id: string) => {
    setActiveCompanionChannelId(id);
    setActiveChannelIdState(id);
  };

  const saveChannel = (channel: CompanionChannel) => {
    const next = channels.some((c) => c.id === channel.id)
      ? channels.map((c) => (c.id === channel.id ? { ...channel, updatedAt: new Date().toISOString() } : c))
      : [...channels, { ...channel, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
    saveCompanionChannels(next);
    setChannels(next);
    selectChannel(channel.id);
  };

  const removeChannel = (id: string) => {
    if (channels.length <= 1) return;
    const next = channels.filter((c) => c.id !== id);
    saveCompanionChannels(next);
    setChannels(next);
    if (activeChannelId === id && next[0]) {
      selectChannel(next[0].id);
    }
  };

  return {
    channels,
    activeChannel,
    activeChannelId: activeChannel.id,
    selectChannel,
    saveChannel,
    removeChannel,
  };
}

export function getCompanionGeneralSettings(): CompanionGeneralSettings {
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(GENERAL_SETTINGS_STORAGE_KEY) : null;
    if (!raw) return DEFAULT_COMPANION_GENERAL_SETTINGS;
    return { ...DEFAULT_COMPANION_GENERAL_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_COMPANION_GENERAL_SETTINGS;
  }
}

export function saveCompanionGeneralSettings(settings: CompanionGeneralSettings) {
  try {
    if (typeof window !== "undefined") {
      localStorage.setItem(
        GENERAL_SETTINGS_STORAGE_KEY,
        JSON.stringify({ ...settings, updatedAt: new Date().toISOString() })
      );
      window.dispatchEvent(new Event(COMPANION_GENERAL_EVENT));
    }
  } catch (err) {
    console.warn("saveCompanionGeneralSettings error:", err);
  }
}

export function useCompanionGeneralSettings() {
  const [settings, setSettings] = useState<CompanionGeneralSettings>(() => getCompanionGeneralSettings());

  useEffect(() => {
    const sync = () => setSettings(getCompanionGeneralSettings());
    window.addEventListener(COMPANION_GENERAL_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(COMPANION_GENERAL_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const save = (next: CompanionGeneralSettings) => {
    saveCompanionGeneralSettings(next);
    setSettings(next);
  };

  return { settings, saveSettings: save };
}

export function getCompanionWidgetConfig(): CompanionWidgetConfig {
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    const fallbackAvatar =
      typeof window !== "undefined"
        ? localStorage.getItem("companion_bot_avatar") ||
          localStorage.getItem("active_bot_avatar") ||
          ""
        : "";
    if (!raw) {
      return {
        ...DEFAULT_COMPANION_CONFIG,
        avatarUrl: fallbackAvatar,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_COMPANION_CONFIG,
      ...parsed,
      avatarUrl: parsed.avatarUrl || fallbackAvatar || "",
      enableRequirementSelect: parsed.enableRequirementSelect !== undefined ? parsed.enableRequirementSelect : true,
      requirements:
        Array.isArray(parsed.requirements) && parsed.requirements.length > 0
          ? parsed.requirements
          : DEFAULT_COMPANION_REQUIREMENTS,
      defaultProcessId: parsed.defaultProcessId || "1",
      requireAuthBypass: true,
    };
  } catch {
    return DEFAULT_COMPANION_CONFIG;
  }
}

export function saveCompanionWidgetConfig(config: CompanionWidgetConfig): void {
  try {
    if (typeof window !== "undefined") {
      const payload: CompanionWidgetConfig = {
        ...config,
        requireAuthBypass: true,
        updatedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (err) {
        console.warn("Storage quota warning for companionWidgetConfig", err);
      }
      try {
        if (config.avatarUrl) {
          localStorage.setItem("companion_bot_avatar", config.avatarUrl);
        } else {
          localStorage.removeItem("companion_bot_avatar");
        }
      } catch (err) {
        console.warn("Storage quota warning for companion_bot_avatar", err);
      }
      notifyConfigChanged();
      window.dispatchEvent(new CustomEvent("companion_avatar_updated", { detail: config.avatarUrl || "" }));
    }
  } catch (err) {
    console.error("saveCompanionWidgetConfig error:", err);
  }
}
