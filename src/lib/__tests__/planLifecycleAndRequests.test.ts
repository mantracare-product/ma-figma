import { describe, it, expect, beforeEach } from "vitest";
import {
  addMonths,
  cancelLifecycle,
  canCancel,
  canPause,
  decideLifecycleDue,
  getLifecycleStatus,
  markProcessed,
  pauseLifecycle,
  reactivateLifecycle,
  resumeLifecycle,
  shouldSendResumeReminder,
  isWorkspaceReadOnly,
} from "../planLifecycle";

const store: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (k: string) => (k in store ? store[k] : null),
  setItem: (k: string, v: string) => void (store[k] = v),
  removeItem: (k: string) => void delete store[k],
};

import {
  adminListIntegrationRequests,
  adminUpdateIntegrationRequest,
  countOrgsRequestingIntegration,
  createIntegrationRequest,
  listMyIntegrationRequests,
  validateRequestInput,
  type RequestActor,
} from "../integrationRequestsStore";

const DAY = 86400000;
const t0 = Date.parse("2026-01-31T00:00:00Z");

describe("plan pause / cancel transitions", () => {
  it("pause sets resume date, status and read-only", () => {
    const lc = pauseLifecycle(undefined, 1, t0);
    expect(lc.pause!.pauseMonths).toBe(1);
    expect(lc.pause!.resumeAt.slice(0, 10)).toBe("2026-02-28"); // clamped
    expect(getLifecycleStatus({ status: "Paused", lifecycle: lc })).toBe("paused");
    expect(isWorkspaceReadOnly({ lifecycle: lc })).toBe(true);
  });
  it("cannot pause twice or pause while cancelling; cannot cancel while paused", () => {
    const paused = pauseLifecycle(undefined, 2, t0);
    expect(() => pauseLifecycle(paused, 1, t0)).toThrow();
    expect(() => cancelLifecycle(paused, "2026-03-01", undefined, undefined, t0)).toThrow();
    const cancelling = cancelLifecycle(undefined, "2026-03-01", "Too expensive", undefined, t0);
    expect(() => pauseLifecycle(cancelling, 1, t0)).toThrow();
    expect(() => cancelLifecycle(cancelling, "2026-03-01")).toThrow();
  });
  it("resume clears pause; reactivate clears cancel (only before end)", () => {
    expect(resumeLifecycle(pauseLifecycle(undefined, 1, t0))).toEqual({});
    expect(() => resumeLifecycle({})).toThrow();
    const c = cancelLifecycle(undefined, new Date(t0 + 5 * DAY).toISOString(), "Other", "note", t0);
    expect(c.cancel!.cancelReason).toBe("Other");
    expect(reactivateLifecycle(c, t0 + DAY)).toEqual({});
    expect(() => reactivateLifecycle(c, t0 + 6 * DAY)).toThrow();
  });
  it("cancel keeps access until period end (status remains active-like)", () => {
    const c = cancelLifecycle(undefined, new Date(t0 + 10 * DAY).toISOString(), undefined, undefined, t0);
    expect(getLifecycleStatus({ status: "Active", lifecycle: c })).toBe("cancel_at_period_end");
    expect(decideLifecycleDue(c, t0 + 9 * DAY)).toBe("none");
    expect(decideLifecycleDue(c, t0 + 10 * DAY)).toBe("end_plan");
  });
  it("auto-resume is idempotent", () => {
    const p = pauseLifecycle(undefined, 1, t0);
    const resumeMs = new Date(p.pause!.resumeAt).getTime();
    expect(decideLifecycleDue(p, resumeMs - 1)).toBe("none");
    expect(decideLifecycleDue(p, resumeMs)).toBe("auto_resume");
    const done = markProcessed(p, "resumed", resumeMs);
    expect(decideLifecycleDue(done, resumeMs + DAY)).toBe("none");
    expect(markProcessed(done, "ended")).toBe(done);
  });
  it("reminder 3 days before resume, once", () => {
    const p = pauseLifecycle(undefined, 1, t0);
    const resumeMs = new Date(p.pause!.resumeAt).getTime();
    expect(shouldSendResumeReminder(p, resumeMs - 4 * DAY)).toBe(false);
    expect(shouldSendResumeReminder(p, resumeMs - 2 * DAY)).toBe(true);
    expect(shouldSendResumeReminder({ ...p, resumeReminderSentAt: "x" }, resumeMs - 2 * DAY)).toBe(false);
  });
  it("button availability", () => {
    expect(canPause({ status: "Active" })).toBe(true);
    expect(canCancel({ status: "Active" })).toBe(true);
    expect(canCancel({ status: "Trial", trialState: {} })).toBe(true);
    expect(canPause({ status: "Trial", trialState: {} })).toBe(false);
    expect(canCancel({ status: "Paused", lifecycle: pauseLifecycle(undefined, 1, t0) })).toBe(false);
  });
  it("addMonths clamps month ends", () => {
    expect(addMonths(new Date("2026-01-31T00:00:00Z"), 1).getMonth()).toBe(1);
  });
});

describe("integration requests store", () => {
  const orgA: RequestActor = { userId: "u1", name: "Ann", email: "a@a.com", orgId: "orgA", orgName: "Org A" };
  const orgB: RequestActor = { userId: "u2", name: "Bob", email: "b@b.com", orgId: "orgB", orgName: "Org B" };
  const valid = { subject: "Need Zoho", integrationName: "Zoho CRM", reason: "We use Zoho CRM for all our leads daily." };
  beforeEach(() => void delete store["mantra_integration_requests_v1"]);

  it("validates input", () => {
    expect(Object.keys(validateRequestInput(valid))).toHaveLength(0);
    expect(validateRequestInput({ ...valid, reason: "short" }).reason).toBeTruthy();
    expect(validateRequestInput({ ...valid, subject: "x".repeat(121) }).subject).toBeTruthy();
    expect(validateRequestInput({ ...valid, links: ["not a url"] }).links).toBeTruthy();
    expect(validateRequestInput({ ...valid, links: Array(6).fill("https://a.com") }).links).toBeTruthy();
    expect(validateRequestInput({ ...valid, files: [{ name: "a", url: "", size: 11 * 1024 * 1024 }] }).files).toBeTruthy();
  });
  it("create rejects invalid and unauthenticated", () => {
    expect(() => createIntegrationRequest(orgA, { ...valid, reason: "short" })).toThrow();
    expect(() => createIntegrationRequest({ ...orgA, orgId: "" }, valid)).toThrow();
  });
  it("isolates orgs and strips internal fields", () => {
    const a = createIntegrationRequest(orgA, valid);
    createIntegrationRequest(orgB, { ...valid, subject: "B only" });
    adminUpdateIntegrationRequest(a.id, { internalNote: "secret", assignedTo: "admin1" }, "Admin");
    const mine = listMyIntegrationRequests("orgA");
    expect(mine).toHaveLength(1);
    expect(mine[0].subject).toBe("Need Zoho");
    expect((mine[0] as any).internalNote).toBeUndefined();
    expect(listMyIntegrationRequests("orgB")).toHaveLength(1);
    expect(listMyIntegrationRequests("")).toHaveLength(0);
  });
  it("admin list filters, searches and paginates", () => {
    for (let i = 0; i < 12; i++) createIntegrationRequest(orgA, { ...valid, subject: `Req ${i}` });
    const x = createIntegrationRequest(orgB, { ...valid, subject: "Special", integrationName: "Salesforce" });
    adminUpdateIntegrationRequest(x.id, { status: "planned" }, "Admin");
    expect(adminListIntegrationRequests({ pageSize: 10 }).items).toHaveLength(10);
    expect(adminListIntegrationRequests({ pageSize: 10, page: 2 }).items).toHaveLength(3);
    expect(adminListIntegrationRequests({ status: "planned" }).total).toBe(1);
    expect(adminListIntegrationRequests({ search: "salesforce" }).total).toBe(1);
    expect(adminListIntegrationRequests({ search: "org b" }).total).toBe(1);
  });
  it("admin update writes history and flags notifications", () => {
    const r = createIntegrationRequest(orgA, valid);
    const u1 = adminUpdateIntegrationRequest(r.id, { status: "in_review" }, "Admin");
    expect(u1.notifyClient).toBe(true);
    expect(u1.request.statusHistory).toHaveLength(2);
    const u2 = adminUpdateIntegrationRequest(r.id, { internalNote: "x" }, "Admin");
    expect(u2.notifyClient).toBe(false);
    const u3 = adminUpdateIntegrationRequest(r.id, { adminNote: "We will build it" }, "Admin");
    expect(u3.notifyClient).toBe(true);
    expect(() => adminUpdateIntegrationRequest(r.id, { status: "bogus" as any }, "Admin")).toThrow();
    expect(() => adminUpdateIntegrationRequest("nope", {}, "Admin")).toThrow();
  });
  it("counts orgs requesting the same integration", () => {
    createIntegrationRequest(orgA, valid);
    createIntegrationRequest(orgA, valid);
    createIntegrationRequest(orgB, { ...valid, integrationName: "  zoho crm " });
    expect(countOrgsRequestingIntegration("ZOHO CRM")).toBe(2);
  });
});
