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
  marketingName?: string;
  featureCategoryId?: string;
  featureCategoryName?: string;
  headerTitle?: string;
  headerDescription?: string;
  headerImageUrl?: string;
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
  { id: "telephony", label: "AI Receptionist & Telephony (Calls)" },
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
  // Messenger
  { id: "gmail", label: "Gmail", category: "Messenger" },
  { id: "outlook", label: "Outlook", category: "Messenger" },
  { id: "imap", label: "Other (IMAP/SMTP)", category: "Messenger" },
  { id: "twilio-sms", label: "Twilio SMS", category: "Messenger" },
  { id: "whatsapp-business", label: "WhatsApp Business", category: "Messenger" },
  { id: "facebook-messenger", label: "Facebook Messenger", category: "Messenger" },
  { id: "instagram-messenger", label: "Instagram Messenger", category: "Messenger" },
  { id: "facebook-leads", label: "Facebook Lead Ads", category: "Marketing" },
  { id: "instagram-leads", label: "Instagram Lead Ads", category: "Marketing" },
  { id: "google-ads-leads", label: "Google Ads", category: "Marketing" },
  // Medical Compliances
  { id: "abdm", label: "ABDM", category: "Medical Compliances" },
] as const;

export const FEATURE_UPGRADE_PAGES = [
  { id: "page-overview", label: "Overview", routeKey: "/overview" },
  { id: "page-contacts", label: "Contacts", routeKey: "/contacts" },
  { id: "page-call-logs", label: "Calls", routeKey: "/call-logs" },
  { id: "page-chats", label: "Messenger", routeKey: "/chats" },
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
  "abdm",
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
  "facebook-messenger",
  "instagram-messenger",
  "facebook-leads",
  "instagram-leads",
  "google-ads-leads",
  "abdm",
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
      { title: "Recording & Calls transcripts", description: "Capture every conversation with searchable transcripts and call analytics." },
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
      { title: "Call status & recording sync", description: "Log call durations, outcomes, and transcripts inside MantraAssist Calls." },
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
    "facebook-leads",
    "Facebook Lead Ads",
    "What Facebook Lead Ads syncs with MantraAssist",
    "Capture Facebook Instant Form submissions in real time, map answers to Contacts, and trigger AI follow-up.",
    [
      { title: "Instant lead ingestion", description: "Pull new Facebook Lead Ad form submissions into MantraAssist automatically." },
      { title: "Automated speed-to-lead outreach", description: "Trigger AI voice calls, WhatsApp templates, SMS, or tasks within calling hours." },
    ],
    [
      { title: "Meta Business & Page access", description: "Manage the Facebook Page with Leads Access and Ad Account permissions." },
      { title: "Published Instant Form", description: "At least one published Instant Form on the selected Page." },
    ]
  ),
  createIntegrationCmsEntry(
    "instagram-leads",
    "Instagram Lead Ads",
    "What Instagram Lead Ads syncs with MantraAssist",
    "Capture Instagram Instant Form leads through your linked Meta Business account and route them to Contacts.",
    [
      { title: "Shared Meta connection", description: "Uses your single Meta Business connection alongside Facebook Lead Ads." },
      { title: "Platform & ad attribution", description: "Records Instagram as the platform alongside campaign, ad set, and ad details." },
    ],
    [
      { title: "Instagram linked to Facebook Page", description: "Requires an Instagram business account linked to the Facebook Page." },
      { title: "Leads Access & published form", description: "Page admin access, Leads Access, and a published Instant Form." },
    ]
  ),
  createIntegrationCmsEntry(
    "google-ads-leads",
    "Google Ads",
    "What Google Ads syncs with MantraAssist",
    "Receive Google Ads lead form extension submissions via webhook and convert them into Contacts.",
    [
      { title: "Webhook lead capture", description: "Generate a dedicated webhook URL and secret key per lead form." },
      { title: "Per-form mapping & follow-up", description: "Map Google column IDs to Contact fields and configure automated outreach." },
    ],
    [
      { title: "Google Ads Lead Form Asset", description: "Paste the generated webhook URL and key into your Google Ads lead form." },
      { title: "Test lead verification", description: "Verify the connection by sending or simulating a Google test lead." },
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
  // Medical Compliances
  {
    id: "upg-int-abdm",
    targetType: "integration",
    moduleId: "abdm",
    featureName: "ABDM",
    headerTitle: "ABDM (Ayushman Bharat Digital Mission)",
    headerDescription:
      "NHA M1 compliant ABHA creation, multi-mode verification, HFR facility mapping, and Scan & Share counter QRs — included in all MantraAssist plans.",
    rating: "4.9",
    isRecommended: true,
    includedInPlan: true,
    sectionHeading: "Core ABDM M1 capabilities in MantraAssist",
    summary:
      "Verify or create 14-digit ABHA numbers and ABHA addresses, link clinic locations to HFR IDs, and generate Scan & Share counter QRs.",
    bullets: [
      "ABHA creation via Aadhaar + OTP with Consent v1.4",
      "Multi-mode ABHA verification (ABHA Number, Address, Mobile, Aadhaar)",
      "HFR facility mapping & Scan & Share counter QR generation",
      "Category-scoped onboarding popup & draggable ABDM profile section",
    ],
    benefitItems: [
      {
        id: "pt-abdm-cap-0",
        title: "ABHA creation via Aadhaar + OTP",
        description:
          "Record patient consent (v1.4), verify Aadhaar OTP, suggest/claim an ABHA address, and download the ABHA card.",
        resourceType: "none",
      },
      {
        id: "pt-abdm-cap-1",
        title: "Multi-mode ABHA verification",
        description:
          "Verify existing ABHA records by 14-digit ABHA number, ABHA address, mobile number, or Aadhaar OTP.",
        resourceType: "none",
      },
      {
        id: "pt-abdm-cap-2",
        title: "HFR facility mapping & Scan & Share QRs",
        description:
          "Centers are synced from your organization locations. Assign HFR Facility IDs and generate printable Scan & Share counter QRs.",
        resourceType: "none",
      },
      {
        id: "pt-abdm-cap-3",
        title: "Configurable Contact Category routing",
        description:
          "Choose whether ABDM applies to Patients, Leads, or any custom contact category—triggering the ABHA popup on creation and surfacing the ABDM / ABHA Details section.",
        resourceType: "none",
      },
    ],
    sections: [
      {
        id: "sec-abdm-overview",
        heading: "Core ABDM M1 capabilities",
        description:
          "Everything required for NHA Milestone 1 (ABHA Creation, Verification, and Scan & Share) built directly into MantraAssist.",
        keyPoints: [
          {
            id: "pt-abdm-ov-1",
            title: "ABHA creation & address claiming",
            description:
              "Guided Aadhaar + OTP enrollment with Consent v1.4 capture, optional secondary mobile verification, and custom @abdm/@sbx address creation.",
            resourceType: "none",
          },
          {
            id: "pt-abdm-ov-2",
            title: "Instant ABHA verification & profile sync",
            description:
              "Verify by ABHA Number, ABHA Address, Mobile, or Aadhaar. Synced demographics (name, DOB, gender, address) update the contact record with full audit history.",
            resourceType: "none",
          },
          {
            id: "pt-abdm-ov-3",
            title: "Scan & Share reception counter QRs",
            description:
              "Automatically pulls centers from your Organization Locations, binds each center to an HFR Facility ID, and generates printable counter QRs.",
            resourceType: "none",
          },
          {
            id: "pt-abdm-video",
            title: "ABDM setup & workflow walkthrough",
            description:
              "See how clinics enable ABDM, map contact categories, generate counter QRs, and link ABHA profiles.",
            resourceType: "video",
            resourceName: "ABDM Integration Walkthrough",
            resourceValue: SAMPLE_INTEGRATION_VIDEO_URL,
          },
        ],
      },
      {
        id: "sec-abdm-routing",
        heading: "MantraAssist workflow & contact routing",
        description:
          "Control exactly where the ABHA onboarding popup and profile section appear across your CRM.",
        keyPoints: [
          {
            id: "pt-abdm-rt-1",
            title: "Contact category targeting (Patients, Leads, or custom)",
            description:
              "Link ABDM to specific contact categories in configuration. Only matching contacts show the ABHA creation/verification popup and ABDM overview section.",
            resourceType: "none",
          },
          {
            id: "pt-abdm-rt-2",
            title: "Draggable ABDM / ABHA Details section",
            description:
              "Displays ABHA Number, ABHA Address, Verification Status, and Verified At as the top draggable section inside Contact Overview.",
            resourceType: "none",
          },
        ],
      },
      {
        id: "sec-abdm-setup",
        heading: "What you need to get started",
        description:
          "Included in all MantraAssist plans with zero additional add-on fees.",
        keyPoints: [
          {
            id: "pt-abdm-req-1",
            title: "Organization locations",
            description:
              "Ensure your clinic centers are added under Settings → Organization Locations so HFR IDs and counter QRs map automatically.",
            resourceType: "none",
          },
          {
            id: "pt-abdm-req-2",
            title: "HFR Facility ID & counter codes",
            description:
              "Enter each center's Health Facility Registry (HFR) ID and reception counter code (e.g. REG1) to generate Scan & Share QRs.",
            resourceType: "none",
          },
        ],
      },
      {
        id: "sec-abdm-compliance",
        heading: "Privacy & NHA compliance safeguards",
        description:
          "Built with strict healthcare data minimization and auditability.",
        keyPoints: [
          {
            id: "pt-abdm-comp-1",
            title: "Zero Aadhaar & OTP persistence",
            description:
              "Aadhaar numbers and OTPs are never written to local storage, browser caches, or audit logs—even on failed attempts.",
            resourceType: "none",
          },
          {
            id: "pt-abdm-comp-2",
            title: "1-to-1 ABHA uniqueness & audit trail",
            description:
              "Prevents linking the same ABHA to multiple contacts and logs every consent, link, mobile update, and unlink action.",
            resourceType: "none",
          },
        ],
      },
    ],
    isActive: true,
    updatedAt: "2026-03-01",
  },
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
    "Calls",
    "/call-logs",
    "How Calls Works",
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
    featureName: "Calls & AI Telephony",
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
  ...[
    { id: "upg-overview", moduleId: "overview", featureKey: "overview", routeKey: "/", featureName: "Overview", targetType: "module" as const, summary: "Unified analytics and daily workspace pulse across calls, chats, tasks, and appointments." },
    { id: "upg-clients", moduleId: "clients", featureKey: "clients", routeKey: "/clients", featureName: "Contacts", targetType: "module" as const, summary: "Centralized CRM directory for patient and lead profiles, timelines, and custom fields." },
    { id: "upg-clients-csv", moduleId: "clients-csv", featureKey: "clients.Import via CSV", featureName: "Contacts — Import via CSV", targetType: "feature" as const, summary: "Bulk import contacts and leads using CSV spreadsheets with column mapping." },
    { id: "upg-clients-webhook", moduleId: "clients-webhook", featureKey: "clients.Import via webhook", featureName: "Contacts — Import via webhook", targetType: "feature" as const, summary: "Automatically create and update contacts in real time from external webhooks." },
    { id: "upg-call-schedule", moduleId: "telephony-schedule", featureKey: "telephony.Schedule call", featureName: "Call — Schedule call", targetType: "feature" as const, summary: "Schedule automated outbound AI voice calls for reminders and follow-ups." },
    { id: "upg-call-csv", moduleId: "telephony-csv", featureKey: "telephony.Import via CSV", featureName: "Call — Import via CSV", targetType: "feature" as const, summary: "Upload call recipient lists via CSV for batch outbound campaigns." },
    { id: "upg-telephony-add-num", moduleId: "telephony-add-number", featureKey: "telephony.Add number", featureName: "Telephony — Add number", targetType: "feature" as const, summary: "Assign an existing phone number to one of your connected telephony providers." },
    { id: "upg-telephony-buy-num", moduleId: "telephony-buy-number", featureKey: "telephony.Buy number", featureName: "Telephony — Buy number", targetType: "feature" as const, summary: "Purchase new local or toll-free numbers and activate AI calling automatically." },
    { id: "upg-msg-wa", moduleId: "messaging-wa", featureKey: "messaging.whatsapp", featureName: "Chats — WhatsApp", targetType: "subfeature" as const, summary: "Manage two-way WhatsApp conversations, agents, and approved templates." },
    { id: "upg-msg-wa-agent", moduleId: "messaging-wa-agent", featureKey: "messaging.whatsapp.Agent", featureName: "WhatsApp — Agent", targetType: "feature" as const, summary: "Configure AI agent rules and automated replies for WhatsApp." },
    { id: "upg-msg-wa-tpl", moduleId: "messaging-wa-tpl", featureKey: "messaging.whatsapp.Templates", featureName: "WhatsApp — Templates", targetType: "feature" as const, summary: "Create and send approved WhatsApp message templates." },
    { id: "upg-msg-sms", moduleId: "messaging-sms", featureKey: "messaging.sms", featureName: "Chats — SMS", targetType: "subfeature" as const, summary: "Two-way SMS inbox with automated reminders and campaign replies." },
    { id: "upg-msg-sms-agent", moduleId: "messaging-sms-agent", featureKey: "messaging.sms.Agent", featureName: "SMS — Agent", targetType: "feature" as const, summary: "Automate inbound and outbound SMS handling with AI rules." },
    { id: "upg-msg-sms-tpl", moduleId: "messaging-sms-tpl", featureKey: "messaging.sms.Templates", featureName: "SMS — Templates", targetType: "feature" as const, summary: "Manage reusable SMS message templates with dynamic variables." },
    { id: "upg-msg-email", moduleId: "messaging-email", featureKey: "messaging.email", featureName: "Chats — Email", targetType: "subfeature" as const, summary: "Shared email inbox and automated client email workflows." },
    { id: "upg-msg-email-agent", moduleId: "messaging-email-agent", featureKey: "messaging.email.Agent", featureName: "Email — Agent", targetType: "feature" as const, summary: "Configure AI email drafting, labeling, and triage rules." },
    { id: "upg-msg-email-tpl", moduleId: "messaging-email-tpl", featureKey: "messaging.email.Templates", featureName: "Email — Templates", targetType: "feature" as const, summary: "Build and reuse formatted email templates across teams." },
    { id: "upg-msg-web", moduleId: "messaging-web", featureKey: "messaging.website", featureName: "Chats — Website", targetType: "subfeature" as const, summary: "Website live chat widget, channel routing, and visitor capture." },
    { id: "upg-msg-web-ch", moduleId: "messaging-web-ch", featureKey: "messaging.website.Channels", featureName: "Website — Channels", targetType: "feature" as const, summary: "Configure website chat channels and domain deployment." },
    { id: "upg-msg-web-ag", moduleId: "messaging-web-ag", featureKey: "messaging.website.Agent", featureName: "Website — Agent", targetType: "feature" as const, summary: "Customize AI assistant behavior for website visitors." },
    { id: "upg-msg-web-tpl", moduleId: "messaging-web-tpl", featureKey: "messaging.website.Templates", featureName: "Website — Templates", targetType: "feature" as const, summary: "Quick-reply templates for website chat agents." },
    { id: "upg-msg-comp", moduleId: "messaging-comp", featureKey: "messaging.companion", featureName: "Chats — Companion", targetType: "subfeature" as const, summary: "Companion client messaging channels and group collaboration." },
    { id: "upg-msg-comp-set", moduleId: "messaging-comp-set", featureKey: "messaging.companion.Settings", featureName: "Companion — Settings", targetType: "feature" as const, summary: "Configure Companion messaging preferences and notifications." },
    { id: "upg-msg-comp-grp", moduleId: "messaging-comp-grp", featureKey: "messaging.companion.New Group", featureName: "Companion — New Group", targetType: "feature" as const, summary: "Create new Companion care-team and client groups." },
    { id: "upg-msg-team", moduleId: "messaging-team", featureKey: "messaging.team-chat", featureName: "Chats — Team Chat", targetType: "subfeature" as const, summary: "Internal team messaging channels and direct collaboration." },
    { id: "upg-msg-team-grp", moduleId: "messaging-team-grp", featureKey: "messaging.team-chat.New Group", featureName: "Team Chat — New Group", targetType: "feature" as const, summary: "Create internal team chat groups by department or clinic." },
    { id: "upg-process", moduleId: "process", featureKey: "process", routeKey: "/process", featureName: "Process", targetType: "module" as const, summary: "Visual pipelines and stage automations for patient and deal journeys." },
    { id: "upg-tasks", moduleId: "tasks", featureKey: "tasks", routeKey: "/tasks", featureName: "Task", targetType: "module" as const, summary: "Assign, track, and automate follow-up tasks across clinical teams." },
    { id: "upg-tasks-create", moduleId: "tasks-create", featureKey: "tasks.Create task", featureName: "Task — Create task", targetType: "feature" as const, summary: "Create tasks with deadlines, observers, checklists, and attachments." },
    { id: "upg-appointments", moduleId: "appointments", featureKey: "appointments", routeKey: "/appointments", featureName: "Appointment", targetType: "module" as const, summary: "Calendar scheduling, provider availability, and automated visit reminders." },
    { id: "upg-scribe-tpl", moduleId: "scribe-templates", featureKey: "scribe.Notes Templates", featureName: "AI Scribe — Notes Templates", targetType: "feature" as const, summary: "Customize SOAP, DAP, and specialty clinical note templates." },
    { id: "upg-services", moduleId: "services", featureKey: "services", routeKey: "/services", featureName: "Product Service", targetType: "module" as const, summary: "Manage clinical services, durations, pricing, and booking availability." },
    { id: "upg-claims", moduleId: "claims", featureKey: "claims", routeKey: "/claims", featureName: "Insurance & Claims", targetType: "module" as const, summary: "Submit, track, and reconcile insurance claims and patient balances." },
    { id: "upg-reports", moduleId: "reports", featureKey: "reports", routeKey: "/reports", featureName: "Reports", targetType: "module" as const, summary: "Operational, clinical, and financial performance analytics." },
    { id: "upg-automations", moduleId: "automations", featureKey: "automations", routeKey: "/automation", featureName: "Automation", targetType: "module" as const, summary: "Event-driven rules that automate outreach, tasks, and alerts." },
    { id: "upg-knowledge", moduleId: "knowledge", featureKey: "knowledge", routeKey: "/knowledge-base", featureName: "Knowledge Base", targetType: "module" as const, summary: "Centralized FAQs, documents, and training sources for AI agents." },
    { id: "upg-settings", moduleId: "settings", featureKey: "settings", routeKey: "/settings", featureName: "Settings", targetType: "module" as const, summary: "Workspace, team, integrations, telephony, and billing configuration." },
    { id: "upg-set-org", moduleId: "settings-org", featureKey: "settings.organization", routeKey: "/settings/organization", featureName: "Settings — Organization", targetType: "subfeature" as const, summary: "Manage organization profile, locations, and operating hours." },
    { id: "upg-set-team", moduleId: "settings-team", featureKey: "settings.team", routeKey: "/settings/team", featureName: "Settings — Team", targetType: "subfeature" as const, summary: "Invite staff members, assign roles, and manage permissions." },
    { id: "upg-set-fields", moduleId: "settings-fields", featureKey: "settings.sections-fields", routeKey: "/settings/sections", featureName: "Settings — Sections / Fields", targetType: "subfeature" as const, summary: "Customize profile sections and custom fields across entities." },
    { id: "upg-set-int", moduleId: "settings-integrations", featureKey: "settings.integrations", routeKey: "/settings/integrations", featureName: "Settings — Integrations", targetType: "subfeature" as const, summary: "Connect telephony, EHR, CRM, mailbox, SMS, and marketing providers." },
    { id: "upg-set-voices", moduleId: "settings-voices", featureKey: "settings.ai-voices-models", routeKey: "/settings/voices", featureName: "Settings — AI Voices / Models", targetType: "subfeature" as const, summary: "Select AI voice personas and language models for voice agents." },
    { id: "upg-set-rec", moduleId: "settings-receptionist", featureKey: "settings.ai-receptionist", routeKey: "/settings/receptionist", featureName: "Settings — AI Receptionist", targetType: "subfeature" as const, summary: "Configure AI Receptionist greeting, call routing, and escalation." },
    { id: "upg-set-audit", moduleId: "settings-audit", featureKey: "settings.audit-logs", routeKey: "/settings/audit-logs", featureName: "Settings — Audit Logs", targetType: "subfeature" as const, summary: "Review security, access, and configuration audit trails." },
    { id: "upg-set-notif", moduleId: "settings-notifications", featureKey: "settings.notifications", routeKey: "/settings/notifications", featureName: "Settings — Notifications", targetType: "subfeature" as const, summary: "Manage email, SMS, and in-app notification preferences." },
    { id: "upg-set-bill", moduleId: "settings-billing", featureKey: "settings.billing", routeKey: "/settings/billing", featureName: "Settings — Billing", targetType: "subfeature" as const, summary: "Manage subscription plans, credit usage, and payment methods." },
    { id: "upg-ai-assistant", moduleId: "ai-assistant", featureKey: "ai-assistant", featureName: "AI Assistant", targetType: "module" as const, summary: "Interactive floating assistant for clinical queries, support tickets, and live help." },
  ].map((item) => ({
    ...item,
    headerTitle: item.featureName,
    headerDescription: item.summary,
    rating: "4.8",
    sectionHeading: `What ${item.featureName} does for your team`,
    bullets: [
      `Configure and use ${item.featureName} across your workspace`,
      "Keep patient and team workflows synchronized in real time",
    ],
    highlights: [],
    isActive: true,
    updatedAt: "2026-03-01",
  })),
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
      // Deduplicate any legacy duplicate entries (e.g. duplicate "AI Scribe" rows)
      const seenKeys = new Set<string>();
      const deduped: FeatureUpgradeCmsEntry[] = [];
      let changed = false;
      for (const item of parsed as FeatureUpgradeCmsEntry[]) {
        const dedupKey = `${(item.featureName || "").trim().toLowerCase()}|${item.targetType || ""}`;
        if (seenKeys.has(dedupKey)) {
          changed = true;
          continue;
        }
        seenKeys.add(dedupKey);
        deduped.push(item);
      }

      const defaultsByModule = new Map(
        DEFAULT_FEATURE_UPGRADE_CMS.map((def) => [def.moduleId, def])
      );
      const existingIds = new Set(deduped.map((item) => item.id));
      const existingModuleIds = new Set(deduped.map((item) => item.moduleId));
      const missingDefaults = DEFAULT_FEATURE_UPGRADE_CMS.filter(
        (def) => !existingIds.has(def.id) && !existingModuleIds.has(def.moduleId)
      );
      if (missingDefaults.length > 0) changed = true;

      const normalized = deduped.map((item: FeatureUpgradeCmsEntry) => {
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
          includedInPlan:
            item.moduleId === "abdm"
              ? true
              : item.includedInPlan ?? def?.includedInPlan ?? false,
          ...(fixedSections ? { sections: fixedSections } : {}),
        };
      });

      const merged = missingDefaults.length > 0 ? [...normalized, ...missingDefaults] : normalized;
      if (changed || missingDefaults.length > 0) {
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

const ROUTE_TO_NODE_KEY: Array<{ match: (p: string) => boolean; key: string }> = [
  { match: (p) => p === "/" || p === "/overview", key: "overview" },
  { match: (p) => p === "/clients" || p.startsWith("/clients/"), key: "clients" },
  { match: (p) => p === "/calls" || p.startsWith("/calls/"), key: "telephony" },
  { match: (p) => p === "/chats" || p.startsWith("/chats/"), key: "messaging" },
  { match: (p) => p === "/process" || p.startsWith("/process/"), key: "process" },
  { match: (p) => p === "/tasks" || p.startsWith("/tasks/"), key: "tasks" },
  { match: (p) => p === "/appointments" || p.startsWith("/appointments/"), key: "appointments" },
  { match: (p) => p === "/scribe" || p.startsWith("/scribe/"), key: "scribe" },
  { match: (p) => p === "/services" || p.startsWith("/services/"), key: "services" },
  { match: (p) => p === "/invoices" || p.startsWith("/invoices/"), key: "billing" },
  { match: (p) => p === "/claims" || p.startsWith("/claims/"), key: "claims" },
  { match: (p) => p === "/reports" || p.startsWith("/reports/"), key: "reports" },
  { match: (p) => p === "/workflows" || p.startsWith("/workflows/"), key: "workflows" },
  { match: (p) => p === "/automation" || p.startsWith("/automation/"), key: "automations" },
  { match: (p) => p === "/knowledge-base" || p.startsWith("/knowledge-base/"), key: "knowledge" },
  { match: (p) => p === "/web-forms" || p.startsWith("/web-forms/"), key: "documents" },
  { match: (p) => p === "/settings/integrations", key: "settings.integrations" },
  { match: (p) => p === "/settings/organization", key: "settings.organization" },
  { match: (p) => p === "/settings/team", key: "settings.team" },
  { match: (p) => p === "/settings/sections" || p.startsWith("/settings/fields"), key: "settings.sections-fields" },
  { match: (p) => p === "/settings/voices", key: "settings.ai-voices-models" },
  { match: (p) => p === "/settings/receptionist", key: "settings.ai-receptionist" },
  { match: (p) => p === "/settings/audit-logs", key: "settings.audit-logs" },
  { match: (p) => p === "/settings/notifications", key: "settings.notifications" },
  { match: (p) => p === "/settings/billing", key: "settings.billing" },
  { match: (p) => p === "/settings", key: "settings" },
];

export function getPublishedPageFeatureDetail(
  pathname?: string,
  title?: string
): FeatureUpgradeCmsEntry | null {
  const entries = getStoredFeatureUpgradeCms().filter(
    (e) => getFeatureDetailStatus(e) === "published" && e.featureKey !== "__unassigned__"
  );
  const normPath = (pathname || "").toLowerCase().replace(/\/+$/, "") || "/";
  const routeNode = ROUTE_TO_NODE_KEY.find((r) => r.match(normPath));
  if (routeNode) {
    const byFeatureKey = entries.find((e) => e.featureKey === routeNode.key);
    if (byFeatureKey) return byFeatureKey;
  }
  if (normPath) {
    const byRoute = entries.find((e) => {
      if (!e.routeKey) return false;
      const rk = e.routeKey.toLowerCase().replace(/\/+$/, "") || "/";
      if (rk === "/settings" || rk === "/") return normPath === rk;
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
  const entries = getStoredFeatureUpgradeCms().filter(
    (e) => getFeatureDetailStatus(e) === "published" && e.featureKey !== "__unassigned__"
  );
  if (moduleId) {
    const byKeyOrModule = entries.find(
      (e) =>
        e.featureKey === moduleId ||
        e.moduleId === moduleId ||
        (e.featureKey && e.featureKey.toLowerCase().endsWith(`.${moduleId.toLowerCase()}`))
    );
    if (byKeyOrModule) return byKeyOrModule;
  }
  if (featureLabel) {
    const norm = featureLabel.trim().toLowerCase();
    const byLabel = entries.find(
      (e) =>
        e.featureName.trim().toLowerCase() === norm ||
        (e.featureKey && e.featureKey.toLowerCase().endsWith(`.${norm}`))
    );
    if (byLabel) return byLabel;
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
  '"Coding & Compliance","Reduce manual billing review with automated code suggestions and audit-ready logs.","HIPAA-aligned audit summary","Every note includes timestamped speaker attribution.",html,"<div class=""text-xs text-fg-secondary""><strong>Compliance Note:</strong> All transcripts are encrypted in transit and at rest.</div>",',
].join("\n");

export const SAMPLE_FEATURE_UPGRADES_CSV = [
  "module_id,feature_name,is_active,section_heading,section_description,point_title,point_description,resource_type,resource_value,resource_name",
  'scribe,"AI Scribe",true,"What AI Scribe does for clinicians","Convert ambient patient dialogue into structured SOAP notes and diagnostic suggestions.","Real-time ambient audio transcription","Tuned for clinical terminology across specialties.",video,https://youtu.be/211UG5b9swI,',
  'scribe,"AI Scribe",true,"What AI Scribe does for clinicians","Convert ambient patient dialogue into structured SOAP notes and diagnostic suggestions.","Structured SOAP note preview","Edit and approve notes before saving to the patient record.",image,https://placehold.co/800x450/f8fafc/043670?text=AI+Scribe+Preview,',
  'scribe,"AI Scribe",true,"Coding & Review","Speed up post-visit billing and documentation review.","Diagnostic code suggestions","Automatic ICD-10 suggestions from visit context.",url,https://www.cms.gov/medicare/coding-billing,',
  'telephony,"Call Logs & AI Telephony",true,"Centralized call logs and AI telephony","Access 24/7 AI voice answering, recordings, and missed-call callbacks.","24/7 AI receptionist answering","Answer and triage patient calls after hours.",none,,',
  'telephony,"Call Logs & AI Telephony",true,"Centralized call logs and AI telephony","Access 24/7 AI voice answering, recordings, and missed-call callbacks.","Call transcript & summary","Review searchable transcripts for every call.",html,"<div class=""text-xs text-fg-secondary""><strong>Tip:</strong> Filter call logs by outcome and duration.</div>",',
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

// ── Feature Categories Store ────────────────────────────────────────────────

export interface FeatureCategoryItem {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  linkedFeatureKeys?: string[];
  createdAt: string;
  updatedAt: string;
}

const FEATURE_CATEGORIES_STORAGE_KEY = "mantra_feature_categories_v1";
const FEATURE_CATEGORIES_SEED_V2_KEY = "mantra_feature_categories_seeded_v2";
const FEATURE_CATEGORIES_EVENT = "mantra-feature-categories-changed";

export const INITIAL_FEATURE_CATEGORIES: FeatureCategoryItem[] = [
  {
    id: "fcat-ai-automation",
    name: "AI & Automation",
    description: "AI voice agents, AI scribe, workflows, and automated triggers.",
    isActive: true,
    linkedFeatureKeys: ["scribe", "workflows", "automations", "reports"],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "fcat-communication",
    name: "Communication & Telephony",
    description: "Calls, WhatsApp, SMS, Email, and multi-channel messaging.",
    isActive: true,
    linkedFeatureKeys: [
      "telephony",
      "telephony.Import via CSV",
      "telephony.Add number",
      "telephony.Buy number",
      "messaging",
      "messaging.whatsapp",
      "messaging.whatsapp.Agent",
      "messaging.whatsapp.Templates",
      "messaging.sms",
      "messaging.sms.Agent",
      "messaging.sms.Templates",
      "messaging.email",
      "messaging.email.Agent",
      "messaging.email.Templates",
      "messaging.website",
      "messaging.companion",
      "messaging.team-chat",
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "fcat-crm-intake",
    name: "CRM & Patient Intake",
    description: "Contacts, custom fields, forms, and onboarding pipelines.",
    isActive: true,
    linkedFeatureKeys: [
      "overview",
      "clients",
      "clients.Import via CSV",
      "clients.Import via webhook",
      "clients.Documents",
      "process",
      "tasks",
      "documents",
      "knowledge",
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "fcat-billing-rcm",
    name: "Billing & RCM",
    description: "Invoicing, payments, insurance claims, and eligibility verification.",
    isActive: true,
    linkedFeatureKeys: ["billing", "invoices", "payments", "claims", "settings.billing"],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "fcat-scheduling",
    name: "Scheduling & Services",
    description: "Appointments, calendars, reminders, and service catalogs.",
    isActive: true,
    linkedFeatureKeys: ["appointments", "services"],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "fcat-integrations",
    name: "Integrations & Platform",
    description: "EHR, CRM, telephony providers, roles, and audit logs.",
    isActive: true,
    linkedFeatureKeys: [
      "settings",
      "settings.organization",
      "settings.team",
      "settings.sections-fields",
      "settings.integrations",
      "settings.integrations.telephony",
      "settings.integrations.ehr",
      "settings.integrations.crm",
      "settings.integrations.mailbox",
      "settings.integrations.sms",
      "settings.integrations.marketing",
      "settings.ai-voices-models",
      "settings.ai-receptionist",
      "settings.audit-logs",
      "settings.notifications",
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

export function getStoredFeatureCategories(): FeatureCategoryItem[] {
  try {
    const raw = localStorage.getItem(FEATURE_CATEGORIES_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(FEATURE_CATEGORIES_STORAGE_KEY, JSON.stringify(INITIAL_FEATURE_CATEGORIES));
      localStorage.setItem(FEATURE_CATEGORIES_SEED_V2_KEY, "1");
      return INITIAL_FEATURE_CATEGORIES;
    }
    const parsed: FeatureCategoryItem[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(FEATURE_CATEGORIES_STORAGE_KEY, JSON.stringify(INITIAL_FEATURE_CATEGORIES));
      localStorage.setItem(FEATURE_CATEGORIES_SEED_V2_KEY, "1");
      return INITIAL_FEATURE_CATEGORIES;
    }
    if (!localStorage.getItem(FEATURE_CATEGORIES_SEED_V2_KEY)) {
      const byId = new Map(parsed.map((c) => [c.id, c]));
      INITIAL_FEATURE_CATEGORIES.forEach((seed) => {
        const existing = byId.get(seed.id);
        if (!existing) {
          byId.set(seed.id, seed);
        } else {
          const mergedKeys = Array.from(
            new Set([...(existing.linkedFeatureKeys || []), ...(seed.linkedFeatureKeys || [])])
          );
          byId.set(seed.id, { ...existing, linkedFeatureKeys: mergedKeys });
        }
      });
      const merged = Array.from(byId.values());
      localStorage.setItem(FEATURE_CATEGORIES_STORAGE_KEY, JSON.stringify(merged));
      localStorage.setItem(FEATURE_CATEGORIES_SEED_V2_KEY, "1");
      return merged;
    }
    return parsed;
  } catch {
    return INITIAL_FEATURE_CATEGORIES;
  }
}

export function saveFeatureCategory(item: FeatureCategoryItem): FeatureCategoryItem[] {
  const current = getStoredFeatureCategories();
  const idx = current.findIndex((c) => c.id === item.id);
  const next =
    idx >= 0
      ? current.map((c, i) => (i === idx ? { ...item, updatedAt: new Date().toISOString() } : c))
      : [{ ...item, updatedAt: new Date().toISOString() }, ...current];
  try {
    localStorage.setItem(FEATURE_CATEGORIES_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FEATURE_CATEGORIES_EVENT));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function deleteFeatureCategory(id: string): FeatureCategoryItem[] {
  const current = getStoredFeatureCategories();
  const next = current.filter((c) => c.id !== id);
  try {
    localStorage.setItem(FEATURE_CATEGORIES_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FEATURE_CATEGORIES_EVENT));
  } catch {
    // ignore
  }
  return next;
}

export function useFeatureCategories() {
  const [categories, setCategories] = useState<FeatureCategoryItem[]>(() => getStoredFeatureCategories());

  useEffect(() => {
    const refresh = () => setCategories(getStoredFeatureCategories());
    window.addEventListener(FEATURE_CATEGORIES_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(FEATURE_CATEGORIES_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const upsertCategory = useCallback((item: FeatureCategoryItem) => {
    setCategories(saveFeatureCategory(item));
  }, []);

  const removeCategory = useCallback((id: string) => {
    setCategories(deleteFeatureCategory(id));
  }, []);

  return { categories, upsertCategory, removeCategory };
}

// ── Feature Catalog Nodes Store ─────────────────────────────────────────────

export type CatalogNodeKind = "module" | "submodule" | "feature" | "integration";

export interface FeatureCatalogNode {
  key: string;
  name: string;
  marketingName?: string;
  featureCategoryId?: string;
  featureCategoryName?: string;
  kind: CatalogNodeKind;
  parentKey?: string;
  linkedModule?: string;
  featureSwitch?: string;
  isDefault: boolean;
  isGated: boolean;
  isActive: boolean;
  isCustom?: boolean;
  updatedAt: string;
}

const FEATURE_CATALOG_STORAGE_KEY = "mantra_feature_catalog_nodes_v1";
const FEATURE_CATALOG_EVENT = "mantra-feature-catalog-nodes-changed";

const DEFAULT_CATALOG_DISPLAY_SEEDS: Record<string, { marketingName: string; featureCategoryId: string; featureCategoryName: string }> = {
  overview: { marketingName: "Practice Command Dashboard", featureCategoryId: "fcat-crm-intake", featureCategoryName: "CRM & Patient Intake" },
  clients: { marketingName: "Smart Contacts & Patient CRM", featureCategoryId: "fcat-crm-intake", featureCategoryName: "CRM & Patient Intake" },
  "clients.Import via CSV": { marketingName: "Bulk CSV Contact Import", featureCategoryId: "fcat-crm-intake", featureCategoryName: "CRM & Patient Intake" },
  "clients.Import via webhook": { marketingName: "Real-Time Webhook Lead Sync", featureCategoryId: "fcat-crm-intake", featureCategoryName: "CRM & Patient Intake" },
  "clients.Documents": { marketingName: "Patient Document Vault", featureCategoryId: "fcat-crm-intake", featureCategoryName: "CRM & Patient Intake" },
  telephony: { marketingName: "24/7 AI Voice Receptionist", featureCategoryId: "fcat-communication", featureCategoryName: "Communication & Telephony" },
  "telephony.Add number": { marketingName: "Bring Your Own Phone Number", featureCategoryId: "fcat-communication", featureCategoryName: "Communication & Telephony" },
  "telephony.Buy number": { marketingName: "Instant Virtual Numbers", featureCategoryId: "fcat-communication", featureCategoryName: "Communication & Telephony" },
  messaging: { marketingName: "Unified Omnichannel Inbox", featureCategoryId: "fcat-communication", featureCategoryName: "Communication & Telephony" },
  "messaging.whatsapp": { marketingName: "WhatsApp Business AI Agent", featureCategoryId: "fcat-communication", featureCategoryName: "Communication & Telephony" },
  "messaging.sms": { marketingName: "Two-Way SMS Messaging", featureCategoryId: "fcat-communication", featureCategoryName: "Communication & Telephony" },
  "messaging.email": { marketingName: "Automated Email Agent", featureCategoryId: "fcat-communication", featureCategoryName: "Communication & Telephony" },
  appointments: { marketingName: "Online Booking & Calendar Sync", featureCategoryId: "fcat-scheduling", featureCategoryName: "Scheduling & Services" },
  services: { marketingName: "Service & Treatment Catalog", featureCategoryId: "fcat-scheduling", featureCategoryName: "Scheduling & Services" },
  process: { marketingName: "Visual Patient Journey Pipelines", featureCategoryId: "fcat-crm-intake", featureCategoryName: "CRM & Patient Intake" },
  workflows: { marketingName: "No-Code Workflow Builder", featureCategoryId: "fcat-ai-automation", featureCategoryName: "AI & Automation" },
  automations: { marketingName: "Smart Trigger Automations", featureCategoryId: "fcat-ai-automation", featureCategoryName: "AI & Automation" },
  scribe: { marketingName: "AI Clinical Scribe & SOAP Notes", featureCategoryId: "fcat-ai-automation", featureCategoryName: "AI & Automation" },
  billing: { marketingName: "Invoicing, Payments & Claims", featureCategoryId: "fcat-billing-rcm", featureCategoryName: "Billing & RCM" },
  "settings.integrations": { marketingName: "EHR, CRM & Telephony Integrations", featureCategoryId: "fcat-integrations", featureCategoryName: "Integrations & Platform" },
  "settings.integrations.ehr": { marketingName: "Two-Way EHR Sync", featureCategoryId: "fcat-integrations", featureCategoryName: "Integrations & Platform" },
  "settings.audit-logs": { marketingName: "HIPAA Audit & Compliance Logs", featureCategoryId: "fcat-integrations", featureCategoryName: "Integrations & Platform" },
};

export function getStoredCatalogNodes(): Record<string, FeatureCatalogNode> {
  try {
    const raw = localStorage.getItem(FEATURE_CATALOG_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const base: Record<string, FeatureCatalogNode> = parsed && typeof parsed === "object" ? { ...parsed } : {};
    for (const [key, seed] of Object.entries(DEFAULT_CATALOG_DISPLAY_SEEDS)) {
      if (!base[key]) {
        base[key] = {
          key,
          name: key.split(".").pop() || key,
          marketingName: seed.marketingName,
          featureCategoryId: seed.featureCategoryId,
          featureCategoryName: seed.featureCategoryName,
          kind: key.includes(".") ? "feature" : "module",
          isDefault: false,
          isGated: true,
          isActive: true,
          updatedAt: "2026-01-01T00:00:00.000Z",
        };
      }
    }
    return base;
  } catch {
    return {};
  }
}

export function saveCatalogNode(node: FeatureCatalogNode): Record<string, FeatureCatalogNode> {
  const current = getStoredCatalogNodes();
  const next = {
    ...current,
    [node.key]: { ...node, updatedAt: new Date().toISOString() },
  };
  try {
    localStorage.setItem(FEATURE_CATALOG_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FEATURE_CATALOG_EVENT));
  } catch {
    // ignore
  }
  return next;
}

export function deleteCatalogNode(key: string): Record<string, FeatureCatalogNode> {
  const current = getStoredCatalogNodes();
  const next = { ...current };
  delete next[key];
  // Also remove any custom children under this key
  Object.keys(next).forEach((k) => {
    if (k.startsWith(`${key}.`)) delete next[k];
  });
  try {
    localStorage.setItem(FEATURE_CATALOG_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FEATURE_CATALOG_EVENT));
  } catch {
    // ignore
  }
  return next;
}

export function useFeatureCatalogNodes() {
  const [nodeOverrides, setNodeOverrides] = useState<Record<string, FeatureCatalogNode>>(() =>
    getStoredCatalogNodes()
  );

  useEffect(() => {
    const refresh = () => setNodeOverrides(getStoredCatalogNodes());
    window.addEventListener(FEATURE_CATALOG_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(FEATURE_CATALOG_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const upsertCatalogNode = useCallback((node: FeatureCatalogNode) => {
    setNodeOverrides(saveCatalogNode(node));
  }, []);

  const removeCatalogNode = useCallback((key: string) => {
    setNodeOverrides(deleteCatalogNode(key));
  }, []);

  return { nodeOverrides, upsertCatalogNode, removeCatalogNode };
}
