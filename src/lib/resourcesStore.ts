import { useState, useEffect, useCallback } from "react";

export type ResourceItemType = "video" | "file" | "image" | "url" | "html" | "page";

/** Who a resource is visible to. `team`/`clients`/`both`, optionally narrowed. Empty narrowing = everyone in that group. */
export type ResourceAudienceMode = "team" | "clients" | "both";
export interface ResourceAudience {
  mode: ResourceAudienceMode;
  /** narrow team visibility to these roles (e.g. "Manager") */
  teamRoles?: string[];
  /** narrow client visibility to these contact categories */
  clientCategories?: string[];
  /** narrow client visibility to these specific contacts */
  clientIds?: string[];
}

export const AUDIENCE_LABEL: Record<ResourceAudienceMode, string> = { team: "Team members", clients: "Clients", both: "Both" };

// ── Mantra Page: structured JSON, rendered by the shared page viewer (inside Mantra Assist only: no route, no public URL) ──
export type PageSectionType = "intro" | "features" | "richtext" | "image" | "gallery" | "video" | "steps" | "callout" | "faq" | "file" | "buttons";
export interface PageImage { url: string; alt: string; caption?: string }
export interface PageItem { title: string; description?: string }
export type PageSection = { id: string; title?: string } & (
  | { type: "intro"; heading: string; text: string }
  | { type: "features"; items: PageItem[] }
  | { type: "richtext"; text: string }
  | { type: "image"; image: PageImage }
  | { type: "gallery"; images: PageImage[] }
  | { type: "video"; url: string; caption?: string }
  | { type: "steps"; items: PageItem[] }
  | { type: "callout"; tone: "info" | "success" | "warning"; heading?: string; text: string }
  | { type: "faq"; items: Array<{ q: string; a: string }> }
  | { type: "file"; name: string; url: string; size?: string }
  | { type: "buttons"; items: Array<{ label: string; url: string }> }
);
export interface MantraPage {
  version: 2;
  /** Cover image (data URL) shown in the header; falls back to the icon. */
  coverImage?: string;
  /** Lucide-free emoji-less icon key; a letter tile is used when absent. */
  badges?: string[];
  /** Optional primary action shown in the viewer footer. */
  primaryCta?: { label: string; url: string };
  lastEditedBy?: string;
  lastEditedAt?: string;
  sections: PageSection[];
}
export const emptyPage = (): MantraPage => ({ version: 2, sections: [] });

/** Upgrades round-one pages (heading / checklist / cta / divider) to the current section set. */
export function migratePage(page?: any): MantraPage | undefined {
  if (!page) return undefined;
  if (page.version === 2) return page as MantraPage;
  const sections: PageSection[] = [];
  for (const s of page.sections || []) {
    if (s.type === "heading") sections.push({ id: s.id, type: "intro", title: "Overview", heading: s.text, text: "" });
    else if (s.type === "checklist") sections.push({ id: s.id, type: "features", title: s.title || "Checklist", items: (s.items || []).map((t: string) => ({ title: t })) });
    else if (s.type === "cta") sections.push({ id: s.id, type: "buttons", title: "Next step", items: [{ label: s.label, url: s.url }] });
    else if (s.type === "image") sections.push({ id: s.id, type: "image", image: { url: s.url, alt: s.alt || "", caption: s.caption } });
    else if (s.type === "callout") sections.push({ id: s.id, type: "callout", tone: s.tone, heading: s.title, text: s.text });
    else if (s.type === "divider") continue;
    else sections.push(s);
  }
  return { version: 2, sections };
}

export interface ResourceItem {
  id: string;
  title: string;
  description?: string;
  type: ResourceItemType;
  source: "upload" | "url";
  url: string;
  htmlContent?: string;
  fileName?: string;
  fileSize?: string;
  mimeType?: string;
  category?: string;
  scopeLevel: "admin" | "client";
  scopingRules?: any[];
  /** Defaults to Team members for every resource that existed before audiences. */
  audience?: ResourceAudience;
  /** Only for type "page". */
  page?: MantraPage;
  /** Pages are draft until published. Other types are always published. */
  status?: "draft" | "published";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = "ma_resources_library_v1";
const SYNC_EVENT = "ma_resources_library_updated";

const SEED_RESOURCES: ResourceItem[] = [
  {
    id: "res-1",
    title: "Workspace Quickstart & Task Management Walkthrough",
    description: "Short video guide covering task categories, checklists, and deadline planning.",
    type: "video",
    source: "url",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    fileName: "quickstart-walkthrough.mp4",
    category: "Onboarding",
    scopeLevel: "admin",
    createdBy: "Platform Administrator",
    createdAt: "2026-11-15T10:00:00.000Z",
    updatedAt: "2026-11-15T10:00:00.000Z",
  },
  {
    id: "res-2",
    title: "Clinical Intake & Insurance Verification SOP",
    description: "Standard operating procedure for verifying patient insurance eligibility prior to visits.",
    type: "file",
    source: "url",
    url: "https://example.com/docs/clinical-intake-sop.pdf",
    fileName: "Clinical-Intake-SOP.pdf",
    fileSize: "420 KB",
    mimeType: "application/pdf",
    category: "Clinical",
    scopeLevel: "admin",
    createdBy: "Platform Administrator",
    createdAt: "2026-11-18T14:30:00.000Z",
    updatedAt: "2026-11-18T14:30:00.000Z",
  },
  {
    id: "res-3",
    title: "HIPAA Compliance & Audit Readiness Checklist",
    description: "Reference documentation for quarterly HIPAA compliance audits and team sign-offs.",
    type: "url",
    source: "url",
    url: "https://www.hhs.gov/hipaa/index.html",
    fileName: "HHS HIPAA Reference",
    category: "Compliance",
    scopeLevel: "admin",
    createdBy: "Platform Administrator",
    createdAt: "2026-11-20T09:15:00.000Z",
    updatedAt: "2026-11-20T09:15:00.000Z",
  },
  {
    id: "res-page-welcome",
    title: "Welcome: what to expect at your first visit",
    description: "A short guide for new clients: preparation, arrival and what happens next.",
    type: "page",
    source: "url",
    url: "",
    category: "Getting started",
    scopeLevel: "admin",
    audience: { mode: "clients" },
    status: "published",
    page: {
      version: 2,
      badges: ["New"],
      primaryCta: { label: "Book a visit", url: "/patient/book" },
      lastEditedBy: "Platform Administrator",
      lastEditedAt: "2026-12-05T10:00:00.000Z",
      sections: [
        { id: "s1", type: "intro", title: "What this covers", heading: "Welcome", text: "We are glad you are here. This guide covers **what to bring**, how to **join online visits** and what happens after you book." },
        { id: "s2", type: "callout", title: "Before you arrive", tone: "info", heading: "Arrive a little early", text: "Please arrive 10 minutes early and bring a photo ID." },
        { id: "s3", type: "features", title: "What to bring", items: [{ title: "Photo ID", description: "Any government issued ID works." }, { title: "Previous reports", description: "Bring printed or digital copies." }, { title: "A list of your questions" }] },
        { id: "s4", type: "steps", title: "How your visit works", items: [{ title: "Book a time", description: "Pick a service and a slot in Visits." }, { title: "Pay any advance", description: "Online visits unlock the Join button once it is paid." }, { title: "Join or arrive", description: "Use Join for online visits, or come to the front desk." }] },
        { id: "s5", type: "faq", title: "Frequently asked", items: [{ q: "How do I join an online visit?", a: "Open Visits in the portal and press Join." }, { q: "Can I reschedule?", a: "Yes, from Visits > Upcoming." }] },
      ],
    },
    createdBy: "Platform Administrator",
    createdAt: "2026-12-05T10:00:00.000Z",
    updatedAt: "2026-12-05T10:00:00.000Z",
  },
];

/** Read-time migration: resources created before audiences become "Team members". Persisted on next write. */
export function migrateResource(r: ResourceItem): ResourceItem {
  const base = r.audience ? r : { ...r, audience: { mode: "team" as const }, status: r.status || ("published" as const) };
  return base.page && (base.page as any).version !== 2 ? { ...base, page: migratePage(base.page) } : base;
}

const PAGE_SEED_FLAG = "ma_resources_page_seed_v1";

function readStoredResources(): ResourceItem[] {
  try {
    if (!localStorage.getItem(PAGE_SEED_FLAG)) {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(cur)) {
        const withSeed = cur.some((r: any) => r.id === "res-page-welcome") ? cur : [...cur, SEED_RESOURCES.find((r) => r.id === "res-page-welcome")];
        // persist the migration once: existing resources become "Team members"
        localStorage.setItem(STORAGE_KEY, JSON.stringify(withSeed.map(migrateResource)));
      }
      localStorage.setItem(PAGE_SEED_FLAG, "1");
    }
  } catch {}
  return readStoredResourcesRaw().map(migrateResource);
}

function readStoredResourcesRaw(): ResourceItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_RESOURCES));
      return SEED_RESOURCES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_RESOURCES;
  } catch {
    return SEED_RESOURCES;
  }
}

function writeStoredResources(items: ResourceItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export function getStoredResources(): ResourceItem[] {
  return readStoredResources();
}

export function useResources() {
  const [resources, setResources] = useState<ResourceItem[]>(() => readStoredResources());

  useEffect(() => {
    const onSync = () => setResources(readStoredResources());
    window.addEventListener(SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const addResource = useCallback(
    (data: Omit<ResourceItem, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const item: ResourceItem = {
        ...data,
        id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now,
      };
      const next = [item, ...readStoredResources()];
      writeStoredResources(next);
      setResources(next);
      return item;
    },
    []
  );

  const updateResource = useCallback((id: string, patch: Partial<ResourceItem>) => {
    const next = readStoredResources().map((item) =>
      item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item
    );
    writeStoredResources(next);
    setResources(next);
  }, []);

  const deleteResource = useCallback((id: string) => {
    const next = readStoredResources().filter((item) => item.id !== id);
    writeStoredResources(next);
    setResources(next);
  }, []);

  return {
    resources,
    addResource,
    updateResource,
    deleteResource,
  };
}


// ── Visibility helpers shared by the admin list and the client portal ──
export function isResourceVisibleToClient(r: ResourceItem, client: { id: string; contactType?: string; category?: string }): boolean {
  const a = r.audience || { mode: "team" as const };
  if (a.mode === "team") return false;
  if (r.type === "page" && r.status !== "published") return false;
  const cats = a.clientCategories || [];
  const ids = a.clientIds || [];
  if (cats.length === 0 && ids.length === 0) return true;
  const cat = client.category || client.contactType || "";
  return ids.includes(client.id) || (!!cat && cats.includes(cat));
}

export function isResourceVisibleToTeam(r: ResourceItem, role?: string): boolean {
  const a = r.audience || { mode: "team" as const };
  if (a.mode === "clients") return false;
  const roles = a.teamRoles || [];
  return roles.length === 0 || !role || roles.includes(role);
}

export function getClientResources(client: { id: string; contactType?: string; category?: string }): ResourceItem[] {
  return readStoredResources().filter((r) => isResourceVisibleToClient(r, client));
}

export function describeAudience(a?: ResourceAudience): string {
  const x = a || { mode: "team" as const };
  const parts: string[] = [AUDIENCE_LABEL[x.mode]];
  const n = [x.teamRoles?.length ? `${x.teamRoles.length} role${x.teamRoles.length === 1 ? "" : "s"}` : "", x.clientCategories?.length ? `${x.clientCategories.length} categor${x.clientCategories.length === 1 ? "y" : "ies"}` : "", x.clientIds?.length ? `${x.clientIds.length} contact${x.clientIds.length === 1 ? "" : "s"}` : ""].filter(Boolean);
  return n.length ? `${parts[0]} (${n.join(", ")})` : parts[0];
}
