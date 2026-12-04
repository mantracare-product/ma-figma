import { useState, useEffect, useCallback } from "react";

export type ResourceItemType = "video" | "file" | "image" | "url" | "html";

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
];

function readStoredResources(): ResourceItem[] {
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
