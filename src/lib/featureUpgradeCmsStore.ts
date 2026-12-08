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

export interface FeatureUpgradeCmsEntry {
  id: string;
  moduleId: string;
  featureName: string;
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

const STORAGE_KEY = "mantra_admin_feature_upgrade_cms_v1";
const SYNC_EVENT = "mantra-feature-upgrade-cms-updated";

export const DEFAULT_FEATURE_UPGRADE_CMS: FeatureUpgradeCmsEntry[] = [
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
      return parsed;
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
