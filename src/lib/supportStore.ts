import { useState, useEffect, useCallback } from "react";
import { addNotification } from "./notificationsStore";

export type SupportTicketType = "Feature Request" | "Complaint" | "Enquiry";
export type SupportTicketStatus = "Open" | "In Progress" | "Resolved";

export interface SupportTicketReply {
  id: string;
  senderType: "team" | "user";
  senderId?: string;
  senderName: string;
  message: string;
  createdAt: string;
}

export interface SupportTicketResolutionFeedback {
  decision: "resolved" | "not_resolved";
  note?: string;
  respondedAt: string;
}

export interface SupportTicket {
  id: string;
  ticketCode: string;
  subject: string;
  type: SupportTicketType;
  body: string;
  organizationId: string;
  organizationName: string;
  raisedById: string;
  raisedByName: string;
  raisedByEmail?: string;
  status: SupportTicketStatus;
  replies?: SupportTicketReply[];
  awaitingUserConfirmation?: boolean;
  resolutionFeedback?: SupportTicketResolutionFeedback;
  createdAt: string;
  updatedAt: string;
}

export type SupportChatState = "Active" | "Resolved";

export interface SupportChatMessage {
  id: string;
  senderType: "user" | "team" | "system";
  senderId?: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface SupportChat {
  id: string;
  organizationId: string;
  organizationName: string;
  userId: string;
  userName: string;
  userEmail?: string;
  responsibleMemberIds: string[];
  joinedMemberId?: string;
  joinedMemberName?: string;
  state: SupportChatState;
  messages: SupportChatMessage[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  resolvedById?: string;
  resolvedByName?: string;
}

export interface AdminTeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "Active" | "Suspended" | "Invited";
  avatarColor?: string;
}

const DEFAULT_ADMIN_TEAM: AdminTeamMember[] = [
  { id: "usr-001", name: "Alexander Vance", email: "alexander.v@mantra.care", role: "SystemAdmin", status: "Active", avatarColor: "bg-primary-600" },
  { id: "usr-002", name: "Elena Rostova", email: "elena.r@mantra.care", role: "Admin", status: "Active", avatarColor: "bg-accent-purple-600" },
  { id: "usr-003", name: "Marcus Holloway", email: "marcus.h@mantra.care", role: "BillingAdmin", status: "Active", avatarColor: "bg-success-600" },
  { id: "usr-004", name: "Claire Underwood", email: "claire.u@mantra.care", role: "SupportSpecialist", status: "Active", avatarColor: "bg-warning-600" },
  { id: "usr-006", name: "Sophia Martinez", email: "sophia.m@mantra.care", role: "SupportSpecialist", status: "Active", avatarColor: "bg-accent-indigo-600" },
];

export function getAdminTeamMembers(): AdminTeamMember[] {
  if (typeof window === "undefined") return DEFAULT_ADMIN_TEAM;
  try {
    const raw = localStorage.getItem("mantra_admin_users");
    if (!raw) return DEFAULT_ADMIN_TEAM;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((u: AdminTeamMember) => u.status !== "Suspended");
    }
    return DEFAULT_ADMIN_TEAM;
  } catch {
    return DEFAULT_ADMIN_TEAM;
  }
}

export function getOrganizationResponsibleIds(orgId?: string, orgName?: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("mantra_organizations_store");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const match = parsed.find(
      (o: any) =>
        (orgId && o.id === orgId) ||
        (orgName && o.name && o.name.toLowerCase() === orgName.toLowerCase())
    );
    return Array.isArray(match?.responsibleMemberIds) ? match.responsibleMemberIds : [];
  } catch {
    return [];
  }
}

export function getOrganizationResponsibleMembers(orgId?: string, orgName?: string): AdminTeamMember[] {
  const ids = getOrganizationResponsibleIds(orgId, orgName);
  if (ids.length === 0) return [];
  const team = getAdminTeamMembers();
  return team.filter((m) => ids.includes(m.id));
}

const TICKETS_KEY = "mantra_support_tickets_v1";
const TICKETS_EVENT = "mantra-support-tickets-updated";

const CHATS_KEY = "mantra_support_chats_v1";
const CHATS_EVENT = "mantra-support-chats-updated";

const DEFAULT_TICKETS: SupportTicket[] = [
  {
    id: "tkt-seed-1",
    ticketCode: "TKT-1001",
    subject: "Add custom intake fields to AI Scribe summary",
    type: "Feature Request",
    body: "We would like to include custom patient intake fields automatically inside the AI Scribe SOAP note export.",
    organizationId: "demo",
    organizationName: "Mantra Care",
    raisedById: "user-1",
    raisedByName: "Contact",
    raisedByEmail: "contact@mantracare.org",
    status: "In Progress",
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: "tkt-seed-2",
    ticketCode: "TKT-1002",
    subject: "WhatsApp template approval status question",
    type: "Enquiry",
    body: "How long does it typically take for a new appointment reminder template to be approved?",
    organizationId: "org-2",
    organizationName: "Apex Wellness Clinic",
    raisedById: "usr-apex-1",
    raisedByName: "Dr. Sarah Jenkins",
    raisedByEmail: "sarah@apexwellness.com",
    status: "Open",
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
];

const DEFAULT_CHATS: SupportChat[] = [
  {
    id: "schat-seed-1",
    organizationId: "org-2",
    organizationName: "Apex Wellness Clinic",
    userId: "usr-apex-1",
    userName: "Dr. Sarah Jenkins",
    userEmail: "sarah@apexwellness.com",
    responsibleMemberIds: ["usr-001", "usr-004"],
    joinedMemberId: "usr-004",
    joinedMemberName: "Claire Underwood",
    state: "Resolved",
    messages: [
      {
        id: "m-1",
        senderType: "user",
        senderId: "usr-apex-1",
        senderName: "Dr. Sarah Jenkins",
        text: "Can you help me configure call forwarding for our weekend number?",
        timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      {
        id: "m-2",
        senderType: "system",
        senderName: "System",
        text: "Claire Underwood has joined the chat",
        timestamp: new Date(Date.now() - 86400000 * 3 + 120000).toISOString(),
      },
      {
        id: "m-3",
        senderType: "team",
        senderId: "usr-004",
        senderName: "Claire Underwood",
        text: "Hi Dr. Jenkins, I have enabled weekend call forwarding under Settings > Telephony for your clinic.",
        timestamp: new Date(Date.now() - 86400000 * 3 + 300000).toISOString(),
      },
      {
        id: "m-4",
        senderType: "system",
        senderName: "System",
        text: "This chat has been resolved",
        timestamp: new Date(Date.now() - 86400000 * 3 + 420000).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 3 + 420000).toISOString(),
    resolvedAt: new Date(Date.now() - 86400000 * 3 + 420000).toISOString(),
    resolvedById: "usr-004",
    resolvedByName: "Claire Underwood",
  },
];

export function getStoredSupportTickets(): SupportTicket[] {
  if (typeof window === "undefined") return DEFAULT_TICKETS;
  try {
    const raw = localStorage.getItem(TICKETS_KEY);
    if (!raw) {
      localStorage.setItem(TICKETS_KEY, JSON.stringify(DEFAULT_TICKETS));
      return DEFAULT_TICKETS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_TICKETS;
  } catch {
    return DEFAULT_TICKETS;
  }
}

export function saveStoredSupportTickets(tickets: SupportTicket[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TICKETS_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new CustomEvent(TICKETS_EVENT));
  } catch {
    // ignore
  }
}

export function createSupportTicket(input: {
  subject: string;
  type: SupportTicketType;
  body: string;
  organizationId: string;
  organizationName: string;
  raisedById: string;
  raisedByName: string;
  raisedByEmail?: string;
}): SupportTicket {
  const existing = getStoredSupportTickets();
  const nextNum = 1001 + existing.length;
  const now = new Date().toISOString();
  const ticket: SupportTicket = {
    id: `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ticketCode: `TKT-${nextNum}`,
    subject: input.subject.trim(),
    type: input.type,
    body: input.body.trim(),
    organizationId: input.organizationId,
    organizationName: input.organizationName,
    raisedById: input.raisedById,
    raisedByName: input.raisedByName,
    raisedByEmail: input.raisedByEmail,
    status: "Open",
    createdAt: now,
    updatedAt: now,
  };
  saveStoredSupportTickets([ticket, ...existing]);
  return ticket;
}

export function updateSupportTicketStatus(ticketId: string, status: SupportTicketStatus): void {
  const existing = getStoredSupportTickets();
  const next = existing.map((t) =>
    t.id === ticketId ? { ...t, status, updatedAt: new Date().toISOString() } : t
  );
  saveStoredSupportTickets(next);
}

export function addSupportTicketReply(
  ticketId: string,
  input: {
    senderType: "team" | "user";
    senderId?: string;
    senderName: string;
    message: string;
  }
): void {
  const trimmed = input.message.trim();
  if (!trimmed) return;
  const existing = getStoredSupportTickets();
  const now = new Date().toISOString();
  const reply: SupportTicketReply = {
    id: `treply-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    senderType: input.senderType,
    senderId: input.senderId,
    senderName: input.senderName,
    message: trimmed,
    createdAt: now,
  };
  const next = existing.map((t) => {
    if (t.id !== ticketId) return t;
    return {
      ...t,
      replies: [...(t.replies || []), reply],
      awaitingUserConfirmation:
        input.senderType === "team" ? true : t.awaitingUserConfirmation,
      updatedAt: now,
    };
  });
  saveStoredSupportTickets(next);
}

export function respondToTicketResolution(
  ticketId: string,
  decision: "resolved" | "not_resolved",
  userName: string,
  note?: string,
  userId?: string
): void {
  const existing = getStoredSupportTickets();
  const now = new Date().toISOString();
  const next = existing.map((t) => {
    if (t.id !== ticketId) return t;
    if (decision === "resolved") {
      return {
        ...t,
        status: "Resolved" as const,
        awaitingUserConfirmation: false,
        resolutionFeedback: {
          decision: "resolved" as const,
          respondedAt: now,
        },
        updatedAt: now,
      };
    }

    const trimmedNote = note?.trim();
    const extraReply: SupportTicketReply[] = trimmedNote
      ? [
          {
            id: `treply-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            senderType: "user",
            senderId: userId,
            senderName: userName,
            message: trimmedNote,
            createdAt: now,
          },
        ]
      : [];

    return {
      ...t,
      status: t.status === "In Progress" ? ("In Progress" as const) : ("Open" as const),
      awaitingUserConfirmation: false,
      replies: [...(t.replies || []), ...extraReply],
      resolutionFeedback: {
        decision: "not_resolved" as const,
        note: trimmedNote || undefined,
        respondedAt: now,
      },
      updatedAt: now,
    };
  });
  saveStoredSupportTickets(next);
}

export function useSupportTickets() {
  const [tickets, setTickets] = useState<SupportTicket[]>(() => getStoredSupportTickets());

  useEffect(() => {
    const sync = () => setTickets(getStoredSupportTickets());
    window.addEventListener(TICKETS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(TICKETS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const addTicket = useCallback(createSupportTicket, []);
  const setStatus = useCallback(updateSupportTicketStatus, []);
  const addReply = useCallback(addSupportTicketReply, []);
  const respondResolution = useCallback(respondToTicketResolution, []);

  return { tickets, addTicket, setStatus, addReply, respondResolution };
}

export function getStoredSupportChats(): SupportChat[] {
  if (typeof window === "undefined") return DEFAULT_CHATS;
  try {
    const raw = localStorage.getItem(CHATS_KEY);
    if (!raw) {
      localStorage.setItem(CHATS_KEY, JSON.stringify(DEFAULT_CHATS));
      return DEFAULT_CHATS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_CHATS;
  } catch {
    return DEFAULT_CHATS;
  }
}

export function saveStoredSupportChats(chats: SupportChat[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CHATS_KEY, JSON.stringify(chats));
    window.dispatchEvent(new CustomEvent(CHATS_EVENT));
  } catch {
    // ignore
  }
}

export function createSupportChat(input: {
  organizationId: string;
  organizationName: string;
  userId: string;
  userName: string;
  userEmail?: string;
  initialMessage: string;
  contextMessages?: Array<{
    senderType: "user" | "team" | "system";
    senderName: string;
    text: string;
  }>;
  responsibleMemberIds: string[];
}): SupportChat {
  const now = new Date().toISOString();
  const baseTs = Date.now();
  const seededMessages: SupportChatMessage[] = [
    ...(input.contextMessages || []).map((m, idx) => ({
      id: `msg-ctx-${baseTs}-${idx}`,
      senderType: m.senderType,
      senderId: m.senderType === "user" ? input.userId : undefined,
      senderName: m.senderName,
      text: m.text,
      timestamp: new Date(baseTs - ((input.contextMessages?.length || 0) - idx) * 1000).toISOString(),
    })),
    {
      id: `msg-${baseTs}`,
      senderType: "user",
      senderId: input.userId,
      senderName: input.userName,
      text: input.initialMessage,
      timestamp: now,
    },
  ];

  const chat: SupportChat = {
    id: `schat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    organizationId: input.organizationId,
    organizationName: input.organizationName,
    userId: input.userId,
    userName: input.userName,
    userEmail: input.userEmail,
    responsibleMemberIds: input.responsibleMemberIds,
    state: "Active",
    messages: seededMessages,
    createdAt: now,
    updatedAt: now,
  };

  const existing = getStoredSupportChats();
  saveStoredSupportChats([chat, ...existing]);

  // Notify responsible team members
  const team = getAdminTeamMembers();
  const assignedNames = team
    .filter((m) => input.responsibleMemberIds.includes(m.id))
    .map((m) => m.name);

  if (assignedNames.length > 0) {
    addNotification({
      type: "chat",
      title: `Live Support Request — ${input.organizationName}`,
      message: `${input.userName} requested to connect with a team member (${assignedNames.join(", ")}).`,
      link: `/admin/support/chats?chatId=${chat.id}`,
      module: "chats",
      meta: {
        conversationId: chat.id,
        senderName: input.userName,
        module: "chats",
      },
    });
  }

  return chat;
}

export function joinSupportChat(chatId: string, memberId: string, memberName: string): void {
  const existing = getStoredSupportChats();
  const now = new Date().toISOString();
  const next = existing.map((c) => {
    if (c.id !== chatId) return c;
    if (c.joinedMemberId === memberId && c.joinedMemberName === memberName) return c;
    const sysMsg: SupportChatMessage = {
      id: `sys-${Date.now()}`,
      senderType: "system",
      senderName: "System",
      text: `${memberName} has joined the chat`,
      timestamp: now,
    };
    return {
      ...c,
      joinedMemberId: memberId,
      joinedMemberName: memberName,
      messages: [...c.messages, sysMsg],
      updatedAt: now,
    };
  });
  saveStoredSupportChats(next);
}

export function sendSupportChatMessage(
  chatId: string,
  senderType: "user" | "team",
  senderName: string,
  text: string,
  senderId?: string
): void {
  const trimmed = text.trim();
  if (!trimmed) return;
  const existing = getStoredSupportChats();
  const now = new Date().toISOString();
  const next = existing.map((c) => {
    if (c.id !== chatId || c.state === "Resolved") return c;
    const msg: SupportChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      senderType,
      senderId,
      senderName,
      text: trimmed,
      timestamp: now,
    };
    return {
      ...c,
      messages: [...c.messages, msg],
      updatedAt: now,
    };
  });
  saveStoredSupportChats(next);
}

export function resolveSupportChat(chatId: string, memberId: string, memberName: string): void {
  const existing = getStoredSupportChats();
  const now = new Date().toISOString();
  const next = existing.map((c) => {
    if (c.id !== chatId || c.state === "Resolved") return c;
    const sysMsg: SupportChatMessage = {
      id: `sys-res-${Date.now()}`,
      senderType: "system",
      senderName: "System",
      text: "This chat has been resolved",
      timestamp: now,
    };
    return {
      ...c,
      state: "Resolved" as const,
      messages: [...c.messages, sysMsg],
      resolvedAt: now,
      resolvedById: memberId,
      resolvedByName: memberName,
      updatedAt: now,
    };
  });
  saveStoredSupportChats(next);
}

export function handoffSupportChatToAssistant(chatId: string): void {
  const existing = getStoredSupportChats();
  const now = new Date().toISOString();
  const next = existing.map((c) => {
    if (c.id !== chatId || c.state === "Resolved") return c;
    const sysMsg: SupportChatMessage = {
      id: `sys-ai-${Date.now()}`,
      senderType: "system",
      senderName: "System",
      text: "Chat handed back to the AI Assistant",
      timestamp: now,
    };
    return {
      ...c,
      state: "Resolved" as const,
      messages: [...c.messages, sysMsg],
      resolvedAt: now,
      resolvedById: "assistant",
      resolvedByName: "AI Assistant",
      updatedAt: now,
    };
  });
  saveStoredSupportChats(next);
}

export function useSupportChats() {
  const [chats, setChats] = useState<SupportChat[]>(() => getStoredSupportChats());

  useEffect(() => {
    const sync = () => setChats(getStoredSupportChats());
    window.addEventListener(CHATS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHATS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const startChat = useCallback(createSupportChat, []);
  const joinChat = useCallback(joinSupportChat, []);
  const sendMessage = useCallback(sendSupportChatMessage, []);
  const resolveChat = useCallback(resolveSupportChat, []);
  const handoffToAssistant = useCallback(handoffSupportChatToAssistant, []);

  return { chats, startChat, joinChat, sendMessage, resolveChat, handoffToAssistant };
}

/* ── Support Chat Templates ── */

export interface SupportChatTemplate {
  id: string;
  title: string;
  category: string;
  body: string;
  updatedAt: string;
}

const TEMPLATES_KEY = "mantra_support_chat_templates_v1";
const TEMPLATES_EVENT = "mantra-support-chat-templates-updated";

const DEFAULT_CHAT_TEMPLATES: SupportChatTemplate[] = [
  {
    id: "tpl-sup-1",
    title: "Greeting & Triage",
    category: "Greeting",
    body: "Hello! Thank you for reaching out to MantraAssist Support. I'm reviewing your request now and will help get this sorted for you shortly.",
    updatedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: "tpl-sup-2",
    title: "Request More Details",
    category: "Troubleshooting",
    body: "Could you share a screenshot or the exact steps you took before seeing this issue? That will help us pinpoint the cause right away.",
    updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: "tpl-sup-3",
    title: "Escalated to Engineering",
    category: "Update",
    body: "I have escalated this to our engineering team for deeper investigation. We will update you here as soon as we have an update.",
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: "tpl-sup-4",
    title: "Issue Fixed — Confirm",
    category: "Closing",
    body: "We have applied the fix on our end. Could you please refresh and confirm if everything is working smoothly now?",
    updatedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
];

export function getStoredSupportChatTemplates(): SupportChatTemplate[] {
  if (typeof window === "undefined") return DEFAULT_CHAT_TEMPLATES;
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) {
      localStorage.setItem(TEMPLATES_KEY, JSON.stringify(DEFAULT_CHAT_TEMPLATES));
      return DEFAULT_CHAT_TEMPLATES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_CHAT_TEMPLATES;
  } catch {
    return DEFAULT_CHAT_TEMPLATES;
  }
}

export function saveStoredSupportChatTemplates(templates: SupportChatTemplate[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
    window.dispatchEvent(new CustomEvent(TEMPLATES_EVENT));
  } catch {
    // ignore
  }
}

export function useSupportChatTemplates() {
  const [templates, setTemplates] = useState<SupportChatTemplate[]>(() =>
    getStoredSupportChatTemplates()
  );

  useEffect(() => {
    const sync = () => setTemplates(getStoredSupportChatTemplates());
    window.addEventListener(TEMPLATES_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(TEMPLATES_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const addTemplate = useCallback(
    (input: { title: string; category: string; body: string }) => {
      const now = new Date().toISOString();
      const created: SupportChatTemplate = {
        id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: input.title.trim(),
        category: input.category.trim() || "General",
        body: input.body.trim(),
        updatedAt: now,
      };
      saveStoredSupportChatTemplates([created, ...getStoredSupportChatTemplates()]);
      return created;
    },
    []
  );

  const updateTemplate = useCallback(
    (id: string, input: { title: string; category: string; body: string }) => {
      const now = new Date().toISOString();
      const next = getStoredSupportChatTemplates().map((t) =>
        t.id === id
          ? {
              ...t,
              title: input.title.trim(),
              category: input.category.trim() || "General",
              body: input.body.trim(),
              updatedAt: now,
            }
          : t
      );
      saveStoredSupportChatTemplates(next);
    },
    []
  );

  const deleteTemplate = useCallback((id: string) => {
    const next = getStoredSupportChatTemplates().filter((t) => t.id !== id);
    saveStoredSupportChatTemplates(next);
  }, []);

  return { templates, addTemplate, updateTemplate, deleteTemplate };
}
