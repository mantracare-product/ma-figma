import { describe, it, expect, beforeEach } from "vitest";
import { getPendingRequiredForms, submitTaskForm, sortAttachedForms } from "../taskFormsStore";

beforeEach(() => {
  const mem = new Map<string, string>();
  (globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  (globalThis as any).window = { dispatchEvent: () => true, addEventListener() {}, removeEventListener() {} };
  (globalThis as any).Event = class { constructor(public type: string) {} };
});

const task = { id: "t1", attachedForms: [
  { formId: 2, formName: "B", required: true, order: 1 },
  { formId: 1, formName: "A", required: true, order: 0 },
  { formId: 3, formName: "C", required: false, order: 2 },
] };

describe("required forms gate", () => {
  it("lists pending required forms in order; optional forms never block", () => {
    expect(getPendingRequiredForms(task).map((f) => f.formId)).toEqual([1, 2]);
  });
  it("unblocks as required forms are submitted, stored against task and contact", () => {
    submitTaskForm({ taskId: "t1", formId: 1, formName: "A", clientId: "c9", values: {}, submittedBy: "x" });
    expect(getPendingRequiredForms(task).map((f) => f.formId)).toEqual([2]);
    submitTaskForm({ taskId: "t1", formId: 2, formName: "B", clientId: "c9", values: {}, submittedBy: "x" });
    expect(getPendingRequiredForms(task)).toEqual([]);
  });
  it("a task without forms is never blocked, and sort is by order", () => {
    expect(getPendingRequiredForms({ id: "z" })).toEqual([]);
    expect(sortAttachedForms(task.attachedForms).map((f) => f.formId)).toEqual([1, 2, 3]);
  });
});
