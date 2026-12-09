import { useState, useEffect, useCallback } from "react";
import {
  INTEGRATIONS_REGISTRY,
  getStoredIntegrationConfig,
  saveStoredIntegrationConfig,
} from "./integrationsRegistry";

export type MarketplaceCategoryId =
  | "telephony"
  | "ehr"
  | "crm"
  | "mailbox"
  | "sms"
  | "marketing";

export interface MarketplaceCategoryMeta {
  id: MarketplaceCategoryId;
  label: string;
  tileBg: string;
  tileBorder: string;
  tileText: string;
}

export const MARKETPLACE_CATEGORIES: MarketplaceCategoryMeta[] = [
  {
    id: "ehr",
    label: "EHR",
    tileBg: "bg-blue-50/80 hover:bg-blue-50",
    tileBorder: "border-blue-200/80",
    tileText: "text-blue-900",
  },
  {
    id: "telephony",
    label: "Telephony",
    tileBg: "bg-indigo-50/80 hover:bg-indigo-50",
    tileBorder: "border-indigo-200/80",
    tileText: "text-indigo-900",
  },
  {
    id: "crm",
    label: "CRM / Data Source",
    tileBg: "bg-emerald-50/80 hover:bg-emerald-50",
    tileBorder: "border-emerald-200/80",
    tileText: "text-emerald-900",
  },
  {
    id: "mailbox",
    label: "Mailbox",
    tileBg: "bg-amber-50/80 hover:bg-amber-50",
    tileBorder: "border-amber-200/80",
    tileText: "text-amber-900",
  },
  {
    id: "sms",
    label: "SMS",
    tileBg: "bg-purple-50/80 hover:bg-purple-50",
    tileBorder: "border-purple-200/80",
    tileText: "text-purple-900",
  },
  {
    id: "marketing",
    label: "Marketing",
    tileBg: "bg-rose-50/80 hover:bg-rose-50",
    tileBorder: "border-rose-200/80",
    tileText: "text-rose-900",
  },
];

export const CATEGORY_LABEL_MAP: Record<MarketplaceCategoryId, string> = {
  ehr: "EHR",
  telephony: "Telephony",
  crm: "CRM / Data Source",
  mailbox: "Mailbox",
  sms: "SMS",
  marketing: "Marketing",
};

export interface MarketplaceConfigField {
  name: string;
  label: string;
  type: "text" | "password" | "select";
  placeholder?: string;
  required?: boolean;
  defaultValue?: string;
  options?: { label: string; value: string }[];
}

export interface MarketplaceScreenshot {
  title: string;
  caption: string;
  accentColor: string;
  highlights: string[];
}

export interface MarketplaceIntegration {
  id: string;
  name: string;
  category: MarketplaceCategoryId;
  categoryLabel: string;
  shortDescription: string;
  longDescription: string;
  logoText: string;
  brandColor: string;
  accentBg: string;
  screenshots: [MarketplaceScreenshot, MarketplaceScreenshot];
  developer: string;
  rating: number;
  installations: string;
  fields: MarketplaceConfigField[];
  whatYouCanDo: string[];
  requirements: string[];
  permissions: string[];
}

const DEFAULT_PERMISSIONS = [
  "Read records from your connected account",
  "Create and update records in real time",
  "Receive webhook events and status updates",
];

function fieldsFromRegistry(id: string): MarketplaceConfigField[] | null {
  const def = INTEGRATIONS_REGISTRY.find((d) => d.id === id);
  if (!def || !def.fields || def.fields.length === 0) return null;
  return def.fields.map((f) => ({
    name: f.name,
    label: f.label.replace(/\s*\*\s*$/, ""),
    type: f.type === "password" ? "password" : f.type === "select" ? "select" : "text",
    placeholder: f.placeholder,
    required: f.label.includes("*") || f.name.toLowerCase().includes("key") || f.name.toLowerCase().includes("token"),
    defaultValue: f.defaultValue,
    options: f.options,
  }));
}

function makeScreenshots(
  name: string,
  accentColor: string,
  firstTitle: string,
  firstHighlights: string[],
  secondTitle: string,
  secondHighlights: string[]
): [MarketplaceScreenshot, MarketplaceScreenshot] {
  return [
    {
      title: `${name} — ${firstTitle}`,
      caption: `Automated workflow & sync view for ${name}`,
      accentColor,
      highlights: firstHighlights,
    },
    {
      title: `${name} — ${secondTitle}`,
      caption: `Live activity & agent mapping in MantraAssist`,
      accentColor,
      highlights: secondHighlights,
    },
  ];
}

export const MARKETPLACE_CATALOG: MarketplaceIntegration[] = [
  // ── EHR ────────────────────────────────────────────────────────────────────
  {
    id: "cliniko",
    name: "Cliniko",
    category: "ehr",
    categoryLabel: "EHR",
    shortDescription: "Allied health practice management for patients, appointments & billing",
    longDescription:
      "Connect Cliniko with MantraAssist to synchronize patient demographics, practitioner availability, appointment bookings, and signed clinical notes automatically across your clinic.",
    logoText: "CL",
    brandColor: "#2B4B80",
    accentBg: "#EEF3FA",
    screenshots: makeScreenshots(
      "Cliniko",
      "#2B4B80",
      "Appointment & Roster Sync",
      ["Real-time slot lookup", "Two-way booking confirmation", "Practitioner calendar sync"],
      "Clinical Notes & Billing",
      ["SOAP note export", "Patient chart matching", "Automated follow-up triggers"]
    ),
    developer: "Cliniko Pty Ltd",
    rating: 4.9,
    installations: "8,400+",
    fields: fieldsFromRegistry("cliniko") || [
      { name: "accountId", label: "Practice / Account ID", type: "text", placeholder: "e.g. 123456", required: true },
      { name: "apiKey", label: "API Key", type: "password", placeholder: "Enter Cliniko API key", required: true },
    ],
    whatYouCanDo: [
      "Book and reschedule patient appointments directly from AI Receptionist",
      "Sync patient profiles and practitioner availability in real time",
      "Push signed AI Scribe clinical notes to Cliniko treatment notes",
    ],
    requirements: [
      "An active Cliniko account with Administrator access",
      "Cliniko API key enabled in Settings → API Keys",
      "Admin permissions in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "healthie",
    name: "Healthie",
    category: "ehr",
    categoryLabel: "EHR",
    shortDescription: "Comprehensive EHR, telehealth, and coaching platform for dietetics & wellness",
    longDescription:
      "Integrate Healthie with MantraAssist to automate client intake, telehealth visit links, appointment scheduling, and care-plan documentation.",
    logoText: "HE",
    brandColor: "#0F766E",
    accentBg: "#ECFDF5",
    screenshots: makeScreenshots(
      "Healthie",
      "#0F766E",
      "Client Intake & Scheduling",
      ["Pre-visit form sync", "Automated telehealth links", "Appointment reminders"],
      "Charting & Care Plans",
      ["Chart note push", "Client demographic updates", "Billing sync"]
    ),
    developer: "Healthie Inc.",
    rating: 4.8,
    installations: "5,200+",
    fields: fieldsFromRegistry("healthie") || [
      { name: "providerId", label: "Practice / Provider ID", type: "text", placeholder: "Enter Healthie Provider ID", required: true },
      { name: "apiKey", label: "API Key", type: "password", placeholder: "Enter Healthie API key", required: true },
    ],
    whatYouCanDo: [
      "Sync client intake forms and appointment slots automatically",
      "Trigger automated SMS and WhatsApp reminders before visits",
      "Publish session summaries into Healthie charting notes",
    ],
    requirements: [
      "An active Healthie Plus or Practice account",
      "API access enabled for your organization",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "mantracare",
    name: "MantraCare",
    category: "ehr",
    categoryLabel: "EHR",
    shortDescription: "Electronic health records system for multi-specialty clinics",
    longDescription:
      "Native connector for MantraCare EHR enabling unified scheduling, clinical documentation, patient messaging, and revenue cycle synchronization.",
    logoText: "MC",
    brandColor: "#1456F0",
    accentBg: "#EFF6FF",
    screenshots: makeScreenshots(
      "MantraCare",
      "#1456F0",
      "Unified EHR Workspace",
      ["Instant patient lookup", "Calendar & room sync", "Encounter status updates"],
      "AI Scribe & RCM Sync",
      ["Auto-coded SOAP notes", "Superbill generation", "Follow-up task creation"]
    ),
    developer: "MantraCare",
    rating: 4.9,
    installations: "14,100+",
    fields: [
      { name: "practiceId", label: "Practice / Account ID", type: "text", placeholder: "e.g. MC-ORG-104", required: true },
      { name: "apiKey", label: "API Key", type: "password", placeholder: "Enter MantraCare API key", required: true },
    ],
    whatYouCanDo: [
      "Keep patient charts and upcoming visits synchronized across teams",
      "Route AI Scribe encounters directly into patient records",
      "Trigger automated post-visit reminders and billing workflows",
    ],
    requirements: [
      "An active MantraCare EHR workspace",
      "Workspace API key generated by an administrator",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "epic",
    name: "Epic",
    category: "ehr",
    categoryLabel: "EHR",
    shortDescription: "Enterprise healthcare software with FHIR R4 interoperability",
    longDescription:
      "Connect Epic via FHIR R4 APIs to synchronize patient demographics, appointment schedules, and clinical encounter summaries securely.",
    logoText: "EP",
    brandColor: "#B91C1C",
    accentBg: "#FEF2F2",
    screenshots: makeScreenshots(
      "Epic",
      "#B91C1C",
      "FHIR R4 Patient & Slot Sync",
      ["FHIR Patient resource sync", "Department schedule lookup", "Appointment status updates"],
      "Encounter Documentation",
      ["Structured clinical summaries", "Care team notifications", "Audit-ready logging"]
    ),
    developer: "Epic Systems",
    rating: 4.7,
    installations: "3,100+",
    fields: fieldsFromRegistry("epic") || [
      { name: "clientId", label: "Practice / Client ID", type: "text", placeholder: "Enter Epic Client ID", required: true },
      { name: "apiKey", label: "API Key / FHIR Token", type: "password", placeholder: "Enter FHIR access token", required: true },
    ],
    whatYouCanDo: [
      "Read FHIR R4 patient and appointment resources in real time",
      "Coordinate scheduling and intake calls with AI Receptionist",
      "Log structured encounter notes back into Epic workflows",
    ],
    requirements: [
      "Epic App Orchard / FHIR R4 credentials",
      "Organization FHIR endpoint URL",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "athena",
    name: "Athena Health",
    category: "ehr",
    categoryLabel: "EHR",
    shortDescription: "Cloud-based EHR, patient engagement, and practice management",
    longDescription:
      "Sync athenahealth practices with MantraAssist to automate appointment scheduling, patient reminders, eligibility checks, and clinical note delivery.",
    logoText: "AT",
    brandColor: "#4F46E5",
    accentBg: "#EEF2FF",
    screenshots: makeScreenshots(
      "Athena Health",
      "#4F46E5",
      "Practice & Schedule Sync",
      ["Provider slot sync", "Patient intake matching", "Automated confirmations"],
      "RCM & Clinical Notes",
      ["Encounter summary sync", "Claims readiness status", "Patient balance updates"]
    ),
    developer: "athenahealth",
    rating: 4.8,
    installations: "4,600+",
    fields: fieldsFromRegistry("athena") || [
      { name: "practiceId", label: "Practice ID", type: "text", placeholder: "e.g. 195900", required: true },
      { name: "apiKey", label: "API Key / Client Secret", type: "password", placeholder: "Enter Athena API key", required: true },
    ],
    whatYouCanDo: [
      "Book and confirm appointments directly against athenahealth rosters",
      "Sync patient demographics and insurance metadata",
      "Send encounter documentation and follow-ups automatically",
    ],
    requirements: [
      "Active athenahealth Practice ID",
      "athenahealth Developer Portal API key & secret",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },

  // ── TELEPHONY ──────────────────────────────────────────────────────────────
  {
    id: "twilio",
    name: "Twilio",
    category: "telephony",
    categoryLabel: "Telephony",
    shortDescription: "Cloud communications platform for inbound and outbound AI voice calls",
    longDescription:
      "Power your AI Receptionist and outbound calling workflows with Twilio programmable voice trunks, local phone numbers, and real-time call recording.",
    logoText: "TW",
    brandColor: "#DC2626",
    accentBg: "#FEF2F2",
    screenshots: makeScreenshots(
      "Twilio",
      "#DC2626",
      "Voice Trunk & Number Routing",
      ["Inbound AI call handling", "Local & toll-free numbers", "Call forwarding rules"],
      "Call Logs & Transcripts",
      ["Live call recordings", "AI call summaries", "Real-time latency metrics"]
    ),
    developer: "Twilio Inc.",
    rating: 4.9,
    installations: "18,900+",
    fields: [
      { name: "apiKey", label: "API Key / Auth Token", type: "password", placeholder: "Enter Twilio Auth Token / API Key", required: true },
      { name: "phoneNumber", label: "Phone Number", type: "text", placeholder: "+1 (555) 000-0000", required: true },
    ],
    whatYouCanDo: [
      "Answer inbound patient calls 24/7 with AI Receptionist",
      "Place automated outbound confirmation and follow-up calls",
      "Stream call transcripts and recordings into Call Logs",
    ],
    requirements: [
      "An active Twilio account with Voice enabled",
      "At least one Twilio voice-capable phone number",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "tata-tele",
    name: "Tata Tele",
    category: "telephony",
    categoryLabel: "Telephony",
    shortDescription: "Enterprise cloud telephony and SIP trunk services",
    longDescription:
      "Connect Tata Tele Business Services SIP trunks and DID numbers to MantraAssist for reliable enterprise voice routing and AI call automation.",
    logoText: "TT",
    brandColor: "#1D4ED8",
    accentBg: "#EFF6FF",
    screenshots: makeScreenshots(
      "Tata Tele",
      "#1D4ED8",
      "Enterprise SIP Routing",
      ["Multi-channel DID routing", "High-availability voice", "Regional compliance"],
      "Call Analytics",
      ["Duration & disposition logs", "Agent transfer tracking", "Voicemail capture"]
    ),
    developer: "Tata Teleservices",
    rating: 4.6,
    installations: "2,900+",
    fields: [
      { name: "apiKey", label: "API Key", type: "password", placeholder: "Enter Tata Tele API key", required: true },
      { name: "phoneNumber", label: "Phone Number / DID", type: "text", placeholder: "+91 22 0000 0000", required: true },
    ],
    whatYouCanDo: [
      "Route enterprise inbound calls through MantraAssist AI agents",
      "Track call dispositions and recordings inside Call Logs",
      "Scale concurrent clinic lines without hardware changes",
    ],
    requirements: [
      "Active Tata Tele cloud telephony subscription",
      "Assigned DID number and API credentials",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "exotel",
    name: "Exotel",
    category: "telephony",
    categoryLabel: "Telephony",
    shortDescription: "Cloud telephony and communication API for healthcare teams",
    longDescription:
      "Integrate Exotel virtual numbers with MantraAssist to handle inbound inquiries, appointment confirmations, and call analytics.",
    logoText: "EX",
    brandColor: "#0284C7",
    accentBg: "#F0F9FF",
    screenshots: makeScreenshots(
      "Exotel",
      "#0284C7",
      "Virtual Number Routing",
      ["ExoPhone inbound routing", "IVR & AI handoff", "Missed-call callbacks"],
      "Call Recording Sync",
      ["Automatic call logs", "Transcript attachment", "CRM caller lookup"]
    ),
    developer: "Exotel Techcom",
    rating: 4.7,
    installations: "4,100+",
    fields: [
      { name: "apiKey", label: "API Key / Token", type: "password", placeholder: "Enter Exotel API key", required: true },
      { name: "phoneNumber", label: "ExoPhone / Phone Number", type: "text", placeholder: "+91 80 0000 0000", required: true },
    ],
    whatYouCanDo: [
      "Connect ExoPhone numbers directly to AI Receptionist",
      "Automate missed-call callbacks and appointment reminders",
      "Capture call recordings and caller history in MantraAssist",
    ],
    requirements: [
      "Active Exotel account with API credentials",
      "Verified ExoPhone virtual number",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "zadarma",
    name: "Zadarma",
    category: "telephony",
    categoryLabel: "Telephony",
    shortDescription: "International SIP trunk and cloud VoIP provider",
    longDescription:
      "Use Zadarma SIP numbers with MantraAssist to support international clinics with low-latency VoIP and AI call answering.",
    logoText: "ZA",
    brandColor: "#059669",
    accentBg: "#ECFDF5",
    screenshots: makeScreenshots(
      "Zadarma",
      "#059669",
      "Global VoIP Trunks",
      ["International DID support", "SIP trunk registration", "Call forwarding"],
      "Voice Logs",
      ["Real-time CDR sync", "Recording archive", "Multi-region routing"]
    ),
    developer: "Zadarma",
    rating: 4.5,
    installations: "1,850+",
    fields: [
      { name: "apiKey", label: "API Key", type: "password", placeholder: "Enter Zadarma API key", required: true },
      { name: "phoneNumber", label: "Phone Number", type: "text", placeholder: "+44 20 0000 0000", required: true },
    ],
    whatYouCanDo: [
      "Connect international virtual numbers to AI Receptionist",
      "Sync call detail records and recordings automatically",
      "Route calls to live clinic staff during business hours",
    ],
    requirements: [
      "Verified Zadarma account with active balance",
      "API Key & SIP number configured in Zadarma",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "other-telephony",
    name: "Other Provider",
    category: "telephony",
    categoryLabel: "Telephony",
    shortDescription: "Bring your own custom SIP or cloud telephony provider",
    longDescription:
      "Connect any SIP-compatible or webhook-based telephony provider to MantraAssist using your API key and provisioned phone number.",
    logoText: "SP",
    brandColor: "#334155",
    accentBg: "#F1F5F9",
    screenshots: makeScreenshots(
      "Other Provider",
      "#334155",
      "Custom SIP Configuration",
      ["BYO SIP trunk", "Flexible webhook events", "Inbound & outbound audio"],
      "Unified Call Feed",
      ["Transcript logging", "Agent routing", "Health monitoring"]
    ),
    developer: "MantraAssist",
    rating: 4.6,
    installations: "2,200+",
    fields: [
      { name: "apiKey", label: "API Key", type: "password", placeholder: "Enter provider API key", required: true },
      { name: "phoneNumber", label: "Phone Number", type: "text", placeholder: "+1 (555) 000-0000", required: true },
    ],
    whatYouCanDo: [
      "Connect custom VoIP or carrier SIP endpoints to MantraAssist",
      "Route inbound and outbound calls through AI agents",
      "Centralize call logs and transcripts in one workspace",
    ],
    requirements: [
      "SIP or REST credentials from your telephony carrier",
      "Provisioned inbound/outbound phone number",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },

  // ── CRM / DATA SOURCE ──────────────────────────────────────────────────────
  {
    id: "phorest",
    name: "Phorest",
    category: "crm",
    categoryLabel: "CRM / Data Source",
    shortDescription: "Salon & clinic management software for clients, staff, and appointments",
    longDescription:
      "Sync Phorest client records, staff rosters, and appointment bookings with MantraAssist so AI agents can book and follow up seamlessly.",
    logoText: "PH",
    brandColor: "#7C3AED",
    accentBg: "#F5F3FF",
    screenshots: makeScreenshots(
      "Phorest",
      "#7C3AED",
      "Client & Booking Sync",
      ["Two-way appointment sync", "Staff roster mapping", "Branch selection"],
      "Automated Follow-Ups",
      ["Post-visit feedback", "Reminder workflows", "Client retention triggers"]
    ),
    developer: "Phorest",
    rating: 4.8,
    installations: "3,900+",
    fields: fieldsFromRegistry("phorest") || [
      { name: "businessId", label: "Account / Business ID", type: "text", placeholder: "Enter Business ID", required: true },
      { name: "apiKey", label: "API Key", type: "password", placeholder: "Enter Phorest API key", required: true },
    ],
    whatYouCanDo: [
      "Sync clients, appointments, and service catalogs from Phorest",
      "Automate appointment confirmations and review requests",
      "Keep multi-branch clinic schedules up to date",
    ],
    requirements: [
      "Active Phorest business account",
      "Phorest API username, password & Business ID",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "bitrix24",
    name: "Bitrix 24",
    category: "crm",
    categoryLabel: "CRM / Data Source",
    shortDescription: "Collaboration and CRM platform for leads, deals, and client pipelines",
    longDescription:
      "Connect Bitrix24 via REST webhook to sync leads, deals, and contact updates between your CRM pipelines and MantraAssist workflows.",
    logoText: "B24",
    brandColor: "#0EA5E9",
    accentBg: "#F0F9FF",
    screenshots: makeScreenshots(
      "Bitrix 24",
      "#0EA5E9",
      "Lead & Deal Pipeline Sync",
      ["Instant lead capture", "Stage automation", "Owner assignment"],
      "Contact Activity Feed",
      ["Call & chat logging", "Two-way field mapping", "Webhook event sync"]
    ),
    developer: "Bitrix24",
    rating: 4.7,
    installations: "6,300+",
    fields: fieldsFromRegistry("bitrix24") || [
      { name: "apiUrl", label: "Account / Webhook Link", type: "text", placeholder: "https://company.bitrix24.com/rest/...", required: true },
      { name: "apiKey", label: "API Key / Secret", type: "password", placeholder: "Enter REST webhook key", required: true },
    ],
    whatYouCanDo: [
      "Create and update Bitrix24 leads and deals automatically",
      "Trigger instant AI outreach when new CRM leads arrive",
      "Log call summaries and chat transcripts on CRM records",
    ],
    requirements: [
      "Active Bitrix24 workspace",
      "Inbound REST Webhook URL with CRM permissions",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "hubspot",
    name: "HubSpot",
    category: "crm",
    categoryLabel: "CRM / Data Source",
    shortDescription: "Marketing and sales CRM for contacts, deals, and lifecycle stages",
    longDescription:
      "Connect HubSpot Private Apps to synchronize contacts, deal stages, and AI call/chat engagement timelines automatically.",
    logoText: "HS",
    brandColor: "#EA580C",
    accentBg: "#FFF7ED",
    screenshots: makeScreenshots(
      "HubSpot",
      "#EA580C",
      "Contact & Deal Sync",
      ["Bidirectional contact sync", "Lifecycle stage updates", "Lead routing"],
      "Engagement Timeline",
      ["Log AI call notes", "WhatsApp & SMS touchpoints", "Workflow triggers"]
    ),
    developer: "HubSpot Inc.",
    rating: 4.9,
    installations: "11,200+",
    fields: [
      { name: "portalUrl", label: "HubSpot Account / Portal ID", type: "text", placeholder: "e.g. app.hubspot.com/contacts/123456", required: true },
      { name: "apiKey", label: "Private App Token / API Key", type: "password", placeholder: "pat-na1-...", required: true },
    ],
    whatYouCanDo: [
      "Sync contacts and deals between HubSpot and MantraAssist",
      "Trigger instant AI follow-up calls for new HubSpot form leads",
      "Write call outcomes and transcripts directly to contact timelines",
    ],
    requirements: [
      "HubSpot account with Super Admin permissions",
      "HubSpot Private App Access Token",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "salesforce",
    name: "Salesforce",
    category: "crm",
    categoryLabel: "CRM / Data Source",
    shortDescription: "Enterprise cloud CRM for leads, accounts, and patient outreach",
    longDescription:
      "Integrate Salesforce to synchronize leads, accounts, opportunities, and AI interaction records across your healthcare operations.",
    logoText: "SF",
    brandColor: "#0284C7",
    accentBg: "#F0F9FF",
    screenshots: makeScreenshots(
      "Salesforce",
      "#0284C7",
      "Lead & Account Sync",
      ["Object field mapping", "Real-time record lookup", "Stage progression"],
      "Activity & Task Logging",
      ["AI call summaries", "Automated follow-up tasks", "Campaign attribution"]
    ),
    developer: "Salesforce",
    rating: 4.8,
    installations: "9,500+",
    fields: [
      { name: "instanceUrl", label: "Salesforce Account / Instance Link", type: "text", placeholder: "https://yourorg.my.salesforce.com", required: true },
      { name: "apiKey", label: "API Key / Access Token", type: "password", placeholder: "Enter Salesforce token", required: true },
    ],
    whatYouCanDo: [
      "Sync Salesforce Leads, Contacts, and Accounts automatically",
      "Trigger outbound AI calls when new Salesforce leads are created",
      "Log structured conversation notes onto Salesforce records",
    ],
    requirements: [
      "Salesforce Enterprise or API-enabled edition",
      "Connected App or API Access Token",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "custom-api",
    name: "Custom API",
    category: "crm",
    categoryLabel: "CRM / Data Source",
    shortDescription: "Connect any REST API endpoint or external data sheet",
    longDescription:
      "Integrate any custom REST API or internal data source with MantraAssist using authenticated API requests and custom field mappings.",
    logoText: "API",
    brandColor: "#1E293B",
    accentBg: "#F1F5F9",
    screenshots: makeScreenshots(
      "Custom API",
      "#1E293B",
      "REST Endpoint Builder",
      ["Bearer & API key auth", "Custom JSON mapping", "Scheduled & live sync"],
      "Payload Inspector",
      ["Request/response logs", "Latency tracking", "Retry safeguards"]
    ),
    developer: "MantraAssist",
    rating: 4.7,
    installations: "3,400+",
    fields: [
      { name: "endpointUrl", label: "API / Sheet Link", type: "text", placeholder: "https://api.yourclinic.com/v1/sync", required: true },
      { name: "apiKey", label: "API Key", type: "password", placeholder: "Enter Bearer or API key", required: true },
    ],
    whatYouCanDo: [
      "Fetch or push patient and lead records to your own backend",
      "Map JSON payload keys to MantraAssist variables",
      "Monitor sync latency and HTTP responses in real time",
    ],
    requirements: [
      "HTTPS REST endpoint supporting JSON payloads",
      "Valid API key or Bearer token",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "custom-webhook",
    name: "Custom Webhook",
    category: "crm",
    categoryLabel: "CRM / Data Source",
    shortDescription: "Send event payloads to any webhook endpoint in real time",
    longDescription:
      "Stream real-time appointment, call, lead, and ticket events from MantraAssist to any external webhook URL.",
    logoText: "WH",
    brandColor: "#475569",
    accentBg: "#F8FAFC",
    screenshots: makeScreenshots(
      "Custom Webhook",
      "#475569",
      "Event Subscriptions",
      ["Appointment & call events", "Signed HMAC headers", "Instant delivery"],
      "Delivery Logs",
      ["HTTP status history", "Payload preview", "Automatic retries"]
    ),
    developer: "MantraAssist",
    rating: 4.7,
    installations: "4,800+",
    fields: [
      { name: "webhookUrl", label: "Webhook Link", type: "text", placeholder: "https://hooks.example.com/mantra", required: true },
      { name: "apiKey", label: "Signing Secret / API Key", type: "password", placeholder: "Enter webhook secret", required: true },
    ],
    whatYouCanDo: [
      "Deliver real-time webhook events to Zapier, Make, or custom servers",
      "Verify authenticity using a signing secret header",
      "Inspect delivery logs and status codes",
    ],
    requirements: [
      "Public HTTPS endpoint capable of receiving POST requests",
      "Webhook signing secret or API key",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },

  // ── MAILBOX ────────────────────────────────────────────────────────────────
  {
    id: "gmail",
    name: "Gmail",
    category: "mailbox",
    categoryLabel: "Mailbox",
    shortDescription: "Google email service for business communication and shared inbox",
    longDescription:
      "Connect your Google Workspace or Gmail mailbox to send and receive patient emails, automate follow-ups, and manage threads inside Chats.",
    logoText: "GM",
    brandColor: "#DC2626",
    accentBg: "#FEF2F2",
    screenshots: makeScreenshots(
      "Gmail",
      "#DC2626",
      "Unified Email Inbox",
      ["Two-way Gmail sync", "Thread assignment", "AI draft assistance"],
      "Automated Follow-Ups",
      ["Appointment confirmations", "Intake reminders", "Template replies"]
    ),
    developer: "Google LLC",
    rating: 4.9,
    installations: "15,600+",
    fields: [
      { name: "mailboxAddress", label: "Mailbox Address", type: "text", placeholder: "clinic@yourdomain.com", required: true },
      { name: "authToken", label: "Google Sign-In / App Password", type: "password", placeholder: "Enter app password or OAuth token", required: true },
    ],
    whatYouCanDo: [
      "Read and reply to patient emails directly from MantraAssist",
      "Draft intelligent email replies with AI Assistant",
      "Trigger automated email sequences from workflows",
    ],
    requirements: [
      "Active Google Workspace or Gmail account",
      "Authorized sign-in or App Password",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "outlook",
    name: "Outlook",
    category: "mailbox",
    categoryLabel: "Mailbox",
    shortDescription: "Microsoft 365 email and calendar integration",
    longDescription:
      "Integrate Microsoft Outlook / Exchange Online mailboxes with MantraAssist for seamless patient email handling and workflow notifications.",
    logoText: "OL",
    brandColor: "#0284C7",
    accentBg: "#F0F9FF",
    screenshots: makeScreenshots(
      "Outlook",
      "#0284C7",
      "Microsoft 365 Mailbox",
      ["Shared inbox routing", "Folder & label sync", "Instant notifications"],
      "Workflow Email Actions",
      ["Automated intake emails", "Follow-up templates", "Delivery tracking"]
    ),
    developer: "Microsoft",
    rating: 4.8,
    installations: "10,300+",
    fields: [
      { name: "mailboxAddress", label: "Mailbox Address", type: "text", placeholder: "care@yourclinic.onmicrosoft.com", required: true },
      { name: "authToken", label: "Microsoft Sign-In / App Password", type: "password", placeholder: "Enter Microsoft sign-in token", required: true },
    ],
    whatYouCanDo: [
      "Sync Microsoft 365 emails directly into MantraAssist Inbox",
      "Send automated appointment and billing emails from your domain",
      "Collaborate across clinic staff on shared threads",
    ],
    requirements: [
      "Active Microsoft 365 or Outlook mailbox",
      "Microsoft sign-in authorization",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "imap",
    name: "Other (IMAP/SMTP)",
    category: "mailbox",
    categoryLabel: "Mailbox",
    shortDescription: "Custom IMAP and SMTP corporate mailbox connection",
    longDescription:
      "Connect any standards-compliant IMAP/SMTP email server to MantraAssist so your organization can send and receive mail from any custom domain.",
    logoText: "IM",
    brandColor: "#475569",
    accentBg: "#F1F5F9",
    screenshots: makeScreenshots(
      "IMAP / SMTP",
      "#475569",
      "Custom Mail Server",
      ["TLS/SSL IMAP polling", "Authenticated SMTP relay", "Custom domain sender"],
      "Inbox Sync",
      ["Thread grouping", "Attachment handling", "Bounce detection"]
    ),
    developer: "MantraAssist",
    rating: 4.6,
    installations: "2,700+",
    fields: [
      { name: "mailboxAddress", label: "Mailbox Address", type: "text", placeholder: "support@yourdomain.com", required: true },
      { name: "authToken", label: "Sign-In Password / SMTP Key", type: "password", placeholder: "Enter mailbox password", required: true },
    ],
    whatYouCanDo: [
      "Connect any custom domain email via IMAP and SMTP",
      "Receive incoming patient messages in MantraAssist Chats",
      "Send workflow notifications using your own mail server",
    ],
    requirements: [
      "IMAP & SMTP enabled on your mail server",
      "Valid mailbox address and password",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },

  // ── SMS ────────────────────────────────────────────────────────────────────
  {
    id: "twilio-sms",
    name: "Twilio",
    category: "sms",
    categoryLabel: "SMS",
    shortDescription: "Cloud communications platform for programmable two-way SMS",
    longDescription:
      "Send and receive patient SMS reminders, intake links, and two-way conversational texts through Twilio Messaging.",
    logoText: "SMS",
    brandColor: "#E11D48",
    accentBg: "#FFF1F2",
    screenshots: makeScreenshots(
      "Twilio SMS",
      "#E11D48",
      "Two-Way SMS Messaging",
      ["Instant SMS delivery", "Opt-in / STOP compliance", "Template variables"],
      "Reminder Automations",
      ["24h visit reminders", "Missed-call SMS follow-up", "Delivery receipts"]
    ),
    developer: "Twilio Inc.",
    rating: 4.9,
    installations: "13,200+",
    fields: [
      { name: "authKey", label: "Auth Key / Token", type: "password", placeholder: "Enter Twilio Auth Key", required: true },
      { name: "senderId", label: "Sender ID / SMS Number", type: "text", placeholder: "+15550001234 or CLINIC", required: true },
    ],
    whatYouCanDo: [
      "Send automated SMS appointment reminders and intake links",
      "Handle two-way patient SMS conversations in Chats",
      "Track delivery status and opt-out compliance",
    ],
    requirements: [
      "Active Twilio account with Messaging enabled",
      "Verified Sender ID or SMS-capable phone number",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },

  // ── MARKETING ──────────────────────────────────────────────────────────────
  {
    id: "meta-leads",
    name: "Meta Lead Ads",
    category: "marketing",
    categoryLabel: "Marketing",
    shortDescription: "Pull leads from your Meta Ad campaigns automatically",
    longDescription:
      "Connect Meta Lead Ads to capture Facebook and Instagram campaign leads in real time and trigger instant AI voice or WhatsApp follow-up.",
    logoText: "ML",
    brandColor: "#2563EB",
    accentBg: "#EFF6FF",
    screenshots: makeScreenshots(
      "Meta Lead Ads",
      "#2563EB",
      "Instant Lead Capture",
      ["Real-time Meta webhook", "Form field mapping", "Campaign attribution"],
      "Speed-to-Lead Outreach",
      ["Instant AI callback", "WhatsApp greeting", "Conversion tracking"]
    ),
    developer: "Meta Platforms",
    rating: 4.8,
    installations: "7,400+",
    fields: [
      { name: "adAccountId", label: "Ad Account ID", type: "text", placeholder: "act_1234567890", required: true },
      { name: "pageAccessToken", label: "Access Token", type: "password", placeholder: "Enter Meta Access Token", required: true },
    ],
    whatYouCanDo: [
      "Pull new Meta Lead Ads submissions into MantraAssist in seconds",
      "Trigger immediate AI outbound calls or WhatsApp messages",
      "Track campaign ROI and booking conversion rates",
    ],
    requirements: [
      "Meta Business Manager & Ad Account access",
      "Page Access Token with leads_retrieval permission",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
  {
    id: "whatsapp-business",
    name: "WhatsApp Business",
    category: "marketing",
    categoryLabel: "Marketing",
    shortDescription: "Send and receive WhatsApp messages, manage templates, and automate conversations",
    longDescription:
      "Connect the official WhatsApp Business Cloud API to manage patient conversations, approved message templates, and automated AI replies.",
    logoText: "WA",
    brandColor: "#16A34A",
    accentBg: "#F0FDF4",
    screenshots: makeScreenshots(
      "WhatsApp Business",
      "#16A34A",
      "Official Cloud API Inbox",
      ["Two-way patient chats", "Approved HSM templates", "Media & PDF sharing"],
      "AI Receptionist on WhatsApp",
      ["24/7 instant replies", "Booking link dispatch", "Escalation to staff"]
    ),
    developer: "Meta Platforms",
    rating: 4.9,
    installations: "16,500+",
    fields: fieldsFromRegistry("whatsapp-business") || [
      { name: "wabaId", label: "Ad / WABA Account ID", type: "text", placeholder: "Enter WABA ID", required: true },
      { name: "accessToken", label: "Access Token", type: "password", placeholder: "EAA...", required: true },
    ],
    whatYouCanDo: [
      "Respond to patient WhatsApp inquiries automatically with AI",
      "Send approved WhatsApp reminder and intake templates",
      "Manage multi-agent WhatsApp conversations in Chats",
    ],
    requirements: [
      "Verified Meta Business Portfolio & WABA ID",
      "Permanent System User Access Token",
      "Admin access in MantraAssist",
    ],
    permissions: DEFAULT_PERMISSIONS,
  },
];

/* ── Per-Organization Installed Integrations Store ── */

export interface InstalledIntegrationRecord {
  integrationId: string;
  organizationId: string;
  credentials: Record<string, string>;
  useFor: "all" | "selected";
  status: "Connected";
  installedAt: string;
  updatedAt: string;
}

const MARKETPLACE_EVENT = "mantra-marketplace-installations-updated";

function getStorageKey(orgId: string): string {
  return `mantra_marketplace_installations_v1_${orgId || "default"}`;
}

export function getInstalledIntegrations(orgId: string): InstalledIntegrationRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getStorageKey(orgId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveInstalledIntegrations(
  orgId: string,
  records: InstalledIntegrationRecord[]
): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(getStorageKey(orgId), JSON.stringify(records));
    window.dispatchEvent(new CustomEvent(MARKETPLACE_EVENT, { detail: { orgId } }));
  } catch {
    // ignore
  }
}

export function useMarketplaceInstallations(orgId: string) {
  const [installed, setInstalled] = useState<InstalledIntegrationRecord[]>(() =>
    getInstalledIntegrations(orgId)
  );

  useEffect(() => {
    setInstalled(getInstalledIntegrations(orgId));
    const sync = (e?: Event) => {
      const ce = e as CustomEvent<{ orgId?: string }> | undefined;
      if (!ce?.detail?.orgId || ce.detail.orgId === orgId) {
        setInstalled(getInstalledIntegrations(orgId));
      }
    };
    window.addEventListener(MARKETPLACE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(MARKETPLACE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [orgId]);

  const installIntegration = useCallback(
    (input: {
      integrationId: string;
      credentials: Record<string, string>;
      useFor: "all" | "selected";
    }) => {
      const now = new Date().toISOString();
      const existing = getInstalledIntegrations(orgId);
      const filtered = existing.filter((r) => r.integrationId !== input.integrationId);
      const record: InstalledIntegrationRecord = {
        integrationId: input.integrationId,
        organizationId: orgId,
        credentials: input.credentials,
        useFor: input.useFor,
        status: "Connected",
        installedAt: now,
        updatedAt: now,
      };
      saveInstalledIntegrations(orgId, [record, ...filtered]);

      // Keep legacy registry config in sync when applicable
      const stored = getStoredIntegrationConfig(input.integrationId);
      saveStoredIntegrationConfig(input.integrationId, {
        ...stored,
        connected: true,
        credentials: input.credentials,
        lastSyncAt: now,
      });

      return record;
    },
    [orgId]
  );

  const updateIntegrationConfig = useCallback(
    (integrationId: string, credentials: Record<string, string>, useFor: "all" | "selected") => {
      const now = new Date().toISOString();
      const existing = getInstalledIntegrations(orgId);
      const next = existing.map((r) =>
        r.integrationId === integrationId
          ? { ...r, credentials, useFor, updatedAt: now }
          : r
      );
      saveInstalledIntegrations(orgId, next);

      const stored = getStoredIntegrationConfig(integrationId);
      saveStoredIntegrationConfig(integrationId, {
        ...stored,
        connected: true,
        credentials,
        lastSyncAt: now,
      });
    },
    [orgId]
  );

  return { installed, installIntegration, updateIntegrationConfig };
}
