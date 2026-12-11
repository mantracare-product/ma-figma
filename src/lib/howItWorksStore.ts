import { useState, useEffect, useCallback } from "react";
import type { ScopingRule } from "../app/context/FieldRegistryContext";

export interface AdminHowItWorksPopup {
  id: string;
  page: string;
  title: string;
  description: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  resourceLink?: string;
  bullets?: string[];
  isActive: boolean;
  scopingRules?: ScopingRule[];
  createdAt: string;
  updatedAt: string;
}

export const HOW_IT_WORKS_PAGES = [
  "Overview",
  "Contacts",
  "Calls",
  "Chats",
  "Process",
  "Tasks",
  "Appointments",
  "AI Scribe",
  "Invoices",
  "Payments",
  "Claims",
  "Reports",
  "Web Forms",
  "Knowledge Base",
] as const;

const STORAGE_KEY = "mantra_admin_how_it_works_v1";
const SYNC_EVENT = "mantra-how-it-works-updated";

const DEFAULT_POPUPS: AdminHowItWorksPopup[] = [
  {
    id: "hiw-tasks",
    page: "Tasks",
    title: "How Tasks Works",
    description:
      "Tasks help you delegate operational assignments, track clinical checklists, and coordinate with team members across workflow stages.",
    videoUrl: "https://youtu.be/211UG5b9swI",
    resourceLink: "/guide/tasks",
    bullets: [
      "Track personal assignments in 'My Tasks' and delegated assignments in 'Tasks by me'",
      "Move tasks through customizable pipeline stages with visual progress tracking",
      "Attach interactive checklists and assign items to specific team members",
      "Filter and search tasks by workflow, urgency, priority, and assignees",
    ],
    isActive: true,
    scopingRules: [],
    createdAt: "2026-01-15",
    updatedAt: "2026-01-15",
  },
  {
    id: "hiw-contacts",
    page: "Contacts",
    title: "How Contacts Works",
    description:
      "Manage patients, leads, and external partners with complete clinical history, communication logs, and custom intake fields.",
    videoUrl: "https://youtu.be/211UG5b9swI",
    resourceLink: "/guide/contacts",
    bullets: [
      "View unified contact profiles with timeline activity and documents",
      "Segment contacts by stage, tags, or care team assignment",
      "Launch calls, messages, or tasks directly from any contact record",
    ],
    isActive: true,
    scopingRules: [],
    createdAt: "2026-01-15",
    updatedAt: "2026-01-15",
  },
  {
    id: "hiw-appointments",
    page: "Appointments",
    title: "How Appointments Works",
    description:
      "Schedule consultations, manage provider availability, and automate reminders across in-person and telehealth visits.",
    videoUrl: "https://youtu.be/211UG5b9swI",
    resourceLink: "/guide/appointments",
    bullets: [
      "Book and reschedule visits across calendar, day, and list views",
      "Track confirmation status, check-ins, and no-show follow-ups",
      "Sync intake forms and pre-visit checklists automatically",
    ],
    isActive: true,
    scopingRules: [],
    createdAt: "2026-01-15",
    updatedAt: "2026-01-15",
  },
  {
    id: "hiw-process",
    page: "Process",
    title: "How Process Works",
    description:
      "Track every client and operational workflow across customizable stages with automated triggers and stage-level SLAs.",
    videoUrl: "https://youtu.be/211UG5b9swI",
    resourceLink: "/guide/process",
    bullets: [
      "Visualize pipeline progress across Kanban and list layouts",
      "Automate stage transitions, notifications, and follow-up tasks",
      "Monitor bottlenecks and stage conversion metrics in real time",
    ],
    isActive: true,
    scopingRules: [],
    createdAt: "2026-01-15",
    updatedAt: "2026-01-15",
  },
  {
    id: "hiw-chats",
    page: "Chats",
    title: "How Chats Works",
    description:
      "Collaborate across SMS, WhatsApp, email, and web chat from a single unified inbox with AI-assisted replies.",
    videoUrl: "https://youtu.be/211UG5b9swI",
    resourceLink: "/guide/chats",
    bullets: [
      "Respond across channels without switching tools",
      "Assign conversations to team members and track SLA status",
      "Insert templates, forms, and task links directly in thread",
    ],
    isActive: true,
    scopingRules: [],
    createdAt: "2026-01-15",
    updatedAt: "2026-01-15",
  },
  {
    id: "hiw-call-logs",
    page: "Calls",
    title: "How Calls Works",
    description:
      "Review inbound and outbound call recordings, AI transcripts, call outcomes, and automated follow-up actions.",
    videoUrl: "https://youtu.be/211UG5b9swI",
    resourceLink: "/guide/call-logs",
    bullets: [
      "Listen to call recordings and inspect AI-generated summaries",
      "Filter by call outcome, duration, direction, and agent",
      "Create follow-up tasks or update contact stages from any call",
    ],
    isActive: true,
    scopingRules: [],
    createdAt: "2026-01-15",
    updatedAt: "2026-01-15",
  },
];

export function getStoredHowItWorksPopups(): AdminHowItWorksPopup[] {
  if (typeof window === "undefined") return DEFAULT_POPUPS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_POPUPS));
      return DEFAULT_POPUPS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_POPUPS;
  } catch {
    return DEFAULT_POPUPS;
  }
}

export function saveHowItWorksPopups(list: AdminHowItWorksPopup[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {}
}

export function resolvePageNameFromPath(pathname?: string): string | undefined {
  if (!pathname) return undefined;
  const p = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  if (p === "/" || p === "/overview") return "Overview";
  if (p.startsWith("/contacts") || p.startsWith("/clients")) return "Contacts";
  if (p.startsWith("/call-logs") || p === "/calls" || p.startsWith("/calls/")) return "Calls";
  if (p.startsWith("/chats")) return "Chats";
  if (p.startsWith("/process")) return "Process";
  if (p.startsWith("/tasks")) return "Tasks";
  if (p.startsWith("/appointments")) return "Appointments";
  if (p.startsWith("/ai-scribe")) return "AI Scribe";
  if (p.startsWith("/invoices")) return "Invoices";
  if (p.startsWith("/payments")) return "Payments";
  if (p.startsWith("/claims")) return "Claims";
  if (p.startsWith("/reports")) return "Reports";
  if (p.startsWith("/web-forms")) return "Web Forms";
  if (p.startsWith("/knowledge-base") || p.startsWith("/knowledge")) return "Knowledge Base";
  return undefined;
}

export function getAdminHowItWorksOverride(
  pageOrTitle?: string,
  pathname?: string
): AdminHowItWorksPopup | undefined {
  const list = getStoredHowItWorksPopups().filter((item) => item.isActive);
  const resolvedPage = resolvePageNameFromPath(pathname);
  const q = (pageOrTitle || "").trim().toLowerCase();

  const matches = list.filter((item) => {
    const itemPage = item.page.trim().toLowerCase();
    const itemTitle = item.title.trim().toLowerCase();
    if (resolvedPage && itemPage === resolvedPage.toLowerCase()) return true;
    if (!q) return false;
    return (
      itemTitle === q ||
      itemPage === q ||
      `how ${itemPage} works` === q ||
      q.includes(itemPage)
    );
  });

  if (matches.length === 0) return undefined;
  // Prefer scoped or most recently added item (addPopup prepends to the list)
  return matches[0];
}

export function useAdminHowItWorksPopups() {
  const [popups, setPopups] = useState<AdminHowItWorksPopup[]>(getStoredHowItWorksPopups);

  useEffect(() => {
    const sync = () => setPopups(getStoredHowItWorksPopups());
    window.addEventListener(SYNC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SYNC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const addPopup = useCallback(
    (data: Omit<AdminHowItWorksPopup, "id" | "createdAt" | "updatedAt">) => {
      const today = new Date().toISOString().slice(0, 10);
      const next: AdminHowItWorksPopup = {
        ...data,
        id: `hiw-${Date.now()}`,
        createdAt: today,
        updatedAt: today,
      };
      const updated = [next, ...getStoredHowItWorksPopups()];
      saveHowItWorksPopups(updated);
      return next;
    },
    []
  );

  const updatePopup = useCallback(
    (id: string, patch: Partial<AdminHowItWorksPopup>) => {
      const today = new Date().toISOString().slice(0, 10);
      const updated = getStoredHowItWorksPopups().map((item) =>
        item.id === id ? { ...item, ...patch, updatedAt: today } : item
      );
      saveHowItWorksPopups(updated);
    },
    []
  );

  const deletePopup = useCallback((id: string) => {
    const updated = getStoredHowItWorksPopups().filter((item) => item.id !== id);
    saveHowItWorksPopups(updated);
  }, []);

  return {
    popups,
    addPopup,
    updatePopup,
    deletePopup,
  };
}
