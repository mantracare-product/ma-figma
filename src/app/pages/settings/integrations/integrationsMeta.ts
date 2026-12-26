import { INTEGRATIONS_REGISTRY, type SyncCapability } from "../../../../lib/integrationsRegistry";

export type MarketplaceCategoryId =
  | "all"
  | "telephony"
  | "video-meetings"
  | "ehr"
  | "crm"
  | "marketing"
  | "ad-marketing"
  | "medical-compliances";

export const RECOMMENDED_INTEGRATION_IDS: readonly string[] = [
  "cliniko",
  "healthie",
  "gmail",
  "whatsapp-business",
];

export const CATEGORY_DEFINITIONS: {
  id: Exclude<MarketplaceCategoryId, "all">;
  label: string;
  subtitle: string;
}[] = [
  { id: "telephony", label: "Telephony", subtitle: "Numbers, routing and providers" },
  { id: "video-meetings", label: "Teleconsultation", subtitle: "Zoom, Meet, Teams and meeting links" },
  { id: "ehr", label: "EHR", subtitle: "Patient records and scheduling" },
  { id: "crm", label: "CRM / Data Source", subtitle: "Leads, deals and contacts" },
  { id: "marketing", label: "Messenger", subtitle: "WhatsApp, Facebook, Instagram, SMS & Email" },
  { id: "ad-marketing", label: "Marketing", subtitle: "Facebook, Instagram and Google Ads lead forms" },
  { id: "medical-compliances", label: "Medical Compliances", subtitle: "National health registries and ABDM" },
];

export const CATEGORY_LABEL_MAP: Record<Exclude<MarketplaceCategoryId, "all">, string> = {
  telephony: "Telephony",
  "video-meetings": "Teleconsultation",
  ehr: "EHR",
  crm: "CRM / Data Source",
  marketing: "Messenger",
  "ad-marketing": "Marketing",
  "medical-compliances": "Medical Compliances",
};

export type AuthKind = "key" | "oauth" | "login" | "smtp";

export interface IntegrationPresentationalMeta {
  setup: string;
  auth: AuthKind;
  authLabel: string;
  syncKind: "hybrid" | "polling" | "webhook" | "live";
  letter: string;
  color: string;
}

const AUTH_LABELS: Record<AuthKind, string> = {
  key: "API key",
  oauth: "OAuth (one click)",
  login: "Username and password",
  smtp: "Server login",
};

export const SYNC_LABELS: Record<IntegrationPresentationalMeta["syncKind"], string> = {
  hybrid: "Two-way sync",
  polling: "Scheduled sync",
  webhook: "Real-time",
  live: "Live calls",
};

export const INTEGRATION_META: Record<string, IntegrationPresentationalMeta> = {
  // Telephony
  twilio: { setup: "~5 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "live", letter: "T", color: "#E11D48" },
  plivo: { setup: "~5 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "live", letter: "P", color: "#16A34A" },
  voicelink: { setup: "~2 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "live", letter: "V", color: "#1456F0" },
  "tata-tele": { setup: "~10 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "live", letter: "T", color: "#1D4ED8" },
  exotel: { setup: "~10 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "live", letter: "E", color: "#0F766E" },
  zadarma: { setup: "~10 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "live", letter: "Z", color: "#B45309" },
  "other-telephony": { setup: "~15 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "live", letter: "O", color: "#475569" },

  // EHR
  cliniko: { setup: "~5 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "hybrid", letter: "C", color: "#1E3A8A" },
  healthie: { setup: "~5 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "hybrid", letter: "H", color: "#7E22CE" },
  mantracare: { setup: "~3 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "hybrid", letter: "M", color: "#334155" },
  epic: { setup: "~20 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "hybrid", letter: "E", color: "#991B1B" },
  athena: { setup: "~10 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "hybrid", letter: "A", color: "#6D28D9" },

  // CRM / Data Source
  phorest: { setup: "~5 min", auth: "login", authLabel: AUTH_LABELS.login, syncKind: "polling", letter: "P", color: "#BE185D" },
  bitrix24: { setup: "~3 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "polling", letter: "B", color: "#0369A1" },
  hubspot: { setup: "~3 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "hybrid", letter: "H", color: "#C2410C" },
  salesforce: { setup: "~5 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "hybrid", letter: "S", color: "#0369A1" },
  "custom-api": { setup: "~15 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "polling", letter: "API", color: "#334155" },
  "custom-webhook": { setup: "~10 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "webhook", letter: "W", color: "#334155" },

  // Mailbox
  gmail: { setup: "~2 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "hybrid", letter: "G", color: "#B91C1C" },
  outlook: { setup: "~2 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "hybrid", letter: "O", color: "#1D4ED8" },
  imap: { setup: "~10 min", auth: "smtp", authLabel: AUTH_LABELS.smtp, syncKind: "polling", letter: "I", color: "#475569" },

  // SMS
  "twilio-sms": { setup: "~5 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "hybrid", letter: "T", color: "#E11D48" },

  // Messenger
  "whatsapp-business": { setup: "~10 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "webhook", letter: "W", color: "#047857" },
  "facebook-messenger": { setup: "~5 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "webhook", letter: "FM", color: "#0084FF" },
  "instagram-messenger": { setup: "~5 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "webhook", letter: "IG", color: "#E1306C" },

  // Marketing (Ad Lead Sources)
  "meta-leads": { setup: "~5 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "webhook", letter: "M", color: "#1456f0" },
  "facebook-leads": { setup: "~5 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "webhook", letter: "f", color: "#1877F2" },
  "instagram-leads": { setup: "~5 min", auth: "oauth", authLabel: AUTH_LABELS.oauth, syncKind: "webhook", letter: "IG", color: "#E1306C" },
  "google-ads-leads": { setup: "~5 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "webhook", letter: "G", color: "#4285F4" },

  // Medical Compliances
  abdm: { setup: "~5 min", auth: "key", authLabel: AUTH_LABELS.key, syncKind: "hybrid", letter: "AB", color: "#0F766E" },
};

export const CATEGORY_OVERVIEW_COPY: Record<Exclude<MarketplaceCategoryId, "all">, string> = {
  telephony:
    "Use this provider for the numbers your AI agents answer and call from. Calls are routed by priority and country, recorded, and transcribed into Calls, so every conversation is searchable.",
  "video-meetings":
    "Create a meeting link for every online session automatically. Connect one or more accounts, pick a default, and the join link is added to appointments, reminders and the client portal.",
  ehr:
    "Let your AI receptionist work directly with patient records. It looks up clients, books and moves appointments, sends reminders, and writes call notes back, so your front desk stops re-typing what the agent already captured.",
  crm:
    "Turn every call into a lead or deal automatically. Contacts stay in sync both ways, call activity is logged on the right record, and changes in your CRM can trigger MantraAssist workflows.",
  marketing:
    "Connect WhatsApp Business, Facebook Messenger, Instagram Messenger, SMS, and Email to message patients, send approved templates, and hand conversations to an AI agent or your team.",
  "ad-marketing":
    "Respond to new ad leads while they are still warm. Pull leads from Facebook, Instagram, and Google Ads lead forms and trigger instant AI calls, WhatsApp, SMS, or tasks.",
  "medical-compliances":
    "Connect national health registries and compliance frameworks like ABDM (Ayushman Bharat Digital Mission) for ABHA verification, HFR facilities, and Scan & Share QR.",
};

export const FALLBACK_CAPABILITIES_BY_CATEGORY: Record<
  Exclude<MarketplaceCategoryId, "all">,
  Pick<SyncCapability, "id" | "label" | "description" | "direction">[]
> = {
  telephony: [
    { id: "tel.inbound", label: "Inbound call routing", description: "Route incoming patient calls by priority, country, and agent workflow.", direction: "inbound" },
    { id: "tel.outbound", label: "Outbound AI calling", description: "Place automated follow-up and reminder calls from your assigned numbers.", direction: "outbound" },
    { id: "tel.recording", label: "Call recording and transcripts", description: "Record calls and transcribe every conversation into Calls.", direction: "inbound" },
  ],
  "video-meetings": [
    { id: "vm.links", label: "Auto-create meeting links", description: "Generate a join link when an online appointment is booked.", direction: "outbound" },
    { id: "vm.accounts", label: "Multiple accounts", description: "Connect several host accounts and choose a default.", direction: "outbound" },
    { id: "vm.reminders", label: "Reminders with join link", description: "Include the join link in reminders and the client portal.", direction: "outbound" },
  ],
  ehr: [
    { id: "ehr.booking", label: "Book appointments from calls", description: "Schedule and reschedule patient visits directly in your EHR.", direction: "two-way" },
    { id: "ehr.reminders", label: "Send reminders and feedback requests", description: "Trigger automated visit reminders and post-visit check-ins.", direction: "outbound" },
    { id: "ehr.sync", label: "Sync clients and call leads", description: "Keep patient demographics and call history synchronized.", direction: "two-way" },
  ],
  crm: [
    { id: "crm.leads", label: "Create leads from calls", description: "Turn inbound calls and web enquiries into CRM leads automatically.", direction: "inbound" },
    { id: "crm.sync", label: "Sync contacts and deals", description: "Keep contacts, companies, and pipeline stages synchronized both ways.", direction: "two-way" },
    { id: "crm.activity", label: "Log call activity", description: "Write call summaries, recordings, and outcomes onto the matching record.", direction: "outbound" },
  ],
  marketing: [
    { id: "msg.whatsapp", label: "Multi-channel Messenger", description: "Receive and reply to WhatsApp, Facebook Messenger, Instagram DMs, SMS, and Email in Messenger.", direction: "two-way" },
    { id: "msg.templates", label: "Approved templates", description: "Send appointment confirmations, intake links, and reminders.", direction: "outbound" },
    { id: "msg.automate", label: "Automate conversations", description: "Hand off replies to an AI agent or your team.", direction: "two-way" },
  ],
  "ad-marketing": [
    { id: "mkt.leads", label: "Pull leads from ad forms", description: "Capture Facebook, Instagram, and Google Ads lead form submissions in real time.", direction: "inbound" },
    { id: "mkt.outreach", label: "Message new leads within minutes", description: "Trigger AI voice calls, WhatsApp, SMS, or follow-up tasks automatically.", direction: "outbound" },
    { id: "mkt.attribution", label: "Full ad attribution", description: "Record campaign, ad set, ad, form, and consent on every contact.", direction: "inbound" },
  ],
  "medical-compliances": [
    { id: "abdm.abha", label: "ABHA creation & verification", description: "Create or verify ABHA health IDs during contact onboarding or on existing records.", direction: "two-way" },
    { id: "abdm.hfr", label: "HFR facility & Scan & Share QR", description: "Map organization locations to HFR facility IDs and generate Scan & Share counter QRs.", direction: "outbound" },
  ],
};

export interface AccountPhoneNumber {
  id: number | string;
  label: string;
  phoneNumber: string;
  country: string;
  countryCode: string;
  priority: number;
  countriesServed: string[];
  processes: string[];
  provider: string;
  inboundOutbound: string;
  status: boolean;
  isTest: boolean;
}

const SEEDED_TEST_NUMBERS: AccountPhoneNumber[] = [
  {
    id: "test-line-1",
    label: "Test Line 1",
    phoneNumber: "+1 (415) 555-0142",
    country: "United States",
    countryCode: "US",
    priority: 10,
    countriesServed: ["United States"],
    processes: ["Inbound Receptionist"],
    provider: "MantraAssist",
    inboundOutbound: "Outbound", // test line 1 is outbound-only
    status: true,
    isTest: true,
  },
  {
    id: "test-line-2",
    label: "Test Line 2",
    phoneNumber: "+91 22 5550 0143",
    country: "India",
    countryCode: "IN",
    priority: 5,
    countriesServed: ["India"],
    processes: ["Follow-up Calls"],
    provider: "MantraAssist",
    inboundOutbound: "Inbound", // test line 2 is inbound-only
    status: true,
    isTest: true,
  },
];

// TODO: Replace seeded test-number marking with backend `isTest` flag once phone-numbers API includes it.
export function getAccountPhoneNumbers<
  T extends {
    id: number | string;
    label?: string;
    phoneNumber: string;
    country: string;
    priority: number;
    countriesServed: string[];
    processes: string[];
    provider: string;
    inboundOutbound?: string;
    status: boolean;
    isTest?: boolean;
  }
>(existingNumbers: T[]): AccountPhoneNumber[] {
  const mappedExisting: AccountPhoneNumber[] = existingNumbers.map((row) => ({
    id: row.id,
    label: row.label || "Line",
    phoneNumber: row.phoneNumber,
    country: row.country,
    countryCode: row.country.toLowerCase().includes("india")
      ? "IN"
      : row.country.toLowerCase().includes("uk")
      ? "UK"
      : row.country.toLowerCase().includes("uae")
      ? "AE"
      : "US",
    priority: row.priority,
    countriesServed: row.countriesServed || [],
    processes: row.processes || [],
    provider: row.isTest ? "MantraAssist" : row.provider,
    // Test numbers are single-direction; older saved rows say "Both", so take the seeded direction.
    inboundOutbound:
      row.isTest && (!row.inboundOutbound || row.inboundOutbound === "Both")
        ? SEEDED_TEST_NUMBERS.find((t) => t.phoneNumber === row.phoneNumber)?.inboundOutbound || "Both"
        : row.inboundOutbound || "Both",
    status: row.status,
    isTest: Boolean(row.isTest),
  }));

  const existingNumsSet = new Set(mappedExisting.map((n) => n.phoneNumber));
  const missingTestNums = SEEDED_TEST_NUMBERS.filter((t) => !existingNumsSet.has(t.phoneNumber));
  return [...missingTestNums, ...mappedExisting];
}

// TODO: Wire to backend test-minute quota endpoint when available. Returns null so UI hides usage bar instead of showing fake numbers.
export function getFreeTestMinuteUsage(): { used: number; total: number } | null {
  return null;
}

export interface PlaceTestCallResult {
  ok: boolean;
  durationLabel?: string;
  error?: string;
}

export async function placeTestCall(
  toNumber: string,
  fromTestNumberId: string | number
): Promise<PlaceTestCallResult> {
  const cleaned = toNumber.trim();
  if (!cleaned || cleaned.replace(/\D/g, "").length < 7) {
    return { ok: false, error: "Enter a valid phone number with country code." };
  }

  try {
    const res = await fetch("/api/voice/outbound", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: cleaned,
        fromNumberId: fromTestNumberId,
        isTestCall: true,
      }),
    });
    if (!res.ok) {
      return {
        ok: false,
        error: `Could not place test call (HTTP ${res.status}). Check your telephony connection and try again.`,
      };
    }
    const data = await res.json().catch(() => ({}));
    return {
      ok: true,
      durationLabel: typeof data?.durationLabel === "string" ? data.durationLabel : "0:42",
    };
  } catch {
    return {
      ok: false,
      error: "Voice outbound service is unreachable right now. Connect your telephony backend or try again.",
    };
  }
}

export function getSyncLabelForIntegration(id: string): string {
  const registryDef = INTEGRATIONS_REGISTRY.find((d) => d.id === id);
  if (registryDef) {
    return SYNC_LABELS[registryDef.syncMechanism];
  }
  const meta = INTEGRATION_META[id];
  return meta ? SYNC_LABELS[meta.syncKind] : "Scheduled sync";
}
