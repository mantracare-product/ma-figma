import React, { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import VariablePickerButton from "../components/process/VariablePickerButton";
import {
  MessageCircle,
  MessageSquare,
  Search,
  Check,
  CheckCheck,
  Paperclip,
  Send,
  Plus,
  Trash2,
  Link2,
  Pencil,
  Info,
  X,
  FileText,
  ChevronRight,
  ChevronDown,
  Play,
  Pause,
  BarChart2,
  Users,
  User,
  Zap,
  Bot,
  Settings,
  Clock,
  TrendingUp,
  Eye,
  MousePointer,
  CheckCircle2,
  AlertCircle,
  Image as ImageIcon,
  ArrowRight,
  Filter,
  MoreVertical,
  Globe,
  MessageCircle as ChatIcon,
  UserCheck,
  Shield,
  ShieldCheck,
  Calendar,
  AlertTriangle,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Hash,
  FlaskConical,
  Share2,
  Copy,
  Upload,
  LibraryBig,
  Sparkles,
  Inbox,
  Phone,
  Sliders,
  Palette,
  PhoneCall,
  Code,
  Layers,
  Mail,
  RefreshCw,
  FileEdit,
  AlertOctagon,
  ChevronLeft,
} from "lucide-react";
import TemplateLibraryDrawer from "../components/chats/TemplateLibraryDrawer";
import DrawerShell from "../components/ui/DrawerShell";
import { LibraryTemplate } from "../../lib/templateLibrary";
import { useWhatsappTemplates } from "../../lib/useWhatsappTemplates";
import TableComponent, { TableColumn, TableRowAction, TableBulkAction } from "../components/ui/TableComponent";
import { useConversations, Message as ConvMessage, Conversation as ConvConversation, computeSessionWindow } from "../../lib/useConversations";
import ConversationHeader from "../components/chats/ConversationHeader";
import MessageThreadList from "../components/chats/MessageThreadList";
import MessageComposerBar from "../components/chats/MessageComposerBar";
import CreateGroupChatDrawer from "../components/chats/CreateGroupChatDrawer";
import GroupChatSettingsDrawer from "../components/chats/GroupChatSettingsDrawer";
import WebmailView, { EmailFolder } from "../components/chats/WebmailView";
import EmailTemplateDrawer, { EmailTemplate } from "../components/chats/EmailTemplateDrawer";
import EmailBlacklistDrawer from "../components/chats/EmailBlacklistDrawer";
import MailboxIntegrationDrawer from "../components/chats/MailboxIntegrationDrawer";
import EmailAgentDrawer from "../components/chats/EmailAgentDrawer";
import EmailAgentRulesView from "../components/chats/EmailAgentRulesView";
import { useEmailAgentStore } from "../../lib/emailAgentStore";
import WhatsAppAgentRulesView from "../components/chats/WhatsAppAgentRulesView";
import WhatsAppAgentDrawer from "../components/chats/WhatsAppAgentDrawer";
import { useWhatsappAgentStore, WhatsAppAgentRule } from "../../lib/whatsappAgentStore";
import WebsiteChannelDrawer from "../components/chats/WebsiteChannelDrawer";
import WebsiteAgentRulesView from "../components/chats/WebsiteAgentRulesView";
import WebsiteAgentDrawer from "../components/chats/WebsiteAgentDrawer";
import WebsiteTemplateDrawer from "../components/chats/WebsiteTemplateDrawer";
import SmsAgentRulesView from "../components/chats/SmsAgentRulesView";
import SmsAgentDrawer from "../components/chats/SmsAgentDrawer";
import SmsTemplateDrawer from "../components/chats/SmsTemplateDrawer";
import { useSmsAgentStore, SmsAgentRule } from "../../lib/smsAgentStore";
import { useSmsTemplates, SmsTemplate } from "../../lib/messagingTemplatesStore";
import { useWebsiteChannels, WebsiteChannel } from "../../lib/websiteWidgetStore";
import { useWebsiteAgentStore, WebsiteAgentRule } from "../../lib/websiteAgentStore";
import { useWebsiteTemplates, WebsiteTemplate } from "../../lib/websiteTemplateStore";
export type Message = ConvMessage;
export type Conversation = ConvConversation;
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import { useIsMobile } from "../components/layout/mobile/useIsMobile";
import { useSidebar } from "../context/SidebarContext";
import { HowItWorksModal, HowItWorksButton } from "../components/help/HowItWorksModal";
import { InfoTooltip } from "../components/help/InfoTooltip";
import { Button } from "../components/ui/Button";
import { Tooltip } from "../components/ui/Tooltip";
import AssignChatbotModal from "../components/chats/AssignChatbotModal";
import AssignResponsibleModal from "../components/chats/AssignResponsibleModal";
import EnrollCampaignModal from "../components/chats/EnrollCampaignModal";
import ShareFormDrawer from "../components/webform/ShareFormDrawer";
import type { ShareChannel } from "../components/webform/shareTypes";
import CampaignShareModal from "../components/chats/CampaignShareModal";
import { getClientList } from "../../lib/getClientList";
import TestProcessChatDrawer from "../components/process/TestProcessChatDrawer";
import { useProcessStore } from "../../lib/useProcessStore";
import { TEST_CHAT_SYNC_EVENT } from "../../lib/testConversationSync";
import RequestTemplateApprovalModal from "../components/chats/RequestTemplateApprovalModal";
import { Bot as BotType } from "../components/chats/ChatbotTab";
import {
  advanceCampaignStep,
  activateBotOnConversation,
  ConversationShape,
  buildTemplateMessage,
} from "../../lib/conversationBotRuntime";
import { resolveTestVariables } from "../../lib/chatbotTestReply";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import ChatbotTab from "../components/chats/ChatbotTab";
import {
  useCompanionChannels,
  useCompanionGeneralSettings,
  type CompanionChannel,
} from "../../lib/companionWidgetStore";
import CompanionChannelDrawer from "../components/chats/CompanionChannelDrawer";
import CompanionGeneralSettingsDrawer from "../components/chats/CompanionGeneralSettingsDrawer";
import symbolLogo from "../../imports/Ma-symbol-mark.png";
import TestWebsiteChatDrawer from "../components/chats/TestWebsiteChatDrawer";
import { CHANNEL_LABELS, CHANNEL_CLASSES } from "../../constants/channels";
import { getStoredWhatsAppNumbers, DEFAULT_MOCK_NUMBERS } from "../../lib/useWhatsAppNumbers";
import { useAuth } from "../context/AuthContext";
import { getStoredTeamMembers, cleanLegacyMembers, TeamMember, TEAM_STORE_EVENT } from "../../lib/teamStore";

// Types are imported from useConversations

export interface WhatsappTemplate {
  id: string;
  name: string;
  identifier: string;
  category: "Marketing" | "Utility" | "Authentication";
  language: string;
  header: { type: "none" | "text" | "image"; content?: string };
  bodyText: string;
  footerText?: string;
  buttons: Array<{ type: string; label: string; value?: string }>;
  createdAt: string;
  // Standalone header fields (preferred over legacy `header` object)
  headerType?: "none" | "text" | "image" | "video" | "document";
  headerText?: string;
  headerMediaUrl?: string;
  headerFileName?: string;
  /** Maps each {{variable}} token in bodyText to a data source */
  variableMappings?: Record<string, {
    source: "static" | "field" | "availability";
    staticValue?: string;
    fieldKey?: string;
  }>;
  // Approval workflow
  approvalStatus?: "pending" | "approved" | "denied";
  metaTemplateId?: string;
  submittedAt?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface CampaignNode {
  id: string;
  type: "message" | "delay" | "condition" | "end";
  label: string;
  content?: string;
  templateIdentifier?: string;
  delayValue?: number;
  delayUnit?: "minutes" | "hours" | "days";
  conditionFieldSource?: string;
  conditionField?: string;
  conditionOp?: string;
  conditionValue?: string;
  messageMode?: "text" | "template" | "chatbot";
  targetBotId?: string;
}

export interface Campaign {
  id: string;
  name: string;
  status: "draft" | "active" | "paused" | "completed";
  audience: string;
  audienceName?: string;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  createdAt: string;
  nodes: CampaignNode[];
  audienceClientIds?: string[];
  audienceManualRecipients?: { name?: string; phone: string }[];
}



export type EscalationMatchType = "contains" | "exact" | "starts_with";

export interface TemplateRule {
  id: string;
  triggerKeyword: string;
  matchType: EscalationMatchType;
  templateId: string;
  enabled: boolean;
}

export interface EscalationRule {
  id: string;
  keyword: string;
  matchType: EscalationMatchType;
  responsiblePersonId: string;
  enabled: boolean;
}

function formatChatTimestamp(ts?: string) {
  if (!ts) return "";
  if (ts.includes("T") && (ts.endsWith("Z") || ts.includes("+") || ts.includes("-"))) {
    try {
      const d = new Date(ts);
      if (!isNaN(d.getTime())) {
        return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
    } catch { }
  }
  return ts;
}

const LANGUAGES = ["English", "Hindi", "Spanish", "French", "German", "Mandarin", "Arabic", "Portuguese", "Russian", "Japanese"];


const CURRENT_USER_ID = "1";

const AVAILABLE_EMPLOYEES = [
  { id: "1", name: "Sarah Johnson" },
  { id: "2", name: "Michael Chen" },
  { id: "3", name: "Emily Rodriguez" },
  { id: "4", name: "James Wilson" },
  { id: "5", name: "Lisa Thompson" },
];

const INITIAL_MOCK_CONVERSATIONS: Conversation[] = [
  // Number 1: +1 (555) 123-4567
  {
    id: "conv-1",
    contactName: "Sarah Jenkins",
    phoneNumber: "+1 (555) 234-5678",
    inboxNumber: "+1 (555) 123-4567",
    channel: "whatsapp",
    lastMessage: "I wanted to change my appointment slot to 3:00 PM if possible.",
    timestamp: "10:35 AM",
    unreadCount: 2,
    status: "open",
    messages: [
      { id: "msg-1-1", text: "Hello! Thank you for contacting Mantra Health.", timestamp: "10:30 AM", sender: "me", status: "read" },
      { id: "msg-1-2", text: "Could I reschedule my appointment for tomorrow?", timestamp: "10:32 AM", sender: "contact" },
      { id: "msg-1-3", text: "I wanted to change my appointment slot to 3:00 PM if possible.", timestamp: "10:35 AM", sender: "contact" },
    ],
    botStatus: "off",
    assignedPersonId: "",
  },
  {
    id: "conv-2",
    contactName: "Michael Chang",
    phoneNumber: "+1 (555) 876-5432",
    inboxNumber: "+1 (555) 123-4567",
    channel: "whatsapp",
    lastMessage: "Thanks for the update!",
    timestamp: "Yesterday",
    unreadCount: 1,
    status: "open",
    messages: [
      { id: "msg-2-1", text: "Hi, has my lab report come back yet?", timestamp: "Yesterday, 2:00 PM", sender: "contact" },
      { id: "msg-2-2", text: "Yes! Everything looks normal, we'll email the full report shortly.", timestamp: "Yesterday, 2:10 PM", sender: "me", status: "read" },
      { id: "msg-2-3", text: "Thanks for the update!", timestamp: "Yesterday, 2:12 PM", sender: "contact" },
    ],
    botStatus: "off",
    assignedPersonId: "",
  },
  // Number 2: +1 (555) 987-6543
  {
    id: "conv-3",
    contactName: "Elena Rostova",
    phoneNumber: "+1 (555) 345-6789",
    inboxNumber: "+1 (555) 987-6543",
    channel: "whatsapp",
    lastMessage: "Awesome service! Thanks for checking in.",
    timestamp: "Yesterday",
    unreadCount: 0,
    status: "resolved",
    messages: [
      { id: "msg-3-1", text: "Hello Elena, how is your recovery progressing?", timestamp: "Yesterday, 11:00 AM", sender: "me", status: "read" },
      { id: "msg-3-2", text: "Awesome service! Thanks for checking in.", timestamp: "Yesterday, 11:15 AM", sender: "contact" },
    ],
    botStatus: "off",
    assignedPersonId: "",
  },
  {
    id: "conv-4",
    contactName: "Priya Nair",
    phoneNumber: "+1 (555) 345-8901",
    inboxNumber: "+1 (555) 987-6543",
    channel: "whatsapp",
    lastMessage: "Sounds good, thank you!",
    timestamp: "3 days ago",
    unreadCount: 0,
    status: "open",
    messages: [
      { id: "msg-4-1", text: "Do you have any openings this Friday?", timestamp: "3 days ago", sender: "contact" },
      { id: "msg-4-2", text: "Yes, we have a 11:00 AM slot open.", timestamp: "3 days ago", sender: "me", status: "read" },
      { id: "msg-4-3", text: "Sounds good, thank you!", timestamp: "3 days ago", sender: "contact" },
    ],
    botStatus: "off",
    assignedPersonId: "",
  },
  // SMS channel conversation
  {
    id: "conv-5",
    contactName: "David Miller",
    phoneNumber: "+1 (555) 432-1000",
    inboxNumber: "+1 (555) 432-1000",
    channel: "sms",
    lastMessage: "Thanks, I will confirm by tonight.",
    timestamp: "Yesterday",
    unreadCount: 0,
    status: "open",
    messages: [
      { id: "msg-5-1", text: "Hi David, your lab reports have been received.", timestamp: "Yesterday, 4:15 PM", sender: "me", status: "read" },
      { id: "msg-5-2", text: "Thanks, I will confirm by tonight.", timestamp: "Yesterday, 4:20 PM", sender: "contact" },
    ],
    botStatus: "paused",
    assignedPersonId: "1",
  },
  // Website channel conversation
  {
    id: "conv-6",
    contactName: "Alex Rivera",
    phoneNumber: "Website Visitor",
    channel: "website",
    lastMessage: "Do you accept walk-ins?",
    timestamp: "2 hours ago",
    unreadCount: 1,
    status: "open",
    messages: [
      { id: "msg-6-1", text: "Hi! How can I help you today?", timestamp: "2 hours ago", sender: "me", status: "read" },
      { id: "msg-6-2", text: "Do you accept walk-ins?", timestamp: "2 hours ago", sender: "contact" },
    ],
    botStatus: "off",
    assignedPersonId: "",
  },
];

const MOCK_CAMPAIGNS: Campaign[] = [
  {
    id: "cmp-1",
    name: "Post-Visit Follow-up",
    status: "active",
    audience: "Patients visited in last 7 days",
    audienceName: "Post-Visit Patients",
    sent: 342,
    delivered: 330,
    opened: 210,
    clicked: 87,
    createdAt: "2026-06-20",
    nodes: [
      { id: "n1", type: "message", label: "Welcome Message", content: "Hi {{contact_name}}, thank you for visiting us!", templateIdentifier: "" },
      { id: "n2", type: "delay", label: "Wait 2 Days", delayValue: 2, delayUnit: "days" },
      { id: "n3", type: "message", label: "Feedback Request", content: "We'd love to hear your feedback.", templateIdentifier: "" },
      { id: "n4", type: "end", label: "End Flow" },
    ],
  },
  {
    id: "cmp-2",
    name: "Appointment Reminder Series",
    status: "active",
    audience: "Upcoming appointments (next 48h)",
    audienceName: "Scheduled Patients",
    sent: 156,
    delivered: 154,
    opened: 148,
    clicked: 62,
    createdAt: "2026-06-22",
    nodes: [
      { id: "n1", type: "message", label: "Reminder Day Before", content: "Hi {{contact_name}}! Reminder: your appointment is tomorrow.", templateIdentifier: "" },
      { id: "n2", type: "delay", label: "Wait 20 Hours", delayValue: 20, delayUnit: "hours" },
      { id: "n3", type: "message", label: "Same-Day Reminder", content: "Your appointment is today! See you soon. 🏥", templateIdentifier: "" },
      { id: "n4", type: "end", label: "End Flow" },
    ],
  },
  {
    id: "cmp-3",
    name: "New Lead Nurture",
    status: "draft",
    audience: "New leads (last 30 days)",
    audienceName: "New Leads List",
    sent: 0,
    delivered: 0,
    opened: 0,
    clicked: 0,
    createdAt: "2026-06-27",
    nodes: [
      { id: "n1", type: "message", label: "Introduction", content: "Hi {{contact_name}}, welcome!", templateIdentifier: "" },
      { id: "n2", type: "end", label: "End Flow" },
    ],
  },
];

const STATUS_COLOR: Record<Campaign["status"], string> = {
  active: "bg-accent-green-100 text-accent-green-fg-700 border-accent-green-200",
  paused: "bg-accent-yellow-100 text-accent-yellow-fg-700 border-accent-yellow-200",
  draft: "bg-surface-muted-alt text-fg-tertiary-alt border-line-alt",
  completed: "bg-primary-100 text-primary-fg-700 border-primary-200",
};

const NODE_TYPE_COLOR: Record<CampaignNode["type"], string> = {
  message: "bg-primary-50 border-primary-200 text-primary-fg-700",
  delay: "bg-accent-yellow-50 border-accent-yellow-200 text-accent-yellow-fg-700",
  condition: "bg-accent-purple-50 border-accent-purple-200 text-accent-purple-fg-700",
  end: "bg-surface-subtle border-line-alt text-fg-muted-alt",
};

const NODE_TYPE_ICON: Record<CampaignNode["type"], React.ReactNode> = {
  message: <MessageCircle className="w-4 h-4" />,
  delay: <Clock className="w-4 h-4" />,
  condition: <Filter className="w-4 h-4" />,
  end: <CheckCircle2 className="w-4 h-4" />,
};

const getInitials = (name: string) => name.split(" ").map(p => p[0]).join("").toUpperCase().substring(0, 2);

// ─── Collapsible Accordion Section (Process.tsx-style) ────────────────────────

export interface AccordionSectionProps {
  title: string;
  icon: React.ReactNode;
  iconBg: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  badge?: string;
  badgeColor?: string;
}

export const AccordionSection: React.FC<AccordionSectionProps> = ({
  title, icon, iconBg, children, defaultOpen = false, badge, badgeColor = "bg-surface-muted-alt text-fg-tertiary-alt"
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="w-full rounded-xl border border-line-alt overflow-hidden bg-surface">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-surface-subtle transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg}`}>
            {icon}
          </div>
          <span className="text-sm font-semibold" style={{ color: 'var(--fg-max-alt)', fontFamily: 'DM Sans, sans-serif' }}>{title}</span>
          {badge && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeColor}`}>
              {badge}
            </span>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-fg-subtle-alt transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-line-subtle-alt px-5 py-4 space-y-4 bg-surface-subtle/30">
          {children}
        </div>
      )}
    </div>
  );
};

// ─── Collapsible Sidebar Section ──────────────────────────────────────────────

interface CollapsibleSidebarSectionProps {
  title: string;
  count: number;
  defaultOpen?: boolean;
  onAddNew: () => void;
  addLabel: string;
  children: React.ReactNode;
}

const CollapsibleSidebarSection: React.FC<CollapsibleSidebarSectionProps> = ({
  title, count, defaultOpen = true, onAddNew, addLabel, children
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-line-subtle-alt pt-4 first:border-t-0 first:pt-0">
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className="w-full flex items-center justify-between mb-1 group"
      >
        <div className="flex items-center gap-1.5">
          {isOpen ? <ChevronDown className="w-4 h-4 text-fg-subtle-alt" /> : <ChevronRight className="w-4 h-4 text-fg-subtle-alt" />}
          <h3 className="text-sm font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>{title}</h3>
          <span className="text-[10px] font-semibold text-fg-subtle-alt bg-surface-muted-alt rounded-full px-1.5 py-0.5">{count}</span>
        </div>
        <span
          role="button"
          tabIndex={0}
          onClick={e => { e.stopPropagation(); onAddNew(); }}
          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); onAddNew(); } }}
          className="flex items-center gap-1 text-xs font-semibold text-primary-fg-600 hover:text-primary-fg-700 bg-primary-50 px-2 py-1 rounded-lg"
        >
          <Plus className="w-3.5 h-3.5" />{addLabel}
        </span>
      </button>
      {isOpen && <div className="mt-3 space-y-2">{children}</div>}
    </div>
  );
};

// ─── Campaign Builder (hoisted outside main component) ────────────────────────

interface CampaignBuilderViewProps {
  campaignForm: { name: string; audience: string };
  setCampaignForm: React.Dispatch<React.SetStateAction<{ name: string; audience: string }>>;
  campaignNodes: CampaignNode[];
  setCampaignNodes: React.Dispatch<React.SetStateAction<CampaignNode[]>>;
  editingNodeId: string | null;
  setEditingNodeId: React.Dispatch<React.SetStateAction<string | null>>;
  editingCampaignId: string | null;
  globalTemplates: WhatsappTemplate[];
  handleAddNode: (type: CampaignNode["type"]) => void;
  handleSaveCampaign: () => void;
  onBack: () => void;
  backLabel?: string;
}

const CampaignBuilderView: React.FC<CampaignBuilderViewProps> = ({
  campaignForm, setCampaignForm, campaignNodes, setCampaignNodes,
  editingNodeId, setEditingNodeId, editingCampaignId, globalTemplates,
  handleAddNode, handleSaveCampaign, onBack, backLabel = "Cancel",
}) => {
  const nodeTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const conditionValueRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [availableBots, setAvailableBots] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("chatbotBots");
      if (raw) {
        const sanitizeBot = (b: any) => ({ ...b, channels: (b.channels || []).filter((c: string) => c !== "sms") });
        setAvailableBots(JSON.parse(raw).map(sanitizeBot));
      }
    } catch { }
  }, []);

  return (
    <div className="flex gap-6 items-start">
      <div className="flex-1 bg-surface rounded-xl border border-line-alt shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-line-alt flex items-center justify-between">
          <div>
            <input type="text" value={campaignForm.name} onChange={e => setCampaignForm(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Campaign name..." className="text-xl font-bold text-fg-alt outline-none border-b-2 border-transparent focus:border-primary-500 transition-colors pb-0.5 bg-transparent"
              style={{ fontFamily: "DM Sans, sans-serif" }} />
            <input type="text" value={campaignForm.audience} onChange={e => setCampaignForm(prev => ({ ...prev, audience: e.target.value }))}
              placeholder="Target audience (e.g. All new leads)" className="block text-sm text-fg-muted-alt outline-none mt-1 bg-transparent w-full"
              style={{ fontFamily: "Outfit, sans-serif" }} />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onBack}>{backLabel}</Button>
            <Button variant="primary" onClick={handleSaveCampaign}>{editingCampaignId ? "Update Campaign" : "Save Campaign"}</Button>
          </div>
        </div>
        <div className="p-6 space-y-0 max-h-[calc(100vh-340px)] overflow-y-auto">
          {campaignNodes.map((node, idx) => {
            const isSelected = editingNodeId === node.id;
            return (
              <div key={node.id}>
                <div className={`relative border-2 rounded-xl p-4 cursor-pointer transition-all ${isSelected ? "border-primary-500 shadow-md" : "border-line-alt hover:border-line-strong-alt"} ${node.type === "end" ? "opacity-60" : ""}`}
                  onClick={() => node.type !== "end" && setEditingNodeId(editingNodeId === node.id ? null : node.id)}>
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center border ${NODE_TYPE_COLOR[node.type]}`}>{NODE_TYPE_ICON[node.type]}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>{node.label}</p>
                      {node.type === "message" && (
                        <p className="text-xs text-fg-muted-alt truncate mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                          {node.messageMode === "template"
                            ? `Template: ${globalTemplates.find(t => t.identifier === node.templateIdentifier || t.id === node.templateIdentifier)?.name || node.templateIdentifier || "—"}`
                            : node.messageMode === "chatbot"
                              ? `Chatbot: ${availableBots.find(b => b.id === node.targetBotId)?.name || "—"}`
                              : node.content || "—"}
                        </p>
                      )}
                      {node.type === "delay" && node.delayValue && (
                        <p className="text-xs text-accent-yellow-fg-600 mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>Wait {node.delayValue} {node.delayUnit}</p>
                      )}
                      {node.type === "condition" && (
                        <p className="text-xs text-purple-650 font-semibold truncate mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                          If {node.conditionField || "name"} {node.conditionOp || "equals"} {node.conditionOp !== "is_empty" ? `"${node.conditionValue || ""}"` : ""}
                        </p>
                      )}
                    </div>
                    {node.type !== "end" && (
                      <button className="p-1.5 hover:bg-surface-muted-alt rounded-lg" onClick={e => { e.stopPropagation(); setCampaignNodes(prev => prev.filter(n => n.id !== node.id)); if (editingNodeId === node.id) setEditingNodeId(null); toast.success("Step removed"); }}>
                        <Trash2 className="w-3.5 h-3.5 text-danger-fg-400" />
                      </button>
                    )}
                  </div>
                </div>
                {idx < campaignNodes.length - 1 && (
                  <div className="flex flex-col items-center py-1">
                    <div className="w-px h-4 bg-surface-stronger-alt" />
                    <ArrowRight className="w-4 h-4 text-fg-faint-alt rotate-90" />
                    <div className="w-px h-1 bg-surface-stronger-alt" />
                  </div>
                )}
              </div>
            );
          })}
          <div className="pt-4 flex flex-wrap gap-2 justify-center">
            {(["message", "delay", "condition"] as const).map(type => (
              <button key={type} onClick={() => handleAddNode(type)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-all hover:shadow-sm ${NODE_TYPE_COLOR[type]}`}
                style={{ fontFamily: "DM Sans, sans-serif" }}>
                <Plus className="w-3.5 h-3.5" />Add {type.charAt(0).toUpperCase() + type.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="w-[360px] shrink-0 space-y-4">
        {editingNodeId && (() => {
          const node = campaignNodes.find(n => n.id === editingNodeId);
          if (!node) return null;
          const updateNode = (patch: Partial<CampaignNode>) => {
            setCampaignNodes(prev => prev.map(n => n.id === editingNodeId ? { ...n, ...patch } : n));
          };
          return (
            <div className="bg-surface rounded-xl border border-line-alt shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-line-subtle-alt bg-surface-subtle">
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center border ${NODE_TYPE_COLOR[node.type]}`}>{NODE_TYPE_ICON[node.type]}</div>
                  <span className="text-sm font-bold text-fg-soft-alt2" style={{ fontFamily: "DM Sans, sans-serif" }}>Configure Step</span>
                </div>
                <button onClick={() => setEditingNodeId(null)} className="p-1 rounded hover:bg-surface-strong-alt transition-colors">
                  <X className="w-4 h-4 text-fg-subtle-alt" />
                </button>
              </div>

              <div className="p-4 space-y-4">
                {/* MESSAGE NODE */}
                {node.type === "message" && (
                  <>
                    <div className="flex p-1 bg-surface-muted rounded-lg">
                      {(["text", "template", "chatbot"] as const).map(m => (
                        <button key={m} type="button" onClick={() => updateNode({ messageMode: m })}
                          className={`flex-1 py-1 text-xs font-semibold rounded-md transition-all capitalize cursor-pointer ${(node.messageMode ?? "text") === m ? "bg-surface shadow text-primary-fg-600 font-bold" : "text-fg-muted-alt hover:text-fg-secondary-alt"
                            }`}>
                          {m === "text" ? "Message" : m === "template" ? "Template" : "Chatbot"}
                        </button>
                      ))}
                    </div>

                    {(node.messageMode ?? "text") === "text" && (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider">Message Content</label>
                          <VariablePickerButton
                            targetRef={{ current: nodeTextareaRefs.current[node.id] }}
                            value={node.content || ""}
                            onChange={v => updateNode({ content: v })}
                            label="{ } Insert Variable"
                          />
                        </div>
                        <textarea
                          ref={el => { nodeTextareaRefs.current[node.id] = el; }}
                          rows={4}
                          value={node.content || ""}
                          onChange={e => updateNode({ content: e.target.value })}
                          placeholder="Type message..."
                          className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs focus:ring-1 focus:ring-primary-500 resize-none text-fg-secondary-alt bg-surface"
                        />
                      </div>
                    )}

                    {node.messageMode === "template" && (
                      <div>
                        <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider mb-1">WhatsApp Template</label>
                        <select
                          value={node.templateIdentifier || ""}
                          onChange={e => updateNode({ templateIdentifier: e.target.value })}
                          className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface text-gray-750">
                          <option value="">Select template…</option>
                          {globalTemplates.filter(t => !t.approvalStatus || t.approvalStatus === "approved").length === 0 && (
                            <option disabled value="">No approved templates yet</option>
                          )}
                          {globalTemplates.filter(t => !t.approvalStatus || t.approvalStatus === "approved").map(t => (
                            <option key={t.id} value={t.identifier || t.id}>{t.name} ({t.category})</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {node.messageMode === "chatbot" && (
                      <div>
                        <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider mb-1">Target Chatbot</label>
                        <select
                          value={node.targetBotId || ""}
                          onChange={e => updateNode({ targetBotId: e.target.value })}
                          className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface text-gray-755">
                          <option value="">Select chatbot…</option>
                          {availableBots.map(b => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                )}

                {/* DELAY NODE */}
                {node.type === "delay" && (
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider mb-1">Duration</label>
                      <input type="number" min={1} value={node.delayValue ?? 1}
                        onChange={e => updateNode({ delayValue: parseInt(e.target.value, 10) || 1 })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface text-fg-secondary-alt" />
                    </div>
                    <div className="flex-1">
                      <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider mb-1">Unit</label>
                      <select value={node.delayUnit || "days"}
                        onChange={e => updateNode({ delayUnit: e.target.value as "minutes" | "hours" | "days" })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface text-gray-750">
                        <option value="minutes">Minutes</option>
                        <option value="hours">Hours</option>
                        <option value="days">Days</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* CONDITION NODE */}
                {node.type === "condition" && (
                  <>
                    <div>
                      <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider mb-1">Variable</label>
                      <select value={node.conditionField || "name"}
                        onChange={e => updateNode({ conditionField: e.target.value })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface text-gray-750">
                        <option value="name">Client Name</option>
                        <option value="email">Client Email</option>
                        <option value="phone">Client Phone</option>
                        <option value="status">Client Status</option>
                        <option value="country">Country</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider mb-1">Operator</label>
                      <select value={node.conditionOp || "equals"}
                        onChange={e => updateNode({ conditionOp: e.target.value })}
                        className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface text-gray-750">
                        <option value="equals">Equals</option>
                        <option value="contains">Contains</option>
                        <option value="starts_with">Starts With</option>
                        <option value="ends_with">Ends With</option>
                        <option value="is_empty">Is Empty</option>
                      </select>
                    </div>
                    {node.conditionOp !== "is_empty" && (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-[10px] font-bold text-fg-subtle-alt uppercase tracking-wider">Value</label>
                          <VariablePickerButton
                            targetRef={{ current: conditionValueRefs.current[node.id] }}
                            value={node.conditionValue || ""}
                            onChange={v => updateNode({ conditionValue: v })}
                            label="{ } Insert Variable"
                            mode="insert"
                          />
                        </div>
                        <input
                          ref={el => { conditionValueRefs.current[node.id] = el; }}
                          type="text"
                          value={node.conditionValue || ""}
                          onChange={e => updateNode({ conditionValue: e.target.value })}
                          placeholder="Match value..."
                          className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs bg-surface text-fg-secondary-alt"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })()}

        <div className="bg-surface rounded-xl border border-line-alt shadow-sm p-4 space-y-3">
          <h4 className="text-sm font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>Flow Summary</h4>
          <div className="space-y-2 text-xs text-fg-tertiary-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
            <div className="flex justify-between"><span>Messages</span><span className="font-semibold text-primary-fg-600">{campaignNodes.filter(n => n.type === "message").length}</span></div>
            <div className="flex justify-between"><span>Delays</span><span className="font-semibold text-accent-yellow-fg-600">{campaignNodes.filter(n => n.type === "delay").length}</span></div>
            <div className="flex justify-between"><span>Total Steps</span><span className="font-semibold">{campaignNodes.length}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Legacy chatbot/campaign-automation module — superseded by Process Settings automation.
// Flip to true to restore the old chatbot-driven UI without touching any other code.
const LEGACY_CHATBOT_MODULE_ENABLED = false;

export default function Chats() {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const location = useLocation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { setCollapsed } = useSidebar();

  // Auto-collapse navigation sidebar to rail mode on opening chats module
  useEffect(() => {
    setCollapsed(true);
  }, [setCollapsed]);

  const TAB_ORDER = ["chats", "campaigns", "templates", "chatbot"] as const;
  type TabKey = typeof TAB_ORDER[number];
  const [activeTab, setActiveTab] = useState<TabKey>("chats");

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tabParam = params.get("tab");
    const actionParam = params.get("action");
    const channelParam = params.get("channel");
    const subModeParam = params.get("subMode");

    if (channelParam === "email" || tabParam === "email" || subModeParam === "agent" || tabParam === "agent") {
      setChannelFilter("email");
      if (subModeParam === "agent" || tabParam === "agent") {
        setEmailSubMode("agent");
      }
    } else if (
      channelParam === "whatsapp" ||
      channelParam === "sms" ||
      channelParam === "website" ||
      channelParam === "team" ||
      channelParam === "all"
    ) {
      setChannelFilter(channelParam);
    }

    if (tabParam === "templates") {
      setActiveTab("templates");
      if (actionParam === "create") {
        handleCreateNewTemplate();
      }
    }
    else if (tabParam === "campaigns") setActiveTab("campaigns");
    else if (tabParam === "chatbot" && LEGACY_CHATBOT_MODULE_ENABLED) setActiveTab("chatbot");
    else if (tabParam === "agent" || subModeParam === "agent") {
      setActiveTab("chats");
      setEmailSubMode("agent");
    }
    else setActiveTab("chats");
  }, [location.search]);

  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    navigate(`/chats?tab=${tab}`, { replace: true });
  };

  // ── Chats State ──
  const {
    conversations,
    setConversations,
    sendMessage: storeSendMessage,
    sendTemplate: storeSendTemplate,
    createGroupConversation,
    updateGroupConfig,
  } = useConversations();
  const { user: currentUser } = useAuth();
  const [teamFilterTab, setTeamFilterTab] = useState<"all" | "groups" | "direct">("all");
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(() => cleanLegacyMembers(getStoredTeamMembers()));

  useEffect(() => {
    const handleUpdate = () => {
      setTeamMembers(cleanLegacyMembers(getStoredTeamMembers()));
    };
    window.addEventListener(TEAM_STORE_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        bc = new BroadcastChannel("mantra_team_chat_channel");
        bc.onmessage = (event) => {
          if (event.data?.type === "TEAM_MEMBERS_UPDATED" || event.data?.type === "SYNC_CONVERSATIONS") {
            setTeamMembers(cleanLegacyMembers(getStoredTeamMembers()));
          }
        };
      }
    } catch { }
    return () => {
      window.removeEventListener(TEAM_STORE_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
      try {
        bc?.close();
      } catch { }
    };
  }, []);

  const [selectedConversationId, setSelectedConversationId] = useState<string>("conv-1");
  // Presentation-only: below lg the list and the thread are separate views (master/detail).
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [showCreateGroupDrawer, setShowCreateGroupDrawer] = useState(false);
  const [showGroupSettingsDrawer, setShowGroupSettingsDrawer] = useState(false);
  const [replyingToMessage, setReplyingToMessage] = useState<Message | null>(null);
  const [chatSearch, setChatSearch] = useState("");
  const [emailSearch, setEmailSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState<"all" | "whatsapp" | "sms" | "website" | "email" | "companion" | "team" | null>("whatsapp");
  const chatAudience: "contact" | "team" = channelFilter === "team" ? "team" : "contact";
  const [showChannelDropdown, setShowChannelDropdown] = useState(false);
  const [numberFilter, setNumberFilter] = useState<string>("");

  useEffect(() => {
    const state = location.state as {
      clientId?: string;
      threadId?: string;
      phone?: string;
      contactName?: string;
      channel?: string;
    } | null;

    if (state && conversations.length > 0) {
      let matchedConv = null;

      if (state.threadId) {
        matchedConv = conversations.find((c) => c.id === state.threadId);
      }

      if (!matchedConv && state.clientId) {
        matchedConv = conversations.find((c: any) => c.clientId === state.clientId);
      }

      if (!matchedConv && state.contactName) {
        const targetName = state.contactName.trim().toLowerCase();
        matchedConv = conversations.find((c) => c.contactName.trim().toLowerCase() === targetName);
      }

      if (!matchedConv && state.phone) {
        const targetClean = state.phone.replace(/\D/g, "");
        if (targetClean) {
          matchedConv = conversations.find((c) => c.phoneNumber.replace(/\D/g, "") === targetClean);
        }
      }

      if (!matchedConv && state.clientId) {
        try {
          const rawClients = sessionStorage.getItem("clients");
          const clientList = rawClients ? JSON.parse(rawClients) : [];
          const client = clientList.find((c: any) => c.id === state.clientId);
          if (client) {
            const cleanPhone = (client.phone || client.phoneNumber || "").replace(/\D/g, "");
            matchedConv = conversations.find(
              (c) =>
                (client.name && c.contactName.toLowerCase() === client.name.toLowerCase()) ||
                (cleanPhone && c.phoneNumber.replace(/\D/g, "") === cleanPhone)
            );
          }
        } catch { }
      }

      if (matchedConv) {
        setSelectedConversationId(matchedConv.id);
        if (matchedConv.channel) {
          setChannelFilter(matchedConv.channel as any);
        }
      }
    }
  }, [location.state, conversations]);
  const [campaignStatusFilter, setCampaignStatusFilter] = useState<"all" | "active" | "draft" | "completed">("all");
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<"all" | "Marketing" | "Utility" | "Authentication">("all");
  const [chatbotStatusFilter, setChatbotStatusFilter] = useState<"all" | "active" | "inactive">("all");
  type ViewFilter = "all" | "open" | "resolved" | "unread" | "assigned_to_me";
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all");
  const [showTestWebsiteDrawer, setShowTestWebsiteDrawer] = useState(false);
  const [showViewFilterDropdown, setShowViewFilterDropdown] = useState(false);
  const [showNumberFilterDropdown, setShowNumberFilterDropdown] = useState(false);
  const [isListPaneCollapsed, setIsListPaneCollapsed] = useState(false);
  const [showInlineSearch, setShowInlineSearch] = useState(false);
  const [composerText, setComposerText] = useState("");
  const [showUseTemplateDropdown, setShowUseTemplateDropdown] = useState(false);
  const [showComposerGearMenu, setShowComposerGearMenu] = useState(false);
  const [assignAgentMenuOpen, setAssignAgentMenuOpen] = useState(false);
  const gearMenuRef = useRef<HTMLDivElement>(null);
  const numberDropdownRef = useRef<HTMLDivElement>(null);
  const channelDropdownRef = useRef<HTMLDivElement>(null);
  const viewFilterDropdownRef = useRef<HTMLDivElement>(null);
  const [activeEmailFolder, setActiveEmailFolder] = useState<EmailFolder>("inbox");
  const [emailUnreadCount, setEmailUnreadCount] = useState<number>(7);
  const [showEmailFolderDropdown, setShowEmailFolderDropdown] = useState(false);
  const emailFolderDropdownRef = useRef<HTMLDivElement>(null);
  const [showEmailGearMenu, setShowEmailGearMenu] = useState(false);
  const emailGearMenuRef = useRef<HTMLDivElement>(null);
  const [emailTemplateSearch, setEmailTemplateSearch] = useState("");
  const [showEmailTemplateDrawer, setShowEmailTemplateDrawer] = useState(false);
  const [editingEmailTemplate, setEditingEmailTemplate] = useState<EmailTemplate | null>(null);
  const [selectedEmailTemplateIds, setSelectedEmailTemplateIds] = useState<Set<string>>(new Set());

  const [showBlacklistDrawer, setShowBlacklistDrawer] = useState(false);
  const [showMailboxIntegrationDrawer, setShowMailboxIntegrationDrawer] = useState(false);
  const [showEmailAgentDrawer, setShowEmailAgentDrawer] = useState(false);

  // Email Agent filter and search in topbar
  const { config: emailAgentConfig } = useEmailAgentStore();
  const [emailAgentFilter, setEmailAgentFilter] = useState<"all" | "active" | "custom" | "templates">("all");
  const [emailAgentSearch, setEmailAgentSearch] = useState("");
  const [showAgentFilterDropdown, setShowAgentFilterDropdown] = useState(false);
  const agentFilterDropdownRef = useRef<HTMLDivElement>(null);

  const emailAgentCounts = useMemo(() => {
    const all = [
      ...emailAgentConfig.step1Labels.customLabels,
      ...emailAgentConfig.step1Labels.predefinedLabels,
    ];
    const active = all.filter((l) => l.enabled !== false).length;
    const custom = emailAgentConfig.step1Labels.customLabels.length;
    const templates = emailAgentConfig.step1Labels.predefinedLabels.length;
    return { all: all.length, active, custom, templates };
  }, [emailAgentConfig.step1Labels]);

  const emailAgentFilterLabel = useMemo(() => {
    switch (emailAgentFilter) {
      case "active":
        return `Active (${emailAgentCounts.active})`;
      case "custom":
        return `Custom (${emailAgentCounts.custom})`;
      case "templates":
        return `Templates (${emailAgentCounts.templates})`;
      default:
        return `All Rules (${emailAgentCounts.all})`;
    }
  }, [emailAgentFilter, emailAgentCounts]);

  // WhatsApp Agent states
  const {
    rules: whatsappRules,
    saveRule: saveWhatsAppRule,
    deleteRule: deleteWhatsAppRule,
  } = useWhatsappAgentStore();
  const [whatsappSubMode, setWhatsappSubMode] = useState<"inbox" | "agent" | "templates">("inbox");

  // SMS Agent states
  const {
    rules: smsRules,
    addRule: addSmsRule,
    updateRule: updateSmsRule,
    deleteRule: deleteSmsRule,
  } = useSmsAgentStore();
  const [smsSubMode, setSmsSubMode] = useState<"inbox" | "agent" | "templates">("inbox");
  const [showSmsAgentDrawer, setShowSmsAgentDrawer] = useState(false);
  const [selectedSmsRule, setSelectedSmsRule] = useState<SmsAgentRule | null>(null);
  const [smsAgentFilter, setSmsAgentFilter] = useState<"all" | "active" | "template" | "new_message">("all");
  const [smsAgentSearch, setSmsAgentSearch] = useState("");
  const [showSmsAgentFilterDropdown, setShowSmsAgentFilterDropdown] = useState(false);
  const smsAgentFilterDropdownRef = useRef<HTMLDivElement>(null);

  const smsAgentCounts = useMemo(() => {
    const all = smsRules.length;
    const active = smsRules.filter((r) => r.enabled).length;
    const template = smsRules.filter((r) => r.trigger_type === "template_reply").length;
    const newMessage = smsRules.filter((r) => r.trigger_type === "new_message").length;
    return { all, active, template, newMessage };
  }, [smsRules]);

  const smsAgentFilterLabel = useMemo(() => {
    switch (smsAgentFilter) {
      case "active":
        return `Active (${smsAgentCounts.active})`;
      case "template":
        return `Template Replies (${smsAgentCounts.template})`;
      case "new_message":
        return `New Messages (${smsAgentCounts.newMessage})`;
      default:
        return `All Rules (${smsAgentCounts.all})`;
    }
  }, [smsAgentFilter, smsAgentCounts]);
  const [showWhatsAppAgentDrawer, setShowWhatsAppAgentDrawer] = useState(false);
  const [selectedWhatsAppRule, setSelectedWhatsAppRule] = useState<WhatsAppAgentRule | null>(null);
  const [whatsappAgentFilter, setWhatsappAgentFilter] = useState<"all" | "active" | "template" | "new_message">("all");
  const [whatsappAgentSearch, setWhatsappAgentSearch] = useState("");
  const [showWhatsAppAgentFilterDropdown, setShowWhatsAppAgentFilterDropdown] = useState(false);
  const whatsappAgentFilterDropdownRef = useRef<HTMLDivElement>(null);

  const whatsappAgentCounts = useMemo(() => {
    const all = whatsappRules.length;
    const active = whatsappRules.filter((r) => r.enabled).length;
    const template = whatsappRules.filter((r) => r.trigger_type === "template_reply").length;
    const newMessage = whatsappRules.filter((r) => r.trigger_type === "new_message").length;
    return { all, active, template, newMessage };
  }, [whatsappRules]);

  const whatsappAgentFilterLabel = useMemo(() => {
    switch (whatsappAgentFilter) {
      case "active":
        return `Active (${whatsappAgentCounts.active})`;
      case "template":
        return `Templates (${whatsappAgentCounts.template})`;
      case "new_message":
        return `New Messages (${whatsappAgentCounts.newMessage})`;
      default:
        return `All Rules (${whatsappAgentCounts.all})`;
    }
  }, [whatsappAgentFilter, whatsappAgentCounts]);

  // Website Channels & Agent states
  const {
    channels: websiteChannels,
    activeChannel: activeWebsiteChannel,
    activeChannelId: activeWebsiteChannelId,
    selectChannel: selectWebsiteChannel,
    saveChannel: saveWebsiteChannel,
    removeChannel: removeWebsiteChannel,
  } = useWebsiteChannels();
  const {
    rules: websiteRules,
    saveRule: saveWebsiteRule,
    deleteRule: deleteWebsiteRule,
  } = useWebsiteAgentStore();
  const [websiteSubMode, setWebsiteSubMode] = useState<"inbox" | "agent" | "templates">("inbox");
  const [showWebsiteChannelDrawer, setShowWebsiteChannelDrawer] = useState(false);
  const [editingWebsiteChannel, setEditingWebsiteChannel] = useState<WebsiteChannel | null>(null);
  const [showWebsiteChannelDropdown, setShowWebsiteChannelDropdown] = useState(false);
  const websiteChannelDropdownRef = useRef<HTMLDivElement>(null);
  const [showWebsiteAgentDrawer, setShowWebsiteAgentDrawer] = useState(false);
  const [selectedWebsiteRule, setSelectedWebsiteRule] = useState<WebsiteAgentRule | null>(null);
  const [websiteAgentFilter, setWebsiteAgentFilter] = useState<string>("all");
  const [websiteAgentSearch, setWebsiteAgentSearch] = useState("");
  const [showWebsiteAgentFilterDropdown, setShowWebsiteAgentFilterDropdown] = useState(false);
  const websiteAgentFilterDropdownRef = useRef<HTMLDivElement>(null);

  const {
    channels: companionChannels,
    activeChannel: activeCompanionChannel,
    activeChannelId: activeCompanionChannelId,
    selectChannel: selectCompanionChannel,
    saveChannel: saveCompanionChannel,
    removeChannel: removeCompanionChannel,
  } = useCompanionChannels();
  const {
    settings: companionGeneralSettings,
    saveSettings: saveCompanionGeneralSettings,
  } = useCompanionGeneralSettings();
  const [companionSubMode, setCompanionSubMode] = useState<"inbox" | "agent" | "templates">("inbox");
  const [companionInboxTab, setCompanionInboxTab] = useState<"bot" | "my">("bot");
  const [showCompanionChannelDrawer, setShowCompanionChannelDrawer] = useState(false);
  const [editingCompanionChannel, setEditingCompanionChannel] = useState<CompanionChannel | null>(null);
  const [showCompanionChannelDropdown, setShowCompanionChannelDropdown] = useState(false);
  const companionChannelDropdownRef = useRef<HTMLDivElement>(null);
  const [showCompanionInboxTabDropdown, setShowCompanionInboxTabDropdown] = useState(false);
  const companionInboxTabDropdownRef = useRef<HTMLDivElement>(null);
  const [showCompanionGeneralDrawer, setShowCompanionGeneralDrawer] = useState(false);
  const [showCompanionGearMenu, setShowCompanionGearMenu] = useState(false);
  const companionGearMenuRef = useRef<HTMLDivElement>(null);

  const websiteAgentCounts = useMemo(() => {
    const all = websiteRules.length;
    const active = websiteRules.filter((r) => r.enabled).length;
    const newMessage = websiteRules.filter((r) => r.trigger_type === "new_message").length;
    const requirement = websiteRules.filter((r) => r.trigger_type === "requirement_selected").length;
    const pageUrl = websiteRules.filter((r) => r.trigger_type === "page_url").length;
    return { all, active, newMessage, requirement, pageUrl };
  }, [websiteRules]);

  const websiteAgentFilterLabel = useMemo(() => {
    if (websiteAgentFilter.startsWith("channel:")) {
      const chId = websiteAgentFilter.replace("channel:", "");
      const ch = websiteChannels.find((c) => c.id === chId);
      return ch ? ch.name : "Channel";
    }
    switch (websiteAgentFilter) {
      case "active":
        return `Active (${websiteAgentCounts.active})`;
      case "new_message":
        return `New Chat (${websiteAgentCounts.newMessage})`;
      case "requirement_selected":
        return `Requirements (${websiteAgentCounts.requirement})`;
      case "page_url":
        return `Page URL (${websiteAgentCounts.pageUrl})`;
      default:
        return `All Rules (${websiteAgentCounts.all})`;
    }
  }, [websiteAgentFilter, websiteAgentCounts, websiteChannels]);

  useEffect(() => {
    const handleOpenMailbox = () => setShowMailboxIntegrationDrawer(true);
    const handleOpenBlacklist = () => setShowBlacklistDrawer(true);
    const handleOpenEmailAgent = () => {
      setChannelFilter("email");
      setEmailSubMode("agent");
      setActiveTab("chats");
    };
    window.addEventListener("open-mailbox-integration-settings", handleOpenMailbox);
    window.addEventListener("open-webmail-blacklist", handleOpenBlacklist);
    window.addEventListener("open-email-agent-settings", handleOpenEmailAgent);
    return () => {
      window.removeEventListener("open-mailbox-integration-settings", handleOpenMailbox);
      window.removeEventListener("open-webmail-blacklist", handleOpenBlacklist);
      window.removeEventListener("open-email-agent-settings", handleOpenEmailAgent);
    };
  }, []);

  const DEFAULT_EMAIL_TEMPLATES: EmailTemplate[] = [
    {
      id: "em-tpl-1",
      name: "Appointment Confirmation & Prep",
      subject: "Your Appointment Confirmation with {{doctor_name}} - Mantra Care",
      category: "Appointment Reminder",
      preheader: "Details and preparation instructions for your upcoming appointment.",
      bodyText:
        "Hi {{client_name}},\n\nYour upcoming consultation has been confirmed for {{appointment_date}} at {{appointment_time}} with Dr. {{doctor_name}} at {{clinic_name}}.\n\nPlease arrive 10 minutes prior to your scheduled time or test your camera and microphone for video consultation.\n\nWarm regards,\n{{clinic_name}} Care Team",
      lastModified: "Today at 10:15 AM",
      createdAt: "2026-10-15",
    },
    {
      id: "em-tpl-2",
      name: "Post-Consultation Care Plan & Follow-Up",
      subject: "Summary & Next Steps Following Your Consultation - {{client_name}}",
      category: "Follow-up",
      preheader: "Your personalized treatment summary and follow-up guidelines.",
      bodyText:
        "Hello {{client_name}},\n\nThank you for meeting with Dr. {{doctor_name}} today. Attached is a summary of your treatment plan and prescribed recommendations.\n\nIf you have any questions or experience symptoms, please reply to this email or book your follow-up slot.\n\nBest regards,\nMantra Care Clinical Team",
      lastModified: "Oct 20 at 3:45 PM",
      createdAt: "2026-10-18",
    },
    {
      id: "em-tpl-3",
      name: "New Client Welcome & Medical Intake",
      subject: "Welcome to Mantra Care! Please Complete Your Health Intake",
      category: "Welcome / Onboarding",
      preheader: "Complete your online medical profile before your first visit.",
      bodyText:
        "Welcome to Mantra Care, {{client_name}}!\n\nTo help us prepare for your upcoming visit, please log in to your patient portal and complete your digital medical history form.\n\nPortal Link: {{portal_url}}\n\nSincerely,\nClient Experience Team",
      lastModified: "Oct 18 at 9:00 AM",
      createdAt: "2026-10-12",
    },
    {
      id: "em-tpl-4",
      name: "Itemized Invoice & Payment Receipt",
      subject: "Receipt for Your Recent Visit - Mantra Care",
      category: "Billing",
      preheader: "Payment confirmation and itemized superbill for your records.",
      bodyText:
        "Dear {{client_name}},\n\nThank you for your payment for services rendered on {{appointment_date}} with {{doctor_name}}.\n\nA copy of your itemized superbill and payment receipt is attached for your insurance records.\n\nBilling Department\nMantra Care",
      lastModified: "Oct 15 at 1:30 PM",
      createdAt: "2026-10-10",
    },
    {
      id: "em-tpl-5",
      name: "Annual Preventive Health Checkup",
      subject: "Time for Your Annual Health Assessment, {{client_name}}",
      category: "Clinical Care",
      preheader: "Schedule your routine wellness exam with Mantra Care.",
      bodyText:
        "Hi {{client_name}},\n\nOur records show it is time for your annual routine health checkup. Regular preventive evaluations are essential for proactive health management.\n\nPlease reply or visit {{portal_url}} to choose a convenient date.\n\nStay well,\nMantra Care",
      lastModified: "Oct 12 at 11:20 AM",
      createdAt: "2026-10-05",
    },
  ];

  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>(() => {
    try {
      const stored = localStorage.getItem("emailTemplates");
      return stored ? JSON.parse(stored) : DEFAULT_EMAIL_TEMPLATES;
    } catch {
      return DEFAULT_EMAIL_TEMPLATES;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("emailTemplates", JSON.stringify(emailTemplates));
    } catch { }
  }, [emailTemplates]);

  const filteredEmailTemplates = useMemo(() => {
    if (!emailTemplateSearch.trim()) return emailTemplates;
    const q = emailTemplateSearch.toLowerCase().trim();
    return emailTemplates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.preheader && t.preheader.toLowerCase().includes(q)) ||
        t.bodyText.toLowerCase().includes(q)
    );
  }, [emailTemplates, emailTemplateSearch]);

  const handleSaveEmailTemplate = (saved: EmailTemplate) => {
    setEmailTemplates((prev) => {
      const exists = prev.some((t) => t.id === saved.id);
      if (exists) {
        return prev.map((t) => (t.id === saved.id ? saved : t));
      }
      return [saved, ...prev];
    });
    setShowEmailTemplateDrawer(false);
    setEditingEmailTemplate(null);
  };

  const handleDeleteEmailTemplate = (id: string) => {
    setEmailTemplates((prev) => prev.filter((t) => t.id !== id));
    toast.success("Email template deleted");
  };

  const handleDuplicateEmailTemplate = (tpl: EmailTemplate) => {
    const duplicated: EmailTemplate = {
      ...tpl,
      id: `em-tpl-${Date.now()}`,
      name: `${tpl.name} (Copy)`,
      lastModified: "Just now",
      createdAt: new Date().toISOString().split("T")[0],
    };
    setEmailTemplates((prev) => [duplicated, ...prev]);
    toast.success(`Duplicated "${tpl.name}"`);
  };

  const emailTemplateColumns: TableColumn<EmailTemplate>[] = [
    {
      id: "name",
      header: "NAME",
      align: "left",
      render: (tpl) => (
        <button
          type="button"
          onClick={() => {
            setEditingEmailTemplate(tpl);
            setShowEmailTemplateDrawer(true);
          }}
          className="text-xs font-bold text-fg-soft-alt hover:text-brand-fg transition-colors text-left cursor-pointer"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          {tpl.name}
        </button>
      ),
    },
    {
      id: "subject",
      header: "SUBJECT LINE",
      align: "left",
      render: (tpl) => (
        <span className="text-xs font-medium text-fg-secondary line-clamp-1 max-w-[360px]" title={tpl.subject}>
          {tpl.subject}
        </span>
      ),
    },
    {
      id: "category",
      header: "CATEGORY",
      align: "left",
      render: (tpl) => (
        <span className="text-xs text-fg-secondary font-medium">
          {tpl.category}
        </span>
      ),
    },
    {
      id: "lastModified",
      header: "LAST MODIFIED",
      align: "left",
      render: (tpl) => (
        <span className="text-xs text-fg-muted font-mono tabular-nums">
          {tpl.lastModified}
        </span>
      ),
    },
  ];

  const emailTemplateRowActions: TableRowAction<EmailTemplate>[] = [
    {
      label: "Edit Template",
      icon: <Pencil className="w-3.5 h-3.5 text-primary-fg-500" />,
      onClick: (tpl) => {
        setEditingEmailTemplate(tpl);
        setShowEmailTemplateDrawer(true);
      },
    },
    {
      label: "Share Template",
      icon: <Share2 className="w-3.5 h-3.5 text-primary-fg-600" />,
      onClick: (tpl) =>
        setShareTemplateState({
          name: tpl.name,
          channel: "email",
          subject: tpl.subject,
          message: tpl.bodyText,
        }),
    },
    {
      label: "Duplicate",
      icon: <Copy className="w-3.5 h-3.5 text-fg-muted" />,
      onClick: (tpl) => handleDuplicateEmailTemplate(tpl),
    },
    {
      label: "Delete",
      icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
      isDanger: true,
      onClick: (tpl) => handleDeleteEmailTemplate(tpl.id),
    },
  ];

  const emailTemplateBulkActions: TableBulkAction[] = [
    {
      label: "Delete Selected",
      icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
      isDanger: true,
      onClick: (selectedIds) => {
        setEmailTemplates((prev) => prev.filter((t) => !selectedIds.has(t.id)));
        setSelectedEmailTemplateIds(new Set());
        toast.success(`Deleted ${selectedIds.size} template(s)`);
      },
    },
  ];

  const { processes, getWorkflowStepsForStage } = useProcessStore();
  const [showAssignBotModal, setShowAssignBotModal] = useState(false);
  const [showEnrollCampaignModal, setShowEnrollCampaignModal] = useState(false);
  const [showTestProcessDrawer, setShowTestProcessDrawer] = useState(false);

  const handleChannelChange = (channel: "whatsapp" | "sms" | "website" | "email" | "companion" | "team") => {
    setChannelFilter(channel);
    setShowChannelDropdown(false);
    setActiveTab("chats");
    if (channel === "website" && websiteSubMode === "templates") {
      setWebsiteSubMode("inbox");
    }
    if (channel === "team") {
      const firstTeam = teamConversations[0];
      if (firstTeam) {
        setSelectedConversationId(firstTeam.id);
      }
    } else {
      const firstMatch =
        conversations.find((c) => c.channel === channel && !c.isTeam) ||
        conversations.find((c) => c.channel !== "team" && !c.isTeam);
      if (firstMatch) {
        setSelectedConversationId(firstMatch.id);
      }
    }
  };

  const [emailSubMode, setEmailSubMode] = useState<"inbox" | "agent" | "templates">("inbox");

  const handleSubModeChange = (mode: "inbox" | "agent" | "templates") => {
    if (channelFilter === "email") {
      setEmailSubMode(mode);
      if (mode === "templates") {
        setActiveTab("templates");
      } else {
        setActiveTab("chats");
      }
      return;
    }
    if (channelFilter === "whatsapp") {
      setWhatsappSubMode(mode);
      if (mode === "templates") {
        setActiveTab("templates");
      } else {
        setActiveTab("chats");
      }
      return;
    }
    if (channelFilter === "website") {
      setWebsiteSubMode(mode);
      if (mode === "templates") {
        setActiveTab("templates");
      } else {
        setActiveTab("chats");
      }
      return;
    }
    if (channelFilter === "companion") {
      setCompanionSubMode(mode);
      if (mode === "templates") {
        setActiveTab("templates");
      } else {
        setActiveTab("chats");
      }
      return;
    }
    if (channelFilter === "sms") {
      setSmsSubMode(mode);
      if (mode === "templates") {
        setActiveTab("templates");
      } else {
        setActiveTab("chats");
      }
      return;
    }
    if (mode === "inbox") {
      setActiveTab("chats");
    } else if (mode === "templates") {
      setActiveTab("templates");
    }
  };

  const subMode = useMemo(() => {
    if (channelFilter === "email") {
      if (activeTab === "templates") return "templates";
      return emailSubMode;
    }
    if (channelFilter === "whatsapp") {
      if (activeTab === "templates") return "templates";
      return whatsappSubMode;
    }
    if (channelFilter === "website") {
      if (activeTab === "templates") return "templates";
      return websiteSubMode;
    }
    if (channelFilter === "companion") {
      if (activeTab === "templates") return "templates";
      return companionSubMode;
    }
    if (channelFilter === "sms") {
      if (activeTab === "templates") return "templates";
      return smsSubMode;
    }
    return "inbox";
  }, [channelFilter, activeTab, emailSubMode, whatsappSubMode, websiteSubMode, companionSubMode, smsSubMode]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowComposerGearMenu(false);
        setShowUseTemplateDropdown(false);
        setAssignAgentMenuOpen(false);
        setShowNumberFilterDropdown(false);
        setShowChannelDropdown(false);
        setShowViewFilterDropdown(false);
        setShowEmailGearMenu(false);
        setShowEmailFolderDropdown(false);
        setShowAgentFilterDropdown(false);
        setShowWhatsAppAgentFilterDropdown(false);
        setShowWebsiteChannelDropdown(false);
        setShowWebsiteAgentFilterDropdown(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (gearMenuRef.current && !gearMenuRef.current.contains(e.target as Node)) {
        setShowComposerGearMenu(false);
        setAssignAgentMenuOpen(false);
      }
      if (channelDropdownRef.current && !channelDropdownRef.current.contains(e.target as Node)) {
        setShowChannelDropdown(false);
      }
      if (numberDropdownRef.current && !numberDropdownRef.current.contains(e.target as Node)) {
        setShowNumberFilterDropdown(false);
      }
      if (viewFilterDropdownRef.current && !viewFilterDropdownRef.current.contains(e.target as Node)) {
        setShowViewFilterDropdown(false);
      }
      if (emailGearMenuRef.current && !emailGearMenuRef.current.contains(e.target as Node)) {
        setShowEmailGearMenu(false);
      }
      if (emailFolderDropdownRef.current && !emailFolderDropdownRef.current.contains(e.target as Node)) {
        setShowEmailFolderDropdown(false);
      }
      if (agentFilterDropdownRef.current && !agentFilterDropdownRef.current.contains(e.target as Node)) {
        setShowAgentFilterDropdown(false);
      }
      if (websiteChannelDropdownRef.current && !websiteChannelDropdownRef.current.contains(e.target as Node)) {
        setShowWebsiteChannelDropdown(false);
      }
      if (websiteAgentFilterDropdownRef.current && !websiteAgentFilterDropdownRef.current.contains(e.target as Node)) {
        setShowWebsiteAgentFilterDropdown(false);
      }
      if (companionChannelDropdownRef.current && !companionChannelDropdownRef.current.contains(e.target as Node)) {
        setShowCompanionChannelDropdown(false);
      }
      if (companionInboxTabDropdownRef.current && !companionInboxTabDropdownRef.current.contains(e.target as Node)) {
        setShowCompanionInboxTabDropdown(false);
      }
      if (companionGearMenuRef.current && !companionGearMenuRef.current.contains(e.target as Node)) {
        setShowCompanionGearMenu(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // ── Campaign State ──
  const [campaigns, setCampaigns] = useState<Campaign[]>(() => {
    const stored = localStorage.getItem("whatsappCampaigns");
    return stored ? JSON.parse(stored) : MOCK_CAMPAIGNS;
  });

  useEffect(() => {
    localStorage.setItem("whatsappCampaigns", JSON.stringify(campaigns));
  }, [campaigns]);


  // Handle navigation state (channel, threadId, clientId, emailId)
  useEffect(() => {
    const state = location.state as {
      clientId?: string;
      channel?: "whatsapp" | "sms" | "website" | "email" | "all";
      threadId?: string;
      emailId?: string;
      messageId?: string;
    } | null;

    if (state?.channel) {
      if (state.channel === "whatsapp" || state.channel === "sms" || state.channel === "website" || state.channel === "email") {
        setChannelFilter(state.channel);
      } else {
        setChannelFilter("all");
      }
    }

    if (state?.threadId || state?.emailId || state?.messageId || state?.clientId) {
      const targetId = state.threadId || state.emailId || state.messageId;
      const found = conversations.find(
        (c) =>
          (targetId && c.id === targetId) ||
          (state.clientId && (c as any).clientId === state.clientId)
      );
      if (found) {
        setSelectedConversationId(found.id);
      }
    }
  }, [location.state, conversations]);

  // Memoized team conversations (Team Groups + 1-on-1 Direct Messages with all team members)
  const teamConversations = useMemo(() => {
    const currentUserId = currentUser?.id ? String(currentUser.id) : "1";

    // 1. Group conversations (channel: "team" or isTeam/isGroup)
    const groups: Conversation[] = conversations.filter(
      (c) => (c.channel === "team" || c.isTeam) && c.isGroup
    );

    // 2. Direct Messages for each other team member
    const dms: Conversation[] = [];
    const otherMembers = cleanLegacyMembers(teamMembers).filter(
      (m) =>
        String(m.id) !== currentUserId &&
        (!currentUser?.email || (m.email || "").toLowerCase() !== currentUser.email.toLowerCase())
    );

    for (const tm of otherMembers) {
      const otherId = String(tm.id);
      const dmId = "team-dm-" + [currentUserId, otherId].sort().join("_");
      const existing = conversations.find((c) => c.id === dmId);
      const roleSubtitle = `${tm.role || "Specialist"} · ${tm.department || "Clinical"}`;

      if (existing) {
        dms.push({
          ...existing,
          contactName: tm.name,
          phoneNumber: roleSubtitle,
          channel: "team",
          isTeam: true,
          isGroup: false,
        });
      } else {
        dms.push({
          id: dmId,
          contactName: tm.name,
          phoneNumber: roleSubtitle,
          inboxNumber: "Team Chat",
          channel: "team",
          isTeam: true,
          isGroup: false,
          lastMessage: `Start chatting with ${tm.name}`,
          timestamp: "Available",
          unreadCount: 0,
          status: "open",
          messages: [],
          botStatus: "off",
        });
      }
    }

    return [...groups, ...dms];
  }, [conversations, currentUser, teamMembers]);

  const filteredConversations = useMemo(() => {
    if (chatAudience === "team") {
      return teamConversations.filter((c) => {
        const matchesSearch =
          c.contactName.toLowerCase().includes(chatSearch.toLowerCase()) ||
          c.phoneNumber.toLowerCase().includes(chatSearch.toLowerCase()) ||
          c.lastMessage.toLowerCase().includes(chatSearch.toLowerCase());

        return matchesSearch;
      });
    }

    return conversations.filter((c) => {
      // Exclude team conversations from Contact Chat
      if (c.channel === "team" || c.isTeam) return false;

      const matchesSearch =
        c.contactName.toLowerCase().includes(chatSearch.toLowerCase()) ||
        c.phoneNumber.includes(chatSearch) ||
        c.lastMessage.toLowerCase().includes(chatSearch.toLowerCase());

      const matchesChannel =
        channelFilter === null
          ? false
          : channelFilter === "all"
            ? true
            : c.channel === channelFilter;

      const matchesCompanionTab = (() => {
        if (channelFilter !== "companion") return true;
        // Exclude standalone Care Bot test room — only show client conversations
        if (c.isBot || c.id === "comp-bot" || c.contactName === "Care Bot") return false;
        const myId = currentUser?.id ? String(currentUser.id) : CURRENT_USER_ID;
        if (companionInboxTab === "bot") {
          const isBotHandled =
            c.botStatus === "active" ||
            c.messages.some((m) => m.origin === "bot");
          const isResponsibleForBot =
            activeCompanionChannel?.responsibleMemberIds?.includes(myId) ||
            c.assignedPersonId === myId;
          return isBotHandled || isResponsibleForBot;
        }
        // "my" tab: one-on-one client chats & client groups
        return true;
      })();

      const matchesView =
        viewFilter === "all"
          ? true
          : viewFilter === "unread"
            ? c.unreadCount > 0
            : viewFilter === "assigned_to_me"
              ? c.assignedPersonId === (currentUser?.id ? String(currentUser.id) : CURRENT_USER_ID)
              : c.status === viewFilter;

      return matchesSearch && matchesChannel && matchesCompanionTab && matchesView;
    });
  }, [
    chatAudience,
    teamConversations,
    conversations,
    chatSearch,
    teamFilterTab,
    channelFilter,
    companionInboxTab,
    activeCompanionChannel,
    viewFilter,
    currentUser,
  ]);

  const activeConversation = useMemo(() => {
    const currentUserId = currentUser?.id ? String(currentUser.id) : "1";
    let found = conversations.find((c) => c.id === selectedConversationId);
    if (!found && chatAudience === "team") {
      found = teamConversations.find((c) => c.id === selectedConversationId);
    }
    if (!found) {
      found = filteredConversations.find((c) => c.id === selectedConversationId);
    }
    if (!found) return undefined;

    // If it's a team DM, customize the title and role subtitle for the other member
    if (found.id.startsWith("team-dm-")) {
      const parts = found.id.replace("team-dm-", "").split("_");
      const otherId = parts.find((id) => id !== currentUserId) || parts[0];
      const otherMember = teamMembers.find((m) => String(m.id) === otherId);
      if (otherMember) {
        return {
          ...found,
          contactName: otherMember.name,
          phoneNumber: `${otherMember.role || "Specialist"} · ${otherMember.department || "Clinical"}`,
          channel: "team" as const,
          isTeam: true,
          isGroup: false,
        };
      }
    }
    return found;
  }, [conversations, teamConversations, filteredConversations, selectedConversationId, currentUser, teamMembers, chatAudience]);

  useEffect(() => {
    if (filteredConversations.length > 0) {
      const exists = filteredConversations.some((c) => c.id === selectedConversationId);
      if (!exists) {
        setSelectedConversationId(filteredConversations[0].id);
      }
    }
  }, [filteredConversations, selectedConversationId]);

  useEffect(() => {
    if (activeConversation && activeConversation.unreadCount > 0) {
      setConversations((prev) =>
        prev.map((c) => (c.id === selectedConversationId ? { ...c, unreadCount: 0 } : c))
      );
    }
  }, [selectedConversationId]);

  // ── Campaign Delay Scheduler Interval Loop ──
  useEffect(() => {
    const timer = setInterval(() => {
      setConversations((prev) => {
        let changed = false;
        const now = Date.now();

        const updated = prev.map((c) => {
          if (c.channel === "team") return c;
          if (!c.campaignEnrollments || c.campaignEnrollments.length === 0) return c;
          if (c.assignedPersonId) return c; // Pause campaign execution while human assigned

          let convoChanged = false;
          let newMsgs = [...c.messages];
          let newEnrollments = c.campaignEnrollments.map((e) => {
            if (e.status !== "active" || !e.nextRunAt) return e;
            if (new Date(e.nextRunAt).getTime() <= now) {
              convoChanged = true;
              const camp = campaigns.find((cmp) => cmp.id === e.campaignId);
              if (camp) {
                const stepRes = advanceCampaignStep(c, camp, e.currentNodeIndex);
                stepRes.newMessages.forEach((m) => {
                  newMsgs.push({
                    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    text: m.text,
                    timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                    sender: m.sender,
                    origin: m.origin || "campaign",
                  });
                });
                return stepRes.enrollmentPatch;
              }
            }
            return e;
          });

          if (convoChanged) {
            changed = true;
            const lastText = newMsgs[newMsgs.length - 1]?.text || c.lastMessage;
            return {
              ...c,
              messages: newMsgs,
              lastMessage: lastText,
              timestamp: "Just now",
              campaignEnrollments: newEnrollments,
            };
          }
          return c;
        });

        return changed ? updated : prev;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [campaigns]);

  const handleMarkResolved = () => {
    if (!activeConversation) return;
    const newStatus = activeConversation.status === "open" ? "resolved" : "open";
    setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, status: newStatus } : c));
    toast.success(`Conversation marked as ${newStatus}`);
  };

  const handleToggleBotStatus = () => {
    if (!activeConversation) return;
    const current = activeConversation.botStatus ?? "off";
    const nextStatus = current === "active" ? "paused" : "active";
    setConversations(prev => prev.map(c => c.id === selectedConversationId ? { ...c, botStatus: nextStatus } : c));
    toast.success(`Bot is now ${nextStatus}`);
  };

  const handleAssignPerson = (personId: string, personName: string) => {
    if (!activeConversation) return;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === selectedConversationId
          ? {
            ...c,
            assignedPersonId: personId,
            botStatus: "off",
          }
          : c
      )
    );
    toast.success(personId ? `Assigned to ${personName}` : "Conversation unassigned");
  };

  const handleAssignAgent = () => {
    if (!activeConversation) return;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === selectedConversationId
          ? {
            ...c,
            botStatus: "active",
            assignedPersonId: "",
          }
          : c
      )
    );
    toast.success("Assigned to Agent");
  };

  const handleAssignBot = (bot: BotType) => {
    if (!activeConversation) return;
    const advanceRes = activateBotOnConversation(bot, activeConversation);
    const botMsgs: Message[] = advanceRes.newMessages.map((m) => ({
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: m.text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      sender: m.sender,
      origin: m.origin || "bot",
      buttons: m.buttons,
    }));

    setConversations((prev) =>
      prev.map((c) =>
        c.id === selectedConversationId
          ? {
            ...c,
            assignedBotId: bot.id,
            botStatus: "active",
            assignedPersonId: "", // Clear human assignment on bot activation
            messages: [...c.messages, ...botMsgs],
            lastMessage: botMsgs.length > 0 ? botMsgs[botMsgs.length - 1].text : c.lastMessage,
            timestamp: "Just now",
            botRuntime: advanceRes.botRuntimePatch || {
              currentNodeId: null,
              awaitingFreeText: false,
              pendingHandoffNodeId: null,
            },
          }
          : c
      )
    );
    toast.success(`Assigned chatbot "${bot.name}"`);
  };

  const handleEnrollCampaign = (campaign: Campaign) => {
    if (!activeConversation) return;
    const stepRes = advanceCampaignStep(activeConversation, campaign, 0);
    const campMsgs: Message[] = stepRes.newMessages.map((m) => ({
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: m.text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      sender: m.sender,
      origin: m.origin || "campaign",
    }));

    const existingEnrollments = activeConversation.campaignEnrollments || [];
    const filteredEnrollments = existingEnrollments.filter((e) => e.campaignId !== campaign.id);

    setConversations((prev) =>
      prev.map((c) =>
        c.id === selectedConversationId
          ? {
            ...c,
            messages: [...c.messages, ...campMsgs],
            lastMessage: campMsgs.length > 0 ? campMsgs[campMsgs.length - 1].text : c.lastMessage,
            timestamp: "Just now",
            campaignEnrollments: [...filteredEnrollments, stepRes.enrollmentPatch],
          }
          : c
      )
    );
    toast.success(`Enrolled contact in campaign "${campaign.name}"`);
  };

  const handleSendTemplateDirectly = (template: WhatsappTemplate) => {
    if (!activeConversation) return;
    storeSendTemplate(selectedConversationId, template);
    toast.success(`Template "${template.name}" sent`);
  };

  const handleSendMessage = (text?: string, options?: any) => {
    const textToSend = typeof text === "string" ? text : composerText;
    if ((!textToSend.trim() && !options?.attachment) || !activeConversation) return;
    storeSendMessage(selectedConversationId, textToSend, {
      ...options,
      senderId: currentUser?.id ? String(currentUser.id) : "1",
      senderName: currentUser?.name || "Admin User",
      senderEmail: currentUser?.email || "admin@mantra.care",
      sender: "me",
      recipientName: activeConversation.contactName,
      recipientSubtitle: activeConversation.phoneNumber,
    });
    setComposerText("");
    setReplyingToMessage(null);
    toast.success("Message sent");
  };

  const handleCreateGroup = (params: any) => {
    const newGroup = createGroupConversation({
      ...params,
      ownerId: currentUser?.id ? String(currentUser.id) : "1",
      ownerName: currentUser?.name || "Admin User",
    });
    if (newGroup) {
      setSelectedConversationId(newGroup.id);
      setChannelFilter("team");
    }
  };

  const handleUpdateGroup = (id: string, patch: any) => {
    updateGroupConfig(id, patch);
  };

  const availableNumbersForChannel = useMemo(() => {
    if (channelFilter === "whatsapp") {
      const stored = getStoredWhatsAppNumbers().map((n) => n.displayPhoneNumber);
      const convNumbers = conversations.filter((c) => c.channel === "whatsapp" && c.inboxNumber).map((c) => c.inboxNumber!);
      return Array.from(new Set([...stored, ...convNumbers]));
    }
    if (channelFilter === "sms") {
      return Array.from(new Set(conversations.filter((c) => c.channel === "sms" && c.inboxNumber).map((c) => c.inboxNumber!)));
    }
    if (channelFilter === "email") {
      const convEmails = conversations.filter((c) => c.channel === "email" && c.inboxNumber).map((c) => c.inboxNumber!);
      return Array.from(new Set(["navodya@mantra.care", ...convEmails, "support@mantracare.com"]));
    }
    if (channelFilter === "companion") {
      return ["Companion Portal"];
    }
    return [];
  }, [channelFilter, conversations]);

  useEffect(() => {
    if (availableNumbersForChannel.length > 0) {
      if (!numberFilter || !availableNumbersForChannel.includes(numberFilter)) {
        setNumberFilter(availableNumbersForChannel[0]);
      }
    } else {
      setNumberFilter("");
    }
  }, [availableNumbersForChannel, numberFilter]);

  // ── Templates State ──
  const [globalTemplates, setGlobalTemplates] = useWhatsappTemplates();
  const [templateSearch, setTemplateSearch] = useState("");
  const filteredTemplates = useMemo(() => {
    if (!templateSearch.trim()) return globalTemplates;
    const q = templateSearch.toLowerCase().trim();
    return globalTemplates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.identifier.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.bodyText.toLowerCase().includes(q)
    );
  }, [globalTemplates, templateSearch]);

  // ── Website Templates State ──
  const { templates: websiteTemplates, updateTemplates: setWebsiteTemplates } = useWebsiteTemplates();
  const [websiteTemplateSearch, setWebsiteTemplateSearch] = useState("");
  const [showWebsiteTemplateDrawer, setShowWebsiteTemplateDrawer] = useState(false);
  const [editingWebsiteTemplate, setEditingWebsiteTemplate] = useState<WebsiteTemplate | null>(null);
  const [selectedWebsiteTemplateIds, setSelectedWebsiteTemplateIds] = useState<Set<string>>(new Set());

  const filteredWebsiteTemplates = useMemo(() => {
    const q = websiteTemplateSearch.toLowerCase().trim();
    return websiteTemplates.filter((t) => {
      if (activeWebsiteChannelId && t.channelId !== "all" && t.channelId !== activeWebsiteChannelId) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.shortcut.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.bodyText.toLowerCase().includes(q)
      );
    });
  }, [websiteTemplates, websiteTemplateSearch, activeWebsiteChannelId]);

  const handleSaveWebsiteTemplate = (saved: WebsiteTemplate) => {
    setWebsiteTemplates((prev) => {
      const exists = prev.some((t) => t.id === saved.id);
      return exists ? prev.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev];
    });
    setShowWebsiteTemplateDrawer(false);
    setEditingWebsiteTemplate(null);
  };

  const handleDeleteWebsiteTemplate = (id: string) => {
    setWebsiteTemplates((prev) => prev.filter((t) => t.id !== id));
    toast.success("Website template deleted");
  };

  const websiteTemplateColumns: TableColumn<WebsiteTemplate>[] = [
    {
      id: "name",
      header: "NAME",
      align: "left",
      render: (tpl) => (
        <button
          type="button"
          onClick={() => {
            setEditingWebsiteTemplate(tpl);
            setShowWebsiteTemplateDrawer(true);
          }}
          className="text-xs font-bold text-fg-soft-alt hover:text-brand-fg transition-colors text-left cursor-pointer"
        >
          {tpl.name}
        </button>
      ),
    },
    {
      id: "shortcut",
      header: "SHORTCUT",
      align: "left",
      render: (tpl) => <span className="text-xs font-mono text-fg-tertiary">{tpl.shortcut}</span>,
    },
    {
      id: "category",
      header: "CATEGORY",
      align: "left",
      render: (tpl) => <span className="text-xs font-medium text-fg-secondary">{tpl.category}</span>,
    },
    {
      id: "channel",
      header: "CHANNEL",
      align: "left",
      render: (tpl) => {
        const ch = websiteChannels.find((c) => c.id === tpl.channelId);
        return (
          <span className="text-xs text-fg-tertiary">
            {tpl.channelId === "all" ? "All Channels" : ch?.name || "All Channels"}
          </span>
        );
      },
    },
    {
      id: "bodyText",
      header: "MESSAGE",
      align: "left",
      render: (tpl) => (
        <span className="text-xs text-fg-tertiary line-clamp-1 max-w-[340px]" title={tpl.bodyText}>
          {tpl.bodyText}
        </span>
      ),
    },
    {
      id: "lastModified",
      header: "LAST MODIFIED",
      align: "left",
      render: (tpl) => <span className="text-xs text-fg-muted">{tpl.lastModified}</span>,
    },
  ];

  const websiteTemplateRowActions: TableRowAction<WebsiteTemplate>[] = [
    {
      label: "Edit Template",
      icon: <Pencil className="w-3.5 h-3.5 text-primary-fg-500" />,
      onClick: (tpl) => {
        setEditingWebsiteTemplate(tpl);
        setShowWebsiteTemplateDrawer(true);
      },
    },
    {
      label: "Delete",
      icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
      isDanger: true,
      onClick: (tpl) => handleDeleteWebsiteTemplate(tpl.id),
    },
  ];

  const websiteTemplateBulkActions: TableBulkAction[] = [
    {
      label: "Delete Selected",
      icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
      isDanger: true,
      onClick: (selectedIds) => {
        setWebsiteTemplates((prev) => prev.filter((t) => !selectedIds.has(t.id)));
        setSelectedWebsiteTemplateIds(new Set());
        toast.success(`Deleted ${selectedIds.size} template(s)`);
      },
    },
  ];

  // ── SMS Templates State & Table Config ──
  const { templates: smsTemplates, updateTemplates: setSmsTemplates } = useSmsTemplates();
  const [smsTemplateSearch, setSmsTemplateSearch] = useState("");
  const [showSmsTemplateDrawer, setShowSmsTemplateDrawer] = useState(false);
  const [editingSmsTemplate, setEditingSmsTemplate] = useState<SmsTemplate | null>(null);
  const [selectedSmsTemplateIds, setSelectedSmsTemplateIds] = useState<Set<string>>(new Set());
  const [shareTemplateState, setShareTemplateState] = useState<{
    name: string;
    channel: ShareChannel;
    templateId?: string;
    subject?: string;
    message?: string;
    connectedAccount?: string;
  } | null>(null);

  const filteredSmsTemplates = useMemo(() => {
    const q = smsTemplateSearch.toLowerCase().trim();
    return smsTemplates.filter((t) => {
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.bodyText.toLowerCase().includes(q)
      );
    });
  }, [smsTemplates, smsTemplateSearch]);

  const handleSaveSmsTemplate = (saved: SmsTemplate) => {
    setSmsTemplates((prev) => {
      const exists = prev.some((t) => t.id === saved.id);
      return exists ? prev.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev];
    });
    setShowSmsTemplateDrawer(false);
    setEditingSmsTemplate(null);
  };

  const handleDeleteSmsTemplate = (id: string) => {
    setSmsTemplates((prev) => prev.filter((t) => t.id !== id));
    toast.success("SMS template deleted");
  };

  const smsTemplateColumns: TableColumn<SmsTemplate>[] = [
    {
      id: "name",
      header: "NAME",
      align: "left",
      render: (tpl) => (
        <button
          type="button"
          onClick={() => {
            setEditingSmsTemplate(tpl);
            setShowSmsTemplateDrawer(true);
          }}
          className="text-sm font-bold text-fg-alt hover:text-success-fg-500-alt transition-colors text-left cursor-pointer"
          style={{ fontFamily: "DM Sans, sans-serif" }}
        >
          {tpl.name}
        </button>
      ),
    },
    {
      id: "category",
      header: "CATEGORY",
      align: "left",
      width: "160px",
      render: (tpl) => (
        <span className="text-xs font-medium text-fg-tertiary">{tpl.category}</span>
      ),
    },
    {
      id: "bodyText",
      header: "MESSAGE PREVIEW",
      align: "left",
      render: (tpl) => (
        <span className="text-xs text-fg-tertiary line-clamp-1 max-w-md" title={tpl.bodyText}>
          {tpl.bodyText}
        </span>
      ),
    },
    {
      id: "length",
      header: "LENGTH",
      align: "center",
      width: "110px",
      render: (tpl) => (
        <span className="text-xs text-fg-muted">{tpl.bodyText.length} chars</span>
      ),
    },
  ];

  const smsTemplateRowActions: TableRowAction<SmsTemplate>[] = [
    {
      label: "Edit",
      icon: <Pencil className="w-3.5 h-3.5 text-primary-fg-600" />,
      onClick: (tpl) => {
        setEditingSmsTemplate(tpl);
        setShowSmsTemplateDrawer(true);
      },
    },
    {
      label: "Share Template",
      icon: <Share2 className="w-3.5 h-3.5 text-primary-fg-600" />,
      onClick: (tpl) =>
        setShareTemplateState({
          name: tpl.name,
          channel: "sms",
          message: tpl.bodyText,
        }),
    },
    {
      label: "Delete",
      icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
      isDanger: true,
      onClick: (tpl) => handleDeleteSmsTemplate(tpl.id),
    },
  ];

  const smsTemplateBulkActions: TableBulkAction[] = [
    {
      label: "Delete Selected",
      icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
      isDanger: true,
      onClick: (selectedIds) => {
        setSmsTemplates((prev) => prev.filter((t) => !selectedIds.has(t.id)));
        setSelectedSmsTemplateIds(new Set());
        toast.success(`Deleted ${selectedIds.size} SMS template(s)`);
      },
    },
  ];

  // ── Website Widget Settings Search & Quick Jump State ──
  const [widgetSettingsSearch, setWidgetSettingsSearch] = useState("");

  const WIDGET_SETTINGS_ITEMS = useMemo(() => [
    {
      id: "setting-position",
      title: "Widget Position",
      category: "Appearance & Layout",
      description: "Screen anchor alignment (bottom-right, bottom-left, top corners, centers)",
      keywords: ["position", "anchor", "bottom", "left", "right", "top", "align", "corner"],
      icon: <Sliders className="w-4 h-4 text-brand-fg" />,
    },
    {
      id: "setting-theme",
      title: "Theme & Colors",
      category: "Appearance & Layout",
      description: "Primary brand accent color palette and Light/Dark mode switcher",
      keywords: ["theme", "color", "accent", "primary", "palette", "dark", "light", "mode", "hex"],
      icon: <Palette className="w-4 h-4 text-brand-fg" />,
    },
    {
      id: "setting-launcher-icon",
      title: "Branding & Header",
      category: "Appearance & Layout",
      description: "Bot name, greeting header and white-label signature toggle",
      keywords: ["branding", "name", "bot", "brand", "header", "signature", "white-label", "powered by"],
      icon: <Bot className="w-4 h-4 text-brand-fg" />,
    },
    {
      id: "setting-working-hours",
      title: "Working Time Preferences",
      category: "Appearance & Layout",
      description: "Show widget during business work hours synced with location schedules",
      keywords: ["hours", "working", "schedule", "time", "location", "operating", "days", "timezone"],
      icon: <Clock className="w-4 h-4 text-brand-fg" />,
    },
    {
      id: "setting-intake-form",
      title: "Pre-Chat Intake Form",
      category: "Appearance & Layout",
      description: "Name, email, phone, requirement dropdown and CRM client auto-creation mapping",
      keywords: ["intake", "form", "pre-chat", "fields", "requirement", "process", "client", "mapping", "phone", "email"],
      icon: <Layers className="w-4 h-4 text-brand-fg" />,
    },
    {
      id: "setting-first-responder",
      title: "First Responder",
      category: "Chat Routing & Queue",
      description: "Choose whether AI Assistant or Human Agent responds first to visitor inquiries",
      keywords: ["first", "responder", "ai", "human", "agent", "assistant", "bot", "routing", "priority"],
      icon: <ShieldCheck className="w-4 h-4 text-brand-fg" />,
    },
    {
      id: "setting-agent-queue",
      title: "Queue & Routing & Public Profiles",
      category: "Chat Routing & Queue",
      description: "Assign team members to queue and configure public display names, avatars & titles",
      keywords: ["queue", "agent", "employee", "team", "assign", "routing", "profile", "avatar", "title", "position"],
      icon: <Users className="w-4 h-4 text-brand-fg" />,
    },
    {
      id: "setting-embed-code",
      title: "Widget Embed Code",
      category: "Installation & Embed",
      description: "HTML script tag snippet for instant website installation",
      keywords: ["embed", "code", "script", "install", "html", "snippet", "javascript", "integration"],
      icon: <Code className="w-4 h-4 text-brand-fg" />,
    },
  ], []);

  const filteredWidgetSettings = useMemo(() => {
    if (!widgetSettingsSearch.trim()) return WIDGET_SETTINGS_ITEMS;
    const q = widgetSettingsSearch.toLowerCase().trim();
    return WIDGET_SETTINGS_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q))
    );
  }, [WIDGET_SETTINGS_ITEMS, widgetSettingsSearch]);

  const handleJumpToSetting = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-brand", "transition-all");
      setTimeout(() => {
        el.classList.remove("ring-2", "ring-brand");
      }, 2500);
    }
  };
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [templatesView, setTemplatesView] = useState<"table" | "builder">("table");
  const [showTemplateDrawer, setShowTemplateDrawer] = useState(false);
  const [showVarMapping, setShowVarMapping] = useState(false);
  const [showTemplateLibrary, setShowTemplateLibrary] = useState(false);
  const [templateForm, setTemplateForm] = useState<Omit<WhatsappTemplate, "id" | "createdAt">>({
    name: "", identifier: "", category: "Marketing", language: "English",
    header: { type: "none", content: "" }, bodyText: "", footerText: "", buttons: [], variableMappings: {},
    headerType: "none", headerText: "", headerMediaUrl: "", headerFileName: "",
  });

  const mediaTypes = ["image", "video", "document"] as const;
  const acceptForHeaderType =
    templateForm.headerType === "image"
      ? ".png,.jpg,.jpeg"
      : templateForm.headerType === "video"
        ? ".mp4"
        : ".pdf,.doc,.docx";

  const handleFileDrop = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    setTemplateForm(prev => ({ ...prev, headerMediaUrl: objectUrl, headerFileName: file.name }));
  };

  const handleUseLibraryTemplate = (tpl: LibraryTemplate) => {
    setShowTemplateLibrary(false);
    const newId = `tpl-${Date.now()}`;
    const sanitizedIdentifier = tpl.name.toLowerCase().trim().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_");
    const identifier = `${sanitizedIdentifier}_copy`;

    const newTemplate: WhatsappTemplate = {
      id: newId,
      name: `${tpl.name} (Copy)`,
      identifier,
      category: tpl.category,
      language: tpl.language || "English",
      header: {
        type: tpl.headerType === "image" ? "image" : tpl.headerText ? "text" : "none",
        content: tpl.headerText || ""
      },
      headerType: tpl.headerType || "none",
      headerText: tpl.headerText || "",
      bodyText: tpl.bodyText,
      footerText: tpl.footerText || "",
      buttons: tpl.buttons || [],
      variableMappings: tpl.variableMappings || {},
      createdAt: new Date().toISOString(),
      approvalStatus: "approved",
      metaTemplateId: `LIB_${Date.now()}`,
      submittedAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
    };

    setGlobalTemplates(prev => [...prev, newTemplate]);
    handleEditTemplate(newTemplate);
    setShowTemplateDrawer(true);
    setShowVarMapping(false);
    toast.success(`"${tpl.name}" cloned from library and ready to use`);
  };

  const handleNameChange = (nameVal: string) => {
    const identifierVal = nameVal.toLowerCase().trim().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_");
    setTemplateForm(prev => ({ ...prev, name: nameVal, identifier: editingTemplateId ? prev.identifier : identifierVal }));
  };

  const handleAddButton = () => {
    if (templateForm.buttons.length >= 3) { toast.error("You can add a maximum of 3 buttons."); return; }
    setTemplateForm(prev => ({ ...prev, buttons: [...prev.buttons, { type: "quick_reply", label: "", value: "" }] }));
  };

  const handleRemoveButton = (index: number) => {
    setTemplateForm(prev => ({ ...prev, buttons: prev.buttons.filter((_, i) => i !== index) }));
  };

  const handleButtonChange = (index: number, key: string, value: string) => {
    setTemplateForm(prev => ({ ...prev, buttons: prev.buttons.map((btn, i) => i === index ? { ...btn, [key]: value } : btn) }));
  };

  const handleCreateNewTemplate = () => {
    setEditingTemplateId(null);
    setTemplateForm({ name: "", identifier: "", category: "Marketing", language: "English", header: { type: "none", content: "" }, bodyText: "", footerText: "", buttons: [], variableMappings: {}, headerType: "none", headerText: "", headerMediaUrl: "", headerFileName: "", approvalStatus: "pending" });
    setShowTemplateDrawer(true);
    setShowVarMapping(false);
  };

  const handleEditTemplate = (tpl: WhatsappTemplate) => {
    setEditingTemplateId(tpl.id);
    setTemplateForm({ name: tpl.name, identifier: tpl.identifier, category: tpl.category, language: tpl.language, header: tpl.header || { type: "none", content: "" }, bodyText: tpl.bodyText, footerText: tpl.footerText || "", buttons: tpl.buttons || [], variableMappings: tpl.variableMappings || {}, headerType: tpl.headerType || "none", headerText: tpl.headerText || "", headerMediaUrl: tpl.headerMediaUrl || "", headerFileName: tpl.headerFileName || "", approvalStatus: tpl.approvalStatus || "pending", metaTemplateId: tpl.metaTemplateId, submittedAt: tpl.submittedAt, reviewedAt: tpl.reviewedAt, rejectionReason: tpl.rejectionReason });
    setShowTemplateDrawer(true);
    setShowVarMapping(false);
  };

  const handleDeleteTemplate = (id: string) => {
    if (confirm("Are you sure you want to delete this template?")) {
      setGlobalTemplates(prev => prev.filter(t => t.id !== id));
      toast.success("Template deleted successfully");
      if (editingTemplateId === id) { setShowTemplateDrawer(false); setEditingTemplateId(null); }
    }
  };

  const handleSaveTemplate = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!templateForm.name.trim()) { toast.error("Template name is required"); return; }
    if (!templateForm.identifier.trim()) { toast.error("Template identifier is required"); return; }
    if (!templateForm.bodyText.trim()) { toast.error("Template body text is required"); return; }
    if (templateForm.headerType && mediaTypes.includes(templateForm.headerType as any) && !templateForm.headerMediaUrl?.trim()) {
      toast.error("Media header requires a file upload"); return;
    }
    const isDuplicate = globalTemplates.some(t => t.identifier.toLowerCase() === templateForm.identifier.toLowerCase() && t.id !== editingTemplateId);
    if (isDuplicate) { toast.error("Template identifier must be unique"); return; }
    if (editingTemplateId) {
      setGlobalTemplates(prev => prev.map(t => t.id === editingTemplateId ? { ...t, ...templateForm } : t));
      toast.success("Template updated successfully");
    } else {
      const newTemplate: WhatsappTemplate = { id: `tpl-${Date.now()}`, ...templateForm, createdAt: new Date().toISOString(), approvalStatus: "pending" };
      setGlobalTemplates(prev => [...prev, newTemplate]);
      toast.success("Template created successfully");
    }
    setShowTemplateDrawer(false);
    setEditingTemplateId(null);
  };

  // ── Action Dropdowns Position State & Refs ──
  const [openMenuCampaignId, setOpenMenuCampaignId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const campaignTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [selectedTemplates, setSelectedTemplates] = useState<Set<string>>(new Set());
  const [selectedCampaigns, setSelectedCampaigns] = useState<Set<string>>(new Set());

  const [approvingTemplate, setApprovingTemplate] = useState<WhatsappTemplate | null>(null);
  const [showApprovalModal, setShowApprovalModal] = useState(false);

  const [viewDrawerOpen, setViewDrawerOpen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [viewingCampaign, setViewingCampaign] = useState<Campaign | null>(null);
  const [showCampaignBuilder, setShowCampaignBuilder] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [sharingCampaign, setSharingCampaign] = useState<Campaign | null>(null);
  const [campaignForm, setCampaignForm] = useState({ name: "", audience: "" });
  const [campaignNodes, setCampaignNodes] = useState<CampaignNode[]>([
    { id: "n1", type: "message", label: "Message 1", content: "", templateIdentifier: "" },
    { id: "n2", type: "end", label: "End Flow" },
  ]);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);

  // Close menus on scroll (page or container scroll) and screen resize
  useEffect(() => {
    if (!openMenuCampaignId) return;
    const handleScroll = () => {
      setOpenMenuCampaignId(null);
    };
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [openMenuCampaignId]);

  const openCampaignMenu = (campaignId: string) => {
    const btn = campaignTriggerRefs.current[campaignId];
    if (btn) {
      const rect = btn.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom + window.scrollY + 4,
        left: rect.right + window.scrollX - 176, // right-align button (w-44 = 176px)
      });
    }
    setOpenMenuCampaignId(campaignId);
  };

  const handleTemplateApprovalSubmit = (templateId: string, patch: Partial<WhatsappTemplate>) => {
    const approvedPatch: Partial<WhatsappTemplate> = {
      ...patch,
      approvalStatus: "approved",
      reviewedAt: new Date().toISOString(),
    };
    setGlobalTemplates(prev => prev.map(t => t.id === templateId ? { ...t, ...approvedPatch } : t));
    const targetTpl = globalTemplates.find(t => t.id === templateId);
    toast.success(`"${targetTpl?.name || "Template"}" approved and ready to use`);
  };

  const handleToggleCampaign = (id: string) => {
    setCampaigns(prev => prev.map(c => {
      if (c.id !== id) return c;
      const next = c.status === "active" ? "paused" : c.status === "paused" ? "active" : c.status;
      toast.success(`Campaign ${next === "active" ? "resumed" : "paused"}`);
      return { ...c, status: next };
    }));
  };

  const handleDeleteCampaign = (id: string) => {
    if (confirm("Delete this campaign?")) {
      setCampaigns(prev => prev.filter(c => c.id !== id));
      toast.success("Campaign deleted");
    }
  };

  const handleOpenView = (campaign: Campaign) => { setViewingCampaign(campaign); setViewDrawerOpen(true); setOpenMenuCampaignId(null); };

  const handleOpenEdit = (campaign: Campaign) => {
    setEditingCampaignId(campaign.id);
    setCampaignForm({ name: campaign.name, audience: campaign.audience });
    setCampaignNodes(campaign.nodes.map(n => ({ ...n })));
    setShowCampaignBuilder(true);
    setOpenMenuCampaignId(null);
  };

  const handleOpenCreate = () => {
    setEditingCampaignId(null);
    setCampaignForm({ name: "", audience: "" });
    setCampaignNodes([
      { id: "n1", type: "message", label: "Message 1", content: "", templateIdentifier: "" },
      { id: "n2", type: "end", label: "End Flow" },
    ]);
    setShowCampaignBuilder(true);
  };

  const handleNewCampaignFromAnywhere = () => {
    handleOpenCreate();
    handleTabChange("campaigns");
  };

  const handleShareCampaign = (
    campaign: Campaign,
    payload: {
      channel: "whatsapp" | "sms";
      clientIds: string[];
      manualRecipients: { name?: string; phone: string }[];
      audienceName?: string;
    }
  ) => {
    const totalRecipients = payload.clientIds.length + payload.manualRecipients.length;
    if (totalRecipients === 0) return;

    setConversations(prev => {
      const updated = [...prev];

      const processRecipient = (name: string, phone: string) => {
        let existingIdx = updated.findIndex(c => c.phoneNumber === phone);
        let convo: Conversation;
        if (existingIdx >= 0) {
          convo = { ...updated[existingIdx] };
        } else {
          convo = {
            id: `conv-share-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            contactName: name,
            phoneNumber: phone,
            channel: payload.channel,
            lastMessage: "",
            timestamp: "Just now",
            unreadCount: 0,
            status: "open",
            messages: [],
            botStatus: "off",
            assignedPersonId: "",
          };
          updated.push(convo);
          existingIdx = updated.length - 1;
        }

        const stepRes = advanceCampaignStep(convo as ConversationShape, campaign, 0);
        const newMsgs: Message[] = stepRes.newMessages.map(m => ({
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: m.text,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          sender: m.sender,
          origin: (m.origin || "campaign") as Message["origin"],
          buttons: m.buttons,
          header: m.header,
        }));
        const lastMsg = newMsgs[newMsgs.length - 1];
        const existingEnrollments = convo.campaignEnrollments || [];
        const filteredEnrollments = existingEnrollments.filter(e => e.campaignId !== campaign.id);
        updated[existingIdx] = {
          ...convo,
          channel: payload.channel,
          messages: [...convo.messages, ...newMsgs],
          lastMessage: lastMsg?.text || convo.lastMessage || campaign.name,
          timestamp: "Just now",
          campaignEnrollments: [...filteredEnrollments, stepRes.enrollmentPatch],
        };
      };

      // 1. Process clientIds via shared getClientList — same data source as CampaignShareModal
      const allClients = getClientList();
      payload.clientIds.forEach(clientId => {
        const found = allClients.find(c => c.id === clientId);
        const clientName = found?.name || clientId;
        // Never fall back to a shared default phone — use a per-client unique fallback
        const clientPhone = (found?.phoneNumber && found.phoneNumber.trim() !== "")
          ? found.phoneNumber
          : `unresolved-${clientId}`;
        processRecipient(clientName, clientPhone);
      });

      // 2. Process manualRecipients
      payload.manualRecipients.forEach(rec => {
        const name = rec.name || rec.phone;
        const phone = rec.phone;
        processRecipient(name, phone);
      });

      return updated;
    });

    setCampaigns(prev =>
      prev.map(c =>
        c.id === campaign.id
          ? {
            ...c,
            audienceName: payload.audienceName,
            audienceClientIds: payload.clientIds,
            audienceManualRecipients: payload.manualRecipients,
            audience: `${payload.audienceName} (${totalRecipients})`,
            // Increment sent & delivered (demo flow mirrors them)
            sent: (c.sent || 0) + totalRecipients,
            delivered: (c.delivered || 0) + totalRecipients,
            // Sharing a draft campaign activates it (Launch button is removed)
            status: c.status === "draft" ? "active" : c.status,
          }
          : c
      )
    );

    toast.success(`Campaign shared with ${totalRecipients} recipient${totalRecipients !== 1 ? "s" : ""}`);
  };

  const handleAddNode = (type: CampaignNode["type"]) => {
    const newNode: CampaignNode = {
      id: `n${Date.now()}`,
      type,
      label: type === "message" ? "New Message" : type === "delay" ? "Wait" : type === "condition" ? "Check Condition" : "End Flow",
      content: type === "message" ? "" : undefined,
      templateIdentifier: type === "message" ? "" : undefined,
      delayValue: type === "delay" ? 1 : undefined,
      delayUnit: type === "delay" ? "days" : undefined,
      messageMode: type === "message" ? "text" : undefined,
      targetBotId: type === "message" ? "" : undefined,
      conditionFieldSource: type === "condition" ? "client" : undefined,
      conditionField: type === "condition" ? "name" : undefined,
      conditionOp: type === "condition" ? "equals" : undefined,
      conditionValue: type === "condition" ? "" : undefined,
    };
    setCampaignNodes(prev => {
      const withoutEnd = prev.filter(n => n.type !== "end");
      return [...withoutEnd, newNode, { id: `end-${Date.now()}`, type: "end", label: "End Flow" }];
    });
    setEditingNodeId(newNode.id);
  };

  const handleSaveCampaign = () => {
    if (!campaignForm.name.trim()) { toast.error("Campaign name is required"); return; }
    if (editingCampaignId) {
      setCampaigns(prev => prev.map(c => c.id === editingCampaignId ? { ...c, name: campaignForm.name, audience: campaignForm.audience || "All contacts", nodes: campaignNodes } : c));
      toast.success("Campaign updated successfully");
    } else {
      const newCampaign: Campaign = {
        id: `cmp-${Date.now()}`, name: campaignForm.name, status: "draft",
        audience: campaignForm.audience || "All contacts", sent: 0, delivered: 0, opened: 0, clicked: 0,
        createdAt: new Date().toISOString().split("T")[0], nodes: campaignNodes,
      };
      setCampaigns(prev => [...prev, newCampaign]);
      toast.success("Campaign saved as draft");
    }
    setShowCampaignBuilder(false);
    setEditingCampaignId(null);
  };

  // ── Chatbot state is now managed inside <ChatbotTab /> ──

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7">
        <PageHeader
          title="Messenger"
          subtitle="Message clients over WhatsApp, SMS, and Website, and manage templates & settings"
          badge={
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary-50 text-brand-fg border border-primary-200/60">
              Omnichannel
            </span>
          }
        >
          <button
            type="button"
            onClick={() => {
              if (channelFilter === "website") {
                setShowTestWebsiteDrawer(true);
              } else {
                setShowTestProcessDrawer(true);
              }
            }}
            className="text-[11px] font-mono font-medium text-fg-subtle hover:text-fg-soft transition-colors px-1.5 py-0.5 rounded hover:bg-surface-muted/80 cursor-pointer"
            title="Open Test Simulator"
          >
            (dev)
          </button>
          <HowItWorksButton onClick={() => setShowHelp(true)} label="How Messenger Works" />
        </PageHeader>

        {/* ── Official PageTopBar matching DESIGN.md & other pages ── */}
        <PageTopBar
          modes={
            isMobile &&
              chatAudience !== "team" &&
              (channelFilter === "whatsapp" ||
                channelFilter === "sms" ||
                channelFilter === "website" ||
                channelFilter === "companion" ||
                channelFilter === "email")
              ? [
                { id: "inbox", label: channelFilter === "email" ? "Mails" : "Inbox" },
                { id: "agent", label: "Agent" },
                { id: "templates", label: channelFilter === "email" ? "Template" : "Templates" },
              ]
              : undefined
          }
          activeMode={subMode}
          onModeChange={(id) => handleSubModeChange(id as "inbox" | "agent" | "templates")}
          leftElement={
            <div className="flex items-center gap-2 max-md:contents" data-mtb-first="true">
              {/* Channel Dropdown: WhatsApp, SMS, Website, Email, Companion, Team Chat */}
              <div className="relative shrink-0" ref={channelDropdownRef}>
                <button
                  type="button"
                  onClick={() => {
                    setShowChannelDropdown((prev) => !prev);
                    setShowNumberFilterDropdown(false);
                    setShowViewFilterDropdown(false);
                  }}
                  className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-bold text-fg-soft-alt flex items-center gap-2 transition-colors shadow-2xs cursor-pointer"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                  title="Select Channel"
                  aria-label={`Channel: ${channelFilter === "whatsapp" ? "WhatsApp" : channelFilter === "sms" ? "SMS" : channelFilter === "website" ? "Website" : channelFilter === "email" ? "Email" : channelFilter === "companion" ? "Companion" : channelFilter === "team" ? "Team Chat" : "All Channels"}`}
                >
                  {channelFilter === "whatsapp" && (
                    <div className="flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-sm bg-[#25D366] flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" fill="white" aria-hidden="true">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884" />
                        </svg>
                      </span>
                      <span className="text-[#128C7E] font-boldWhatsApp max-md:sr-only">WhatsApp</span>
                    </div>
                  )}
                  {channelFilter === "sms" && (
                    <div className="flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-sm bg-[#F22F46] flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 48 48" className="w-2.5 h-2.5" fill="white" aria-hidden="true">
                          <circle cx="24" cy="24" r="18" fill="none" stroke="white" strokeWidth="4" />
                          <circle cx="17" cy="17" r="3" fill="white" />
                          <circle cx="31" cy="17" r="3" fill="white" />
                          <circle cx="17" cy="31" r="3" fill="white" />
                          <circle cx="31" cy="31" r="3" fill="white" />
                        </svg>
                      </span>
                      <span className="text-success-fg-500-alt font-boldSMS max-md:sr-only">SMS</span>
                    </div>
                  )}
                  {channelFilter === "website" && (
                    <div className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-accent-indigo-fg-500-alt" />
                      <span className="text-accent-indigo-fg-500-alt font-boldWebsite max-md:sr-only">Website</span>
                    </div>
                  )}
                  {channelFilter === "email" && (
                    <div className="flex items-center gap-1.5">
                      <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0" aria-hidden="true">
                        <path fill="#EA4335" d="M6 8v32h12V27.7L6 8z" />
                        <path fill="#34A853" d="M42 8v32H30V27.7L42 8z" />
                        <path fill="#4285F4" d="M6 8l18 12.3L42 8H6z" />
                        <path fill="#FBBC05" d="M18 27.7V40h12V27.7L24 31.7l-6-4z" />
                      </svg>
                      <span className="text-info-fg-600-alt font-boldEmail max-md:sr-only">Email</span>
                    </div>
                  )}
                  {channelFilter === "companion" && (
                    <div className="flex items-center gap-1.5">
                      <img src={symbolLogo} alt="MantraAssist" className="w-4 h-4 rounded-sm object-contain shrink-0" />
                      <span className="text-primary-fg-600-alt font-boldCompanion max-md:sr-only">Companion</span>
                    </div>
                  )}
                  {channelFilter === "team" && (
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-brand-fg" />
                      <span className="text-brand-fg font-boldTeam Chat max-md:sr-only">Team Chat</span>
                    </div>
                  )}
                  {channelFilter === "all" && (
                    <div className="flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5 text-fg-tertiary" />
                      <span className="text-fg-secondary font-boldAll Channels max-md:sr-only">All Channels</span>
                    </div>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showChannelDropdown ? "rotate-180" : ""
                      }`}
                  />
                </button>

                {showChannelDropdown && (
                  <div
                    className="absolute left-0 mt-1 w-48 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <button
                      type="button"
                      onClick={() => handleChannelChange("whatsapp")}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${channelFilter === "whatsapp" ? "text-[#128C7E] font-bold bg-success-50/60" : "text-fg-soft-alt"
                        }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-sm bg-[#25D366] flex items-center justify-center shrink-0">
                          <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" fill="white" aria-hidden="true">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884" />
                          </svg>
                        </span>
                        <span>WhatsApp</span>
                      </span>
                      {channelFilter === "whatsapp" && <Check className="w-3.5 h-3.5 text-[#128C7E]" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleChannelChange("sms")}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${channelFilter === "sms" ? "text-success-fg-500-alt font-bold bg-success-50/60" : "text-fg-soft-alt"
                        }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-sm bg-[#F22F46] flex items-center justify-center shrink-0">
                          <svg viewBox="0 0 48 48" className="w-2.5 h-2.5" fill="white" aria-hidden="true">
                            <circle cx="24" cy="24" r="18" fill="none" stroke="white" strokeWidth="4" />
                            <circle cx="17" cy="17" r="3" fill="white" />
                            <circle cx="31" cy="17" r="3" fill="white" />
                            <circle cx="17" cy="31" r="3" fill="white" />
                            <circle cx="31" cy="31" r="3" fill="white" />
                          </svg>
                        </span>
                        <span>SMS</span>
                      </span>
                      {channelFilter === "sms" && <Check className="w-3.5 h-3.5 text-success-fg-500-alt" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleChannelChange("website")}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${channelFilter === "website" ? "text-accent-indigo-fg-500-alt font-bold bg-accent-indigo-50/60" : "text-fg-soft-alt"
                        }`}
                    >
                      <span className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-accent-indigo-fg-500-alt shrink-0" />
                        <span>Website</span>
                      </span>
                      {channelFilter === "website" && <Check className="w-3.5 h-3.5 text-accent-indigo-fg-500-alt" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleChannelChange("email")}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${channelFilter === "email" ? "text-info-fg-600-alt font-bold bg-info-50/60" : "text-fg-soft-alt"
                        }`}
                    >
                      <span className="flex items-center gap-2">
                        <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0" aria-hidden="true">
                          <path fill="#EA4335" d="M6 8v32h12V27.7L6 8z" />
                          <path fill="#34A853" d="M42 8v32H30V27.7L42 8z" />
                          <path fill="#4285F4" d="M6 8l18 12.3L42 8H6z" />
                          <path fill="#FBBC05" d="M18 27.7V40h12V27.7L24 31.7l-6-4z" />
                        </svg>
                        <span>Email</span>
                      </span>
                      {channelFilter === "email" && <Check className="w-3.5 h-3.5 text-info-fg-600-alt" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleChannelChange("companion")}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${channelFilter === "companion" ? "text-primary-fg-600-alt font-bold bg-primary-50/60" : "text-fg-soft-alt"
                        }`}
                    >
                      <span className="flex items-center gap-2">
                        <img src={symbolLogo} alt="MantraAssist" className="w-4 h-4 rounded-sm object-contain shrink-0" />
                        <span>Companion</span>
                      </span>
                      {channelFilter === "companion" && <Check className="w-3.5 h-3.5 text-primary-fg-600-alt" />}
                    </button>

                    <div className="my-1 border-t border-line-subtle-alt" />

                    <button
                      type="button"
                      onClick={() => handleChannelChange("team")}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${channelFilter === "team" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                        }`}
                    >
                      <span className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-brand-fg shrink-0 md:hidden" aria-hidden="true" />
                        <span>Team Chat</span>
                      </span>
                      {channelFilter === "team" && <Check className="w-3.5 h-3.5 text-brand-fg" />}
                    </button>
                  </div>
                )}
              </div>

              {/* Sub-modes: Inbox | Agent | Templates for WhatsApp only */}
              {channelFilter === "whatsapp" && (
                <>
                  <div className="inline-flex items-center p-0.5 bg-muted/60 border border-border/80 rounded-xl gap-0.5 shrink-0 max-md:hidden">
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("inbox")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "inbox"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Inbox</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("agent")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "agent"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Agent</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("templates")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "templates"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Templates</span>
                    </button>
                  </div>

                  {/* WhatsApp Agent Filter Dropdown in Topbar */}
                  {subMode === "agent" && (
                    <div className="relative shrink-0" ref={whatsappAgentFilterDropdownRef}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowWhatsAppAgentFilterDropdown((prev) => !prev);
                          setShowAgentFilterDropdown(false);
                          setShowNumberFilterDropdown(false);
                          setShowEmailFolderDropdown(false);
                          setShowViewFilterDropdown(false);
                          setShowChannelDropdown(false);
                        }}
                        className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                        title="Filter WhatsApp Rules"
                      >
                        <Filter className="w-3.5 h-3.5 text-fg-subtle" />
                        <span className="max-md:sr-only">{whatsappAgentFilterLabel}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showWhatsAppAgentFilterDropdown ? "rotate-180" : ""
                            }`}
                        />
                      </button>

                      {showWhatsAppAgentFilterDropdown && (
                        <div
                          className="absolute left-0 mt-1 w-64 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setWhatsappAgentFilter("all");
                              setShowWhatsAppAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${whatsappAgentFilter === "all" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>All Rules</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({whatsappAgentCounts.all})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setWhatsappAgentFilter("active");
                              setShowWhatsAppAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${whatsappAgentFilter === "active" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>Active</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({whatsappAgentCounts.active})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setWhatsappAgentFilter("template");
                              setShowWhatsAppAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${whatsappAgentFilter === "template" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>Template Replies</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({whatsappAgentCounts.template})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setWhatsappAgentFilter("new_message");
                              setShowWhatsAppAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${whatsappAgentFilter === "new_message" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>New Messages</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({whatsappAgentCounts.newMessage})</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Sub-modes: Inbox | Agent | Templates for SMS */}
              {channelFilter === "sms" && (
                <>
                  <div className="inline-flex items-center p-0.5 bg-muted/60 border border-border/80 rounded-xl gap-0.5 shrink-0 max-md:hidden">
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("inbox")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "inbox"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Inbox</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("agent")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "agent"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Agent</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("templates")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "templates"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Templates</span>
                    </button>
                  </div>

                  {subMode === "agent" && (
                    <div className="relative shrink-0" ref={smsAgentFilterDropdownRef}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSmsAgentFilterDropdown((prev) => !prev);
                          setShowWhatsAppAgentFilterDropdown(false);
                          setShowAgentFilterDropdown(false);
                          setShowNumberFilterDropdown(false);
                          setShowEmailFolderDropdown(false);
                          setShowViewFilterDropdown(false);
                          setShowChannelDropdown(false);
                        }}
                        className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                        title="Filter SMS Rules"
                      >
                        <Filter className="w-3.5 h-3.5 text-fg-subtle" />
                        <span className="max-md:sr-only">{smsAgentFilterLabel}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showSmsAgentFilterDropdown ? "rotate-180" : ""
                            }`}
                        />
                      </button>

                      {showSmsAgentFilterDropdown && (
                        <div
                          className="absolute left-0 mt-1 w-64 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSmsAgentFilter("all");
                              setShowSmsAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${smsAgentFilter === "all" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>All Rules</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({smsAgentCounts.all})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSmsAgentFilter("active");
                              setShowSmsAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${smsAgentFilter === "active" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>Active</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({smsAgentCounts.active})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSmsAgentFilter("template");
                              setShowSmsAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${smsAgentFilter === "template" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>Template Replies</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({smsAgentCounts.template})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSmsAgentFilter("new_message");
                              setShowSmsAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${smsAgentFilter === "new_message" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>New Messages</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({smsAgentCounts.newMessage})</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Phone Number Selector: For WhatsApp and SMS */}
              {subMode === "inbox" && (channelFilter === "whatsapp" || channelFilter === "sms") && (
                <div className="relative shrink-0" ref={numberDropdownRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNumberFilterDropdown((prev) => !prev);
                      setShowViewFilterDropdown(false);
                      setShowChannelDropdown(false);
                    }}
                    className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer font-mono tabular-nums"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                    title="Select phone number"
                    aria-label={`Phone number: ${numberFilter || availableNumbersForChannel[0] || "none selected"}`}
                  >
                    <span className="truncate max-w-[140px] max-md:hidden">
                      {numberFilter || availableNumbersForChannel[0] || "Select Number"}
                    </span>
                    <Phone className="w-4 h-4 md:hidden text-fg-tertiary" aria-hidden="true" />
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showNumberFilterDropdown ? "rotate-180" : ""
                        }`}
                    />
                  </button>

                  {showNumberFilterDropdown && (
                    <div
                      className="absolute left-0 mt-1 w-56 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100 font-mono tabular-nums"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {availableNumbersForChannel.map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            setNumberFilter(num);
                            setShowNumberFilterDropdown(false);
                          }}
                          className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${(numberFilter || availableNumbersForChannel[0]) === num
                            ? "text-brand-fg font-bold bg-primary-50/60"
                            : "text-fg-soft-alt"
                            }`}
                        >
                          <span>{num}</span>
                          {(numberFilter || availableNumbersForChannel[0]) === num && (
                            <Check className="w-3.5 h-3.5 text-brand-fg" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Website Channel Navigation: Channel Dropdown FIRST, then Inbox | Agent | Templates */}
              {channelFilter === "website" && (
                <>
                  {/* Website Channel Dropdown with + Add channel text CTA */}
                  <div className="relative shrink-0" ref={websiteChannelDropdownRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowWebsiteChannelDropdown((prev) => !prev);
                        setShowWebsiteAgentFilterDropdown(false);
                        setShowChannelDropdown(false);
                        setShowNumberFilterDropdown(false);
                      }}
                      className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                      title="Select Website Channel"
                    >
                      <span className="truncate max-w-[160px]">
                        {activeWebsiteChannel?.name || "Select Website Channel"}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showWebsiteChannelDropdown ? "rotate-180" : ""
                          }`}
                      />
                    </button>

                    {showWebsiteChannelDropdown && (
                      <div
                        className="absolute left-0 mt-1 w-56 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <div className="max-h-56 overflow-y-auto py-0.5">
                          {websiteChannels.map((ch) => {
                            const isSelected = ch.id === activeWebsiteChannelId;
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => {
                                  selectWebsiteChannel(ch.id);
                                  if (subMode === "agent") {
                                    setWebsiteAgentFilter(`channel:${ch.id}`);
                                  }
                                  setShowWebsiteChannelDropdown(false);
                                }}
                                className={`w-full text-left px-3.5 py-2 hover:bg-muted transition-colors cursor-pointer truncate ${isSelected ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt font-medium"
                                  }`}
                              >
                                {ch.name}
                              </button>
                            );
                          })}
                        </div>

                        <div className="my-1 border-t border-line-subtle-alt" />
                        <button
                          type="button"
                          onClick={() => {
                            setShowWebsiteChannelDropdown(false);
                            setEditingWebsiteChannel(null);
                            setShowWebsiteChannelDrawer(true);
                          }}
                          className="w-full text-left px-3.5 py-2 flex items-center gap-1.5 text-brand-fg hover:bg-primary-50/70 font-semibold transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add channel</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Website Sub-modes: Inbox | Agent | Templates */}
                  <div className="inline-flex items-center p-0.5 bg-muted/60 border border-border/80 rounded-xl gap-0.5 shrink-0 max-md:hidden">
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("inbox")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "inbox"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Inbox</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("agent")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "agent"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Agent</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("templates")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "templates"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Templates</span>
                    </button>
                  </div>

                  {/* Website Agent Filter Dropdown */}
                  {subMode === "agent" && (
                    <div className="relative shrink-0" ref={websiteAgentFilterDropdownRef}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowWebsiteAgentFilterDropdown((prev) => !prev);
                          setShowWebsiteChannelDropdown(false);
                          setShowChannelDropdown(false);
                        }}
                        className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                        title="Filter Website Agent Rules"
                      >
                        <Filter className="w-3.5 h-3.5 text-fg-subtle" />
                        <span className="truncate max-w-[160px]">{websiteAgentFilterLabel}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showWebsiteAgentFilterDropdown ? "rotate-180" : ""
                            }`}
                        />
                      </button>

                      {showWebsiteAgentFilterDropdown && (
                        <div
                          className="absolute left-0 mt-1 w-60 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          {[
                            { id: "all", label: "All Rules", count: websiteAgentCounts.all },
                            { id: "active", label: "Active", count: websiteAgentCounts.active },
                            { id: "new_message", label: "New Visitor Chat", count: websiteAgentCounts.newMessage },
                            { id: "requirement_selected", label: "Pre-chat Requirement", count: websiteAgentCounts.requirement },
                            { id: "page_url", label: "Page URL Match", count: websiteAgentCounts.pageUrl },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setWebsiteAgentFilter(opt.id);
                                setShowWebsiteAgentFilterDropdown(false);
                              }}
                              className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${websiteAgentFilter === opt.id ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                                }`}
                            >
                              <span>{opt.label}</span>
                              <span className="text-fg-subtle font-mono text-[11px]">({opt.count})</span>
                            </button>
                          ))}
                          {websiteChannels.length > 0 && (
                            <>
                              <div className="my-1 border-t border-line-subtle-alt" />
                              <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-fg-subtle">
                                By Channel
                              </div>
                              {websiteChannels.map((ch) => (
                                <button
                                  key={ch.id}
                                  type="button"
                                  onClick={() => {
                                    setWebsiteAgentFilter(`channel:${ch.id}`);
                                    setShowWebsiteAgentFilterDropdown(false);
                                  }}
                                  className={`w-full text-left px-3.5 py-1.5 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${websiteAgentFilter === `channel:${ch.id}`
                                    ? "text-brand-fg font-bold bg-primary-50/60"
                                    : "text-fg-soft-alt"
                                    }`}
                                >
                                  <span className="truncate">{ch.name}</span>
                                  {websiteAgentFilter === `channel:${ch.id}` && (
                                    <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                                  )}
                                </button>
                              ))}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Companion Channel Navigation: Care Bots | My Chats Dropdown, Bot Dropdown (when Care Bots), then Inbox | Agent | Templates */}
              {channelFilter === "companion" && (
                <>
                  {/* Care Bots / My Chats Dropdown (no icon) */}
                  <div className="relative shrink-0" ref={companionInboxTabDropdownRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCompanionInboxTabDropdown((prev) => !prev);
                        setShowCompanionChannelDropdown(false);
                        setShowWebsiteAgentFilterDropdown(false);
                        setShowChannelDropdown(false);
                        setShowNumberFilterDropdown(false);
                      }}
                      className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>{companionInboxTab === "bot" ? "Care Bots" : "My Chats"}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showCompanionInboxTabDropdown ? "rotate-180" : ""
                          }`}
                      />
                    </button>

                    {showCompanionInboxTabDropdown && (
                      <div
                        className="absolute left-0 mt-1 w-44 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setCompanionInboxTab("bot");
                            setShowCompanionInboxTabDropdown(false);
                          }}
                          className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${companionInboxTab === "bot" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                            }`}
                        >
                          <span>Care Bots</span>
                          {companionInboxTab === "bot" && <Check className="w-3.5 h-3.5 text-brand-fg" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCompanionInboxTab("my");
                            setShowCompanionInboxTabDropdown(false);
                          }}
                          className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${companionInboxTab === "my" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                            }`}
                        >
                          <span>My Chats</span>
                          {companionInboxTab === "my" && <Check className="w-3.5 h-3.5 text-brand-fg" />}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Companion Bot Dropdown (only when Care Bots is selected, no icon) */}
                  {companionInboxTab === "bot" && (
                    <div className="relative shrink-0" ref={companionChannelDropdownRef}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCompanionChannelDropdown((prev) => !prev);
                          setShowCompanionInboxTabDropdown(false);
                          setShowWebsiteAgentFilterDropdown(false);
                          setShowChannelDropdown(false);
                          setShowNumberFilterDropdown(false);
                        }}
                        className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                        title="Select Companion Bot"
                      >
                        <span className="truncate max-w-[160px]">
                          {activeCompanionChannel?.name || "Select Companion Bot"}
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showCompanionChannelDropdown ? "rotate-180" : ""
                            }`}
                        />
                      </button>

                      {showCompanionChannelDropdown && (
                        <div
                          className="absolute left-0 mt-1 w-56 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <div className="max-h-56 overflow-y-auto py-0.5">
                            {companionChannels.map((ch) => {
                              const isSelected = ch.id === activeCompanionChannelId;
                              return (
                                <button
                                  key={ch.id}
                                  type="button"
                                  onClick={() => {
                                    selectCompanionChannel(ch.id);
                                    setShowCompanionChannelDropdown(false);
                                  }}
                                  className={`w-full text-left px-3.5 py-2 hover:bg-muted transition-colors cursor-pointer truncate flex items-center justify-between gap-2 ${isSelected ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt font-medium"
                                    }`}
                                >
                                  <span className="truncate">{ch.name}</span>
                                  {!ch.isActive && (
                                    <span className="text-[10px] text-fg-subtle font-normal shrink-0">Paused</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          <div className="my-1 border-t border-line-subtle-alt" />
                          <button
                            type="button"
                            onClick={() => {
                              setShowCompanionChannelDropdown(false);
                              setEditingCompanionChannel(null);
                              setShowCompanionChannelDrawer(true);
                            }}
                            className="w-full text-left px-3.5 py-2 flex items-center gap-1.5 text-brand-fg hover:bg-primary-50/70 font-semibold transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add bot</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Companion Sub-modes: Inbox | Agent | Templates */}
                  <div className="inline-flex items-center p-0.5 bg-muted/60 border border-border/80 rounded-xl gap-0.5 shrink-0 max-md:hidden">
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("inbox")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "inbox"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Inbox</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("agent")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "agent"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Agent</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("templates")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "templates"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Templates</span>
                    </button>
                  </div>
                </>
              )}

              {/* Email Channel Navigation: Mails | Agent | Template */}
              {channelFilter === "email" && (
                <>
                  <div className="inline-flex items-center p-0.5 bg-muted/60 border border-border/80 rounded-xl gap-0.5 shrink-0 max-md:hidden">
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("inbox")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "inbox"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Mails</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("agent")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "agent"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Agent</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubModeChange("templates")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center transition-all cursor-pointer ${subMode === "templates"
                        ? "bg-surface text-fg-soft-alt shadow-2xs font-bold"
                        : "text-fg-muted hover:text-fg-soft-alt hover:bg-surface/50"
                        }`}
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <span>Template</span>
                    </button>
                  </div>

                  {/* Email Agent Filter Dropdown in Topbar */}
                  {subMode === "agent" && (
                    <div className="relative shrink-0" ref={agentFilterDropdownRef}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAgentFilterDropdown((prev) => !prev);
                          setShowNumberFilterDropdown(false);
                          setShowEmailFolderDropdown(false);
                          setShowViewFilterDropdown(false);
                          setShowChannelDropdown(false);
                        }}
                        className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                        title="Filter Rules"
                      >
                        <Filter className="w-3.5 h-3.5 text-fg-subtle" />
                        <span className="max-md:sr-only">{emailAgentFilterLabel}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showAgentFilterDropdown ? "rotate-180" : ""
                            }`}
                        />
                      </button>

                      {showAgentFilterDropdown && (
                        <div
                          className="absolute left-0 mt-1 w-48 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEmailAgentFilter("all");
                              setShowAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${emailAgentFilter === "all" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>All Rules</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({emailAgentCounts.all})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEmailAgentFilter("active");
                              setShowAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${emailAgentFilter === "active" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>Active</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({emailAgentCounts.active})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEmailAgentFilter("custom");
                              setShowAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${emailAgentFilter === "custom" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>Custom</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({emailAgentCounts.custom})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEmailAgentFilter("templates");
                              setShowAgentFilterDropdown(false);
                            }}
                            className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${emailAgentFilter === "templates" ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                              }`}
                          >
                            <span>Templates</span>
                            <span className="text-fg-subtle font-mono text-[11px]">({emailAgentCounts.templates})</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* If Mail is selected, ask to choose account, sync button & folders dropdown */}
                  {subMode === "inbox" && (
                    <>
                      <div className="relative shrink-0" ref={numberDropdownRef}>
                        <button
                          type="button"
                          onClick={() => {
                            setShowNumberFilterDropdown((prev) => !prev);
                            setShowEmailFolderDropdown(false);
                            setShowViewFilterDropdown(false);
                            setShowChannelDropdown(false);
                          }}
                          className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer font-mono tabular-nums"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                          title="Select Mailbox"
                        >
                          <Mail className="w-3.5 h-3.5 text-info-fg-600-alt" />
                          <span className="truncate max-w-[170px]">
                            {numberFilter || availableNumbersForChannel[0] || "navodya@mantra.care"}
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showNumberFilterDropdown ? "rotate-180" : ""
                              }`}
                          />
                        </button>

                        {showNumberFilterDropdown && (
                          <div
                            className="absolute left-0 mt-1 w-64 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100 font-mono tabular-nums"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            {availableNumbersForChannel.map((num) => (
                              <button
                                key={num}
                                type="button"
                                onClick={() => {
                                  setNumberFilter(num);
                                  setShowNumberFilterDropdown(false);
                                }}
                                className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${(numberFilter || availableNumbersForChannel[0]) === num
                                  ? "text-brand-fg font-bold bg-primary-50/60"
                                  : "text-fg-soft-alt"
                                  }`}
                              >
                                <span className="truncate">{num}</span>
                                {(numberFilter || availableNumbersForChannel[0]) === num && (
                                  <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Folder Dropdown: Inbox (default), Drafts, Sent, Spam, Trash */}
                      <div className="relative shrink-0" ref={emailFolderDropdownRef}>
                        <button
                          type="button"
                          onClick={() => {
                            setShowEmailFolderDropdown((prev) => !prev);
                            setShowNumberFilterDropdown(false);
                            setShowChannelDropdown(false);
                            setShowViewFilterDropdown(false);
                          }}
                          className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer capitalize"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                          title="Select email folder"
                        >
                          {activeEmailFolder === "inbox" ? (
                            <Inbox className="w-3.5 h-3.5 text-fg-tertiary" />
                          ) : activeEmailFolder === "drafts" ? (
                            <FileEdit className="w-3.5 h-3.5 text-fg-tertiary" />
                          ) : activeEmailFolder === "sent" ? (
                            <Send className="w-3.5 h-3.5 text-fg-tertiary" />
                          ) : activeEmailFolder === "spam" ? (
                            <AlertOctagon className="w-3.5 h-3.5 text-fg-tertiary" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5 text-fg-tertiary" />
                          )}
                          <span>
                            {activeEmailFolder === "inbox"
                              ? "Inbox"
                              : activeEmailFolder === "drafts"
                                ? "Drafts"
                                : activeEmailFolder === "sent"
                                  ? "Sent"
                                  : activeEmailFolder === "spam"
                                    ? "Spam"
                                    : "Trash"}
                          </span>
                          {activeEmailFolder === "inbox" && emailUnreadCount > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full font-mono tabular-nums bg-emphasis-soft-alt3 text-fg-on-emphasis">
                              {emailUnreadCount}
                            </span>
                          )}
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-fg-subtle-alt4 transition-transform ${showEmailFolderDropdown ? "rotate-180" : ""
                              }`}
                          />
                        </button>

                        {showEmailFolderDropdown && (
                          <div
                            className="absolute left-0 mt-1 w-44 bg-surface border border-border rounded-xl shadow-xl z-50 py-1 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            {(
                              [
                                { id: "inbox" as const, label: "Inbox" },
                                { id: "drafts" as const, label: "Drafts" },
                                { id: "sent" as const, label: "Sent" },
                                { id: "spam" as const, label: "Spam" },
                                { id: "trash" as const, label: "Trash" },
                              ] as const
                            ).map((f) => {
                              const isSelected = activeEmailFolder === f.id;
                              return (
                                <button
                                  key={f.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveEmailFolder(f.id);
                                    setShowEmailFolderDropdown(false);
                                  }}
                                  className={`w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-muted transition-colors cursor-pointer ${isSelected ? "text-brand-fg font-bold bg-primary-50/60" : "text-fg-soft-alt"
                                    }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span>{f.label}</span>
                                    {f.id === "inbox" && emailUnreadCount > 0 && (
                                      <span
                                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full font-mono tabular-nums ${isSelected ? "bg-brand text-fg-on-emphasis" : "bg-surface-muted text-fg-secondary"
                                          }`}
                                      >
                                        {emailUnreadCount}
                                      </span>
                                    )}
                                  </div>
                                  {isSelected && <Check className="w-3.5 h-3.5 text-brand-fg shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          }
          searchQuery={
            chatAudience === "team"
              ? chatSearch
              : channelFilter === "email"
                ? subMode === "templates"
                  ? emailTemplateSearch
                  : subMode === "agent"
                    ? emailAgentSearch
                    : emailSearch
                : channelFilter === "whatsapp" && subMode === "agent"
                  ? whatsappAgentSearch
                  : channelFilter === "website" && subMode === "agent"
                    ? websiteAgentSearch
                    : (channelFilter === "website" || channelFilter === "companion") && subMode === "templates"
                      ? websiteTemplateSearch
                      : (channelFilter === "website" || channelFilter === "companion") && subMode === "agent"
                        ? websiteAgentSearch
                        : channelFilter === "sms" && subMode === "agent"
                          ? smsAgentSearch
                          : channelFilter === "sms" && subMode === "templates"
                            ? smsTemplateSearch
                            : subMode === "templates"
                              ? templateSearch
                              : chatSearch
          }
          onSearchChange={
            chatAudience === "team"
              ? setChatSearch
              : channelFilter === "email"
                ? subMode === "templates"
                  ? setEmailTemplateSearch
                  : subMode === "agent"
                    ? setEmailAgentSearch
                    : setEmailSearch
                : channelFilter === "whatsapp" && subMode === "agent"
                  ? setWhatsappAgentSearch
                  : channelFilter === "website" && subMode === "agent"
                    ? setWebsiteAgentSearch
                    : (channelFilter === "website" || channelFilter === "companion") && subMode === "templates"
                      ? setWebsiteTemplateSearch
                      : channelFilter === "companion" && subMode === "agent"
                        ? setWebsiteAgentSearch
                        : channelFilter === "sms" && subMode === "agent"
                          ? setSmsAgentSearch
                          : channelFilter === "sms" && subMode === "templates"
                            ? setSmsTemplateSearch
                            : subMode === "templates"
                              ? setTemplateSearch
                              : setChatSearch
          }
          searchPlaceholder={
            chatAudience === "team"
              ? "Search team members, groups, messages..."
              : channelFilter === "email"
                ? subMode === "templates"
                  ? "Search email templates (name, subject, body)..."
                  : subMode === "agent"
                    ? "Search rules, drafting prompt, email..."
                    : "Search emails (from, subject, body)..."
                : channelFilter === "whatsapp" && subMode === "agent"
                  ? "Search WhatsApp rules, templates, prompts, entities..."
                  : (channelFilter === "website" || channelFilter === "companion") && subMode === "agent"
                    ? "Search agent rules, channels, prompts..."
                    : (channelFilter === "website" || channelFilter === "companion") && subMode === "templates"
                      ? "Search templates (name, shortcut, message)..."
                      : channelFilter === "sms" && subMode === "agent"
                        ? "Search SMS agent rules, templates, prompts..."
                        : channelFilter === "sms" && subMode === "templates"
                          ? "Search SMS templates (name, category, message)..."
                          : subMode === "templates"
                            ? "Search templates..."
                            : channelFilter === "website"
                              ? "Search visitor chats..."
                              : channelFilter === "companion"
                                ? "Search Companion client chats..."
                                : "Search conversations..."
          }
          customFilterModalContent={undefined}
          secondaryActions={
            chatAudience === "contact" &&
              subMode === "inbox" &&
              (channelFilter === "whatsapp" || channelFilter === "sms" || channelFilter === "email") ? (
              <div className="flex items-center gap-2 shrink-0" data-mtb-inline={channelFilter !== "email" ? "true" : undefined}>
                <button
                  type="button"
                  aria-label="Share Template"
                  title="Share Template"
                  onClick={() =>
                    setShareTemplateState({
                      name: "Share Template",
                      channel: channelFilter as ShareChannel,
                      connectedAccount: numberFilter || availableNumbersForChannel[0] || "",
                    })
                  }
                  className="h-[36px] px-3 bg-surface hover:bg-surface-subtle border border-border rounded-xl flex items-center gap-1.5 text-xs font-semibold text-fg-soft-alt hover:text-fg transition-colors shadow-2xs cursor-pointer shrink-0"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <Share2 className="w-3.5 h-3.5 text-primary-fg-600" />
                  <span className="max-md:sr-only">Share Template</span>
                </button>
                {channelFilter === "email" && (
                  <button
                    type="button"
                    onClick={() => toast.success("Mailbox synchronized")}
                    className="h-[36px] w-[36px] bg-surface hover:bg-surface-subtle border border-border rounded-xl flex items-center justify-center text-fg-tertiary hover:text-fg transition-colors shadow-2xs cursor-pointer shrink-0"
                    title="Synchronize mailbox"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : undefined
          }
          primaryAction={
            chatAudience === "team"
              ? {
                label: "New Group",
                icon: <Plus className="w-4 h-4" />,
                onClick: () => setShowCreateGroupDrawer(true),
              }
              : channelFilter === "email"
                ? subMode === "templates"
                  ? {
                    label: "New Template",
                    icon: <Plus className="w-4 h-4" />,
                    onClick: () => {
                      setEditingEmailTemplate(null);
                      setShowEmailTemplateDrawer(true);
                    },
                  }
                  : subMode === "agent"
                    ? {
                      label: "Add Rule",
                      icon: <Plus className="w-4 h-4" />,
                      onClick: () => {
                        window.dispatchEvent(new CustomEvent("open-add-label-rule-drawer"));
                      },
                    }
                    : subMode === "inbox"
                      ? {
                        label: "Compose Email",
                        icon: <Plus className="w-4 h-4" />,
                        onClick: () => {
                          window.dispatchEvent(new CustomEvent("open-webmail-compose"));
                        },
                      }
                      : undefined
                : (channelFilter === "website" || channelFilter === "companion") && subMode === "templates"
                  ? {
                    label: "New Template",
                    icon: <Plus className="w-4 h-4" />,
                    onClick: () => {
                      setEditingWebsiteTemplate(null);
                      setShowWebsiteTemplateDrawer(true);
                    },
                  }
                  : channelFilter === "sms" && subMode === "templates"
                    ? {
                      label: "New Template",
                      icon: <Plus className="w-4 h-4" />,
                      onClick: () => {
                        setEditingSmsTemplate(null);
                        setShowSmsTemplateDrawer(true);
                      },
                    }
                    : subMode === "templates"
                      ? {
                        label: "New Template",
                        icon: <Plus className="w-4 h-4" />,
                        onClick: () => {
                          handleCreateNewTemplate();
                        },
                      }
                      : channelFilter === "whatsapp" && subMode === "agent"
                        ? {
                          label: "New Rule",
                          icon: <Plus className="w-4 h-4" />,
                          onClick: () => {
                            setSelectedWhatsAppRule(null);
                            setShowWhatsAppAgentDrawer(true);
                          },
                        }
                        : (channelFilter === "website" || channelFilter === "companion") && subMode === "agent"
                          ? {
                            label: "New Rule",
                            icon: <Plus className="w-4 h-4" />,
                            onClick: () => {
                              setSelectedWebsiteRule(null);
                              setShowWebsiteAgentDrawer(true);
                            },
                          }
                          : channelFilter === "sms" && subMode === "agent"
                            ? {
                              label: "New Rule",
                              icon: <Plus className="w-4 h-4" />,
                              onClick: () => {
                                setSelectedSmsRule(null);
                                setShowSmsAgentDrawer(true);
                              },
                            }
                            : undefined
          }
          afterPrimaryAction={
            chatAudience === "team" || (isMobile && (channelFilter === "whatsapp" || channelFilter === "sms")) ? undefined :
              channelFilter === "email" ? (
                <div className="relative shrink-0" ref={emailGearMenuRef}>
                  <button
                    type="button"
                    onClick={() => setShowEmailGearMenu((prev) => !prev)}
                    className="w-[36px] h-[36px] rounded-xl border border-border bg-surface hover:bg-surface-subtle text-fg-tertiary hover:text-fg transition-colors shadow-2xs flex items-center justify-center cursor-pointer"
                    title="Mailbox Settings"
                  >
                    <Settings className="w-4 h-4" />
                  </button>

                  {showEmailGearMenu && (
                    <div
                      className="absolute right-0 top-full mt-1.5 w-52 rounded-xl border border-line-alt/90 bg-surface shadow-xl p-1 z-50 text-xs font-semibold text-fg-soft-alt animate-in fade-in zoom-in-95 duration-100"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowBlacklistDrawer(true);
                          setShowEmailGearMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-subtle transition-colors flex items-center gap-2 text-fg-secondary cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-fg-subtle" />
                        <span>Block list</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleSubModeChange("inbox");
                          setTimeout(() => {
                            window.dispatchEvent(new CustomEvent("open-webmail-signatures"));
                          }, 50);
                          setShowEmailGearMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-primary-50/60 text-brand-fg transition-colors flex items-center gap-2 font-bold cursor-pointer"
                      >
                        <FileEdit className="w-3.5 h-3.5 text-brand-fg" />
                        <span>Signatures</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleSubModeChange("inbox");
                          setTimeout(() => {
                            window.dispatchEvent(new CustomEvent("mark-all-webmail-read"));
                          }, 50);
                          setShowEmailGearMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-subtle transition-colors flex items-center gap-2 text-fg-secondary cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5 text-fg-subtle" />
                        <span>Mark all as read</span>
                      </button>
                      <div className="my-1 border-t border-line-subtle-alt" />
                      <button
                        type="button"
                        onClick={() => {
                          setShowMailboxIntegrationDrawer(true);
                          setShowEmailGearMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-subtle transition-colors flex items-center gap-2 text-fg-secondary cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5 text-fg-subtle" />
                        <span>Mailbox settings</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleSubModeChange("inbox");
                          setTimeout(() => {
                            window.dispatchEvent(new CustomEvent("open-webmail-compose"));
                          }, 50);
                          setShowEmailGearMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-subtle transition-colors flex items-center gap-2 text-fg-secondary cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5 text-fg-subtle" />
                        <span>Open email</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {channelFilter === "website" && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWebsiteChannel(activeWebsiteChannel);
                        setShowWebsiteChannelDrawer(true);
                      }}
                      className="w-[36px] h-[36px] rounded-xl border border-border bg-surface hover:bg-surface-subtle text-fg-tertiary hover:text-fg transition-colors shadow-2xs flex items-center justify-center cursor-pointer"
                      title="Website Channel Settings"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  )}
                  {channelFilter === "companion" && companionInboxTab === "my" && (
                    <button
                      type="button"
                      onClick={() => setShowCreateGroupDrawer(true)}
                      className="h-[36px] px-4 bg-emphasis-soft-alt3 hover:bg-scrim text-fg-on-emphasis rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer shrink-0"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>New Group</span>
                    </button>
                  )}
                  {channelFilter === "companion" && (
                    <div className="relative" ref={companionGearMenuRef}>
                      <button
                        type="button"
                        onClick={() => setShowCompanionGearMenu((prev) => !prev)}
                        className="w-[36px] h-[36px] rounded-xl border border-border bg-surface hover:bg-surface-subtle text-fg-tertiary hover:text-fg transition-colors shadow-2xs flex items-center justify-center cursor-pointer"
                        title="Companion Settings"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      {showCompanionGearMenu && (
                        <div
                          className="absolute right-0 mt-1.5 w-52 bg-surface border border-border rounded-xl shadow-xl z-50 p-1.5 space-y-0.5 text-xs font-semibold animate-in fade-in zoom-in-95 duration-100"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setShowCompanionGearMenu(false);
                              setEditingCompanionChannel(activeCompanionChannel);
                              setShowCompanionChannelDrawer(true);
                            }}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-subtle transition-colors flex items-center gap-2 text-fg-secondary cursor-pointer"
                          >
                            <Bot className="w-3.5 h-3.5 text-brand-fg" />
                            <span>Bot Settings</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowCompanionGearMenu(false);
                              setShowCompanionGeneralDrawer(true);
                            }}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-subtle transition-colors flex items-center gap-2 text-fg-secondary cursor-pointer"
                          >
                            <Settings className="w-3.5 h-3.5 text-fg-subtle" />
                            <span>General Settings</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
          }
        />

        {/* ── Main Content Area Below Topbar ── */}
        {activeTab === "chats" && (
          chatAudience === "contact" && channelFilter === "email" ? (
            subMode === "agent" ? (
              <EmailAgentRulesView
                searchQuery={emailAgentSearch}
                filterType={emailAgentFilter}
              />
            ) : (
              <WebmailView
                searchQuery={emailSearch}
                activeFolder={activeEmailFolder}
                onFolderChange={setActiveEmailFolder}
                onUnreadCountChange={setEmailUnreadCount}
                onOpenMailboxSettings={() => handleSubModeChange("agent")}
                onOpenCrmSettings={() => handleSubModeChange("agent")}
              />
            )
          ) : chatAudience === "contact" && channelFilter === "whatsapp" && subMode === "agent" ? (
            <WhatsAppAgentRulesView
              searchQuery={whatsappAgentSearch}
              filterType={whatsappAgentFilter}
              onOpenAddRule={() => {
                setSelectedWhatsAppRule(null);
                setShowWhatsAppAgentDrawer(true);
              }}
              onEditRule={(rule) => {
                setSelectedWhatsAppRule(rule);
                setShowWhatsAppAgentDrawer(true);
              }}
            />
          ) : chatAudience === "contact" && (channelFilter === "website" || channelFilter === "companion") && subMode === "agent" ? (
            <WebsiteAgentRulesView
              searchQuery={websiteAgentSearch}
              filterType={websiteAgentFilter}
              onEditRule={(rule) => {
                setSelectedWebsiteRule(rule);
                setShowWebsiteAgentDrawer(true);
              }}
            />
          ) : chatAudience === "contact" && channelFilter === "sms" && subMode === "agent" ? (
            <SmsAgentRulesView
              searchQuery={smsAgentSearch}
              filterType={smsAgentFilter}
              onEditRule={(rule) => {
                setSelectedSmsRule(rule);
                setShowSmsAgentDrawer(true);
              }}
            />
          ) : (
            <div className="flex gap-5 sm:gap-6 h-[calc(100vh-230px)] max-lg:h-[calc(100dvh-17.5rem)] min-h-[620px] max-lg:min-h-[420px]">
              {/* ── Left Side Panel: Contacts List (Separate Div / Card) ── */}
              <div className={`w-[330px] sm:w-[360px] max-lg:w-full shrink-0 bg-surface rounded-none border border-line-alt/90 shadow-xs flex flex-col overflow-hidden ${mobileThreadOpen ? "max-lg:hidden" : ""}`}>
                <div className="flex-1 overflow-y-auto divide-y divide-line-subtle-alt">
                  {chatAudience !== "team" && channelFilter === null ? (
                    <div className="p-10 flex flex-col items-center text-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-surface-muted-alt flex items-center justify-center">
                        <MessageCircle className="w-6 h-6 text-fg-subtle-alt" />
                      </div>
                      <p className="text-sm font-semibold text-fg-tertiary-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        Select a channel
                      </p>
                      <p className="text-xs text-fg-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Choose WhatsApp, SMS, or Website to view conversations.
                      </p>
                    </div>
                  ) : filteredConversations.length === 0 ? (
                    <div className="p-8 text-center text-fg-subtle-alt text-sm" style={{ fontFamily: "Outfit, sans-serif" }}>
                      {chatAudience === "team" ? "No team conversations or members found." : "No conversations found."}
                    </div>
                  ) : (
                    filteredConversations.map((conv) => {
                      const isSelected = conv.id === selectedConversationId;
                      const assignedPerson = conv.assignedPersonId ? AVAILABLE_EMPLOYEES.find((e) => e.id === conv.assignedPersonId) : null;

                      return (
                        <div
                          key={conv.id}
                          onClick={() => {
                            setSelectedConversationId(conv.id);
                            setMobileThreadOpen(true);
                          }}
                          className={`flex items-start gap-3 p-3.5 cursor-pointer hover:bg-surface-muted transition-all border-l-2 ${isSelected ? "bg-accent-indigo-50-alt2 border-l-brand" : "border-l-transparent bg-surface"
                            }`}
                        >
                          {/* Profile Initials Avatar without channel icon */}
                          <div
                            className={`w-9 h-9 rounded-xl font-bold flex items-center justify-center text-xs shrink-0 shadow-2xs ${isSelected ? "bg-emphasis-soft-alt3 text-fg-on-emphasis" : "bg-surface-muted text-fg-secondary"
                              }`}
                          >
                            {conv.isGroup ? <Users className="w-4 h-4" /> : getInitials(conv.contactName)}
                          </div>

                          {/* Middle: Contact Name and Last Message */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <h4
                                className={`text-sm truncate ${isSelected ? "text-fg-soft-alt font-bold" : "text-fg-soft-alt font-semibold"
                                  }`}
                                style={{ fontFamily: "DM Sans, sans-serif" }}
                              >
                                {conv.contactName}
                              </h4>
                              {conv.handoffStatus === "pending" && (
                                <span className="text-[9px] font-bold text-warning-fg-700 bg-warning-50 border border-warning-200 px-1.5 py-0.5 rounded-full shrink-0">
                                  Requested
                                </span>
                              )}
                              {assignedPerson && channelFilter !== "companion" && (
                                <span className="text-[9px] text-fg-muted-alt2 font-semibold bg-surface-muted px-1.5 py-0.5 rounded-full shrink-0">
                                  👤 {getInitials(assignedPerson.name)}
                                </span>
                              )}
                            </div>
                            <p
                              className="text-xs text-fg-muted-alt2 truncate"
                              style={{ fontFamily: "DM Sans, sans-serif" }}
                            >
                              {conv.lastMessage}
                            </p>
                          </div>

                          {/* Right: Time on top, pending chats (unread badge) below it */}
                          <div className="flex flex-col items-end shrink-0 gap-1.5 pt-0.5">
                            <span
                              className="text-[10px] text-fg-subtle-alt4 font-mono tabular-nums leading-none"
                              style={{ fontFamily: "JetBrains Mono, monospace" }}
                            >
                              {formatChatTimestamp(conv.timestamp)}
                            </span>
                            {conv.unreadCount > 0 && (
                              <span className="w-5 h-5 rounded-full bg-brand text-fg-on-emphasis text-[10px] font-bold flex items-center justify-center shadow-2xs font-mono tabular-nums">
                                {conv.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* ── Right Side Panel: Chat Window (Separate Div / Card) ── */}
              <div className={`flex-1 min-w-0 bg-surface rounded-none border border-line-alt/90 shadow-xs flex flex-col overflow-hidden ${mobileThreadOpen ? "" : "max-lg:hidden"}`}>
                {activeConversation ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setMobileThreadOpen(false)}
                      className="lg:hidden flex items-center gap-1.5 px-4 min-h-11 text-sm font-semibold text-brand-fg border-b border-line-alt/90 shrink-0 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      Back to conversations
                    </button>
                    {/* Shared Chat Subcomponents */}
                    <ConversationHeader
                      conversation={activeConversation}
                      channel={chatAudience === "team" ? "team" : (channelFilter || activeConversation.channel)}
                      onToggleBotStatus={handleToggleBotStatus}
                      onOpenAssignBotModal={() => setShowAssignBotModal(true)}
                      onOpenAssignPersonModal={() => setAssignAgentMenuOpen(true)}
                      onAssignResponsible={handleAssignPerson}
                      onAssignToAgent={handleAssignAgent}
                      onOpenGroupSettings={() => setShowGroupSettingsDrawer(true)}
                      hideAssignControls={channelFilter === "companion" && companionInboxTab === "my"}
                      availableEmployees={AVAILABLE_EMPLOYEES}
                    />
                    {activeConversation.handoffStatus === "pending" && (
                      <div className="px-5 py-2.5 bg-warning-50/80 border-b border-warning-200/80 flex items-center justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-2 text-xs font-semibold text-warning-fg-700">
                          <span className="w-2 h-2 rounded-full bg-warning-500 animate-pulse shrink-0" />
                          <span>{activeConversation.contactName} requested to connect with a team member.</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const accepterName = currentUser?.name || "Team Member";
                            const accepterId = currentUser?.id ? String(currentUser.id) : CURRENT_USER_ID;
                            const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                            const acceptedMsg = {
                              id: `msg-sys-acc-${Date.now()}`,
                              text: `${accepterName} accepted your request and entered the chat.`,
                              timestamp: nowTime,
                              sender: "me" as const,
                              origin: "system" as const,
                              status: "read" as const,
                            };
                            setConversations((prev) =>
                              prev.map((c) =>
                                c.id === activeConversation.id
                                  ? {
                                    ...c,
                                    handoffStatus: "accepted",
                                    handoffAcceptedBy: accepterName,
                                    botStatus: "off",
                                    assignedPersonId: accepterId,
                                    messages: [...c.messages, acceptedMsg],
                                    lastMessage: acceptedMsg.text,
                                    timestamp: nowTime,
                                  }
                                  : c
                              )
                            );
                            toast.success(`Accepted chat with ${activeConversation.contactName}`);
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold shadow-2xs transition-colors cursor-pointer shrink-0"
                        >
                          Accept Chat
                        </button>
                      </div>
                    )}
                    <MessageThreadList
                      messages={activeConversation.messages}
                      channel={chatAudience === "team" ? "team" : (channelFilter || activeConversation.channel)}
                      emptyMessage="No messages in this conversation yet."
                      onReply={(msg) => setReplyingToMessage(msg)}
                    />
                    <MessageComposerBar
                      conversation={activeConversation}
                      channel={chatAudience === "team" ? "team" : (channelFilter || activeConversation.channel)}
                      session={computeSessionWindow(activeConversation)}
                      onSendMessage={(text, opts) => handleSendMessage(text, opts)}
                      onSendTemplate={handleSendTemplateDirectly}
                      onEnrollCampaign={handleEnrollCampaign}
                      onAssignResponsible={handleAssignPerson}
                      onToggleBotStatus={handleToggleBotStatus}
                      replyingTo={replyingToMessage}
                      onCancelReply={() => setReplyingToMessage(null)}
                      showTemplateAction={channelFilter === "companion" && companionInboxTab === "bot"}
                    />
                  </>
                ) : (
                  <div
                    className="flex-1 flex flex-col items-center justify-center text-center p-8 text-fg-subtle-alt text-sm"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <div className="w-12 h-12 rounded-full bg-surface-muted-alt flex items-center justify-center mb-3">
                      <MessageCircle className="w-6 h-6 text-fg-subtle-alt" />
                    </div>
                    <p className="font-semibold text-fg-tertiary-alt mb-1" style={{ fontFamily: "DM Sans, sans-serif" }}>
                      Select a conversation
                    </p>
                    <p className="text-xs text-fg-subtle-alt">Choose a chat from the contact list to view the conversation</p>
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* ── Tab: WhatsApp or Email Templates (Table View + Side Drawer) ── */}
        {activeTab === "templates" && (
          channelFilter === "email" ? (
            <TableComponent<EmailTemplate>
              className="rounded-2xl border-line-alt/90 shadow-xs"
              data={filteredEmailTemplates}
              columns={emailTemplateColumns}
              getRowId={(tpl) => tpl.id}
              rowActions={emailTemplateRowActions}
              enableSelection={true}
              selectedIds={selectedEmailTemplateIds}
              onSelectionChange={(ids) => setSelectedEmailTemplateIds(new Set(Array.from(ids) as string[]))}
              bulkActions={emailTemplateBulkActions}
              onRowClick={(tpl) => {
                setEditingEmailTemplate(tpl);
                setShowEmailTemplateDrawer(true);
              }}
              defaultRowsPerPage={20}
              emptyMessage="No email templates found. Click '+ New Template' to create reusable email templates with merge tags."
            />
          ) : (channelFilter === "website" || channelFilter === "companion") ? (
            <TableComponent<WebsiteTemplate>
              className="rounded-2xl border-line-alt/90 shadow-xs"
              data={filteredWebsiteTemplates}
              columns={websiteTemplateColumns}
              getRowId={(tpl) => tpl.id}
              rowActions={websiteTemplateRowActions}
              enableSelection={true}
              selectedIds={selectedWebsiteTemplateIds}
              onSelectionChange={(ids) => setSelectedWebsiteTemplateIds(new Set(Array.from(ids) as string[]))}
              bulkActions={websiteTemplateBulkActions}
              onRowClick={(tpl) => {
                setEditingWebsiteTemplate(tpl);
                setShowWebsiteTemplateDrawer(true);
              }}
              defaultRowsPerPage={20}
              emptyMessage="No website chat templates yet. Click '+ New Template' to create quick replies for website visitors."
            />
          ) : channelFilter === "sms" ? (
            <TableComponent<SmsTemplate>
              className="rounded-2xl border-line-alt/90 shadow-xs"
              data={filteredSmsTemplates}
              columns={smsTemplateColumns}
              getRowId={(tpl) => tpl.id}
              rowActions={smsTemplateRowActions}
              enableSelection={true}
              selectedIds={selectedSmsTemplateIds}
              onSelectionChange={(ids) => setSelectedSmsTemplateIds(new Set(Array.from(ids) as string[]))}
              bulkActions={smsTemplateBulkActions}
              onRowClick={(tpl) => {
                setEditingSmsTemplate(tpl);
                setShowSmsTemplateDrawer(true);
              }}
              defaultRowsPerPage={20}
              emptyMessage="No SMS templates yet. Click '+ New Template' to create reusable SMS templates."
            />
          ) : (
            <>
              {(() => {
                const templateColumns: TableColumn<WhatsappTemplate>[] = [
                  {
                    id: "name",
                    header: "Name",
                    align: "left",
                    render: (tpl) => (
                      <button
                        onClick={() => handleEditTemplate(tpl)}
                        className="text-sm font-bold text-fg-alt hover:text-primary-fg-600 transition-colors text-left cursor-pointer"
                        style={{ fontFamily: "DM Sans, sans-serif" }}
                      >
                        {tpl.name}
                      </button>
                    ),
                  },
                  {
                    id: "identifier",
                    header: "Identifier",
                    align: "left",
                    render: (tpl) => <span className="text-xs font-mono text-fg-muted-alt">{tpl.identifier}</span>,
                  },
                  {
                    id: "category",
                    header: "Category",
                    align: "center",
                    render: (tpl) => (
                      <span className="text-xs font-medium text-fg-tertiary capitalize">
                        {tpl.category}
                      </span>
                    ),
                  },
                  {
                    id: "status",
                    header: "Status",
                    align: "center",
                    render: (tpl) => (
                      (!tpl.approvalStatus || tpl.approvalStatus === "pending") ? (
                        <span className="text-xs font-medium text-fg-tertiary">Pending</span>
                      ) : tpl.approvalStatus === "approved" ? (
                        <span className="text-xs font-medium text-fg-tertiary">Approved</span>
                      ) : (
                        <span title={tpl.rejectionReason || "Denied by Meta"} className="text-xs font-medium text-fg-muted cursor-help">Denied</span>
                      )
                    ),
                  },
                  {
                    id: "language",
                    header: "Language",
                    align: "center",
                    render: (tpl) => <span className="text-xs text-fg-muted-alt">{tpl.language}</span>,
                  },
                ];

                const templateRowActions: TableRowAction<WhatsappTemplate>[] = [
                  {
                    label: "Edit",
                    icon: <Pencil className="w-3.5 h-3.5 text-primary-fg-500" />,
                    onClick: (tpl) => handleEditTemplate(tpl),
                  },
                  {
                    label: "Share Template",
                    icon: <Share2 className="w-3.5 h-3.5 text-primary-fg-600" />,
                    onClick: (tpl) =>
                      setShareTemplateState({
                        name: tpl.name,
                        channel: "whatsapp",
                        templateId: tpl.id,
                      }),
                  },
                  {
                    label: "Get Approved",
                    icon: <ShieldCheck className="w-3.5 h-3.5 text-accent-green-fg-600" />,
                    hidden: (tpl) => tpl.approvalStatus === "approved",
                    onClick: (tpl) => {
                      setApprovingTemplate(tpl);
                      setShowApprovalModal(true);
                    },
                  },
                  {
                    label: "Delete",
                    icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-500" />,
                    isDanger: true,
                    onClick: (tpl) => handleDeleteTemplate(tpl.id),
                  },
                ];

                return (
                  <TableComponent
                    className="rounded-2xl border-line-alt/90 shadow-xs"
                    data={filteredTemplates}
                    columns={templateColumns}
                    getRowId={(tpl) => tpl.id}
                    rowActions={templateRowActions}
                    selectedIds={selectedTemplates}
                    onSelectionChange={(ids) => setSelectedTemplates(new Set(Array.from(ids) as string[]))}
                    onRowClick={(tpl) => handleEditTemplate(tpl)}
                    defaultRowsPerPage={20}
                    emptyMessage="No templates yet. Build a pre-approved WhatsApp message template to reuse in campaigns and chatbot flows."
                  />
                );
              })()}

              {/* ── WhatsApp Template Side Drawer ── */}
              <DrawerShell
                isOpen={showTemplateDrawer}
                onClose={() => {
                  setShowTemplateDrawer(false);
                  setEditingTemplateId(null);
                }}
                title={editingTemplateId ? "Edit WhatsApp Template" : "New WhatsApp Template"}
                subtitle="Build a pre-approved WhatsApp message template to reuse in campaigns and chatbot flows."
                icon={<FileText className="w-4 h-4 text-brand-fg" />}
                width="max-w-3xl"
                zIndex={600}
                footer={
                  <div className="flex items-center justify-end gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setShowTemplateDrawer(false);
                        setEditingTemplateId(null);
                      }}
                      className="px-4 py-2 border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt hover:bg-surface-muted-alt transition-colors cursor-pointer"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveTemplate()}
                      className="flex items-center gap-1.5 px-4 py-2 bg-brand hover:bg-primary-700 text-fg-on-emphasis rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Template</span>
                    </button>
                  </div>
                }
              >
                <div className="flex flex-col lg:flex-row gap-6 items-start">
                  {/* Form fields */}
                  <div className="flex-1 min-w-0 space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Template Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={templateForm.name}
                          onChange={(e) => handleNameChange(e.target.value)}
                          placeholder="e.g. Appointment Reminder"
                          className="w-full px-3.5 py-2 border border-line-alt rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary-500"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Template Identifier *
                        </label>
                        <input
                          type="text"
                          required
                          value={templateForm.identifier}
                          onChange={(e) => setTemplateForm({ ...templateForm, identifier: e.target.value })}
                          placeholder="appointment_reminder"
                          className="w-full px-3.5 py-2 border border-line-alt rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Category *
                        </label>
                        <Select value={templateForm.category} onValueChange={(val: any) => setTemplateForm({ ...templateForm, category: val })}>
                          <SelectTrigger className="w-full text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Marketing">Marketing</SelectItem>
                            <SelectItem value="Utility">Utility</SelectItem>
                            <SelectItem value="Authentication">Authentication</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Language *
                        </label>
                        <Select value={templateForm.language} onValueChange={(val: any) => setTemplateForm({ ...templateForm, language: val })}>
                          <SelectTrigger className="w-full text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {LANGUAGES.map((lang) => (
                              <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Header */}
                    <div className="border border-line-alt rounded-xl overflow-hidden">
                      <div className="px-3.5 py-2.5 bg-surface-subtle border-b border-line-alt flex items-center justify-between">
                        <label className="text-xs font-bold text-fg-soft-alt2" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Header <span className="text-[11px] text-fg-subtle-alt font-normal">(Optional)</span>
                        </label>
                        <div className="flex gap-1 text-[11px]">
                          {(["none", "text", "image", "video", "document"] as const).map((ht) => (
                            <button
                              key={ht}
                              type="button"
                              onClick={() =>
                                setTemplateForm((prev) => ({
                                  ...prev,
                                  headerType: ht,
                                  headerText: ht === "text" ? prev.headerText || "" : "",
                                  headerMediaUrl: ht !== "text" && ht !== "none" ? "" : "",
                                  headerFileName: "",
                                }))
                              }
                              className={`px-2 py-0.5 rounded-full border capitalize text-[10px] font-semibold transition-colors cursor-pointer ${templateForm.headerType === ht
                                ? "bg-primary-600 text-fg-on-emphasis border-primary-600"
                                : "bg-surface border-line-alt text-fg-tertiary-alt hover:border-primary-300"
                                }`}
                            >
                              {ht}
                            </button>
                          ))}
                        </div>
                      </div>
                      {templateForm.headerType && templateForm.headerType !== "none" && (
                        <div className="p-3.5 space-y-3 bg-surface">
                          {templateForm.headerType === "text" ? (
                            <div>
                              <label className="text-xs font-semibold text-fg-tertiary-alt mb-1 block">Header Text</label>
                              <input
                                type="text"
                                value={templateForm.headerText || ""}
                                onChange={(e) => setTemplateForm((prev) => ({ ...prev, headerText: e.target.value }))}
                                placeholder="Bold headline text..."
                                className="w-full px-3 py-2 border border-line-alt rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500"
                                style={{ fontFamily: "Outfit, sans-serif" }}
                              />
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {templateForm.headerMediaUrl ? (
                                <div className="flex items-center gap-2 p-2.5 bg-primary-50 border border-primary-200 rounded-xl">
                                  <FileText className="w-4 h-4 text-primary-fg-500 shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-semibold text-primary-fg-800 truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>
                                      {templateForm.headerFileName || "Uploaded file"}
                                    </p>
                                    <p className="text-[10px] text-primary-fg-500" style={{ fontFamily: "Outfit, sans-serif" }}>Stored as local object URL</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setTemplateForm((prev) => ({ ...prev, headerMediaUrl: "", headerFileName: "" }))}
                                    className="p-1 text-primary-fg-400 hover:text-danger-fg-500 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div
                                  onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("border-primary-500", "bg-primary-50"); }}
                                  onDragLeave={(e) => { e.currentTarget.classList.remove("border-primary-500", "bg-primary-50"); }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    e.currentTarget.classList.remove("border-primary-500", "bg-primary-50");
                                    const file = e.dataTransfer.files[0];
                                    if (file) handleFileDrop(file);
                                  }}
                                  className="relative border-2 border-dashed border-line-strong-alt rounded-xl p-5 text-center transition-all hover:border-primary-400"
                                >
                                  <input
                                    type="file"
                                    accept={acceptForHeaderType}
                                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileDrop(f); }}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                  />
                                  <div className="flex flex-col items-center gap-1.5 pointer-events-none">
                                    <Upload className="w-6 h-6 text-fg-subtle-alt" />
                                    <p className="text-xs font-semibold text-fg-secondary-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                                      <span className="text-primary-fg-600">Click to upload</span> or drag and drop
                                    </p>
                                    <p className="text-[10px] text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                                      {templateForm.headerType === "image" ? "PNG, JPG up to 5MB" : templateForm.headerType === "video" ? "MP4 up to 16MB" : "PDF up to 100MB"}
                                    </p>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Body Text */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="block text-xs font-bold text-fg-secondary-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Body Text *
                        </label>
                        <VariablePickerButton targetRef={textareaRef} value={templateForm.bodyText} onChange={(val) => setTemplateForm((prev) => ({ ...prev, bodyText: val }))} label="{ } Insert Variable" />
                      </div>
                      <textarea
                        ref={textareaRef}
                        required
                        value={templateForm.bodyText}
                        onChange={(e) => setTemplateForm({ ...templateForm, bodyText: e.target.value })}
                        placeholder="Hello {{contact_name}}, your appointment is confirmed for {{appointment_date}}."
                        rows={4}
                        className="w-full px-3.5 py-2.5 border border-line-alt rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary-500 resize-y"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      />

                      {/* Variable Field Mapping */}
                      {(() => {
                        const tokens = [...(templateForm.bodyText.matchAll(/\{\{([^}]+)\}\}/g))].map((m) => m[1].trim()).filter((v, i, a) => a.indexOf(v) === i);
                        if (tokens.length === 0) return null;
                        return (
                          <div className="border border-primary-100 rounded-xl overflow-hidden mt-2">
                            <button
                              type="button"
                              onClick={() => setShowVarMapping((v) => !v)}
                              className="w-full flex items-center justify-between px-3.5 py-2 bg-primary-50 hover:bg-primary-100/60 transition-colors text-xs font-semibold text-primary-fg-700 cursor-pointer"
                              style={{ fontFamily: "DM Sans, sans-serif" }}
                            >
                              <span>📌 Field Mapping — {tokens.length} variable{tokens.length !== 1 ? "s" : ""} detected</span>
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showVarMapping ? "rotate-180" : ""}`} />
                            </button>
                            {showVarMapping && (
                              <div className="p-3 space-y-2.5 bg-surface">
                                <p className="text-[11px] text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                                  Map each <code className="bg-surface-muted-alt px-1 rounded">&#123;&#123;variable&#125;&#125;</code> to a static value, a MantraAssist field, or live availability.
                                </p>
                                {tokens.map((token) => {
                                  const mapping = (templateForm.variableMappings || {})[token] || { source: "static" as const, staticValue: "", fieldKey: "" };
                                  const setMapping = (patch: Partial<typeof mapping>) =>
                                    setTemplateForm((prev) => ({
                                      ...prev,
                                      variableMappings: {
                                        ...(prev.variableMappings || {}),
                                        [token]: { ...mapping, ...patch },
                                      },
                                    }));
                                  return (
                                    <div key={token} className="p-2.5 border border-line-subtle-alt rounded-lg bg-surface-subtle space-y-2">
                                      <div className="flex items-center gap-2">
                                        <code className="text-[11px] font-bold text-primary-fg-700 bg-primary-50 px-2 py-0.5 rounded border border-primary-100">&#123;&#123;{token}&#125;&#125;</code>
                                        <div className="flex gap-1 ml-auto">
                                          {(["static", "field", "availability"] as const).map((src) => (
                                            <button
                                              key={src}
                                              type="button"
                                              onClick={() => setMapping({ source: src })}
                                              className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold transition-colors capitalize cursor-pointer ${mapping.source === src
                                                ? "bg-primary-600 text-fg-on-emphasis border-primary-600"
                                                : "bg-surface text-fg-muted-alt border-line-alt hover:border-primary-400"
                                                }`}
                                            >
                                              {src}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                      {mapping.source === "static" && (
                                        <input
                                          type="text"
                                          value={mapping.staticValue || ""}
                                          onChange={(e) => setMapping({ staticValue: e.target.value })}
                                          placeholder="Static replacement value"
                                          className="w-full px-3 py-1.5 border border-line-alt rounded-lg text-xs bg-surface"
                                          style={{ fontFamily: "Outfit, sans-serif" }}
                                        />
                                      )}
                                      {mapping.source === "field" && (
                                        <select
                                          value={mapping.fieldKey || ""}
                                          onChange={(e) => setMapping({ fieldKey: e.target.value })}
                                          className="w-full px-3 py-1.5 border border-line-alt rounded-lg text-xs bg-surface"
                                        >
                                          <option value="">Select a MantraAssist field…</option>
                                          <optgroup label="Client">
                                            <option value="client.name">Client Name</option>
                                            <option value="client.email">Client Email</option>
                                            <option value="client.phone">Client Phone</option>
                                          </optgroup>
                                          <optgroup label="Appointment">
                                            <option value="appointment.date">Appointment Date</option>
                                            <option value="appointment.time">Appointment Time</option>
                                            <option value="appointment.service">Service Name</option>
                                          </optgroup>
                                          <optgroup label="Team Member">
                                            <option value="teamMember.name">Provider Name</option>
                                            <option value="teamMember.phone">Provider Phone</option>
                                          </optgroup>
                                        </select>
                                      )}
                                      {mapping.source === "availability" && (
                                        <p className="text-[11px] text-fg-muted-alt italic" style={{ fontFamily: "Outfit, sans-serif" }}>
                                          Will resolve to the contact's next available slot at send time.
                                        </p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Footer Text */}
                    <div>
                      <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5" style={{ fontFamily: "DM Sans, sans-serif" }}>
                        Footer Text <span className="text-[11px] text-fg-subtle-alt font-normal">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={templateForm.footerText}
                        onChange={(e) => setTemplateForm({ ...templateForm, footerText: e.target.value })}
                        placeholder="e.g. Reply STOP to opt out"
                        className="w-full px-3.5 py-2 border border-line-alt rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary-500"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      />
                    </div>

                    {/* Buttons */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-fg-secondary-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Buttons <span className="text-[11px] text-fg-subtle-alt font-normal">(Optional)</span>
                        </label>
                        <span className="text-[11px] text-fg-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                          {templateForm.buttons.length}/3
                        </span>
                      </div>

                      {templateForm.buttons.map((btn, index) => (
                        <div key={index} className="p-3 border border-line-alt rounded-xl bg-surface-subtle/50 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-fg-tertiary-alt">Button {index + 1}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveButton(index)}
                              className="text-xs text-danger-fg-500 hover:text-danger-fg-600 flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Remove
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={btn.type}
                              onChange={(e) => handleButtonChange(index, "type", e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs border border-line-alt rounded-lg bg-surface"
                            >
                              <option value="quick_reply">Quick Reply</option>
                              <option value="call">Call Phone Number</option>
                              <option value="url">Visit Website</option>
                              <option value="email">Send Email</option>
                            </select>
                            <input
                              type="text"
                              value={btn.label}
                              onChange={(e) => handleButtonChange(index, "label", e.target.value)}
                              placeholder="Button text..."
                              className="w-full px-2.5 py-1.5 text-xs border border-line-alt rounded-lg"
                            />
                          </div>

                          {btn.type === "call" && (
                            <input
                              type="tel"
                              value={btn.value || ""}
                              onChange={(e) => handleButtonChange(index, "value", e.target.value)}
                              placeholder="+1 555 123 4567"
                              className="w-full px-2.5 py-1.5 text-xs border border-line-alt rounded-lg"
                            />
                          )}
                          {btn.type === "url" && (
                            <input
                              type="url"
                              value={btn.value || ""}
                              onChange={(e) => handleButtonChange(index, "value", e.target.value)}
                              placeholder="https://..."
                              className="w-full px-2.5 py-1.5 text-xs border border-line-alt rounded-lg font-mono"
                            />
                          )}
                          {btn.type === "email" && (
                            <input
                              type="email"
                              value={btn.value || ""}
                              onChange={(e) => handleButtonChange(index, "value", e.target.value)}
                              placeholder="support@example.com"
                              className="w-full px-2.5 py-1.5 text-xs border border-line-alt rounded-lg font-mono"
                            />
                          )}
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={handleAddButton}
                        disabled={templateForm.buttons.length >= 3}
                        className="w-full py-2 text-xs font-semibold border border-dashed border-line-strong-alt text-primary-fg-600 rounded-lg hover:bg-primary-50/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Button
                      </button>
                    </div>
                  </div>

                  {/* Right: Live Preview Phone */}
                  <div className="w-[260px] shrink-0 sticky top-0 space-y-2">
                    <div className="flex items-center justify-between pb-1">
                      <span className="text-[10px] font-bold text-fg-muted-alt uppercase tracking-wider">Live Preview</span>
                    </div>
                    <div className="rounded-2xl border-4 border-emphasis-soft-alt2 overflow-hidden shadow-md bg-[#E5DDD5] h-[340px] flex flex-col">
                      <div className="bg-[#075E54] text-fg-on-emphasis p-2.5 flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-fg-on-emphasis/20 flex items-center justify-center font-bold text-[10px]">WA</div>
                        <p className="text-[10px] font-bold">Mantra Health</p>
                      </div>
                      <div className="flex-1 p-2.5 overflow-y-auto flex flex-col justify-end">
                        <div className="bg-surface rounded-lg shadow-xs p-2 text-[11px] text-fg-soft-alt2 max-w-[95%] rounded-tl-none space-y-1 select-none">
                          {templateForm.headerType === "text" && templateForm.headerText && (
                            <p className="font-bold text-[11px] text-fg-alt leading-tight">{templateForm.headerText}</p>
                          )}
                          {templateForm.headerType === "image" && templateForm.headerMediaUrl && (
                            templateForm.headerMediaUrl.startsWith("blob:") ? (
                              <img src={templateForm.headerMediaUrl} alt="Header preview" className="w-full rounded object-cover max-h-20" />
                            ) : (
                              <div className="w-full h-14 bg-surface-muted-alt rounded flex items-center justify-center">
                                <ImageIcon className="w-5 h-5 text-fg-subtle-alt" />
                              </div>
                            )
                          )}
                          {templateForm.headerType === "video" && (
                            <div className="w-full h-14 bg-emphasis-alt rounded flex items-center justify-center gap-1.5">
                              <Play className="w-4 h-4 text-fg-on-emphasis" />
                              <span className="text-[9px] text-fg-on-emphasis font-medium">Video</span>
                            </div>
                          )}
                          {templateForm.headerType === "document" && (
                            <div className="flex items-center gap-1.5 bg-surface-muted-alt rounded px-2 py-1">
                              <FileText className="w-3.5 h-3.5 text-danger-fg-500" />
                              <span className="text-[9px] text-fg-secondary-alt font-medium truncate">{templateForm.headerFileName || "document.pdf"}</span>
                            </div>
                          )}
                          <p className="whitespace-pre-wrap leading-tight text-fg-secondary-alt text-[11px]">{templateForm.bodyText || "Template body goes here..."}</p>
                          {templateForm.footerText && <p className="text-[9px] text-fg-subtle-alt">{templateForm.footerText}</p>}
                        </div>
                        {templateForm.buttons.length > 0 && (
                          <div className="bg-surface rounded-b-lg shadow-xs max-w-[95%] mt-0.5 overflow-hidden">
                            {templateForm.buttons.map((btn, i) => (
                              <div
                                key={i}
                                className={`px-2.5 py-1.5 text-[10px] font-semibold text-center text-primary-fg-600 flex items-center justify-center gap-1 ${i > 0 ? "border-t border-line-subtle-alt" : ""
                                  }`}
                              >
                                {btn.type === "template" && <Link2 className="w-3 h-3 shrink-0" />}
                                <span>{btn.label || "Button"}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </DrawerShell>
            </>
          )
        )}

      </div>

      {/* ── Side Drawer: Website Channel Setup, Appearance & Live Preview ── */}
      <WebsiteChannelDrawer
        isOpen={showWebsiteChannelDrawer}
        onClose={() => {
          setShowWebsiteChannelDrawer(false);
          setEditingWebsiteChannel(null);
        }}
        channel={editingWebsiteChannel}
        canDelete={websiteChannels.length > 1}
        onSave={(saved) => {
          saveWebsiteChannel(saved);
          selectWebsiteChannel(saved.id);
        }}
        onDelete={(channelId) => {
          removeWebsiteChannel(channelId);
        }}
      />

      {/* ── Side Drawer: Website Agent Rule Drawer ── */}
      <WebsiteAgentDrawer
        isOpen={showWebsiteAgentDrawer}
        onClose={() => {
          setShowWebsiteAgentDrawer(false);
          setSelectedWebsiteRule(null);
        }}
        rule={selectedWebsiteRule}
        channelType={channelFilter === "companion" ? "companion" : "website"}
        onSave={(saved) => {
          saveWebsiteRule(saved);
        }}
        onDelete={(ruleId) => {
          deleteWebsiteRule(ruleId);
        }}
      />

      <SmsAgentDrawer
        isOpen={showSmsAgentDrawer}
        onClose={() => {
          setShowSmsAgentDrawer(false);
          setSelectedSmsRule(null);
        }}
        rule={selectedSmsRule}
        onSave={(saved) => {
          const exists = smsRules.some((r) => r.id === saved.id);
          if (exists) updateSmsRule(saved);
          else addSmsRule(saved);
        }}
        onDelete={(ruleId) => {
          deleteSmsRule(ruleId);
        }}
      />

      {/* ── Side Drawer: Companion Bot Channel Setup ── */}
      <CompanionChannelDrawer
        isOpen={showCompanionChannelDrawer}
        onClose={() => {
          setShowCompanionChannelDrawer(false);
          setEditingCompanionChannel(null);
        }}
        channel={editingCompanionChannel}
        canDelete={companionChannels.length > 1}
        onSave={(saved) => {
          saveCompanionChannel(saved);
          selectCompanionChannel(saved.id);
        }}
        onDelete={(channelId) => {
          removeCompanionChannel(channelId);
        }}
      />

      {/* ── Side Drawer: Companion General Settings (1-on-1 Room & Responsible Entity) ── */}
      <CompanionGeneralSettingsDrawer
        isOpen={showCompanionGeneralDrawer}
        onClose={() => setShowCompanionGeneralDrawer(false)}
        settings={companionGeneralSettings}
        onSave={(saved) => {
          saveCompanionGeneralSettings(saved);
        }}
      />


      {/* Campaign Row Actions Menu */}
      {openMenuCampaignId && menuPos && createPortal(
        <>
          <div className="fixed inset-0" style={{ zIndex: 9998 }} onClick={() => setOpenMenuCampaignId(null)} />
          {(() => {
            const campaign = campaigns.find(c => c.id === openMenuCampaignId);
            if (!campaign) return null;
            return (
              <div className="absolute w-44 bg-surface border border-line-alt rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100"
                style={{ top: menuPos.top, left: menuPos.left, zIndex: 9999, boxShadow: '0 4px 20px rgba(0,0,0,0.12)' }}>
                <button onClick={() => handleOpenView(campaign)}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-fg-secondary-alt hover:bg-primary-50 hover:text-primary-fg-600 transition-colors" style={{ fontFamily: "Outfit, sans-serif" }}>
                  <Eye className="w-4 h-4" />View Overview
                </button>
                <button onClick={() => { setOpenMenuCampaignId(null); handleOpenEdit(campaign); handleTabChange("campaigns"); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-fg-secondary-alt hover:bg-primary-50 hover:text-primary-fg-600 transition-colors" style={{ fontFamily: "Outfit, sans-serif" }}>
                  <Pencil className="w-4 h-4" />Edit Campaign
                </button>
                {LEGACY_CHATBOT_MODULE_ENABLED && (
                  <button onClick={() => { setOpenMenuCampaignId(null); setSharingCampaign(campaign); setShowShareModal(true); }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-fg-secondary-alt hover:bg-accent-purple-50 hover:text-accent-purple-fg-600 transition-colors" style={{ fontFamily: "Outfit, sans-serif" }}>
                    <Share2 className="w-4 h-4" />Share
                  </button>
                )}
                {(campaign.status === "active" || campaign.status === "paused") && (
                  <button onClick={() => { handleToggleCampaign(campaign.id); setOpenMenuCampaignId(null); }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-fg-secondary-alt hover:bg-accent-yellow-50 hover:text-accent-yellow-fg-600 transition-colors" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {campaign.status === "active" ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {campaign.status === "active" ? "Pause" : "Resume"}
                  </button>
                )}
                <button onClick={() => { handleDeleteCampaign(campaign.id); setOpenMenuCampaignId(null); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-danger-fg-500 hover:bg-danger-50 transition-colors border-t border-line-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  <Trash2 className="w-4 h-4" />Delete
                </button>
              </div>
            );
          })()}
        </>,
        document.body
      )}

      {/* Campaign View Drawer */}
      {viewDrawerOpen && viewingCampaign && (
        <>
          <div className="fixed inset-0 bg-scrim/30 z-40" onClick={() => setViewDrawerOpen(false)} />
          <div data-drawer-panel className="fixed top-0 right-0 h-full z-50 flex flex-col bg-surface border-l border-line-alt shadow-2xl" style={{ width: '560px' }}>
            <div className="px-6 py-5 border-b border-line-alt flex items-center justify-between bg-gradient-to-r from-surface-subtle to-surface flex-shrink-0">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>{viewingCampaign.name}</h2>
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border uppercase ${STATUS_COLOR[viewingCampaign.status]}`}>{viewingCampaign.status}</span>
                </div>
                <p className="text-sm text-fg-muted-alt mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>Audience: {viewingCampaign.audience} · Created {viewingCampaign.createdAt}</p>
              </div>
              <button onClick={() => setViewDrawerOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-surface-muted-alt hover:bg-surface-strong-alt"><X className="w-4 h-4 text-fg-tertiary-alt" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Sent", value: viewingCampaign.sent, icon: <Send className="w-4 h-4 text-primary-fg-600" />, bg: "bg-primary-50" },
                  { label: "Delivered", value: viewingCampaign.delivered, icon: <CheckCheck className="w-4 h-4 text-accent-green-fg-600" />, bg: "bg-accent-green-50" },
                  { label: "Opened", value: viewingCampaign.opened, icon: <Eye className="w-4 h-4 text-accent-purple-fg-600" />, bg: "bg-accent-purple-50" },
                  { label: "Clicked", value: viewingCampaign.clicked, icon: <MousePointer className="w-4 h-4 text-accent-orange-fg-600" />, bg: "bg-accent-orange-50" },
                ].map(stat => (
                  <div key={stat.label} className="bg-surface rounded-xl border border-line-alt p-4 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-fg-muted-alt uppercase tracking-wide">{stat.label}</span>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${stat.bg}`}>{stat.icon}</div>
                    </div>
                    <p className="text-2xl font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>{stat.value.toLocaleString()}</p>
                  </div>
                ))}
              </div>
              <div>
                <h3 className="text-sm font-bold text-fg-secondary-alt uppercase tracking-wide mb-3" style={{ fontFamily: "DM Sans, sans-serif" }}>Campaign Flow</h3>
                <div className="space-y-0">
                  {viewingCampaign.nodes.map((node, idx) => (
                    <div key={node.id}>
                      <div className={`flex items-start gap-3 p-3.5 border-2 rounded-xl ${NODE_TYPE_COLOR[node.type]}`}>
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center border bg-surface shrink-0">{NODE_TYPE_ICON[node.type]}</div>
                        <div>
                          <p className="text-sm font-bold" style={{ fontFamily: "DM Sans, sans-serif" }}>{node.label}</p>
                          {node.type === "message" && node.content && <p className="text-[11px] opacity-75 mt-0.5 line-clamp-2" style={{ fontFamily: "Outfit, sans-serif" }}>{node.content}</p>}
                          {node.type === "delay" && node.delayValue && <p className="text-[11px] opacity-75 mt-0.5">Wait {node.delayValue} {node.delayUnit}</p>}
                        </div>
                      </div>
                      {idx < viewingCampaign.nodes.length - 1 && (
                        <div className="flex flex-col items-center py-1">
                          <div className="w-px h-3 bg-surface-stronger-alt" />
                          <ArrowRight className="w-3.5 h-3.5 text-fg-faint-alt rotate-90" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-line-alt flex items-center justify-between bg-surface-subtle flex-shrink-0">
              <button onClick={() => setViewDrawerOpen(false)} className="text-sm text-fg-muted-alt hover:text-fg-secondary-alt font-medium" style={{ fontFamily: "DM Sans, sans-serif" }}>Close</button>
              <Button variant="primary" size="sm" onClick={() => { setViewDrawerOpen(false); handleOpenEdit(viewingCampaign); handleTabChange("campaigns"); }}>
                <Pencil className="w-4 h-4" />Edit Campaign
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Modals & Live Simulator Drawer */}
      {LEGACY_CHATBOT_MODULE_ENABLED && (
        <AssignChatbotModal
          isOpen={showAssignBotModal}
          onClose={() => setShowAssignBotModal(false)}
          channel={activeConversation?.channel === "team" ? "whatsapp" : (activeConversation?.channel || "whatsapp")}
          assignedPersonId={activeConversation?.assignedPersonId}
          assignedBotId={activeConversation?.assignedBotId}
          onAssign={handleAssignBot}
        />
      )}

      <AssignResponsibleModal
        isOpen={assignAgentMenuOpen}
        onClose={() => setAssignAgentMenuOpen(false)}
        currentAssignedId={activeConversation?.assignedPersonId}
        contactName={activeConversation?.contactName}
        onAssign={handleAssignPerson}
      />

      {LEGACY_CHATBOT_MODULE_ENABLED && (
        <EnrollCampaignModal
          isOpen={showEnrollCampaignModal}
          onClose={() => setShowEnrollCampaignModal(false)}
          onEnroll={handleEnrollCampaign}
        />
      )}

      <TestProcessChatDrawer
        isOpen={showTestProcessDrawer}
        onClose={() => setShowTestProcessDrawer(false)}
        processes={processes}
        getWorkflowStepsForStage={getWorkflowStepsForStage}
      />

      <TestWebsiteChatDrawer
        isOpen={showTestWebsiteDrawer}
        onClose={() => setShowTestWebsiteDrawer(false)}
      />

      {LEGACY_CHATBOT_MODULE_ENABLED && (
        <CampaignShareModal
          isOpen={showShareModal}
          onClose={() => { setShowShareModal(false); setSharingCampaign(null); }}
          campaign={sharingCampaign}
          initialSelectedIds={sharingCampaign?.audienceClientIds || []}
          onShare={(payload) => sharingCampaign && handleShareCampaign(sharingCampaign, payload)}
        />
      )}

      <TemplateLibraryDrawer
        isOpen={showTemplateLibrary}
        onClose={() => setShowTemplateLibrary(false)}
        onSelectTemplate={handleUseLibraryTemplate}
      />

      <RequestTemplateApprovalModal
        isOpen={showApprovalModal}
        onClose={() => { setShowApprovalModal(false); setApprovingTemplate(null); }}
        template={approvingTemplate}
        onSubmit={handleTemplateApprovalSubmit}
      />

      <EmailTemplateDrawer
        isOpen={showEmailTemplateDrawer}
        onClose={() => {
          setShowEmailTemplateDrawer(false);
          setEditingEmailTemplate(null);
        }}
        template={editingEmailTemplate}
        onSave={handleSaveEmailTemplate}
      />

      <WebsiteTemplateDrawer
        isOpen={showWebsiteTemplateDrawer}
        onClose={() => {
          setShowWebsiteTemplateDrawer(false);
          setEditingWebsiteTemplate(null);
        }}
        template={editingWebsiteTemplate}
        channels={websiteChannels}
        activeChannelId={activeWebsiteChannelId}
        onSave={handleSaveWebsiteTemplate}
      />

      <SmsTemplateDrawer
        isOpen={showSmsTemplateDrawer}
        onClose={() => {
          setShowSmsTemplateDrawer(false);
          setEditingSmsTemplate(null);
        }}
        template={editingSmsTemplate}
        onSave={handleSaveSmsTemplate}
      />

      <EmailBlacklistDrawer
        isOpen={showBlacklistDrawer}
        onClose={() => setShowBlacklistDrawer(false)}
      />

      <MailboxIntegrationDrawer
        isOpen={showMailboxIntegrationDrawer}
        onClose={() => setShowMailboxIntegrationDrawer(false)}
      />

      {/* ── Side Drawer: Email Agent Settings ── */}
      <EmailAgentDrawer
        isOpen={showEmailAgentDrawer}
        onClose={() => setShowEmailAgentDrawer(false)}
        onOpenCampaignTemplates={() => {
          setShowEmailAgentDrawer(false);
          handleSubModeChange("templates");
        }}
        onOpenWebmailCompose={() => {
          setShowEmailAgentDrawer(false);
          handleSubModeChange("inbox");
          window.dispatchEvent(new CustomEvent("open-webmail-compose"));
        }}
      />

      {/* ── Side Drawer: WhatsApp Agent Rule Drawer ── */}
      <WhatsAppAgentDrawer
        isOpen={showWhatsAppAgentDrawer}
        onClose={() => {
          setShowWhatsAppAgentDrawer(false);
          setSelectedWhatsAppRule(null);
        }}
        rule={selectedWhatsAppRule}
        onSave={(saved) => {
          saveWhatsAppRule(saved);
        }}
        onDelete={(ruleId) => {
          deleteWhatsAppRule(ruleId);
        }}
      />

      {/* ── Group Chat Drawers ── */}
      <CreateGroupChatDrawer
        isOpen={showCreateGroupDrawer}
        onClose={() => setShowCreateGroupDrawer(false)}
        chatAudience={chatAudience}
        onCreateGroup={handleCreateGroup}
      />

      <GroupChatSettingsDrawer
        isOpen={showGroupSettingsDrawer}
        onClose={() => setShowGroupSettingsDrawer(false)}
        conversation={activeConversation}
        onUpdateGroup={handleUpdateGroup}
      />

      <HowItWorksModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How Messenger Works"
        summary="Messenger is your messaging hub. Respond to inbound WhatsApp and SMS messages, build reusable templates, run broadcast campaigns, and automate replies with the chatbot."
        bullets={[
          "Reply to WhatsApp and SMS conversations from one inbox",
          "Build message templates with variables for personalisation",
          "Create broadcast campaigns to reach multiple contacts",
          "Set up chatbot flows with keyword triggers and escalation rules",
        ]}
        guideUrl="/guide/chats"
      />

      <ShareFormDrawer
        target={
          shareTemplateState
            ? {
              id: 0,
              name: shareTemplateState.name,
              kind: "form",
              status: "live",
            }
            : null
        }
        onClose={() => setShareTemplateState(null)}
        headerLabel="SHARE TEMPLATE"
        hideLinkSection={true}
        lockChannel={true}
        initialChannel={shareTemplateState?.channel}
        initialConnectedAccount={shareTemplateState?.connectedAccount}
        initialTemplateId={shareTemplateState?.templateId}
        initialSubject={shareTemplateState?.subject}
        initialMessage={shareTemplateState?.message}
      />
    </div>
  );
}
