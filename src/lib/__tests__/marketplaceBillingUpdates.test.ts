import { beforeEach, describe, expect, it } from "vitest";
import {
  computeYearlyCredits,
  validatePlanRules,
} from "../planRules";
import {
  ensureDefaultCountryRow,
  isModuleOfferedForIndustry,
  resolveCountryPricing,
} from "../plansBillingStore";
import { getWorkspaceFeatureGate } from "../featureGating";
import {
  isIntegrationOrgPaused,
  isIntegrationPlatformActive,
  toggleIntegrationPlatformActive,
} from "../adminIntegrationsStore";
import { getStoredAuditLogs } from "../auditLogsStore";
import {
  getFeatureDetailStatus,
  getPublishedPageFeatureDetail,
} from "../featureUpgradeCmsStore";

function ensureMockLocalStorage() {
  if (typeof globalThis.window !== "undefined" && globalThis.localStorage) return;
  const store: Record<string, string> = {};
  (globalThis as any).window = {
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  (globalThis as any).CustomEvent = class {
    type: string;
    detail: any;
    constructor(type: string, init?: { detail?: any }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
  (globalThis as any).localStorage = {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = String(v);
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      Object.keys(store).forEach((k) => delete store[k]);
    },
  };
}

describe("Billing, Gating, CMS & Admin Integrations Updates", () => {
  beforeEach(() => {
    ensureMockLocalStorage();
    localStorage.clear();
  });

  it("computes yearly credits automatically as monthlyCredits * 12", () => {
    expect(computeYearlyCredits(1000)).toBe(12000);
    expect(computeYearlyCredits(4000)).toBe(48000);
    expect(computeYearlyCredits(0)).toBe(0);
    expect(computeYearlyCredits(-50)).toBe(0);
  });

  it("resolves exact country first, then currency, then Default fallback row", () => {
    const rows = [
      { country: "United States", currency: "USD", currencySymbol: "$", monthlyPrice: 49, yearlyPrice: 470, isDefault: false },
      { country: "India", currency: "INR", currencySymbol: "₹", monthlyPrice: 3999, yearlyPrice: 38390, isDefault: true },
    ];

    expect(resolveCountryPricing(rows, "United States").currency).toBe("USD");
    expect(resolveCountryPricing(rows, "Germany", "INR").country).toBe("India");
    // Unlisted country/currency falls back to the Default row (India)
    expect(resolveCountryPricing(rows, "Brazil", "BRL").country).toBe("India");

    const ensured = ensureDefaultCountryRow([
      { country: "Germany", currency: "EUR", currencySymbol: "€", monthlyPrice: 45, yearlyPrice: 432 },
      { country: "United States", currency: "USD", currencySymbol: "$", monthlyPrice: 49, yearlyPrice: 470 },
    ]);
    expect(ensured.chosenCountry).toBe("United States");
    expect(ensured.rows.filter((r) => r.isDefault)).toHaveLength(1);
  });

  it("validates Starter/Growth country default row and Enterprise custom pricing rules", () => {
    const missingDefaultErrors = validatePlanRules({
      tier: "Starter",
      countryPricing: [
        { monthlyPrice: 49, yearlyPrice: 470, isDefault: false },
      ],
    });
    expect(missingDefaultErrors.some((e) => e.includes("Default"))).toBe(true);

    const validFixedErrors = validatePlanRules({
      tier: "Growth",
      countryPricing: [
        { monthlyPrice: 99, yearlyPrice: 950, isDefault: true },
      ],
    });
    expect(validFixedErrors).toHaveLength(0);

    const badCtaErrors = validatePlanRules({
      tier: "Enterprise",
      countryPricing: [],
      customPricing: {
        displayText: "Custom pricing",
        ctaLabel: "Contact sales",
        ctaDestination: "not-a-valid-destination",
      },
    });
    expect(badCtaErrors.length).toBeGreaterThan(0);
  });

  it("checks industry availability and hides non-offered modules while gating offered ones", () => {
    expect(isModuleOfferedForIndustry("scribe", "Healthcare")).toBe(true);
    expect(isModuleOfferedForIndustry("scribe", "Automobile")).toBe(false);
    expect(isModuleOfferedForIndustry("clients", "Automobile")).toBe(true);

    const autoScribeGate = getWorkspaceFeatureGate("demo", "/ai-scribe", "Automobile");
    expect(autoScribeGate.allowed).toBe(false);
    expect(autoScribeGate.hidden).toBe(true);
  });

  it("toggles integration platform availability, pauses connections, and records audit log", () => {
    expect(isIntegrationPlatformActive("cliniko")).toBe(true);
    expect(isIntegrationOrgPaused("cliniko")).toBe(false);

    toggleIntegrationPlatformActive("cliniko", {
      active: false,
      pauseExisting: true,
      reason: "Scheduled API maintenance",
      actorName: "Admin Tester",
    });

    expect(isIntegrationPlatformActive("cliniko")).toBe(false);
    expect(isIntegrationOrgPaused("cliniko")).toBe(true);

    const logs = getStoredAuditLogs();
    const clinikoLog = logs.find(
      (l) => l.module === "Integrations" && l.entityId === "cliniko"
    );
    expect(clinikoLog).toBeDefined();
    expect(clinikoLog?.action).toBe("updated");

    toggleIntegrationPlatformActive("cliniko", {
      active: true,
      reason: "Maintenance complete",
      actorName: "Admin Tester",
    });
    expect(isIntegrationPlatformActive("cliniko")).toBe(true);
    expect(isIntegrationOrgPaused("cliniko")).toBe(false);
  });

  it("resolves published page Feature Details entries and detects Empty status", () => {
    const tasksEntry = getPublishedPageFeatureDetail("/tasks", "Tasks");
    expect(tasksEntry).not.toBeNull();
    expect(tasksEntry?.routeKey).toBe("/tasks");
    expect(getFeatureDetailStatus(tasksEntry!)).toBe("published");

    // Reports was intentionally seeded empty so "How it works" hides on /reports
    const reportsEntry = getPublishedPageFeatureDetail("/reports", "Reports");
    expect(reportsEntry).toBeNull();
  });
});
