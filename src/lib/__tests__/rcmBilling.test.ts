import { describe, it, expect, beforeEach } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};
(globalThis as any).sessionStorage = (globalThis as any).localStorage;
(globalThis as any).window = (globalThis as any).window || {};
Object.assign((globalThis as any).window, { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} });
if (typeof (globalThis as any).Event === "undefined") (globalThis as any).Event = class { constructor(public type: string) {} };

import {
  buildBilling, linesFromService, resolveBillTo, validatePaymentLines, withCopayLine, nextInvoiceId, invoiceStageCategory, totalsOf,
} from "../rcmBilling";
import { DEFAULT_ENTITY_PROCESSES } from "../useProcessStore";
import { codeSystemOf, type Service } from "../servicesStore";
import { conflictingPrimary, migrateOverviewInsurance, getClientInsurance, saveClientInsurance, type ClientInsurance } from "../clientInsuranceStore";
import {
  createEncounter, getEncounter, setDiagnoses, setLines, signEncounter, markCodesReviewed, addAddendum, updateEncounterDetails,
  moveEncounterStage, nextEncounterId, lineCharge, encounterCharges, type Encounter, type EncounterLine,
} from "../encountersStore";

const svc = (o: Partial<Service>): Service => ({
  id: 1, name: "S", description: "", duration: 15, price: 10, currency: "USD", isActive: true, ...o,
});
const pol = (o: Partial<ClientInsurance>): ClientInsurance => ({
  id: "p1", clientId: "C1", insurerId: "payer-bcbs", insurerName: "Blue Cross Blue Shield", policyNo: "X", priority: "primary", ...o,
});

beforeEach(() => mem.clear());

describe("codeSystemOf", () => {
  it("infers from the code shape", () => {
    expect(codeSystemOf({ cptCode: "D1110" })).toBe("CDT");
    expect(codeSystemOf({ cptCode: "V2020" })).toBe("HCPCS");
    expect(codeSystemOf({ cptCode: "99204" })).toBe("CPT");
    expect(codeSystemOf({ cptCode: "" })).toBe("None");
    expect(codeSystemOf({ cptCode: "99204", codeSystem: "HCPCS" })).toBe("HCPCS");
  });
});

describe("resolveBillTo", () => {
  const bcbs = pol({ id: "bcbs", covers: "medical" });
  const vsp = pol({ id: "vsp", covers: "vision", insurerId: "payer-vsp" });
  it("patient items go to the patient", () => {
    expect(resolveBillTo(svc({ billTo: "patient" }), undefined, [bcbs, vsp], "2026-12-01")).toEqual({ kind: "patient" });
  });
  it("uses the payer chosen on the appointment first", () => {
    const other = pol({ id: "bcbs2", covers: "medical", priority: "secondary" });
    expect(resolveBillTo(svc({ billTo: "medical" }), { medicalInsuranceId: "bcbs2" }, [bcbs, other], "2026-12-01")).toEqual({ kind: "insurance", insuranceId: "bcbs2" });
  });
  it("then the active primary for that coverage, valid on the date", () => {
    expect(resolveBillTo(svc({ billTo: "vision" }), {}, [bcbs, vsp], "2026-12-01")).toEqual({ kind: "insurance", insuranceId: "vsp" });
    expect(resolveBillTo(svc({ billTo: "vision" }), {}, [bcbs, { ...vsp, validTill: "2026-01-01" }], "2026-12-01")).toEqual({ kind: "patient" });
  });
  it("falls back to the patient; archived payers are ignored; no billTo reads as medical", () => {
    expect(resolveBillTo(svc({ billTo: "dental" }), {}, [bcbs], "2026-12-01")).toEqual({ kind: "patient" });
    expect(resolveBillTo(svc({}), {}, [{ ...bcbs, status: "archived" }], "2026-12-01")).toEqual({ kind: "patient" });
    expect(resolveBillTo(svc({}), {}, [bcbs], "2026-12-01")).toEqual({ kind: "insurance", insuranceId: "bcbs" });
  });
});

describe("linesFromService", () => {
  it("copies code, system, units and price", () => {
    const [l] = linesFromService(svc({ name: "Refraction", cptCode: "92015", defaultUnits: 2, price: 40 }));
    expect(l).toMatchObject({ code: "92015", codeSystem: "CPT", units: 2, unitPrice: 40, modifiers: [] });
  });
  it("makes one line per eye for RT + LT", () => {
    const ls = linesFromService(svc({ name: "Bifocal", cptCode: "V2203", defaultModifiers: ["RT", "LT"], price: 60 }));
    expect(ls.map((l) => l.modifiers)).toEqual([["RT"], ["LT"]]);
    expect(ls.every((l) => l.units === 1 && l.unitPrice === 60)).toBe(true);
  });
});

// ── the story: 3 encounters, $675 ───────────────────────────────────────────

const mkLine = (id: string, d: string, code: string, price: number, billTo: EncounterLine["billTo"], dx: string[], mods: string[] = []): EncounterLine => ({
  id, description: d, codeSystem: code ? (code.startsWith("V") ? "HCPCS" : "CPT") : "None", code: code || undefined, modifiers: mods, units: 1, unitPrice: price, diagnosisIds: dx, billTo,
});
const dx = (id: string, icd10: string) => ({ id, icd10, description: icd10 });
const BC = { kind: "insurance", insuranceId: "bcbs" } as const;
const VS = { kind: "insurance", insuranceId: "vsp" } as const;
const PT = { kind: "patient" } as const;

function story(): Encounter[] {
  const base = { clientId: "C1", appointmentId: "APT-0101", startedAt: "2026-12-10T10:00:00Z", processId: "p", stageId: "ready", fieldValues: {}, addenda: [], providerName: "Dr. A" };
  const doctor: Encounter = {
    ...base, id: "ENC-0101-1", type: "Doctor consultation",
    diagnoses: [dx("d1", "H35.3131"), dx("d2", "H04.123"), dx("d3", "H52.4")],
    lines: [mkLine("l1", "Initial Consultation", "99204", 150, BC, ["d1", "d2"]), mkLine("l2", "OCT Macula", "92134", 85, BC, ["d1"]), mkLine("l3", "Refraction", "92015", 40, VS, ["d3"])],
  };
  const optical: Encounter = {
    ...base, id: "ENC-0101-2", type: "Optical", diagnoses: [dx("o1", "H52.4")],
    lines: [
      mkLine("o-a", "Eyeglass Frame", "V2020", 140, VS, ["o1"]),
      mkLine("o-b", "Bifocal Lens (RT)", "V2203", 60, VS, ["o1"], ["RT"]), mkLine("o-c", "Bifocal Lens (LT)", "V2203", 60, VS, ["o1"], ["LT"]),
      mkLine("o-d", "AR coating (RT)", "V2750", 45, PT, [], ["RT"]), mkLine("o-e", "AR coating (LT)", "V2750", 45, PT, [], ["LT"]),
    ],
  };
  const pharmacy: Encounter = {
    ...base, id: "ENC-0101-3", type: "Pharmacy", diagnoses: [dx("p1", "H04.123"), dx("p2", "H35.3131")],
    lines: [mkLine("p-a", "Lubricant Eye Drops", "", 18, PT, []), mkLine("p-b", "AREDS2 Supplement", "", 32, PT, [])],
  };
  return [doctor, optical, pharmacy];
}
const insurances = [pol({ id: "bcbs", covers: "medical" }), pol({ id: "vsp", covers: "vision", insurerId: "payer-vsp", insurerName: "VSP Vision Care" })];

describe("buildBilling (section 6 story)", () => {
  const plan = buildBilling(story(), insurances, () => true);
  it("totals add up: 675 = 535 + 140", () => {
    expect(plan.problems).toEqual([]);
    expect(plan.totals).toEqual({ claims: 535, patient: 140, all: 675 });
  });
  it("makes a Blue Cross claim of 235 with diagnoses A and B", () => {
    const c = plan.claims.find((x) => x.insuranceId === "bcbs")!;
    expect(c.total).toBe(235);
    expect(c.lines).toHaveLength(2);
    expect(c.diagnoses.map((d) => [d.pointer, d.code])).toEqual([["A", "H35.3131"], ["B", "H04.123"]]);
    expect(c.lines.map((l) => l.pointers)).toEqual([["A", "B"], ["A"]]);
    expect(c.formType).toBe("Professional");
  });
  it("makes a VSP claim of 300 with H52.4 as A, across two encounters", () => {
    const c = plan.claims.find((x) => x.insuranceId === "vsp")!;
    expect(c.total).toBe(300);
    expect(c.lines).toHaveLength(4);
    expect(c.diagnoses.map((d) => [d.pointer, d.code])).toEqual([["A", "H52.4"]]);
    expect(c.lines.every((l) => l.pointers.join() === "A")).toBe(true);
    expect(c.encounterIds).toEqual(["ENC-0101-1", "ENC-0101-2"]);
    expect(c.renderingProvider).toBe("Dr. A");
  });
  it("puts the patient lines on one invoice of 140", () => {
    expect(plan.invoiceLines).toHaveLength(4);
    expect(plan.totals.patient).toBe(140);
  });
  it("skips lines that already have a claim or invoice (no duplicates on a second run)", () => {
    const billed = story().map((e) => ({ ...e, lines: e.lines.map((l) => ({ ...l, claimId: l.billTo.kind === "insurance" ? "c" : undefined, invoiceId: l.billTo.kind === "patient" ? "i" : undefined })) }));
    const again = buildBilling(billed, insurances, () => true);
    expect(again.claims).toHaveLength(0);
    expect(again.invoiceLines).toHaveLength(0);
    expect(again.totals.all).toBe(0);
  });
  it("splits dental codes into their own claim, and reports encounters that are not ready", () => {
    const e = story()[0];
    const dental: Encounter = { ...e, id: "ENC-X", lines: [mkLine("dl", "Cleaning", "D1110", 120, BC, ["d1"]), ...e.lines.slice(0, 1)] };
    dental.lines[0].codeSystem = "CDT";
    const p = buildBilling([dental], insurances, () => true);
    expect(p.claims.map((c) => c.formType).sort()).toEqual(["Dental", "Professional"]);
    expect(buildBilling([e], insurances, () => false).problems[0]).toMatch(/not Ready to bill/);
  });
  it("reports a missing code or linked diagnosis", () => {
    const e = story()[0];
    e.lines[1] = { ...e.lines[1], code: undefined, diagnosisIds: [] };
    const p = buildBilling([e], insurances, () => true);
    expect(p.problems.join()).toMatch(/no code/);
    expect(p.problems.join()).toMatch(/no linked diagnosis/);
  });
});

describe("posting payments", () => {
  const lines = (rows: Array<[string, number, number, number, number, number]>) =>
    rows.map(([claimLineId, billed, allowed, writeOff, patientShare, paid]) => ({ claimLineId, billed, allowed, writeOff, patientShare, paid }));
  it("accepts the story's Blue Cross and VSP lines", () => {
    expect(validatePaymentLines(lines([["a", 150, 128, 22, 30, 98], ["b", 85, 42, 43, 0, 42]]))).toEqual([]);
    expect(validatePaymentLines(lines([["a", 40, 35, 5, 25, 10], ["b", 140, 100, 40, 0, 100], ["c", 60, 40, 20, 0, 40], ["d", 60, 40, 20, 0, 40]]))).toEqual([]);
  });
  it("names the wrong line", () => {
    const r = validatePaymentLines(lines([["a", 150, 128, 22, 30, 98], ["99204 Consult", 85, 42, 40, 0, 42]]), { "99204 Consult": "99204 Consult" });
    expect(r).toHaveLength(1);
    expect(r[0]).toMatch(/^99204 Consult: allowed \+ write-off/);
  });
  it("updates the copay line instead of adding a second, and adds none for 0", () => {
    let items = withCopayLine([], "clm1", "Blue Cross", 30);
    items = withCopayLine(items, "clm1", "Blue Cross", 35);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ description: "Copay, Blue Cross", unitPrice: 35, claimId: "clm1" });
    expect(withCopayLine(items, "clm1", "Blue Cross", 0)).toHaveLength(0);
    expect(withCopayLine([], "clm2", "VSP", 0)).toHaveLength(0);
  });
  it("invoice 140 + 30 + 25 = 195; 140 paid is partial, 195 paid is paid, 140 on 140 is paid", () => {
    const items = withCopayLine(withCopayLine([{ id: "x", source: "manual", description: "Patient items", quantity: 1, unitPrice: 140 }], "c1", "BC", 30), "c2", "VSP", 25);
    const t = totalsOf(items);
    expect(t.total).toBe(195);
    expect(invoiceStageCategory({ total: 140, amountPaid: 140 })).toBe("paid");
    expect(invoiceStageCategory({ total: t.total, amountPaid: 140 })).toBe("payment_recorded");
    expect(invoiceStageCategory({ total: t.total, amountPaid: 195 })).toBe("paid");
    expect(invoiceStageCategory({ total: t.total, amountPaid: 0 })).toBeUndefined();
  });
  it("invoice ids come from the highest number, not the count", () => {
    expect(nextInvoiceId([])).toBe("INV-CL-1050");
    expect(nextInvoiceId([{ id: "INV-CL-1060" }, { id: "INV-CL-1051" }])).toBe("INV-CL-1061");
  });
});

describe("client insurance", () => {
  it("asks about a second primary for the same coverage only", () => {
    const a = pol({ id: "a", covers: "medical" });
    expect(conflictingPrimary(pol({ id: "b", covers: "medical" }), [a])?.id).toBe("a");
    expect(conflictingPrimary(pol({ id: "b", covers: "vision" }), [a])).toBeUndefined();
    expect(conflictingPrimary(pol({ id: "b", covers: "medical", priority: "secondary" }), [a])).toBeUndefined();
    expect(conflictingPrimary(pol({ id: "b" }), [{ ...a, status: "archived" }])).toBeUndefined();
  });
  it("saving a second primary makes the first secondary", () => {
    saveClientInsurance(pol({ id: "a" }));
    saveClientInsurance(pol({ id: "b" }));
    expect(getClientInsurance().find((p) => p.id === "a")!.priority).toBe("secondary");
  });
  it("copies the Overview rows once and keeps the typed name when nothing matches", () => {
    const clients = [{ id: "C9", active_insurances_group: [{ insurance_provider: "Aetna Health Plans", policy_number: "P1", group_number: "G1", plan_type: "PPO" }], archived_insurances_group: [{ insurance_provider: "Local Mutual", policy_number: "Q" }] }];
    expect(migrateOverviewInsurance(clients)).toBe(2);
    expect(migrateOverviewInsurance(clients)).toBe(0);
    const list = getClientInsurance();
    expect(list.find((p) => p.policyNo === "P1")).toMatchObject({ insurerId: "payer-aetna", payerId: "60054", covers: "medical", status: "active", priority: "primary", groupNo: "G1" });
    expect(list.find((p) => p.policyNo === "Q")).toMatchObject({ insurerName: "Local Mutual", status: "archived" });
    expect(clients[0].active_insurances_group).toHaveLength(1); // old data stays
  });
});

describe("encounters store: ids and the lock", () => {
  const make = () => {
    const r = createEncounter({ clientId: "C1", appointmentId: "APT-0101", type: "Doctor consultation", providerName: "Dr. A" });
    if (!r.ok) throw new Error((r as any).error);
    return r.value.id;
  };
  it("numbers from the highest, not the count", () => {
    expect(nextEncounterId([], "APT-0101")).toBe("ENC-0101-1");
    const e = (id: string) => ({ id } as Encounter);
    expect(nextEncounterId([e("ENC-0101-1"), e("ENC-0101-3")], "APT-0101")).toBe("ENC-0101-4");
    expect(nextEncounterId([e("ENC-W0007")])).toBe("ENC-W0008");
  });
  it("charges are units x price, rounded to cents", () => {
    expect(lineCharge({ units: 3, unitPrice: 0.1 })).toBe(0.3);
    expect(encounterCharges({ lines: [mkLine("a", "x", "1", 10.005, PT, [])] })).toBe(10.01);
  });
  it("cannot sign without a diagnosis, nor an insurance line without code and link", () => {
    const id = make();
    expect(signEncounter(id, "Dr. A")).toMatchObject({ ok: false });
    setDiagnoses(id, [dx("d1", "H52.4")]);
    setLines(id, [mkLine("l1", "Refraction", "", 40, BC, [])]);
    const r = signEncounter(id, "Dr. A");
    expect(r.ok).toBe(false);
    expect((r as any).error).toMatch(/add a code/);
    expect((r as any).error).toMatch(/link a diagnosis/);
  });
  it("first edit moves to In Progress; sign -> Code Review; review -> Ready; each step locks more", () => {
    const id = make();
    updateEncounterDetails(id, { fieldValues: { slit: "clear" } });
    setDiagnoses(id, [dx("d1", "H52.4")]);
    setLines(id, [mkLine("l1", "Refraction", "92015", 40, VS, ["d1"])]);
    expect(signEncounter(id, "Dr. A").ok).toBe(true);
    // exam and diagnoses locked
    expect(updateEncounterDetails(id, { fieldValues: { slit: "x" } }).ok).toBe(false);
    expect(setDiagnoses(id, []).ok).toBe(false);
    expect(getEncounter(id)!.diagnoses).toHaveLength(1);
    // code review: code/units/dx link/bill-to editable, other things not, adding lines not
    const l = getEncounter(id)!.lines[0];
    expect(setLines(id, [{ ...l, units: 2, code: "92014", billTo: PT }]).ok).toBe(true);
    expect(setLines(id, [{ ...getEncounter(id)!.lines[0], description: "Renamed" }]).ok).toBe(false);
    expect(setLines(id, [{ ...getEncounter(id)!.lines[0], unitPrice: 1 }]).ok).toBe(false);
    expect(setLines(id, [...getEncounter(id)!.lines, mkLine("new", "x", "1", 1, PT, [])]).ok).toBe(false);
    expect(markCodesReviewed(id, "Biller").ok).toBe(true);
    // ready: everything read-only except an addendum
    expect(setLines(id, [{ ...getEncounter(id)!.lines[0], units: 3 }]).ok).toBe(false);
    expect(addAddendum(id, "Late note", "Dr. A").ok).toBe(true);
    expect(getEncounter(id)!.addenda).toHaveLength(1);
    expect(getEncounter(id)!.lines[0].units).toBe(2);
  });
  it("the ribbon cannot skip checks or go back past Signed", () => {
    const id = make();
    const proc = JSON.parse(JSON.stringify(DEFAULT_ENTITY_PROCESSES.encounter));
    const stage = (cat: string) => proc.stages.find((s: any) => s.systemCategory === cat).id;
    expect(moveEncounterStage(id, stage("ready_to_bill")).ok).toBe(false);
    expect(moveEncounterStage(id, stage("signed")).ok).toBe(false);
    expect(moveEncounterStage(id, stage("in_progress")).ok).toBe(true);
    setDiagnoses(id, [dx("d1", "H52.4")]);
    signEncounter(id, "Dr. A");
    expect(moveEncounterStage(id, stage("in_progress")).ok).toBe(false);
  });
  it("copies diagnoses from the ordering encounter on the first edit, and deleting one removes line links", () => {
    const a = make();
    setDiagnoses(a, [dx("d1", "H35.3131"), dx("d2", "H04.123")]);
    const r = createEncounter({ clientId: "C1", appointmentId: "APT-0101", type: "Optical", providerName: "Opt", orderedInEncounterId: a });
    if (!r.ok) throw new Error();
    expect(r.value.id).toBe("ENC-0101-2");
    updateEncounterDetails(r.value.id, { fieldValues: { x: 1 } });
    const b = getEncounter(r.value.id)!;
    expect(b.diagnoses.map((d) => d.icd10)).toEqual(["H35.3131", "H04.123"]);
    setLines(b.id, [mkLine("l", "Frame", "V2020", 140, VS, [b.diagnoses[0].id, b.diagnoses[1].id])]);
    setDiagnoses(b.id, [b.diagnoses[1]]);
    expect(getEncounter(b.id)!.lines[0].diagnosisIds).toEqual([b.diagnoses[1].id]);
  });
});
