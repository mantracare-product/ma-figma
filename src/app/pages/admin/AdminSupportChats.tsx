import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import {
  ArrowUp,
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import TableComponent, { TableColumn, TableRowAction } from "../../components/ui/TableComponent";
import DrawerShell from "../../components/ui/DrawerShell";
import SupportChatMessageBubble from "../../components/ai/SupportChatMessageBubble";
import { useAuth } from "../../context/AuthContext";
import {
  useSupportChats,
  useSupportChatTemplates,
  getAdminTeamMembers,
  type SupportChatState,
  type SupportChatTemplate,
} from "../../../lib/supportStore";

export default function AdminSupportChats() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const { chats, joinChat, sendMessage, resolveChat, handoffToAssistant } = useSupportChats();
  const { templates, addTemplate, updateTemplate, deleteTemplate } = useSupportChatTemplates();

  const [activeTab, setActiveTab] = useState<"inbox" | "templates">("inbox");
  const [searchQuery, setSearchQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<"All" | SupportChatState>("All");
  const [selectedChatId, setSelectedChatId] = useState<string | null>(
    searchParams.get("chatId")
  );
  const [replyText, setReplyText] = useState("");
  const [assignMenuOpen, setAssignMenuOpen] = useState(false);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<SupportChatTemplate | null>(null);
  const [tplTitle, setTplTitle] = useState("");
  const [tplCategory, setTplCategory] = useState("General");
  const [tplBody, setTplBody] = useState("");
  const assignMenuRef = useRef<HTMLDivElement>(null);
  const templatePickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (assignMenuRef.current && !assignMenuRef.current.contains(e.target as Node)) {
        setAssignMenuOpen(false);
      }
      if (templatePickerRef.current && !templatePickerRef.current.contains(e.target as Node)) {
        setTemplatePickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const adminTeam = useMemo(() => getAdminTeamMembers(), []);
  const currentUserId = user?.id || "usr-001";
  const currentUserName = user?.name || "Alexander Vance";
  const isSuperAdmin =
    !user?.role ||
    user.role.toLowerCase() === "superadmin" ||
    user.role.toLowerCase() === "systemadmin";

  // Match current admin to an adminTeam member ID if possible
  const matchedMember = adminTeam.find(
    (m) =>
      m.id === currentUserId ||
      (user?.email && m.email.toLowerCase() === user.email.toLowerCase()) ||
      m.name.toLowerCase() === currentUserName.toLowerCase()
  );
  const effectiveMemberId = matchedMember?.id || currentUserId;
  const effectiveMemberName = matchedMember?.name || currentUserName;

  // Admin users see chats for organizations where they are listed as Responsible, or where none are assigned; super admins see all
  const roleScopedChats = useMemo(() => {
    if (isSuperAdmin) return chats;
    return chats.filter(
      (c) =>
        c.responsibleMemberIds.length === 0 ||
        c.responsibleMemberIds.includes(effectiveMemberId) ||
        c.joinedMemberId === effectiveMemberId
    );
  }, [chats, isSuperAdmin, effectiveMemberId]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleScopedChats.filter((c) => {
      if (stateFilter !== "All" && c.state !== stateFilter) return false;
      if (!q) return true;
      const lastMsg = c.messages[c.messages.length - 1]?.text || "";
      return (
        c.organizationName.toLowerCase().includes(q) ||
        lastMsg.toLowerCase().includes(q)
      );
    });
  }, [roleScopedChats, stateFilter, searchQuery]);

  const selectedChat = useMemo(() => {
    if (selectedChatId) {
      const found = roleScopedChats.find((c) => c.id === selectedChatId);
      if (found) return found;
    }
    return filteredChats[0] || null;
  }, [selectedChatId, roleScopedChats, filteredChats]);

  // Team members sorted with Responsible members for the selected organization first
  const orderedAgents = useMemo(() => {
    const responsibleIds = selectedChat?.responsibleMemberIds || [];
    const responsible = adminTeam.filter((m) => responsibleIds.includes(m.id));
    const others = adminTeam.filter((m) => !responsibleIds.includes(m.id));
    return [...responsible.map((m) => ({ ...m, isResponsible: true })), ...others.map((m) => ({ ...m, isResponsible: false }))];
  }, [adminTeam, selectedChat?.responsibleMemberIds]);

  const handleAcceptChat = () => {
    if (!selectedChat || selectedChat.state === "Resolved") return;
    joinChat(selectedChat.id, effectiveMemberId, effectiveMemberName);
    toast.success(`Accepted chat for ${selectedChat.organizationName}`);
  };

  const handleAssignAgent = (memberId: string, memberName: string) => {
    if (!selectedChat || selectedChat.state === "Resolved") return;
    joinChat(selectedChat.id, memberId, memberName);
    setAssignMenuOpen(false);
    toast.success(`Assigned chat to ${memberName}`);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !selectedChat ||
      selectedChat.state === "Resolved" ||
      !selectedChat.joinedMemberId ||
      !replyText.trim()
    ) {
      return;
    }
    sendMessage(
      selectedChat.id,
      "team",
      selectedChat.joinedMemberName || effectiveMemberName,
      replyText,
      selectedChat.joinedMemberId
    );
    setReplyText("");
  };

  const handleResolve = () => {
    if (!selectedChat || selectedChat.state === "Resolved") return;
    resolveChat(selectedChat.id, effectiveMemberId, effectiveMemberName);
    toast.success(`Chat for ${selectedChat.organizationName} marked as Resolved`);
  };

  const handleHandoffToAssistant = () => {
    if (!selectedChat || selectedChat.state === "Resolved") return;
    handoffToAssistant(selectedChat.id);
    setAssignMenuOpen(false);
    toast.success(`Chat for ${selectedChat.organizationName} handed back to AI Assistant`);
  };

  const openNewTemplateDrawer = () => {
    setEditingTemplate(null);
    setTplTitle("");
    setTplCategory("General");
    setTplBody("");
    setTemplateDrawerOpen(true);
  };

  const openEditTemplateDrawer = (tpl: SupportChatTemplate) => {
    setEditingTemplate(tpl);
    setTplTitle(tpl.title);
    setTplCategory(tpl.category);
    setTplBody(tpl.body);
    setTemplateDrawerOpen(true);
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplTitle.trim() || !tplBody.trim()) return;
    if (editingTemplate) {
      updateTemplate(editingTemplate.id, {
        title: tplTitle,
        category: tplCategory,
        body: tplBody,
      });
      toast.success("Template updated");
    } else {
      addTemplate({
        title: tplTitle,
        category: tplCategory,
        body: tplBody,
      });
      toast.success("Template created");
    }
    setTemplateDrawerOpen(false);
  };

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q)
    );
  }, [templates, searchQuery]);

  const templateColumns: TableColumn<SupportChatTemplate>[] = [
    {
      id: "title",
      header: "Template Name",
      width: "22%",
      render: (t) => <span className="text-xs font-semibold text-slate-900">{t.title}</span>,
    },
    {
      id: "category",
      header: "Category",
      width: "140px",
      render: (t) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200/80">
          {t.category}
        </span>
      ),
    },
    {
      id: "body",
      header: "Message",
      width: "48%",
      render: (t) => (
        <span className="text-xs text-slate-600 truncate block max-w-[460px]">{t.body}</span>
      ),
    },
    {
      id: "updatedAt",
      header: "Updated",
      width: "130px",
      render: (t) => (
        <span className="text-xs text-gray-500 tabular-nums">
          {new Date(t.updatedAt).toLocaleDateString()}
        </span>
      ),
    },
  ];

  const templateRowActions: TableRowAction<SupportChatTemplate>[] = [
    {
      label: "Edit",
      icon: <Pencil className="w-3.5 h-3.5" />,
      onClick: (t) => openEditTemplateDrawer(t),
    },
    {
      label: "Delete",
      icon: <Trash2 className="w-3.5 h-3.5" />,
      isDanger: true,
      onClick: (t) => {
        deleteTemplate(t.id);
        toast.success("Template deleted");
      },
    },
  ];

  // Metrics calculations
  const resolvedChats = useMemo(
    () => roleScopedChats.filter((c) => c.state === "Resolved"),
    [roleScopedChats]
  );

  const metricsSummary = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = Date.now() - 7 * 86400000;

    let resolvedToday = 0;
    let resolved7d = 0;
    let totalDurationMs = 0;

    const byMember: Record<string, number> = {};
    const byOrg: Record<string, number> = {};

    resolvedChats.forEach((c) => {
      const resTs = new Date(c.resolvedAt || c.updatedAt).getTime();
      const createdTs = new Date(c.createdAt).getTime();
      if (resTs >= startOfToday) resolvedToday++;
      if (resTs >= sevenDaysAgo) resolved7d++;
      totalDurationMs += Math.max(0, resTs - createdTs);

      const memberName = c.resolvedByName || c.joinedMemberName || "Unassigned";
      byMember[memberName] = (byMember[memberName] || 0) + 1;

      byOrg[c.organizationName] = (byOrg[c.organizationName] || 0) + 1;
    });

    const avgMinutes =
      resolvedChats.length > 0
        ? Math.round(totalDurationMs / resolvedChats.length / 60000)
        : 0;

    return {
      total: resolvedChats.length,
      resolvedToday,
      resolved7d,
      avgTimeLabel: avgMinutes >= 60 ? `${(avgMinutes / 60).toFixed(1)}h` : `${avgMinutes}m`,
      byMember: Object.entries(byMember).sort((a, b) => b[1] - a[1]),
      byOrg: Object.entries(byOrg).sort((a, b) => b[1] - a[1]),
    };
  }, [resolvedChats]);

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <div className="min-h-screen bg-[#fafafa] pb-10">
      <div className="w-full px-6 pt-5 space-y-5">
        <PageHeader
          title="Support Chats"
          subtitle="Respond to live support requests from organizations and track resolution metrics."
        />

        {/* Support Chat Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-lg border border-[#E2E8F0] px-4 py-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Resolved
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {metricsSummary.total}
            </p>
          </div>
          <div className="bg-white rounded-lg border border-[#E2E8F0] px-4 py-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Resolved Today
            </p>
            <p className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
              {metricsSummary.resolvedToday}
            </p>
          </div>
          <div className="bg-white rounded-lg border border-[#E2E8F0] px-4 py-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Resolved Last 7 Days
            </p>
            <p className="text-2xl font-bold text-blue-600 mt-1 tabular-nums">
              {metricsSummary.resolved7d}
            </p>
          </div>
          <div className="bg-white rounded-lg border border-[#E2E8F0] px-4 py-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>Average Time to Resolve</span>
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {metricsSummary.avgTimeLabel}
            </p>
          </div>
        </div>

        <PageTopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={
            activeTab === "templates" ? "Search templates..." : "Search organizations..."
          }
          leftElement={
            <div className="flex items-center gap-3 flex-wrap">
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100/90 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setActiveTab("inbox")}
                  className={`px-4 py-1.5 rounded-full text-xs transition-all cursor-pointer ${
                    activeTab === "inbox"
                      ? "bg-white text-slate-900 font-semibold shadow-2xs ring-1 ring-slate-900/[0.04]"
                      : "text-slate-500 hover:text-slate-800 font-medium"
                  }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Inbox
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("templates")}
                  className={`px-4 py-1.5 rounded-full text-xs transition-all cursor-pointer ${
                    activeTab === "templates"
                      ? "bg-white text-slate-900 font-semibold shadow-2xs ring-1 ring-slate-900/[0.04]"
                      : "text-slate-500 hover:text-slate-800 font-medium"
                  }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Templates
                </button>
              </div>

              {activeTab === "inbox" && (
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 border border-slate-200/70">
                  {(["All", "Active", "Resolved"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStateFilter(st)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                        stateFilter === st
                          ? "bg-[#1E293B] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </div>
          }
          primaryAction={
            activeTab === "templates"
              ? {
                  label: "New Template",
                  icon: <Plus className="w-4 h-4" />,
                  onClick: openNewTemplateDrawer,
                }
              : undefined
          }
          onClearAllFilters={() => {
            setStateFilter("All");
            setSearchQuery("");
          }}
        />

        {activeTab === "templates" ? (
          <TableComponent<SupportChatTemplate>
            data={filteredTemplates}
            columns={templateColumns}
            getRowId={(t) => t.id}
            onRowClick={(t) => openEditTemplateDrawer(t)}
            rowActions={templateRowActions}
            enableSelection={false}
            defaultRowsPerPage={20}
            emptyMessage="No support reply templates yet."
            tableId="admin-support-chat-templates-table"
          />
        ) : (
        <div className="flex gap-5 sm:gap-6 h-[calc(100vh-230px)] min-h-[620px]">
            {/* ── Left Side Panel: Organizations List (Matches client Chats.tsx) ── */}
            <div className="w-[330px] sm:w-[360px] shrink-0 bg-white rounded-none border border-gray-200/90 shadow-xs flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
                {filteredChats.length === 0 ? (
                  <div className="py-16 text-center text-xs text-slate-400">
                    No support chats found.
                  </div>
                ) : (
                  filteredChats.map((chat) => {
                    const lastMsg = chat.messages[chat.messages.length - 1];
                    const isSelected = selectedChat?.id === chat.id;
                    return (
                      <div
                        key={chat.id}
                        onClick={() => setSelectedChatId(chat.id)}
                        className={`flex items-start gap-3 p-3.5 cursor-pointer hover:bg-[#F1F5F9] transition-all border-l-2 ${
                          isSelected
                            ? "bg-[#E8F0FE] border-l-[#1456f0]"
                            : "border-l-transparent bg-white"
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-lg font-bold flex items-center justify-center text-xs shrink-0 shadow-2xs ${
                            isSelected ? "bg-[#1E293B] text-white" : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {getInitials(chat.organizationName)}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <h4 className="text-sm font-semibold text-[#1E293B] truncate">
                              {chat.organizationName}
                            </h4>
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${
                                chat.state === "Active"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {chat.state}
                            </span>
                          </div>
                          <p className="text-[11px] font-medium truncate mb-0.5">
                            <span
                              className={
                                chat.joinedMemberName ? "text-slate-600" : "text-amber-600"
                              }
                            >
                              {chat.joinedMemberName
                                ? `Handled by ${chat.joinedMemberName}`
                                : "Unassigned"}
                            </span>
                          </p>
                          {lastMsg && (
                            <p className="text-xs text-[#64748b] truncate">{lastMsg.text}</p>
                          )}
                        </div>

                        <div className="flex flex-col items-end shrink-0 gap-1.5 pt-0.5">
                          <span className="text-[10px] text-[#94a3b8] font-mono tabular-nums leading-none">
                            {new Date(chat.updatedAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* ── Right Side Panel: Chat Window (Matches client Chats.tsx) ── */}
            <div className="flex-1 min-w-0 bg-white rounded-none border border-gray-200/90 shadow-xs flex flex-col overflow-hidden">
              {selectedChat ? (
                <>
                  <div className="px-5 py-3 bg-white border-b border-gray-200/80 flex items-center justify-between gap-3 flex-wrap shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#1E293B] text-white font-bold flex items-center justify-center text-xs shrink-0">
                        {getInitials(selectedChat.organizationName)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {selectedChat.organizationName}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          {selectedChat.joinedMemberName
                            ? `Handled by ${selectedChat.joinedMemberName}`
                            : "Unassigned"}
                        </p>
                      </div>
                    </div>

                    {selectedChat.state === "Active" ? (
                      <div className="flex items-center gap-2 shrink-0">
                        {!selectedChat.joinedMemberId ? (
                          <>
                            <button
                              type="button"
                              onClick={handleAcceptChat}
                              className="px-3.5 py-1.5 rounded-lg bg-[#1456f0] hover:bg-[#1046c8] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Accept Chat</span>
                            </button>

                            <div className="relative" ref={assignMenuRef}>
                              <button
                                type="button"
                                onClick={() => setAssignMenuOpen((o) => !o)}
                                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>Assign to Agent</span>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                              </button>

                              {assignMenuOpen && (
                                <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-lg border border-slate-200 shadow-xl py-1.5 z-30">
                                  {orderedAgents.map((member) => (
                                    <button
                                      key={member.id}
                                      type="button"
                                      onClick={() => handleAssignAgent(member.id, member.name)}
                                      className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between gap-2 text-xs text-slate-800 cursor-pointer"
                                    >
                                      <span className="font-medium truncate">{member.name}</span>
                                      {member.isResponsible && (
                                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1456f0] text-[10px] font-semibold shrink-0">
                                          Responsible
                                        </span>
                                      )}
                                    </button>
                                  ))}
                                  <div className="my-1 border-t border-slate-100" />
                                  <button
                                    type="button"
                                    onClick={handleHandoffToAssistant}
                                    className="w-full text-left px-3 py-2 hover:bg-blue-50/60 flex items-center gap-2 text-xs font-semibold text-[#1456f0] cursor-pointer"
                                  >
                                    <Bot className="w-3.5 h-3.5 shrink-0" />
                                    <span>Assign back to Assistant</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="relative" ref={assignMenuRef}>
                              <button
                                type="button"
                                onClick={() => setAssignMenuOpen((o) => !o)}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                              >
                                <span>Reassign</span>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                              </button>

                              {assignMenuOpen && (
                                <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-lg border border-slate-200 shadow-xl py-1.5 z-30">
                                  {orderedAgents.map((member) => (
                                    <button
                                      key={member.id}
                                      type="button"
                                      onClick={() => handleAssignAgent(member.id, member.name)}
                                      disabled={member.id === selectedChat.joinedMemberId}
                                      className="w-full text-left px-3 py-2 hover:bg-slate-50 disabled:opacity-45 flex items-center justify-between gap-2 text-xs text-slate-800 cursor-pointer"
                                    >
                                      <span className="font-medium truncate">{member.name}</span>
                                      {member.isResponsible && (
                                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1456f0] text-[10px] font-semibold shrink-0">
                                          Responsible
                                        </span>
                                      )}
                                    </button>
                                  ))}
                                  <div className="my-1 border-t border-slate-100" />
                                  <button
                                    type="button"
                                    onClick={handleHandoffToAssistant}
                                    className="w-full text-left px-3 py-2 hover:bg-blue-50/60 flex items-center gap-2 text-xs font-semibold text-[#1456f0] cursor-pointer"
                                  >
                                    <Bot className="w-3.5 h-3.5 shrink-0" />
                                    <span>Assign back to Assistant</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={handleResolve}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Resolve Chat</span>
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold">
                        Resolved by {selectedChat.resolvedByName || "Team"}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-[#F4F5F7]">
                    {selectedChat.messages.map((m) => (
                      <SupportChatMessageBubble
                        key={m.id}
                        text={m.text}
                        timestamp={new Date(m.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        isSystem={m.senderType === "system"}
                        isOutgoing={m.senderType === "team"}
                        senderLabel={m.senderType === "team" ? m.senderName : undefined}
                      />
                    ))}
                  </div>

                  {selectedChat.state === "Active" && (
                    <div className="px-4 py-3 bg-white border-t border-gray-200/80 shrink-0 relative">
                      <form
                        onSubmit={handleSendReply}
                        className={`bg-slate-50 rounded-lg border border-slate-200 px-3 py-1.5 flex items-center gap-2 ${
                          !selectedChat.joinedMemberId ? "opacity-60" : ""
                        }`}
                      >
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          disabled={!selectedChat.joinedMemberId}
                          placeholder={
                            selectedChat.joinedMemberId
                              ? `Reply as ${selectedChat.joinedMemberName || effectiveMemberName}...`
                              : "Accept or assign this chat to reply..."
                          }
                          className="flex-1 bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none py-1.5 px-1 disabled:cursor-not-allowed"
                        />

                        {selectedChat.joinedMemberId && (
                          <div className="relative" ref={templatePickerRef}>
                            <button
                              type="button"
                              onClick={() => setTemplatePickerOpen((o) => !o)}
                              className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                              title="Insert a reply template"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Use template</span>
                            </button>

                            {templatePickerOpen && (
                              <div className="absolute right-0 bottom-11 w-72 bg-white rounded-lg border border-slate-200 shadow-xl py-1.5 z-30 max-h-64 overflow-y-auto">
                                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Reply Templates
                                </p>
                                {templates.length === 0 ? (
                                  <p className="px-3 py-3 text-xs text-slate-400">
                                    No templates yet. Add one in the Templates tab.
                                  </p>
                                ) : (
                                  templates.map((tpl) => (
                                    <button
                                      key={tpl.id}
                                      type="button"
                                      onClick={() => {
                                        setReplyText((prev) =>
                                          prev.trim() ? `${prev} ${tpl.body}` : tpl.body
                                        );
                                        setTemplatePickerOpen(false);
                                      }}
                                      className="w-full text-left px-3 py-2 hover:bg-slate-50 border-t border-slate-100 first:border-t-0 space-y-0.5 cursor-pointer"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-slate-900 truncate">
                                          {tpl.title}
                                        </span>
                                        <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                                          {tpl.category}
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-slate-500 line-clamp-2">
                                        {tpl.body}
                                      </p>
                                    </button>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={!selectedChat.joinedMemberId || !replyText.trim()}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                            selectedChat.joinedMemberId && replyText.trim()
                              ? "bg-[#1456f0] hover:bg-[#1046c8] text-white shadow-xs"
                              : "bg-slate-200 text-slate-400 cursor-not-allowed"
                          }`}
                          title="Send reply"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8">
                  <MessageSquare className="w-8 h-8 mb-2 opacity-60" />
                  <p className="text-xs font-medium">Select a support chat to view messages</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Support Chat Template Drawer */}
      <DrawerShell
        isOpen={templateDrawerOpen}
        onClose={() => setTemplateDrawerOpen(false)}
        title={editingTemplate ? "Edit Reply Template" : "New Reply Template"}
        subtitle="Create reusable message templates for support agents in Support Chats."
        icon={<FileText className="w-4 h-4 text-[#1456f0]" />}
        width="max-w-lg"
      >
        <form onSubmit={handleSaveTemplate} className="space-y-4">
          <div className="bg-white rounded-lg border border-[#E2E8F0] p-4 space-y-3.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Template Name *
              </label>
              <input
                type="text"
                required
                value={tplTitle}
                onChange={(e) => setTplTitle(e.target.value)}
                placeholder="e.g., Greeting & Triage"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Category
              </label>
              <input
                type="text"
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
                placeholder="e.g., Greeting, Troubleshooting, Closing"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Message *
              </label>
              <textarea
                required
                rows={5}
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                placeholder="Write the template reply message..."
                className="w-full p-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0] resize-y"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setTemplateDrawerOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!tplTitle.trim() || !tplBody.trim()}
              className="px-4 py-2 rounded-lg bg-[#1456f0] hover:bg-[#1046c8] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
            >
              {editingTemplate ? "Save Changes" : "Create Template"}
            </button>
          </div>
        </form>
      </DrawerShell>
    </div>
  );
}
