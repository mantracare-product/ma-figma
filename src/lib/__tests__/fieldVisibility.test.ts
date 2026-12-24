import { describe, it, expect } from "vitest";
import { isVisibleWhen } from "../fieldVisibility";

describe("isVisibleWhen", () => {
  it("shows when there is no rule", () => {
    expect(isVisibleWhen(undefined, {})).toBe(true);
    expect(isVisibleWhen([], {})).toBe(true);
  });
  it("tests context and field values together", () => {
    const rule = [{ key: "@region", op: "eq" as const, value: "IN" }, { key: "has_injury", op: "truthy" as const }];
    expect(isVisibleWhen(rule, { "@region": "IN", has_injury: true })).toBe(true);
    expect(isVisibleWhen(rule, { "@region": "US", has_injury: true })).toBe(false);
    expect(isVisibleWhen(rule, { "@region": "IN" })).toBe(false);
  });
  it("supports neq, in, notIn, falsy", () => {
    expect(isVisibleWhen([{ key: "a", op: "neq", value: 1 }], { a: 2 })).toBe(true);
    expect(isVisibleWhen([{ key: "a", op: "in", value: ["x", "y"] }], { a: "y" })).toBe(true);
    expect(isVisibleWhen([{ key: "a", op: "notIn", value: ["x"] }], { a: "x" })).toBe(false);
    expect(isVisibleWhen([{ key: "a", op: "falsy" }], { a: [] })).toBe(true);
  });
});
