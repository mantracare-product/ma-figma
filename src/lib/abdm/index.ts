import { createMockAbdmService, type MockStorage } from "./mockService";
import { clientDirectory } from "./patientDirectory";
import type { AbdmGateway } from "./gateway";
import type { AbdmOrgSettings } from "./types";

export * from "./types";
export * from "./m4MasterData";
export * from "./m4Registry";
export type { AbdmGateway } from "./gateway";
export type { AbdmService } from "./service";
export { CONSENT_PLACEHOLDER } from "./sampleData";
export { GENDER_LABEL, nextPatientId, updateClientRecord } from "./patientDirectory";

const memory = new Map<string, string>();
const storage: MockStorage =
  typeof window !== "undefined"
    ? window.localStorage
    : { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v) };

/** Swap this one line for a backend client when it exists. */
export const abdm: AbdmGateway = createMockAbdmService({
  storage,
  patients: clientDirectory,
  // Testing aid: set mantra_abdm_clock_offset_min (minutes) in local storage to move the mock's clock,
  // for example 61 to see a Scan and Share token expire.
  now: () => {
    const offset = Number(storage.getItem("mantra_abdm_clock_offset_min") || 0);
    return new Date(Date.now() + (Number.isFinite(offset) ? offset : 0) * 60_000);
  },
});

export const isIndia = (country?: string) => /^(india|in)$/i.test((country ?? "").trim());

/** ABDM features show when enabled in Integrations -> Medical Compliances -> ABDM. */
export const isAbdmOn = (_country: string | undefined, settings: AbdmOrgSettings | null) =>
  !!settings?.enabled;

const ABDM_CATEGORIES_KEY = "mantra_abdm_contact_categories_v1";
export const ABDM_CATEGORIES_EVENT = "mantra-abdm-categories-updated";

export function getAbdmTargetCategories(orgId: string): string[] {
  try {
    const raw = storage.getItem(ABDM_CATEGORIES_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const list = map?.[orgId];
    return Array.isArray(list) && list.length > 0 ? list : ["Patient"];
  } catch {
    return ["Patient"];
  }
}

export function setAbdmTargetCategories(orgId: string, categories: string[]): void {
  try {
    const raw = storage.getItem(ABDM_CATEGORIES_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[orgId] = categories.length > 0 ? categories : ["Patient"];
    storage.setItem(ABDM_CATEGORIES_KEY, JSON.stringify(map));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(ABDM_CATEGORIES_EVENT));
    }
  } catch {
    // ignore storage errors
  }
}
