import { beforeEach, describe, expect, it } from "vitest";
import {
  endPayerRate,
  findRate,
  getPayerRates,
  hasOverlappingRate,
  savePayerRate,
  type PayerRate,
} from "../payerRatesStore";
import { TABLES } from "../claimFieldBinding";

const memStorage = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = String(v);
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      store = {};
    },
  };
})();

(globalThis as any).localStorage = memStorage;
(globalThis as any).window = globalThis;

describe("payerRatesStore", () => {
  beforeEach(() => {
    memStorage.clear();
  });

  it("seeds sample rates in demo mode and returns undefined when nothing matches", () => {
    const rates = getPayerRates();
    expect(rates).toHaveLength(9);
    expect(findRate("payer-bcbs", "99999", undefined, undefined, "2026-06-01", rates)).toBeUndefined();
  });

  it("prefers plan-specific rate over All plans and matches modifier strictly", () => {
    const rates: PayerRate[] = [
      { id: "r1", payerId: "p1", code: "90834", codeSystem: "CPT", rate: 120, effectiveFrom: "2026-01-01" },
      { id: "r2", payerId: "p1", code: "90834", codeSystem: "CPT", plan: "Gold PPO", rate: 140, effectiveFrom: "2026-01-01" },
      { id: "r3", payerId: "p1", code: "90834", codeSystem: "CPT", modifier: "95", rate: 110, effectiveFrom: "2026-01-01" },
    ];

    // Plan wins over All plans
    expect(findRate("p1", "90834", undefined, "Gold PPO", "2026-03-01", rates)?.rate).toBe(140);
    // Falls back to All plans for another plan
    expect(findRate("p1", "90834", undefined, "Silver HMO", "2026-03-01", rates)?.rate).toBe(120);
    // Modifier match wins
    expect(findRate("p1", "90834", "95", undefined, "2026-03-01", rates)?.rate).toBe(110);
    // Line with modifier does NOT fall back to un-modifiered rate
    expect(findRate("p1", "90834", "25", undefined, "2026-03-01", rates)).toBeUndefined();
  });

  it("refuses overlapping dates for same payer, code, modifier, and plan", () => {
    const rates: PayerRate[] = [
      {
        id: "r1",
        payerId: "p1",
        code: "90834",
        codeSystem: "CPT",
        rate: 120,
        effectiveFrom: "2026-01-01",
        effectiveTo: "2026-06-30",
      },
    ];

    expect(
      hasOverlappingRate(
        { payerId: "p1", code: "90834", effectiveFrom: "2026-06-01", effectiveTo: "2026-12-31" },
        rates
      )
    ).toBe(true);

    // Non-overlapping after effectiveTo is allowed
    expect(
      hasOverlappingRate(
        { payerId: "p1", code: "90834", effectiveFrom: "2026-07-01" },
        rates
      )
    ).toBe(false);

    // Different plan or modifier is allowed
    expect(
      hasOverlappingRate(
        { payerId: "p1", code: "90834", plan: "Gold PPO", effectiveFrom: "2026-02-01" },
        rates
      )
    ).toBe(false);
    expect(
      hasOverlappingRate(
        { payerId: "p1", code: "90834", modifier: "95", effectiveFrom: "2026-02-01" },
        rates
      )
    ).toBe(false);
  });

  it("keeps ended rates for earlier service dates and excludes them after effectiveTo", () => {
    savePayerRate({
      id: "r-end",
      payerId: "p2",
      code: "99213",
      codeSystem: "CPT",
      rate: 95,
      effectiveFrom: "2026-01-01",
    });
    endPayerRate("r-end", "2026-05-31");

    expect(findRate("p2", "99213", undefined, undefined, "2026-04-15")?.rate).toBe(95);
    expect(findRate("p2", "99213", undefined, undefined, "2026-06-01")).toBeUndefined();
  });

  it("computes Expected on claim service lines without changing chargeAmount", () => {
    savePayerRate({
      id: "r-clm",
      payerId: "payer-bcbs",
      code: "90834",
      codeSystem: "CPT",
      rate: 125,
      effectiveFrom: "2026-01-01",
    });
    const rows = TABLES.service_lines.read({
      id: "clm-1",
      serviceDate: "2026-03-10",
      payer: { id: "payer-bcbs", payerId: "00060", name: "Blue Cross Blue Shield", type: "Commercial" },
      lines: [
        { id: "l1", serviceDate: "2026-03-10", cptCode: "90834", description: "Therapy", units: 2, chargeAmount: 350 },
        { id: "l2", serviceDate: "2026-03-10", cptCode: "99999", description: "Other", units: 1, chargeAmount: 100 },
      ],
    } as any);

    expect(rows[0].amount).toBe(350);
    expect(rows[0].expected).toBe("$250.00");
    expect(rows[1].amount).toBe(100);
    expect(rows[1].expected).toBe("No rate");
  });
});
