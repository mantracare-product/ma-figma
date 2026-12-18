/**
 * Video Meetings integration store (mock backend).
 *
 * - Providers are data-driven: adding Whereby / Jitsi etc. is one entry in VIDEO_PROVIDERS.
 * - Each provider can have multiple connected accounts, persisted in localStorage.
 * - The appointment drawer and the portal read accounts + generate links from here.
 *
 * API shapes are kept realistic so a real backend can replace the functions below
 * (`connectAccount` -> OAuth redirect, `testConnection` -> provider ping,
 * `generateMeetingLink` -> provider "create meeting" call).
 */
import { useEffect, useState } from "react";
import { generateId } from "./ids";

export type VideoProviderId = string;
export type VideoAccountStatus = "connected" | "expired" | "error";

export interface VideoProviderField {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  help?: string;
}

export interface VideoProviderConfig {
  id: VideoProviderId;
  name: string;
  description: string;
  rating: string;
  /** Brand colour + letter for the logo badge */
  color: string;
  letter: string;
  auth: "oauth" | "link";
  /** Provider specific fields collected when adding an account */
  accountFields: VideoProviderField[];
  features: { title: string; description: string }[];
  scopes: { scope: string; reason: string }[];
  billing: {
    plan: string;
    requirement: string;
    billedByMantra: boolean;
    monthlyLimit: number;
    pricingUrl: string;
    notes: string;
  };
  defaultSettings: VideoProviderSettings;
  /** Mock meeting-link generator. A real backend calls the provider API instead. */
  buildLink: (seed: string, account?: VideoAccount) => string;
}

export interface VideoProviderSettings {
  /** Roles allowed to connect/disconnect accounts and edit these settings */
  adminRoles: string[];
  /** Roles allowed to pick this channel when booking */
  usableByRoles: string[];
  waitingRoom: boolean;
  autoRecord: boolean;
  joinBeforeHost: boolean;
  linkExpiryDays: number;
}

export interface VideoAccount {
  id: string;
  providerId: VideoProviderId;
  displayName: string;
  email: string;
  /** Workspace / tenant / account id (provider specific) */
  workspace?: string;
  status: VideoAccountStatus;
  isDefault: boolean;
  connectedAt: string;
  lastSyncedAt: string;
  fields?: Record<string, string>;
}

const rnd = (n: number, alphabet = "abcdefghijklmnopqrstuvwxyz") =>
  Array.from({ length: n }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");

/** Stable-ish pseudo random from a seed so regenerate=new seed gives a new link. */
function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return Math.abs(h);
}

const DEFAULT_SETTINGS: VideoProviderSettings = {
  adminRoles: ["SystemAdmin", "Admin"],
  usableByRoles: ["SystemAdmin", "Admin", "Manager", "Agent", "Reception", "Specialist"],
  waitingRoom: true,
  autoRecord: false,
  joinBeforeHost: false,
  linkExpiryDays: 30,
};

export const VIDEO_PROVIDERS: VideoProviderConfig[] = [
  {
    id: "zoom",
    name: "Zoom",
    description: "Create Zoom meeting links automatically for every online session.",
    rating: "4.8",
    color: "#2D8CFF",
    letter: "Z",
    auth: "oauth",
    accountFields: [
      { key: "zoomAccountId", label: "Zoom account ID", placeholder: "e.g. aBcD1234EfGh", help: "Found in Zoom Marketplace > your app > App credentials." },
      { key: "zoomUser", label: "Zoom user (host)", placeholder: "host@yourcompany.com" },
    ],
    features: [
      { title: "Auto-create meeting links", description: "A unique Zoom link is generated when an online appointment is booked." },
      { title: "Waiting room", description: "Clients wait in a lobby until the host admits them." },
      { title: "Cloud recording", description: "Optionally record sessions to your Zoom cloud." },
      { title: "Reminders with join link", description: "The join link is included in every reminder and in the client portal." },
    ],
    scopes: [
      { scope: "meeting:write", reason: "Create and update meetings for booked sessions" },
      { scope: "meeting:read", reason: "Show meeting status and join details" },
      { scope: "user:read", reason: "Identify the host account" },
    ],
    billing: {
      plan: "Zoom Pro or higher",
      requirement: "Meetings longer than 40 minutes and cloud recording need a paid Zoom licence on the host account.",
      billedByMantra: false,
      monthlyLimit: 500,
      pricingUrl: "https://zoom.us/pricing",
      notes: "Zoom licences are billed directly by Zoom. Mantra Assist does not add a markup.",
    },
    defaultSettings: { ...DEFAULT_SETTINGS },
    buildLink: (seed) => {
      const h = hashSeed(seed);
      const id = String(80000000000 + (h % 19999999999));
      return `https://zoom.us/j/${id}?pwd=${rnd(8, "abcdefghjkmnpqrstuvwxyz23456789")}${(h % 1000).toString(36)}`;
    },
  },
  {
    id: "google-meet",
    name: "Google Meet",
    description: "Generate Google Meet links through your Google Workspace account.",
    rating: "4.7",
    color: "#00897B",
    letter: "M",
    auth: "oauth",
    accountFields: [
      { key: "workspaceDomain", label: "Google Workspace domain", placeholder: "yourcompany.com" },
    ],
    features: [
      { title: "Auto-create meeting links", description: "A Meet link is attached to the appointment on booking." },
      { title: "Calendar invite", description: "Sessions land on the host's Google Calendar with the Meet link." },
      { title: "Host controls", description: "Quick access and host management are applied from the default settings." },
      { title: "Reminders with join link", description: "The join link is included in reminders and the client portal." },
    ],
    scopes: [
      { scope: "calendar.events", reason: "Create calendar events that carry the Meet link" },
      { scope: "userinfo.email", reason: "Identify the connected Google account" },
    ],
    billing: {
      plan: "Google Workspace Business Starter or higher",
      requirement: "Meet links created through the Calendar API need a Workspace account. Personal Gmail accounts have 60 minute limits.",
      billedByMantra: false,
      monthlyLimit: 1000,
      pricingUrl: "https://workspace.google.com/pricing",
      notes: "Billed by Google. Mantra Assist does not add a markup.",
    },
    defaultSettings: { ...DEFAULT_SETTINGS, waitingRoom: true },
    buildLink: (seed) => {
      const h = hashSeed(seed);
      const part = (n: number, o: number) =>
        Array.from({ length: n }, (_, i) => "abcdefghijklmnopqrstuvwxyz"[(h >> ((i + o) * 3)) % 26]).join("");
      return `https://meet.google.com/${part(3, 0)}-${part(4, 3)}-${part(3, 7)}`;
    },
  },
  {
    id: "microsoft-teams",
    name: "Microsoft Teams",
    description: "Schedule Teams meetings using your Microsoft 365 tenant.",
    rating: "4.5",
    color: "#5B5FC7",
    letter: "T",
    auth: "oauth",
    accountFields: [
      { key: "tenantId", label: "Microsoft tenant ID", placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx", required: true },
    ],
    features: [
      { title: "Auto-create meeting links", description: "A Teams meeting is created in the host's Outlook calendar." },
      { title: "Lobby control", description: "Choose who bypasses the lobby from default settings." },
      { title: "Recording", description: "Optionally record to the host's OneDrive." },
      { title: "Reminders with join link", description: "The join link is included in reminders and the client portal." },
    ],
    scopes: [
      { scope: "OnlineMeetings.ReadWrite", reason: "Create online meetings" },
      { scope: "Calendars.ReadWrite", reason: "Add the session to the host's calendar" },
      { scope: "User.Read", reason: "Identify the connected user" },
    ],
    billing: {
      plan: "Microsoft 365 Business Basic or higher",
      requirement: "Meetings with external guests need a licensed Teams user as host. Recording needs Business Standard or higher.",
      billedByMantra: false,
      monthlyLimit: 800,
      pricingUrl: "https://www.microsoft.com/microsoft-teams/compare-microsoft-teams-options",
      notes: "Billed by Microsoft. Mantra Assist does not add a markup.",
    },
    defaultSettings: { ...DEFAULT_SETTINGS },
    buildLink: (seed) => {
      const h = hashSeed(seed);
      return `https://teams.microsoft.com/l/meetup-join/19%3ameeting_${h.toString(36)}${rnd(14)}%40thread.v2/0`;
    },
  },
  {
    id: "webex",
    name: "Webex",
    description: "Create Webex meetings for online sessions with Cisco Webex.",
    rating: "4.3",
    color: "#00A0D1",
    letter: "W",
    auth: "oauth",
    accountFields: [
      { key: "site", label: "Webex site", placeholder: "yourcompany.webex.com" },
    ],
    features: [
      { title: "Auto-create meeting links", description: "A Webex meeting link is generated on booking." },
      { title: "Lobby", description: "Hold clients in the lobby until the host arrives." },
      { title: "Recording", description: "Optionally record to the Webex cloud." },
      { title: "Reminders with join link", description: "The join link is included in reminders and the client portal." },
    ],
    scopes: [
      { scope: "meeting:schedules_write", reason: "Create meetings" },
      { scope: "meeting:schedules_read", reason: "Show meeting details" },
    ],
    billing: {
      plan: "Webex Meet or higher",
      requirement: "Free plans cap meetings at 40 minutes with 100 participants.",
      billedByMantra: false,
      monthlyLimit: 400,
      pricingUrl: "https://www.webex.com/pricing/index.html",
      notes: "Billed by Cisco. Mantra Assist does not add a markup.",
    },
    defaultSettings: { ...DEFAULT_SETTINGS },
    buildLink: (seed) => {
      const h = hashSeed(seed);
      return `https://meet.webex.com/meet/pr${String(1000000000 + (h % 8999999999))}`;
    },
  },
  {
    id: "custom-link",
    name: "Custom meeting link",
    description: "Use your own static or templated meeting URL (Whereby, Jitsi, any room link).",
    rating: "",
    color: "#475569",
    letter: "L",
    auth: "link",
    accountFields: [
      {
        key: "urlTemplate",
        label: "Meeting URL or template",
        placeholder: "https://meet.jit.si/{{appointmentId}}",
        required: true,
        help: "Use {{appointmentId}}, {{clientName}} or {{date}} to make each link unique, or paste a static room URL.",
      },
    ],
    features: [
      { title: "Bring any provider", description: "Paste a room link or a template and we attach it to the session." },
      { title: "Templated links", description: "Placeholders such as {{appointmentId}} make each link unique." },
      { title: "Reminders with join link", description: "The join link is included in reminders and the client portal." },
    ],
    scopes: [{ scope: "none", reason: "No permissions are requested. Nothing is created on the provider side." }],
    billing: {
      plan: "Any",
      requirement: "No licence needed from Mantra Assist. Your meeting provider's own plan applies.",
      billedByMantra: false,
      monthlyLimit: 0,
      pricingUrl: "",
      notes: "Links are not created through an API, so waiting room and recording must be configured on the provider.",
    },
    defaultSettings: { ...DEFAULT_SETTINGS, waitingRoom: false },
    buildLink: (seed, account) => {
      const tpl = account?.fields?.urlTemplate || "https://meet.jit.si/{{appointmentId}}";
      return tpl
        .replace(/\{\{\s*appointmentId\s*\}\}/g, `mantra-${hashSeed(seed).toString(36)}`)
        .replace(/\{\{\s*clientName\s*\}\}/g, "client")
        .replace(/\{\{\s*date\s*\}\}/g, new Date().toISOString().slice(0, 10));
    },
  },
];

export const VIDEO_PROVIDER_IDS = new Set(VIDEO_PROVIDERS.map((p) => p.id));
export const getVideoProvider = (id: string) => VIDEO_PROVIDERS.find((p) => p.id === id);
export const isVideoProviderId = (id: string) => VIDEO_PROVIDER_IDS.has(id);

// ---------------------------------------------------------------- persistence

const ACCOUNTS_KEY = "mantra_video_accounts_v1";
const SETTINGS_KEY = "mantra_video_settings_v1";
const USAGE_KEY = "mantra_video_usage_v1";
export const VIDEO_MEETINGS_EVENT = "mantra:video_meetings_updated";

const nowIso = () => new Date().toISOString();

function seedAccounts(): VideoAccount[] {
  const t = nowIso();
  return [
    {
      id: "vacc_seed_zoom",
      providerId: "zoom",
      displayName: "Clinic Zoom (Main)",
      email: "front-desk@mantra.care",
      workspace: "aBcD1234EfGh",
      status: "connected",
      isDefault: true,
      connectedAt: t,
      lastSyncedAt: t,
      fields: { zoomAccountId: "aBcD1234EfGh", zoomUser: "front-desk@mantra.care" },
    },
    {
      id: "vacc_seed_meet",
      providerId: "google-meet",
      displayName: "Google Workspace",
      email: "admin@mantra.care",
      workspace: "mantra.care",
      status: "connected",
      isDefault: true,
      connectedAt: t,
      lastSyncedAt: t,
      fields: { workspaceDomain: "mantra.care" },
    },
  ];
}

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function emit() {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(VIDEO_MEETINGS_EVENT));
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full / unavailable: the prototype keeps working in-memory only
  }
}

export function getVideoAccounts(providerId?: VideoProviderId): VideoAccount[] {
  let all = read<VideoAccount[] | null>(ACCOUNTS_KEY, null);
  if (!all) {
    all = seedAccounts();
    write(ACCOUNTS_KEY, all);
  }
  return providerId ? all.filter((a) => a.providerId === providerId) : all;
}

function saveAccounts(all: VideoAccount[]) {
  write(ACCOUNTS_KEY, all);
  emit();
  // legacy event the integrations page already listens to
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("mantra:integration_updated"));
}

/** Provider counts as Connected when at least one account is connected. */
export function getConnectedAccounts(providerId: VideoProviderId): VideoAccount[] {
  return getVideoAccounts(providerId).filter((a) => a.status === "connected");
}
export const isVideoProviderConnected = (providerId: VideoProviderId) =>
  getConnectedAccounts(providerId).length > 0;

/** Providers that currently have at least one connected account (used by the appointment drawer). */
export function getConnectedVideoProviders(): VideoProviderConfig[] {
  return VIDEO_PROVIDERS.filter((p) => isVideoProviderConnected(p.id));
}

export function getDefaultAccount(providerId: VideoProviderId): VideoAccount | undefined {
  const connected = getConnectedAccounts(providerId);
  return connected.find((a) => a.isDefault) ?? connected[0];
}

export interface NewAccountInput {
  displayName?: string;
  email: string;
  workspace?: string;
  fields?: Record<string, string>;
}

/** Mock OAuth: resolves after a short delay. Fails if required provider fields are missing. */
export async function connectAccount(providerId: VideoProviderId, input: NewAccountInput): Promise<VideoAccount> {
  const provider = getVideoProvider(providerId);
  if (!provider) throw new Error("Unknown provider");
  await new Promise((r) => setTimeout(r, 900));
  for (const f of provider.accountFields) {
    if (f.required && !input.fields?.[f.key]?.trim()) throw new Error(`${f.label} is required`);
  }
  if (provider.auth === "oauth" && !/^\S+@\S+\.\S+$/.test(input.email)) {
    throw new Error("Enter a valid account email");
  }
  const all = getVideoAccounts();
  const existing = all.filter((a) => a.providerId === providerId);
  const t = nowIso();
  const acc: VideoAccount = {
    id: generateId("vacc"),
    providerId,
    displayName: input.displayName?.trim() || `${provider.name} (${input.email || "link"})`,
    email: input.email,
    workspace: input.workspace || input.fields?.[provider.accountFields[0]?.key ?? ""] || undefined,
    status: "connected",
    isDefault: existing.filter((a) => a.status === "connected").length === 0,
    connectedAt: t,
    lastSyncedAt: t,
    fields: input.fields,
  };
  saveAccounts([...all, acc]);
  return acc;
}

export function setDefaultAccount(accountId: string) {
  const all = getVideoAccounts();
  const target = all.find((a) => a.id === accountId);
  if (!target) return;
  saveAccounts(all.map((a) => (a.providerId === target.providerId ? { ...a, isDefault: a.id === accountId } : a)));
}

export function renameAccount(accountId: string, displayName: string) {
  const name = displayName.trim();
  if (!name) return;
  saveAccounts(getVideoAccounts().map((a) => (a.id === accountId ? { ...a, displayName: name } : a)));
}

export function removeAccount(accountId: string) {
  const all = getVideoAccounts();
  const target = all.find((a) => a.id === accountId);
  let next = all.filter((a) => a.id !== accountId);
  if (target?.isDefault) {
    const nextDefault = next.find((a) => a.providerId === target.providerId && a.status === "connected");
    if (nextDefault) next = next.map((a) => (a.id === nextDefault.id ? { ...a, isDefault: true } : a));
  }
  saveAccounts(next);
}

export function removeAllAccounts(providerId: VideoProviderId) {
  saveAccounts(getVideoAccounts().filter((a) => a.providerId !== providerId));
}

export async function reconnectAccount(accountId: string) {
  await new Promise((r) => setTimeout(r, 800));
  const t = nowIso();
  saveAccounts(getVideoAccounts().map((a) => (a.id === accountId ? { ...a, status: "connected", lastSyncedAt: t } : a)));
}

/** Test connection: expired accounts fail, everything else succeeds. */
export async function testConnection(accountId: string): Promise<{ ok: boolean; message: string }> {
  await new Promise((r) => setTimeout(r, 700));
  const acc = getVideoAccounts().find((a) => a.id === accountId);
  if (!acc) return { ok: false, message: "Account not found" };
  if (acc.status !== "connected") return { ok: false, message: "Authorization expired. Reconnect this account." };
  saveAccounts(getVideoAccounts().map((a) => (a.id === accountId ? { ...a, lastSyncedAt: nowIso() } : a)));
  return { ok: true, message: "Connection verified" };
}

// ------------------------------------------------------------------- settings

export function getProviderSettings(providerId: VideoProviderId): VideoProviderSettings {
  const stored = read<Record<string, VideoProviderSettings>>(SETTINGS_KEY, {});
  const provider = getVideoProvider(providerId);
  return { ...(provider?.defaultSettings ?? DEFAULT_SETTINGS), ...(stored[providerId] ?? {}) };
}

export function saveProviderSettings(providerId: VideoProviderId, settings: VideoProviderSettings) {
  const stored = read<Record<string, VideoProviderSettings>>(SETTINGS_KEY, {});
  write(SETTINGS_KEY, { ...stored, [providerId]: settings });
  emit();
}

export function isVideoAdmin(role: string | undefined | null): boolean {
  return role === "SystemAdmin" || role === "Admin";
}

// --------------------------------------------------------------------- usage

function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function getMonthlyUsage(providerId: VideoProviderId): number {
  const usage = read<Record<string, Record<string, number>>>(USAGE_KEY, {});
  // Realistic placeholder base so the Billing tab is not empty on a fresh prototype.
  const base = providerId === "zoom" ? 48 : providerId === "google-meet" ? 31 : 0;
  return base + (usage[monthKey()]?.[providerId] ?? 0);
}

function bumpUsage(providerId: VideoProviderId) {
  const usage = read<Record<string, Record<string, number>>>(USAGE_KEY, {});
  const mk = monthKey();
  usage[mk] = { ...(usage[mk] ?? {}), [providerId]: (usage[mk]?.[providerId] ?? 0) + 1 };
  write(USAGE_KEY, usage);
}

/** Count a meeting that was created from a previewed link (preview generation does not count). */
export function recordMeetingCreated(providerId: VideoProviderId) {
  bumpUsage(providerId);
}

// -------------------------------------------------------------- link creation

export interface GeneratedMeetingLink {
  providerId: VideoProviderId;
  accountId: string;
  url: string;
  generatedAt: string;
}

/**
 * Generates a meeting link for a provider account.
 * Prototype: deterministic mock per seed. Production: call the provider API with the account's token.
 */
export function generateMeetingLink(
  providerId: VideoProviderId,
  accountId: string,
  seed: string = generateId("seed"),
  opts: { countUsage?: boolean } = { countUsage: true }
): GeneratedMeetingLink | null {
  const provider = getVideoProvider(providerId);
  const account = getVideoAccounts().find((a) => a.id === accountId);
  if (!provider || !account) return null;
  if (opts.countUsage !== false) bumpUsage(providerId);
  return {
    providerId,
    accountId,
    url: provider.buildLink(seed, account),
    generatedAt: nowIso(),
  };
}

/** Resolves the org default channel + default account (used by the portal booking flow). */
export function resolveDefaultChannel(): { providerId: VideoProviderId; accountId: string } | null {
  for (const p of getConnectedVideoProviders()) {
    const acc = getDefaultAccount(p.id);
    if (acc) return { providerId: p.id, accountId: acc.id };
  }
  return null;
}

// ---------------------------------------------------------------------- hook

export function useVideoMeetings() {
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const bump = () => setRev((r) => r + 1);
    window.addEventListener(VIDEO_MEETINGS_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener(VIDEO_MEETINGS_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);
  return {
    rev,
    accounts: getVideoAccounts(),
    connectedProviders: getConnectedVideoProviders(),
    accountsFor: (providerId: VideoProviderId) => getVideoAccounts(providerId),
  };
}
