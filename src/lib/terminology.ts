/**
 * Industry terminology map.
 *
 * The UI stays industry-neutral by default. An industry category can override
 * individual labels (e.g. Healthcare calls an online session a "Teleconsultation").
 * The *integration category* is always "Video Meetings" regardless of industry.
 */
export type TermKey = "sessionOnline" | "sessionInPerson" | "client" | "appointment";

const DEFAULT_TERMS: Record<TermKey, string> = {
  sessionOnline: "Online (Video meeting)",
  sessionInPerson: "In-Person",
  client: "Client",
  appointment: "Appointment",
};

const INDUSTRY_OVERRIDES: Record<string, Partial<Record<TermKey, string>>> = {
  Healthcare: {
    sessionOnline: "Online (Teleconsultation)",
    client: "Patient",
  },
  "Wellness & Lifestyle": {
    sessionOnline: "Online (Virtual session)",
  },
};

export function getTerm(key: TermKey, industryCategory?: string | null): string {
  const override = industryCategory ? INDUSTRY_OVERRIDES[industryCategory]?.[key] : undefined;
  return override ?? DEFAULT_TERMS[key];
}

export type SessionMode = "in-person" | "online";

export function getSessionModeLabel(mode: SessionMode, industryCategory?: string | null): string {
  return getTerm(mode === "online" ? "sessionOnline" : "sessionInPerson", industryCategory);
}
