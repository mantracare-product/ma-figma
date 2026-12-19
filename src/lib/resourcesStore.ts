import { useState, useEffect, useCallback } from "react";

export type ResourceItemType = "video" | "file" | "image" | "url" | "html" | "page";

/** Who a resource is visible to. `team`/`clients`/`both`, optionally narrowed. Empty narrowing = everyone in that group. */
export type ResourceAudienceMode = "team" | "clients" | "both";
export interface ResourceAudience {
  mode: ResourceAudienceMode;
  /** narrow team visibility to specific team member IDs */
  teamUserIds?: string[];
  /** narrow team visibility to specific departments */
  teamDepartments?: string[];
  /** narrow team visibility to these roles (e.g. "Manager") */
  teamRoles?: string[];
  /** narrow client visibility to these contact categories */
  clientCategories?: string[];
  /** narrow client visibility to these specific contacts */
  clientIds?: string[];
}

export const AUDIENCE_LABEL: Record<ResourceAudienceMode, string> = { team: "Team members", clients: "Clients", both: "Both" };

// ── Mantra Page: structured JSON, rendered by the shared page viewer (inside Mantra Assist only: no route, no public URL) ──
export type PageSectionType = "intro" | "features" | "richtext" | "image" | "gallery" | "video" | "steps" | "callout" | "faq" | "file" | "buttons";
export interface PageImage { url: string; alt: string; caption?: string }
export interface PageItem { title: string; description?: string }
export type PageSection = { id: string; title?: string } & (
  | { type: "intro"; heading: string; text: string }
  | { type: "features"; items: PageItem[] }
  | { type: "richtext"; text: string }
  | { type: "image"; image: PageImage }
  | { type: "gallery"; images: PageImage[] }
  | { type: "video"; url: string; caption?: string }
  | { type: "steps"; items: PageItem[] }
  | { type: "callout"; tone: "info" | "success" | "warning"; heading?: string; text: string }
  | { type: "faq"; items: Array<{ q: string; a: string }> }
  | { type: "file"; name: string; url: string; size?: string }
  | { type: "buttons"; items: Array<{ label: string; url: string }> }
);
export interface MantraPage {
  version: 2;
  /** Cover image (data URL) shown in the header; falls back to the icon. */
  coverImage?: string;
  /** Lucide-free emoji-less icon key; a letter tile is used when absent. */
  badges?: string[];
  /** Optional primary action shown in the viewer footer. */
  primaryCta?: { label: string; url: string };
  lastEditedBy?: string;
  lastEditedAt?: string;
  sections: PageSection[];
}
export const emptyPage = (): MantraPage => ({ version: 2, sections: [] });

/** Upgrades round-one pages (heading / checklist / cta / divider) to the current section set. */
export function migratePage(page?: any): MantraPage | undefined {
  if (!page) return undefined;
  if (page.version === 2) return page as MantraPage;
  const sections: PageSection[] = [];
  for (const s of page.sections || []) {
    if (s.type === "heading") sections.push({ id: s.id, type: "intro", title: "Overview", heading: s.text, text: "" });
    else if (s.type === "checklist") sections.push({ id: s.id, type: "features", title: s.title || "Checklist", items: (s.items || []).map((t: string) => ({ title: t })) });
    else if (s.type === "cta") sections.push({ id: s.id, type: "buttons", title: "Next step", items: [{ label: s.label, url: s.url }] });
    else if (s.type === "image") sections.push({ id: s.id, type: "image", image: { url: s.url, alt: s.alt || "", caption: s.caption } });
    else if (s.type === "callout") sections.push({ id: s.id, type: "callout", tone: s.tone, heading: s.title, text: s.text });
    else if (s.type === "divider") continue;
    else sections.push(s);
  }
  return { version: 2, sections };
}

export type KeyPointResourceType = "none" | "photo" | "video" | "url" | "html" | "file";

export interface ResourceKeyPoint {
  id: string;
  title: string;
  description?: string;
  resourceType?: KeyPointResourceType;
  resourceUrl?: string;
  htmlContent?: string;
  fileName?: string;
}

export interface ResourcePageSection {
  id: string;
  heading: string;
  description: string;
  keyPoints: Array<string | ResourceKeyPoint>;
}

export interface ResourceSubPage {
  id: string;
  title: string;
  description: string;
  sections: ResourcePageSection[];
}

export interface ResourceItem {
  id: string;
  title: string;
  description?: string;
  type: ResourceItemType;
  source: "upload" | "url";
  url: string;
  thumbnailUrl?: string;
  htmlContent?: string;
  fileName?: string;
  fileSize?: string;
  mimeType?: string;
  category?: string;
  scopeLevel: "admin" | "client";
  scopingRules?: any[];
  /** Defaults to Team members for every resource that existed before audiences. */
  audience?: ResourceAudience;
  /** Only for type "page" (legacy). */
  page?: MantraPage;
  /** Multi-page structured sections for type "page". */
  pages?: ResourceSubPage[];
  /** Pages are draft until published. Other types are always published. */
  status?: "draft" | "published";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = "ma_resources_library_v1";
const SYNC_EVENT = "ma_resources_library_updated";

const SEED_RESOURCES: ResourceItem[] = [
  // ── 8 Team Resources ──────────────────────────────────────────────────────
  {
    id: "res-1",
    title: "Workspace Quickstart & Task Management Walkthrough",
    description: "Short video guide covering task categories, checklists, and deadline planning.",
    type: "video",
    source: "url",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    fileName: "quickstart-walkthrough.mp4",
    thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=600&q=80",
    category: "Onboarding",
    scopeLevel: "admin",
    audience: { mode: "team" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-11-15T10:00:00.000Z",
    updatedAt: "2026-11-15T10:00:00.000Z",
  },
  {
    id: "res-2",
    title: "Clinical Intake & Insurance Verification SOP",
    description: "Standard operating procedure for verifying patient insurance eligibility prior to visits.",
    type: "file",
    source: "url",
    url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    fileName: "Clinical-Intake-SOP.pdf",
    fileSize: "420 KB",
    mimeType: "application/pdf",
    thumbnailUrl: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=600&q=80",
    category: "Clinical",
    scopeLevel: "admin",
    audience: { mode: "team" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-11-18T14:30:00.000Z",
    updatedAt: "2026-11-18T14:30:00.000Z",
  },
  {
    id: "res-3",
    title: "HIPAA Compliance & Audit Readiness Checklist",
    description: "Reference documentation for quarterly HIPAA compliance audits and team sign-offs.",
    type: "url",
    source: "url",
    url: "https://www.hhs.gov/hipaa/index.html",
    fileName: "HHS HIPAA Reference",
    thumbnailUrl: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=600&q=80",
    category: "Compliance",
    scopeLevel: "admin",
    audience: { mode: "team" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-11-20T09:15:00.000Z",
    updatedAt: "2026-11-20T09:15:00.000Z",
  },
  {
    id: "res-team-4",
    title: "Clinic Operations & Front-Desk Playbook",
    description: "Daily opening, patient check-in, appointment triage, and closing procedures for front-desk staff.",
    type: "page",
    source: "url",
    url: "",
    thumbnailUrl: "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=600&q=80",
    category: "Operations",
    scopeLevel: "admin",
    audience: { mode: "team" },
    status: "published",
    pages: [
      {
        id: "t4-p1",
        title: "Morning Opening & Check-In",
        description: "Checklist for opening the reception desk and preparing for the first wave of patients.",
        sections: [
          {
            id: "t4-p1-s1",
            heading: "Desk Readiness (8:00 AM – 8:30 AM)",
            description: "Complete these steps before the first patient arrives.",
            keyPoints: [
              { id: "t4-k1", title: "Verify Today's Schedule", description: "Review all confirmed and pending appointments in the Calendar view.", resourceType: "none" },
              { id: "t4-k2", title: "Check Telehealth Queue", description: "Ensure virtual consultation rooms are active and clinician links are synced.", resourceType: "none" },
            ],
          },
          {
            id: "t4-p1-s2",
            heading: "Patient Arrival Workflow",
            description: "Standard check-in steps for walk-ins and scheduled visits.",
            keyPoints: [
              { id: "t4-k3", title: "Confirm Photo ID & Insurance", description: "Scan updated insurance cards if coverage changed since the last visit.", resourceType: "none" },
              { id: "t4-k4", title: "Collect Copay or Advance", description: "Record payment directly on the appointment invoice before marking Checked In.", resourceType: "none" },
            ],
          },
        ],
      },
      {
        id: "t4-p2",
        title: "End-of-Day Reconciliation",
        description: "Closing tasks for billing, pending follow-ups, and next-day reminders.",
        sections: [
          {
            id: "t4-p2-s1",
            heading: "Payment & Invoice Closeout",
            description: "Reconcile daily receipts and unlinked deposits.",
            keyPoints: [
              { id: "t4-k5", title: "Match Unlinked Payments", description: "Apply any unlinked deposits to open invoices before 6:00 PM.", resourceType: "none" },
              { id: "t4-k6", title: "Send Next-Day Reminders", description: "Verify automated SMS/WhatsApp reminders went out for tomorrow's slots.", resourceType: "none" },
            ],
          },
        ],
      },
    ],
    createdBy: "Platform Administrator",
    createdAt: "2026-11-22T11:00:00.000Z",
    updatedAt: "2026-11-22T11:00:00.000Z",
  },
  {
    id: "res-team-5",
    title: "Teleconsultation Setup & Audio/Video Guide",
    description: "Clinician guide for configuring Zoom/Google Meet, camera lighting, and handling connection drops.",
    type: "page",
    source: "url",
    url: "",
    thumbnailUrl: "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=600&q=80",
    category: "Telehealth",
    scopeLevel: "admin",
    audience: { mode: "team" },
    status: "published",
    pages: [
      {
        id: "t5-p1",
        title: "Pre-Session Hardware Check",
        description: "Recommended audio, video, and network settings for crisp teleconsultations.",
        sections: [
          {
            id: "t5-p1-s1",
            heading: "Camera & Microphone Standards",
            description: "Ensure patients can see and hear you clearly.",
            keyPoints: [
              { id: "t5-k1", title: "Use Headset or Echo-Cancelling Mic", description: "Avoid built-in laptop speakers in shared clinical rooms.", resourceType: "none" },
              { id: "t5-k2", title: "Eye-Level Lighting", description: "Position a soft key light in front of you rather than a bright window behind.", resourceType: "none" },
            ],
          },
        ],
      },
      {
        id: "t5-p2",
        title: "Handling Dropped Connections",
        description: "Fallback protocol when a patient cannot join the video room.",
        sections: [
          {
            id: "t5-p2-s1",
            heading: "5-Minute Recovery Steps",
            description: "Keep the visit on track without losing the slot.",
            keyPoints: [
              { id: "t5-k3", title: "Resend Join Link via SMS", description: "Use the appointment drawer to trigger an instant SMS link.", resourceType: "none" },
              { id: "t5-k4", title: "Switch to Phone Consult", description: "After 5 minutes, call the patient's primary number and log the call in Calls.", resourceType: "none" },
            ],
          },
        ],
      },
    ],
    createdBy: "Platform Administrator",
    createdAt: "2026-11-25T09:00:00.000Z",
    updatedAt: "2026-11-25T09:00:00.000Z",
  },
  {
    id: "res-team-6",
    title: "Clinic Floor Plan & Triage Zones",
    description: "Visual layout of consultation rooms, imaging suites, and emergency exits.",
    type: "image",
    source: "url",
    url: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=600&q=80",
    fileName: "clinic-floor-plan.jpg",
    category: "Facilities",
    scopeLevel: "admin",
    audience: { mode: "team" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-11-28T13:20:00.000Z",
    updatedAt: "2026-11-28T13:20:00.000Z",
  },
  {
    id: "res-team-7",
    title: "Emergency Escalation & Code Blue Protocol",
    description: "Mandatory clinical escalation steps, emergency contacts, and incident reporting template.",
    type: "file",
    source: "url",
    url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    fileName: "Emergency-Escalation-Protocol.pdf",
    fileSize: "680 KB",
    mimeType: "application/pdf",
    thumbnailUrl: "https://images.unsplash.com/photo-1582719471384-894fbb16e074?auto=format&fit=crop&w=600&q=80",
    category: "Safety",
    scopeLevel: "admin",
    audience: { mode: "team" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-12-01T08:45:00.000Z",
    updatedAt: "2026-12-01T08:45:00.000Z",
  },
  {
    id: "res-team-8",
    title: "AI Scribe & Clinical Notes Best Practices",
    description: "Video walkthrough on reviewing AI-generated SOAP notes and signing off encounters.",
    type: "video",
    source: "url",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    fileName: "ai-scribe-best-practices.mp4",
    thumbnailUrl: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?auto=format&fit=crop&w=600&q=80",
    category: "Clinical",
    scopeLevel: "admin",
    audience: { mode: "team" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-12-03T16:10:00.000Z",
    updatedAt: "2026-12-03T16:10:00.000Z",
  },

  // ── 8 Contact (Client Portal) Resources ───────────────────────────────────
  {
    id: "res-page-welcome",
    title: "Welcome: what to expect at your first visit",
    description: "A short guide for new clients: preparation, arrival and what happens next.",
    type: "page",
    source: "url",
    url: "",
    thumbnailUrl: "https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=600&q=80",
    category: "Getting started",
    scopeLevel: "admin",
    audience: { mode: "clients" },
    status: "published",
    pages: [
      {
        id: "w-p1",
        title: "Preparing for Your Visit",
        description: "What to bring and how to get ready before you arrive.",
        sections: [
          {
            id: "w-p1-s1",
            heading: "What to Bring",
            description: "Please arrive 10 minutes early with these essentials.",
            keyPoints: [
              { id: "w-k1", title: "Photo ID", description: "Any government-issued ID is accepted (passport, driver's license, or state ID).", resourceType: "none" },
              { id: "w-k2", title: "Previous Medical Reports", description: "Bring printed or digital copies of any recent test results or prescriptions.", resourceType: "none" },
              { id: "w-k3", title: "Your Questions", description: "Jot down any symptoms or questions you want to discuss with your clinician.", resourceType: "none" },
            ],
          },
          {
            id: "w-p1-s2",
            heading: "Online & In-Person Visits",
            description: "How your visit works from booking to check-in.",
            keyPoints: [
              { id: "w-k4", title: "Book a Slot", description: "Pick a service and time slot in the Visits tab.", resourceType: "none" },
              { id: "w-k5", title: "Join Online or Check In", description: "For teleconsultations, use the Join button 10 minutes before your session; for clinic visits, check in at the front desk.", resourceType: "none" },
            ],
          },
        ],
      },
      {
        id: "w-p2",
        title: "After Your Visit",
        description: "Viewing visit summaries, prescriptions, and booking follow-ups.",
        sections: [
          {
            id: "w-p2-s1",
            heading: "Follow-Up & Records",
            description: "Everything from your visit stays available in your portal.",
            keyPoints: [
              { id: "w-k6", title: "Visit Summary & Notes", description: "Review clinician notes and care instructions anytime under Visits.", resourceType: "none" },
              { id: "w-k7", title: "Rescheduling", description: "Need to change a slot? Open Visits > Upcoming to reschedule.", resourceType: "none" },
            ],
          },
        ],
      },
    ],
    createdBy: "Platform Administrator",
    createdAt: "2026-12-05T10:00:00.000Z",
    updatedAt: "2026-12-05T10:00:00.000Z",
  },
  {
    id: "res-contact-2",
    title: "Post-Visit Recovery & Care Guide",
    description: "Step-by-step recovery tips, medication schedules, and warning signs to watch for.",
    type: "page",
    source: "url",
    url: "",
    thumbnailUrl: "https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=600&q=80",
    category: "Care Guides",
    scopeLevel: "admin",
    audience: { mode: "clients" },
    status: "published",
    pages: [
      {
        id: "c2-p1",
        title: "First 24 Hours",
        description: "Essential rest, hydration, and activity guidelines right after your appointment.",
        sections: [
          {
            id: "c2-p1-s1",
            heading: "Rest & Hydration",
            description: "Give your body time to recover smoothly.",
            keyPoints: [
              { id: "c2-k1", title: "Stay Hydrated", description: "Drink plenty of water throughout the first 24 hours unless advised otherwise.", resourceType: "none" },
              { id: "c2-k2", title: "Avoid Strenuous Activity", description: "Skip heavy lifting or intense workouts for at least 48 hours.", resourceType: "none" },
            ],
          },
        ],
      },
      {
        id: "c2-p2",
        title: "Medication & Follow-Up",
        description: "How to take prescribed drops or medications safely and when to return.",
        sections: [
          {
            id: "c2-p2-s1",
            heading: "Medication Schedule",
            description: "Follow the exact dosage printed on your prescription summary.",
            keyPoints: [
              { id: "c2-k3", title: "Set Daily Reminders", description: "Keep doses spaced evenly and finish the full prescribed course.", resourceType: "none" },
              { id: "c2-k4", title: "Book Your Follow-Up", description: "Schedule your 2-week check-in directly from the Visits tab.", resourceType: "none" },
            ],
          },
        ],
      },
    ],
    createdBy: "Platform Administrator",
    createdAt: "2026-12-06T09:30:00.000Z",
    updatedAt: "2026-12-06T09:30:00.000Z",
  },
  {
    id: "res-contact-3",
    title: "Virtual Visit Walkthrough for Patients",
    description: "Quick 2-minute video showing how to test your audio/camera and join your teleconsultation.",
    type: "video",
    source: "url",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    fileName: "patient-virtual-visit.mp4",
    thumbnailUrl: "https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&w=600&q=80",
    category: "Telehealth",
    scopeLevel: "admin",
    audience: { mode: "clients" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-12-07T11:15:00.000Z",
    updatedAt: "2026-12-07T11:15:00.000Z",
  },
  {
    id: "res-contact-4",
    title: "Patient Consent & Privacy Notice",
    description: "Downloadable PDF copy of our HIPAA privacy practices and informed consent policy.",
    type: "file",
    source: "url",
    url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    fileName: "Patient-Privacy-Notice.pdf",
    fileSize: "310 KB",
    mimeType: "application/pdf",
    thumbnailUrl: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=600&q=80",
    category: "Legal & Forms",
    scopeLevel: "admin",
    audience: { mode: "clients" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-12-08T14:00:00.000Z",
    updatedAt: "2026-12-08T14:00:00.000Z",
  },
  {
    id: "res-contact-5",
    title: "Insurance, Invoices & Billing FAQ",
    description: "Answers to common questions about insurance claims, advance payments, and receipts.",
    type: "page",
    source: "url",
    url: "",
    thumbnailUrl: "https://images.unsplash.com/photo-1554224154-26032ffc0d07?auto=format&fit=crop&w=600&q=80",
    category: "Billing",
    scopeLevel: "admin",
    audience: { mode: "clients" },
    status: "published",
    pages: [
      {
        id: "c5-p1",
        title: "Payments & Receipts",
        description: "Understanding advance deposits, partial payments, and downloading tax receipts.",
        sections: [
          {
            id: "c5-p1-s1",
            heading: "How Billing Works",
            description: "Transparent pricing with instant digital receipts.",
            keyPoints: [
              { id: "c5-k1", title: "Online Payment Links", description: "Pay securely via card or bank transfer using the link on your invoice.", resourceType: "none" },
              { id: "c5-k2", title: "Download Official Receipts", description: "Open Billing > Invoices anytime to download PDF receipts for reimbursement.", resourceType: "none" },
            ],
          },
        ],
      },
      {
        id: "c5-p2",
        title: "Insurance Coverage",
        description: "What to check before your appointment.",
        sections: [
          {
            id: "c5-p2-s1",
            heading: "Pre-Visit Verification",
            description: "How we verify your benefits.",
            keyPoints: [
              { id: "c5-k3", title: "Keep Card Details Updated", description: "Upload your latest insurance card in Profile > Insurance.", resourceType: "none" },
            ],
          },
        ],
      },
    ],
    createdBy: "Platform Administrator",
    createdAt: "2026-12-09T10:20:00.000Z",
    updatedAt: "2026-12-09T10:20:00.000Z",
  },
  {
    id: "res-contact-6",
    title: "Clinic Campus & Parking Map",
    description: "Directions to main entrance, accessible drop-off zone, and visitor parking.",
    type: "image",
    source: "url",
    url: "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80",
    thumbnailUrl: "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=600&q=80",
    fileName: "clinic-campus-map.jpg",
    category: "Directions",
    scopeLevel: "admin",
    audience: { mode: "clients" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-12-10T12:00:00.000Z",
    updatedAt: "2026-12-10T12:00:00.000Z",
  },
  {
    id: "res-contact-7",
    title: "24/7 Nurse Triage & Health Library",
    description: "Trusted external medical reference and after-hours symptom checker.",
    type: "url",
    source: "url",
    url: "https://medlineplus.gov/",
    fileName: "MedlinePlus Health Library",
    thumbnailUrl: "https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?auto=format&fit=crop&w=600&q=80",
    category: "Support",
    scopeLevel: "admin",
    audience: { mode: "clients" },
    status: "published",
    createdBy: "Platform Administrator",
    createdAt: "2026-12-11T15:30:00.000Z",
    updatedAt: "2026-12-11T15:30:00.000Z",
  },
  {
    id: "res-contact-8",
    title: "Medication & Prescription Refill Guide",
    description: "How to request prescription refills, transfer pharmacies, and view active medications.",
    type: "page",
    source: "url",
    url: "",
    thumbnailUrl: "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80",
    category: "Pharmacy",
    scopeLevel: "admin",
    audience: { mode: "clients" },
    status: "published",
    pages: [
      {
        id: "c8-p1",
        title: "Requesting a Refill",
        description: "Fastest way to renew your ongoing prescriptions.",
        sections: [
          {
            id: "c8-p1-s1",
            heading: "Refill Timeline",
            description: "Submit requests at least 48 hours before you run out.",
            keyPoints: [
              { id: "c8-k1", title: "Use the Pharmacy Tab", description: "Select your active prescription and click Request Refill.", resourceType: "none" },
              { id: "c8-k2", title: "Confirm Preferred Pharmacy", description: "Double-check your pharmacy address before submitting.", resourceType: "none" },
            ],
          },
        ],
      },
    ],
    createdBy: "Platform Administrator",
    createdAt: "2026-12-12T09:00:00.000Z",
    updatedAt: "2026-12-12T09:00:00.000Z",
  },
];

/** Read-time migration: resources created before audiences become "Team members". Persisted on next write. */
export function migrateResource(r: ResourceItem): ResourceItem {
  const base = r.audience ? r : { ...r, audience: { mode: "team" as const }, status: r.status || ("published" as const) };
  return base.page && (base.page as any).version !== 2 ? { ...base, page: migratePage(base.page) } : base;
}

const PAGE_SEED_FLAG = "ma_resources_page_seed_v1";
const SEED_V2_FLAG = "ma_resources_seed_8x8_v1";
const SEED_THUMB_FLAG = "ma_resources_seed_thumbs_v1";
const WELCOME_PAGES_FLAG = "ma_resources_welcome_pages_v1";

function readStoredResources(): ResourceItem[] {
  try {
    if (!localStorage.getItem(PAGE_SEED_FLAG)) {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(cur)) {
        const withSeed = cur.some((r: any) => r.id === "res-page-welcome") ? cur : [...cur, SEED_RESOURCES.find((r) => r.id === "res-page-welcome")];
        // persist the migration once: existing resources become "Team members"
        localStorage.setItem(STORAGE_KEY, JSON.stringify(withSeed.map(migrateResource)));
      }
      localStorage.setItem(PAGE_SEED_FLAG, "1");
    }
    if (!localStorage.getItem(SEED_V2_FLAG)) {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(cur)) {
        const existingIds = new Set(cur.map((r: any) => r?.id));
        const missing = SEED_RESOURCES.filter((r) => !existingIds.has(r.id));
        if (missing.length > 0) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify([...cur, ...missing].map(migrateResource)));
        }
      }
      localStorage.setItem(SEED_V2_FLAG, "1");
    }
    if (!localStorage.getItem(SEED_THUMB_FLAG)) {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(cur)) {
        const thumbById = new Map(SEED_RESOURCES.map((r) => [r.id, r.thumbnailUrl]));
        const updated = cur.map((r: any) =>
          !r?.thumbnailUrl && thumbById.get(r?.id)
            ? { ...r, thumbnailUrl: thumbById.get(r.id) }
            : r
        );
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated.map(migrateResource)));
      }
      localStorage.setItem(SEED_THUMB_FLAG, "1");
    }
    if (!localStorage.getItem(WELCOME_PAGES_FLAG)) {
      const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      const welcomeSeed = SEED_RESOURCES.find((r) => r.id === "res-page-welcome");
      if (Array.isArray(cur) && welcomeSeed) {
        const updated = cur.map((r: any) =>
          r?.id === "res-page-welcome" && !r?.pages?.length
            ? welcomeSeed
            : r
        );
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated.map(migrateResource)));
      }
      localStorage.setItem(WELCOME_PAGES_FLAG, "1");
    }
  } catch {}
  return readStoredResourcesRaw().map(migrateResource);
}

function readStoredResourcesRaw(): ResourceItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_RESOURCES));
      return SEED_RESOURCES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_RESOURCES;
  } catch {
    return SEED_RESOURCES;
  }
}

function writeStoredResources(items: ResourceItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export function getStoredResources(): ResourceItem[] {
  return readStoredResources();
}

export function useResources() {
  const [resources, setResources] = useState<ResourceItem[]>(() => readStoredResources());

  useEffect(() => {
    const onSync = () => setResources(readStoredResources());
    window.addEventListener(SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const addResource = useCallback(
    (data: Omit<ResourceItem, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const item: ResourceItem = {
        ...data,
        id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now,
      };
      const next = [item, ...readStoredResources()];
      writeStoredResources(next);
      setResources(next);
      return item;
    },
    []
  );

  const updateResource = useCallback((id: string, patch: Partial<ResourceItem>) => {
    const next = readStoredResources().map((item) =>
      item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item
    );
    writeStoredResources(next);
    setResources(next);
  }, []);

  const deleteResource = useCallback((id: string) => {
    const next = readStoredResources().filter((item) => item.id !== id);
    writeStoredResources(next);
    setResources(next);
  }, []);

  return {
    resources,
    addResource,
    updateResource,
    deleteResource,
  };
}


// ── Visibility helpers shared by the admin list and the client portal ──
export function isResourceVisibleToClient(r: ResourceItem, client: { id: string; contactType?: string; category?: string }): boolean {
  const a = r.audience || { mode: "team" as const };
  if (a.mode === "team") return false;
  if (r.type === "page" && r.status !== "published") return false;
  const cats = a.clientCategories || [];
  const ids = a.clientIds || [];
  if (cats.length === 0 && ids.length === 0) return true;
  const cat = client.category || client.contactType || "";
  return ids.includes(client.id) || (!!cat && cats.includes(cat));
}

export function isResourceVisibleToTeam(r: ResourceItem, role?: string, userId?: string, department?: string): boolean {
  const a = r.audience || { mode: "team" as const };
  if (a.mode === "clients") return false;
  const userIds = a.teamUserIds || [];
  const depts = a.teamDepartments || [];
  const roles = a.teamRoles || [];
  if (userIds.length === 0 && depts.length === 0 && roles.length === 0) return true;
  if (userId && userIds.includes(String(userId))) return true;
  if (department && depts.some((d) => d.toLowerCase() === department.toLowerCase())) return true;
  if (roles.length > 0 && (!role || roles.includes(role))) return true;
  return false;
}

export function getClientResources(client: { id: string; contactType?: string; category?: string }): ResourceItem[] {
  return readStoredResources().filter((r) => isResourceVisibleToClient(r, client));
}

export function describeAudience(a?: ResourceAudience): string {
  const x = a || { mode: "team" as const };
  return AUDIENCE_LABEL[x.mode];
}
