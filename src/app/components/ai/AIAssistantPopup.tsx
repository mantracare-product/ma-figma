import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Mic,
  ArrowUp,
  ArrowLeft,
  Paperclip,
  X,
  Minus,
  RotateCcw,
  ChevronRight,
  GripHorizontal,
  FileText,
  Ticket,
  Hand,
  CheckCircle2,
  Headphones,
} from "lucide-react";
import { MiraMascot } from "../MiraMascot";
import SupportChatMessageBubble from "./SupportChatMessageBubble";
import { useAuth } from "../../context/AuthContext";
import { useOrganization } from "../../context/OrganizationContext";
import {
  useSupportTickets,
  useSupportChats,
  getOrganizationResponsibleIds,
  type SupportTicketType,
  type SupportTicketStatus,
} from "../../../lib/supportStore";
import { toast } from "sonner";

interface AIAssistantPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenScribe?: () => void;
}

interface ChatMessage {
  id: string;
  sender: "user" | "assistant" | "team" | "system";
  senderName?: string;
  text: string;
  timestamp: string;
  offerTicketAction?: boolean;
}

type AssistantPanelView = "chat" | "raise_ticket" | "my_tickets" | "ticket_detail";

const TICKET_STATUS_PILL: Record<SupportTicketStatus, string> = {
  Open: "bg-blue-50 text-blue-700 border-blue-200/80",
  "In Progress": "bg-amber-50 text-amber-700 border-amber-200/80",
  Resolved: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
};

export default function AIAssistantPopup({
  isOpen,
  onClose,
  onOpenScribe,
}: AIAssistantPopupProps) {
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const { tickets, addTicket, respondResolution } = useSupportTickets();
  const { chats, startChat, sendMessage: sendSupportMsg } = useSupportChats();

  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [attachedFileName, setAttachedFileName] = useState<string | null>(null);

  // Support Tickets & Live Chat state
  const [panelView, setPanelView] = useState<AssistantPanelView>("chat");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketType, setTicketType] = useState<SupportTicketType>("Enquiry");
  const [ticketBody, setTicketBody] = useState("");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [showNotResolvedNote, setShowNotResolvedNote] = useState(false);
  const [notResolvedNote, setNotResolvedNote] = useState("");
  const [activeLiveChatId, setActiveLiveChatId] = useState<string | null>(null);
  const liveChatSeedCountRef = useRef<number>(1);

  const orgId = activeOrganization?.id || "demo";
  const orgName = activeOrganization?.name || "Mantra Care";
  const currentUserId = user?.id || "user-1";
  const currentUserName = user?.name || "Contact";
  const currentUserEmail = user?.email || "";

  const myTickets = useMemo(() => {
    return tickets.filter(
      (t) =>
        t.organizationId === orgId ||
        t.raisedById === currentUserId ||
        (currentUserEmail && t.raisedByEmail === currentUserEmail)
    );
  }, [tickets, orgId, currentUserId, currentUserEmail]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || null,
    [tickets, selectedTicketId]
  );

  const activeLiveChat = useMemo(
    () => (activeLiveChatId ? chats.find((c) => c.id === activeLiveChatId) || null : null),
    [chats, activeLiveChatId]
  );

  // When a live chat is resolved by a team member, archive live messages + "This chat has been resolved" and return to AI Mode
  useEffect(() => {
    if (!activeLiveChat || activeLiveChat.state !== "Resolved") return;
    const liveTail = activeLiveChat.messages.slice(liveChatSeedCountRef.current);
    setMessages((prev) => {
      const existingIds = new Set(prev.map((m) => m.id));
      const additions: ChatMessage[] = liveTail
        .filter((m) => !existingIds.has(`live-${m.id}`))
        .map((m) => ({
          id: `live-${m.id}`,
          sender:
            m.senderType === "system"
              ? ("system" as const)
              : m.senderType === "user"
                ? ("user" as const)
                : ("assistant" as const),
          text: m.senderType === "team" ? `${m.senderName}: ${m.text}` : m.text,
          timestamp: new Date(m.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        }));

      const hasResolved =
        additions.some(
          (m) =>
            m.text === "This chat has been resolved" ||
            m.text === "Chat handed back to the AI Assistant"
        ) || prev.some((m) => m.id === `resolved-${activeLiveChat.id}`);
      if (!hasResolved) {
        additions.push({
          id: `resolved-${activeLiveChat.id}`,
          sender: "system",
          text: "This chat has been resolved",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        });
      }
      return [...prev, ...additions];
    });
    liveChatSeedCountRef.current = 1;
    setActiveLiveChatId(null);
  }, [activeLiveChat]);

  // Free-form Draggable window state
  const [position, setPosition] = useState<{ x: number; y: number }>(() => {
    const initialWidth = 370;
    const initialHeight = 560;
    const initialX = typeof window !== "undefined" ? Math.max(20, window.innerWidth - initialWidth - 28) : 900;
    const initialY = typeof window !== "undefined" ? Math.max(20, window.innerHeight - initialHeight - 75) : 140;
    return { x: initialX, y: initialY };
  });

  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; startX: number; startY: number }>({
    mouseX: 0,
    mouseY: 0,
    startX: 0,
    startY: 0,
  });

  // Calculate dynamic time of day greeting
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const displayName = user?.name && !user.name.toLowerCase().includes("admin")
    ? user.name.split(" ")[0]
    : "Navodya";

  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  // Window drag handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      startX: position.x,
      startY: position.y,
    };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.mouseX;
    const dy = e.clientY - dragStartRef.current.mouseY;
    const newX = Math.max(10, Math.min(window.innerWidth - 380, dragStartRef.current.startX + dx));
    const newY = Math.max(10, Math.min(window.innerHeight - 150, dragStartRef.current.startY + dy));
    setPosition({ x: newX, y: newY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {}
  };

  if (!isOpen) return null;

  const handleOpenRaiseTicket = () => {
    const prefill = query.trim();
    if (prefill) {
      setTicketBody((prev) => (prev ? prev : prefill));
      setQuery("");
    }
    setPanelView("raise_ticket");
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketType || !ticketBody.trim()) return;

    const created = addTicket({
      subject: ticketSubject,
      type: ticketType,
      body: ticketBody,
      organizationId: orgId,
      organizationName: orgName,
      raisedById: currentUserId,
      raisedByName: currentUserName,
      raisedByEmail: currentUserEmail,
    });

    toast.success(`Ticket ${created.ticketCode} raised successfully`);
    setMessages((prev) => [
      ...prev,
      {
        id: `tkt-confirm-${created.id}`,
        sender: "assistant",
        text: `Support ticket **${created.ticketCode}** ("${created.subject}") has been created. You can track its status anytime under My Tickets.`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    setTicketSubject("");
    setTicketType("Enquiry");
    setTicketBody("");
    setPanelView("chat");
  };

  const handleSend = (textToSend?: string) => {
    const text = (textToSend || query).trim();
    if (!text && !attachedFileName) return;

    // If connected to an active live support chat, send directly to that thread
    if (activeLiveChat && activeLiveChat.state === "Active") {
      sendSupportMsg(
        activeLiveChat.id,
        "user",
        currentUserName,
        attachedFileName ? `[Attached: ${attachedFileName}] ${text}` : text,
        currentUserId
      );
      setQuery("");
      setAttachedFileName(null);
      return;
    }

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: "user",
      text: attachedFileName ? `[Attached: ${attachedFileName}] ${text}` : text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuery("");
    setAttachedFileName(null);

    const lower = text.toLowerCase();
    const isConnectToTeamIntent =
      /connect.*(team|human|agent|support|member|person|someone)|talk to (a )?(human|team|agent|support|person|someone)|speak (to|with) (a )?(human|team|agent|support|person|someone)|chat with (a )?(human|team|agent|support|member)|i need support|need a human|live chat/.test(
        lower
      );

    if (isConnectToTeamIntent) {
      const responsibleIds = getOrganizationResponsibleIds(orgId, orgName);
      const priorUserMessages = messages
        .filter((m) => m.sender === "user")
        .map((m) => ({
          senderType: "user" as const,
          senderName: currentUserName,
          text: m.text,
        }));

      const createdChat = startChat({
        organizationId: orgId,
        organizationName: orgName,
        userId: currentUserId,
        userName: currentUserName,
        userEmail: currentUserEmail,
        initialMessage: userMsg.text,
        contextMessages: priorUserMessages,
        responsibleMemberIds: responsibleIds,
      });

      liveChatSeedCountRef.current = createdChat.messages.length;
      setActiveLiveChatId(createdChat.id);
      setMessages((prev) => [
        ...prev,
        {
          id: `connect-${Date.now()}`,
          sender: "assistant",
          text: "We are connecting you with a team member. Please wait a moment.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
      return;
    }

    setIsTyping(true);

    setTimeout(() => {
      let replyText = "";

      if (lower.includes("treatment options") || lower.includes("hypertension") || lower.includes("options for")) {
        replyText =
          "Based on current ACC/AHA guidelines for Stage 1 & 2 Hypertension, first-line pharmacological options include:\n\n" +
          "1. **ACE Inhibitors / ARBs**: Lisinopril 10mg daily or Losartan 50mg daily.\n" +
          "2. **Thiazide Diuretics**: Chlorthalidone 12.5-25mg or HCTZ.\n" +
          "3. **CCBs**: Amlodipine 5mg daily for elderly or diabetic cohorts.\n\n" +
          "Would you like me to draft a clinical prescription or initiate an AI Scribe encounter?";
      } else if (lower.includes("medical notes") || lower.includes("review")) {
        replyText =
          "I've scanned recent encounters for today's roster. Dr. Jenkins has 3 pending SOAP notes requiring attestation:\n\n" +
          "• **Sarah Connor** (General Consultation): Vitals normal, pending CBC lab sign-off.\n" +
          "• **Michael Chang** (Post-op Follow-up): Wound healing well, suture removal scheduled.\n\n" +
          "All records conform to ICD-10 coding standards.";
      } else if (lower.includes("availability") || lower.includes("provider") || lower.includes("doctor")) {
        replyText =
          "Here is today's live provider roster:\n\n" +
          "• **Dr. Jenkins** (Cardiology): Next opening at **2:30 PM** (Room 101).\n" +
          "• **Dr. Sarah Patel** (Pediatrics): Next opening at **3:15 PM** (Room 204).\n" +
          "• **Dr. Miller** (Dermatology): Fully booked until 4:45 PM.\n\n" +
          "Would you like to book an appointment directly?";
      } else {
        replyText =
          `I've analyzed your query regarding "${text}". Mantra Clinical Intelligence is synchronized with your EHR database and active clinic queue. How would you like to proceed?`;
      }

      const assistantMsg: ChatMessage = {
        id: `reply-${Date.now()}`,
        sender: "assistant",
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setIsTyping(false);
    }, 800);
  };

  const handleVoiceToggle = () => {
    if (!isListening) {
      setIsListening(true);
      toast.info("Listening for clinical command...", { duration: 2000 });
      setTimeout(() => {
        setQuery("Review medical notes for today's appointments");
        setIsListening(false);
      }, 2500);
    } else {
      setIsListening(false);
    }
  };

  const handleAttachFile = () => {
    setAttachedFileName("Lab_Report_CBC_2026.pdf");
    toast.success("Attached: Lab_Report_CBC_2026.pdf");
  };

  return (
    <div
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        zIndex: 2147483645,
      }}
      /* Greyish background theme perfectly complementing the workspace */
      className="fixed w-[360px] sm:w-[375px] h-[560px] sm:h-[580px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-60px)] bg-[#f3f4f6] dark:bg-[#18181b] rounded-[24px] border border-slate-300/80 dark:border-zinc-700/80 shadow-[0_20px_50px_rgba(15,23,42,0.22)] flex flex-col overflow-hidden select-none animate-in fade-in zoom-in-95 duration-200 font-sans"
    >
      {/* ── Draggable Top Header ── */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="w-full pt-2.5 pb-1 px-4 flex items-center justify-between cursor-grab active:cursor-grabbing bg-transparent shrink-0"
        title="Click and drag to move anywhere"
      >
        <div className="flex items-center gap-1.5 text-slate-400 dark:text-zinc-500">
          <GripHorizontal className="w-4 h-4 opacity-50" />
          <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 dark:text-zinc-400">
            Assistant
          </span>
        </div>

        {/* Center Drag Grip Pill */}
        <div className="h-1 w-10 bg-slate-300 dark:bg-zinc-600 rounded-full hover:bg-slate-400 transition-colors" />

        {/* Top Control Buttons */}
        <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={handleOpenRaiseTicket}
            className={`p-1 rounded-lg transition-colors cursor-pointer ${
              panelView === "raise_ticket"
                ? "text-[#1456f0] bg-blue-50 dark:bg-blue-950/30"
                : "text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:bg-zinc-800"
            }`}
            title="Raise a support ticket"
          >
            <Hand className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setPanelView("my_tickets")}
            className={`p-1 rounded-lg transition-colors cursor-pointer relative ${
              panelView === "my_tickets" || panelView === "ticket_detail"
                ? "text-[#1456f0] bg-blue-50 dark:bg-blue-950/30"
                : "text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:bg-zinc-800"
            }`}
            title={`My Tickets (${myTickets.length})`}
          >
            <Ticket className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setPanelView("chat");
              handleSend("Connect me to a team member");
            }}
            className={`p-1 rounded-lg transition-colors cursor-pointer ${
              activeLiveChat && !activeLiveChat.resolvedAt
                ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30"
                : "text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:bg-zinc-800"
            }`}
            title="Connect with a team member"
          >
            <Headphones className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setActiveLiveChatId(null);
              setPanelView("chat");
              setQuery("");
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            title="New chat"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:bg-zinc-800 transition-colors"
            title="Minimize"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── Content Body (Scrollable if active conversation) ── */}
      <div
        ref={chatScrollRef}
        className="flex-1 overflow-y-auto px-5 py-2 flex flex-col justify-between no-scrollbar"
      >
        {panelView === "raise_ticket" ? (
          /* ── Raise Ticket Form ── */
          <form onSubmit={handleSubmitTicket} className="py-2 space-y-3.5 w-full">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200/80">
              <button
                type="button"
                onClick={() => setPanelView("chat")}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                aria-label="Back to chat"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Raise a Support Ticket</h3>
                <p className="text-[11px] text-slate-500">Submit a request or issue to our support team</p>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Subject *
              </label>
              <input
                type="text"
                required
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="Brief summary of your request..."
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-900 outline-none focus:border-[#1456f0]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Type *
              </label>
              <select
                required
                value={ticketType}
                onChange={(e) => setTicketType(e.target.value as SupportTicketType)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-900 outline-none focus:border-[#1456f0]"
              >
                <option value="Feature Request">Feature Request</option>
                <option value="Complaint">Complaint</option>
                <option value="Enquiry">Enquiry</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Body *
              </label>
              <textarea
                required
                rows={5}
                value={ticketBody}
                onChange={(e) => setTicketBody(e.target.value)}
                placeholder="Describe your request, complaint, or enquiry in detail..."
                className="w-full p-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 outline-none focus:border-[#1456f0] resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={!ticketSubject.trim() || !ticketType || !ticketBody.trim()}
              className="w-full h-10 rounded-lg bg-[#1456f0] hover:bg-[#1046c8] disabled:opacity-40 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              Raise Ticket
            </button>
          </form>
        ) : panelView === "my_tickets" ? (
          /* ── My Tickets List ── */
          <div className="py-2 space-y-3 w-full">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPanelView("chat")}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                  aria-label="Back to chat"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h3 className="text-sm font-bold text-slate-900">My Tickets ({myTickets.length})</h3>
              </div>
              <button
                type="button"
                onClick={handleOpenRaiseTicket}
                className="text-xs font-semibold text-[#1456f0] hover:underline cursor-pointer"
              >
                + Raise Ticket
              </button>
            </div>

            {myTickets.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No tickets raised yet.
              </div>
            ) : (
              <div className="space-y-2">
                {myTickets.map((tkt) => (
                  <button
                    key={tkt.id}
                    type="button"
                    onClick={() => {
                      setSelectedTicketId(tkt.id);
                      setPanelView("ticket_detail");
                    }}
                    className="w-full text-left p-3 rounded-lg bg-white border border-slate-200/90 hover:border-slate-300 shadow-2xs transition-all cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-500">
                        {tkt.ticketCode}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          TICKET_STATUS_PILL[tkt.status]
                        }`}
                      >
                        {tkt.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 line-clamp-1">
                      {tkt.subject}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{tkt.type}</span>
                      <span className="tabular-nums">
                        {new Date(tkt.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : panelView === "ticket_detail" && selectedTicket ? (
          /* ── Ticket Detail View ── */
          <div className="py-2 space-y-3.5 w-full">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200/80">
              <button
                type="button"
                onClick={() => {
                  setShowNotResolvedNote(false);
                  setNotResolvedNote("");
                  setPanelView("my_tickets");
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                aria-label="Back to My Tickets"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="font-mono text-xs font-bold text-slate-600">
                {selectedTicket.ticketCode}
              </span>
              <span
                className={`ml-auto inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  TICKET_STATUS_PILL[selectedTicket.status]
                }`}
              >
                {selectedTicket.status}
              </span>
            </div>

            <div className="bg-white rounded-lg border border-slate-200/90 p-3.5 space-y-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Subject
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedTicket.subject}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Type
                  </p>
                  <p className="font-medium text-slate-800 mt-0.5">{selectedTicket.type}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Created
                  </p>
                  <p className="font-medium text-slate-800 mt-0.5 tabular-nums">
                    {new Date(selectedTicket.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Issue Raised ({selectedTicket.raisedByName})
                </p>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap mt-1">
                  {selectedTicket.body}
                </p>
              </div>
            </div>

            {/* Reply Thread */}
            {selectedTicket.replies && selectedTicket.replies.length > 0 && (
              <div className="bg-white rounded-lg border border-slate-200/90 p-3.5 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Conversation ({selectedTicket.replies.length})
                </p>
                <div className="space-y-2">
                  {selectedTicket.replies.map((reply) => (
                    <div
                      key={reply.id}
                      className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                        reply.senderType === "team"
                          ? "bg-slate-50 border-slate-200/90"
                          : "bg-blue-50/50 border-blue-200/70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {reply.senderType === "team" ? "Support Desk" : reply.senderName}
                        </span>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {new Date(reply.createdAt).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {reply.message}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Resolution Question (shown once team has replied and ticket is not Resolved) */}
            {(() => {
              const latestReply =
                selectedTicket.replies && selectedTicket.replies.length > 0
                  ? selectedTicket.replies[selectedTicket.replies.length - 1]
                  : null;
              const shouldShowResolutionPrompt =
                selectedTicket.status !== "Resolved" &&
                (selectedTicket.awaitingUserConfirmation || latestReply?.senderType === "team");

              if (selectedTicket.status === "Resolved") {
                return (
                  <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-xs text-emerald-800 font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Marked resolved by user · Read-only</span>
                  </div>
                );
              }

              if (!shouldShowResolutionPrompt) return null;

              return (
                <div className="bg-white rounded-lg border border-slate-200/90 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">Was your issue resolved?</p>
                  {!showNotResolvedNote ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          respondResolution(
                            selectedTicket.id,
                            "resolved",
                            currentUserName,
                            undefined,
                            currentUserId
                          );
                          setShowNotResolvedNote(false);
                          setNotResolvedNote("");
                        }}
                        className="flex-1 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        Yes, it&apos;s resolved
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowNotResolvedNote(true)}
                        className="flex-1 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        No, not resolved
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        value={notResolvedNote}
                        onChange={(e) => setNotResolvedNote(e.target.value)}
                        placeholder="What's the issue? (optional)"
                        className="w-full p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs text-slate-900 outline-none focus:bg-white focus:border-[#1456f0] resize-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowNotResolvedNote(false);
                            setNotResolvedNote("");
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            respondResolution(
                              selectedTicket.id,
                              "not_resolved",
                              currentUserName,
                              notResolvedNote,
                              currentUserId
                            );
                            setShowNotResolvedNote(false);
                            setNotResolvedNote("");
                          }}
                          className="px-3 py-1 rounded-lg bg-[#1456f0] hover:bg-[#1046c8] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Submit
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        ) : messages.length === 0 && !activeLiveChat ? (
          /* Clean Greyish Initial State */
          <div className="flex flex-col items-center my-auto w-full">
            {/* Mira Mascot Badge */}
            <div className="w-13 h-13 rounded-2xl bg-white dark:bg-zinc-800 border border-slate-200/90 dark:border-zinc-700/80 shadow-xs flex items-center justify-center my-2">
              <MiraMascot size={36} animation="idle" ariaLabel="Mira AI Assistant" />
            </div>

            {/* ── Greeting & Subtitle ── */}
            <h2 className="text-xl sm:text-[22px] font-bold text-slate-900 dark:text-zinc-100 tracking-tight text-center mt-2">
              {timeGreeting}, {displayName}
            </h2>
            <p className="text-slate-500 dark:text-zinc-400 text-xs sm:text-sm text-center mt-0.5">
              How can I help you today?
            </p>

            {/* ── Quick Start Card ── */}
            <div className="w-full bg-white dark:bg-zinc-800/95 rounded-2xl p-3 border border-slate-200/90 dark:border-zinc-700/80 shadow-2xs mt-5">
              <p className="text-[11px] font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mb-2 px-1">
                Quick Start:
              </p>

              <div className="space-y-1.5">
                {[
                  "What are treatment options for...",
                  "Review medical notes for...",
                  "Check provider availability for...",
                ].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleSend(item)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-750 text-slate-700 dark:text-zinc-200 text-xs sm:text-[13px] font-medium transition-all border border-slate-150 dark:border-zinc-700 hover:border-slate-300 dark:hover:border-zinc-600 cursor-pointer flex items-center justify-between group"
                  >
                    <span className="truncate">{item}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Active Chat Stream (AI Assistant + Live Support Messages) */
          <div className="space-y-3 py-2 w-full">
            {messages.map((msg) => (
              <SupportChatMessageBubble
                key={msg.id}
                text={msg.text}
                timestamp={msg.timestamp}
                isSystem={msg.sender === "system"}
                isOutgoing={msg.sender === "user"}
                offerTicketAction={msg.offerTicketAction}
                onOfferTicketClick={handleOpenRaiseTicket}
              />
            ))}

            {/* Live Support Chat Messages (when waiting or connected to a team member) */}
            {activeLiveChat &&
              activeLiveChat.messages.slice(liveChatSeedCountRef.current).map((m) => (
                <SupportChatMessageBubble
                  key={m.id}
                  text={m.text}
                  timestamp={new Date(m.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  isSystem={m.senderType === "system"}
                  isOutgoing={m.senderType === "user"}
                  senderLabel={m.senderType === "team" ? m.senderName : undefined}
                />
              ))}

            {isTyping && (
              <div className="flex items-center gap-2 bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 rounded-2xl rounded-tl-xs px-3.5 py-2.5 w-fit text-xs text-slate-500 shadow-xs">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
                <span>Mantra Assistant is analyzing...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Attached File Pill (if any) ── */}
      {attachedFileName && (
        <div className="px-4 pb-1">
          <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs">
            <div className="flex items-center gap-1.5 truncate">
              <FileText className="w-3.5 h-3.5 shrink-0 text-blue-600" />
              <span className="truncate">{attachedFileName}</span>
            </div>
            <button
              type="button"
              onClick={() => setAttachedFileName(null)}
              className="p-0.5 hover:text-red-600"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* ── Subtle Live Support Status Pill (Waiting / Live Chat) ── */}
      {panelView === "chat" && activeLiveChat && activeLiveChat.state === "Active" && (
        <div className="px-4 pb-1 flex items-center justify-center">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
              activeLiveChat.joinedMemberId
                ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                : "bg-amber-50 text-amber-700 border-amber-200/80"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                activeLiveChat.joinedMemberId
                  ? "bg-emerald-500"
                  : "bg-amber-500 animate-pulse"
              }`}
            />
            {activeLiveChat.joinedMemberId
              ? `Chatting with ${activeLiveChat.joinedMemberName}`
              : "Connecting you with a team member..."}
          </span>
        </div>
      )}

      {/* ── Bottom Input Container ── */}
      {panelView === "chat" && (
        <div className="p-3 pt-1 bg-transparent shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="bg-white dark:bg-zinc-800/95 rounded-2xl border border-slate-200 dark:border-zinc-700 shadow-xs px-3 py-1.5 flex items-center gap-2"
          >
            {/* Left: Microphone */}
            <button
              type="button"
              onClick={handleVoiceToggle}
              className={`p-1.5 rounded-full transition-colors ${
                isListening
                  ? "bg-red-50 text-red-600 animate-pulse"
                  : "text-slate-400 hover:text-blue-600 hover:bg-slate-50 dark:hover:bg-zinc-700"
              }`}
              title={isListening ? "Listening..." : "Speak command"}
            >
              <Mic className="w-4 h-4" />
            </button>

            {/* Center: Input */}
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                activeLiveChat && activeLiveChat.state === "Active"
                  ? activeLiveChat.joinedMemberId
                    ? `Message ${activeLiveChat.joinedMemberName}...`
                    : "Send a message while waiting..."
                  : "Ask Assistant..."
              }
              className="flex-1 bg-transparent text-xs sm:text-sm text-slate-800 dark:text-zinc-100 placeholder-slate-400 outline-none"
            />

            {/* Right: Raise Ticket + Attachment + Send */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleOpenRaiseTicket}
                className="p-1.5 text-slate-400 hover:text-[#1456f0] hover:bg-slate-50 dark:hover:bg-zinc-700 rounded-full transition-colors cursor-pointer"
                title="Raise a support ticket"
              >
                <Hand className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleAttachFile}
                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-50 dark:hover:bg-zinc-700 rounded-full transition-colors"
                title="Attach clinical document / lab report"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="submit"
                disabled={!query.trim() && !attachedFileName}
                className="w-7 h-7 rounded-full bg-[#182230] hover:bg-blue-600 disabled:opacity-30 disabled:hover:bg-[#182230] text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                title="Send message"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
