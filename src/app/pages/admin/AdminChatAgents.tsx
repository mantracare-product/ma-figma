import React, { useMemo, useState } from "react";
import {
  Bot,
  Check,
  ChevronDown,
  FileText,
  Globe,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { ScopingRule } from "../../context/FieldRegistryContext";
import { TableComponent, TableColumn, TableRowAction } from "../../components/ui/TableComponent";
import DrawerShell from "../../components/ui/DrawerShell";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import AdminScopeSection from "./components/AdminScopeSection";
import HandoffConditionsSection from "../../components/chats/HandoffConditionsSection";

// Channel Agent & Template Stores + Drawers
import {
  useWebsiteAgentStore,
  WebsiteAgentRule,
} from "../../../lib/websiteAgentStore";
import WebsiteAgentRulesView from "../../components/chats/WebsiteAgentRulesView";
import WebsiteAgentDrawer from "../../components/chats/WebsiteAgentDrawer";
import {
  useWebsiteTemplates,
  WebsiteTemplate,
} from "../../../lib/websiteTemplateStore";
import WebsiteTemplateDrawer from "../../components/chats/WebsiteTemplateDrawer";
import { useWebsiteChannels } from "../../../lib/websiteWidgetStore";

import {
  useWhatsappAgentStore,
  WhatsAppAgentRule,
  HandoffCondition,
} from "../../../lib/whatsappAgentStore";
import WhatsAppAgentRulesView from "../../components/chats/WhatsAppAgentRulesView";
import WhatsAppAgentDrawer from "../../components/chats/WhatsAppAgentDrawer";
import { getStoredTemplates } from "../../../lib/useWhatsappTemplates";

import { useSmsAgentStore, SmsAgentRule } from "../../../lib/smsAgentStore";
import SmsAgentRulesView from "../../components/chats/SmsAgentRulesView";
import SmsAgentDrawer from "../../components/chats/SmsAgentDrawer";
import {
  useSmsTemplates,
  getStoredEmailTemplates,
  SmsTemplate,
} from "../../../lib/messagingTemplatesStore";
import SmsTemplateDrawer from "../../components/chats/SmsTemplateDrawer";

import EmailAgentRulesView from "../../components/chats/EmailAgentRulesView";
import EmailAgentDrawer from "../../components/chats/EmailAgentDrawer";
import EmailTemplateDrawer, { EmailTemplate } from "../../components/chats/EmailTemplateDrawer";

import CallAgentRulesView from "../../components/telephony/CallAgentRulesView";
import CallAgentDrawer from "../../components/telephony/CallAgentDrawer";
import { CallAgentRule, useCallAgentStore } from "../../../lib/callAgentStore";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import { getStoredDepartments } from "../../../lib/departmentStore";

type ChatChannelTab = "website" | "whatsapp" | "sms" | "email" | "companion" | "calls";
type SubModeTab = "agents" | "templates";

const ADMIN_SCOPE_STORAGE_KEY = "ma_admin_chat_agents_scope_v1";
const COMPANION_AGENTS_KEY = "ma_admin_companion_agents_v1";
const COMPANION_TEMPLATES_KEY = "ma_admin_companion_templates_v1";

interface CompanionAgentRule {
  id: string;
  name: string;
  triggerPrompt: string;
  systemPrompt: string;
  isActive: boolean;
  handoffEnabled: boolean;
  handoffConditions: HandoffCondition[];
  updatedAt: string;
}

interface CompanionTemplateItem {
  id: string;
  name: string;
  category: string;
  title: string;
  bodyText: string;
  updatedAt: string;
}

interface WhatsAppTemplateItem {
  id: string;
  name: string;
  category: string;
  language: string;
  bodyText: string;
  status?: string;
}

function loadScopeMap(): Record<string, ScopingRule[]> {
  try {
    const raw = localStorage.getItem(ADMIN_SCOPE_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {};
}

function saveScopeMap(map: Record<string, ScopingRule[]>) {
  try {
    localStorage.setItem(ADMIN_SCOPE_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

function loadJsonList<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return fallback;
}

const DEFAULT_COMPANION_AGENTS: CompanionAgentRule[] = [
  {
    id: "comp-agent-1",
    name: "Post-Visit Care Companion",
    triggerPrompt: "Patient messages inside the Companion app about recovery or follow-up instructions",
    systemPrompt: "Provide friendly post-visit care guidance and escalate clinical concerns to the care team.",
    isActive: true,
    handoffEnabled: true,
    handoffConditions: [
      {
        id: "hc-comp-1",
        title: "Clinical Escalation",
        prompt: "Patient reports worsening symptoms or requests a clinician",
        assigneeLevel: "role",
        assigneeId: "role-2",
        assigneeName: "Clinical Intake Coordinator",
        assignees: [
          {
            id: "role-2",
            type: "role",
            name: "Clinical Intake Coordinator",
            roleOrDept: "Role / Permission",
          },
        ],
        handoffMessage: "I'm connecting you with our clinical care team now.",
      },
    ],
    updatedAt: new Date().toISOString(),
  },
];

const DEFAULT_COMPANION_TEMPLATES: CompanionTemplateItem[] = [
  {
    id: "comp-tpl-1",
    name: "Appointment Check-In Reminder",
    category: "Appointment",
    title: "Upcoming Visit Reminder",
    bodyText: "Hi {{client_name}}, your appointment with {{doctor_name}} is scheduled for {{appointment_date}} at {{appointment_time}}.",
    updatedAt: new Date().toISOString(),
  },
];

function getScopeBadge(rules?: ScopingRule[]) {
  if (!rules || rules.length === 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface-muted text-fg-tertiary">
        Global
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-primary-50 text-brand-fg">
      {rules.length} {rules.length === 1 ? "rule" : "rules"}
    </span>
  );
}

export default function AdminChatAgents() {
  const [activeChannel, setActiveChannel] = useState<ChatChannelTab>("website");
  const { saveRule: saveCallAgent, deleteRule: deleteCallAgent } = useCallAgentStore();
  const [callAgentDrawerOpen, setCallAgentDrawerOpen] = useState(false);
  const [editingCallAgent, setEditingCallAgent] = useState<CallAgentRule | null>(null);
  const [subMode, setSubMode] = useState<SubModeTab>("agents");
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeMap, setScopeMap] = useState<Record<string, ScopingRule[]>>(loadScopeMap);

  const updateItemScope = (itemKey: string, rules: ScopingRule[]) => {
    setScopeMap((prev) => {
      const next = { ...prev, [itemKey]: rules };
      saveScopeMap(next);
      return next;
    });
  };

  // Shared org data for Companion Handoff
  const teamMembers = useMemo(() => getStoredTeamMembers(), []);
  const departments = useMemo(() => getStoredDepartments(), []);

  // ── Website State ──────────────────────────────────────────────────────────
  const {
    saveRule: saveWebsiteRule,
    deleteRule: deleteWebsiteRule,
  } = useWebsiteAgentStore();
  const { channels: websiteChannels } = useWebsiteChannels();
  const {
    templates: websiteTemplates,
    updateTemplates: updateWebsiteTemplates,
  } = useWebsiteTemplates();
  const [editingWebsiteRule, setEditingWebsiteRule] = useState<WebsiteAgentRule | null>(null);
  const [websiteAgentDrawerOpen, setWebsiteAgentDrawerOpen] = useState(false);
  const [editingWebsiteTpl, setEditingWebsiteTpl] = useState<WebsiteTemplate | null>(null);
  const [websiteTplDrawerOpen, setWebsiteTplDrawerOpen] = useState(false);
  const [draftScopeRules, setDraftScopeRules] = useState<ScopingRule[]>([]);

  // ── WhatsApp State ─────────────────────────────────────────────────────────
  const {
    saveRule: saveWhatsappRule,
    deleteRule: deleteWhatsappRule,
  } = useWhatsappAgentStore();
  const [editingWaRule, setEditingWaRule] = useState<WhatsAppAgentRule | null>(null);
  const [waAgentDrawerOpen, setWaAgentDrawerOpen] = useState(false);
  const [waTemplates, setWaTemplates] = useState<WhatsAppTemplateItem[]>(() =>
    getStoredTemplates() as WhatsAppTemplateItem[]
  );
  const [waTplDrawerOpen, setWaTplDrawerOpen] = useState(false);
  const [editingWaTpl, setEditingWaTpl] = useState<WhatsAppTemplateItem | null>(null);
  const [waTplName, setWaTplName] = useState("");
  const [waTplCategory, setWaTplCategory] = useState("UTILITY");
  const [waTplBody, setWaTplBody] = useState("");

  // ── SMS State ──────────────────────────────────────────────────────────────
  const {
    addRule: addSmsRule,
    updateRule: updateSmsRule,
    deleteRule: deleteSmsRule,
  } = useSmsAgentStore();
  const [editingSmsRule, setEditingSmsRule] = useState<SmsAgentRule | null>(null);
  const [smsAgentDrawerOpen, setSmsAgentDrawerOpen] = useState(false);
  const { templates: smsTemplates, updateTemplates: updateSmsTemplates } = useSmsTemplates();
  const [editingSmsTpl, setEditingSmsTpl] = useState<SmsTemplate | null>(null);
  const [smsTplDrawerOpen, setSmsTplDrawerOpen] = useState(false);

  // ── Email State ────────────────────────────────────────────────────────────
  const [emailAgentDrawerOpen, setEmailAgentDrawerOpen] = useState(false);
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>(() =>
    getStoredEmailTemplates()
  );
  const updateEmailTemplates = (updater: (prev: EmailTemplate[]) => EmailTemplate[]) => {
    setEmailTemplates((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem("emailTemplates", JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const [editingEmailTpl, setEditingEmailTpl] = useState<EmailTemplate | null>(null);
  const [emailTplDrawerOpen, setEmailTplDrawerOpen] = useState(false);

  // ── Companion State ────────────────────────────────────────────────────────
  const [companionAgents, setCompanionAgents] = useState<CompanionAgentRule[]>(() =>
    loadJsonList(COMPANION_AGENTS_KEY, DEFAULT_COMPANION_AGENTS)
  );
  const [companionTemplates, setCompanionTemplates] = useState<CompanionTemplateItem[]>(() =>
    loadJsonList(COMPANION_TEMPLATES_KEY, DEFAULT_COMPANION_TEMPLATES)
  );
  const [editingCompAgent, setEditingCompAgent] = useState<CompanionAgentRule | null>(null);
  const [compAgentDrawerOpen, setCompAgentDrawerOpen] = useState(false);
  const [compName, setCompName] = useState("");
  const [compTrigger, setCompTrigger] = useState("");
  const [compPrompt, setCompPrompt] = useState("");
  const [compHandoffEnabled, setCompHandoffEnabled] = useState(true);
  const [compHandoffConditions, setCompHandoffConditions] = useState<HandoffCondition[]>([]);
  const [compHandoffOpen, setCompHandoffOpen] = useState(true);

  const [editingCompTpl, setEditingCompTpl] = useState<CompanionTemplateItem | null>(null);
  const [compTplDrawerOpen, setCompTplDrawerOpen] = useState(false);
  const [compTplName, setCompTplName] = useState("");
  const [compTplCategory, setCompTplCategory] = useState("Appointment");
  const [compTplTitle, setCompTplTitle] = useState("");
  const [compTplBody, setCompTplBody] = useState("");

  const openNewAction = () => {
    setDraftScopeRules([]);
    if (subMode === "agents") {
      if (activeChannel === "website") {
        setEditingWebsiteRule(null);
        setWebsiteAgentDrawerOpen(true);
      } else if (activeChannel === "whatsapp") {
        setEditingWaRule(null);
        setWaAgentDrawerOpen(true);
      } else if (activeChannel === "sms") {
        setEditingSmsRule(null);
        setSmsAgentDrawerOpen(true);
      } else if (activeChannel === "email") {
        setDraftScopeRules(scopeMap["email-agent:default"] || []);
        setEmailAgentDrawerOpen(true);
      } else if (activeChannel === "companion") {
        setEditingCompAgent(null);
        setCompName("");
        setCompTrigger("");
        setCompPrompt("");
        setCompHandoffEnabled(true);
        setCompHandoffConditions([]);
        setCompAgentDrawerOpen(true);
      } else if (activeChannel === "calls") {
        setEditingCallAgent(null);
        setDraftScopeRules([]);
        setCallAgentDrawerOpen(true);
      }
    } else {
      if (activeChannel === "website") {
        setEditingWebsiteTpl(null);
        setWebsiteTplDrawerOpen(true);
      } else if (activeChannel === "whatsapp") {
        setEditingWaTpl(null);
        setWaTplName("");
        setWaTplCategory("UTILITY");
        setWaTplBody("");
        setWaTplDrawerOpen(true);
      } else if (activeChannel === "sms") {
        setEditingSmsTpl(null);
        setSmsTplDrawerOpen(true);
      } else if (activeChannel === "email") {
        setEditingEmailTpl(null);
        setEmailTplDrawerOpen(true);
      } else if (activeChannel === "companion") {
        setEditingCompTpl(null);
        setCompTplName("");
        setCompTplCategory("Appointment");
        setCompTplTitle("");
        setCompTplBody("");
        setCompTplDrawerOpen(true);
      }
    }
  };

  const CHANNELS: Array<{
    id: ChatChannelTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "website", label: "Website", Icon: Globe },
    { id: "whatsapp", label: "WhatsApp", Icon: MessageCircle },
    { id: "sms", label: "SMS", Icon: MessageSquare },
    { id: "email", label: "Email", Icon: Mail },
    { id: "companion", label: "Companion", Icon: Smartphone },
    { id: "calls", label: "Calls", Icon: Phone },
  ];

  // ── Template Table Columns ─────────────────────────────────────────────────
  const websiteTplColumns: TableColumn<WebsiteTemplate>[] = [
    { id: "name", header: "NAME", render: (r) => <span className="font-semibold text-fg text-xs">{r.name}</span> },
    { id: "shortcut", header: "SHORTCUT", render: (r) => <span className="text-xs font-mono text-fg-tertiary">{r.shortcut || "—"}</span> },
    { id: "category", header: "CATEGORY", render: (r) => <span className="text-xs text-fg-tertiary">{r.category}</span> },
    { id: "scope", header: "SCOPE", render: (r) => getScopeBadge(scopeMap[`website-tpl:${r.id}`]) },
  ];

  const waTplColumns: TableColumn<WhatsAppTemplateItem>[] = [
    { id: "name", header: "NAME", render: (r) => <span className="font-semibold text-fg text-xs">{r.name}</span> },
    { id: "category", header: "CATEGORY", render: (r) => <span className="text-xs text-fg-tertiary">{r.category}</span> },
    { id: "body", header: "BODY", render: (r) => <span className="text-xs text-fg-muted line-clamp-1 max-w-xs">{r.bodyText}</span> },
    { id: "scope", header: "SCOPE", render: (r) => getScopeBadge(scopeMap[`wa-tpl:${r.id}`]) },
  ];

  const smsTplColumns: TableColumn<SmsTemplate>[] = [
    { id: "name", header: "NAME", render: (r) => <span className="font-semibold text-fg text-xs">{r.name}</span> },
    { id: "category", header: "CATEGORY", render: (r) => <span className="text-xs text-fg-tertiary">{r.category}</span> },
    { id: "body", header: "BODY", render: (r) => <span className="text-xs text-fg-muted line-clamp-1 max-w-xs">{r.bodyText}</span> },
    { id: "scope", header: "SCOPE", render: (r) => getScopeBadge(scopeMap[`sms-tpl:${r.id}`]) },
  ];

  const emailTplColumns: TableColumn<EmailTemplate>[] = [
    { id: "name", header: "NAME", render: (r) => <span className="font-semibold text-fg text-xs">{r.name}</span> },
    { id: "subject", header: "SUBJECT", render: (r) => <span className="text-xs text-fg-tertiary">{r.subject}</span> },
    { id: "category", header: "CATEGORY", render: (r) => <span className="text-xs text-fg-tertiary">{r.category}</span> },
    { id: "scope", header: "SCOPE", render: (r) => getScopeBadge(scopeMap[`email-tpl:${r.id}`]) },
  ];

  const companionAgentColumns: TableColumn<CompanionAgentRule>[] = [
    { id: "name", header: "NAME", render: (r) => <span className="font-semibold text-fg text-xs">{r.name}</span> },
    { id: "trigger", header: "TRIGGER", render: (r) => <span className="text-xs text-fg-tertiary line-clamp-1 max-w-xs">{r.triggerPrompt}</span> },
    {
      id: "handoff",
      header: "HANDOFF",
      render: (r) => (
        <span className="text-xs text-fg-tertiary">
          {r.handoffEnabled ? `${r.handoffConditions.length} condition(s)` : "Off"}
        </span>
      ),
    },
    { id: "scope", header: "SCOPE", render: (r) => getScopeBadge(scopeMap[`companion-agent:${r.id}`]) },
  ];

  const companionTplColumns: TableColumn<CompanionTemplateItem>[] = [
    { id: "name", header: "NAME", render: (r) => <span className="font-semibold text-fg text-xs">{r.name}</span> },
    { id: "category", header: "CATEGORY", render: (r) => <span className="text-xs text-fg-tertiary">{r.category}</span> },
    { id: "title", header: "TITLE", render: (r) => <span className="text-xs text-fg-tertiary">{r.title}</span> },
    { id: "scope", header: "SCOPE", render: (r) => getScopeBadge(scopeMap[`companion-tpl:${r.id}`]) },
  ];

  const activeChannelObj = CHANNELS.find((c) => c.id === activeChannel) || CHANNELS[0];
  const ActiveChannelIcon = activeChannelObj.Icon;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7">
        {/* Top Header (renders title + info tooltip into Admin top bar) */}
        <PageHeader
          title="Agents"
          subtitle="Configure scoped AI agent templates, handoff permissions, and message templates across every chat channel."
        />

        {/* Top Bar with Channel Dropdown, Agents/Templates Switcher, Search & Contextual Add Button */}
        <PageTopBar
          leftElement={
            <div className="flex items-center gap-2.5 flex-wrap">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="h-[36px] px-3.5 bg-surface border border-input hover:border-line-strong-alt rounded-lg text-xs font-semibold text-foreground flex items-center justify-between gap-2.5 transition-all shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary min-w-[140px]"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <span className="flex items-center gap-2">
                      <ActiveChannelIcon className="w-3.5 h-3.5 text-brand-fg" />
                      <span>{activeChannelObj.label}</span>
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-48 bg-surface shadow-lg rounded-xl border border-border p-1 z-50">
                  {CHANNELS.map(({ id, label, Icon }) => {
                    const isSelected = activeChannel === id;
                    return (
                      <DropdownMenuItem
                        key={id}
                        onClick={() => setActiveChannel(id)}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-primary-50 text-brand-fg font-semibold"
                            : "text-fg-secondary hover:bg-surface-subtle font-medium"
                        }`}
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        <span className="flex items-center gap-2">
                          <Icon className="w-3.5 h-3.5" />
                          <span>{label}</span>
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-brand-fg" />}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>

              <div className="inline-flex items-center p-1 rounded-full bg-surface-muted">
                <button
                  type="button"
                  onClick={() => setSubMode("agents")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    subMode === "agents"
                      ? "bg-surface text-fg shadow-2xs"
                      : "text-fg-muted hover:text-fg-soft"
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  Agents
                </button>
                <button
                  type="button"
                  onClick={() => setSubMode("templates")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    subMode === "templates"
                      ? "bg-surface text-fg shadow-2xs"
                      : "text-fg-muted hover:text-fg-soft"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Templates
                </button>
              </div>
            </div>
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={`Search ${activeChannelObj.label.toLowerCase()} ${subMode}...`}
          primaryAction={{
            label:
              subMode === "agents"
                ? activeChannel === "email"
                  ? "Configure Agent"
                  : "Add Rule"
                : "Add Template",
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: openNewAction,
          }}
        />

      {/* Content Area */}
      {subMode === "agents" ? (
        <>
          {activeChannel === "website" && (
            <WebsiteAgentRulesView
              searchQuery={searchQuery}
              onEditRule={(rule) => {
                setEditingWebsiteRule(rule);
                setDraftScopeRules(scopeMap[`website-agent:${rule.id}`] || []);
                setWebsiteAgentDrawerOpen(true);
              }}
            />
          )}

          {activeChannel === "whatsapp" && (
            <WhatsAppAgentRulesView
              searchQuery={searchQuery}
              onEditRule={(rule) => {
                setEditingWaRule(rule);
                setDraftScopeRules(scopeMap[`wa-agent:${rule.id}`] || []);
                setWaAgentDrawerOpen(true);
              }}
            />
          )}

          {activeChannel === "sms" && (
            <SmsAgentRulesView
              searchQuery={searchQuery}
              onEditRule={(rule) => {
                setEditingSmsRule(rule);
                setDraftScopeRules(scopeMap[`sms-agent:${rule.id}`] || []);
                setSmsAgentDrawerOpen(true);
              }}
            />
          )}

          {activeChannel === "email" && (
            <EmailAgentRulesView
              searchQuery={searchQuery}
            />
          )}

          {activeChannel === "calls" && (
            <CallAgentRulesView
              searchQuery={searchQuery}
              onEditRule={(rule) => {
                setEditingCallAgent(rule);
                setDraftScopeRules(scopeMap[`call-agent:${rule.id}`] || []);
                setCallAgentDrawerOpen(true);
              }}
            />
          )}

          {activeChannel === "companion" && (
            <TableComponent<CompanionAgentRule>
              data={companionAgents.filter(
                (a) =>
                  !searchQuery.trim() ||
                  a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  a.triggerPrompt.toLowerCase().includes(searchQuery.toLowerCase())
              )}
              columns={companionAgentColumns}
              enableSelection={false}
              onRowClick={(row) => {
                setEditingCompAgent(row);
                setCompName(row.name);
                setCompTrigger(row.triggerPrompt);
                setCompPrompt(row.systemPrompt);
                setCompHandoffEnabled(row.handoffEnabled);
                setCompHandoffConditions(row.handoffConditions);
                setDraftScopeRules(scopeMap[`companion-agent:${row.id}`] || []);
                setCompAgentDrawerOpen(true);
              }}
              rowActions={(row): TableRowAction<CompanionAgentRule>[] => [
                {
                  label: "Edit",
                  onClick: () => {
                    setEditingCompAgent(row);
                    setCompName(row.name);
                    setCompTrigger(row.triggerPrompt);
                    setCompPrompt(row.systemPrompt);
                    setCompHandoffEnabled(row.handoffEnabled);
                    setCompHandoffConditions(row.handoffConditions);
                    setDraftScopeRules(scopeMap[`companion-agent:${row.id}`] || []);
                    setCompAgentDrawerOpen(true);
                  },
                },
                {
                  label: "Delete",
                  isDanger: true,
                  icon: <Trash2 className="w-3.5 h-3.5" />,
                  onClick: () => {
                    const next = companionAgents.filter((a) => a.id !== row.id);
                    setCompanionAgents(next);
                    localStorage.setItem(COMPANION_AGENTS_KEY, JSON.stringify(next));
                    toast.success("Companion agent deleted");
                  },
                },
              ]}
            />
          )}
        </>
      ) : (
        <>
          {activeChannel === "website" && (
            <TableComponent<WebsiteTemplate>
              data={websiteTemplates.filter(
                (t) =>
                  !searchQuery.trim() ||
                  t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  t.bodyText.toLowerCase().includes(searchQuery.toLowerCase())
              )}
              columns={websiteTplColumns}
              enableSelection={false}
              onRowClick={(row) => {
                setEditingWebsiteTpl(row);
                setDraftScopeRules(scopeMap[`website-tpl:${row.id}`] || []);
                setWebsiteTplDrawerOpen(true);
              }}
              rowActions={(row) => [
                {
                  label: "Edit",
                  onClick: () => {
                    setEditingWebsiteTpl(row);
                    setDraftScopeRules(scopeMap[`website-tpl:${row.id}`] || []);
                    setWebsiteTplDrawerOpen(true);
                  },
                },
                {
                  label: "Delete",
                  isDanger: true,
                  onClick: () => {
                    updateWebsiteTemplates((prev) => prev.filter((t) => t.id !== row.id));
                    toast.success("Website template deleted");
                  },
                },
              ]}
            />
          )}

          {activeChannel === "whatsapp" && (
            <TableComponent<WhatsAppTemplateItem>
              data={waTemplates.filter(
                (t) =>
                  !searchQuery.trim() ||
                  t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  t.bodyText.toLowerCase().includes(searchQuery.toLowerCase())
              )}
              columns={waTplColumns}
              enableSelection={false}
              onRowClick={(row) => {
                setEditingWaTpl(row);
                setWaTplName(row.name);
                setWaTplCategory(row.category || "UTILITY");
                setWaTplBody(row.bodyText);
                setDraftScopeRules(scopeMap[`wa-tpl:${row.id}`] || []);
                setWaTplDrawerOpen(true);
              }}
              rowActions={(row) => [
                {
                  label: "Edit",
                  onClick: () => {
                    setEditingWaTpl(row);
                    setWaTplName(row.name);
                    setWaTplCategory(row.category || "UTILITY");
                    setWaTplBody(row.bodyText);
                    setDraftScopeRules(scopeMap[`wa-tpl:${row.id}`] || []);
                    setWaTplDrawerOpen(true);
                  },
                },
                {
                  label: "Delete",
                  isDanger: true,
                  onClick: () => {
                    const next = waTemplates.filter((t) => t.id !== row.id);
                    setWaTemplates(next);
                    localStorage.setItem("mantra_whatsapp_templates", JSON.stringify(next));
                    toast.success("WhatsApp template deleted");
                  },
                },
              ]}
            />
          )}

          {activeChannel === "sms" && (
            <TableComponent<SmsTemplate>
              data={smsTemplates.filter(
                (t) =>
                  !searchQuery.trim() ||
                  t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  t.bodyText.toLowerCase().includes(searchQuery.toLowerCase())
              )}
              columns={smsTplColumns}
              enableSelection={false}
              onRowClick={(row) => {
                setEditingSmsTpl(row);
                setDraftScopeRules(scopeMap[`sms-tpl:${row.id}`] || []);
                setSmsTplDrawerOpen(true);
              }}
              rowActions={(row) => [
                {
                  label: "Edit",
                  onClick: () => {
                    setEditingSmsTpl(row);
                    setDraftScopeRules(scopeMap[`sms-tpl:${row.id}`] || []);
                    setSmsTplDrawerOpen(true);
                  },
                },
                {
                  label: "Delete",
                  isDanger: true,
                  onClick: () => {
                    updateSmsTemplates((prev) => prev.filter((t) => t.id !== row.id));
                    toast.success("SMS template deleted");
                  },
                },
              ]}
            />
          )}

          {activeChannel === "email" && (
            <TableComponent<EmailTemplate>
              data={emailTemplates.filter(
                (t) =>
                  !searchQuery.trim() ||
                  t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  t.subject.toLowerCase().includes(searchQuery.toLowerCase())
              )}
              columns={emailTplColumns}
              enableSelection={false}
              onRowClick={(row) => {
                setEditingEmailTpl(row);
                setDraftScopeRules(scopeMap[`email-tpl:${row.id}`] || []);
                setEmailTplDrawerOpen(true);
              }}
              rowActions={(row) => [
                {
                  label: "Edit",
                  onClick: () => {
                    setEditingEmailTpl(row);
                    setDraftScopeRules(scopeMap[`email-tpl:${row.id}`] || []);
                    setEmailTplDrawerOpen(true);
                  },
                },
                {
                  label: "Delete",
                  isDanger: true,
                  onClick: () => {
                    updateEmailTemplates((prev) => prev.filter((t) => t.id !== row.id));
                    toast.success("Email template deleted");
                  },
                },
              ]}
            />
          )}

          {activeChannel === "companion" && (
            <TableComponent<CompanionTemplateItem>
              data={companionTemplates.filter(
                (t) =>
                  !searchQuery.trim() ||
                  t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  t.bodyText.toLowerCase().includes(searchQuery.toLowerCase())
              )}
              columns={companionTplColumns}
              enableSelection={false}
              onRowClick={(row) => {
                setEditingCompTpl(row);
                setCompTplName(row.name);
                setCompTplCategory(row.category);
                setCompTplTitle(row.title);
                setCompTplBody(row.bodyText);
                setDraftScopeRules(scopeMap[`companion-tpl:${row.id}`] || []);
                setCompTplDrawerOpen(true);
              }}
              rowActions={(row) => [
                {
                  label: "Edit",
                  onClick: () => {
                    setEditingCompTpl(row);
                    setCompTplName(row.name);
                    setCompTplCategory(row.category);
                    setCompTplTitle(row.title);
                    setCompTplBody(row.bodyText);
                    setDraftScopeRules(scopeMap[`companion-tpl:${row.id}`] || []);
                    setCompTplDrawerOpen(true);
                  },
                },
                {
                  label: "Delete",
                  isDanger: true,
                  onClick: () => {
                    const next = companionTemplates.filter((t) => t.id !== row.id);
                    setCompanionTemplates(next);
                    localStorage.setItem(COMPANION_TEMPLATES_KEY, JSON.stringify(next));
                    toast.success("Companion template deleted");
                  },
                },
              ]}
            />
          )}

          {activeChannel === "calls" && (
            <TableComponent<{ id: string; name: string }>
              data={[]}
              columns={[{ id: "name", header: "NAME", render: (r) => <span className="font-semibold text-fg text-xs">{r.name}</span> }]}
              enableSelection={false}
              emptyMessage="No call templates yet."
            />
          )}
        </>
      )}

      {/* ── Call Agent Drawer ── */}
      <CallAgentDrawer
        isOpen={callAgentDrawerOpen}
        onClose={() => {
          setCallAgentDrawerOpen(false);
          setEditingCallAgent(null);
        }}
        rule={editingCallAgent}
        onSave={(saved) => {
          saveCallAgent(saved);
          updateItemScope(`call-agent:${saved.id}`, draftScopeRules);
        }}
        onDelete={deleteCallAgent}
        isAdminMode={true}
        scopingRules={draftScopeRules}
        onScopingRulesChange={setDraftScopeRules}
      />

      {/* ── Channel Agent Drawers (with Admin Scope + Scoped Handoff Permissions) ── */}
      <WebsiteAgentDrawer
        isOpen={websiteAgentDrawerOpen}
        onClose={() => setWebsiteAgentDrawerOpen(false)}
        rule={editingWebsiteRule}
        onSave={(saved) => {
          saveWebsiteRule(saved);
          updateItemScope(`website-agent:${saved.id}`, draftScopeRules);
          setWebsiteAgentDrawerOpen(false);
        }}
        onDelete={deleteWebsiteRule}
        isAdminMode={true}
        scopingRules={draftScopeRules}
        onScopingRulesChange={setDraftScopeRules}
      />

      <WhatsAppAgentDrawer
        isOpen={waAgentDrawerOpen}
        onClose={() => setWaAgentDrawerOpen(false)}
        rule={editingWaRule}
        onSave={(saved) => {
          saveWhatsappRule(saved);
          updateItemScope(`wa-agent:${saved.id}`, draftScopeRules);
          setWaAgentDrawerOpen(false);
        }}
        onDelete={deleteWhatsappRule}
        isAdminMode={true}
        scopingRules={draftScopeRules}
        onScopingRulesChange={setDraftScopeRules}
      />

      <SmsAgentDrawer
        isOpen={smsAgentDrawerOpen}
        onClose={() => setSmsAgentDrawerOpen(false)}
        rule={editingSmsRule}
        onSave={(saved) => {
          if (editingSmsRule) {
            updateSmsRule(saved);
          } else {
            addSmsRule(saved);
          }
          updateItemScope(`sms-agent:${saved.id}`, draftScopeRules);
          setSmsAgentDrawerOpen(false);
        }}
        onDelete={deleteSmsRule}
        isAdminMode={true}
        scopingRules={draftScopeRules}
        onScopingRulesChange={setDraftScopeRules}
      />

      <EmailAgentDrawer
        isOpen={emailAgentDrawerOpen}
        onClose={() => {
          updateItemScope("email-agent:default", draftScopeRules);
          setEmailAgentDrawerOpen(false);
        }}
        isAdminMode={true}
        scopingRules={draftScopeRules}
        onScopingRulesChange={setDraftScopeRules}
      />

      {/* Companion Agent Drawer */}
      <DrawerShell
        isOpen={compAgentDrawerOpen}
        onClose={() => setCompAgentDrawerOpen(false)}
        title={editingCompAgent ? "Edit Companion Agent" : "New Companion Agent"}
        subtitle="Configure Companion app AI agent behavior, scoped handoff permissions, and admin scope."
        width="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              onClick={() => setCompAgentDrawerOpen(false)}
              className="px-4 py-2 rounded-lg border border-line text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!compName.trim()) {
                  toast.error("Agent name is required");
                  return;
                }
                const saved: CompanionAgentRule = {
                  id: editingCompAgent?.id || `comp-agent-${Date.now()}`,
                  name: compName.trim(),
                  triggerPrompt: compTrigger.trim(),
                  systemPrompt: compPrompt.trim(),
                  isActive: editingCompAgent?.isActive ?? true,
                  handoffEnabled: compHandoffEnabled,
                  handoffConditions: compHandoffConditions,
                  updatedAt: new Date().toISOString(),
                };
                const next = editingCompAgent
                  ? companionAgents.map((a) => (a.id === saved.id ? saved : a))
                  : [saved, ...companionAgents];
                setCompanionAgents(next);
                localStorage.setItem(COMPANION_AGENTS_KEY, JSON.stringify(next));
                updateItemScope(`companion-agent:${saved.id}`, draftScopeRules);
                setCompAgentDrawerOpen(false);
                toast.success("Companion agent saved");
              }}
              className="px-5 py-2 rounded-lg bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold cursor-pointer"
            >
              Save Agent
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">Agent Name *</label>
            <input
              type="text"
              value={compName}
              onChange={(e) => setCompName(e.target.value)}
              placeholder="e.g. Post-Visit Care Companion"
              className="w-full h-10 px-3 rounded-lg border border-line text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">Trigger Prompt</label>
            <textarea
              rows={2}
              value={compTrigger}
              onChange={(e) => setCompTrigger(e.target.value)}
              placeholder="When should this Companion agent activate?"
              className="w-full p-3 rounded-lg border border-line text-sm resize-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">System Instructions</label>
            <textarea
              rows={3}
              value={compPrompt}
              onChange={(e) => setCompPrompt(e.target.value)}
              placeholder="Instructions for how the Companion AI should respond..."
              className="w-full p-3 rounded-lg border border-line text-sm resize-none"
            />
          </div>

          <div className="border border-line rounded-lg bg-surface p-4">
            <HandoffConditionsSection
              handoffEnabled={compHandoffEnabled}
              onToggleHandoffEnabled={setCompHandoffEnabled}
              handoffConditions={compHandoffConditions}
              onChangeConditions={setCompHandoffConditions}
              handoffConditionsOpen={compHandoffOpen}
              onToggleConditionsOpen={setCompHandoffOpen}
              teamMembers={teamMembers}
              departments={departments}
              isAdminMode={true}
              scopingRules={draftScopeRules}
            />
          </div>

          <AdminScopeSection
            scopingRules={draftScopeRules}
            onScopingRulesChange={setDraftScopeRules}
          />
        </div>
      </DrawerShell>

      {/* ── Channel Template Drawers (with Admin Scope) ── */}
      <WebsiteTemplateDrawer
        isOpen={websiteTplDrawerOpen}
        onClose={() => setWebsiteTplDrawerOpen(false)}
        template={editingWebsiteTpl}
        channels={websiteChannels}
        onSave={(tpl) => {
          updateWebsiteTemplates((prev) =>
            editingWebsiteTpl ? prev.map((t) => (t.id === tpl.id ? tpl : t)) : [tpl, ...prev]
          );
          updateItemScope(`website-tpl:${tpl.id}`, draftScopeRules);
          setWebsiteTplDrawerOpen(false);
        }}
        isAdminMode={true}
        scopingRules={draftScopeRules}
        onScopingRulesChange={setDraftScopeRules}
      />

      <SmsTemplateDrawer
        isOpen={smsTplDrawerOpen}
        onClose={() => setSmsTplDrawerOpen(false)}
        template={editingSmsTpl}
        onSave={(tpl) => {
          updateSmsTemplates((prev) =>
            editingSmsTpl ? prev.map((t) => (t.id === tpl.id ? tpl : t)) : [tpl, ...prev]
          );
          updateItemScope(`sms-tpl:${tpl.id}`, draftScopeRules);
          setSmsTplDrawerOpen(false);
        }}
        isAdminMode={true}
        scopingRules={draftScopeRules}
        onScopingRulesChange={setDraftScopeRules}
      />

      <EmailTemplateDrawer
        isOpen={emailTplDrawerOpen}
        onClose={() => setEmailTplDrawerOpen(false)}
        template={editingEmailTpl}
        onSave={(tpl) => {
          updateEmailTemplates((prev) =>
            editingEmailTpl ? prev.map((t) => (t.id === tpl.id ? tpl : t)) : [tpl, ...prev]
          );
          updateItemScope(`email-tpl:${tpl.id}`, draftScopeRules);
          setEmailTplDrawerOpen(false);
        }}
        isAdminMode={true}
        scopingRules={draftScopeRules}
        onScopingRulesChange={setDraftScopeRules}
      />

      {/* WhatsApp Template Drawer */}
      <DrawerShell
        isOpen={waTplDrawerOpen}
        onClose={() => setWaTplDrawerOpen(false)}
        title={editingWaTpl ? "Edit WhatsApp Template" : "New WhatsApp Template"}
        subtitle="Create a scoped WhatsApp template for organizations."
        width="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              onClick={() => setWaTplDrawerOpen(false)}
              className="px-4 py-2 rounded-lg border border-line text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!waTplName.trim() || !waTplBody.trim()) {
                  toast.error("Template name and body are required");
                  return;
                }
                const saved: WhatsAppTemplateItem = {
                  id: editingWaTpl?.id || `wa-tpl-${Date.now()}`,
                  name: waTplName.trim(),
                  category: waTplCategory,
                  language: "en_US",
                  bodyText: waTplBody.trim(),
                  status: "APPROVED",
                };
                const next = editingWaTpl
                  ? waTemplates.map((t) => (t.id === saved.id ? saved : t))
                  : [saved, ...waTemplates];
                setWaTemplates(next);
                localStorage.setItem("mantra_whatsapp_templates", JSON.stringify(next));
                updateItemScope(`wa-tpl:${saved.id}`, draftScopeRules);
                setWaTplDrawerOpen(false);
                toast.success("WhatsApp template saved");
              }}
              className="px-5 py-2 rounded-lg bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold cursor-pointer"
            >
              Save Template
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">Template Name *</label>
            <input
              type="text"
              value={waTplName}
              onChange={(e) => setWaTplName(e.target.value)}
              placeholder="e.g. appointment_confirmation"
              className="w-full h-10 px-3 rounded-lg border border-line text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">Category</label>
            <select
              value={waTplCategory}
              onChange={(e) => setWaTplCategory(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-line text-sm bg-surface"
            >
              <option value="UTILITY">Utility</option>
              <option value="MARKETING">Marketing</option>
              <option value="AUTHENTICATION">Authentication</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">Message Body *</label>
            <textarea
              rows={4}
              value={waTplBody}
              onChange={(e) => setWaTplBody(e.target.value)}
              placeholder="Hi {{1}}, your appointment is confirmed for {{2}}."
              className="w-full p-3 rounded-lg border border-line text-sm resize-none"
            />
          </div>
          <AdminScopeSection
            scopingRules={draftScopeRules}
            onScopingRulesChange={setDraftScopeRules}
          />
        </div>
      </DrawerShell>

      {/* Companion Template Drawer */}
      <DrawerShell
        isOpen={compTplDrawerOpen}
        onClose={() => setCompTplDrawerOpen(false)}
        title={editingCompTpl ? "Edit Companion Template" : "New Companion Template"}
        subtitle="Create a scoped Companion app message or push notification template."
        width="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              onClick={() => setCompTplDrawerOpen(false)}
              className="px-4 py-2 rounded-lg border border-line text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!compTplName.trim() || !compTplBody.trim()) {
                  toast.error("Template name and message body are required");
                  return;
                }
                const saved: CompanionTemplateItem = {
                  id: editingCompTpl?.id || `comp-tpl-${Date.now()}`,
                  name: compTplName.trim(),
                  category: compTplCategory,
                  title: compTplTitle.trim() || compTplName.trim(),
                  bodyText: compTplBody.trim(),
                  updatedAt: new Date().toISOString(),
                };
                const next = editingCompTpl
                  ? companionTemplates.map((t) => (t.id === saved.id ? saved : t))
                  : [saved, ...companionTemplates];
                setCompanionTemplates(next);
                localStorage.setItem(COMPANION_TEMPLATES_KEY, JSON.stringify(next));
                updateItemScope(`companion-tpl:${saved.id}`, draftScopeRules);
                setCompTplDrawerOpen(false);
                toast.success("Companion template saved");
              }}
              className="px-5 py-2 rounded-lg bg-brand hover:bg-primary-800-alt text-fg-on-emphasis text-xs font-semibold cursor-pointer"
            >
              Save Template
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">Template Name *</label>
            <input
              type="text"
              value={compTplName}
              onChange={(e) => setCompTplName(e.target.value)}
              placeholder="e.g. Appointment Check-In Reminder"
              className="w-full h-10 px-3 rounded-lg border border-line text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">Category</label>
            <select
              value={compTplCategory}
              onChange={(e) => setCompTplCategory(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-line text-sm bg-surface"
            >
              <option value="Appointment">Appointment</option>
              <option value="Care Plan">Care Plan</option>
              <option value="Billing">Billing</option>
              <option value="General">General</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">Notification Title</label>
            <input
              type="text"
              value={compTplTitle}
              onChange={(e) => setCompTplTitle(e.target.value)}
              placeholder="e.g. Upcoming Visit Reminder"
              className="w-full h-10 px-3 rounded-lg border border-line text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg-secondary">Message Body *</label>
            <textarea
              rows={4}
              value={compTplBody}
              onChange={(e) => setCompTplBody(e.target.value)}
              placeholder="Hi {{client_name}}, your appointment starts in 30 minutes."
              className="w-full p-3 rounded-lg border border-line text-sm resize-none"
            />
          </div>
          <AdminScopeSection
            scopingRules={draftScopeRules}
            onScopingRulesChange={setDraftScopeRules}
          />
        </div>
      </DrawerShell>
      </div>
    </div>
  );
}
