/**
 * clientsStore.ts
 * Path: src/lib/clientsStore.ts
 *
 * Centralized, reactive Client store for MantraAssist.
 * Shared across Clients.tsx, Appointments.tsx, Deals.tsx, and AI Receptionist.
 */

import { useState, useEffect } from "react";
import { initialClients as canonicalClients, type Client } from "../data/canonicalClients";
import { getStoredProcesses, DEMO_PATIENT_PORTAL_PROCESS_ID } from "./useProcessStore";
import { checkPaymentStageGate, capturePaymentStageSnapshot } from "./paymentGate";
import { isDemoMantraActive, isFreshWorkspace } from "./onboardingWorkspace";

export type { Client };
export const CLIENTS_STORE_EVENT = "clientsStore_updated";
export const CLIENTS_STORAGE_KEY = "clients";
export const CLIENTS_CHANNEL_NAME = "clients_store_broadcast_channel";

let broadcastChannel: BroadcastChannel | null = null;
if (typeof window !== "undefined" && "BroadcastChannel" in window) {
  try {
    broadcastChannel = new BroadcastChannel(CLIENTS_CHANNEL_NAME);
  } catch (e) {
    console.warn("BroadcastChannel not supported:", e);
  }
}

function resolveActiveOrgInfo(): { id: string; name: string } {
  if (typeof window === "undefined") return { id: "eye-mantra", name: "Eye Mantra New" };
  const id =
    window.localStorage?.getItem("mantra_active_org_id_v1") ||
    window.localStorage?.getItem("signup_org_id") ||
    "eye-mantra";
  try {
    const rawOrgs = window.localStorage?.getItem("mantra_organizations_v1");
    if (rawOrgs) {
      const orgs = JSON.parse(rawOrgs);
      if (Array.isArray(orgs)) {
        const match = orgs.find((o: any) => o.id === id);
        if (match) return { id: match.id, name: match.name || "" };
      }
    }
  } catch {}
  return {
    id,
    name:
      id === "demo"
        ? "Demo Mantra Care"
        : id === "eye-mantra"
        ? "Eye Mantra New"
        : id === "therapy-care"
        ? "Therapy Care"
        : "",
  };
}

function getOrgClientsStorageKey(orgId: string, orgName?: string): string {
  if (orgId === "demo" || (orgName || "").toLowerCase().includes("demo mantra")) {
    return "clients_demo";
  }
  return `clients_${orgId}`;
}

export function getDefaultClientsForOrg(orgId: string, orgName?: string): Client[] {
  const lowerName = (orgName || "").toLowerCase();
  if (orgId === "demo" || lowerName.includes("demo mantra")) {
    return canonicalClients.slice(0, 20).map((c) => ({ ...c, orgId: "demo" } as Client));
  }
  if (orgId === "eye-mantra" || lowerName.includes("eye mantra")) {
    return canonicalClients.slice(20, 40).map((c) => ({ ...c, orgId: "eye-mantra" } as Client));
  }
  if (orgId === "therapy-care" || lowerName.includes("therapy care")) {
    const usCities = ["Austin, TX", "Seattle, WA", "Boston, MA"];
    return canonicalClients.slice(20, 30).map((c, idx) => ({
      ...c,
      id: `TC-${String(idx + 1).padStart(3, "0")}`,
      orgId: "therapy-care",
      location: usCities[idx % usCities.length],
    } as Client));
  }
  return [];
}

function ensureOrgIsolationMigrated(): void {
  if (typeof window === "undefined") return;
  try {
    if (!window.localStorage?.getItem("clients_therapy-care")) {
      const tcDefaults = getDefaultClientsForOrg("therapy-care", "Therapy Care");
      window.localStorage?.setItem("clients_therapy-care", JSON.stringify(tcDefaults));
    }
    if (window.localStorage?.getItem("mantra_clients_org_isolated_v1")) return;
    const demoDefaults = getDefaultClientsForOrg("demo", "Demo Mantra Care");
    const eyeDefaults = getDefaultClientsForOrg("eye-mantra", "Eye Mantra New");

    // Preserve any user-created non-canonical contacts if present in legacy stores
    const canonicalIds = new Set(canonicalClients.map((c) => c.id));
    let customDemo: Client[] = [];
    try {
      const rawDemo = window.localStorage?.getItem("clients_demo");
      if (rawDemo) {
        const parsed = JSON.parse(rawDemo);
        if (Array.isArray(parsed)) {
          customDemo = parsed.filter((c: Client) => !canonicalIds.has(c.id));
        }
      }
    } catch {}

    window.localStorage?.setItem("clients_demo", JSON.stringify([...customDemo, ...demoDefaults]));

    const existingEye = window.localStorage?.getItem("clients_eye-mantra");
    if (!existingEye) {
      window.localStorage?.setItem("clients_eye-mantra", JSON.stringify(eyeDefaults));
    }

    const existingTc = window.localStorage?.getItem("clients_therapy-care");
    if (!existingTc) {
      const tcDefaults = getDefaultClientsForOrg("therapy-care", "Therapy Care");
      window.localStorage?.setItem("clients_therapy-care", JSON.stringify(tcDefaults));
    }

    window.localStorage?.setItem("mantra_clients_org_isolated_v1", "1");
  } catch {}
}

export function getStoredClients(): Client[] {
  if (typeof window === "undefined") return canonicalClients.slice(0, 20);
  ensureOrgIsolationMigrated();
  const { id, name } = resolveActiveOrgInfo();
  return getStoredClientsForOrg(id, name);
}

export function saveStoredClients(clients: Client[]): void {
  if (typeof window === "undefined") return;
  try {
    const { id, name } = resolveActiveOrgInfo();
    const orgKey = getOrgClientsStorageKey(id, name);
    const serialized = JSON.stringify(clients);
    window.localStorage?.setItem(orgKey, serialized);
    window.localStorage?.setItem(CLIENTS_STORAGE_KEY, serialized);
    window.sessionStorage?.setItem(CLIENTS_STORAGE_KEY, serialized);
    window.dispatchEvent(new CustomEvent(CLIENTS_STORE_EVENT, { detail: clients }));
    broadcastChannel?.postMessage({ type: CLIENTS_STORE_EVENT, count: clients.length });
  } catch (err) {
    console.error("Failed to save clients:", err);
  }
}

export function addOrUpdateClient(data: Partial<Client> & { name: string }): Client {
  const currentClients = getStoredClients();
  const cleanName = data.name.trim();
  const cleanPhone = (data.phone || (data as any).phoneNumber || "").replace(/\D/g, "");
  const normName = cleanName.toLowerCase().replace(/\s+/g, " ").trim();
  const normPhone = cleanPhone.length >= 7 ? cleanPhone.slice(-10) : cleanPhone;

  // Look for existing client by ID, OR by (normalized name AND normalized phone)
  const existingIndex = currentClients.findIndex((c) => {
    if (data.id && c.id === data.id) return true;
    const cNormName = (c.name || "").toLowerCase().replace(/\s+/g, " ").trim();
    const cPhoneRaw = (c.phone || (c as any).phoneNumber || "").replace(/\D/g, "");
    const cNormPhone = cPhoneRaw.length >= 7 ? cPhoneRaw.slice(-10) : cPhoneRaw;

    if (normName && cNormName && normName === cNormName) {
      if (normPhone && cNormPhone) {
        return normPhone === cNormPhone;
      }
      return true;
    }
    return false;
  });

  const todayStr = new Date().toISOString().split("T")[0];

  if (existingIndex !== -1) {
    const existing = currentClients[existingIndex];
    const cNormName = (existing.name || "").toLowerCase().replace(/\s+/g, " ").trim();
    const finalName = (normName && cNormName && normName === cNormName) ? existing.name : (cleanName || existing.name);

    const updated: Client = {
      ...existing,
      ...data,
      id: existing.id,
      name: finalName,
      phone: data.phone || existing.phone,
      email: data.email || existing.email,
      responsible: data.responsible || existing.responsible || "John Smith",
      processes: data.processes && data.processes.length > 0 ? data.processes : existing.processes,
      stage: data.stage || existing.stage,
      lastContact: todayStr,
      status: data.status || existing.status || "Active",
    };
    currentClients[existingIndex] = updated;
    // Move updated client to the top of the list for immediate visibility
    const [moved] = currentClients.splice(existingIndex, 1);
    currentClients.unshift(moved);
    saveStoredClients(currentClients);
    return updated;
  }

  // Generate new ID (e.g. CL-035)
  const maxNumericId = currentClients.reduce((max, c) => {
    const match = c.id?.match(/^CL-(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      return num > max ? num : max;
    }
    return max;
  }, 30);
  const newId = (data.id && data.id !== "new" && data.id.trim() !== "") ? data.id : `CL-${String(maxNumericId + 1).padStart(3, "0")}`;

  const newClient: Client = {
    id: newId,
    name: cleanName,
    email: data.email || "",
    phone: data.phone || "",
    country: data.country || (data.phone?.startsWith("+1") ? "US" : "IN"),
    countryCode: data.countryCode || (data.phone?.startsWith("+1") ? "+1" : "+91"),
    countryFlag: data.countryFlag || (data.phone?.startsWith("+1") ? "🇺🇸" : "🇮🇳"),
    processes: data.processes && data.processes.length > 0 ? data.processes : ["Appointment Scheduling"],
    stage: data.stage || "Confirmed",
    responsible: data.responsible || "John Smith",
    lastContact: todayStr,
    status: data.status || "Active",
    location: data.location || "Mumbai, India",
    companyName: data.companyName,
    jobPosition: data.jobPosition,
    numberOfEmployees: data.numberOfEmployees,
  };

  currentClients.unshift(newClient);
  saveStoredClients(currentClients);
  return newClient;
}

export function deleteStoredClient(id: string): void {
  const currentClients = getStoredClients();
  const filtered = currentClients.filter((c) => c.id !== id);
  saveStoredClients(filtered);
}

/**
 * Move a client to a target stage in a process (e.g. "Patient Encounter")
 * and notifies all listeners, patient portal views, and call logs.
 */
export function moveClientToStage(
  clientId: string,
  targetStageIdOrName: string,
  processIdOrName?: string
): Client | null {
  if (!clientId || !targetStageIdOrName) return null;
  const currentClients = getStoredClients();
  const index = currentClients.findIndex(
    (c) => c.id === clientId || c.name?.toLowerCase() === clientId.toLowerCase()
  );
  if (index === -1) {
    console.warn(`[clientsStore] moveClientToStage: Client "${clientId}" not found.`);
    return null;
  }

  const client = currentClients[index];

  // Enforce shared Payment stage gate before moving client out of a Payment stage
  const currentStageName = client.stage;
  const gate = checkPaymentStageGate({
    recordType: "client",
    recordId: client.id,
    processId: processIdOrName,
    fromStageId: currentStageName,
    toStageId: targetStageIdOrName,
    targetStageName: targetStageIdOrName,
  });
  if (!gate.allowed) {
    console.warn(`[clientsStore] moveClientToStage blocked by Payment gate: ${gate.message}`);
    return null;
  }

  // Dynamically resolve target process and stage name
  let targetProcessName = "Patient Encounter";
  let targetStageName = targetStageIdOrName;

  try {
    const allProcesses = getStoredProcesses();
    const targetProcess = allProcesses.find(
      (p: any) =>
        p.id === processIdOrName ||
        p.name === processIdOrName ||
        p.id === DEMO_PATIENT_PORTAL_PROCESS_ID ||
        p.name === "Patient Encounter"
    );

    if (targetProcess) {
      targetProcessName = targetProcess.name || "Patient Encounter";
      if (Array.isArray(targetProcess.stages)) {
        const q = targetStageIdOrName.trim().toLowerCase();
        const matched = targetProcess.stages.find(
          (s: any) =>
            s.id?.toLowerCase() === q ||
            s.name?.toLowerCase() === q ||
            s.name?.toLowerCase().includes(q) ||
            q.includes(s.name?.toLowerCase())
        );
        if (matched) {
          targetStageName = matched.name;
        }
      }
    }
  } catch (err) {
    console.warn("[clientsStore] Could not load process definitions for stage resolution:", err);
  }

  const existingProcesses = Array.isArray(client.processes) ? [...client.processes] : [];
  if (targetProcessName && !existingProcesses.includes(targetProcessName)) {
    existingProcesses.push(targetProcessName);
  }

  const updatedClient: Client = {
    ...client,
    stage: targetStageName,
    processes: existingProcesses,
  };
  const destGate = checkPaymentStageGate({
    recordType: "client",
    recordId: client.id,
    processId: processIdOrName,
    fromStageId: targetStageName,
  });
  if (destGate.fromStage?.stageCategory === "payment") {
    capturePaymentStageSnapshot("client", client.id, destGate.fromStage.id);
  }

  currentClients[index] = updatedClient;
  saveStoredClients(currentClients);

  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(
        new CustomEvent("patient_portal_client_changed", { detail: updatedClient.id })
      );
    } catch {}
  }

  return updatedClient;
}

/**
 * Reactive React Hook for subscribing to the live Client Store.
 */
export function normalizePhoneDigits(raw?: string): string {
  return (raw || "").replace(/\D/g, "");
}

export function findClientsByPhone(clients: Client[], rawPhone?: string): Client[] {
  const digits = normalizePhoneDigits(rawPhone);
  if (!digits || digits.length < 7) return [];
  const last10 = digits.length > 10 ? digits.slice(-10) : digits;
  return clients.filter((c) => {
    const cDigits = normalizePhoneDigits(c.phone || (c as any).phoneNumber);
    if (!cDigits || cDigits.length < 7) return false;
    const cLast10 = cDigits.length > 10 ? cDigits.slice(-10) : cDigits;
    return cDigits === digits || cLast10 === last10 || cDigits.endsWith(digits) || digits.endsWith(cDigits);
  });
}

export function getStoredClientsForOrg(orgId: string, orgName?: string): Client[] {
  if (typeof window === "undefined") return getDefaultClientsForOrg(orgId, orgName);
  ensureOrgIsolationMigrated();
  const orgKey = getOrgClientsStorageKey(orgId, orgName);
  try {
    const raw = window.localStorage?.getItem(orgKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    const signupOrgId = window.localStorage?.getItem("signup_org_id");
    if (signupOrgId === orgId) {
      const signupRaw = window.localStorage?.getItem("clients_signup");
      if (signupRaw) {
        const parsed = JSON.parse(signupRaw);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {
    // ignore parse errors
  }
  const defaults = getDefaultClientsForOrg(orgId, orgName);
  if (defaults.length > 0) {
    try {
      window.localStorage?.setItem(orgKey, JSON.stringify(defaults));
    } catch {}
  }
  return defaults;
}

export interface CrossOrgClientMatch {
  client: Client;
  orgId: string;
  orgName: string;
}

export function findClientsAcrossAllOrgs(
  organizations: Array<{ id: string; name: string }>,
  rawInput: string
): CrossOrgClientMatch[] {
  const clean = rawInput.trim().toLowerCase();
  if (!clean) return [];

  const results: CrossOrgClientMatch[] = [];
  const seenOrgClient = new Set<string>();

  for (const org of organizations) {
    const orgClients = getStoredClientsForOrg(org.id, org.name);
    const byPhone = findClientsByPhone(orgClients, rawInput);
    const byIdOrEmail = orgClients.filter(
      (c) =>
        c.id.toLowerCase() === clean ||
        (c.email && c.email.toLowerCase() === clean)
    );
    const merged = [...byIdOrEmail, ...byPhone];
    for (const c of merged) {
      const key = `${org.id}::${c.id}`;
      if (!seenOrgClient.has(key)) {
        seenOrgClient.add(key);
        results.push({ client: c, orgId: org.id, orgName: org.name });
      }
    }
  }

  return results;
}

export function useClients() {
  const [clients, setClients] = useState<Client[]>(() => getStoredClients());

  useEffect(() => {
    const handleUpdate = () => {
      const fresh = getStoredClients();
      setClients((prev) => {
        if (prev.length === fresh.length && JSON.stringify(prev) === JSON.stringify(fresh)) {
          return prev;
        }
        return fresh;
      });
    };

    window.addEventListener(CLIENTS_STORE_EVENT, handleUpdate);
    window.addEventListener("organizationChanged", handleUpdate);
    window.addEventListener("mantra_organization_changed", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener(CLIENTS_STORE_EVENT, handleUpdate);
      window.removeEventListener("organizationChanged", handleUpdate);
      window.removeEventListener("mantra_organization_changed", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  return {
    clients,
    setClients: (newClients: Client[] | ((prev: Client[]) => Client[])) => {
      if (typeof newClients === "function") {
        const updated = newClients(getStoredClients());
        saveStoredClients(updated);
        setClients(updated);
      } else {
        saveStoredClients(newClients);
        setClients(newClients);
      }
    },
    addClient: addOrUpdateClient,
    deleteClient: deleteStoredClient,
  };
}
