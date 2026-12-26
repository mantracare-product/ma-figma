import { useEffect, useState } from "react";
import { INDIA_PAYERS, POPULAR_PAYERS, type ClaimPayer } from "./claimsStore";

export interface AdminPayer extends ClaimPayer {
  region: "US" | "IN";
  policies: string[];
  active: boolean;
  updatedAt: string;
}

export const ADMIN_PAYERS_KEY = "mantra_admin_payers_v1";
export const ADMIN_PAYERS_EVENT = "mantra-admin-payers-updated";

const DEFAULT_US_POLICIES = ["Gold PPO", "Silver HMO", "HDHP Saver", "PPO", "HMO"];
const DEFAULT_IN_POLICIES = ["Individual Health", "Family Floater", "Corporate Group"];

function seedAdminPayers(): AdminPayer[] {
  const now = "2026-01-01T00:00:00.000Z";
  return [
    ...POPULAR_PAYERS.map((p) => ({
      ...p,
      region: "US" as const,
      policies: DEFAULT_US_POLICIES,
      active: true,
      updatedAt: now,
    })),
    ...INDIA_PAYERS.map((p) => ({
      ...p,
      region: "IN" as const,
      policies: DEFAULT_IN_POLICIES,
      active: true,
      updatedAt: now,
    })),
  ];
}

export function getAdminPayers(): AdminPayer[] {
  if (typeof window === "undefined") return seedAdminPayers();
  try {
    const raw = window.localStorage.getItem(ADMIN_PAYERS_KEY);
    if (!raw) return seedAdminPayers();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return seedAdminPayers();
    return parsed;
  } catch {
    return seedAdminPayers();
  }
}

export function getActiveAdminPayers(): AdminPayer[] {
  return getAdminPayers().filter((p) => p.active !== false);
}

function writeAdminPayers(list: AdminPayer[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ADMIN_PAYERS_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent(ADMIN_PAYERS_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function saveAdminPayer(payer: Omit<AdminPayer, "updatedAt"> & { updatedAt?: string }): AdminPayer[] {
  const list = getAdminPayers();
  const nextItem: AdminPayer = {
    ...payer,
    active: payer.active !== false,
    policies: Array.isArray(payer.policies) ? payer.policies : [],
    updatedAt: new Date().toISOString(),
  };
  const idx = list.findIndex((x) => x.id === nextItem.id);
  const next = idx >= 0 ? list.map((x, i) => (i === idx ? nextItem : x)) : [nextItem, ...list];
  writeAdminPayers(next);
  return next;
}

export function toggleAdminPayerActive(id: string, active: boolean): AdminPayer[] {
  const list = getAdminPayers();
  const next = list.map((p) =>
    p.id === id ? { ...p, active, updatedAt: new Date().toISOString() } : p
  );
  writeAdminPayers(next);
  return next;
}

export function deleteAdminPayer(id: string): AdminPayer[] {
  const next = getAdminPayers().filter((p) => p.id !== id);
  writeAdminPayers(next);
  return next;
}

export function useAdminPayers() {
  const [payers, setPayers] = useState<AdminPayer[]>(() => getAdminPayers());

  useEffect(() => {
    const refresh = () => setPayers(getAdminPayers());
    refresh();
    window.addEventListener(ADMIN_PAYERS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(ADMIN_PAYERS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return payers;
}
