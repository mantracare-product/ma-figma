import { useState, useEffect, useCallback } from "react";

export interface FeatureUpgradeHighlight {
  title: string;
  description: string;
}

export type FeatureUpgradeResourceType = "none" | "image" | "video" | "url" | "html" | "file";

export interface FeatureUpgradeBenefitItem {
  id: string;
  title: string;
  description?: string;
  resourceType: FeatureUpgradeResourceType;
  resourceValue?: string;
  resourceName?: string;
}

export interface FeatureUpgradeSection {
  id: string;
  heading: string;
  description: string;
  keyPoints: FeatureUpgradeBenefitItem[];
}

export type FeatureDetailCategory =
  | "page"
  | "module"
  | "feature"
  | "subfeature"
  | "integration";

export type FeatureDetailStatus = "published" | "draft" | "empty";

export interface FeatureUpgradeCmsEntry {
  id: string;
  moduleId: string;
  targetType?: FeatureDetailCategory;
  routeKey?: string;
  featureKey?: string;
  featureName: string;
  headerTitle?: string;
  headerDescription?: string;
  rating?: string;
  isRecommended?: boolean;
  includedInPlan?: boolean;
  sectionHeading: string;
  summary: string;
  richContentHtml?: string;
  imageUrl?: string;
  videoUrl?: string;
  htmlBlock?: string;
  bullets: string[];
  benefitItems?: FeatureUpgradeBenefitItem[];
  sections?: FeatureUpgradeSection[];
  highlights?: FeatureUpgradeHighlight[];
  isActive: boolean;
  updatedAt: string;
}

export const FEATURE_UPGRADE_MODULES = [
  { id: "scribe", label: "AI Scribe & Clinical Notes" },
  { id: "telephony", label: "AI Receptionist & Telephony (Call Logs)" },
  { id: "messaging", label: "Multi-Channel Messaging (Chats)" },
  { id: "workflows", label: "Workflows & Automations" },
  { id: "billing", label: "Invoicing, Payments & Claims" },
  { id: "documents", label: "Documents & Web Forms" },
  { id: "appointments", label: "Appointments & Calendar" },
  { id: "clients", label: "Clients & Contacts (CRM)" },
] as const;

export const FEATURE_UPGRADE_INTEGRATIONS = [
  // EHR
  { id: "cliniko", label: "Cliniko", category: "EHR" },
  { id: "healthie", label: "Healthie", category: "EHR" },
  { id: "mantracare", label: "MantraCare", category: "EHR" },
  { id: "epic", label: "Epic", category: "EHR" },
  { id: "athena", label: "Athena Health", category: "EHR" },
  // CRM / Data Source
  { id: "phorest", label: "Phorest", category: "CRM" },
  { id: "bitrix24", label: "Bitrix 24", category: "CRM" },
  { id: "hubspot", label: "HubSpot", category: "CRM" },
  { id: "salesforce", label: "Salesforce", category: "CRM" },
  { id: "custom-api", label: "Custom API", category: "CRM" },
  { id: "custom-webhook", label: "Custom Webhook", category: "CRM" },
  // Telephony
  { id: "twilio", label: "Twilio", category: "Telephony" },
  { id: "plivo", label: "Plivo", category: "Telephony" },
  { id: "voicelink", label: "VoiceLink", category: "Telephony" },
  { id: "tata-tele", label: "Tata Tele", category: "Telephony" },
  { id: "exotel", label: "Exotel", category: "Telephony" },
  { id: "zadarma", label: "Zadarma", category: "Telephony" },
  { id: "other-telephony", label: "Other Provider", category: "Telephony" },
  // Mailbox
  { id: "gmail", label: "Gmail", category: "Mailbox" },
  { id: "outlook", label: "Outlook", category: "Mailbox" },
  { id: "imap", label: "Other (IMAP/SMTP)", category: "Mailbox" },
  // SMS
  { id: "twilio-sms", label: "Twilio SMS", category: "SMS" },
  // Marketing
  { id: "meta-leads", label: "Meta Lead Ads", category: "Marketing" },
  { id: "whatsapp-business", label: "WhatsApp Business", category: "Marketing" },
] as const;

export const FEATURE_UPGRADE_PAGES = [
  { id: "page-overview", label: "Overview", routeKey: "/overview" },
  { id: "page-contacts", label: "Contacts", routeKey: "/contacts" },
  { id: "page-call-logs", label: "Call Logs", routeKey: "/call-logs" },
  { id: "page-chats", label: "Chats", routeKey: "/chats" },
  { id: "page-process", label: "Process", routeKey: "/process" },
  { id: "page-tasks", label: "Tasks", routeKey: "/tasks" },
  { id: "page-appointments", label: "Appointments", routeKey: "/appointments" },
  { id: "page-scribe", label: "AI Scribe", routeKey: "/ai-scribe" },
  { id: "page-invoices", label: "Invoices", routeKey: "/invoices" },
  { id: "page-payments", label: "Payments", routeKey: "/payments" },
  { id: "page-claims", label: "Claims", routeKey: "/claims" },
  { id: "page-reports", label: "Reports", routeKey: "/reports" },
  { id: "page-web-forms", label: "Web Forms", routeKey: "/web-forms" },
  { id: "page-knowledge-base", label: "Knowledge Base", routeKey: "/knowledge-base" },
  { id: "page-integrations", label: "Integrations", routeKey: "/settings/integrations" },
  { id: "page-billing", label: "Billing", routeKey: "/settings/billing" },
] as const;

export const FEATURE_KEY_TARGETS = [
  { id: "clients.Contact Management & History", label: "Contact Management & History", moduleId: "clients" },
  { id: "clients.Custom Profile Sections & Fields", label: "Custom Profile Sections & Fields", moduleId: "clients" },
  { id: "clients.Tagging & Smart Lists", label: "Tagging & Smart Lists", moduleId: "clients" },
  { id: "clients.Patient Intake & Questionnaire Bindings", label: "Patient Intake & Questionnaire Bindings", moduleId: "clients" },
  { id: "telephony.24/7 AI Voice Answering Agent", label: "24/7 AI Voice Answering Agent", moduleId: "telephony" },
  { id: "telephony.Inbound & Outbound Calling", label: "Inbound & Outbound Calling", moduleId: "telephony" },
  { id: "telephony.Live Call Transfer & Escalation", label: "Live Call Transfer & Escalation", moduleId: "telephony" },
  { id: "telephony.Missed Call Instant Callback", label: "Missed Call Instant Callback", moduleId: "telephony" },
  { id: "telephony.Voicemail Transcription", label: "Voicemail Transcription", moduleId: "telephony" },
  { id: "appointments.Online Booking Widget", label: "Online Booking Widget", moduleId: "appointments" },
  { id: "appointments.Google & Outlook Calendar 2-Way Sync", label: "Google & Outlook Calendar 2-Way Sync", moduleId: "appointments" },
  { id: "appointments.Automated SMS/Email Reminders", label: "Automated SMS/Email Reminders", moduleId: "appointments" },
  { id: "appointments.Doctor / Provider Rota Scheduling", label: "Doctor / Provider Rota Scheduling", moduleId: "appointments" },
  { id: "messaging.sms.Two-Way SMS Messaging", label: "Two-Way SMS Messaging", moduleId: "messaging" },
  { id: "messaging.whatsapp.WhatsApp Business API Integration", label: "WhatsApp Business API Integration", moduleId: "messaging" },
  { id: "messaging.email.Email Marketing & Notification Hub", label: "Email Marketing & Notification Hub", moduleId: "messaging" },
  { id: "messaging.Shared Team Inbox", label: "Shared Team Inbox", moduleId: "messaging" },
  { id: "workflows.Visual Flow Builder", label: "Visual Flow Builder", moduleId: "workflows" },
  { id: "workflows.Stage Entry Automated Triggers", label: "Stage Entry Automated Triggers", moduleId: "workflows" },
  { id: "workflows.Cross-Entity Lifecycle Movement", label: "Cross-Entity Lifecycle Movement", moduleId: "workflows" },
  { id: "workflows.Webhooks & External Integrations", label: "Webhooks & External Integrations", moduleId: "workflows" },
  { id: "documents.Fillable Docx / PDF Generation", label: "Fillable Docx / PDF Generation", moduleId: "documents" },
  { id: "documents.Patient Registration Web Forms", label: "Patient Registration Web Forms", moduleId: "documents" },
  { id: "documents.E-Signature Capture", label: "E-Signature Capture", moduleId: "documents" },
  { id: "documents.EHR Document Vault", label: "EHR Document Vault", moduleId: "documents" },
  { id: "billing.Digital Invoicing & Receipts", label: "Digital Invoicing & Receipts", moduleId: "billing" },
  { id: "billing.Stripe / Razorpay Payment Links", label: "Stripe / Razorpay Payment Links", moduleId: "billing" },
  { id: "billing.Insurance Claim Filing (CMS 1500)", label: "Insurance Claim Filing (CMS 1500)", moduleId: "billing" },
  { id: "billing.Financial Transaction Logs", label: "Financial Transaction Logs", moduleId: "billing" },
  { id: "scribe.Real-time Clinical Audio Transcription", label: "Real-time Clinical Audio Transcription", moduleId: "scribe" },
  { id: "scribe.SOAP Note Auto-Generation", label: "SOAP Note Auto-Generation", moduleId: "scribe" },
  { id: "scribe.Diagnostic Code Suggestions (ICD-10)", label: "Diagnostic Code Suggestions (ICD-10)", moduleId: "scribe" },
] as const;

export const ALL_FEATURE_DETAIL_TARGETS = [
  ...FEATURE_UPGRADE_PAGES.map((p) => ({ id: p.id, label: p.label, targetType: "page" as const })),
  ...FEATURE_UPGRADE_MODULES.map((m) => ({ id: m.id, label: m.label, targetType: "module" as const })),
  ...FEATURE_KEY_TARGETS.map((f) => ({ id: f.id, label: f.label, targetType: "feature" as const })),
  ...FEATURE_UPGRADE_INTEGRATIONS.map((i) => ({ id: i.id, label: i.label, targetType: "integration" as const })),
];

const STORAGE_KEY = "mantra_admin_feature_upgrade_cms_v1";
const SYNC_EVENT = "mantra-feature-upgrade-cms-updated";

const SAMPLE_INTEGRATION_VIDEO_URL = "https://youtu.be/211UG5b9swI";

const DEFAULT_RECOMMENDED_INTEGRATION_IDS = new Set([
  "cliniko",
  "healthie",
  "gmail",
  "whatsapp-business",
]);

const DEFAULT_INCLUDED_IN_PLAN_IDS = new Set([
  "cliniko",
  "healthie",
  "mantracare",
  "twilio",
  "plivo",
  "voicelink",
  "gmail",
  "outlook",
  "twilio-sms",
  "whatsapp-business",
]);

function createIntegrationCmsEntry(
  id: string,
  featureName: string,
  overviewHeading: string,
  overviewDescription: string,
  capabilities: { title: string; description: string }[],
  requirements: { title: string; description: string }[]
): FeatureUpgradeCmsEntry {
  const isRecommended = DEFAULT_RECOMMENDED_INTEGRATION_IDS.has(id);
  const includedInPlan = DEFAULT_INCLUDED_IN_PLAN_IDS.has(id);
  const rating = isRecommended ? "4.9" : "4.8";

  const sections: FeatureUpgradeSection[] = [
    {
      id: `sec-${id}-overview`,
      heading: overviewHeading,
      description: overviewDescription,
      keyPoints: [
        ...capabilities.map((cap, idx) => ({
          id: `pt-${id}-cap-${idx}`,
          title: cap.title,
          description: cap.description,
          resourceType: "none" as const,
        })),
        {
          id: `pt-${id}-video`,
          title: `${featureName} setup walkthrough`,
          description: `Watch a quick overview of connecting ${featureName} and syncing live workflows with MantraAssist.`,
          resourceType: "video",
          resourceName: `${featureName} Integration Walkthrough`,
          resourceValue: SAMPLE_INTEGRATION_VIDEO_URL,
        },
      ],
    },
    {
      id: `sec-${id}-setup`,
      heading: "What you need to get started",
      description: `Connect ${featureName} in a few minutes—everything is built in with no external plugins required.`,
      keyPoints: requirements.map((req, idx) => ({
        id: `pt-${id}-req-${idx}`,
        title: req.title,
        description: req.description,
        resourceType: "none" as const,
      })),
    },
  ];

  return {
    id: `upg-int-${id}`,
    targetType: "integration",
    moduleId: id,
    featureName,
    headerTitle: featureName,
    headerDescription: overviewDescription,
    rating,
    isRecommended,
    includedInPlan,
    sectionHeading: overviewHeading,
    summary: overviewDescription,
    bullets: capabilities.map((c) => c.title),
    benefitItems: sections.flatMap((s) => s.keyPoints),
    sections,
    isActive: true,
    updatedAt: "2026-03-01",
  };
}

const DEFAULT_INTEGRATION_FEATURE_DETAILS: FeatureUpgradeCmsEntry[] = [
  // EHR
  createIntegrationCmsEntry(
    "cliniko",
    "Cliniko",
    "What Cliniko syncs with MantraAssist",
    "Let your AI receptionist work directly with Cliniko patient records, bookings, and practitioner calendars in real time.",
    [
      { title: "Two-way patient & appointment sync", description: "Look up patients, book new appointments, and reschedule visits directly in Cliniko." },
      { title: "Automated call notes & reminders", description: "Write AI call summaries back to patient files and send automated appointment reminders." },
    ],
    [
      { title: "Cliniko API key", description: "Generate an API key from your Cliniko My Info page with administrator access." },
      { title: "Clinic shard / region", description: "Confirm your Cliniko region (e.g. au1, uk1, us1) during connection." },
    ]
  ),
  createIntegrationCmsEntry(
    "healthie",
    "Healthie",
    "What Healthie syncs with MantraAssist",
    "Connect Healthie EHR, telehealth, and nutrition coaching workflows so intake, scheduling, and care notes stay in sync.",
    [
      { title: "Real-time appointment & intake sync", description: "Book telehealth or in-person sessions and sync patient intake details automatically." },
      { title: "Charting & conversation updates", description: "Log AI call outcomes and follow-up tasks directly against Healthie client profiles." },
    ],
    [
      { title: "Healthie API credentials", description: "Provide your Healthie API key and organization environment from Settings." },
      { title: "Provider calendar mapping", description: "Map MantraAssist AI workflows to your active Healthie providers." },
    ]
  ),
  createIntegrationCmsEntry(
    "mantracare",
    "MantraCare",
    "What MantraCare syncs with MantraAssist",
    "Unify MantraCare clinical schedules, patient profiles, and care coordination with MantraAssist AI voice and messaging.",
    [
      { title: "Instant patient lookup & booking", description: "Verify patient records and schedule consultations during live inbound calls." },
      { title: "Care team task handoff", description: "Route post-call summaries and follow-up tasks straight to MantraCare coordinators." },
    ],
    [
      { title: "MantraCare workspace token", description: "Copy your workspace integration token from MantraCare Admin." },
      { title: "Active clinic locations", description: "Select which clinic branches and services should sync." },
    ]
  ),
  createIntegrationCmsEntry(
    "epic",
    "Epic",
    "What Epic FHIR syncs with MantraAssist",
    "Integrate Epic EHR via SMART on FHIR APIs so AI receptionists and clinical workflows stay aligned with hospital records.",
    [
      { title: "FHIR patient & slot queries", description: "Search patient demographics and check provider slot availability securely." },
      { title: "Encounter & call documentation", description: "Push structured call summaries and intake context into Epic workflows." },
    ],
    [
      { title: "Epic App Orchard Client ID", description: "Provide your FHIR Client ID, base URL, and OAuth credentials." },
      { title: "IT administrator approval", description: "Ensure FHIR read/write scopes are enabled for your Epic environment." },
    ]
  ),
  createIntegrationCmsEntry(
    "athena",
    "Athena Health",
    "What athenahealth syncs with MantraAssist",
    "Connect athenaOne scheduling, patient registration, and clinical inbox workflows directly to your AI receptionist.",
    [
      { title: "Bidirectional appointment scheduling", description: "Book, confirm, and reschedule athenahealth visits during patient calls." },
      { title: "Patient demographics & insurance capture", description: "Collect updated contact details and sync them back to athenaOne." },
    ],
    [
      { title: "athenahealth Practice ID & API key", description: "Enter your Practice ID, Client ID, and Client Secret from the developer portal." },
      { title: "Department mapping", description: "Choose the athenahealth departments enabled for AI call handling." },
    ]
  ),
  // CRM / Data Source
  createIntegrationCmsEntry(
    "phorest",
    "Phorest",
    "What Phorest syncs with MantraAssist",
    "Enable MantraAssist AI to answer clinic and salon calls, check Phorest availability, and manage client appointments.",
    [
      { title: "Real-time service & staff availability", description: "Book and reschedule client appointments against live Phorest rosters." },
      { title: "Lead capture & triage routing", description: "Create new client profiles automatically and route urgent requests." },
    ],
    [
      { title: "Phorest Business ID & API credentials", description: "Enter your Phorest Business ID, Branch ID, and API key." },
      { title: "Service catalog sync", description: "Select which Phorest treatments and staff members are bookable via AI." },
    ]
  ),
  createIntegrationCmsEntry(
    "bitrix24",
    "Bitrix 24",
    "What Bitrix24 syncs with MantraAssist",
    "Turn every inbound call and message into Bitrix24 leads, deals, and activities automatically.",
    [
      { title: "Two-way lead & deal pipeline sync", description: "Create or update Bitrix24 CRM leads and move deals as calls progress." },
      { title: "Call recordings & activity logging", description: "Attach AI call transcripts and outcomes directly to Bitrix24 timelines." },
    ],
    [
      { title: "Bitrix24 incoming webhook URL", description: "Generate a REST webhook in Bitrix24 with CRM and Telephony permissions." },
      { title: "Pipeline stage mapping", description: "Map MantraAssist call dispositions to your Bitrix24 deal stages." },
    ]
  ),
  createIntegrationCmsEntry(
    "hubspot",
    "HubSpot",
    "What HubSpot syncs with MantraAssist",
    "Keep HubSpot contacts, deals, and call engagements synchronized with every MantraAssist AI conversation.",
    [
      { title: "Automatic contact & deal creation", description: "Log new inquiries as HubSpot contacts and associate deals in your pipeline." },
      { title: "Call transcript & note logging", description: "Record call summaries and recordings on the HubSpot contact timeline." },
    ],
    [
      { title: "HubSpot Private App token or OAuth", description: "Authorize HubSpot access with CRM Contacts, Deals, and Engagements scopes." },
      { title: "Field mapping", description: "Review default contact and lifecycle stage mappings before syncing." },
    ]
  ),
  createIntegrationCmsEntry(
    "salesforce",
    "Salesforce",
    "What Salesforce syncs with MantraAssist",
    "Connect Salesforce Leads, Contacts, and Opportunities so every AI call updates your enterprise CRM.",
    [
      { title: "Lead & Opportunity synchronization", description: "Create or enrich Salesforce records from live inbound and outbound AI calls." },
      { title: "Activity & task creation", description: "Log call tasks, transcripts, and follow-ups automatically on Salesforce objects." },
    ],
    [
      { title: "Salesforce OAuth / Connected App", description: "Sign in with a Salesforce administrator account or Connected App credentials." },
      { title: "Object & process selection", description: "Choose which internal workflows use Salesforce data." },
    ]
  ),
  createIntegrationCmsEntry(
    "custom-api",
    "Custom API",
    "What Custom API connects with MantraAssist",
    "Connect your proprietary EHR, booking system, or internal REST API using configurable endpoints and field mappings.",
    [
      { title: "Flexible REST endpoint integration", description: "Query availability, fetch patient records, and submit bookings via your own API." },
      { title: "Custom authentication headers", description: "Support Bearer tokens, API keys, or custom HTTP headers securely." },
    ],
    [
      { title: "Base API URL & auth headers", description: "Provide your HTTPS endpoint URL and authentication credentials." },
      { title: "JSON payload mapping", description: "Map MantraAssist fields to your API request and response schema." },
    ]
  ),
  createIntegrationCmsEntry(
    "custom-webhook",
    "Custom Webhook",
    "What Custom Webhook sends from MantraAssist",
    "Stream real-time call, booking, lead, and task events from MantraAssist to any external endpoint or automation tool.",
    [
      { title: "Real-time event delivery", description: "Push JSON payloads immediately when calls end, appointments book, or leads update." },
      { title: "Signed webhook verification", description: "Verify every payload using your shared HMAC signing secret." },
    ],
    [
      { title: "HTTPS destination URL", description: "Provide a publicly reachable HTTPS endpoint that accepts POST requests." },
      { title: "Event subscription selection", description: "Choose which workspace events trigger webhook delivery." },
    ]
  ),
  // Telephony
  createIntegrationCmsEntry(
    "twilio",
    "Twilio",
    "What Twilio powers in MantraAssist",
    "Use your Twilio account for inbound AI receptionist lines, outbound follow-up calls, call recording, and live transcripts.",
    [
      { title: "Inbound & outbound AI voice routing", description: "Route Twilio numbers by priority, targeted country, and AI agent workflow." },
      { title: "Recording & Call Logs transcripts", description: "Capture every conversation with searchable transcripts and call analytics." },
    ],
    [
      { title: "Twilio Account SID & Auth Token", description: "Copy your Account SID and Auth Token from the Twilio Console." },
      { title: "Active Twilio phone numbers", description: "Assign existing or newly purchased Twilio numbers to MantraAssist workflows." },
    ]
  ),
  createIntegrationCmsEntry(
    "plivo",
    "Plivo",
    "What Plivo powers in MantraAssist",
    "Connect Plivo voice APIs and SIP trunks, or buy new local and toll-free numbers directly for AI calling.",
    [
      { title: "Global voice & number provisioning", description: "Buy and activate Plivo phone numbers or connect existing SIP trunks." },
      { title: "Inbound & outbound AI workflows", description: "Route calls by priority, country targeting, and assigned AI agents." },
    ],
    [
      { title: "Plivo Auth ID & Auth Token", description: "Copy your Auth ID and Auth Token from the Plivo Console." },
      { title: "KYC for India numbers (if buying +91)", description: "Submit regulatory KYC when provisioning Indian phone numbers." },
    ]
  ),
  createIntegrationCmsEntry(
    "voicelink",
    "VoiceLink",
    "What VoiceLink powers in MantraAssist",
    "Provision managed VoiceLink phone numbers with instant US/UK activation or India KYC verification.",
    [
      { title: "Built-in number purchasing", description: "Buy local, toll-free, or mobile numbers in seconds without external carrier setup." },
      { title: "AI-ready voice routing", description: "Automatically route inbound and outbound calls to your AI receptionist." },
    ],
    [
      { title: "VoiceLink API Key", description: "Connect using your workspace VoiceLink credentials or buy numbers directly." },
      { title: "Regulatory KYC (India only)", description: "Required only when purchasing +91 Indian numbers." },
    ]
  ),
  createIntegrationCmsEntry(
    "tata-tele",
    "Tata Tele",
    "What Tata Tele powers in MantraAssist",
    "Connect Tata Tele enterprise SIP trunks and Indian business numbers to MantraAssist AI voice agents.",
    [
      { title: "Enterprise Indian voice routing", description: "Handle high-volume inbound and outbound patient calls across India." },
      { title: "Priority & process assignment", description: "Map Tata Tele DIDs directly to Receptionist, Follow-up, or Support flows." },
    ],
    [
      { title: "Tata Tele API key & DID numbers", description: "Obtain your Smartflo / Tata Tele API credentials and active DID numbers." },
      { title: "SIP / Webhook configuration", description: "Verify inbound call forwarding to your MantraAssist voice endpoint." },
    ]
  ),
  createIntegrationCmsEntry(
    "exotel",
    "Exotel",
    "What Exotel powers in MantraAssist",
    "Integrate Exotel cloud telephony to route regional inbound calls and automated outbound reminders through MantraAssist.",
    [
      { title: "Regional ExoPhone call handling", description: "Answer calls on your Exotel virtual numbers with AI voice receptionists." },
      { title: "Call status & recording sync", description: "Log call durations, outcomes, and transcripts inside MantraAssist Call Logs." },
    ],
    [
      { title: "Exotel Account SID, API Key & Token", description: "Retrieve your Exotel API credentials and subdomain from the Exotel dashboard." },
      { title: "ExoPhone number", description: "Select the Exotel virtual numbers to connect." },
    ]
  ),
  createIntegrationCmsEntry(
    "zadarma",
    "Zadarma",
    "What Zadarma powers in MantraAssist",
    "Connect Zadarma VoIP and international SIP trunks for global AI calling and local caller IDs.",
    [
      { title: "International DID & SIP trunking", description: "Route calls across 100+ countries with local presence and low latency." },
      { title: "Unified call logs & routing rules", description: "Manage country targeting, priority, and workflow assignment in one place." },
    ],
    [
      { title: "Zadarma API Key & Secret", description: "Generate API credentials inside your Zadarma Personal Area." },
      { title: "SIP / virtual number", description: "Attach your active Zadarma numbers to MantraAssist." },
    ]
  ),
  createIntegrationCmsEntry(
    "other-telephony",
    "Other Provider",
    "Bring your own SIP or telephony provider",
    "Connect any standards-compliant SIP trunk or custom VoIP carrier to MantraAssist AI voice workflows.",
    [
      { title: "Custom SIP trunking", description: "Connect existing carrier trunks without porting your phone numbers." },
      { title: "Inbound & outbound routing", description: "Configure priority, targeted countries, and AI agent assignment per line." },
    ],
    [
      { title: "SIP server host & credentials", description: "Provide your SIP domain, port, username, and password or IP allowlist." },
      { title: "DID numbers", description: "List the phone numbers routed over this trunk." },
    ]
  ),
  // Mailbox
  createIntegrationCmsEntry(
    "gmail",
    "Gmail",
    "What Gmail syncs with MantraAssist",
    "Bring your clinic Gmail inbox into MantraAssist so emails, patient inquiries, and AI follow-ups live alongside calls.",
    [
      { title: "Two-way email thread sync", description: "Read and reply to patient emails directly from the MantraAssist inbox." },
      { title: "Automatic lead & contact matching", description: "Link incoming email inquiries to existing patient profiles or new leads." },
    ],
    [
      { title: "Google Workspace / Gmail account", description: "Authorize Gmail access with one-click Google sign-in." },
      { title: "Folder & label preferences", description: "Choose which inbox folders or labels sync with MantraAssist." },
    ]
  ),
  createIntegrationCmsEntry(
    "outlook",
    "Outlook",
    "What Outlook syncs with MantraAssist",
    "Connect Microsoft 365 / Outlook mailboxes to unify clinic email communication with patient records and workflows.",
    [
      { title: "Shared inbox & reply sync", description: "Send and receive Outlook emails without leaving MantraAssist." },
      { title: "Contact & task linking", description: "Associate email conversations with patient profiles, deals, and follow-up tasks." },
    ],
    [
      { title: "Microsoft 365 account", description: "Sign in with your Microsoft Outlook or Exchange Online account." },
      { title: "Mailbox folder selection", description: "Pick the folders you want synchronized." },
    ]
  ),
  createIntegrationCmsEntry(
    "imap",
    "Other (IMAP/SMTP)",
    "What IMAP/SMTP syncs with MantraAssist",
    "Connect any custom domain mailbox via standard IMAP and SMTP protocols.",
    [
      { title: "Universal email sync", description: "Sync incoming messages via IMAP and send replies via SMTP." },
      { title: "Unified patient timeline", description: "Keep email threads organized alongside calls, SMS, and WhatsApp." },
    ],
    [
      { title: "IMAP & SMTP server details", description: "Provide hostnames, ports, SSL/TLS settings, email address, and app password." },
      { title: "Folder configuration", description: "Select which mailbox folders to monitor." },
    ]
  ),
  // SMS
  createIntegrationCmsEntry(
    "twilio-sms",
    "Twilio SMS",
    "What Twilio SMS powers in MantraAssist",
    "Send automated appointment reminders, missed-call text-backs, and two-way patient SMS conversations.",
    [
      { title: "Two-way patient texting", description: "Receive and reply to patient SMS messages inside MantraAssist Chats." },
      { title: "Missed-call & reminder automations", description: "Trigger instant SMS follow-ups when calls are missed or visits are booked." },
    ],
    [
      { title: "Twilio Account SID & Auth Token", description: "Use your Twilio credentials with an SMS-capable phone number." },
      { title: "Messaging sender number", description: "Select the Twilio number or Messaging Service SID for outbound SMS." },
    ]
  ),
  // Marketing
  createIntegrationCmsEntry(
    "meta-leads",
    "Meta Lead Ads",
    "What Meta Lead Ads syncs with MantraAssist",
    "Capture Facebook and Instagram Lead Ad submissions in real time and trigger instant AI follow-up calls or messages.",
    [
      { title: "Instant lead ingestion", description: "Pull new Meta Lead Ad form submissions into MantraAssist within seconds." },
      { title: "Automated speed-to-lead outreach", description: "Trigger AI voice calls, WhatsApp messages, or tasks automatically." },
    ],
    [
      { title: "Meta Business & Page access", description: "Connect your Facebook Page and grant Lead Retrieval permissions." },
      { title: "Lead form mapping", description: "Map Meta form fields to MantraAssist Contact and Lead attributes." },
    ]
  ),
  createIntegrationCmsEntry(
    "whatsapp-business",
    "WhatsApp Business",
    "What WhatsApp Business syncs with MantraAssist",
    "Engage patients on WhatsApp with approved templates, AI-assisted replies, and automated appointment reminders.",
    [
      { title: "Two-way WhatsApp inbox", description: "Manage patient WhatsApp conversations in Chats with full profile context." },
      { title: "Approved templates & automations", description: "Send appointment confirmations, intake links, and follow-up broadcasts." },
    ],
    [
      { title: "WhatsApp Business Account (WABA)", description: "Provide your Meta WABA ID, Phone Number ID, and permanent access token." },
      { title: "Approved message templates", description: "Sync your Meta-approved templates for outbound notifications." },
    ]
  ),
];

function createMigratedPageEntry(
  id: string,
  name: string,
  routeKey: string,
  title: string,
  description: string,
  bullets: string[],
  videoUrl?: string
): FeatureUpgradeCmsEntry {
  const hasContent = Boolean(description.trim() || bullets.length > 0 || videoUrl);
  const keyPoints: FeatureUpgradeBenefitItem[] = [
    ...bullets.map((b, idx) => ({
      id: `pt-${id}-${idx}`,
      title: b,
      resourceType: "none" as const,
    })),
    ...(videoUrl
      ? [
          {
            id: `pt-${id}-video`,
            title: `${name} walkthrough`,
            description: `Watch how ${name} works in MantraAssist.`,
            resourceType: "video" as const,
            resourceName: `${name} Overview`,
            resourceValue: videoUrl,
          },
        ]
      : []),
  ];

  return {
    id: `upg-${id}`,
    targetType: "page",
    moduleId: id,
    routeKey,
    featureName: name,
    headerTitle: title || name,
    headerDescription: description,
    sectionHeading: hasContent ? `How ${name} works` : "",
    summary: description,
    bullets,
    benefitItems: keyPoints,
    sections: hasContent
      ? [
          {
            id: `sec-${id}-main`,
            heading: `How ${name} works`,
            description,
            keyPoints,
          },
        ]
      : [],
    isActive: true,
    updatedAt: "2026-03-01",
  };
}

const DEFAULT_PAGE_FEATURE_DETAILS: FeatureUpgradeCmsEntry[] = [
  createMigratedPageEntry(
    "page-tasks",
    "Tasks",
    "/tasks",
    "How Tasks Works",
    "Tasks help you delegate operational assignments, track clinical checklists, and coordinate with team members across workflow stages.",
    [
      "Track personal assignments in 'My Tasks' and delegated assignments in 'Tasks by me'",
      "Move tasks through customizable pipeline stages with visual progress tracking",
      "Attach interactive checklists and assign items to specific team members",
      "Filter and search tasks by workflow, urgency, priority, and assignees",
    ],
    "https://youtu.be/211UG5b9swI"
  ),
  createMigratedPageEntry(
    "page-contacts",
    "Contacts",
    "/contacts",
    "How Contacts Works",
    "Manage patients, leads, and external partners with complete clinical history, communication logs, and custom intake fields.",
    [
      "View unified contact profiles with timeline activity and documents",
      "Segment contacts by stage, tags, or care team assignment",
      "Launch calls, messages, or tasks directly from any contact record",
    ],
    "https://youtu.be/211UG5b9swI"
  ),
  createMigratedPageEntry(
    "page-appointments",
    "Appointments",
    "/appointments",
    "How Appointments Works",
    "Schedule consultations, manage provider availability, and automate reminders across in-person and telehealth visits.",
    [
      "Book and reschedule visits across calendar, day, and list views",
      "Track confirmation status, check-ins, and no-show follow-ups",
      "Sync intake forms and pre-visit checklists automatically",
    ],
    "https://youtu.be/211UG5b9swI"
  ),
  createMigratedPageEntry(
    "page-process",
    "Process",
    "/process",
    "How Process Works",
    "Track every client and operational workflow across customizable stages with automated triggers and stage-level SLAs.",
    [
      "Visualize pipeline progress across Kanban and list layouts",
      "Automate stage transitions, notifications, and follow-up tasks",
      "Monitor bottlenecks and stage conversion metrics in real time",
    ],
    "https://youtu.be/211UG5b9swI"
  ),
  createMigratedPageEntry(
    "page-chats",
    "Chats",
    "/chats",
    "How Chats Works",
    "Collaborate across SMS, WhatsApp, email, and web chat from a single unified inbox with AI-assisted replies.",
    [
      "Respond across channels without switching tools",
      "Assign conversations to team members and track SLA status",
      "Insert templates, forms, and task links directly in thread",
    ],
    "https://youtu.be/211UG5b9swI"
  ),
  createMigratedPageEntry(
    "page-call-logs",
    "Call Logs",
    "/call-logs",
    "How Call Logs Works",
    "Review inbound and outbound call recordings, AI transcripts, call outcomes, and automated follow-up actions.",
    [
      "Listen to call recordings and inspect AI-generated summaries",
      "Filter by call outcome, duration, direction, and agent",
      "Create follow-up tasks or update contact stages from any call",
    ],
    "https://youtu.be/211UG5b9swI"
  ),
  createMigratedPageEntry(
    "page-overview",
    "Overview",
    "/overview",
    "How Overview Works",
    "Monitor clinic performance, active tasks, call volume, and conversion funnels from a real-time workspace dashboard.",
    [
      "Track daily inbound calls, completed sessions, and missed-call trends",
      "Jump straight into pending onboarding or operational tasks",
    ],
    "https://youtu.be/211UG5b9swI"
  ),
  createMigratedPageEntry(
    "page-integrations",
    "Integrations",
    "/settings/integrations",
    "How Integrations Works",
    "Connect your phone numbers, EHR, CRM, email, and messaging channels with built-in adapters.",
    [
      "Manage test lines, purchased numbers, and SIP credentials",
      "Configure two-way sync and field mappings per integration",
    ],
    "https://youtu.be/211UG5b9swI"
  ),
  // Pages intentionally seeded as Empty so admins can spot gaps and fill them
  createMigratedPageEntry("page-reports", "Reports", "/reports", "Reports", "", []),
  createMigratedPageEntry("page-web-forms", "Web Forms", "/web-forms", "Web Forms", "", []),
  createMigratedPageEntry("page-knowledge-base", "Knowledge Base", "/knowledge-base", "Knowledge Base", "", []),
];

const DEFAULT_FEATURE_KEY_DETAILS: FeatureUpgradeCmsEntry[] = FEATURE_KEY_TARGETS.map((f) => ({
  id: `upg-feat-${f.id.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
  targetType: "feature",
  moduleId: f.id,
  featureKey: f.id,
  featureName: f.label,
  headerTitle: f.label,
  headerDescription: `${f.label} capabilities and automated clinical workflows in MantraAssist.`,
  sectionHeading: `About ${f.label}`,
  summary: `${f.label} helps your team streamline operations and reduce manual work.`,
  bullets: [`Enable ${f.label} across your active workspace workflows`],
  benefitItems: [
    {
      id: `pt-feat-${f.id.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-0`,
      title: `Enable ${f.label} across your active workspace workflows`,
      resourceType: "none",
    },
  ],
  sections: [
    {
      id: `sec-feat-${f.id.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
      heading: `About ${f.label}`,
      description: `${f.label} helps your team streamline operations and reduce manual work.`,
      keyPoints: [
        {
          id: `pt-feat-${f.id.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-0`,
          title: `Enable ${f.label} across your active workspace workflows`,
          resourceType: "none",
        },
      ],
    },
  ],
  isActive: true,
  updatedAt: "2026-03-01",
}));

export const DEFAULT_FEATURE_UPGRADE_CMS: FeatureUpgradeCmsEntry[] = [
  ...DEFAULT_PAGE_FEATURE_DETAILS,
  ...DEFAULT_FEATURE_KEY_DETAILS,
  ...DEFAULT_INTEGRATION_FEATURE_DETAILS,
  {
    id: "upg-scribe",
    moduleId: "scribe",
    featureName: "AI Scribe",
    sectionHeading: "What AI Scribe does for clinicians",
    summary:
      "Record patient consultations hands-free and convert ambient dialogue into structured SOAP notes, clinical summaries, and diagnostic code suggestions.",
    bullets: [
      "Real-time ambient audio transcription tuned for clinical terminology",
      "One-click SOAP note generation saved directly to patient records",
      "Upload recorded consultations (MP3, WAV, M4A) for structured documentation",
      "Diagnostic and procedure code suggestions to streamline billing",
    ],
    highlights: [
      { title: "Save 2+ hours daily", description: "Reduce after-hours charting with structured clinical notes." },
      { title: "Consistent records", description: "Standardized documentation across every provider." },
    ],
    isActive: true,
    updatedAt: "2026-03-01",
  },
  {
    id: "upg-telephony",
    moduleId: "telephony",
    featureName: "Call Logs & AI Telephony",
    sectionHeading: "Centralized call logs and AI telephony",
    summary:
      "Access 24/7 AI voice answering, call recordings, searchable transcripts, and automated missed-call callbacks in one place.",
    bullets: [
      "Complete inbound and outbound call history with AI-generated summaries",
      "24/7 AI receptionist that answers, triages, and books appointments",
      "Automated missed-call SMS and callback workflows",
      "Live call transfer and escalation rules for urgent inquiries",
    ],
    highlights: [
      { title: "24/7 call coverage", description: "Answer incoming calls after hours and during peak periods." },
      { title: "Full call visibility", description: "Review recordings and transcripts from a single log." },
    ],
    isActive: true,
    updatedAt: "2026-03-01",
  },
  {
    id: "upg-messaging",
    moduleId: "messaging",
    featureName: "Chats & Multi-Channel Inbox",
    sectionHeading: "Unified WhatsApp, SMS, email, and web chat",
    summary:
      "Manage patient conversations across channels from a shared team inbox with AI-assisted replies and approved templates.",
    bullets: [
      "Unified inbox for WhatsApp Business, two-way SMS, email, and web chat",
      "AI reply suggestions grounded in your clinic Knowledge Base",
      "Broadcast campaigns and reusable approved message templates",
      "Assign conversations to team members with full patient context",
    ],
    highlights: [
      { title: "Faster responses", description: "Draft clinical replies using Knowledge Base context." },
      { title: "Single thread history", description: "Keep patient messages synced to their profile." },
    ],
    isActive: true,
    updatedAt: "2026-03-01",
  },
  {
    id: "upg-workflows",
    moduleId: "workflows",
    featureName: "Workflows & Automations",
    sectionHeading: "Automated clinic workflows and follow-ups",
    summary:
      "Build multi-step pipelines and stage-triggered automations that route leads, send reminders, create tasks, and coordinate care.",
    bullets: [
      "Visual workflow builder with stage-entry triggers and conditional branching",
      "Automated appointment reminders, intake follow-ups, and overdue alerts",
      "Cross-entity actions across Contacts, Deals, Tasks, and Invoices",
      "Webhook and external integration triggers for clinic systems",
    ],
    highlights: [
      { title: "Automated follow-ups", description: "Trigger reminders and tasks automatically at each stage." },
      { title: "Standardized care", description: "Guide every patient through a consistent clinic journey." },
    ],
    isActive: true,
    updatedAt: "2026-03-01",
  },
  {
    id: "upg-billing",
    moduleId: "billing",
    featureName: "Invoices, Payments & Claims",
    sectionHeading: "Patient invoicing, payments, and claims",
    summary:
      "Create itemized invoices, collect online payments via payment links, and track CMS-1500 insurance claims from submission to reconciliation.",
    bullets: [
      "Digital invoices with automatic tax, discount, and balance calculation",
      "Stripe and Razorpay payment links sent via SMS or email",
      "Insurance claims tracking with status and denial management",
      "Revenue ledger and automated overdue payment reminders",
    ],
    highlights: [
      { title: "Online payments", description: "Patients can settle balances directly from their phone." },
      { title: "Unified ledger", description: "Track claims, payments, and balances in one place." },
    ],
    isActive: true,
    updatedAt: "2026-03-01",
  },
  {
    id: "upg-documents",
    moduleId: "documents",
    featureName: "Web Forms & Documents",
    sectionHeading: "Digital intake forms and clinical documents",
    summary:
      "Collect patient registration details online before visits and populate consent forms, prescriptions, and clinical documents with e-signatures.",
    bullets: [
      "Form builder synced directly to patient profile fields",
      "DOCX and PDF document generation using patient and visit variables",
      "Built-in e-signature capture and EHR document storage",
      "Shareable intake links via SMS, WhatsApp, or website",
    ],
    highlights: [
      { title: "Pre-visit intake", description: "Patients complete registration forms before arrival." },
      { title: "Auto-filled templates", description: "Reduce duplicate data entry across patient records." },
    ],
    isActive: true,
    updatedAt: "2026-03-01",
  },
];

export function getStoredFeatureUpgradeCms(): FeatureUpgradeCmsEntry[] {
  if (typeof window === "undefined") return DEFAULT_FEATURE_UPGRADE_CMS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_FEATURE_UPGRADE_CMS));
      return DEFAULT_FEATURE_UPGRADE_CMS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const defaultsByModule = new Map(
        DEFAULT_FEATURE_UPGRADE_CMS.map((def) => [def.moduleId, def])
      );
      const existingModuleIds = new Set(
        parsed.map((item: FeatureUpgradeCmsEntry) => item.moduleId)
      );
      const missingDefaults = DEFAULT_FEATURE_UPGRADE_CMS.filter(
        (def) => !existingModuleIds.has(def.moduleId)
      );
      let changed = missingDefaults.length > 0;

      const normalized = parsed.map((item: FeatureUpgradeCmsEntry) => {
        const def = defaultsByModule.get(item.moduleId);
        const resolvedType =
          item.targetType ||
          (FEATURE_UPGRADE_INTEGRATIONS.some((i) => i.id === item.moduleId)
            ? ("integration" as const)
            : ("module" as const));

        // Normalize legacy resourceUrl/resourceTitle if any
        const fixedSections = item.sections?.map((sec) => ({
          ...sec,
          keyPoints: sec.keyPoints.map((pt: any) => {
            if (!pt.resourceValue && pt.resourceUrl) {
              changed = true;
              return {
                ...pt,
                resourceValue: pt.resourceUrl,
                resourceName: pt.resourceName || pt.resourceTitle,
              };
            }
            return pt;
          }),
        }));

        const needsHeaderBackfill =
          def &&
          (item.headerTitle === undefined ||
            item.headerDescription === undefined ||
            item.rating === undefined ||
            item.isRecommended === undefined ||
            item.includedInPlan === undefined);

        if (needsHeaderBackfill) changed = true;

        return {
          ...item,
          targetType: resolvedType,
          headerTitle: item.headerTitle ?? def?.headerTitle ?? item.featureName,
          headerDescription: item.headerDescription ?? def?.headerDescription ?? item.summary,
          rating: item.rating ?? def?.rating ?? "4.8",
          isRecommended: item.isRecommended ?? def?.isRecommended ?? false,
          includedInPlan: item.includedInPlan ?? def?.includedInPlan ?? false,
          ...(fixedSections ? { sections: fixedSections } : {}),
        };
      });

      const merged = missingDefaults.length > 0 ? [...normalized, ...missingDefaults] : normalized;
      if (changed) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      }
      return merged;
    }
    return DEFAULT_FEATURE_UPGRADE_CMS;
  } catch {
    return DEFAULT_FEATURE_UPGRADE_CMS;
  }
}

export function saveStoredFeatureUpgradeCms(items: FeatureUpgradeCmsEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function getFeatureDetailStatus(entry: FeatureUpgradeCmsEntry): FeatureDetailStatus {
  const hasSections = Boolean(
    entry.sections &&
      entry.sections.some(
        (s) => s.heading?.trim() || s.description?.trim() || (s.keyPoints && s.keyPoints.length > 0)
      )
  );
  const hasLegacyContent = Boolean(
    entry.summary?.trim() ||
      entry.sectionHeading?.trim() ||
      (entry.bullets && entry.bullets.length > 0) ||
      (entry.benefitItems && entry.benefitItems.length > 0)
  );
  if (!hasSections && !hasLegacyContent) return "empty";
  return entry.isActive ? "published" : "draft";
}

export function getPublishedPageFeatureDetail(
  pathname?: string,
  title?: string
): FeatureUpgradeCmsEntry | null {
  const entries = getStoredFeatureUpgradeCms().filter(
    (e) => getFeatureDetailStatus(e) === "published"
  );
  const normPath = (pathname || "").toLowerCase().replace(/\/+$/, "") || "/";
  if (normPath) {
    const byRoute = entries.find((e) => {
      if (!e.routeKey) return false;
      const rk = e.routeKey.toLowerCase().replace(/\/+$/, "");
      return normPath === rk || normPath.startsWith(`${rk}/`);
    });
    if (byRoute) return byRoute;
  }
  if (title) {
    const tNorm = title.trim().toLowerCase();
    const byName = entries.find(
      (e) =>
        e.targetType === "page" &&
        (e.featureName.trim().toLowerCase() === tNorm ||
          (e.headerTitle || "").trim().toLowerCase() === tNorm)
    );
    if (byName) return byName;
  }
  return null;
}

export function getFeatureUpgradeContent(
  moduleId?: string,
  featureLabel?: string
): FeatureUpgradeCmsEntry | null {
  const entries = getStoredFeatureUpgradeCms().filter((e) => e.isActive);
  if (moduleId) {
    const byModule = entries.find((e) => e.moduleId === moduleId);
    if (byModule) return byModule;
  }
  if (featureLabel) {
    const norm = featureLabel.trim().toLowerCase();
    const byName = entries.find((e) => e.featureName.trim().toLowerCase() === norm);
    if (byName) return byName;
  }
  return null;
}

export function useFeatureUpgradeCms() {
  const [entries, setEntries] = useState<FeatureUpgradeCmsEntry[]>(() =>
    getStoredFeatureUpgradeCms()
  );

  useEffect(() => {
    const handleSync = () => setEntries(getStoredFeatureUpgradeCms());
    window.addEventListener(SYNC_EVENT, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const addEntry = useCallback(
    (payload: Omit<FeatureUpgradeCmsEntry, "id" | "updatedAt">) => {
      const created: FeatureUpgradeCmsEntry = {
        ...payload,
        id: `upg-${Date.now()}`,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      const next = [created, ...getStoredFeatureUpgradeCms()];
      saveStoredFeatureUpgradeCms(next);
      setEntries(next);
      return created;
    },
    []
  );

  const updateEntry = useCallback(
    (id: string, patch: Partial<Omit<FeatureUpgradeCmsEntry, "id">>) => {
      const next = getStoredFeatureUpgradeCms().map((item) =>
        item.id === id
          ? { ...item, ...patch, updatedAt: new Date().toISOString().slice(0, 10) }
          : item
      );
      saveStoredFeatureUpgradeCms(next);
      setEntries(next);
    },
    []
  );

  const deleteEntry = useCallback((id: string) => {
    const next = getStoredFeatureUpgradeCms().filter((item) => item.id !== id);
    saveStoredFeatureUpgradeCms(next);
    setEntries(next);
  }, []);

  const importEntries = useCallback(
    (incoming: Array<Partial<FeatureUpgradeCmsEntry>>, mode: "merge" | "replace" = "merge") => {
      const today = new Date().toISOString().slice(0, 10);
      const normalized: FeatureUpgradeCmsEntry[] = incoming
        .filter((item) => item && (item.featureName || item.moduleId))
        .map((item, idx) => {
          const benefitItems: FeatureUpgradeBenefitItem[] = Array.isArray(item.benefitItems)
            ? item.benefitItems.map((b, bIdx) => ({
                id: b.id || `ben-${Date.now()}-${idx}-${bIdx}`,
                title: String(b.title || "").trim(),
                description: b.description ? String(b.description) : undefined,
                resourceType: (b.resourceType || "none") as FeatureUpgradeResourceType,
                resourceValue: b.resourceValue ? String(b.resourceValue) : undefined,
                resourceName: b.resourceName ? String(b.resourceName) : undefined,
              }))
            : (Array.isArray(item.bullets) ? item.bullets : []).map((text, bIdx) => ({
                id: `ben-${Date.now()}-${idx}-${bIdx}`,
                title: String(text),
                resourceType: "none" as const,
              }));

          const bullets =
            Array.isArray(item.bullets) && item.bullets.length > 0
              ? item.bullets.map(String)
              : benefitItems.map((b) => b.title).filter(Boolean);

          return {
            id: item.id || `upg-imp-${Date.now()}-${idx}`,
            moduleId: String(item.moduleId || "scribe"),
            featureName: String(item.featureName || item.moduleId || "Feature"),
            sectionHeading: String(item.sectionHeading || `What ${item.featureName || "this feature"} does`),
            summary: String(item.summary || ""),
            richContentHtml: item.richContentHtml ? String(item.richContentHtml) : undefined,
            imageUrl: item.imageUrl ? String(item.imageUrl) : undefined,
            videoUrl: item.videoUrl ? String(item.videoUrl) : undefined,
            htmlBlock: item.htmlBlock ? String(item.htmlBlock) : undefined,
            bullets,
            benefitItems,
            highlights: Array.isArray(item.highlights) ? item.highlights : undefined,
            isActive: item.isActive !== false,
            updatedAt: today,
          };
        });

      if (mode === "replace") {
        saveStoredFeatureUpgradeCms(normalized);
        setEntries(normalized);
        return normalized.length;
      }

      const existing = [...getStoredFeatureUpgradeCms()];
      normalized.forEach((entry) => {
        const matchIdx = existing.findIndex(
          (e) => e.moduleId === entry.moduleId || e.id === entry.id
        );
        if (matchIdx >= 0) {
          existing[matchIdx] = { ...existing[matchIdx], ...entry, id: existing[matchIdx].id };
        } else {
          existing.unshift(entry);
        }
      });
      saveStoredFeatureUpgradeCms(existing);
      setEntries(existing);
      return normalized.length;
    },
    []
  );

  return { entries, addEntry, updateEntry, deleteEntry, importEntries };
}

/** RFC-4180 CSV parser supporting quoted fields, embedded commas, escaped quotes, and newlines. */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const text = csvText.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function normalizeResourceType(raw?: string): FeatureUpgradeResourceType {
  const val = (raw || "").trim().toLowerCase();
  if (val === "photo" || val === "image") return "image";
  if (val === "video") return "video";
  if (val === "url" || val === "link") return "url";
  if (val === "html" || val === "html block") return "html";
  if (val === "file") return "file";
  return "none";
}

function parseBooleanActive(raw?: string): boolean {
  const val = (raw || "").trim().toLowerCase();
  if (val === "false" || val === "0" || val === "no" || val === "inactive") return false;
  return true;
}

export const SAMPLE_SECTIONS_CSV = [
  "section_heading,section_description,point_title,point_description,resource_type,resource_value,resource_name",
  '"Ambient Clinical Documentation","Capture every consultation hands-free and generate structured SOAP notes automatically.","Real-time ambient audio transcription","Tuned for medical terminology across specialties.",video,https://youtu.be/211UG5b9swI,',
  '"Ambient Clinical Documentation","Capture every consultation hands-free and generate structured SOAP notes automatically.","Preview generated SOAP note","Review Subjective, Objective, Assessment, and Plan sections before signing.",image,https://placehold.co/800x450/f8fafc/043670?text=SOAP+Note+Preview,',
  '"Ambient Clinical Documentation","Capture every consultation hands-free and generate structured SOAP notes automatically.","One-click EHR chart sync","Push finalized notes directly into the patient encounter.",none,,',
  '"Coding & Compliance","Reduce manual billing review with automated code suggestions and audit-ready logs.","ICD-10 & CPT code suggestions","Surface relevant diagnostic codes from the consultation transcript.",url,https://www.cms.gov/medicare/coding-billing,',
  '"Coding & Compliance","Reduce manual billing review with automated code suggestions and audit-ready logs.","HIPAA-aligned audit summary","Every note includes timestamped speaker attribution.",html,"<div class=""text-xs text-slate-700""><strong>Compliance Note:</strong> All transcripts are encrypted in transit and at rest.</div>",',
].join("\n");

export const SAMPLE_FEATURE_UPGRADES_CSV = [
  "module_id,feature_name,is_active,section_heading,section_description,point_title,point_description,resource_type,resource_value,resource_name",
  'scribe,"AI Scribe",true,"What AI Scribe does for clinicians","Convert ambient patient dialogue into structured SOAP notes and diagnostic suggestions.","Real-time ambient audio transcription","Tuned for clinical terminology across specialties.",video,https://youtu.be/211UG5b9swI,',
  'scribe,"AI Scribe",true,"What AI Scribe does for clinicians","Convert ambient patient dialogue into structured SOAP notes and diagnostic suggestions.","Structured SOAP note preview","Edit and approve notes before saving to the patient record.",image,https://placehold.co/800x450/f8fafc/043670?text=AI+Scribe+Preview,',
  'scribe,"AI Scribe",true,"Coding & Review","Speed up post-visit billing and documentation review.","Diagnostic code suggestions","Automatic ICD-10 suggestions from visit context.",url,https://www.cms.gov/medicare/coding-billing,',
  'telephony,"Call Logs & AI Telephony",true,"Centralized call logs and AI telephony","Access 24/7 AI voice answering, recordings, and missed-call callbacks.","24/7 AI receptionist answering","Answer and triage patient calls after hours.",none,,',
  'telephony,"Call Logs & AI Telephony",true,"Centralized call logs and AI telephony","Access 24/7 AI voice answering, recordings, and missed-call callbacks.","Call transcript & summary","Review searchable transcripts for every call.",html,"<div class=""text-xs text-slate-700""><strong>Tip:</strong> Filter call logs by outcome and duration.</div>",',
].join("\n");

export function parseSectionsFromCsv(csvText: string): FeatureUpgradeSection[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);

  const hIdx = idx("section_heading");
  const dIdx = idx("section_description");
  const tIdx = idx("point_title");
  const pdIdx = idx("point_description");
  const rtIdx = idx("resource_type");
  const rvIdx = idx("resource_value");
  const rnIdx = idx("resource_name");

  if (hIdx === -1 || tIdx === -1) return [];

  const sectionMap = new Map<string, FeatureUpgradeSection>();

  rows.slice(1).forEach((cols, rIdx) => {
    const heading = (cols[hIdx] || "").trim();
    const description = dIdx >= 0 ? (cols[dIdx] || "").trim() : "";
    const pointTitle = (cols[tIdx] || "").trim();
    if (!heading && !pointTitle) return;

    const secKey = `${heading}::${description}`;
    if (!sectionMap.has(secKey)) {
      sectionMap.set(secKey, {
        id: `sec-csv-${Date.now()}-${rIdx}`,
        heading: heading || `Section ${sectionMap.size + 1}`,
        description,
        keyPoints: [],
      });
    }

    if (pointTitle) {
      const sec = sectionMap.get(secKey)!;
      sec.keyPoints.push({
        id: `kp-csv-${Date.now()}-${rIdx}`,
        title: pointTitle,
        description: pdIdx >= 0 ? (cols[pdIdx] || "").trim() || undefined : undefined,
        resourceType: normalizeResourceType(rtIdx >= 0 ? cols[rtIdx] : "none"),
        resourceValue: rvIdx >= 0 ? (cols[rvIdx] || "").trim() || undefined : undefined,
        resourceName: rnIdx >= 0 ? (cols[rnIdx] || "").trim() || undefined : undefined,
      });
    }
  });

  return Array.from(sectionMap.values());
}

export function parseFeatureUpgradesFromCsv(
  csvText: string
): Array<Partial<FeatureUpgradeCmsEntry>> {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);

  const mIdx = idx("module_id");
  const fnIdx = idx("feature_name");
  const actIdx = idx("is_active");
  const hIdx = idx("section_heading");
  const dIdx = idx("section_description");
  const tIdx = idx("point_title");
  const pdIdx = idx("point_description");
  const rtIdx = idx("resource_type");
  const rvIdx = idx("resource_value");
  const rnIdx = idx("resource_name");

  if (mIdx === -1 && fnIdx === -1) return [];

  const featureMap = new Map<
    string,
    {
      moduleId: string;
      featureName: string;
      isActive: boolean;
      sectionMap: Map<string, FeatureUpgradeSection>;
    }
  >();

  rows.slice(1).forEach((cols, rIdx) => {
    const moduleId = mIdx >= 0 ? (cols[mIdx] || "").trim() : "";
    const featureName = fnIdx >= 0 ? (cols[fnIdx] || "").trim() : "";
    if (!moduleId && !featureName) return;

    const fKey = moduleId || featureName.toLowerCase();
    if (!featureMap.has(fKey)) {
      featureMap.set(fKey, {
        moduleId: moduleId || "scribe",
        featureName: featureName || moduleId,
        isActive: actIdx >= 0 ? parseBooleanActive(cols[actIdx]) : true,
        sectionMap: new Map(),
      });
    }

    const feat = featureMap.get(fKey)!;
    const heading = hIdx >= 0 ? (cols[hIdx] || "").trim() : "";
    const description = dIdx >= 0 ? (cols[dIdx] || "").trim() : "";
    const pointTitle = tIdx >= 0 ? (cols[tIdx] || "").trim() : "";

    if (heading || pointTitle) {
      const secKey = `${heading}::${description}`;
      if (!feat.sectionMap.has(secKey)) {
        feat.sectionMap.set(secKey, {
          id: `sec-csv-${Date.now()}-${rIdx}`,
          heading: heading || `What ${feat.featureName} does`,
          description,
          keyPoints: [],
        });
      }
      if (pointTitle) {
        feat.sectionMap.get(secKey)!.keyPoints.push({
          id: `kp-csv-${Date.now()}-${rIdx}`,
          title: pointTitle,
          description: pdIdx >= 0 ? (cols[pdIdx] || "").trim() || undefined : undefined,
          resourceType: normalizeResourceType(rtIdx >= 0 ? cols[rtIdx] : "none"),
          resourceValue: rvIdx >= 0 ? (cols[rvIdx] || "").trim() || undefined : undefined,
          resourceName: rnIdx >= 0 ? (cols[rnIdx] || "").trim() || undefined : undefined,
        });
      }
    }
  });

  return Array.from(featureMap.values()).map((feat) => {
    const sections = Array.from(feat.sectionMap.values());
    const allPoints = sections.flatMap((s) => s.keyPoints);
    return {
      moduleId: feat.moduleId,
      featureName: feat.featureName,
      isActive: feat.isActive,
      sectionHeading: sections[0]?.heading || `What ${feat.featureName} does`,
      summary: sections[0]?.description || "",
      sections,
      benefitItems: allPoints,
      bullets: allPoints.map((p) => p.title),
    };
  });
}
