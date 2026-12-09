/**
 * Integration requests: client create / list-mine and admin list / get / update.
 * The app has no backend, so these "endpoints" are store functions over localStorage with the same
 * validation and org-isolation rules a server must enforce. Swap the storage layer for an API later.
 */

export type RequestStatus = "new" | "in_review" | "planned" | "live" | "declined";
export const REQUEST_STATUSES: RequestStatus[] = ["new", "in_review", "planned", "live", "declined"];
export const STATUS_LABEL: Record<RequestStatus, string> = {
  new: "New",
  in_review: "In review",
  planned: "Planned",
  live: "Live",
  declined: "Declined",
};

export interface RequestResource {
  type: "link" | "file";
  url: string;
  name: string;
}

export interface StatusHistoryEntry {
  status: RequestStatus;
  at: string;
  by: string;
}

export interface IntegrationRequest {
  id: string;
  orgId: string;
  orgName?: string;
  requestedBy: { userId: string; name: string; email: string };
  subject: string;
  integrationName: string;
  reason: string;
  resources: RequestResource[];
  status: RequestStatus;
  adminNote?: string; // public reply visible to the client
  internalNote?: string; // admin-only
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
  statusHistory: StatusHistoryEntry[];
}

export const INTEGRATION_REQUESTS_KEY = "mantra_integration_requests_v1";
export const INTEGRATION_REQUESTS_EVENT = "mantra_integration_requests_changed";

export interface CreateRequestInput {
  subject: string;
  integrationName: string;
  reason: string;
  links?: string[];
  files?: Array<{ name: string; url: string; size?: number; type?: string }>;
}

export const LIMITS = { subject: 120, reasonMin: 20, reasonMax: 1000, links: 5, files: 3, fileBytes: 10 * 1024 * 1024 };
const FILE_TYPES = ["application/pdf", "image/png", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

export function isValidUrl(v: string): boolean {
  try {
    const u = new URL(v.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/** Returns field → error message. Empty object = valid. */
export function validateRequestInput(input: CreateRequestInput): Record<string, string> {
  const e: Record<string, string> = {};
  const subject = (input.subject || "").trim();
  const name = (input.integrationName || "").trim();
  const reason = (input.reason || "").trim();
  if (!subject) e.subject = "Subject is required.";
  else if (subject.length > LIMITS.subject) e.subject = `Subject must be ${LIMITS.subject} characters or fewer.`;
  if (!name) e.integrationName = "Integration name is required.";
  if (reason.length < LIMITS.reasonMin) e.reason = `Please tell us a bit more (at least ${LIMITS.reasonMin} characters).`;
  else if (reason.length > LIMITS.reasonMax) e.reason = `Keep it under ${LIMITS.reasonMax} characters.`;
  const links = (input.links || []).map((l) => l.trim()).filter(Boolean);
  if (links.length > LIMITS.links) e.links = `Up to ${LIMITS.links} links.`;
  else if (links.some((l) => !isValidUrl(l))) e.links = "Enter valid http(s) links.";
  const files = input.files || [];
  if (files.length > LIMITS.files) e.files = `Up to ${LIMITS.files} files.`;
  else if (files.some((f) => (f.size || 0) > LIMITS.fileBytes)) e.files = "Each file must be 10 MB or smaller.";
  else if (files.some((f) => f.type && !FILE_TYPES.includes(f.type))) e.files = "Only PDF, PNG or DOC files are allowed.";
  return e;
}

function readAll(): IntegrationRequest[] {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(INTEGRATION_REQUESTS_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(list: IntegrationRequest[]) {
  try {
    localStorage.setItem(INTEGRATION_REQUESTS_KEY, JSON.stringify(list));
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(INTEGRATION_REQUESTS_EVENT));
  } catch {}
}

export interface RequestActor {
  userId: string;
  name: string;
  email: string;
  orgId: string;
  orgName?: string;
}

/** POST /integration-requests */
export function createIntegrationRequest(actor: RequestActor, input: CreateRequestInput): IntegrationRequest {
  if (!actor?.orgId) throw new Error("Not authorised.");
  const errors = validateRequestInput(input);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  const now = new Date().toISOString();
  const req: IntegrationRequest = {
    id: `ireq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    orgId: actor.orgId,
    orgName: actor.orgName,
    requestedBy: { userId: actor.userId, name: actor.name, email: actor.email },
    subject: input.subject.trim(),
    integrationName: input.integrationName.trim(),
    reason: input.reason.trim(),
    resources: [
      ...(input.links || []).map((l) => l.trim()).filter(Boolean).map((url) => ({ type: "link" as const, url, name: url })),
      ...(input.files || []).map((f) => ({ type: "file" as const, url: f.url, name: f.name })),
    ],
    status: "new",
    createdAt: now,
    updatedAt: now,
    statusHistory: [{ status: "new", at: now, by: actor.name }],
  };
  writeAll([req, ...readAll()]);
  return req;
}

/** GET /integration-requests/mine — only the caller's org; internal notes are stripped. */
export function listMyIntegrationRequests(orgId: string): Array<Omit<IntegrationRequest, "internalNote" | "assignedTo">> {
  if (!orgId) return [];
  return readAll()
    .filter((r) => r.orgId === orgId)
    .map(({ internalNote: _i, assignedTo: _a, ...rest }) => rest);
}

export interface AdminListQuery {
  search?: string;
  status?: RequestStatus | "all";
  sort?: "newest" | "oldest";
  page?: number;
  pageSize?: number;
}

/** GET /admin/integration-requests */
export function adminListIntegrationRequests(q: AdminListQuery = {}): { items: IntegrationRequest[]; total: number; page: number; pageSize: number } {
  const search = (q.search || "").trim().toLowerCase();
  let items = readAll().filter((r) => {
    if (q.status && q.status !== "all" && r.status !== q.status) return false;
    if (!search) return true;
    return `${r.subject} ${r.integrationName} ${r.orgName || ""} ${r.orgId}`.toLowerCase().includes(search);
  });
  const dir = q.sort === "oldest" ? 1 : -1;
  items.sort((a, b) => dir * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));
  const pageSize = Math.max(1, q.pageSize || 10);
  const page = Math.max(1, q.page || 1);
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize };
}

/** GET /admin/integration-requests/:id */
export function adminGetIntegrationRequest(id: string): IntegrationRequest | undefined {
  return readAll().find((r) => r.id === id);
}

export function countNewIntegrationRequests(): number {
  return readAll().filter((r) => r.status === "new").length;
}

/** Same integration requested by other orgs (case-insensitive trimmed name match). */
export function countOrgsRequestingIntegration(integrationName: string): number {
  const key = integrationName.trim().toLowerCase();
  return new Set(readAll().filter((r) => r.integrationName.trim().toLowerCase() === key).map((r) => r.orgId)).size;
}

export interface AdminUpdateInput {
  status?: RequestStatus;
  assignedTo?: string;
  adminNote?: string;
  internalNote?: string;
}

/** PATCH /admin/integration-requests/:id. Returns the updated record and whether the client should be notified. */
export function adminUpdateIntegrationRequest(
  id: string,
  patch: AdminUpdateInput,
  adminName: string
): { request: IntegrationRequest; notifyClient: boolean } {
  if (patch.status && !REQUEST_STATUSES.includes(patch.status)) throw new Error("Invalid status.");
  const all = readAll();
  const idx = all.findIndex((r) => r.id === id);
  if (idx < 0) throw new Error("Request not found.");
  const prev = all[idx];
  const now = new Date().toISOString();
  const statusChanged = patch.status !== undefined && patch.status !== prev.status;
  const replyChanged = patch.adminNote !== undefined && patch.adminNote.trim() !== (prev.adminNote || "").trim();
  const next: IntegrationRequest = {
    ...prev,
    status: patch.status ?? prev.status,
    assignedTo: patch.assignedTo ?? prev.assignedTo,
    adminNote: patch.adminNote !== undefined ? patch.adminNote.trim() : prev.adminNote,
    internalNote: patch.internalNote !== undefined ? patch.internalNote : prev.internalNote,
    updatedAt: now,
    statusHistory: statusChanged ? [...prev.statusHistory, { status: patch.status!, at: now, by: adminName }] : prev.statusHistory,
  };
  all[idx] = next;
  writeAll(all);
  return { request: next, notifyClient: statusChanged || replyChanged };
}
