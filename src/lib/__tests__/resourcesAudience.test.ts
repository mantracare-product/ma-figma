import { describe, it, expect, beforeEach } from "vitest";
import { getClientResources, getStoredResources, isResourceVisibleToClient, isResourceVisibleToTeam, migrateResource, type ResourceItem } from "../resourcesStore";

beforeEach(() => {
  const mem = new Map<string, string>();
  (globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  (globalThis as any).window = { dispatchEvent: () => true, addEventListener() {}, removeEventListener() {} };
  (globalThis as any).CustomEvent = class { constructor(public type: string) {} };
});

const res = (o: Partial<ResourceItem>): ResourceItem => ({ id: "r", title: "t", type: "file", source: "url", url: "u", scopeLevel: "admin", createdBy: "x", createdAt: "", updatedAt: "", ...o } as ResourceItem);

describe("resource audience", () => {
  it("migrates legacy resources to Team members", () => {
    expect(migrateResource(res({})).audience).toEqual({ mode: "team" });
  });
  it("team-only resources are never visible to clients", () => {
    expect(isResourceVisibleToClient(res({ audience: { mode: "team" } }), { id: "c1" })).toBe(false);
  });
  it("clients and both are visible; draft pages are not", () => {
    expect(isResourceVisibleToClient(res({ audience: { mode: "both" } }), { id: "c1" })).toBe(true);
    expect(isResourceVisibleToClient(res({ type: "page", status: "draft", audience: { mode: "clients" } }), { id: "c1" })).toBe(false);
    expect(isResourceVisibleToClient(res({ type: "page", status: "published", audience: { mode: "clients" } }), { id: "c1" })).toBe(true);
  });
  it("narrowing by category or contact", () => {
    const r = res({ audience: { mode: "clients", clientCategories: ["Patient"], clientIds: ["vip"] } });
    expect(isResourceVisibleToClient(r, { id: "c1", contactType: "Patient" })).toBe(true);
    expect(isResourceVisibleToClient(r, { id: "vip", contactType: "Lead" })).toBe(true);
    expect(isResourceVisibleToClient(r, { id: "c2", contactType: "Lead" })).toBe(false);
  });
  it("team narrowing by role; clients-only hidden from team", () => {
    expect(isResourceVisibleToTeam(res({ audience: { mode: "team", teamRoles: ["Manager"] } }), "Agent")).toBe(false);
    expect(isResourceVisibleToTeam(res({ audience: { mode: "team", teamRoles: ["Manager"] } }), "Manager")).toBe(true);
    expect(isResourceVisibleToTeam(res({ audience: { mode: "clients" } }), "Admin")).toBe(false);
  });
  it("seeds: existing ones are team-only, the welcome page is client-visible", () => {
    const all = getStoredResources();
    expect(all.filter((r) => r.type !== "page").every((r) => r.audience?.mode === "team")).toBe(true);
    expect(getClientResources({ id: "c1" }).map((r) => r.id)).toEqual(["res-page-welcome"]);
  });
});
