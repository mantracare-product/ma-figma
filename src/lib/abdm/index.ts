import { createMockAbdmService, type MockStorage } from "./mockService";
import { clientDirectory } from "./patientDirectory";
import type { AbdmService } from "./service";
import type { AbdmOrgSettings } from "./types";

export * from "./types";
export type { AbdmService } from "./service";
export { CONSENT_PLACEHOLDER } from "./sampleData";
export { GENDER_LABEL, nextPatientId, updateClientRecord } from "./patientDirectory";

const memory = new Map<string, string>();
const storage: MockStorage =
  typeof window !== "undefined"
    ? window.localStorage
    : { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v) };

/** Swap this one line for a backend client when it exists. */
export const abdm: AbdmService = createMockAbdmService({ storage, patients: clientDirectory });

export const isIndia = (country?: string) => /^(india|in)$/i.test((country ?? "").trim());

/** ABDM features show only for an Indian organization that is both allowed and switched on. */
export const isAbdmOn = (country: string | undefined, settings: AbdmOrgSettings | null) =>
  isIndia(country) && !!settings?.allowedByPlatform && !!settings.enabled;
