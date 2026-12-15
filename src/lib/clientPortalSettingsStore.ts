import { useState, useEffect, useCallback } from "react";

export interface ClientPortalFeaturesConfig {
  checkIn: boolean;
  appointments: boolean;
  tasks: boolean;
  documents: boolean;
  forms: boolean;
  messages: boolean;
  pharmacy: boolean;
  billing: boolean;
  careBot: boolean;
}

export interface ClientPortalQRCode {
  id: string;
  name: string;
  pipelineId: string;
  pipelineName: string;
  stageId?: string;
  stageName?: string;
  createdAt: string;
}

export interface ClientPortalSettings {
  orgId: string;
  features: ClientPortalFeaturesConfig;
  qrCodes: ClientPortalQRCode[];
}

export const CLIENT_PORTAL_SETTINGS_KEY = "mantra_client_portal_settings_v1";
export const CLIENT_PORTAL_SETTINGS_EVENT = "mantra-client-portal-settings-updated";

export const DEFAULT_CLIENT_PORTAL_FEATURES: ClientPortalFeaturesConfig = {
  checkIn: true,
  appointments: true,
  tasks: true,
  documents: true,
  forms: true,
  messages: true,
  pharmacy: true,
  billing: true,
  careBot: true,
};

function readAllSettings(): Record<string, ClientPortalSettings> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CLIENT_PORTAL_SETTINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllSettings(all: Record<string, ClientPortalSettings>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CLIENT_PORTAL_SETTINGS_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event(CLIENT_PORTAL_SETTINGS_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function getClientPortalSettings(orgId?: string): ClientPortalSettings {
  const key = orgId || "default";
  const all = readAllSettings();
  const existing = all[key];
  if (existing) {
    return {
      orgId: key,
      features: { ...DEFAULT_CLIENT_PORTAL_FEATURES, ...(existing.features || {}) },
      qrCodes: Array.isArray(existing.qrCodes) ? existing.qrCodes : [],
    };
  }
  return {
    orgId: key,
    features: { ...DEFAULT_CLIENT_PORTAL_FEATURES },
    qrCodes: [],
  };
}

export function saveClientPortalSettings(orgId: string, settings: ClientPortalSettings): void {
  const key = orgId || "default";
  const all = readAllSettings();
  all[key] = { ...settings, orgId: key };
  writeAllSettings(all);
}

export function findClientPortalQRCode(
  qrId?: string | null,
  orgId?: string | null
): { qr: ClientPortalQRCode; orgId: string } | null {
  if (!qrId) return null;
  const all = readAllSettings();
  if (orgId && all[orgId]) {
    const match = (all[orgId].qrCodes || []).find((q) => q.id === qrId);
    if (match) return { qr: match, orgId };
  }
  for (const [key, val] of Object.entries(all)) {
    const match = (val?.qrCodes || []).find((q) => q.id === qrId);
    if (match) return { qr: match, orgId: key };
  }
  return null;
}

export function useClientPortalSettings(orgId?: string) {
  const effectiveOrgId = orgId || "default";
  const [settings, setSettings] = useState<ClientPortalSettings>(() =>
    getClientPortalSettings(effectiveOrgId)
  );

  useEffect(() => {
    setSettings(getClientPortalSettings(effectiveOrgId));
    const handleUpdate = () => {
      setSettings(getClientPortalSettings(effectiveOrgId));
    };
    window.addEventListener(CLIENT_PORTAL_SETTINGS_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(CLIENT_PORTAL_SETTINGS_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [effectiveOrgId]);

  const updateFeatures = useCallback(
    (patch: Partial<ClientPortalFeaturesConfig>) => {
      const current = getClientPortalSettings(effectiveOrgId);
      const updated: ClientPortalSettings = {
        ...current,
        features: { ...current.features, ...patch },
      };
      saveClientPortalSettings(effectiveOrgId, updated);
      setSettings(updated);
    },
    [effectiveOrgId]
  );

  const addQRCode = useCallback(
    (qr: Omit<ClientPortalQRCode, "id" | "createdAt">) => {
      const current = getClientPortalSettings(effectiveOrgId);
      const newQR: ClientPortalQRCode = {
        ...qr,
        id: `qr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toLocaleDateString(),
      };
      const updated: ClientPortalSettings = {
        ...current,
        qrCodes: [newQR, ...current.qrCodes],
      };
      saveClientPortalSettings(effectiveOrgId, updated);
      setSettings(updated);
      return newQR;
    },
    [effectiveOrgId]
  );

  const removeQRCode = useCallback(
    (qrId: string) => {
      const current = getClientPortalSettings(effectiveOrgId);
      const updated: ClientPortalSettings = {
        ...current,
        qrCodes: current.qrCodes.filter((q) => q.id !== qrId),
      };
      saveClientPortalSettings(effectiveOrgId, updated);
      setSettings(updated);
    },
    [effectiveOrgId]
  );

  return {
    settings,
    updateFeatures,
    addQRCode,
    removeQRCode,
  };
}
