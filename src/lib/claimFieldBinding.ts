import type { Claim, ClaimServiceLine, ClaimDiagnosisCode } from "./claimsStore";
import { CLAIM_SPEC, specNode, type SpecNode } from "./claimFormSpec";
import { findRate } from "./payerRatesStore";
import { getOrgPayers } from "./orgPayersStore";
import { getPolicy } from "./clientInsuranceStore";

/**
 * Where each claim form field is saved, and how to read it back.
 * The claim drawer shows only registry fields; this file is the one place that says where a value lives.
 *   - a key in PROPS lives on a property of the claim (the same one it always used)
 *   - "pd" fields live in claim.preauthDetails[key]
 *   - everything else lives in claim.extra[key], or claim.extra[groupKey][key] inside a group
 * Tables map their rows to the claim's own arrays (lines, diagnosisCodes, queries) or to claim.extra[key].
 */
interface Acc { get: (c: Claim) => any; set: (v: any, c: Claim) => Partial<Claim> }

const cap = (v: any) => (typeof v === "string" && v ? v[0].toUpperCase() + v.slice(1).toLowerCase() : v);
const FORM_OUT: Record<string, Claim["formType"]> = { professional: "Professional", institutional: "Institutional", dental: "Dental" };

const prop = <K extends keyof Claim>(k: K, from?: (v: any) => any): Acc => ({
  get: (c) => c[k],
  set: (v) => ({ [k]: from ? from(v) : v } as Partial<Claim>),
});

export const PROPS: Record<string, Acc> = {
  claim_number: prop("claimNumber"),
  claim_client: { get: (c) => c.clientId || c.patientId, set: (v) => ({ clientId: v, patientId: v }) },
  claim_appointment: prop("appointmentId", (v) => v || undefined),
  claim_encounters: { get: (c) => c.encounterIds || [], set: (v) => ({ encounterIds: Array.isArray(v) && v.length ? v : undefined }) },
  claim_invoice: prop("invoiceId", (v) => v || undefined),
  claim_type: { get: (c) => (c.formType || "Professional").toLowerCase(), set: (v) => ({ formType: FORM_OUT[String(v)] || "Professional" }) },
  claim_policy: prop("insuranceId", (v) => v || undefined),
  secondary_policy: prop("secondaryInsuranceId", (v) => v || undefined),
  preauth_needed: prop("preauthNeeded", (v) => Boolean(v)),
  prior_auth_number: prop("priorAuthNumber", (v) => v || undefined),
  client_name: prop("patientName"),
  patient_dob: prop("patientDob"),
  patient_sex: { get: (c) => (c.patientGender ? String(c.patientGender).toLowerCase() : ""), set: (v) => ({ patientGender: cap(v) as Claim["patientGender"] }) },
  client_phone: prop("patientPhone"),
  patient_address: prop("patientAddress"),
  payer_name: { get: (c) => c.payer?.name, set: (v, c) => ({ payer: { ...(c.payer || { id: String(v), payerId: "", type: "Private" as const }), name: v } }) },
  payer_id: { get: (c) => c.payer?.payerId, set: (v, c) => ({ payer: { ...(c.payer || { id: "", name: "", type: "Private" as const }), payerId: v } }) },
  tpa_name: prop("tpaName"),
  policy_number: prop("insuredId"),
  group_number: prop("groupNumber"),
  service_date: prop("serviceDate"),
  place_of_service: prop("placeOfService"),
  rendering_provider: prop("renderingProviderName"),
  rendering_npi: prop("renderingProviderNpi"),
  billing_name: prop("billingProviderName"),
  provider_npi: prop("billingProviderNpi"),
  billing_tax_id: prop("billingProviderTaxId"),
  billing_address: prop("billingProviderAddress"),
  facility: prop("facility"),
  admission_date: { get: (c) => c.admissionDate, set: (v, c) => ({ admissionDate: v || undefined, ...(c.region === "IN" && v ? { serviceDate: String(v).slice(0, 10) } : {}) }) },
  discharge_date: prop("dischargeDate", (v) => v || undefined),
  insurer_claim_no: prop("insurerClaimNo", (v) => v || undefined),
  us_insurer_claim_no: prop("insurerClaimNo", (v) => v || undefined),
  preauth_number: prop("preauthRef", (v) => v || undefined),
  initial_approved_amount: prop("initialApprovedAmount", (v) => (v === "" || v === undefined ? undefined : Number(v))),
  final_approved_amount: prop("finalApprovedAmount", (v) => (v === "" || v === undefined ? undefined : Number(v))),
  signed_preauth: prop("signedPreauth"),
  initial_approval_letter: prop("initialApprovalLetter"),
  final_approval_letter: prop("finalApprovalLetter"),
  final_bill_no: prop("invoiceNumber"),
  final_bill_amount: prop("finalBillAmount", (v) => (v === "" || v === undefined ? undefined : Number(v))),
  paid_amount: prop("amountPaid", (v) => Number(v) || 0),
  patient_responsibility: prop("patientResponsibility", (v) => (v === "" ? undefined : Number(v))),
  billed_amount: prop("totalCharge", (v) => Number(v) || 0),
  closure_reason: { get: (c) => c.closure?.reason, set: (v, c) => ({ closure: v ? { ...(c.closure || {}), reason: v } as any : undefined }) },
  closure_note: { get: (c) => c.closure?.note, set: (v, c) => ({ closure: c.closure ? { ...c.closure, note: v } : undefined }) },
  courier_date: { get: (c) => c.courier?.date, set: (v, c) => ({ courier: { ...(c.courier || {}), date: v || undefined } }) },
  courier_tracking: { get: (c) => c.courier?.trackingNo, set: (v, c) => ({ courier: { ...(c.courier || {}), trackingNo: v || undefined } }) },
};

const split = (v?: string) => (v ? v.split(/[,\s]+/).filter(Boolean) : []);

// ─── tables ──────────────────────────────────────
interface TableMap { read: (c: Claim) => any[]; write: (rows: any[], c: Claim) => Partial<Claim> }
const POINTERS = "ABCDEFGHIJKL".split("") as ClaimDiagnosisCode["pointer"][];

export const TABLES: Record<string, TableMap> = {
  diagnoses: {
    read: (c) => (c.diagnosisCodes || []).map((d, i) => ({ id: `dx-${i}`, letter: d.pointer, code: d.code, description: d.description, dx_type: d.type || (i === 0 ? "primary" : "additional") })),
    write: (rows) => ({ diagnosisCodes: rows.slice(0, 12).map((r, i) => ({ pointer: POINTERS[i], code: r.code || "", description: r.description || "", type: r.dx_type || (i === 0 ? "primary" : "additional") })) }),
  },
  service_lines: {
    read: (c) => {
      const orgPayers = getOrgPayers();
      const payerId =
        c.payer?.id ||
        orgPayers.find(
          (p) => p.name.trim().toLowerCase() === (c.payer?.name || "").trim().toLowerCase()
        )?.id;
      const pol: any = c.insuranceId ? getPolicy(c.insuranceId) : undefined;
      const plan = pol?.policyName || pol?.planName || pol?.planType;
      return (c.lines || []).map((l) => {
        const mods = l.modifiers ?? split(l.modifier);
        const units = Math.max(1, Number(l.units) || 1);
        const matched = findRate(
          payerId,
          l.cptCode,
          mods[0],
          plan,
          l.serviceDate || c.serviceDate
        );
        return {
          id: l.id,
          date: l.serviceDate,
          service: l.description,
          charge_head: l.chargeHead,
          code_system: l.codeSystem,
          code: l.cptCode,
          modifiers: mods,
          dx_pointers: l.diagnosisPointers ?? split(l.diagnosisPointer),
          revenue_code: l.revenueCode,
          tooth_number: l.toothNumber,
          tooth_surface: l.toothSurface,
          oral_cavity_area: l.oralArea,
          units: l.units,
          rate: l.rate ?? (l.units ? Math.round((l.chargeAmount / l.units) * 100) / 100 : l.chargeAmount),
          amount: l.chargeAmount,
          expected: matched ? `$${(matched.rate * units).toFixed(2)}` : "No rate",
        };
      });
    },
    write: (rows, c) => {
      const old = new Map((c.lines || []).map((l) => [l.id, l]));
      const lines: ClaimServiceLine[] = rows.map((r, i) => {
        const units = Math.max(1, Number(r.units) || 1);
        const rate = Number(r.rate) || 0;
        const prev = old.get(r.id);
        const dxp: string[] = (Array.isArray(r.dx_pointers) ? r.dx_pointers : split(r.dx_pointers)).slice(0, 4);
        const mods: string[] = (Array.isArray(r.modifiers) ? r.modifiers : split(r.modifiers)).slice(0, 4);
        return {
          ...(prev || {}), id: r.id || `ln-${Date.now()}-${i}`, serviceDate: r.date || "", cptCode: r.code || "", description: r.service || "",
          units, rate, chargeAmount: Math.round(units * rate * 100) / 100,
          modifiers: mods, modifier: mods.join(",") || undefined, diagnosisPointers: dxp, diagnosisPointer: dxp.join(", ") || "A",
          chargeHead: r.charge_head, codeSystem: r.code_system, revenueCode: r.revenue_code, toothNumber: r.tooth_number, toothSurface: r.tooth_surface, oralArea: r.oral_cavity_area,
        } as ClaimServiceLine;
      });
      return { lines, totalCharge: lines.reduce((s, l) => s + (l.chargeAmount || 0), 0) };
    },
  },
  claim_queries: {
    read: (c) => (c.queries || []).map((q) => ({ id: q.id, round: q.round, asked_on: q.askedOn, question: q.asked, reply: q.reply, replied_on: q.repliedOn, files: q.attachments })),
    write: (rows, c) => {
      const old = new Map((c.queries || []).map((q) => [q.id, q]));
      return { queries: rows.map((r, i) => ({ ...(old.get(r.id) || {}), id: r.id || `q-${Date.now()}-${i}`, round: r.round || "preauth", askedOn: r.asked_on || "", asked: r.question || "", reply: r.reply || undefined, repliedOn: r.reply ? (r.replied_on || old.get(r.id)?.repliedOn || new Date().toISOString().slice(0, 10)) : undefined, attachments: r.files })) as any };
    },
  },
  chronic_illness: {
    read: (c) => (((c.preauthDetails as any)?.chronic_illness as any[]) || []),
    write: (rows, c) => ({ preauthDetails: { ...(c.preauthDetails || {}), chronic_illness: rows } as any }),
  },
  procedures: {
    read: (c) => (c.extra?.procedures as any[]) || [],
    write: (rows, c) => ({ extra: { ...(c.extra || {}), procedures: rows } }),
  },
};

// ─── leaves ──────────────────────────────────────
const isGroup = (n?: SpecNode) => n?.t === "group";

/** The saved value of one field, or of one child inside a group. */
export function readLeaf(c: Claim, key: string, node?: SpecNode, parent?: SpecNode): any {
  if (!parent && PROPS[key]) return PROPS[key].get(c);
  if (parent && PROPS[key]) return PROPS[key].get(c);
  if (node?.saved === "pd") return (c.preauthDetails as any)?.[key];
  const x = c.extra || {};
  return parent ? x[parent.k]?.[key] : x[key];
}

export function writeLeaf(c: Claim, key: string, value: any, node?: SpecNode, parent?: SpecNode): Partial<Claim> {
  if (PROPS[key]) return PROPS[key].set(value, c);
  if (node?.saved === "pd") return { preauthDetails: { ...(c.preauthDetails || {}), [key]: value } as any };
  const x = c.extra || {};
  if (parent) return { extra: { ...x, [parent.k]: { ...(x[parent.k] || {}), [key]: value } } };
  return { extra: { ...x, [key]: value } };
}

/** Saved values of every field, shaped the way the registry renders them (a group is an object, a table an array). */
export function savedFormValues(c: Claim): Record<string, any> {
  const out: Record<string, any> = {};
  for (const s of CLAIM_SPEC) for (const n of s.nodes) {
    if (n.t === "group") {
      const g: Record<string, any> = {};
      for (const k of n.kids || []) g[k.k] = readLeaf(c, k.k, k, n);
      out[n.k] = g;
    } else if (n.t === "table" || n.t === "group_repeatable") {
      out[n.k] = TABLES[n.k] ? TABLES[n.k].read(c) : (c.extra?.[n.k] as any[]) || [];
    } else out[n.k] = readLeaf(c, n.k, n);
  }
  return out;
}

/** Apply an edit of one registry field (leaf, group object, or table rows) to the claim. Returns only what changed. */
export function claimPatchFromField(c: Claim, key: string, value: any): Partial<Claim> | null {
  const node = specNode(key);
  if (!node) return null;
  let work: Claim = { ...c };
  const apply = (p: Partial<Claim>) => { work = { ...work, ...p }; };
  if (node.t === "table" || node.t === "group_repeatable" || node.display === "table") {
    const rows = Array.isArray(value) ? value : [];
    apply(TABLES[key] ? TABLES[key].write(rows, work) : { extra: { ...(work.extra || {}), [key]: rows } });
  } else if (isGroup(node)) {
    for (const k of node.kids || []) {
      if (!value || !(k.k in value)) continue;
      if (k.ro) continue;
      if (value[k.k] === readLeaf(work, k.k, k, node)) continue;
      apply(writeLeaf(work, k.k, value[k.k], k, node));
    }
  } else apply(writeLeaf(work, key, value, node));
  const patch: Record<string, any> = {};
  for (const k of Object.keys(work) as (keyof Claim)[]) if (work[k] !== c[k]) patch[k as string] = work[k];
  return patch as Partial<Claim>;
}

/** Flat map of every leaf value (group children included), for rules like "related_auto is Yes". */
export function flatFormValues(values: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(values)) {
    out[k] = v;
    if (specNode(k)?.t === "group" && v && typeof v === "object") Object.assign(out, v);
  }
  return out;
}
