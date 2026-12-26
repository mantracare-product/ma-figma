/** Connects the mock to the app's browser patient store. A real backend owns this. */
import { getStoredClientsForOrg, getStoredClients, saveStoredClients, type Client } from "../clientsStore";
import { ABDM_STORAGE_KEY } from "./mockService";
import type { AbhaProfile, PatientDirectory } from "./types";

export const GENDER_LABEL = { M: "Male", F: "Female", O: "Other" } as const;

/** IDs that hold an ABHA link, including records deleted since. */
function linkedIds(): string[] {
  try {
    const all = JSON.parse(window.localStorage.getItem(ABDM_STORAGE_KEY) || "{}");
    return Object.values<any>(all).flatMap((org) => (org.links ?? []).map((l: any) => l.patientId));
  } catch {
    return [];
  }
}

export function nextPatientId(existing: Array<{ id: string }>, reserved: string[] = linkedIds()): string {
  const max = [...existing.map((c) => c.id), ...reserved].reduce(
    (m, id) => Math.max(m, Number(/^CL-(\d+)$/i.exec(id ?? "")?.[1] ?? 0)),
    30
  );
  return `CL-${String(max + 1).padStart(3, "0")}`;
}

export function updateClientRecord(patientId: string, patch: Partial<Client>): void {
  saveStoredClients(getStoredClients().map((c) => (c.id === patientId ? { ...c, ...patch } : c)));
}

export const clientDirectory: PatientDirectory = {
  list: (orgId) => getStoredClientsForOrg(orgId),
  createFromAbha(_orgId: string, profile: AbhaProfile) {
    // The queue only runs for the active organization, which is what the store saves to.
    const clients = getStoredClients();
    const client: Client = {
      id: nextPatientId(clients),
      name: profile.name,
      email: "",
      phone: `+91 ${profile.mobile}`,
      country: "IN",
      countryCode: "+91",
      countryFlag: "🇮🇳",
      processes: ["Patient Intake"],
      stage: "Initial Contact",
      lastContact: new Date().toISOString().split("T")[0],
      status: "Active",
      source: "ABHA Scan and Share",
      gender: GENDER_LABEL[profile.gender],
      dateOfBirth: profile.dateOfBirth,
      address: profile.address,
      district: profile.district,
      state: profile.state,
      pinCode: profile.pinCode,
    };
    saveStoredClients([client, ...clients]);
    return client.id;
  },
};
