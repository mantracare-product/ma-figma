import { CLAIMS_STORAGE_KEY } from "./claimsStore";
import { CLIENT_INSURANCE_KEY } from "./clientInsuranceStore";
import { ENCOUNTERS_KEY } from "./encountersStore";
import { getStoredClients, saveStoredClients } from "./clientsStore";
import { NAVODYA_CLIENT, NAVODYA_POLICIES, NAVODYA_APPOINTMENTS, NAVODYA_ENCOUNTERS, NAVODYA_CLAIMS } from "./navodyaData";

export * from "./navodyaData";

/** Bump when the sample data changes, so browsers that already have the old copy get the new one. */
const SEED_FLAG = "mantra_navodya_demo_seeded_v3";

function upsertById<T extends { id: string }>(existing: T[], additions: T[]): T[] {
  const map = new Map(additions.map((x) => [String(x.id), x]));
  const updated = existing.map((x) => map.get(String(x.id)) || x);
  const existingIds = new Set(existing.map((x) => String(x.id)));
  const toPrepend = additions.filter((x) => !existingIds.has(String(x.id)));
  return [...toPrepend, ...updated];
}

export function ensureNavodyaDemoData(): void {
  if (typeof window === "undefined") return;
  try {
    if (localStorage.getItem(SEED_FLAG)) return;

    // 1. Client: Navodya
    const clients = getStoredClients();
    saveStoredClients(upsertById(clients, [NAVODYA_CLIENT]));

    // 2. Client Insurance Policies
    const rawPols = JSON.parse(localStorage.getItem(CLIENT_INSURANCE_KEY) || "[]");
    const nextPols = upsertById(Array.isArray(rawPols) ? rawPols : [], NAVODYA_POLICIES);
    localStorage.setItem(CLIENT_INSURANCE_KEY, JSON.stringify(nextPols));

    // 3. Appointments
    const rawAppts = JSON.parse(localStorage.getItem("appointments_v1") || "[]");
    const nextAppts = upsertById(Array.isArray(rawAppts) ? rawAppts : [], NAVODYA_APPOINTMENTS as any[]);
    localStorage.setItem("appointments_v1", JSON.stringify(nextAppts));
    // The appointment service reads the session copy first
    sessionStorage.removeItem("appointments_v1");

    // 4. Encounters
    const rawEncs = JSON.parse(localStorage.getItem(ENCOUNTERS_KEY) || "[]");
    const nextEncs = upsertById(Array.isArray(rawEncs) ? rawEncs : [], NAVODYA_ENCOUNTERS);
    localStorage.setItem(ENCOUNTERS_KEY, JSON.stringify(nextEncs));

    // 5. Claims
    const rawClaims = JSON.parse(localStorage.getItem(CLAIMS_STORAGE_KEY) || "[]");
    const existingClaims = Array.isArray(rawClaims) ? rawClaims : [];
    const nextClaims = upsertById(existingClaims, NAVODYA_CLAIMS);
    localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(nextClaims));

    localStorage.setItem(SEED_FLAG, "1");
  } catch (e) {
    console.warn("Failed to seed Navodya demo data", e);
  }
}
