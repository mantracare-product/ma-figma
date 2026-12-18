import { describe, it, expect, beforeEach } from "vitest";
import { getQRMappings, withLegacyFields } from "../clientPortalSettingsStore";
import { enrollContactFromQR } from "../qrEnrollment";

function installDom() {
  const mem = new Map<string, string>();
  const ls = { getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null), setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear() };
  (globalThis as any).localStorage = ls;
  (globalThis as any).sessionStorage = { ...ls, clear: () => {} };
  (globalThis as any).window = { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {}, localStorage: ls };
  (globalThis as any).CustomEvent = class { constructor(public type: string, public init?: any) {} };
  (globalThis as any).Event = class { constructor(public type: string) {} };
}

beforeEach(() => {
  installDom();
  localStorage.setItem(
    "ma_task_templates_v1",
    JSON.stringify([
      { id: "t1", title: "One", description: "", isImportant: false, scopeLevel: "client", checklists: [], attachments: [] },
      { id: "t2", title: "Two", description: "", isImportant: false, scopeLevel: "client", checklists: [], attachments: [] },
    ])
  );
  localStorage.setItem("mantra_tasks_store", JSON.stringify([{ id: "keep", code: "X", title: "x", status: "pending", assignee: { scopeLevel: "admin", assigneeName: "a" }, creator: { id: "1", name: "a" } }]));
});

const qr = withLegacyFields({
  id: "qr1",
  name: "Desk",
  createdAt: "",
  workflows: [
    { pipelineId: "wA", pipelineName: "A", stageId: "a1", stageName: "New", taskTemplateIds: ["t1"] },
    { pipelineId: "wB", pipelineName: "B", stageId: "b1", stageName: "Intake", taskTemplateIds: ["t2", "t1"] },
  ],
});

describe("QR mappings", () => {
  it("reads a legacy single-workflow QR as one mapping with no templates", () => {
    const legacy: any = { id: "q", name: "Old", pipelineId: "p", pipelineName: "P", stageId: "s", stageName: "S", createdAt: "" };
    expect(getQRMappings(legacy)).toEqual([{ pipelineId: "p", pipelineName: "P", stageId: "s", stageName: "S", taskTemplateIds: [] }]);
  });
  it("mirrors the first mapping into legacy fields", () => {
    expect(qr.pipelineId).toBe("wA");
    expect(qr.stageName).toBe("New");
  });
});

describe("enrollContactFromQR", () => {
  it("enrolls one contact in every workflow and creates each template once", () => {
    const r = enrollContactFromQR({ id: "c1", name: "Sam" } as any, qr as any);
    expect(r.clientPatch.processStages.map((p: any) => p.processId)).toEqual(["wA", "wB"]);
    expect(r.clientPatch.processStages[1].stageName).toBe("Intake");
    expect(r.tasksCreated).toHaveLength(3); // t1 in A, t2 in B, t1 in B
    expect(r.tasksCreated.every((t: any) => t.assignee.clientId === "c1")).toBe(true);
  });
  it("is idempotent for the same contact", () => {
    enrollContactFromQR({ id: "c1", name: "Sam" } as any, qr as any);
    const again = enrollContactFromQR({ id: "c1", name: "Sam" } as any, qr as any);
    expect(again.tasksCreated).toHaveLength(0);
  });
});
