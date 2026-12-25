/**
 * The one store both the admin console and the user side read.
 * Seed data is regenerated on each read; only user changes are saved in
 * localStorage and laid over the seed.
 */

import { useEffect, useState } from "react";
import { recordAuditLog, type AuditAction } from "../auditLogsStore";
import { buildSeed, DEFAULT_LIMITS } from "./seed";
import { orgUsage } from "./metrics";
import type {
  DefaultNumberSettings,
  NumberDirection,
  OrgLimits,
  PlatformNumber,
  PlatformSnapshot,
  RotationSettings,
} from "./types";

export const PLATFORM_STORAGE_KEY = "mantra_platform_mock_v1";
export const PLATFORM_EVENT = "mantra-platform-updated";

interface Changes {
  numbers: Record<string, PlatformNumber>;
  limits: Record<string, OrgLimits>;
  clientLimits?: Record<string, OrgLimits>;
  rotation: Record<string, RotationSettings>;
  defaultSettings?: DefaultNumberSettings;
  cancelledCallIds: string[];
  workflowTools: Record<string, string[]>;
}

const noChanges = (): Changes => ({ numbers: {}, limits: {}, clientLimits: {}, rotation: {}, cancelledCallIds: [], workflowTools: {} });

function readChanges(): Changes {
  try {
    const raw = localStorage.getItem(PLATFORM_STORAGE_KEY);
    return raw ? { ...noChanges(), ...JSON.parse(raw) } : noChanges();
  } catch {
    return noChanges();
  }
}

function writeChanges(update: (changes: Changes) => void) {
  const changes = readChanges();
  update(changes);
  localStorage.setItem(PLATFORM_STORAGE_KEY, JSON.stringify(changes));
  window.dispatchEvent(new Event(PLATFORM_EVENT));
}

/** Moves excess outbound In-progress calls to Queued so active outbound calls never exceed limits. */
function enforceCallLimits(snapshot: PlatformSnapshot) {
  const orgIds = new Set(snapshot.calls.map((c) => c.orgId));
  for (const orgId of orgIds) {
    const limit = snapshot.limits[orgId]?.concurrent;
    if (!limit) continue;
    const activeOutbound = snapshot.calls
      .filter((c) => c.orgId === orgId && c.status === "In progress" && c.direction === "Outbound")
      .sort((a, b) => Date.parse(b.startedAt || "") - Date.parse(a.startedAt || ""));
    if (activeOutbound.length > limit) {
      const excess = activeOutbound.slice(0, activeOutbound.length - limit);
      for (const call of excess) {
        call.status = "Queued";
        call.queuedAt = call.startedAt || new Date(snapshot.now).toISOString();
        call.startedAt = null;
      }
    }
  }
}

/** Sends queued calls, oldest first, while every limit still has room. */
function drainQueues(snapshot: PlatformSnapshot) {
  const queued = snapshot.calls
    .filter((c) => c.status === "Queued")
    .sort((a, b) => Date.parse(a.queuedAt!) - Date.parse(b.queuedAt!));
  for (const call of queued) {
    if (orgUsage(snapshot, call.orgId).health === "at_limit") continue;
    call.status = "In progress";
    call.startedAt = new Date(snapshot.now).toISOString();
  }
}

export function getSnapshot(now: number = Date.now()): PlatformSnapshot {
  const snapshot = buildSeed(now);
  const changes = readChanges();

  snapshot.numbers = snapshot.numbers
    .map((n) => changes.numbers[n.id] ?? n)
    .concat(Object.values(changes.numbers).filter((n) => !snapshot.numbers.some((s) => s.id === n.id)));
  Object.assign(snapshot.adminLimits, changes.limits);
  Object.assign(snapshot.limits, changes.limits);
  if (changes.clientLimits) {
    for (const [orgId, cl] of Object.entries(changes.clientLimits)) {
      const upper = snapshot.adminLimits[orgId] ?? snapshot.limits[orgId];
      snapshot.limits[orgId] = {
        concurrent: Math.min(cl.concurrent, upper.concurrent),
        per10Min: Math.min(cl.per10Min, upper.per10Min),
        per30Min: Math.min(cl.per30Min, upper.per30Min),
        perDay: Math.min(cl.perDay, upper.perDay),
        avgCallAlertSec: Math.min(cl.avgCallAlertSec, upper.avgCallAlertSec),
      };
    }
  }
  Object.assign(snapshot.rotation, changes.rotation);
  if (changes.defaultSettings) {
    snapshot.defaultSettings = changes.defaultSettings;
  }
  snapshot.workflowTools = changes.workflowTools;
  snapshot.calls = snapshot.calls.filter((c) => !changes.cancelledCallIds.includes(c.id));
  enforceCallLimits(snapshot);
  drainQueues(snapshot);
  return snapshot;
}

export function usePlatformSnapshot(): PlatformSnapshot {
  const [snapshot, setSnapshot] = useState(getSnapshot);
  useEffect(() => {
    const refresh = () => setSnapshot(getSnapshot());
    window.addEventListener(PLATFORM_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(PLATFORM_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return snapshot;
}

function audit(action: AuditAction, entityType: string, entityId: string, targetName: string, summary: string) {
  recordAuditLog({
    actorId: "usr-admin-1",
    actorName: "Alexander Vance",
    actorEmail: "alexander.v@mantra.care",
    actorRole: "SystemAdmin",
    action,
    module: entityType === "PhoneNumber" ? "Phone Numbers" : "Organizations",
    entityType,
    entityId,
    targetName,
    summary,
  });
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

const findNumber = (id: string) => getSnapshot().numbers.find((n) => n.id === id && !n.releasedAt);
const NOT_FOUND: ActionResult = { ok: false, error: "Number not found." };

function saveNumbers(...numbers: PlatformNumber[]) {
  writeChanges((changes) => {
    for (const n of numbers) changes.numbers[n.id] = n;
  });
}

const withHistory = (n: PlatformNumber, action: string, patch: Partial<PlatformNumber>): PlatformNumber => ({
  ...n,
  ...patch,
  history: [{ at: new Date().toISOString(), action, orgId: patch.orgId ?? n.orgId ?? undefined }, ...n.history],
});

/** The organization's account with the number's provider, if it has one. */
const accountFor = (orgId: string, provider: string) =>
  getSnapshot().accounts.find((a) => a.orgId === orgId && a.integrationId === provider.toLowerCase())?.id;

export function addPlatformNumber(input: {
  number: string;
  country: string;
  provider: string;
  numberSource: "default" | "custom";
  orgId?: string | null;
  label?: string;
  targetCountries?: string[];
}): ActionResult & { number?: PlatformNumber } {
  const numStr = input.number.trim();
  if (!numStr) return { ok: false, error: "Phone number is required." };
  const snapshot = getSnapshot();
  const defaults = snapshot.defaultSettings;
  const orgId = input.orgId || null;
  const id = `num-custom-${Date.now()}`;
  const created: PlatformNumber = {
    id,
    number: numStr,
    country: input.country || "United States",
    provider: input.provider || "Twilio",
    direction: "Both",
    numberSource: input.numberSource,
    label: input.label?.trim() || undefined,
    priority: defaults.priority,
    active: true,
    orgId,
    reputation: "Clean",
    inRotation: input.numberSource === "custom" ? false : Boolean(orgId && defaults.inRotation),
    targetCountries: input.targetCountries?.length ? input.targetCountries : [input.country || "United States"],
    links: [],
    releaseRequest: null,
    releasedAt: null,
    accountId: orgId ? accountFor(orgId, input.provider || "Twilio") : undefined,
    history: [{ at: new Date().toISOString(), action: orgId ? "Assigned" : "Added", orgId: orgId ?? undefined }],
  };
  writeChanges((c) => {
    c.numbers[id] = created;
    if (orgId) {
      if (!c.limits[orgId]) c.limits[orgId] = { ...defaults.limits };
      if (!c.rotation[orgId]) c.rotation[orgId] = { ...defaults.rotation };
    }
  });
  audit("created", "PhoneNumber", id, numStr, `Added ${input.numberSource} number ${numStr}`);
  return { ok: true, number: created };
}

export function assignNumber(numberId: string, orgId: string): ActionResult {
  const snapshot = getSnapshot();
  const n = snapshot.numbers.find((x) => x.id === numberId && !x.releasedAt);
  if (!n) return NOT_FOUND;
  // Links, rotation and requests belong to the previous organization.
  const accountId = accountFor(orgId, n.provider);
  const defaults = snapshot.defaultSettings;
  const changes = readChanges();
  writeChanges((c) => {
    c.numbers[n.id] = withHistory(n, "Assigned", {
      orgId,
      accountId,
      links: [],
      inRotation: defaults.inRotation,
      priority: defaults.priority,
      active: true,
      releaseRequest: null,
    });
    if (!changes.limits[orgId]) {
      c.limits[orgId] = { ...defaults.limits };
    }
    if (!changes.rotation[orgId]) {
      c.rotation[orgId] = { ...defaults.rotation };
    }
  });
  audit("assigned", "PhoneNumber", n.id, n.number, `Assigned ${n.number} to organization ${orgId}`);
  return { ok: true };
}

export function updateNumberConfig(
  numberId: string,
  patch: { priority?: number; targetCountries?: string[]; active?: boolean; label?: string; direction?: NumberDirection; numberSource?: "default" | "custom" }
): ActionResult {
  const n = findNumber(numberId);
  if (!n) return NOT_FOUND;
  saveNumbers(withHistory(n, "Updated number settings", patch));
  audit("updated", "PhoneNumber", n.id, n.number, `Updated settings for ${n.number}`);
  return { ok: true };
}

export function unassignNumber(numberId: string): ActionResult {
  const n = findNumber(numberId);
  if (!n) return NOT_FOUND;
  if (n.links.length) return { ok: false, error: linkedMessage(n) };
  saveNumbers(withHistory(n, "Unassigned", { orgId: null, inRotation: false, releaseRequest: null }));
  audit("unassigned", "PhoneNumber", n.id, n.number, `Unassigned ${n.number}`);
  return { ok: true };
}

export function setInRotation(numberId: string, inRotation: boolean): ActionResult {
  const n = findNumber(numberId);
  if (!n) return NOT_FOUND;
  saveNumbers(withHistory(n, inRotation ? "Added to rotation" : "Removed from rotation", { inRotation }));
  audit("updated", "PhoneNumber", n.id, n.number, `${inRotation ? "Added" : "Removed"} ${n.number} ${inRotation ? "to" : "from"} rotation`);
  return { ok: true };
}

/** Flags a number as spam and, when the organization asks for it, swaps in a spare. */
export function flagNumber(numberId: string): ActionResult & { replacement?: string; notice?: string } {
  const snapshot = getSnapshot();
  const n = snapshot.numbers.find((x) => x.id === numberId && !x.releasedAt);
  if (!n) return NOT_FOUND;

  const flagged = withHistory(n, "Flagged as spam", { reputation: "Flagged" });
  const settings = n.orgId ? snapshot.rotation[n.orgId] : undefined;
  const wantsReplacement = settings?.enabled && settings.autoReplace && n.inRotation;
  const spare = wantsReplacement
    ? snapshot.numbers.find((s) => !s.releasedAt && s.orgId === null && s.country === n.country && s.reputation === "Clean")
    : undefined;

  if (spare) {
    saveNumbers(
      { ...flagged, links: [] },
      withHistory(spare, "Assigned as replacement", {
        orgId: n.orgId,
        accountId: accountFor(n.orgId!, spare.provider),
        inRotation: true,
        links: n.links,
      }),
    );
  } else {
    saveNumbers(flagged);
  }
  audit("updated", "PhoneNumber", n.id, n.number, `Flagged ${n.number} as spam${spare ? `, replaced by ${spare.number}` : ""}`);
  return {
    ok: true,
    replacement: spare?.number,
    notice: wantsReplacement && !spare ? `No spare number in ${n.country}. Add one to keep the pool size.` : undefined,
  };
}

export function clearFlag(numberId: string): ActionResult {
  const n = findNumber(numberId);
  if (!n) return NOT_FOUND;
  saveNumbers(withHistory(n, "Spam flag cleared", { reputation: "Clean" }));
  audit("updated", "PhoneNumber", n.id, n.number, `Cleared spam flag on ${n.number}`);
  return { ok: true };
}

export function requestRelease(numberId: string, reason: string): ActionResult {
  const n = findNumber(numberId);
  if (!n) return NOT_FOUND;
  if (!reason.trim()) return { ok: false, error: "Enter a reason." };
  saveNumbers(
    withHistory(n, "Release requested", {
      releaseRequest: { status: "pending", reason: reason.trim(), requestedAt: new Date().toISOString() },
    }),
  );
  return { ok: true };
}

export function cancelReleaseRequest(numberId: string): ActionResult {
  const n = findNumber(numberId);
  if (!n) return NOT_FOUND;
  saveNumbers(withHistory(n, "Release request cancelled", { releaseRequest: null }));
  return { ok: true };
}

export function rejectReleaseRequest(numberId: string, decisionReason: string): ActionResult {
  const n = findNumber(numberId);
  if (!n?.releaseRequest) return NOT_FOUND;
  if (!decisionReason.trim()) return { ok: false, error: "Enter a reason." };
  saveNumbers(
    withHistory(n, "Release request rejected", {
      releaseRequest: { ...n.releaseRequest, status: "rejected", decisionReason: decisionReason.trim() },
    }),
  );
  audit("updated", "PhoneNumber", n.id, n.number, `Rejected release request for ${n.number}`);
  return { ok: true };
}

export interface ReleaseBlocker {
  code: "REL-1" | "REL-2" | "REL-3" | "REL-4";
  message: string;
}

function linkedMessage(n: PlatformNumber) {
  return `This number is used by ${n.links.map((l) => l.name).join(", ")}. Remove it from them before releasing.`;
}

/** Everything that can be checked before asking for confirmation, all at once. */
export function releaseBlockers(numberId: string, snapshot: PlatformSnapshot = getSnapshot()): ReleaseBlocker[] {
  const n = snapshot.numbers.find((x) => x.id === numberId);
  if (!n) return [];
  const calls = snapshot.calls.filter((c) => c.numberId === numberId);
  const active = calls.filter((c) => c.status === "In progress").length;
  const waiting = calls.filter((c) => c.status === "Scheduled" || c.status === "Queued").length;

  const blockers: ReleaseBlocker[] = [];
  if (n.links.length) blockers.push({ code: "REL-1", message: linkedMessage(n) });
  if (active) blockers.push({ code: "REL-2", message: `${active} call(s) are active on this number. Try again when they end.` });
  if (waiting) blockers.push({ code: "REL-3", message: `${waiting} scheduled or queued call(s) use this number. Cancel or move them first.` });
  return blockers;
}

/** Admin only: the caller is responsible for showing this action to admins alone. */
export function releaseNumber(numberId: string): { ok: boolean; blockers: ReleaseBlocker[] } {
  const n = findNumber(numberId);
  if (!n) return { ok: false, blockers: [] };
  const blockers = releaseBlockers(numberId);
  if (blockers.length) return { ok: false, blockers };
  if (n.simulateReleaseFailure) {
    return {
      ok: false,
      blockers: [{ code: "REL-4", message: `${n.provider} did not confirm the release. The number is still assigned and billing continues.` }],
    };
  }
  saveNumbers(
    withHistory(n, "Released", {
      orgId: null,
      inRotation: false,
      releaseRequest: null,
      releasedAt: new Date().toISOString(),
    }),
  );
  audit("deleted", "PhoneNumber", n.id, n.number, `Released ${n.number} back to ${n.provider}`);
  return { ok: true, blockers: [] };
}

export function setLimits(orgId: string, limits: OrgLimits): ActionResult {
  if (Object.values(limits).some((v) => !Number.isInteger(v) || v < 1)) {
    return { ok: false, error: "Enter whole numbers of 1 or more." };
  }
  writeChanges((changes) => {
    changes.limits[orgId] = { ...limits };
  });
  audit("updated", "OrgLimits", orgId, orgId, `Updated call limits for organization ${orgId}`);
  return { ok: true };
}

export function setClientLimits(orgId: string, limits: OrgLimits): ActionResult {
  if (Object.values(limits).some((v) => !Number.isInteger(v) || v < 1)) {
    return { ok: false, error: "Enter whole numbers of 1 or more." };
  }
  const snap = getSnapshot();
  const upper = snap.adminLimits[orgId] ?? DEFAULT_LIMITS;
  if (
    limits.concurrent > upper.concurrent ||
    limits.per10Min > upper.per10Min ||
    limits.per30Min > upper.per30Min ||
    limits.perDay > upper.perDay ||
    limits.avgCallAlertSec > upper.avgCallAlertSec
  ) {
    return {
      ok: false,
      error: `Limits cannot exceed organization upper limit (${upper.concurrent} concurrent, ${upper.per10Min}/10m, ${upper.per30Min}/30m, ${upper.perDay}/day).`,
    };
  }
  writeChanges((changes) => {
    changes.clientLimits = { ...(changes.clientLimits || {}), [orgId]: { ...limits } };
  });
  audit("updated", "OrgLimits", orgId, orgId, `Updated client call limits for organization ${orgId}`);
  return { ok: true };
}

export const resetLimits = (orgId: string) => setLimits(orgId, DEFAULT_LIMITS);

export function setRotation(orgId: string, settings: RotationSettings): ActionResult {
  writeChanges((changes) => {
    changes.rotation[orgId] = { ...settings };
  });
  audit("updated", "RotationSettings", orgId, orgId, `Updated number rotation for organization ${orgId}`);
  return { ok: true };
}

export function setDefaultSettings(settings: DefaultNumberSettings): ActionResult {
  if (Object.values(settings.limits).some((v) => !Number.isInteger(v) || v < 1)) {
    return { ok: false, error: "Enter whole numbers of 1 or more." };
  }
  writeChanges((changes) => {
    changes.defaultSettings = {
      limits: { ...settings.limits },
      rotation: { ...settings.rotation },
      priority: Math.max(0, Math.floor(settings.priority)),
      inRotation: settings.inRotation,
    };
  });
  audit("updated", "RotationSettings", "default", "Default New Number Settings", "Updated default settings applied to newly assigned numbers");
  return { ok: true };
}

export function cancelCall(callId: string): ActionResult {
  writeChanges((changes) => {
    changes.cancelledCallIds.push(callId);
  });
  return { ok: true };
}

export function setWorkflowTool(workflowId: string, toolId: string, enabled: boolean): ActionResult {
  writeChanges((changes) => {
    const others = (changes.workflowTools[workflowId] ?? []).filter((id) => id !== toolId);
    changes.workflowTools[workflowId] = enabled ? [...others, toolId] : others;
  });
  return { ok: true };
}
