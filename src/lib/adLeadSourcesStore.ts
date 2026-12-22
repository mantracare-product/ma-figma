/**
 * adLeadSourcesStore.ts
 * UI-prototype store (localStorage-backed) for Ad Lead Sources:
 * Facebook Lead Ads, Instagram Lead Ads, and Google Ads Lead Forms.
 */

import { useEffect, useState } from "react";
import {
  getStoredClientsForOrg,
  saveStoredClients,
  normalizePhoneDigits,
  type Client,
} from "./clientsStore";
import { appendActivity } from "./activityEngine";
import { getStoredTasks, saveStoredTasks } from "./tasksStore";

export type AdPlatform = "facebook" | "instagram" | "google";
export type DuplicateRule = "update" | "create" | "skip";
export type OutsideHoursAction = "queue_next_window" | "send_whatsapp_only" | "skip_call";

export interface LeadFormQuestion {
  id: string;
  key: string;
  label: string;
  type: "full_name" | "phone" | "email" | "consent" | "text" | "choice";
}

export interface MetaLeadFormSample {
  id: string;
  name: string;
  status: "ACTIVE" | "ARCHIVED";
  questions: LeadFormQuestion[];
  ads: string[];
}

export interface MetaPageSample {
  id: string;
  name: string;
  instagramAccount?: string;
  forms: MetaLeadFormSample[];
}

export interface MetaAccount {
  id: string;
  orgId: string;
  accountName: string;
  externalUserId: string;
  email: string;
  connectedAt: string;
  status: "connected" | "permission_lost";
  permissionError?: string;
  pages: MetaPageSample[];
}

export interface GoogleAdsAccount {
  id: string;
  orgId: string;
  accountName: string;
  customerId: string;
  email: string;
  connectedAt: string;
  status: "connected" | "permission_lost";
  webhookUrl: string;
  googleKey: string;
  sampleForms: Array<{ id: string; name: string }>;
}

export interface FieldMappingItem {
  questionId: string;
  questionKey: string;
  questionLabel: string;
  targetFieldKey: string; // "" = skip
}

export interface LeadSourceFollowUp {
  voiceCallEnabled: boolean;
  voiceAgentId: string;
  voiceDelayMinutes: number;
  whatsappEnabled: boolean;
  whatsappTemplateId: string;
  smsEnabled: boolean;
  smsMessage: string;
  taskOnNoReachAfter3Tries: boolean;
  callingHoursEnabled: boolean;
  callingHoursStart: string;
  callingHoursEnd: string;
  outsideHoursAction: OutsideHoursAction;
  contactOnlyConsented: boolean;
  emailAdminsOnSyncFail: boolean;
}

export interface AdLeadSource {
  id: string;
  orgId: string;
  platform: AdPlatform;
  accountId?: string;
  accountName?: string;
  pageId?: string;
  pageName?: string;
  formId: string;
  formName: string;
  syncFutureForms?: boolean;
  importPast90Days?: boolean;
  webhookUrl?: string;
  googleKey?: string;
  testLeadVerified?: boolean;
  defaultCountryCode: string;
  mappings: FieldMappingItem[];
  destinationCategory: string;
  duplicateRule: DuplicateRule;
  followUp: LeadSourceFollowUp;
  active: boolean;
  adsUsingForm: string[];
  createdAt: string;
  lastSyncedAt?: string;
}

export interface AdLeadEvent {
  id: string;
  orgId: string;
  sourceId: string;
  externalLeadId: string;
  contactId?: string;
  contactName: string;
  platform: AdPlatform;
  adName?: string;
  campaignName?: string;
  adSetName?: string;
  formName: string;
  isTest: boolean;
  isSimulated: boolean;
  isImported: boolean;
  reached?: boolean;
  status: "processed" | "skipped" | "failed";
  error?: string;
  receivedAt: string;
}

const STORAGE_KEY = "mantra_ad_lead_sources_v1";
export const AD_LEAD_SOURCES_EVENT = "mantra-ad-lead-sources-updated";

interface AdLeadStoreState {
  accounts: MetaAccount[];
  googleAccounts: GoogleAdsAccount[];
  sources: AdLeadSource[];
  events: AdLeadEvent[];
}

export const SAMPLE_META_ACCOUNT_TEMPLATES: Omit<MetaAccount, "id" | "orgId" | "connectedAt">[] = [
  {
    accountName: "Mantra Care Growth (Alex Rivera)",
    externalUserId: "fb_usr_1049281",
    email: "alex.rivera@mantracare.org",
    status: "connected",
    pages: [
      {
        id: "pg_1001",
        name: "Mantra Eye & Wellness Clinic",
        instagramAccount: "@mantra_eye_wellness",
        forms: [
          {
            id: "frm_lasik_2026",
            name: "LASIK Consultation Instant Form",
            status: "ACTIVE",
            ads: ["LASIK Zero-Blade Offer · Carousel", "Summer Clear Vision Video Ad"],
            questions: [
              { id: "q1", key: "full_name", label: "Full Name", type: "full_name" },
              { id: "q2", key: "phone_number", label: "Phone Number", type: "phone" },
              { id: "q3", key: "email", label: "Email Address", type: "email" },
              { id: "q4", key: "preferred_city", label: "Preferred Clinic City", type: "text" },
              { id: "q5", key: "contact_consent", label: "Consent to contact via Phone / WhatsApp", type: "consent" },
            ],
          },
          {
            id: "frm_general_checkup",
            name: "Comprehensive Eye Checkup Lead Form",
            status: "ACTIVE",
            ads: ["Annual Eye Exam · Story Ad", "Family Vision Screening Ad"],
            questions: [
              { id: "q11", key: "full_name", label: "Full Name", type: "full_name" },
              { id: "q12", key: "phone_number", label: "Mobile Phone", type: "phone" },
              { id: "q13", key: "email", label: "Email", type: "email" },
              { id: "q14", key: "visit_preference", label: "Preferred Time Window", type: "choice" },
              { id: "q15", key: "contact_consent", label: "I agree to receive appointment callbacks", type: "consent" },
            ],
          },
        ],
      },
      {
        id: "pg_1002",
        name: "Mantra Care Telehealth Hub",
        forms: [
          {
            id: "frm_telehealth_intake",
            name: "24/7 Online Consultation Form",
            status: "ACTIVE",
            ads: ["Book Online Consult in 60s"],
            questions: [
              { id: "q21", key: "full_name", label: "Patient Name", type: "full_name" },
              { id: "q22", key: "phone_number", label: "Phone Number", type: "phone" },
              { id: "q23", key: "email", label: "Email", type: "email" },
            ],
          },
        ],
      },
    ],
  },
  {
    accountName: "Mantra Clinic Ads (Priya Nair)",
    externalUserId: "fb_usr_8821044",
    email: "priya.nair@mantracare.org",
    status: "connected",
    pages: [
      {
        id: "pg_2001",
        name: "Mantra Dental & Ortho Studio",
        instagramAccount: "@mantra_dental_studio",
        forms: [
          {
            id: "frm_aligners_2026",
            name: "Clear Aligners Smile Assessment",
            status: "ACTIVE",
            ads: ["Smile Makeover Reels Ad", "Free 3D Scan Offer"],
            questions: [
              { id: "q31", key: "full_name", label: "Full Name", type: "full_name" },
              { id: "q32", key: "phone_number", label: "WhatsApp / Phone", type: "phone" },
              { id: "q33", key: "email", label: "Email Address", type: "email" },
              { id: "q34", key: "contact_consent", label: "Consent for phone & WhatsApp follow-up", type: "consent" },
            ],
          },
        ],
      },
    ],
  },
];

export const GOOGLE_SAMPLE_QUESTIONS: LeadFormQuestion[] = [
  { id: "gq1", key: "FULL_NAME", label: "Full Name (FULL_NAME)", type: "full_name" },
  { id: "gq2", key: "PHONE_NUMBER", label: "Phone Number (PHONE_NUMBER)", type: "phone" },
  { id: "gq3", key: "EMAIL", label: "Email (EMAIL)", type: "email" },
  { id: "gq4", key: "CITY", label: "City (CITY)", type: "text" },
  { id: "gq5", key: "PRIVACY_CONSENT", label: "Consent to contact (PRIVACY_CONSENT)", type: "consent" },
];

export function defaultFollowUpConfig(): LeadSourceFollowUp {
  return {
    voiceCallEnabled: true,
    voiceAgentId: "Inbound & Lead Qualifier AI",
    voiceDelayMinutes: 2,
    whatsappEnabled: true,
    whatsappTemplateId: "tpl_welcome_lead",
    smsEnabled: false,
    smsMessage: "Hi {{name}}, thanks for your enquiry! Reply here or call us to schedule your visit.",
    taskOnNoReachAfter3Tries: true,
    callingHoursEnabled: true,
    callingHoursStart: "09:00",
    callingHoursEnd: "19:00",
    outsideHoursAction: "queue_next_window",
    contactOnlyConsented: true,
    emailAdminsOnSyncFail: true,
  };
}

function readState(): AdLeadStoreState {
  if (typeof window === "undefined") return { accounts: [], googleAccounts: [], sources: [], events: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { accounts: [], googleAccounts: [], sources: [], events: [] };
    const parsed = JSON.parse(raw);
    return {
      accounts: Array.isArray(parsed?.accounts) ? parsed.accounts : [],
      googleAccounts: Array.isArray(parsed?.googleAccounts) ? parsed.googleAccounts : [],
      sources: Array.isArray(parsed?.sources) ? parsed.sources : [],
      events: Array.isArray(parsed?.events) ? parsed.events : [],
    };
  } catch {
    return { accounts: [], googleAccounts: [], sources: [], events: [] };
  }
}

function writeState(next: AdLeadStoreState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(AD_LEAD_SOURCES_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function getActiveOrgId(): string {
  if (typeof window === "undefined") return "demo";
  return (
    window.localStorage.getItem("mantra_active_org_id_v1") ||
    window.localStorage.getItem("signup_org_id") ||
    "demo"
  );
}

export function getAdLeadStateForOrg(orgId = getActiveOrgId()): AdLeadStoreState {
  const all = readState();
  return {
    accounts: all.accounts.filter((a) => a.orgId === orgId),
    googleAccounts: (all.googleAccounts || []).filter((a) => a.orgId === orgId),
    sources: all.sources.filter((s) => s.orgId === orgId),
    events: all.events.filter((e) => e.orgId === orgId),
  };
}

export function useAdLeadSources(orgId?: string) {
  const resolvedOrg = orgId || getActiveOrgId();
  const [state, setState] = useState<AdLeadStoreState>(() => getAdLeadStateForOrg(resolvedOrg));

  useEffect(() => {
    const refresh = () => setState(getAdLeadStateForOrg(orgId || getActiveOrgId()));
    refresh();
    window.addEventListener(AD_LEAD_SOURCES_EVENT, refresh);
    window.addEventListener("mantra_org_changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(AD_LEAD_SOURCES_EVENT, refresh);
      window.removeEventListener("mantra_org_changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [orgId]);

  return state;
}

export function connectMockMetaAccount(orgId = getActiveOrgId()): MetaAccount {
  const all = readState();
  const orgAccounts = all.accounts.filter((a) => a.orgId === orgId);
  const template = SAMPLE_META_ACCOUNT_TEMPLATES[orgAccounts.length % SAMPLE_META_ACCOUNT_TEMPLATES.length];
  const suffix = orgAccounts.length >= SAMPLE_META_ACCOUNT_TEMPLATES.length ? ` #${orgAccounts.length + 1}` : "";
  const account: MetaAccount = {
    ...template,
    id: `meta_acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    orgId,
    accountName: `${template.accountName}${suffix}`,
    connectedAt: new Date().toISOString(),
  };
  writeState({ ...all, accounts: [...all.accounts, account] });
  return account;
}

export function disconnectMetaAccount(accountId: string): void {
  const all = readState();
  writeState({
    ...all,
    accounts: all.accounts.filter((a) => a.id !== accountId),
  });
}

export function connectMockGoogleAccount(
  options?: { accountName?: string; customerId?: string },
  orgId = getActiveOrgId()
): GoogleAdsAccount {
  const all = readState();
  const orgGoogle = (all.googleAccounts || []).filter((a) => a.orgId === orgId);
  const idx = orgGoogle.length + 1;
  const webhookId = `gads_${Date.now().toString(36)}`;
  const googleKey = `gk_${Math.random().toString(36).slice(2, 14)}`;
  const account: GoogleAdsAccount = {
    id: `gads_acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    orgId,
    accountName: options?.accountName?.trim() || `Mantra Google Ads${idx > 1 ? ` #${idx}` : ""}`,
    customerId: options?.customerId?.trim() || `${482 + idx}-910-${3200 + idx}`,
    email: "ads-admin@mantracare.org",
    connectedAt: new Date().toISOString(),
    status: "connected",
    webhookUrl: `https://api.mantraassist.app/webhooks/google-ads/${webhookId}`,
    googleKey,
    sampleForms: [
      { id: `gform_consult_${idx}`, name: "Google Search Consultation Lead Form" },
      { id: `gform_callback_${idx}`, name: "Request a Clinic Callback Form" },
    ],
  };
  writeState({ ...all, googleAccounts: [...(all.googleAccounts || []), account] });
  return account;
}

export function disconnectGoogleAccount(accountId: string): void {
  const all = readState();
  writeState({
    ...all,
    googleAccounts: (all.googleAccounts || []).filter((a) => a.id !== accountId),
  });
}

export function simulateLostPermission(accountId: string): void {
  const all = readState();
  writeState({
    ...all,
    accounts: all.accounts.map((a) =>
      a.id === accountId
        ? {
            ...a,
            status: "permission_lost",
            permissionError: "Missing leads_retrieval or Page admin permission. Reconnect with Facebook to restore syncing.",
          }
        : a
    ),
  });
}

export function reconnectMetaAccount(accountId: string): void {
  const all = readState();
  writeState({
    ...all,
    accounts: all.accounts.map((a) =>
      a.id === accountId ? { ...a, status: "connected", permissionError: undefined } : a
    ),
  });
}

export function addLeadSources(newSources: Omit<AdLeadSource, "id" | "createdAt">[]): AdLeadSource[] {
  const all = readState();
  const created: AdLeadSource[] = newSources.map((s, idx) => ({
    ...s,
    id: `lsrc_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  }));
  writeState({ ...all, sources: [...created, ...all.sources] });
  return created;
}

export function updateLeadSource(sourceId: string, patch: Partial<AdLeadSource>): void {
  const all = readState();
  writeState({
    ...all,
    sources: all.sources.map((s) => (s.id === sourceId ? { ...s, ...patch } : s)),
  });
}

export function toggleLeadSourceActive(sourceId: string, active: boolean): void {
  updateLeadSource(sourceId, { active });
}

export function removeLeadSource(sourceId: string): void {
  const all = readState();
  // Removing a source keeps its contacts intact.
  writeState({
    ...all,
    sources: all.sources.filter((s) => s.id !== sourceId),
  });
}

export function buildDefaultMappings(questions: LeadFormQuestion[]): FieldMappingItem[] {
  return questions.map((q) => {
    let targetFieldKey = "";
    if (q.type === "full_name") targetFieldKey = "name";
    else if (q.type === "phone") targetFieldKey = "phone";
    else if (q.type === "email") targetFieldKey = "email";
    else if (q.type === "consent") targetFieldKey = "__consent__";
    return {
      questionId: q.id,
      questionKey: q.key,
      questionLabel: q.label,
      targetFieldKey,
    };
  });
}

const SAMPLE_FIRST_NAMES = ["Aarav", "Maya", "Liam", "Nadia", "Karan", "Sofia", "Ethan", "Riya"];
const SAMPLE_LAST_NAMES = ["Mehta", "Carter", "Patel", "Brooks", "Kapoor", "Diaz", "Nguyen", "Shah"];

function platformLabel(platform: AdPlatform): string {
  return platform === "facebook" ? "Facebook" : platform === "instagram" ? "Instagram" : "Google Ads";
}

function resolveCountryMeta(dialCode: string): { country: string; countryCode: string; countryFlag: string } {
  if (dialCode === "+91") return { country: "IN", countryCode: "+91", countryFlag: "🇮🇳" };
  if (dialCode === "+44") return { country: "GB", countryCode: "+44", countryFlag: "🇬🇧" };
  if (dialCode === "+971") return { country: "AE", countryCode: "+971", countryFlag: "🇦🇪" };
  return { country: "US", countryCode: dialCode || "+1", countryFlag: "🇺🇸" };
}

export function ingestSimulatedLead(
  source: AdLeadSource,
  options: { isTest: boolean; isImported?: boolean }
): { contact?: Client; event: AdLeadEvent; status: "created" | "updated" | "skipped" | "failed" } {
  const all = readState();
  const orgId = source.orgId || getActiveOrgId();
  const nowIso = new Date().toISOString();

  if (!source.active && !options.isTest) {
    const failedEv: AdLeadEvent = {
      id: `lev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      orgId,
      sourceId: source.id,
      externalLeadId: `ext_${Date.now()}`,
      contactName: "Paused Source",
      platform: source.platform,
      formName: source.formName,
      isTest: false,
      isSimulated: true,
      isImported: Boolean(options.isImported),
      status: "skipped",
      error: "Source is switched off — new contacts and follow-up are paused.",
      receivedAt: nowIso,
    };
    writeState({ ...all, events: [failedEv, ...all.events] });
    return { event: failedEv, status: "skipped" };
  }

  const seed = Math.floor(Math.random() * SAMPLE_FIRST_NAMES.length);
  const first = options.isTest ? "Test" : SAMPLE_FIRST_NAMES[seed];
  const last = options.isTest ? `Lead (${platformLabel(source.platform)})` : SAMPLE_LAST_NAMES[(seed + 3) % SAMPLE_LAST_NAMES.length];
  const fullName = `${first} ${last}`;
  const digits = String(Math.floor(9000000000 + Math.random() * 900000000));
  const email = options.isTest
    ? `test.lead.${Date.now().toString().slice(-4)}@example.com`
    : `${first.toLowerCase()}.${last.toLowerCase()}${Date.now().toString().slice(-3)}@example.com`;
  const adName = source.adsUsingForm[0] || (source.platform === "google" ? "Search · Dental & Clinic Near Me" : `${platformLabel(source.platform)} Lead Ad`);
  const campaignName = source.platform === "google" ? "Search · High Intent Clinics" : "Q4 Patient Acquisition";
  const adSetName = source.platform === "google" ? "Local Treatment Keywords" : "Lookalike 1% · Local 15km";
  const externalLeadId = `${source.platform}_lead_${Date.now().toString().slice(-7)}`;

  const hasConsentMapping = source.mappings.some((m) => m.targetFieldKey === "__consent__");
  const consentGranted = hasConsentMapping ? true : false;

  const formAnswers = source.mappings
    .filter((m) => m.targetFieldKey !== "")
    .map((m) => {
      if (m.questionKey.toLowerCase().includes("name")) return { question: m.questionLabel, answer: fullName };
      if (m.questionKey.toLowerCase().includes("phone")) return { question: m.questionLabel, answer: `${source.defaultCountryCode} ${digits}` };
      if (m.questionKey.toLowerCase().includes("email")) return { question: m.questionLabel, answer: email };
      if (m.targetFieldKey === "__consent__") return { question: m.questionLabel, answer: "Yes (Opted in)" };
      return { question: m.questionLabel, answer: "Morning slot · Main Clinic" };
    });

  const existingClients = getStoredClientsForOrg(orgId);
  const normPhone = normalizePhoneDigits(digits);
  const existingMatch = existingClients.find(
    (c) =>
      (normPhone && normalizePhoneDigits(c.phone || "") === normPhone) ||
      (email && (c.email || "").toLowerCase() === email.toLowerCase())
  );

  if (existingMatch && source.duplicateRule === "skip" && !options.isTest) {
    const skippedEv: AdLeadEvent = {
      id: `lev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      orgId,
      sourceId: source.id,
      externalLeadId,
      contactId: existingMatch.id,
      contactName: existingMatch.name,
      platform: source.platform,
      adName,
      campaignName,
      adSetName,
      formName: source.formName,
      isTest: false,
      isSimulated: true,
      isImported: Boolean(options.isImported),
      status: "skipped",
      error: "Duplicate phone/email matched — skipped by duplicate rule.",
      receivedAt: nowIso,
    };
    writeState({ ...all, events: [skippedEv, ...all.events] });
    return { contact: existingMatch, event: skippedEv, status: "skipped" };
  }

  const countryMeta = resolveCountryMeta(source.defaultCountryCode);
  const contactId = existingMatch && source.duplicateRule === "update" && !options.isTest
    ? existingMatch.id
    : `CL-${Math.floor(1000 + Math.random() * 8999)}`;

  const attribution = {
    sourceId: source.id,
    platform: source.platform,
    organicOrPaid: "paid" as const,
    campaign: campaignName,
    adSet: adSetName,
    ad: adName,
    formId: source.formId,
    formName: source.formName,
    externalLeadId,
    submittedAt: nowIso,
    consent: consentGranted,
    consentLabel: hasConsentMapping ? "Opted in on form" : "No consent field mapped",
    isTestLead: options.isTest,
    isSimulated: !options.isTest,
    isImported: Boolean(options.isImported),
    formAnswers,
  };

  const newOrUpdatedContact: Client = existingMatch && source.duplicateRule === "update" && !options.isTest
    ? {
        ...existingMatch,
        source: platformLabel(source.platform),
        contactType: source.destinationCategory || existingMatch.contactType || "Lead",
        contact_type: source.destinationCategory || existingMatch.contact_type || "Lead",
        lastContact: nowIso.slice(0, 10),
        leadAttribution: attribution,
      }
    : {
        id: contactId,
        name: fullName,
        email,
        phone: digits,
        country: countryMeta.country,
        countryCode: countryMeta.countryCode,
        countryFlag: countryMeta.countryFlag,
        processes: ["Client Intake"],
        stage: "Initial Contact",
        lastContact: nowIso.slice(0, 10),
        status: "Active",
        source: platformLabel(source.platform),
        contactType: source.destinationCategory || "Lead",
        contact_type: source.destinationCategory || "Lead",
        leadAttribution: attribution,
      };

  const nextClients =
    existingMatch && source.duplicateRule === "update" && !options.isTest
      ? existingClients.map((c) => (c.id === existingMatch.id ? newOrUpdatedContact : c))
      : [newOrUpdatedContact, ...existingClients];
  saveStoredClients(nextClients);

  // Timeline entries on the contact
  if (options.isTest) {
    appendActivity({
      clientId: contactId,
      type: "process_entry",
      title: `Test Lead Received · ${platformLabel(source.platform)}`,
      description: `Form: ${source.formName} · Test lead (no follow-up triggered)`,
      status: "Test Lead",
      timestamp: nowIso,
      user: platformLabel(source.platform),
      details: {
        primary: `Test lead captured from ${source.formName}`,
        secondary: `Ad: ${adName} · No calls or messages triggered`,
      },
    } as any);
  } else {
    appendActivity({
      clientId: contactId,
      type: "process_entry",
      title: `Lead Captured · ${platformLabel(source.platform)}`,
      description: `Form: ${source.formName} · Ad: ${adName}`,
      status: options.isImported ? "Imported" : "New Lead",
      timestamp: nowIso,
      user: platformLabel(source.platform),
      details: {
        primary: `${fullName} submitted ${source.formName}`,
        secondary: `Campaign: ${campaignName} · ${hasConsentMapping ? "Consent granted" : "No consent mapped"}`,
      },
    } as any);

    if (!options.isImported) {
      const blockedByConsent = source.followUp.contactOnlyConsented && !consentGranted;
      if (blockedByConsent) {
        appendActivity({
          clientId: contactId,
          type: "note",
          title: "Follow-up Blocked (Simulated)",
          description: "Consent-only outreach is enabled and no consent field is mapped on this form.",
          status: "Skipped",
          timestamp: new Date(Date.now() + 1000).toISOString(),
          user: "Ad Lead Rules",
          details: {
            primary: "Auto-contact skipped (Simulated)",
            secondary: "Map a consent field in Mapping to enable automated outreach.",
          },
        } as any);
      } else {
        if (source.followUp.voiceCallEnabled) {
          appendActivity({
            clientId: contactId,
            type: "outbound_call",
            title: "AI Voice Call (Simulated)",
            description: `Agent: ${source.followUp.voiceAgentId || "Default AI Agent"} · Delay: ${source.followUp.voiceDelayMinutes}m`,
            status: "Simulated",
            timestamp: new Date(Date.now() + 2000).toISOString(),
            user: source.followUp.voiceAgentId || "AI Voice Agent",
            details: {
              primary: `Simulated AI call scheduled after ${source.followUp.voiceDelayMinutes} min`,
              secondary: source.followUp.callingHoursEnabled
                ? `Calling hours: ${source.followUp.callingHoursStart}–${source.followUp.callingHoursEnd}`
                : "24/7 calling enabled",
            },
          } as any);
        }
        if (source.followUp.whatsappEnabled) {
          appendActivity({
            clientId: contactId,
            type: "whatsapp",
            title: "WhatsApp Follow-up (Simulated)",
            description: `Template: ${source.followUp.whatsappTemplateId || "Approved template"} (if call missed)`,
            status: "Simulated",
            timestamp: new Date(Date.now() + 3000).toISOString(),
            user: "WhatsApp Bot",
            details: {
              primary: "Simulated WhatsApp template queued for missed call",
              secondary: `Template: ${source.followUp.whatsappTemplateId || "Welcome Lead"}`,
            },
          } as any);
        }
        if (source.followUp.smsEnabled) {
          appendActivity({
            clientId: contactId,
            type: "sms",
            title: "SMS Follow-up (Simulated)",
            description: source.followUp.smsMessage || "Simulated SMS outreach",
            status: "Simulated",
            timestamp: new Date(Date.now() + 4000).toISOString(),
            user: "SMS Automation",
            details: {
              primary: "Simulated SMS sent",
              secondary: source.followUp.smsMessage,
            },
          } as any);
        }
        if (source.followUp.taskOnNoReachAfter3Tries) {
          appendActivity({
            clientId: contactId,
            type: "task",
            title: "Follow-up Task Created (Simulated)",
            description: `Manual follow-up if ${fullName} is not reached after 3 tries`,
            status: "Simulated",
            timestamp: new Date(Date.now() + 5000).toISOString(),
            user: "Ad Lead Rules",
            details: {
              primary: "[Simulated] Follow up with ad lead after 3 missed attempts",
              secondary: `Source: ${source.formName}`,
            },
          } as any);
          try {
            const existingTasks = getStoredTasks();
            const simTask = {
              id: `TSK-SIM-${Date.now()}`,
              title: `[Simulated] Follow up: ${fullName} (${source.formName})`,
              description: `Simulated task created if lead is not reached after 3 call attempts. Source: ${platformLabel(source.platform)} · Ad: ${adName}`,
              scopeLevel: "client",
              status: "pending",
              priority: "normal",
              clientId: contactId,
              clientName: fullName,
              dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
              createdAt: nowIso,
            } as any;
            saveStoredTasks([simTask, ...existingTasks]);
          } catch {
            // ignore task creation errors in prototype
          }
        }
      }
    }
  }

  const event: AdLeadEvent = {
    id: `lev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    orgId,
    sourceId: source.id,
    externalLeadId,
    contactId,
    contactName: fullName,
    platform: source.platform,
    adName,
    campaignName,
    adSetName,
    formName: source.formName,
    isTest: options.isTest,
    isSimulated: !options.isTest,
    isImported: Boolean(options.isImported),
    reached: !options.isTest && source.followUp.voiceCallEnabled && !(source.followUp.contactOnlyConsented && !consentGranted),
    status: "processed",
    receivedAt: nowIso,
  };

  writeState({
    ...all,
    sources: all.sources.map((s) =>
      s.id === source.id
        ? {
            ...s,
            lastSyncedAt: nowIso,
            adsUsingForm: s.adsUsingForm.includes(adName) ? s.adsUsingForm : [...s.adsUsingForm, adName],
          }
        : s
    ),
    events: [event, ...all.events],
  });

  return {
    contact: newOrUpdatedContact,
    event,
    status: existingMatch && source.duplicateRule === "update" && !options.isTest ? "updated" : "created",
  };
}
