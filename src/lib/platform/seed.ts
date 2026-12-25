/**
 * Deterministic seed data. Every time is relative to `now`, so each scenario
 * (near limit, at limit, ...) looks the same whenever the prototype is opened.
 */

import type {
  CallStatus,
  DefaultNumberSettings,
  IntegrationAccount,
  IntegrationEvent,
  IntegrationEventType,
  NumberLink,
  OrgLimits,
  PlatformCall,
  PlatformNumber,
  PlatformSnapshot,
  WorkflowTool,
} from "./types";

export const DEFAULT_LIMITS: OrgLimits = {
  concurrent: 10,
  per10Min: 60,
  per30Min: 150,
  perDay: 500,
  avgCallAlertSec: 360,
};

export const DEFAULT_NUMBER_SETTINGS: DefaultNumberSettings = {
  limits: { ...DEFAULT_LIMITS },
  rotation: { enabled: true, autoReplace: false },
  priority: 1,
  inRotation: true,
};

export const WORKFLOW_TOOLS: WorkflowTool[] = [
  { id: "check-availability", name: "Check appointment availability", description: "Looks up open slots while the caller is on the line." },
  { id: "book-appointment", name: "Book appointment", description: "Books a slot the caller agrees to." },
  { id: "change-appointment", name: "Reschedule or cancel appointment", description: "Moves or cancels an existing booking." },
  { id: "patient-lookup", name: "Look up patient record", description: "Finds the caller's record by phone number." },
  { id: "sms-confirmation", name: "Send SMS confirmation", description: "Texts the caller a summary of what was agreed." },
];

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const iso = (ms: number) => new Date(ms).toISOString();

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const agent = (id: string, name: string): NumberLink => ({ type: "agent", id, name });
const workflow = (id: string, name: string): NumberLink => ({ type: "workflow", id, name });

interface NumberSeed extends Partial<PlatformNumber> {
  id: string;
  number: string;
  country: string;
  provider: string;
  orgId: string | null;
}

function seedNumbers(now: number): PlatformNumber[] {
  const rows: NumberSeed[] = [
    // Demo: one number per release outcome, plus a spam-flagged one.
    { id: "num-demo-1", number: "+91 80 5550 0101", country: "India", provider: "Exotel", orgId: "demo", inRotation: true, links: [agent("agent-front-desk", "Front Desk Agent"), workflow("wf-intake", "Patient Intake")] },
    { id: "num-demo-2", number: "+91 80 5550 0102", country: "India", provider: "Exotel", orgId: "demo", inRotation: true, links: [agent("agent-reminders", "Reminder Agent")] },
    { id: "num-demo-3", number: "+91 80 5550 0103", country: "India", provider: "Exotel", orgId: "demo", inRotation: true, reputation: "Flagged" },
    { id: "num-demo-4", number: "+91 80 5550 0104", country: "India", provider: "Plivo", orgId: "demo", simulateReleaseFailure: true },
    { id: "num-demo-5", number: "+91 80 5550 0105", country: "India", provider: "Exotel", orgId: "demo", releaseRequest: { status: "pending", reason: "We no longer use this line.", requestedAt: iso(now - 2 * DAY) } },
    // Heart Care: healthy.
    { id: "num-heart-1", number: "+1 (415) 555-0111", country: "United States", provider: "Twilio", orgId: "1", inRotation: true, links: [agent("agent-cardio", "Cardiology Triage Agent")] },
    { id: "num-heart-2", number: "+1 (415) 555-0112", country: "United States", provider: "Twilio", orgId: "1", inRotation: true },
    // Zenith: near limit.
    { id: "num-zen-1", number: "+91 80 5550 0121", country: "India", provider: "Exotel", orgId: "2", inRotation: true, links: [workflow("wf-class-followup", "Class Follow-up")] },
    { id: "num-zen-2", number: "+91 80 5550 0122", country: "India", provider: "Exotel", orgId: "2", inRotation: true },
    // Skyline: at limit.
    { id: "num-sky-1", number: "+1 (212) 555-0131", country: "United States", provider: "Twilio", orgId: "3", inRotation: true, links: [workflow("wf-lead-callback", "Lead Callback")] },
    { id: "num-sky-2", number: "+1 (212) 555-0132", country: "United States", provider: "Twilio", orgId: "3", inRotation: true },
    // Unassigned spares.
    { id: "num-pool-1", number: "+91 80 5550 0190", country: "India", provider: "Exotel", orgId: null },
    { id: "num-pool-2", number: "+1 (312) 555-0191", country: "United States", provider: "Twilio", orgId: null },
    { id: "num-pool-3", number: "+44 20 7946 0192", country: "United Kingdom", provider: "Telnyx", orgId: null },
  ];

  return rows.map((row, idx) => ({
    direction: "Both",
    numberSource: idx % 2 === 1 ? "custom" : "default",
    priority: (idx % 3) + 1,
    active: true,
    reputation: "Clean",
    inRotation: false,
    targetCountries: [row.country],
    links: [],
    releaseRequest: null,
    releasedAt: null,
    history: row.orgId ? [{ at: iso(now - 90 * DAY), action: "Assigned", orgId: row.orgId }] : [],
    accountId: NUMBER_ACCOUNTS[row.id],
    ...row,
  }));
}

interface CallProfile {
  orgId: string;
  numberIds: string[];
  /** Finished calls per past day. */
  perDay: number;
  /** Finished calls in the last 8 hours. */
  recent: number;
  recentDurationSec: number;
  live: number;
  liveOverLimit: number;
  queued: number;
  scheduled: number;
}

const CALL_PROFILES: CallProfile[] = [
  // Demo's long recent calls raise the average-call-time alert while the badge stays Healthy.
  { orgId: "demo", numberIds: ["num-demo-1", "num-demo-2"], perDay: 18, recent: 14, recentDurationSec: 430, live: 2, liveOverLimit: 0, queued: 0, scheduled: 3 },
  { orgId: "1", numberIds: ["num-heart-1", "num-heart-2"], perDay: 26, recent: 20, recentDurationSec: 170, live: 3, liveOverLimit: 0, queued: 0, scheduled: 2 },
  { orgId: "2", numberIds: ["num-zen-1", "num-zen-2"], perDay: 32, recent: 26, recentDurationSec: 190, live: 8, liveOverLimit: 0, queued: 0, scheduled: 2 },
  { orgId: "3", numberIds: ["num-sky-1", "num-sky-2"], perDay: 40, recent: 30, recentDurationSec: 210, live: 10, liveOverLimit: 1, queued: 4, scheduled: 3 },
];

const FINISHED_STATUSES: CallStatus[] = [
  "Completed", "Completed", "Completed", "No answer", "Completed",
  "Completed", "Busy", "Completed", "Completed", "Failed",
];

const WORKFLOW_STAGES: Record<string, Array<{ id: string; name: string }>> = {
  "wf-intake": [
    { id: "stg-intake-1", name: "New Inquiry" },
    { id: "stg-intake-2", name: "Eligibility Check" },
    { id: "stg-intake-3", name: "Intake Scheduled" },
    { id: "stg-intake-4", name: "Completed" },
  ],
  "wf-class-followup": [
    { id: "stg-class-1", name: "Trial Booked" },
    { id: "stg-class-2", name: "Follow-up Call" },
    { id: "stg-class-3", name: "Membership Offered" },
    { id: "stg-class-4", name: "Enrolled" },
  ],
  "wf-lead-callback": [
    { id: "stg-lead-1", name: "New Lead" },
    { id: "stg-lead-2", name: "Callback Scheduled" },
    { id: "stg-lead-3", name: "Viewing Booked" },
    { id: "stg-lead-4", name: "Qualified" },
  ],
};

const DEFAULT_CALL_STAGES = [
  { id: "stg-def-1", name: "Initial Contact" },
  { id: "stg-def-2", name: "Follow-up" },
  { id: "stg-def-3", name: "Scheduled" },
  { id: "stg-def-4", name: "Completed" },
];

function seedCalls(now: number, numbers: PlatformNumber[]): PlatformCall[] {
  const calls: PlatformCall[] = [];
  const today = startOfDay(now);

  for (const profile of CALL_PROFILES) {
    const make = (key: string, i: number, rest: Partial<PlatformCall> & { status: CallStatus }): PlatformCall => {
      const num = numbers.find((n) => n.id === profile.numberIds[i % profile.numberIds.length])!;
      const direction = rest.direction ?? (i % 3 === 0 ? "Inbound" : "Outbound");
      const other = `+1 555 01${String((i * 7) % 100).padStart(2, "0")}`;
      const workflowId = num.links.find((l) => l.type === "workflow")?.id;
      const stages = (workflowId && WORKFLOW_STAGES[workflowId]) || DEFAULT_CALL_STAGES;
      const stage = stages[i % stages.length];
      return {
        id: `call-${profile.orgId}-${key}-${i}`,
        orgId: profile.orgId,
        numberId: num.id,
        from: direction === "Inbound" ? other : num.number,
        to: direction === "Inbound" ? num.number : other,
        startedAt: null,
        endedAt: null,
        overLimit: false,
        agentId: num.links.find((l) => l.type === "agent")?.id,
        workflowId,
        workflowStageId: stage.id,
        workflowStageName: stage.name,
        ...rest,
        direction,
      };
    };

    const finished = (key: string, i: number, start: number, baseSec: number) => {
      const status = FINISHED_STATUSES[i % FINISHED_STATUSES.length];
      const seconds = status === "Completed" ? baseSec + ((i * 37) % 61) - 30 : 0;
      return make(key, i, { status, startedAt: iso(start), endedAt: iso(start + seconds * 1000) });
    };

    // Past days: include a realistic busy burst around 10:00 so daily peak concurrency > 1,
    // and spread the remaining calls across 09:00 to 17:00.
    for (let day = 1; day <= 29; day++) {
      const count = profile.perDay - (day % 5);
      const burstCount = Math.min(count, Math.max(2, Math.round(profile.live * 0.6) + (day % 3)));
      for (let i = 0; i < count; i++) {
        const start =
          i < burstCount
            ? today - day * DAY + 10 * HOUR + i * 25_000
            : today - day * DAY + 9 * HOUR + Math.floor((i * 8 * HOUR) / count);
        calls.push(finished(`d${day}`, i, start, 180));
      }
    }

    // The last 8 hours. All end before now; none fall inside the 10-minute window.
    for (let i = 0; i < profile.recent; i++) {
      const start = now - 8 * HOUR + Math.floor((i * 7.5 * HOUR) / profile.recent);
      calls.push(finished("recent", i, start, profile.recentDurationSec));
    }

    for (let i = 0; i < profile.live + profile.liveOverLimit; i++) {
      const overLimit = i >= profile.live;
      calls.push(
        make("live", i, {
          status: "In progress",
          direction: overLimit || i % 3 === 0 ? "Inbound" : "Outbound",
          startedAt: iso(now - (overLimit ? 30_000 : (i % 4) * MINUTE + 45_000)),
          overLimit,
        }),
      );
    }

    for (let i = 0; i < profile.queued; i++) {
      calls.push(make("queued", i, { status: "Queued", direction: "Outbound", queuedAt: iso(now - (profile.queued - i) * MINUTE) }));
    }

    for (let i = 0; i < profile.scheduled; i++) {
      calls.push(make("scheduled", i, { status: "Scheduled", direction: "Outbound", scheduledAt: iso(now + (i + 1) * 3 * HOUR) }));
    }
  }

  return calls;
}

const ACCOUNT_SEEDS: Array<[orgId: string, integrationId: string, label: string, failEvery: number]> = [
  ["demo", "exotel", "Main Exotel account", 25],
  ["demo", "whatsapp-business", "Front desk WhatsApp", 20],
  ["demo", "whatsapp-business", "Billing WhatsApp", 4],
  ["demo", "gmail", "clinic inbox", 14],
  ["demo", "hubspot", "Patient CRM", 0],
  ["1", "twilio", "Heart Care Twilio", 40],
  ["1", "epic", "Epic production", 9],
  ["1", "outlook", "Reception mailbox", 0],
  ["1", "outlook", "Billing mailbox", 0],
  ["2", "exotel", "Studio Exotel", 25],
  ["2", "phorest", "Studio bookings", 15],
  ["2", "instagram-messenger", "Studio Instagram", 0],
  ["3", "twilio", "Sales Twilio", 30],
  ["3", "twilio", "Support Twilio", 30],
  ["3", "salesforce", "Sales CRM", 12],
  ["3", "facebook-leads", "Residential page", 18],
  ["3", "facebook-leads", "Commercial page", 0],
  // Last, so the ids of the accounts above do not change.
  ["demo", "plivo", "Backup Plivo", 0],
];

/** Number -> telephony account, by position in ACCOUNT_SEEDS. */
const NUMBER_ACCOUNTS: Record<string, string> = {
  "num-demo-1": "acct-1",
  "num-demo-2": "acct-1",
  "num-demo-3": "acct-1",
  "num-demo-4": "acct-18",
  "num-demo-5": "acct-1",
  "num-heart-1": "acct-6",
  "num-heart-2": "acct-6",
  "num-zen-1": "acct-10",
  "num-zen-2": "acct-10",
  "num-sky-1": "acct-13",
  "num-sky-2": "acct-14",
};

function seedAccounts(now: number): IntegrationAccount[] {
  return ACCOUNT_SEEDS.map(([orgId, integrationId, label, failEvery], i) => ({
    id: `acct-${i + 1}`,
    orgId,
    integrationId,
    label,
    status: failEvery > 0 && failEvery <= 5 ? "Error" : "Connected",
    connectedAt: iso(now - (60 + i) * DAY),
    lastSyncAt: iso(now - (i + 1) * 3 * MINUTE),
  }));
}

type EventShape = Pick<IntegrationEvent, "type" | "message" | "count" | "imported"> & { error?: boolean };

const shape = (type: IntegrationEventType, message: string, count?: number): EventShape => ({ type, message, count });

/** Mock activity for one integration (prototype assumption, see types.ts). */
const EVENT_MAKERS: Record<string, (i: number, failed: boolean) => EventShape> = {
  "whatsapp-business": (i, failed) => {
    if (failed) return { ...shape("message_failed", "Template message was not accepted."), error: true };
    const cycle: IntegrationEventType[] = [
      "message_sent", "message_delivered", "message_read", "message_replied", "message_sent",
      "message_delivered", "message_read", "message_sent", "message_delivered", "message_sent",
    ];
    return shape(cycle[i % cycle.length], "Appointment reminder template");
  },
  gmail: emailEvent,
  outlook: emailEvent,
  hubspot: crmEvent,
  salesforce: crmEvent,
  epic: (i, failed) => {
    if (failed) return { ...shape("sync_failed", "FHIR request was rejected."), error: true };
    return i % 3 === 2
      ? shape("session_note_pushed", "Signed session note", 1)
      : shape("appointments_synced", "Appointment sync", 4 + ((i * 5) % 9));
  },
  phorest: (i, failed) => {
    if (failed) return { ...shape("sync_failed", "Booking sync failed."), error: true };
    return i % 2 === 0
      ? shape("appointments_synced", "Appointment sync", 3 + ((i * 5) % 8))
      : shape("clients_synced", "Client sync", 2 + ((i * 3) % 5));
  },
  "facebook-leads": (i, failed) => {
    if (failed) return { ...shape("lead_failed", "Lead could not be saved."), error: true };
    if (i % 7 === 3) return shape("lead_skipped_duplicate", "Duplicate phone or email");
    return { ...shape("lead_processed", "Instant form lead"), imported: i % 6 === 2 };
  },
};

function emailEvent(i: number, failed: boolean): EventShape {
  if (failed) return { ...shape("email_bounced", "Recipient mailbox rejected the message."), error: true };
  return i % 2 === 0 ? shape("email_sent", "Appointment confirmation") : shape("email_received", "Patient enquiry");
}

function crmEvent(i: number, failed: boolean): EventShape {
  if (failed) return { ...shape("sync_failed", "Sync failed: the access token was rejected."), error: true };
  if (i % 3 === 0) return shape("records_synced", "Contact sync", 20 + ((i * 7) % 15));
  return i % 3 === 1
    ? shape("contacts_created", "New contacts", 1 + (i % 4))
    : shape("contacts_updated", "Changed contacts", 3 + ((i * 3) % 6));
}

/** Telephony activity comes from call records; catalog-only integrations have none. */
function seedEvents(now: number, accounts: IntegrationAccount[]): IntegrationEvent[] {
  const events: IntegrationEvent[] = [];
  accounts.forEach((account, a) => {
    const make = EVENT_MAKERS[account.integrationId];
    if (!make) return;
    const failEvery = ACCOUNT_SEEDS[a][3];
    // Four events a day for 30 days.
    for (let i = 0; i < 120; i++) {
      const { error, ...event } = make(i, failEvery > 0 && (i + 1) % failEvery === 0);
      events.push({
        id: `evt-${account.id}-${i}`,
        orgId: account.orgId,
        integrationId: account.integrationId,
        accountId: account.id,
        at: iso(now - i * 6 * HOUR - (a + 1) * MINUTE),
        status: error ? "Error" : "Success",
        latencyMs: 120 + ((i * 53 + a * 31) % 500),
        ...event,
      });
    }
  });
  return events;
}

export function buildSeed(now: number): PlatformSnapshot {
  const numbers = seedNumbers(now);
  const accounts = seedAccounts(now);
  const orgIds = ["demo", "1", "2", "3", "4"];
  return {
    now,
    numbers,
    calls: seedCalls(now, numbers),
    limits: Object.fromEntries(orgIds.map((id) => [id, { ...DEFAULT_LIMITS }])),
    adminLimits: Object.fromEntries(orgIds.map((id) => [id, { ...DEFAULT_LIMITS }])),
    rotation: Object.fromEntries(orgIds.map((id) => [id, { enabled: id !== "4", autoReplace: id === "demo" }])),
    defaultSettings: {
      limits: { ...DEFAULT_NUMBER_SETTINGS.limits },
      rotation: { ...DEFAULT_NUMBER_SETTINGS.rotation },
      priority: DEFAULT_NUMBER_SETTINGS.priority,
      inRotation: DEFAULT_NUMBER_SETTINGS.inRotation,
    },
    accounts,
    events: seedEvents(now, accounts),
    workflowTools: {},
  };
}
