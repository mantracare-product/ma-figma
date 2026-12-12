import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  MessageCircle,
  HelpCircle,
  FileText,
  GitBranch,
  UserCheck,
  Users,
  RefreshCw,
  Tag,
  Clock,
  Bot as BotIcon,
  ArrowLeft,
  Pencil,
  Save,
  Plus,
  Trash2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Hand,
  Activity,
  XCircle,
  X,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Undo2,
  Redo2,
  Check,
  AlertCircle,
  FlaskConical,
  Settings
} from "lucide-react";
import { Button } from "../ui/Button";
import { Tooltip } from "../ui/Tooltip";
import { InfoTooltip } from "../help/InfoTooltip";
import { Bot, ChannelType } from "./ChatbotTab";
import { WhatsappTemplate } from "../../pages/Chats";
import { availableProcesses } from "../ui/ProcessStageSelect";
import { resolveDynamicOptions } from "../../../lib/chatbotFlowEngine";
import TestChatDrawer from "./TestChatDrawer";
import ChatbotAdvanceSettingsDrawer from "./ChatbotAdvanceSettingsDrawer";
import WhatsAppMessagePreview from "./WhatsAppMessagePreview";
import VariablePickerButton from "../process/VariablePickerButton";
import ButtonActionEditor from "../shared/ButtonActionEditor";
import { ButtonAction } from "../../../lib/chatbotTypes";
import VariableSelectorModal from "../process/VariableSelectorModal";

// ── Types ──────────────────────────────────────────────────────────────────

export interface ChatbotFlowNode {
  id: string;
  type:
  | "entryRouter"
  | "message"
  | "question"
  | "template"
  | "condition"
  | "assignHuman"
  | "updateChatStatus"
  | "setTags"
  | "timeDelay"
  | "connectChatbot"
  | "humanHandoff"
  | "fieldUpdate";
  position: { x: number; y: number };
  data: Record<string, any>;
  connections: Array<{ toNodeId: string; fromPort?: string }>;
}

interface CanvasNode {
  id: string;
  type: ChatbotFlowNode["type"];
  label: string;
  x: number;
  y: number;
  config: Record<string, any>;
}

interface CanvasConnection {
  id: string;
  fromId: string;
  fromPort: string;
  toId: string;
}

interface ChatbotFlowBuilderProps {
  bot: Bot;
  employees: { id: string; name: string }[];
  templates: WhatsappTemplate[];
  allBots?: Bot[];
  onClose: () => void;
  onSave: (updatedBot: Bot) => void;
}

// ── Node Visual Config ──────────────────────────────────────────────────────

const NODE_STYLE: Record<
  ChatbotFlowNode["type"],
  { bg: string; border: string; text: string; iconBg: string; activeBorder: string }
> = {
  entryRouter: {
    bg: "bg-warning-50 dark:bg-warning-950/20",
    border: "border-warning-400",
    activeBorder: "border-warning-600",
    text: "text-warning-fg-700 dark:text-warning-fg-400",
    iconBg: "bg-warning-100"
  },
  message: {
    bg: "bg-primary-50 dark:bg-primary-950/20",
    border: "border-primary-300",
    activeBorder: "border-primary-500",
    text: "text-primary-fg-700 dark:text-primary-fg-400",
    iconBg: "bg-primary-100"
  },
  question: {
    bg: "bg-primary-50 dark:bg-primary-950/20",
    border: "border-primary-300",
    activeBorder: "border-primary-500",
    text: "text-primary-fg-700 dark:text-primary-fg-400",
    iconBg: "bg-primary-100"
  },
  template: {
    bg: "bg-accent-indigo-50 dark:bg-accent-indigo-950/20",
    border: "border-accent-indigo-300",
    activeBorder: "border-accent-indigo-500",
    text: "text-accent-indigo-fg-700 dark:text-accent-indigo-fg-400",
    iconBg: "bg-accent-indigo-100"
  },
  condition: {
    bg: "bg-accent-violet-50 dark:bg-accent-violet-950/20",
    border: "border-accent-violet-300",
    activeBorder: "border-accent-violet-500",
    text: "text-accent-violet-fg-700 dark:text-accent-violet-fg-400",
    iconBg: "bg-accent-violet-100"
  },
  humanHandoff: {
    bg: "bg-accent-indigo-50 dark:bg-accent-indigo-950/20",
    border: "border-accent-indigo-300",
    activeBorder: "border-accent-indigo-500",
    text: "text-accent-indigo-fg-700 dark:text-accent-indigo-fg-400",
    iconBg: "bg-accent-indigo-100"
  },
  assignHuman: {
    bg: "bg-accent-indigo-50 dark:bg-accent-indigo-950/20",
    border: "border-accent-indigo-300",
    activeBorder: "border-accent-indigo-500",
    text: "text-accent-indigo-fg-700 dark:text-accent-indigo-fg-400",
    iconBg: "bg-accent-indigo-100"
  },
  updateChatStatus: {
    bg: "bg-accent-purple-50 dark:bg-accent-purple-950/20",
    border: "border-accent-purple-300",
    activeBorder: "border-accent-purple-500",
    text: "text-accent-purple-fg-700 dark:text-accent-purple-fg-400",
    iconBg: "bg-accent-purple-100"
  },
  setTags: {
    bg: "bg-accent-purple-50 dark:bg-accent-purple-950/20",
    border: "border-accent-purple-300",
    activeBorder: "border-accent-purple-500",
    text: "text-accent-purple-fg-700 dark:text-accent-purple-fg-400",
    iconBg: "bg-accent-purple-100"
  },
  timeDelay: {
    bg: "bg-surface-subtle dark:bg-emphasis/20",
    border: "border-line-strong",
    activeBorder: "border-line-max",
    text: "text-fg-secondary dark:text-fg-subtle",
    iconBg: "bg-surface-strong"
  },
  connectChatbot: {
    bg: "bg-accent-indigo-50 dark:bg-accent-indigo-950/20",
    border: "border-accent-indigo-300",
    activeBorder: "border-accent-indigo-500",
    text: "text-accent-indigo-fg-700 dark:text-accent-indigo-fg-400",
    iconBg: "bg-accent-indigo-100"
  },
  fieldUpdate: {
    bg: "bg-accent-teal-50 dark:bg-accent-teal-950/20",
    border: "border-accent-teal-300",
    activeBorder: "border-accent-teal-500",
    text: "text-accent-teal-fg-700 dark:text-accent-teal-fg-400",
    iconBg: "bg-accent-teal-100"
  }
};

const PORT_COLOR: Record<string, string> = {
  default: "#6366f1",
  true: "#10b981",
  false: "#ef4444",
  "choice-0": "#a855f7",
  "choice-1": "#a855f7",
  "choice-2": "#a855f7",
  "choice-3": "#a855f7",
  "choice-4": "#a855f7",
  "choice-5": "#a855f7",
  "choice-6": "#a855f7",
  "choice-7": "#a855f7",
  "choice-8": "#a855f7",
  "choice-9": "#a855f7"
};

const NODE_ICONS: Record<ChatbotFlowNode["type"], React.ReactNode> = {
  entryRouter: <Activity className="w-4 h-4 text-warning-fg-600" />,
  message: <MessageCircle className="w-4 h-4 text-primary-fg-600" />,
  question: <HelpCircle className="w-4 h-4 text-primary-fg-600" />,
  template: <FileText className="w-4 h-4 text-accent-indigo-fg-600" />,
  condition: <GitBranch className="w-4 h-4 text-accent-violet-fg-600" />,
  humanHandoff: <UserCheck className="w-4 h-4 text-accent-indigo-fg-600" />,
  assignHuman: <UserCheck className="w-4 h-4 text-accent-indigo-fg-600" />,
  updateChatStatus: <RefreshCw className="w-4 h-4 text-accent-purple-fg-600" />,
  setTags: <Tag className="w-4 h-4 text-accent-purple-fg-600" />,
  timeDelay: <Clock className="w-4 h-4 text-slate-650" />,
  connectChatbot: <BotIcon className="w-4 h-4 text-accent-indigo-fg-600" />,
  fieldUpdate: <Pencil className="w-4 h-4 text-accent-teal-fg-600" />
};

const NODE_LABELS: Record<ChatbotFlowNode["type"], string> = {
  entryRouter: "Inbound Message Router",
  message: "Send a Message",
  question: "Ask a Question",
  template: "Send a Template",
  condition: "Set a Condition",
  humanHandoff: "Human Handoff (Ask First)",
  assignHuman: "Assign to Human",
  updateChatStatus: "Update Chat Status",
  setTags: "Set Tags",
  timeDelay: "Time Delay",
  connectChatbot: "Connect to Chatbot",
  fieldUpdate: "Update a Field"
};

const CHANNEL_CLASSES: Record<ChannelType, string> = {
  whatsapp: "bg-accent-green-50 border border-accent-green-200 text-accent-green-fg-700 hover:bg-accent-green-100",
  sms: "bg-primary-50 border border-primary-200 text-primary-fg-700 hover:bg-primary-100",
  website: "bg-accent-purple-50 border border-accent-purple-200 text-accent-purple-fg-700 hover:bg-accent-purple-100",
  email: "bg-info-50 border border-info-200 text-info-fg-700 hover:bg-info-100",
  companion: "bg-accent-indigo-50 border border-accent-indigo-200 text-accent-indigo-fg-700 hover:bg-accent-indigo-100",
};

const CHANNEL_LABELS: Record<ChannelType, string> = {
  whatsapp: "WhatsApp",
  sms: "SMS",
  website: "Website",
  email: "Email",
  companion: "Companion",
};

// ── Option Source Constants & Helpers ──────────────────────────────────────

const LIVE_REGISTRIES = [
  { value: "teamMembers", label: "Team Members" },
  { value: "services", label: "Services" },
  { value: "processes", label: "Processes" },
  { value: "providerAvailability", label: "Provider Availability (Real-Time)" }
];

const MODULE_LABELS: Record<string, string> = {
  client: "Client Fields",
  process: "Process Fields",
  appointment: "Appointment Fields",
  call: "Call Fields",
  service: "Service Fields",
  organization: "Organization Fields"
};

function getDynamicOptions(moduleKey: string): { id: string; label: string; value: string }[] {
  return resolveDynamicOptions(moduleKey);
}

function getSelectFields(): { key: string; label: string; module: string }[] {
  try {
    const saved =
      localStorage.getItem("mantra_field_registry_v1") ||
      sessionStorage.getItem("fieldRegistry_v1");
    if (saved) {
      const parsed = JSON.parse(saved);
      const result: { key: string; label: string; module: string }[] = [];
      for (const [mod, fields] of Object.entries(parsed)) {
        for (const f of (fields as any[])) {
          if (f.type === "select" && (f.options?.length ?? 0) > 0) {
            result.push({ key: `${mod}.${f.key}`, label: f.label, module: mod });
          }
        }
      }
      return result;
    }
  } catch { }
  return [];
}

function resolveDynamicSaveField(optionsSource: any): { fieldKey: string } | null {
  if (!optionsSource?.module) return null;
  if (optionsSource.module === "teamMembers") return { fieldKey: "client.responsible" };
  if (optionsSource.module.includes(".")) return { fieldKey: optionsSource.module };
  return null;
}

function getFieldLabel(key: string): string {
  if (!key) return "None selected";
  const selectFields = getSelectFields();
  const match = selectFields.find(f => f.key === key);
  if (match) return `${match.label} (${MODULE_LABELS[match.module] || match.module})`;

  const standard: Record<string, string> = {
    "client.name": "Client Name",
    "client.email": "Client Email",
    "client.phone": "Client Phone",
    "client.status": "Client Status",
    "client.country": "Country",
  };
  return standard[key] || key;
}

export default function ChatbotFlowBuilder({
  bot,
  employees,
  templates,
  allBots = [],
  onClose,
  onSave
}: ChatbotFlowBuilderProps) {
  // ── States ────────────────────────────────────────────────────────────────

  const sanitizeBot = (b: Bot): Bot => ({
    ...b,
    channels: (b.channels || []).filter((c) => c !== "sms"),
  });

  const [botName, setBotName] = useState(bot.name || "Untitled Bot");
  const [isEditingName, setIsEditingName] = useState(false);

  // Subscribe to live field registry updates so labels update live even if drawer is open
  const [, setFieldRegistryVersion] = useState(0);
  useEffect(() => {
    const onFieldsChange = () => setFieldRegistryVersion((v) => v + 1);
    window.addEventListener("mantra_field_registry_updated", onFieldsChange);
    window.addEventListener("storage", onFieldsChange);
    return () => {
      window.removeEventListener("mantra_field_registry_updated", onFieldsChange);
      window.removeEventListener("storage", onFieldsChange);
    };
  }, []);
  const [activeChannels, setActiveChannels] = useState<ChannelType[]>(
    (bot.channels || []).filter((c) => c !== "sms")
  );
  const [botActive, setBotActive] = useState(bot.active);

  // Drawer visibility
  const [testDrawerOpen, setTestDrawerOpen] = useState(false);
  const [advanceDrawerOpen, setAdvanceDrawerOpen] = useState(false);

  // Advanced settings (mirrors Bot fields managed outside the canvas)
  const [advanceSettings, setAdvanceSettings] = useState<Partial<import('./ChatbotTab').Bot>>({
    fallbackMessage: bot.fallbackMessage || "",
    businessHoursEnabled: bot.businessHoursEnabled ?? false,
    businessHoursMode: bot.businessHoursMode || "inherit",
    afterHoursPersonId: bot.afterHoursPersonId || "",
    offlineMessage: bot.offlineMessage || "",
    handoffEnabled: bot.handoffEnabled ?? false,
    handoffKeyword: bot.handoffKeyword || "",
    handoffPersonId: bot.handoffPersonId || "",
    appointmentBookingEnabled: bot.appointmentBookingEnabled ?? false,
    appointmentCampaignId: bot.appointmentCampaignId || "",
    appointmentPersonId: bot.appointmentPersonId || "",
    escalationRules: bot.escalationRules || [],
    templateRules: bot.templateRules || [],
    knowledgeBases: bot.knowledgeBases || [],
    aiModelTier: bot.aiModelTier || "standard",
    aiVoiceStyle: bot.aiVoiceStyle || "neutral",
    siteId: bot.siteId,
    allowedDomains: bot.allowedDomains || [],
    linkedProcessId: bot.linkedProcessId || "",
  });

  // Textarea refs for VariablePickerButton cursor insertion
  const messageTextRef = useRef<HTMLTextAreaElement | null>(null);
  const questionTextRef = useRef<HTMLTextAreaElement | null>(null);
  const fieldValueRef = useRef<HTMLTextAreaElement | null>(null);
  // Per-condition value input refs (keyed nodeId-conditionIdx)
  const conditionValueRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [fieldModalOpen, setFieldModalOpen] = useState(false);

  // Module dropdown portal (for Available option source)
  const [moduleDropdownOpen, setModuleDropdownOpen] = useState(false);
  const [moduleDropdownPos, setModuleDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const moduleTriggerRef = useRef<HTMLButtonElement | null>(null);
  const moduleDropdownPanelRef = useRef<HTMLDivElement | null>(null);

  // Other bots for handoff picker (from props, fallback to localStorage)
  const otherBots = useMemo(() => {
    if (allBots && allBots.length > 0) {
      return allBots.map(sanitizeBot).filter(b => b.id !== bot.id);
    }
    try {
      const raw = localStorage.getItem("chatbotBots");
      if (raw) {
        const all = (JSON.parse(raw) as Bot[]).map(sanitizeBot);
        return all.filter(b => b.id !== bot.id);
      }
    } catch { }
    return [];
  }, [allBots, bot.id]);

  // Select-type custom fields (for Available source module dropdown)
  const selectFields = useMemo(() => getSelectFields(), []);

  // Canvas
  const [nodes, setNodes] = useState<CanvasNode[]>(() => {
    if (bot.flow && bot.flow.nodes && bot.flow.nodes.length > 0) {
      return bot.flow.nodes.map((n) => ({
        id: n.id,
        type: n.type,
        label: NODE_LABELS[n.type],
        x: n.position.x,
        y: n.position.y,
        config: n.data || {}
      }));
    }
    // Default entryRouter node
    return [
      {
        id: "entry-router",
        type: "entryRouter",
        label: NODE_LABELS["entryRouter"],
        x: 350,
        y: 120,
        config: {
          showReturningStage: true,
          processesOrder: [...availableProcesses],
          excludedProcesses: [],
          newContactPrompt: "Hi! How can I help you today?",
          returningContactPrompt: 'Welcome back! You\'re currently in "{{processName}}" — {{stageName}}.',
          processButtonLabels: {}
        }
      }
    ];
  });

  const [connections, setConnections] = useState<CanvasConnection[]>(() => {
    if (bot.flow && bot.flow.nodes) {
      const conns: CanvasConnection[] = [];
      bot.flow.nodes.forEach((node) => {
        if (node.connections) {
          node.connections.forEach((c, idx) => {
            conns.push({
              id: `conn-${node.id}-${c.toNodeId}-${idx}`,
              fromId: node.id,
              fromPort: c.fromPort || "default",
              toId: c.toNodeId
            });
          });
        }
      });
      return conns;
    }
    return [];
  });

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0, panX: 0, panY: 0 });

  const [isHandToolActive, setIsHandToolActive] = useState(false);
  const [isSpacePressed, setIsSpacePressed] = useState(false);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [draggingOffset, setDraggingOffset] = useState({ x: 0, y: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Connection Drawing
  const [drawingConn, setDrawingConn] = useState<{
    fromId: string;
    fromPort: string;
    x: number;
    y: number;
  } | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Sidebar controls
  const [search, setSearch] = useState("");
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set());

  // Config right panel
  const [configNode, setConfigNode] = useState<CanvasNode | null>(null);

  // History for Undo/Redo
  const [history, setHistory] = useState<{ nodes: CanvasNode[]; connections: CanvasConnection[] }[]>([]);
  const [future, setFuture] = useState<{ nodes: CanvasNode[]; connections: CanvasConnection[] }[]>([]);

  const canvasRef = useRef<HTMLDivElement>(null);
  const NODE_W = 220;
  const NODE_H = 72;

  // Space key detection for hand tool
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setIsSpacePressed(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpacePressed(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // ── History Helpers ────────────────────────────────────────────────────────

  const snapshot = useCallback(() => {
    setHistory((h) => [...h.slice(-30), { nodes: [...nodes], connections: [...connections] }]);
    setFuture([]);
  }, [nodes, connections]);

  const undo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setFuture((f) => [{ nodes, connections }, ...f]);
    setHistory((h) => h.slice(0, -1));
    setNodes(prev.nodes);
    setConnections(prev.connections);
  };

  const redo = () => {
    if (!future.length) return;
    const next = future[0];
    setHistory((h) => [...h, { nodes, connections }]);
    setFuture((f) => f.slice(1));
    setNodes(next.nodes);
    setConnections(next.connections);
  };

  // ── Core CRUD ──────────────────────────────────────────────────────────────

  const addNode = (type: ChatbotFlowNode["type"]) => {
    snapshot();
    const id = `node-${type}-${Date.now()}`;

    // Default configuration based on type
    let config: Record<string, any> = {};
    if (type === "message") {
      config = { messageType: "text", text: "Hello! This is a message." };
    } else if (type === "question") {
      config = { questionType: "open", text: "Please enter your response:", buttons: ["Yes", "No"], listItems: [] };
    } else if (type === "template") {
      config = { templateId: templates[0]?.id || "" };
    } else if (type === "condition") {
      config = { conditions: [{ variable: "name", operator: "equals", value: "" }] };
    } else if (type === "assignHuman") {
      config = { employeeId: "" };
    } else if (type === "fieldUpdate") {
      config = { fieldKey: "", value: "" };
    } else if (type === "updateChatStatus") {
      config = { status: "Open" };
    } else if (type === "setTags") {
      config = { tags: [] };
    } else if (type === "timeDelay") {
      config = { duration: 1, unit: "Minute" };
    } else if (type === "connectChatbot") {
      config = { targetBotId: "" };
    }

    const newNode: CanvasNode = {
      id,
      type,
      label: NODE_LABELS[type],
      x: 400 - pan.x / zoom + Math.random() * 40 - 20,
      y: 200 - pan.y / zoom + Math.random() * 40 - 20,
      config
    };

    setNodes((prev) => [...prev, newNode]);
    setSelectedId(id);
  };

  const deleteNode = (id: string) => {
    if (id === "entry-router") return; // Non-deletable
    snapshot();
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setConnections((prev) => prev.filter((c) => c.fromId !== id && c.toId !== id));
    if (selectedId === id) setSelectedId(null);
    if (configNode?.id === id) setConfigNode(null);
  };

  const updateNodeConfig = (id: string, patch: Record<string, any>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, config: { ...n.config, ...patch } } : n))
    );
    if (configNode && configNode.id === id) {
      setConfigNode((prev) => (prev ? { ...prev, config: { ...prev.config, ...patch } } : null));
    }
  };

  // ── Ports & Routing ────────────────────────────────────────────────────────

  const getOutputPorts = (node: CanvasNode): Array<{ port: string; label: string }> => {
    // connectChatbot is terminal — control fully transfers, no outgoing ports are drawn
    if (node.type === "connectChatbot") return [];

    if (node.type === "question") {
      const qType = node.config.questionType || "open";
      const mode = node.config.optionsSource?.mode;
      const module = node.config.optionsSource?.module;

      // Provider Availability: single shared connector for any slot
      if (mode === "available" && module === "providerAvailability") {
        return [{ port: "any", label: "Any slot selected →" }];
      }

      if (qType === "buttons") {
        const buttons = node.config.buttons || [];
        return buttons.map((b: any, i: number) => {
          const label = typeof b === "string" ? b : (b?.label || `Button ${i + 1}`);
          return { port: `choice-${i}`, label };
        });
      }
      if (qType === "list") {
        const items = node.config.listItems || [];
        return items.map((item: string, i: number) => ({
          port: `choice-${i}`,
          label: item || `Item ${i + 1}`
        }));
      }
      return [{ port: "default", label: "" }];
    }
    if (node.type === "condition") {
      return [
        { port: "true", label: "True / Yes" },
        { port: "false", label: "False / No" }
      ];
    }
    return [{ port: "default", label: "" }];
  };

  const getPortXY = (nodeId: string, port: string, isInput: boolean) => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return { x: 0, y: 0 };
    if (isInput) {
      return { x: node.x + NODE_W / 2, y: node.y };
    }
    const ports = getOutputPorts(node);
    if (ports.length === 1) {
      return { x: node.x + NODE_W / 2, y: node.y + NODE_H };
    }
    const idx = ports.findIndex((p) => p.port === port);
    if (idx === -1) {
      return { x: node.x + NODE_W / 2, y: node.y + NODE_H };
    }
    const spacing = NODE_W / (ports.length + 1);
    return { x: node.x + spacing * (idx + 1), y: node.y + NODE_H };
  };

  // ── Connection Logic ───────────────────────────────────────────────────────

  const addConnection = (fromId: string, fromPort: string, toId: string) => {
    if (fromId === toId) return;
    const exists = connections.some(
      (c) => c.fromId === fromId && c.fromPort === fromPort && c.toId === toId
    );
    if (exists) return;

    snapshot();
    const newConn: CanvasConnection = {
      id: `conn-${fromId}-${toId}-${fromPort}`,
      fromId,
      fromPort,
      toId
    };
    setConnections((prev) => [...prev, newConn]);
  };

  const deleteConnection = (id: string) => {
    snapshot();
    setConnections((prev) => prev.filter((c) => c.id !== id));
  };

  // ── Canvas Interaction ─────────────────────────────────────────────────────

  const canvasToWorld = (screenX: number, screenY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (screenX - rect.left - pan.x) / zoom,
      y: (screenY - rect.top - pan.y) / zoom
    };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    const activeHand = isHandToolActive || isSpacePressed;
    if (e.button === 1 || (e.button === 0 && e.altKey) || (e.button === 0 && activeHand)) {
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y });
      e.preventDefault();
    } else {
      setSelectedId(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: panStart.panX + (e.clientX - panStart.x),
        y: panStart.panY + (e.clientY - panStart.y)
      });
    }
    if (draggingId) {
      const world = canvasToWorld(e.clientX, e.clientY);
      setNodes((prev) =>
        prev.map((n) =>
          n.id === draggingId
            ? { ...n, x: Math.round(world.x - draggingOffset.x), y: Math.round(world.y - draggingOffset.y) }
            : n
        )
      );
    }
    if (drawingConn) {
      setMousePos(canvasToWorld(e.clientX, e.clientY));
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setDraggingId(null);
    setDrawingConn(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom((z) => Math.min(2, Math.max(0.25, z * factor)));
  };

  const fitToScreen = () => {
    if (nodes.length === 0) return;
    const minX = Math.min(...nodes.map((n) => n.x));
    const minY = Math.min(...nodes.map((n) => n.y));
    const maxX = Math.max(...nodes.map((n) => n.x + NODE_W));
    const maxY = Math.max(...nodes.map((n) => n.y + NODE_H));
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const zx = rect.width / (maxX - minX + 100);
    const zy = rect.height / (maxY - minY + 100);
    const newZoom = Math.min(1, Math.min(zx, zy));
    setZoom(newZoom);
    setPan({
      x: (rect.width - (maxX - minX) * newZoom) / 2 - minX * newZoom,
      y: (rect.height - (maxY - minY) * newZoom) / 2 - minY * newZoom
    });
  };

  const autoArrange = () => {
    snapshot();
    const arranged = [...nodes];
    const startIdx = arranged.findIndex((n) => n.id === "entry-router");
    if (startIdx !== -1) {
      arranged[startIdx] = { ...arranged[startIdx], x: 350, y: 50 };
    }
    let y = 180;
    arranged.forEach((n, i) => {
      if (n.id === "entry-router") return;
      arranged[i] = { ...n, x: 350, y };
      y += 140;
    });
    setNodes(arranged);
  };

  const bezierPath = (x1: number, y1: number, x2: number, y2: number) => {
    const cy = (y1 + y2) / 2;
    return `M ${x1} ${y1} C ${x1} ${cy}, ${x2} ${cy}, ${x2} ${y2}`;
  };

  const onNodeMouseDown = (e: React.MouseEvent, node: CanvasNode) => {
    if ((e.target as HTMLElement).closest("[data-port]")) return;
    e.stopPropagation();
    setSelectedId(node.id);
    if (node.id === "entry-router") return; // Non-draggable
    const world = canvasToWorld(e.clientX, e.clientY);
    setDraggingId(node.id);
    setDraggingOffset({ x: world.x - node.x, y: world.y - node.y });
  };

  // ── Palette Data ───────────────────────────────────────────────────────────

  const PALETTE_SECTIONS = [
    {
      id: "messages",
      label: "Message Nodes",
      collapsible: false,
      nodes: [
        { type: "message" as const, label: "Send a Message", icon: <MessageCircle className="w-4 h-4" />, desc: "Compose Text, Image, Video replies" },
        { type: "question" as const, label: "Ask a Question", icon: <HelpCircle className="w-4 h-4" />, desc: "Collect free text responses or choices" },
        { type: "template" as const, label: "Send a Template", icon: <FileText className="w-4 h-4" />, desc: "Reference pre-approved global templates" },
        { type: "condition" as const, label: "Set a Condition", icon: <GitBranch className="w-4 h-4" />, desc: "Split flow on criteria rules" },
        { type: "connectChatbot" as const, label: "Connect to Chatbot", icon: <BotIcon className="w-4 h-4" />, desc: "Hand off the conversation to another bot" }
      ]
    },
    {
      id: "operations",
      label: "Operations",
      collapsible: true,
      nodes: [
        { type: "assignHuman" as const, label: "Assign to Human", icon: <UserCheck className="w-4 h-4" />, desc: "Escalate chat thread to human staff" },
        { type: "fieldUpdate" as const, label: "Update a Field", icon: <Pencil className="w-4 h-4" />, desc: "Write a value into any client or process field" },
        { type: "updateChatStatus" as const, label: "Update Chat Status", icon: <RefreshCw className="w-4 h-4" />, desc: "Change context ticket category" },
        { type: "setTags" as const, label: "Set Tags", icon: <Tag className="w-4 h-4" />, desc: "Affix tags filters to caller metadata" },
        { type: "timeDelay" as const, label: "Time Delay", icon: <Clock className="w-4 h-4" />, desc: "Pause flow progression for interval duration" }
      ]
    }
  ];

  const handleSave = () => {
    // Validate chatbotHandoff references
    let allBots: Bot[] = [];
    try {
      const raw = localStorage.getItem("chatbotBots");
      if (raw) {
        allBots = (JSON.parse(raw) as Bot[]).map(sanitizeBot);
      }
    } catch { }

    for (const node of nodes) {
      if (node.type === "connectChatbot") {
        const targetBotId = node.config?.targetBotId;
        if (targetBotId) {
          if (targetBotId === bot.id) {
            alert(`Validation Error on "${node.label}": A chatbot cannot hand off to itself. Please select a different target bot.`);
            return;
          }
          const exists = allBots.some(b => b.id === targetBotId);
          if (!exists) {
            alert(`Validation Warning on "${node.label}": The target chatbot no longer exists. Please reconfigure the handoff before saving.`);
            return;
          }
        }
      }
    }

    // 1. Compile nodes into Bot Flow builder formats
    const chatbotNodes: ChatbotFlowNode[] = nodes.map((node) => {
      // Find outbound connections from this node
      const matchingConns = connections.filter((c) => c.fromId === node.id);
      const formattedConns = matchingConns.map((c) => ({
        toNodeId: c.toId,
        fromPort: c.fromPort === "default" ? undefined : c.fromPort
      }));

      return {
        id: node.id,
        type: node.type,
        position: { x: node.x, y: node.y },
        data: node.config,
        connections: formattedConns
      };
    });

    const updatedBot: Bot = {
      ...bot,
      ...advanceSettings,
      name: botName,
      channels: activeChannels,
      active: botActive,
      flow: {
        nodes: chatbotNodes
      }
    };

    onSave(updatedBot);
  };

  const getCleanedTitle = (text: string) => {
    if (!text) return "Unconfigured";
    return text.length > 30 ? text.substring(0, 30) + "..." : text;
  };

  // Compile live in-editor draft of the bot to pass to the test panel in real time
  const draftBot: Bot = {
    ...bot,
    ...advanceSettings,
    name: botName,
    channels: activeChannels,
    active: botActive,
    flow: {
      nodes: nodes.map((node) => {
        const matchingConns = connections.filter((c) => c.fromId === node.id);
        return {
          id: node.id,
          type: node.type,
          position: { x: node.x, y: node.y },
          data: node.config,
          connections: matchingConns.map((c) => ({
            toNodeId: c.toId,
            fromPort: c.fromPort === "default" ? undefined : c.fromPort
          }))
        };
      })
    }
  };

  return (
    <div className="flex h-[calc(100vh-140px)] flex-col bg-surface-subtle overflow-hidden select-none">
      {/* ── TOP HEADER ── */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-line-alt bg-surface z-15 shrink-0 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-fg-muted-alt hover:text-fg-alt hover:bg-surface-muted-alt rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {isEditingName ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                className="px-3 py-1.5 border border-line-strong-alt rounded-lg text-lg font-bold bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500"
                onBlur={() => setIsEditingName(false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setIsEditingName(false);
                }}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setIsEditingName(false)}
                className="p-1 text-accent-green-fg-600 hover:bg-accent-green-50 rounded"
              >
                <Check className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                {botName}
              </h1>
              <button
                type="button"
                onClick={() => setIsEditingName(true)}
                className="p-1 text-fg-subtle-alt hover:text-fg-tertiary-alt rounded hover:bg-gray-150 transition-colors"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Channels selection row */}
          <div className="flex items-center gap-2 border-l pl-4 border-line-alt">
            {(["whatsapp", "website"] as const).map((ch) => {
              const isActive = activeChannels.includes(ch);
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    setActiveChannels((prev) =>
                      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
                    );
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-full border transition-all cursor-pointer ${isActive
                      ? CHANNEL_CLASSES[ch] + " border-transparent scale-[1.02] shadow-sm font-bold"
                      : "bg-surface border-line-alt text-fg-subtle-alt hover:bg-surface-subtle"
                    }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {isActive ? "✓ " : ""}
                  {CHANNEL_LABELS[ch]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span
              className="text-xs text-fg-muted-alt font-semibold uppercase tracking-wider"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Active Status
            </span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={botActive}
                onChange={(e) => setBotActive(e.target.checked)}
              />
              <div className="w-11 h-6 bg-surface-strong-alt peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-line-surface after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line-strong-alt after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent-green-500" />
            </label>
          </div>

          <button
            type="button"
            onClick={() => setTestDrawerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-accent-purple-fg-700 bg-accent-purple-50 border border-accent-purple-200 rounded-lg hover:bg-accent-purple-100 transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <FlaskConical className="w-4 h-4" />
            Test Bot
          </button>
          <button
            type="button"
            onClick={() => setAdvanceDrawerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-fg-secondary-alt bg-surface-subtle border border-line-alt rounded-lg hover:bg-surface-muted-alt transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <Settings className="w-4 h-4" />
            Settings
          </button>
          <Button variant="primary" size="sm" onClick={handleSave} className="flex items-center gap-1.5 cursor-pointer">
            <Save className="w-4 h-4" />
            Save Flow
          </Button>
        </div>
      </div>

      {/* ── MAIN WORKSPACE ── */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* ── LEFT SIDEBAR: Node palette ── */}
        <div className="w-60 bg-surface border-r border-line-alt flex flex-col shrink-0 overflow-hidden">
          <div className="p-4 border-b border-line-subtle-alt">
            <label className="block text-xs font-bold text-fg-subtle-alt uppercase tracking-wider mb-2">
              Add Steps
            </label>
            <input
              type="text"
              placeholder="Search steps..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-3 py-1.5 border border-line-alt rounded-lg text-xs bg-surface-subtle focus:outline-none focus:bg-surface"
            />
          </div>

          <div className="flex-1 overflow-y-auto">
            {PALETTE_SECTIONS.map((section) => {
              const collapsed = collapsedCats.has(section.id);
              const nodesFiltered = section.nodes.filter(
                (n) =>
                  !search ||
                  n.label.toLowerCase().includes(search.toLowerCase()) ||
                  n.desc.toLowerCase().includes(search.toLowerCase())
              );

              if (nodesFiltered.length === 0) return null;

              return (
                <div key={section.id} className="border-b border-line-subtle-alt">
                  {section.collapsible ? (
                    <button
                      onClick={() =>
                        setCollapsedCats((s) => {
                          const n = new Set(s);
                          n.has(section.id) ? n.delete(section.id) : n.add(section.id);
                          return n;
                        })
                      }
                      className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-surface-subtle text-left cursor-pointer"
                    >
                      <span className="text-xs font-bold text-fg-subtle-alt uppercase tracking-wider font-semibold">
                        {section.label}
                      </span>
                      {collapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 text-fg-subtle-alt" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt" />
                      )}
                    </button>
                  ) : (
                    <div className="px-4 py-2.5">
                      <span className="text-xs font-bold text-fg-subtle-alt uppercase tracking-wider font-semibold">
                        {section.label}
                      </span>
                    </div>
                  )}

                  {!collapsed && (
                    <div className="px-2 pb-3 space-y-1">
                      {nodesFiltered.map((n) => (
                        <button
                          key={n.type}
                          onClick={() => addNode(n.type)}
                          className="w-full text-left flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-primary-50/50 hover:text-primary-fg-600 transition-colors group cursor-pointer"
                        >
                          <span className="flex-shrink-0 p-1.5 rounded-md bg-surface-muted-alt text-fg-muted-alt group-hover:bg-primary-100 group-hover:text-primary-fg-600 transition-colors">
                            {n.icon}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-fg-secondary-alt group-hover:text-primary-fg-700 transition-colors">
                              {n.label}
                            </p>
                            <p className="text-[10px] text-fg-subtle-alt truncate leading-snug">
                              {n.desc}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── CENTER CANVAS ── */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
          {/* Zoom/Arrange toolbar */}
          <div className="absolute bottom-4 left-4 flex items-center gap-1.5 bg-surface rounded-xl border border-line-alt shadow-lg p-1.5 z-20">
            <button
              onClick={undo}
              disabled={!history.length}
              title="Undo"
              className="p-1.5 rounded hover:bg-gray-150 disabled:opacity-30 transition-colors cursor-pointer"
            >
              <Undo2 className="w-4 h-4 text-fg-tertiary-alt" />
            </button>
            <button
              onClick={redo}
              disabled={!future.length}
              title="Redo"
              className="p-1.5 rounded hover:bg-gray-150 disabled:opacity-30 transition-colors cursor-pointer"
            >
              <Redo2 className="w-4 h-4 text-fg-tertiary-alt" />
            </button>
            <div className="w-px h-4 bg-surface-strong-alt mx-1" />
            <button
              onClick={() => setZoom((z) => Math.min(2, z * 1.2))}
              title="Zoom In"
              className="p-1.5 rounded hover:bg-gray-150 transition-colors cursor-pointer"
            >
              <ZoomIn className="w-4 h-4 text-fg-tertiary-alt" />
            </button>
            <span className="text-xs text-fg-muted-alt w-10 text-center font-medium">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.max(0.25, z * 0.8))}
              title="Zoom Out"
              className="p-1.5 rounded hover:bg-gray-150 transition-colors cursor-pointer"
            >
              <ZoomOut className="w-4 h-4 text-fg-tertiary-alt" />
            </button>
            <button
              onClick={fitToScreen}
              title="Fit to Screen"
              className="p-1.5 rounded hover:bg-gray-150 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4 text-fg-tertiary-alt" />
            </button>
            <button
              onClick={autoArrange}
              title="Auto Arrange Nodes"
              className="p-1.5 rounded hover:bg-gray-150 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-fg-tertiary-alt" />
            </button>
            <button
              onClick={() => setIsHandToolActive(!isHandToolActive)}
              title="Hand Tool (Hold Space)"
              className={`p-1.5 rounded transition-colors cursor-pointer ${isHandToolActive ? "bg-primary-50 text-primary-fg-600" : "hover:bg-gray-150"
                }`}
            >
              <Hand className="w-4 h-4 text-fg-tertiary-alt" />
            </button>
          </div>

          {/* Actual Canvas */}
          <div
            ref={canvasRef}
            className={`flex-1 relative overflow-hidden bg-surface-subtle select-none ${isHandToolActive || isSpacePressed ? (isPanning ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
              }`}
            style={{
              background: "radial-gradient(circle, #e2e8f0 1px, transparent 1px) 0 0 / 20px 20px"
            }}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
          >
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: "0 0",
                position: "absolute",
                top: 0,
                left: 0,
                width: 4000,
                height: 3000
              }}
            >
              {/* SVG Connections Overlay */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible">
                {connections.map((conn) => {
                  const from = getPortXY(conn.fromId, conn.fromPort, false);
                  const to = getPortXY(conn.toId, "default", true);
                  const color = PORT_COLOR[conn.fromPort] || "#6366f1";
                  const midX = (from.x + to.x) / 2;
                  const midY = (from.y + to.y) / 2;

                  return (
                    <g key={conn.id}>
                      <path
                        d={bezierPath(from.x, from.y, to.x, to.y)}
                        fill="none"
                        stroke={color}
                        strokeWidth={2.5}
                        strokeOpacity={0.7}
                        markerEnd="url(#arrow-head)"
                      />
                      {/* Clickable zone for deletion */}
                      <path
                        d={bezierPath(from.x, from.y, to.x, to.y)}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={14}
                        className="cursor-pointer pointer-events-stroke"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteConnection(conn.id);
                        }}
                      />
                    </g>
                  );
                })}

                <defs>
                  <marker
                    id="arrow-head"
                    markerWidth="8"
                    markerHeight="8"
                    refX="6"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0,0 L0,6 L8,3 z" fill="#6366f1" />
                  </marker>
                </defs>

                {drawingConn && (
                  <path
                    d={bezierPath(drawingConn.x, drawingConn.y, mousePos.x, mousePos.y)}
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth={2}
                    strokeDasharray="6 3"
                    opacity={0.6}
                  />
                )}
              </svg>

              {/* Canvas Nodes */}
              {nodes.map((node) => {
                const style = NODE_STYLE[node.type] || NODE_STYLE.message;
                const ports = getOutputPorts(node);
                const isSelected = selectedId === node.id;
                const isEntry = node.type === "entryRouter";

                return (
                  <div
                    key={node.id}
                    style={{
                      position: "absolute",
                      left: node.x,
                      top: node.y,
                      width: NODE_W,
                      zIndex: isSelected ? 10 : 1
                    }}
                    onMouseDown={(e) => onNodeMouseDown(e, node)}
                    onDoubleClick={() => {
                      if (node.type !== "entryRouter" || node.id === "entry-router") {
                        setConfigNode(node);
                      }
                    }}
                  >
                    {/* Input port */}
                    {!isEntry && (
                      <div
                        data-port="input"
                        className="w-3.5 h-3.5 bg-surface border-2 border-accent-indigo-500 rounded-full cursor-crosshair absolute left-1/2 -translate-x-1/2 -translate-y-1.5 z-2 transition-all hover:scale-125"
                        onMouseUp={() => {
                          if (drawingConn) {
                            addConnection(drawingConn.fromId, drawingConn.fromPort, node.id);
                          }
                        }}
                      />
                    )}

                    {/* Node floating starting tag for entry point */}
                    {isEntry && (
                      <div className="absolute top-[-26px] left-1/2 -translate-x-1/2 bg-emphasis-alt text-fg-on-emphasis font-bold text-[9px] px-2 py-0.5 rounded uppercase tracking-wider shadow-sm flex items-center gap-1 select-none pointer-events-none">
                        <span>Entry Point</span>
                        <div className="absolute bottom-[-3px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-emphasis-alt rotate-45" />
                      </div>
                    )}

                    {/* Node Card */}
                    <div
                      className={`rounded-xl border-[2px] bg-surface shadow-sm transition-all select-none cursor-move ${isEntry ? "border-[3px] " + style.border : style.border
                        } ${isSelected
                          ? `ring-2 ring-primary-500 ring-offset-2 ${style.activeBorder}`
                          : "hover:shadow-md"
                        }`}
                      style={{ minHeight: NODE_H }}
                    >
                      <div className="px-3 py-2.5 flex items-center gap-2.5">
                        <span
                          className={`flex-shrink-0 p-1.5 rounded-lg text-fg-secondary-alt ${style.iconBg}`}
                        >
                          {NODE_ICONS[node.type]}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p
                            className="text-xs font-bold text-fg-soft-alt2 truncate"
                            style={{ fontFamily: "DM Sans, sans-serif" }}
                          >
                            {node.label}
                          </p>
                          <p
                            className="text-[10px] text-fg-subtle-alt truncate mt-0.5"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            {node.type === "message"
                              ? getCleanedTitle(node.config.text)
                              : node.type === "question"
                                ? getCleanedTitle(node.config.text)
                                : node.type === "template"
                                  ? templates.find((t) => t.id === node.config.templateId)?.name ||
                                  "Template message"
                                  : node.type === "condition"
                                    ? `${node.config.conditions?.length || 0} Criteria`
                                    : node.type === "assignHuman"
                                      ? employees.find((e) => e.id === node.config.employeeId)?.name ||
                                      "Unassigned"
                                      : node.type === "fieldUpdate"
                                        ? `Update: ${getFieldLabel(node.config.fieldKey)}`
                                        : node.type === "timeDelay"
                                          ? `${node.config.duration} ${node.config.unit}`
                                          : node.type === "connectChatbot"
                                            ? `Handoff: ${otherBots.find(b => b.id === node.config.targetBotId)?.name || "Unassigned"}`
                                            : "Double-click to set params"}
                          </p>
                        </div>

                        {/* Node Actions */}
                        {!isEntry && isSelected && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteNode(node.id);
                            }}
                            className="flex-shrink-0 p-0.5 rounded text-fg-subtle-alt hover:text-danger-fg-500 hover:bg-danger-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {isSelected && (
                        <div
                          className="px-3 pb-2 text-[10px] text-primary-fg-500 font-semibold cursor-pointer hover:text-primary-fg-700"
                          onClick={() => setConfigNode(node)}
                        >
                          Double-click to configure →
                        </div>
                      )}
                    </div>

                    {/* Output ports */}
                    <div className="absolute bottom-[-7px] left-0 right-0 flex justify-around pointer-events-none">
                      {ports.map((p, idx) => {
                        const color = PORT_COLOR[p.port] || "#6366f1";
                        return (
                          <div
                            key={p.port}
                            data-port={p.port}
                            className="w-3.5 h-3.5 bg-surface border-2 rounded-full cursor-crosshair relative transition-all hover:scale-125 pointer-events-auto"
                            style={{ borderColor: color }}
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              const pos = getPortXY(node.id, p.port, false);
                              setDrawingConn({
                                fromId: node.id,
                                fromPort: p.port,
                                x: pos.x,
                                y: pos.y
                              });
                              setMousePos(pos);
                            }}
                          >
                            {p.label && (
                              <span
                                className="absolute top-[16px] left-1/2 -translate-x-1/2 text-[8px] font-bold tracking-tight bg-surface/80 px-1 py-0.5 rounded border border-line-subtle-alt"
                                style={{ color }}
                              >
                                {p.label}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── RIGHT CONFIG PANEL ── */}
        {configNode && (
          <>
            <div className="fixed inset-0 bg-scrim/30 z-40" onClick={() => setConfigNode(null)} />
            <div className="fixed top-0 right-0 h-full z-50 flex flex-col bg-surface border-l border-line-alt shadow-2xl overflow-hidden" style={{ width: "40vw" }}>
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-150 flex-shrink-0 bg-surface-subtle">
                <div>
                  <p className="text-sm font-bold text-fg-soft-alt2" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Configure Step
                  </p>
                  <p className="text-xs text-fg-muted-alt mt-0.5">{configNode.label}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfigNode(null)}
                  className="p-1 rounded hover:bg-surface-strong-alt transition-colors"
                >
                  <X className="w-5 h-5 text-fg-subtle-alt" />
                </button>
              </div>

              {/* Config Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* ENTRY ROUTER CONFIG */}
                {configNode.type === "entryRouter" && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-fg-secondary-alt uppercase tracking-wider">
                        Direction
                      </label>
                      {(() => {
                        const directionOptions = [
                          {
                            value: "inbound" as const,
                            title: "Trigger when message is received",
                            desc: "Bot responds when a contact messages first.",
                          },
                          {
                            value: "outbound" as const,
                            title: "Trigger when message needs to be sent",
                            desc: "Bot auto-initiates the conversation.",
                          },
                        ];
                        return (
                          <div className="grid grid-cols-2 gap-3">
                            {directionOptions.map((opt) => {
                              const isActive = (configNode.config.direction ?? "inbound") === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => updateNodeConfig(configNode.id, { direction: opt.value })}
                                  className={`text-left p-4 rounded-xl border-2 transition-all ${isActive
                                      ? "border-warning-500 bg-warning-50 shadow-sm"
                                      : "border-line-alt bg-surface hover:border-line-strong-alt"
                                    }`}
                                >
                                  <p
                                    className={`text-sm font-bold leading-snug ${isActive ? "text-warning-fg-700" : "text-fg-soft-alt2"
                                      }`}
                                    style={{ fontFamily: "DM Sans, sans-serif" }}
                                  >
                                    {opt.title}
                                  </p>
                                  <p
                                    className="text-[11px] text-fg-muted-alt mt-1 leading-relaxed"
                                    style={{ fontFamily: "Outfit, sans-serif" }}
                                  >
                                    {opt.desc}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* SEND MESSAGE CONFIG */}
                {configNode.type === "message" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                        Message Type
                      </label>
                      <select
                        value={configNode.config.messageType || "text"}
                        onChange={(e) => updateNodeConfig(configNode.id, { messageType: e.target.value })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm bg-surface"
                      >
                        <option value="text">Text Message</option>
                        <option value="image">Image Attachment</option>
                        <option value="video">Video Attachment</option>
                        <option value="audio">Audio Attachment</option>
                        <option value="document">Document Attachment</option>
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider">
                          {configNode.config.messageType === "text" ? "Message Body Text" : "Caption / Body Text"}
                        </label>
                        <VariablePickerButton
                          targetRef={messageTextRef}
                          value={configNode.config.text || ""}
                          onChange={(v) => updateNodeConfig(configNode.id, { text: v })}
                          label="{ } Insert Variable"
                          mode="insert"
                        />
                      </div>
                      <textarea
                        ref={messageTextRef}
                        rows={4}
                        value={configNode.config.text || ""}
                        onChange={(e) => updateNodeConfig(configNode.id, { text: e.target.value })}
                        placeholder="Type chatbot reply..."
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs font-medium focus:ring-1 focus:ring-primary-500 resize-none text-fg-secondary-alt bg-surface"
                      />
                    </div>

                    {configNode.config.messageType !== "text" && (
                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider">
                          Media Asset URL
                        </label>
                        <input
                          type="url"
                          value={configNode.config.mediaUrl || ""}
                          onChange={(e) => updateNodeConfig(configNode.id, { mediaUrl: e.target.value })}
                          placeholder="https://example.com/file.jpg"
                          className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs text-fg-secondary-alt bg-surface"
                        />
                        {configNode.config.messageType === "document" && (
                          <input
                            type="text"
                            value={configNode.config.fileName || ""}
                            onChange={(e) => updateNodeConfig(configNode.id, { fileName: e.target.value })}
                            placeholder="File display name (e.g. Invoice.pdf)"
                            className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs text-fg-secondary-alt bg-surface"
                          />
                        )}
                      </div>
                    )}

                    {/* Live WhatsApp-style preview */}
                    <WhatsAppMessagePreview
                      botName={botName}
                      messageType={configNode.config.messageType || "text"}
                      text={configNode.config.text || ""}
                      mediaUrl={configNode.config.mediaUrl}
                      fileName={configNode.config.fileName}
                    />
                  </div>
                )}

                {/* ASK QUESTION CONFIG */}
                {configNode.type === "question" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                        Question Type
                      </label>
                      <select
                        value={configNode.config.questionType || "open"}
                        onChange={(e) => updateNodeConfig(configNode.id, { questionType: e.target.value })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm bg-surface"
                      >
                        <option value="open">Open Question (free text)</option>
                        <option value="buttons">Buttons (max 3 choices)</option>
                        <option value="list">List (max 10 choices)</option>
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider">
                          Question Prompt Text
                        </label>
                        <VariablePickerButton
                          targetRef={questionTextRef}
                          value={configNode.config.text || ""}
                          onChange={(v) => updateNodeConfig(configNode.id, { text: v })}
                          label="{ } Insert Variable"
                          moduleFilter={["client", "process"]}
                          mode="insert"
                        />
                      </div>
                      <textarea
                        ref={questionTextRef}
                        rows={3}
                        value={configNode.config.text || ""}
                        onChange={(e) => updateNodeConfig(configNode.id, { text: e.target.value })}
                        placeholder="Type question prompt..."
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs font-medium focus:ring-1 focus:ring-primary-500 resize-none text-fg-secondary-alt bg-surface"
                      />
                    </div>

                    {/* ── Option Source (buttons & list only) ─────────────────── */}
                    {(configNode.config.questionType === "buttons" || configNode.config.questionType === "list") && (
                      <div className="space-y-3 pt-1">
                        {/* Segmented control */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider">
                              Option Source
                            </label>
                            <InfoTooltip text="Static lets you type manual choices. Available fetches options dynamically from real-time resources." />
                          </div>
                          <div className="flex p-1 bg-surface-muted rounded-lg border border-line">
                            {(["static", "available"] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => {
                                  if (m === "static") {
                                    updateNodeConfig(configNode.id, { optionsSource: { mode: "static" } });
                                  } else {
                                    const mod = "teamMembers";
                                    const opts = getDynamicOptions(mod);
                                    const labels = opts.map(o => o.label);
                                    const isBtn = configNode.config.questionType === "buttons";
                                    const nextSource = { mode: "available", module: mod };
                                    const resolvedSave = resolveDynamicSaveField(nextSource);
                                    updateNodeConfig(configNode.id, {
                                      optionsSource: nextSource,
                                      saveResponseField: resolvedSave?.fieldKey,
                                      buttons: isBtn ? labels.slice(0, 3) : undefined,
                                      listItems: !isBtn ? labels.slice(0, 10) : undefined
                                    });
                                  }
                                }}
                                className={`flex-1 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer capitalize ${(m === "static" && (!configNode.config.optionsSource || configNode.config.optionsSource?.mode === "static")) ||
                                    (m !== "static" && configNode.config.optionsSource?.mode === m)
                                    ? "bg-surface text-fg-soft-alt2 shadow-sm border border-line-alt"
                                    : "text-fg-muted-alt hover:text-fg-secondary-alt"
                                  }`}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* ── STATIC: manual text editors ── */}
                        {(!configNode.config.optionsSource || configNode.config.optionsSource?.mode === "static") && (
                          <>
                            {configNode.config.questionType === "buttons" && (
                              <div className="space-y-2">
                                <ButtonActionEditor
                                  buttons={(() => {
                                    const raw: Array<ButtonAction | string> = configNode.config.buttons || [];
                                    return raw.map((b, i) =>
                                      typeof b === "string"
                                        ? { id: `btn-${i}`, label: b, actionType: "quick_reply" as const, value: "" }
                                        : { id: b.id || `btn-${i}`, ...b }
                                    );
                                  })()}
                                  onChange={(actions: ButtonAction[]) => updateNodeConfig(configNode.id, { buttons: actions })}
                                  maxButtons={3}
                                  label="Button Choices"
                                  description="Configure quick reply choices or client actions. Call, URL, and Email buttons end the flow at this node."
                                />
                              </div>
                            )}

                            {configNode.config.questionType === "list" && (
                              <div className="space-y-2">
                                <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider">List Options</label>
                                {(configNode.config.listItems || []).map((item: string, idx: number) => (
                                  <div key={idx} className="flex gap-2">
                                    <input
                                      type="text"
                                      value={item}
                                      onChange={(e) => {
                                        const list = [...configNode.config.listItems];
                                        list[idx] = e.target.value;
                                        updateNodeConfig(configNode.id, { listItems: list });
                                      }}
                                      placeholder={`Item ${idx + 1}`}
                                      className="flex-1 px-3 py-1.5 border border-line-alt rounded-lg text-xs bg-surface"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const list = (configNode.config.listItems || []).filter((_: any, i: number) => i !== idx);
                                        updateNodeConfig(configNode.id, { listItems: list });
                                      }}
                                      className="p-1.5 text-danger-fg-500 hover:bg-danger-50 rounded animate-none cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                                {(configNode.config.listItems || []).length < 10 && (
                                  <button
                                    type="button"
                                    onClick={() => updateNodeConfig(configNode.id, { listItems: [...(configNode.config.listItems || []), ""] })}
                                    className="w-full py-1.5 border border-dashed text-[11px] font-bold text-primary-fg-600 rounded-lg hover:bg-primary-50/50"
                                  >
                                    + Add List Option
                                  </button>
                                )}
                              </div>
                            )}
                          </>
                        )}

                        {/* ── AVAILABLE: registry + custom field picker + preview ── */}
                        {configNode.config.optionsSource?.mode === "available" && (() => {
                          const currentModule = configNode.config.optionsSource?.module || "teamMembers";

                          const getSelectedLabel = () => {
                            const reg = LIVE_REGISTRIES.find(r => r.value === currentModule);
                            if (reg) return reg.label;
                            const sf = selectFields.find(f => f.key === currentModule);
                            if (sf) return `${sf.label} (${MODULE_LABELS[sf.module] ?? sf.module})`;
                            return currentModule;
                          };

                          const customFieldGroups = (["client", "process", "appointment", "call", "service", "organization"] as const)
                            .map(mod => ({ mod, label: MODULE_LABELS[mod], fields: selectFields.filter(f => f.module === mod) }))
                            .filter(g => g.fields.length > 0);

                          return (
                            <div className="space-y-3 p-3 bg-surface-subtle border border-line-alt rounded-xl">
                              {/* Source Module selector */}
                              <div>
                                <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider mb-1.5">
                                  Source Module
                                </label>
                                <div className="relative">
                                  <button
                                    ref={moduleTriggerRef}
                                    type="button"
                                    onClick={() => {
                                      if (moduleDropdownOpen) {
                                        setModuleDropdownOpen(false);
                                      } else {
                                        const rect = moduleTriggerRef.current?.getBoundingClientRect();
                                        if (rect) {
                                          setModuleDropdownPos({ top: rect.bottom + window.scrollY, left: rect.left + window.scrollX, width: rect.width });
                                          setModuleDropdownOpen(true);
                                        }
                                      }
                                    }}
                                    className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface text-fg-soft-alt2 flex items-center justify-between shadow-sm hover:border-line-strong-alt transition-colors"
                                    style={{ fontFamily: "Outfit, sans-serif" }}
                                  >
                                    <span className="font-medium text-fg-secondary-alt">{getSelectedLabel()}</span>
                                    <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt" />
                                  </button>

                                  {moduleDropdownOpen && moduleDropdownPos && createPortal(
                                    <>
                                      <div className="fixed inset-0 cursor-default" style={{ zIndex: 9998 }} onClick={() => setModuleDropdownOpen(false)} />
                                      <div
                                        ref={moduleDropdownPanelRef}
                                        className="bg-surface rounded-xl shadow-[0px_8px_32px_rgba(0,0,0,0.12)] border border-line-alt overflow-hidden"
                                        style={{ position: "absolute", top: moduleDropdownPos.top + 4, left: moduleDropdownPos.left, width: moduleDropdownPos.width, maxHeight: 280, zIndex: 9999, overflowY: "auto" }}
                                      >
                                        {/* Live Registries */}
                                        <div className="px-3 py-1.5 text-[10px] font-bold text-fg-muted-alt bg-surface-subtle border-b border-line-subtle-alt uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
                                          Live Registries
                                        </div>
                                        {LIVE_REGISTRIES.map(item => (
                                          <button
                                            key={item.value}
                                            type="button"
                                            onClick={() => {
                                              const isBtn = configNode.config.questionType === "buttons";
                                              const nextSource = { mode: "available", module: item.value };
                                              const resolvedSave = resolveDynamicSaveField(nextSource);
                                              const opts = getDynamicOptions(item.value);
                                              const labels = opts.map(o => o.label);
                                              updateNodeConfig(configNode.id, {
                                                optionsSource: nextSource,
                                                saveResponseField: resolvedSave?.fieldKey,
                                                buttons: isBtn ? labels.slice(0, 3) : undefined,
                                                listItems: !isBtn ? labels.slice(0, 10) : undefined
                                              });
                                              setModuleDropdownOpen(false);
                                            }}
                                            className={`w-full text-left px-4 py-1.5 text-xs font-medium transition-colors ${currentModule === item.value ? "bg-primary-50 text-primary-fg-600" : "text-fg-secondary-alt hover:bg-primary-50 hover:text-primary-fg-600"}`}
                                            style={{ fontFamily: "Outfit, sans-serif" }}
                                          >
                                            {item.label}
                                          </button>
                                        ))}

                                        {/* Custom Fields */}
                                        {customFieldGroups.length > 0 && (
                                          <>
                                            <div className="px-3 py-1.5 text-[10px] font-bold text-fg-muted-alt bg-surface-subtle border-y border-line-subtle-alt uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
                                              Custom Fields
                                            </div>
                                            {customFieldGroups.map(g => (
                                              <div key={g.mod}>
                                                <div className="px-5 py-1 text-[9px] font-bold text-fg-subtle-alt uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>{g.label}</div>
                                                {g.fields.map(field => (
                                                  <button
                                                    key={field.key}
                                                    type="button"
                                                    onClick={() => {
                                                      const isBtn = configNode.config.questionType === "buttons";
                                                      const nextSource = { mode: "available", module: field.key };
                                                      const resolvedSave = resolveDynamicSaveField(nextSource);
                                                      const opts = getDynamicOptions(field.key);
                                                      const labels = opts.map(o => o.label);
                                                      updateNodeConfig(configNode.id, {
                                                        optionsSource: nextSource,
                                                        saveResponseField: resolvedSave?.fieldKey,
                                                        buttons: isBtn ? labels.slice(0, 3) : undefined,
                                                        listItems: !isBtn ? labels.slice(0, 10) : undefined
                                                      });
                                                      setModuleDropdownOpen(false);
                                                    }}
                                                    className={`w-full text-left px-6 py-1.5 text-xs transition-colors ${currentModule === field.key ? "bg-primary-50 text-primary-fg-600 font-bold" : "text-fg-secondary-alt hover:bg-primary-50 hover:text-primary-fg-600"}`}
                                                    style={{ fontFamily: "Outfit, sans-serif" }}
                                                  >
                                                    {field.label}
                                                  </button>
                                                ))}
                                              </div>
                                            ))}
                                          </>
                                        )}
                                      </div>
                                    </>,
                                    document.body
                                  )}
                                </div>
                              </div>

                              {/* Source Preview or Explainer */}
                              {currentModule === "providerAvailability" ? (
                                <div className="space-y-2 pt-1">
                                  <label className="block text-[10px] font-bold text-gray-450 uppercase tracking-wider mb-1">
                                    Provider Availability
                                  </label>
                                  <p className="text-[11px] text-fg-muted-alt italic leading-relaxed" style={{ fontFamily: "Outfit, sans-serif" }}>
                                    Fetches this provider's live availability at conversation time.
                                  </p>
                                  {!nodes.some(n =>
                                    n.id !== configNode.id &&
                                    n.type === "question" &&
                                    (n.config?.optionsSource?.module === "teamMembers" || n.config?.saveResponseField === "client.responsible")
                                  ) && (
                                      <div className="p-2 bg-warning-50 border border-warning-200 rounded-lg text-[10px] text-warning-fg-800 font-medium leading-relaxed">
                                        ⚠️ No team member question found earlier in this flow — add one that saves to a Team Member field before this step.
                                      </div>
                                    )}
                                </div>
                              ) : (
                                <div>
                                  <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider mb-1">
                                    Source Preview
                                  </label>
                                  <div className="flex flex-wrap gap-1.5 p-2.5 bg-surface border rounded-lg max-h-28 overflow-y-auto">
                                    {(() => {
                                      const opts = getDynamicOptions(currentModule);
                                      return opts.length > 0
                                        ? opts.map((opt, i) => (
                                          <span key={i} className="text-[10px] font-medium bg-surface-muted border px-2 py-0.5 rounded text-fg-tertiary-alt">{opt.label}</span>
                                        ))
                                        : <span className="text-xs text-fg-subtle-alt italic">No options found</span>;
                                    })()}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Live WhatsApp-style preview for question node */}
                    <WhatsAppMessagePreview
                      botName={botName}
                      text={configNode.config.text || ""}
                      buttons={
                        configNode.config.questionType === "buttons"
                          ? (configNode.config.optionsSource?.mode === "available"
                            ? (configNode.config.optionsSource.module === "providerAvailability"
                              ? ["Mon at 9:00 AM", "Mon at 10:30 AM", "Tue at 1:00 PM"]
                              : getDynamicOptions(configNode.config.optionsSource.module).slice(0, 3).map(o => o.label))
                            : (() => {
                              const raw: Array<ButtonAction | string> = configNode.config.buttons || [];
                              return raw.map((b, i) =>
                                typeof b === "string"
                                  ? { id: `btn-${i}`, label: b, actionType: "quick_reply" as const, value: "" }
                                  : { id: b.id || `btn-${i}`, ...b }
                              );
                            })())
                          : undefined
                      }
                      listItems={
                        configNode.config.questionType === "list"
                          ? (configNode.config.optionsSource?.mode === "available"
                            ? (configNode.config.optionsSource.module === "providerAvailability"
                              ? ["Mon at 9:00 AM", "Mon at 10:30 AM", "Tue at 1:00 PM", "Wed at 3:30 PM"]
                              : getDynamicOptions(configNode.config.optionsSource.module).slice(0, 10).map(o => o.label))
                            : (configNode.config.listItems || []))
                          : undefined
                      }
                    />
                  </div>
                )}


                {/* WHATSAPP TEMPLATE CONFIG */}
                {configNode.type === "template" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                        Choose Global Template
                      </label>
                      <select
                        value={configNode.config.templateId || ""}
                        onChange={(e) => updateNodeConfig(configNode.id, { templateId: e.target.value })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm bg-surface"
                      >
                        <option value="">Select template...</option>
                        {templates.filter(t => !t.approvalStatus || t.approvalStatus === "approved").map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* SET CONDITION CONFIG */}
                {configNode.type === "condition" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-gray-650 uppercase tracking-wider">
                        IF Condition Block
                      </label>
                    </div>

                    {(configNode.config.conditions || []).map((cond: any, idx: number) => (
                      <div key={idx} className="p-3 border rounded-xl bg-surface-subtle space-y-2 relative">
                        <button
                          type="button"
                          onClick={() => {
                            const list = (configNode.config.conditions || []).filter(
                              (_: any, i: number) => i !== idx
                            );
                            updateNodeConfig(configNode.id, { conditions: list });
                          }}
                          className="absolute top-2 right-2 text-fg-subtle-alt hover:text-danger-fg-500 rounded p-1 hover:bg-danger-50"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>

                        <div>
                          <label className="block text-[10px] font-bold text-fg-muted-alt mb-1">
                            Variable
                          </label>
                          <select
                            value={cond.variable || "name"}
                            onChange={(e) => {
                              const list = [...configNode.config.conditions];
                              list[idx] = { ...list[idx], variable: e.target.value };
                              updateNodeConfig(configNode.id, { conditions: list });
                            }}
                            className="w-full px-2 py-1 bg-surface border border-line-alt rounded text-xs"
                          >
                            <option value="name">Client Name</option>
                            <option value="email">Client Email</option>
                            <option value="phone">Client Phone</option>
                            <option value="status">Client Status</option>
                            <option value="country">Country</option>
                          </select>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-[10px] font-bold text-fg-muted-alt">
                              Operator
                            </label>
                            <InfoTooltip text="Choose how to compare the variable against the value (e.g. Contains matches partial text)." />
                          </div>
                          <select
                            value={cond.operator || "equals"}
                            onChange={(e) => {
                              const list = [...configNode.config.conditions];
                              list[idx] = { ...list[idx], operator: e.target.value };
                              updateNodeConfig(configNode.id, { conditions: list });
                            }}
                            className="w-full px-2 py-1 bg-surface border border-line-alt rounded text-xs"
                          >
                            <option value="equals">Equals</option>
                            <option value="contains">Contains</option>
                            <option value="starts_with">Starts With</option>
                            <option value="ends_with">Ends With</option>
                            <option value="is_empty">Is Empty</option>
                          </select>
                        </div>

                        {cond.operator !== "is_empty" && (
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="block text-[10px] font-bold text-fg-muted-alt">
                                Value
                              </label>
                              <VariablePickerButton
                                targetRef={{ current: conditionValueRefs.current[`${configNode.id}-${idx}`] }}
                                value={cond.value || ""}
                                onChange={(v) => {
                                  const list = [...configNode.config.conditions];
                                  list[idx] = { ...list[idx], value: v };
                                  updateNodeConfig(configNode.id, { conditions: list });
                                }}
                                label="{ } Insert Variable"
                                mode="insert"
                              />
                            </div>
                            <input
                              ref={el => { conditionValueRefs.current[`${configNode.id}-${idx}`] = el; }}
                              type="text"
                              value={cond.value || ""}
                              onChange={(e) => {
                                const list = [...configNode.config.conditions];
                                list[idx] = { ...list[idx], value: e.target.value };
                                updateNodeConfig(configNode.id, { conditions: list });
                              }}
                              placeholder="criteria filter..."
                              className="w-full px-2 py-1 bg-surface border border-line-alt rounded text-xs"
                            />
                          </div>
                        )}
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        const list = [
                          ...(configNode.config.conditions || []),
                          { variable: "name", operator: "equals", value: "" }
                        ];
                        updateNodeConfig(configNode.id, { conditions: list });
                      }}
                      className="w-full py-1.5 border border-dashed text-[11px] font-bold text-primary-fg-600 rounded-lg hover:bg-primary-50/50"
                    >
                      + Add criteria rule
                    </button>
                  </div>
                )}

                {/* ASSIGN HUMAN CONFIG */}
                {configNode.type === "assignHuman" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                        Assign routed contacts to
                      </label>
                      <select
                        value={configNode.config.employeeId || ""}
                        onChange={(e) => updateNodeConfig(configNode.id, { employeeId: e.target.value })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm bg-surface"
                      >
                        <option value="">Select team member...</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* FIELD UPDATE CONFIG */}
                {configNode.type === "fieldUpdate" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                        Field to Update
                      </label>
                      <div className="flex gap-2 items-center">
                        <div className="flex-1 px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface-subtle text-fg-secondary-alt min-h-[34px] flex items-center font-medium truncate">
                          {getFieldLabel(configNode.config.fieldKey)}
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setFieldModalOpen(true)}
                          className="shrink-0 text-xs"
                        >
                          Select Field...
                        </Button>
                      </div>
                      <p className="text-[10px] text-fg-subtle-alt mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Writes the value below into this field when the flow reaches this node.
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider">
                          New Value
                        </label>
                        <VariablePickerButton
                          targetRef={fieldValueRef}
                          value={configNode.config.value || ""}
                          onChange={(v) => updateNodeConfig(configNode.id, { value: v })}
                          label="{ } Insert Variable"
                          moduleFilter={["client", "process"]}
                          mode="insert"
                        />
                      </div>
                      <textarea
                        ref={fieldValueRef}
                        rows={2}
                        value={configNode.config.value || ""}
                        onChange={(e) => updateNodeConfig(configNode.id, { value: e.target.value })}
                        placeholder="Static text or {{variable}} from prior question..."
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs font-medium focus:ring-1 focus:ring-accent-teal-500 resize-none text-fg-secondary-alt bg-surface"
                      />
                    </div>
                  </div>
                )}

                {/* UPDATE CHAT STATUS CONFIG */}
                {configNode.type === "updateChatStatus" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                        New status category
                      </label>
                      <select
                        value={configNode.config.status || "Open"}
                        onChange={(e) => updateNodeConfig(configNode.id, { status: e.target.value })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm bg-surface"
                      >
                        <option>Open</option>
                        <option>Resolved</option>
                        <option>Pending</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* SET TAGS CONFIG */}
                {configNode.type === "setTags" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                        Tag Chips list
                      </label>
                      <p className="text-[10px] text-fg-subtle-alt mb-2 leading-relaxed">
                        Comma separated tags to affix onto target contact records.
                      </p>
                      <input
                        type="text"
                        value={(configNode.config.tags || []).join(", ")}
                        onChange={(e) => {
                          const splitted = e.target.value.split(",").map((s) => s.trim());
                          updateNodeConfig(configNode.id, { tags: splitted });
                        }}
                        placeholder="Support, VIP, High Priority"
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface text-fg-soft-alt2"
                      />
                    </div>
                  </div>
                )}

                {/* TIME DELAY CONFIG */}
                {configNode.type === "timeDelay" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                          Duration
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={configNode.config.duration || 1}
                          onChange={(e) =>
                            updateNodeConfig(configNode.id, {
                              duration: parseInt(e.target.value) || 1
                            })
                          }
                          className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm bg-surface"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                          Unit
                        </label>
                        <select
                          value={configNode.config.unit || "Minute"}
                          onChange={(e) => updateNodeConfig(configNode.id, { unit: e.target.value })}
                          className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm bg-surface"
                        >
                          <option>Second</option>
                          <option>Minute</option>
                          <option>Hour</option>
                          <option>Day</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* HUMAN HANDOFF CONFIG */}
                {configNode.type === "humanHandoff" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-tertiary-alt uppercase tracking-wider mb-2">
                        Handoff Question
                      </label>
                      <textarea
                        rows={2}
                        value={configNode.config.handoffQuestionText || ""}
                        onChange={(e) => updateNodeConfig(configNode.id, { handoffQuestionText: e.target.value })}
                        placeholder="Would you like to speak with a human agent?"
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface resize-none"
                      />
                    </div>
                    <div className="p-3 border border-accent-green-200 rounded-xl bg-accent-green-50 space-y-2">
                      <label className="block text-[10px] font-bold text-accent-green-fg-700 uppercase tracking-wider">✓ Yes Branch — Assign to Human</label>
                      <select
                        value={configNode.config.yesPersonId || ""}
                        onChange={(e) => updateNodeConfig(configNode.id, { yesPersonId: e.target.value })}
                        className="w-full px-3 py-2 border border-accent-green-200 rounded-lg text-xs bg-surface"
                      >
                        <option value="">Select team member…</option>
                        {employees.map(emp => (
                          <option key={emp.id} value={emp.id}>{emp.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="p-3 border border-danger-100 rounded-xl bg-danger-50 space-y-2">
                      <label className="block text-[10px] font-bold text-danger-fg-600 uppercase tracking-wider">✗ No Branch — Response</label>
                      <select
                        value={configNode.config.noResponse?.type || "message"}
                        onChange={(e) => updateNodeConfig(configNode.id, { noResponse: { type: e.target.value, text: "", templateId: "", targetBotId: "" } })}
                        className="w-full px-3 py-2 border border-danger-100 rounded-lg text-xs bg-surface"
                      >
                        <option value="message">Send a Message</option>
                        <option value="template">Send a Template</option>
                        <option value="chatbot">Trigger Another Chatbot</option>
                      </select>
                      {(configNode.config.noResponse?.type || "message") === "message" && (
                        <textarea
                          rows={2}
                          value={configNode.config.noResponse?.text || ""}
                          onChange={(e) => updateNodeConfig(configNode.id, { noResponse: { ...configNode.config.noResponse, type: "message", text: e.target.value } })}
                          placeholder="Okay, let's continue here."
                          className="w-full px-3 py-2 border border-danger-100 rounded-lg text-xs bg-surface resize-none"
                        />
                      )}
                      {(configNode.config.noResponse?.type) === "template" && (
                        <select
                          value={configNode.config.noResponse?.templateId || ""}
                          onChange={(e) => updateNodeConfig(configNode.id, { noResponse: { ...configNode.config.noResponse, templateId: e.target.value } })}
                          className="w-full px-3 py-2 border border-danger-100 rounded-lg text-xs bg-surface"
                        >
                          <option value="">Select template…</option>
                          {templates.filter(t => !t.approvalStatus || t.approvalStatus === "approved").map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      )}
                      {(configNode.config.noResponse?.type) === "chatbot" && (
                        <select
                          value={configNode.config.noResponse?.targetBotId || ""}
                          onChange={(e) => updateNodeConfig(configNode.id, { noResponse: { ...configNode.config.noResponse, targetBotId: e.target.value } })}
                          className="w-full px-3 py-2 border border-danger-100 rounded-lg text-xs bg-surface"
                        >
                          <option value="">Select chatbot…</option>
                          {otherBots.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                      )}
                    </div>
                    <p className="text-[10px] text-fg-subtle-alt italic leading-relaxed" style={{ fontFamily: "Outfit, sans-serif" }}>
                      The bot will ask the question above. If the contact replies Yes, the conversation is assigned to the selected person. If No, the configured response is sent.
                    </p>
                  </div>
                )}

                {/* CONNECT CHATBOT CONFIG */}
                {configNode.type === "connectChatbot" && (
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs font-bold text-fg-secondary-alt uppercase tracking-wider">
                          Target Chatbot
                        </label>
                        <InfoTooltip text="Hands off conversation to another bot. Note: flow engine simulation has limited support for multi-bot tracking in test drawer." />
                      </div>
                      <select
                        value={configNode.config.targetBotId || ""}
                        onChange={(e) => updateNodeConfig(configNode.id, { targetBotId: e.target.value })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-sm bg-surface"
                      >
                        <option value="">Choose target bot...</option>
                        {otherBots.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-fg-subtle-alt mt-2 leading-normal" style={{ fontFamily: "Outfit, sans-serif" }}>
                        The conversation will continue entirely inside the selected bot — nothing after this step will run.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Config Footer */}
              <div className="p-4 border-t border-gray-250 bg-surface-subtle flex gap-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfigNode(null)}
                  className="flex-1 text-xs"
                >
                  Done
                </Button>
              </div>
            </div>
          </>
        )}

      </div>

      {/* ── TEST CHAT DRAWER ── */}
      <TestChatDrawer
        isOpen={testDrawerOpen}
        onClose={() => setTestDrawerOpen(false)}
        bot={draftBot}
        employees={employees}
        templates={templates}
      />

      {/* ── ADVANCED SETTINGS DRAWER ── */}
      <ChatbotAdvanceSettingsDrawer
        isOpen={advanceDrawerOpen}
        onClose={() => setAdvanceDrawerOpen(false)}
        bot={{ ...bot, ...advanceSettings } as import('./ChatbotTab').Bot}
        onChange={(patch) => setAdvanceSettings((prev) => ({ ...prev, ...patch }))}
        employees={employees}
        campaigns={[]}
        templates={templates}
      />

      <VariableSelectorModal
        isOpen={fieldModalOpen}
        onClose={() => setFieldModalOpen(false)}
        mode="select"
        onInsert={(variable) => {
          if (configNode) {
            const cleanToken = variable.replace(/^\{\{/, "").replace(/\}\}$/, "");
            updateNodeConfig(configNode.id, { fieldKey: cleanToken });
          }
        }}
      />
    </div>
  );
}
