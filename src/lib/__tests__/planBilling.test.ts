import { describe, it, expect } from "vitest";
import { getPricingMode, normalizeTier, normalizeTrial, validatePlanRules, DEFAULT_TRIAL } from "../planRules";
import {
  buildModuleTree,
  computeEffective,
  computeEffectiveGated,
  fromLegacy,
  setSubtree,
  toLegacyOutput,
} from "../planModuleTree";
import {
  applyTrialEnd,
  buildTrialState,
  canStartTrial,
  decideTrialEnd,
  shouldSendReminder,
} from "../planTrialLifecycle";

const REGISTRY = [
  { id: "messaging", name: "Messaging", features: ["Two-Way SMS Messaging", "WhatsApp Business API Integration", "Email Marketing & Notification Hub", "Shared Team Inbox"] },
  { id: "clients", name: "Clients", features: ["Contact Management & History", "Tagging & Smart Lists"] },
];
const tree = buildModuleTree(REGISTRY);

describe("tiers & pricing", () => {
  it("migrates legacy tiers", () => {
    expect(normalizeTier("Free Trial")).toBe("Free");
    expect(normalizeTier("Professional")).toBe("Growth");
    expect(normalizeTier("Custom")).toBe("Enterprise");
  });
  it("derives pricing mode", () => {
    expect(getPricingMode("Free")).toBe("free");
    expect(getPricingMode("Enterprise")).toBe("custom");
    expect(getPricingMode("Growth")).toBe("fixed");
  });
  it("requires country pricing for fixed, rejects it for custom", () => {
    expect(validatePlanRules({ tier: "Starter", countryPricing: [] })).toHaveLength(1);
    expect(validatePlanRules({ tier: "Starter", countryPricing: [{ monthlyPrice: 10, yearlyPrice: 100 }] })).toHaveLength(0);
    expect(validatePlanRules({ tier: "Enterprise", countryPricing: [{ monthlyPrice: 1 }] }).length).toBeGreaterThan(0);
    expect(validatePlanRules({ tier: "Enterprise", countryPricing: [] })).toHaveLength(0);
    expect(validatePlanRules({ tier: "Free", countryPricing: [{ monthlyPrice: 5, yearlyPrice: 0 }] }).length).toBeGreaterThan(0);
  });
  it("validates trial config", () => {
    const pricing = [{ monthlyPrice: 10, yearlyPrice: 100 }];
    expect(validatePlanRules({ tier: "Free", countryPricing: [], trial: { enabled: true, durationDays: 14 } }).length).toBeGreaterThan(0);
    expect(validatePlanRules({ tier: "Starter", countryPricing: pricing, trial: { enabled: true, durationDays: 0 } }).length).toBeGreaterThan(0);
    expect(validatePlanRules({ tier: "Starter", countryPricing: pricing, trial: { enabled: true, durationDays: 14, autoChargeOnEnd: true, requirePaymentMethod: false } }).length).toBeGreaterThan(0);
    expect(validatePlanRules({ tier: "Starter", countryPricing: pricing, trial: { enabled: true, durationDays: 14, autoChargeOnEnd: true, requirePaymentMethod: true } })).toHaveLength(0);
  });
  it("normalizeTrial resets for unsupported tiers", () => {
    expect(normalizeTrial({ enabled: true, durationDays: 30 }, "Free")).toEqual(DEFAULT_TRIAL);
    expect(normalizeTrial({ enabled: true, durationDays: 500 }, "Growth").durationDays).toBe(90);
  });
});

describe("module tree effective permissions", () => {
  it("builds messaging sub-modules", () => {
    const m = tree[0];
    expect(m.children!.map((c) => c.label)).toEqual(["WhatsApp", "Email", "SMS", "Shared Team Inbox"]);
  });
  it("inherits from parent", () => {
    const eff = computeEffective(tree, { messaging: "yes" });
    expect(eff["messaging.whatsapp"]).toBe(true);
    expect(eff["messaging.whatsapp.WhatsApp Business API Integration"]).toBe(true);
  });
  it("explicit no overrides inherited yes", () => {
    const eff = computeEffective(tree, { messaging: "yes", "messaging.sms": "no" });
    expect(eff["messaging.sms"]).toBe(false);
    expect(eff["messaging.sms.Two-Way SMS Messaging"]).toBe(false);
    expect(eff["messaging.email"]).toBe(true);
  });
  it("module No gates children even with explicit yes", () => {
    const gated = computeEffectiveGated(tree, { messaging: "no", "messaging.sms": "yes" });
    expect(gated["messaging.sms"]).toBe(false);
  });
  it("modules cannot be inherit", () => {
    expect(computeEffective(tree, { messaging: "inherit" as any })["messaging"]).toBe(false);
  });
  it("emits legacy structure from effective values", () => {
    const out = toLegacyOutput(tree, { messaging: "yes", "messaging.sms": "no", clients: "no" });
    expect(out.modules).toEqual(["messaging"]);
    expect(out.moduleFeatures.messaging).toContain("WhatsApp Business API Integration");
    expect(out.moduleFeatures.messaging).not.toContain("Two-Way SMS Messaging");
  });
  it("converts old flat plans", () => {
    const a = fromLegacy(tree, ["clients"], { clients: ["Contact Management & History"] });
    expect(a.clients).toBe("yes");
    expect(a.messaging).toBe("no");
    expect(a["clients.Contact Management & History"]).toBe("yes");
    expect(a["clients.Tagging & Smart Lists"]).toBe("no");
    const b = fromLegacy(tree, ["messaging"], {});
    expect(computeEffectiveGated(tree, b)["messaging.sms.Two-Way SMS Messaging"]).toBe(true);
  });
  it("enable/disable subtree resets children", () => {
    const next = setSubtree(tree, { messaging: "yes", "messaging.sms": "no" }, "messaging", true);
    expect(next["messaging.sms"]).toBeUndefined();
  });
});

describe("trial lifecycle", () => {
  const trial = { enabled: true, durationDays: 14, requirePaymentMethod: true, autoChargeOnEnd: true };
  const t0 = Date.parse("2026-01-01T00:00:00Z");
  const day = 86400000;

  it("one trial per plan", () => {
    expect(canStartTrial(["p1"], "p1")).toBe(false);
    expect(canStartTrial(["p1"], "p2")).toBe(true);
  });
  it("does nothing before end, charges after with card", () => {
    const s = buildTrialState("p1", trial, true, t0);
    expect(decideTrialEnd(s, t0 + 13 * day)).toBe("none");
    expect(decideTrialEnd(s, t0 + 14 * day)).toBe("charge");
  });
  it("lapses without payment method, without auto-charge, or when cancelled", () => {
    expect(decideTrialEnd(buildTrialState("p1", trial, false, t0), t0 + 15 * day)).toBe("lapse");
    expect(decideTrialEnd(buildTrialState("p1", { ...trial, autoChargeOnEnd: false }, true, t0), t0 + 15 * day)).toBe("lapse");
    const cancelled = { ...buildTrialState("p1", trial, true, t0), cancelAtTrialEnd: true };
    expect(decideTrialEnd(cancelled, t0 + 15 * day)).toBe("lapse");
  });
  it("is idempotent: processed state never charges again", () => {
    const s = buildTrialState("p1", trial, true, t0);
    const done = applyTrialEnd(s, "charge", true, t0 + 14 * day);
    expect(done.outcome).toBe("converted");
    expect(decideTrialEnd(done, t0 + 20 * day)).toBe("none");
    expect(applyTrialEnd(done, "charge", false, t0 + 21 * day)).toBe(done);
  });
  it("failed charge → past_due", () => {
    const s = buildTrialState("p1", trial, true, t0);
    expect(applyTrialEnd(s, "charge", false, t0 + 14 * day).outcome).toBe("past_due");
  });
  it("reminder 3 days before end, once", () => {
    const s = buildTrialState("p1", trial, true, t0);
    expect(shouldSendReminder(s, t0 + 10 * day)).toBe(false);
    expect(shouldSendReminder(s, t0 + 11.5 * day)).toBe(true);
    expect(shouldSendReminder({ ...s, reminderSentAt: "x" }, t0 + 12 * day)).toBe(false);
  });
});
