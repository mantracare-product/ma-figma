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

// ── Mantra Page: structured JSON, rendered by the shared PageRenderer ──
export type PageSectionType = "heading" | "richtext" | "image" | "video" | "checklist" | "callout" | "cta" | "faq" | "file" | "divider";
export type PageSection =
  | { id: string; type: "heading"; text: string; level: 1 | 2 | 3 }
  | { id: string; type: "richtext"; text: string }
  | { id: string; type: "image"; url: string; alt: string; caption?: string }
  | { id: string; type: "video"; url: string; caption?: string }
  | { id: string; type: "checklist"; title?: string; items: string[] }
  | { id: string; type: "callout"; tone: "info" | "success" | "warning"; title?: string; text: string }
  | { id: string; type: "cta"; label: string; url: string; description?: string }
  | { id: string; type: "faq"; items: Array<{ q: string; a: string }> }
  | { id: string; type: "file"; name: string; url: string; size?: string }
  | { id: string; type: "divider" };
export interface MantraPage {
  version: 1;
  sections: PageSection[];
}
export const emptyPage = (): MantraPage => ({ version: 1, sections: [] });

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
      version: 1,
      sections: [
        { id: "s1", type: "heading", text: "Welcome", level: 1 },
        { id: "s2", type: "richtext", text: "We are glad you are here. This page covers **what to bring**, how to **join online visits** and what happens after you book." },
        { id: "s3", type: "callout", tone: "info", title: "Before you arrive", text: "Please arrive 10 minutes early and bring a photo ID." },
        { id: "s4", type: "checklist", title: "What to bring", items: ["Photo ID", "Previous reports", "A list of your questions"] },
        { id: "s5", type: "faq", items: [{ q: "How do I join an online visit?", a: "Open Visits in the portal and press Join. The button appears once any advance payment is settled." }, { q: "Can I reschedule?", a: "Yes, from Visits > Upcoming." }] },
        { id: "s6", type: "cta", label: "Book a visit", url: "/patient/book", description: "Pick a service and a time that works for you." },
      ],
    },
    createdBy: "Platform Administrator",
    createdAt: "2026-12-05T10:00:00.000Z",
    updatedAt: "2026-12-05T10:00:00.000Z",
  },
];

/** Read-time migration: resources created before audiences become "Team members". Persisted on next write. */
export function migrateResource(r: ResourceItem): ResourceItem {
  return r.audience ? r : { ...r, audience: { mode: "team" }, status: r.status || "published" };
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
