import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CreditCard,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  GitBranch,
  Layers,
  Link2,
  MessageSquare,
  Mic,
  Phone,
  Receipt,
  Search,
  Settings,
  Shield,
  Sparkles,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";

export interface QuickJumpItem {
  id: string;
  label: string;
  category: "Workspace" | "Revenue & Insights" | "Customizations" | "Settings" | "Admin";
  path: string;
  keywords: string[];
  icon: React.ComponentType<{ className?: string }>;
}

export const QUICK_JUMP_ITEMS: QuickJumpItem[] = [
  // Workspace
  { id: "overview", label: "Overview", category: "Workspace", path: "/", keywords: ["home", "dashboard", "summary"], icon: BarChart3 },
  { id: "clients", label: "Contacts / Clients", category: "Workspace", path: "/clients", keywords: ["patients", "leads", "directory", "people"], icon: Users },
  { id: "call-logs", label: "Calls", category: "Workspace", path: "/call-logs", keywords: ["calls", "phone", "telephony", "recordings"], icon: Phone },
  { id: "chats", label: "Chats & Inbox", category: "Workspace", path: "/chats", keywords: ["messages", "conversations", "inbox"], icon: MessageSquare },
  { id: "chats-email", label: "Email (Chats → Email)", category: "Workspace", path: "/chats?channel=email", keywords: ["email", "mail", "inbox", "messages"], icon: MessageSquare },
  { id: "email-agent", label: "Email Agent", category: "Workspace", path: "/chats?channel=email&subMode=agent", keywords: ["ai email", "email agent", "automation"], icon: MessageSquare },
  { id: "chats-whatsapp", label: "WhatsApp (Chats → WhatsApp)", category: "Workspace", path: "/chats?channel=whatsapp", keywords: ["whatsapp", "wa", "messages"], icon: MessageSquare },
  { id: "chats-sms", label: "SMS (Chats → SMS)", category: "Workspace", path: "/chats?channel=sms", keywords: ["sms", "text", "messages"], icon: MessageSquare },
  { id: "chats-website", label: "Website Chat (Chats → Website)", category: "Workspace", path: "/chats?channel=website", keywords: ["website", "widget", "live chat"], icon: MessageSquare },
  { id: "chats-campaigns", label: "Chats → Campaigns", category: "Workspace", path: "/chats?tab=campaigns", keywords: ["campaigns", "broadcast", "bulk"], icon: MessageSquare },
  { id: "chats-templates", label: "Chats → Templates", category: "Workspace", path: "/chats?tab=templates", keywords: ["whatsapp templates", "message templates"], icon: MessageSquare },
  { id: "deals", label: "Process", category: "Workspace", path: "/deals", keywords: ["deals", "pipeline", "stages", "board"], icon: FolderKanban },
  { id: "tasks", label: "Tasks", category: "Workspace", path: "/tasks", keywords: ["todo", "checklist", "assignments"], icon: Activity },
  { id: "appointments", label: "Appointments", category: "Workspace", path: "/appointments", keywords: ["calendar", "booking", "schedule", "visits"], icon: Calendar },
  { id: "scribe", label: "AI Scribe", category: "Workspace", path: "/scribe", keywords: ["notes", "transcript", "clinical", "consultation"], icon: Sparkles },
  { id: "services", label: "Products & Services", category: "Workspace", path: "/services", keywords: ["catalog", "pricing", "treatments"], icon: Briefcase },

  // Revenue & Insights
  { id: "invoices", label: "Invoices", category: "Revenue & Insights", path: "/invoices", keywords: ["billing", "bills", "receivables"], icon: Receipt },
  { id: "claims", label: "Claims", category: "Revenue & Insights", path: "/claims", keywords: ["insurance", "rcm", "cms"], icon: FileText },
  { id: "payments", label: "Payments", category: "Revenue & Insights", path: "/payments", keywords: ["checkout", "cards", "payouts"], icon: CreditCard },
  { id: "transactions", label: "Transactions", category: "Revenue & Insights", path: "/transactions", keywords: ["ledger", "history", "refunds"], icon: Wallet },
  { id: "reports", label: "Reports", category: "Revenue & Insights", path: "/reports", keywords: ["analytics", "insights", "metrics"], icon: BarChart3 },

  // Customizations
  { id: "workflows", label: "Workflows", category: "Customizations", path: "/process", keywords: ["pipelines", "stages", "templates"], icon: GitBranch },
  { id: "automation", label: "Automation", category: "Customizations", path: "/automation", keywords: ["rules", "triggers", "flow builder"], icon: Zap },
  { id: "knowledge-base", label: "Knowledge Base", category: "Customizations", path: "/knowledge-base", keywords: ["kb", "docs", "articles", "faq"], icon: BookOpen },
  { id: "web-forms", label: "Web Forms", category: "Customizations", path: "/web-forms", keywords: ["forms", "intake", "builder"], icon: FileSpreadsheet },

  // Settings & Tabs
  { id: "settings-org", label: "Organization Settings", category: "Settings", path: "/settings/organization", keywords: ["company", "locations", "branch"], icon: Building2 },
  { id: "settings-team", label: "Team", category: "Settings", path: "/settings/team", keywords: ["members", "staff", "users", "departments", "roles"], icon: Users },
  { id: "settings-depts", label: "Team → Departments", category: "Settings", path: "/settings/team?tab=departments", keywords: ["department", "org chart", "groups"], icon: Layers },
  { id: "settings-perms", label: "Team → Permissions", category: "Settings", path: "/settings/team?tab=roles", keywords: ["roles", "access", "security", "documents"], icon: Shield },
  { id: "settings-users", label: "Team → Users", category: "Settings", path: "/settings/team?tab=users", keywords: ["invite", "members", "staff"], icon: Users },
  { id: "settings-billing", label: "Billing & Plan", category: "Settings", path: "/settings/billing", keywords: ["subscription", "credits", "plan"], icon: CreditCard },
  { id: "settings-reception", label: "AI Receptionist", category: "Settings", path: "/settings/reception", keywords: ["kiosk", "check-in", "avatar"], icon: Bot },
  { id: "settings-voices", label: "AI Voices / Models", category: "Settings", path: "/settings/voices", keywords: ["tts", "llm", "voice", "audio"], icon: Mic },
  { id: "settings-fields", label: "Sections / Fields", category: "Settings", path: "/settings/sections-fields", keywords: ["custom fields", "sections", "schema"], icon: Layers },
  { id: "settings-integrations", label: "Integrations", category: "Settings", path: "/settings/integrations", keywords: ["ehr", "cliniko", "webhooks", "sync"], icon: Link2 },
  { id: "settings-logs", label: "Audit Logs", category: "Settings", path: "/settings/logs", keywords: ["activity", "audit", "events"], icon: Activity },
  { id: "settings-notif", label: "Notifications", category: "Settings", path: "/settings/notifications", keywords: ["alerts", "email", "push"], icon: Bell },
  { id: "profile", label: "My Profile", category: "Settings", path: "/profile", keywords: ["account", "password", "user"], icon: Settings },

  // Admin
  { id: "admin-fields", label: "Admin: Custom Fields", category: "Admin", path: "/admin/custom-fields", keywords: ["admin", "fields", "layouts"], icon: Layers },
  { id: "admin-process", label: "Admin: Process Templates", category: "Admin", path: "/admin/process-templates", keywords: ["admin", "workflows", "templates"], icon: GitBranch },
  { id: "admin-auto", label: "Admin: Automations", category: "Admin", path: "/admin/automations", keywords: ["admin", "rules"], icon: Zap },
  { id: "admin-roles", label: "Admin: Roles & Permissions", category: "Admin", path: "/admin/roles-permissions", keywords: ["admin", "permissions"], icon: Shield },
  { id: "admin-telephony", label: "Admin: Telephony", category: "Admin", path: "/admin/integrations/telephony", keywords: ["admin", "numbers", "sip"], icon: Phone },
];

/** Shared scoring used by the inline search and the mobile search overlay. */
export function searchQuickJump(query: string): QuickJumpItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const score = (item: QuickJumpItem): number => {
    const lbl = item.label.toLowerCase();
    if (lbl === q) return 100;
    if (lbl.startsWith(q)) return 80;
    if (lbl.includes(q)) return 60;
    if (item.keywords.some((kw) => kw === q)) return 45;
    if (item.keywords.some((kw) => kw.startsWith(q))) return 35;
    if (item.keywords.some((kw) => kw.includes(q))) return 20;
    if (item.path.toLowerCase().includes(q)) return 10;
    if (item.category.toLowerCase().includes(q)) return 5;
    return 0;
  };
  return QUICK_JUMP_ITEMS.map((item) => ({ item, s: score(item) }))
    .filter((entry) => entry.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 10)
    .map((entry) => entry.item);
}

export default function TopBarGlobalSearch({ className = "" }: { className?: string }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchQuickJump(query), [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (item: QuickJumpItem) => {
    setIsOpen(false);
    setQuery("");
    inputRef.current?.blur();
    navigate(item.path);
  };

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`.trim()}>
      <div
        className={`app-search-pill flex items-center gap-2 h-8 w-44 sm:w-56 md:w-64 rounded-full border px-3 transition-all ${
          isOpen
            ? "bg-surface border-brand ring-2 ring-primary-500/15 shadow-xs"
            : "bg-surface-subtle/90 hover:bg-surface-muted/80 border-line/90"
        }`}
      >
        <Search className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => {
            if (query.trim().length > 0) setIsOpen(true);
          }}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            setIsOpen(val.trim().length > 0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((prev) =>
                results.length ? (prev - 1 + results.length) % results.length : 0
              );
            } else if (e.key === "Enter" && results[activeIndex]) {
              e.preventDefault();
              handleSelect(results[activeIndex]);
            } else if (e.key === "Escape") {
              setIsOpen(false);
              inputRef.current?.blur();
            }
          }}
          placeholder="Search pages, tabs..."
          className="w-full bg-transparent text-xs text-fg-soft placeholder:text-fg-subtle outline-none min-w-0"
          style={{ fontFamily: "Outfit, sans-serif" }}
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="text-fg-subtle hover:text-fg-secondary cursor-pointer shrink-0"
            aria-label="Clear search"
          >
            <X className="w-3 h-3" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-surface border border-line text-[10px] font-medium text-fg-subtle shrink-0">
            Ctrl K
          </kbd>
        )}
      </div>

      {/* Results Popover (only when user types a search query) */}
      {isOpen && query.trim().length > 0 && (
        <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-surface border border-line shadow-xl py-1.5 z-[120] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-1.5 border-b border-line-subtle flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle">
              {query.trim() ? "Matching Pages & Tabs" : "Quick Jump"}
            </span>
            <span className="text-[10px] text-fg-subtle">
              {results.length} {results.length === 1 ? "result" : "results"}
            </span>
          </div>

          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-fg-subtle">
              No matching pages or tabs for &ldquo;{query}&rdquo;
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto py-1">
              {results.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(item)}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                      isSelected ? "bg-primary-50/80 text-brand-fg" : "hover:bg-surface-subtle text-fg-secondary"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "bg-brand text-fg-on-emphasis"
                            : "bg-surface-muted text-fg-muted"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{item.label}</p>
                        <p className="text-[10px] text-fg-subtle truncate">{item.path}</p>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded-md bg-surface-muted text-fg-muted text-[10px] font-medium shrink-0">
                      {item.category}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
