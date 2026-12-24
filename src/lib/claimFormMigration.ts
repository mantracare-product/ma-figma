import type { Claim } from "./claimsStore";
import { getStoredClaims, saveClaim } from "./claimsStore";
import { CLAIM_SPEC } from "./claimFormSpec";
import { writeLeaf, readLeaf } from "./claimFieldBinding";
import { markSent, momentsFor } from "./claimMoments";
import { claimRegion } from "./claimFormModel";
import { getClaimWorkflows, workflowOfClaim } from "./claimWorkflows";
import { FIELD_REGISTRY_STORAGE_KEY, SECTION_REGISTRY_STORAGE_KEY } from "../app/context/FieldRegistryContext";

/**
 * One-time upgrade to the registry-driven claim form. Never deletes old data, and is safe to run twice:
 * each claim carries `extra.__formV2`, and the workspace carries a version flag.
 */
export const CLAIM_FORM_FLAG = "mantra_claim_form_v2_done";

const REMOVED_FIELDS = ["claim_region", "client_email", "supervising_provider", "referring_provider", "diagnosis_codes", "procedure_codes"];
const OLD_SECTIONS = ["sec-clm-stage", "sec-clm-billing"];

const specTopKeys = () => new Set(CLAIM_SPEC.flatMap((s) => s.nodes.map((n) => n.k)));
const specAllKeys = () => new Set(CLAIM_SPEC.flatMap((s) => s.nodes.flatMap((n) => [n.k, ...(n.kids || []).map((k) => k.k)])));
const specSectionIds = () => new Set(CLAIM_SPEC.map((s) => s.id));

const ILLNESS: Record<string, string> = { diabetes: "diabetes", heart_disease: "heart", hypertension: "hypertension", hyperlipidaemia: "hyperlipidaemia", osteoarthritis: "osteoarthritis", asthma_copd: "respiratory", cancer: "cancer", alcohol_drug_use: "substance", hiv_std: "hiv", other: "other" };
const TREATMENT: Record<string, string> = { medical: "medical", surgical: "surgical", intensive_care: "intensive", investigation: "investigation", non_allopathic: "nonallopathic" };
const defined = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ""));

/** Move the old card values into the new keys. Old keys stay where they are. */
export function migrateClaim(claim: Claim, customValues: Record<string, any> = {}): Claim {
  if (claim.extra?.__formV2) return claim;
  const old: any = claim.preauthDetails || {};
  const pd: Record<string, any> = { ...old };
  const est = old.estimate || {};
  Object.assign(pd, defined({
    complaint: old.complaintAndFindings, ailment_days: old.durationDays, first_consultation: old.firstConsultationDate, past_history: old.pastHistory,
    doctor_phone: old.doctorPhone, doctor_qualification: old.doctorQualification, doctor_registration_no: old.doctorRegistrationNo,
    admission_type: old.maternity ? "maternity" : old.admissionType, room_type: old.roomType, expected_days: old.expectedDays, icu_days: old.icuDays,
    est_room: est.roomPerDay, est_investigation: est.investigations, est_icu: est.icu, est_ot: est.ot, est_fees: est.professionalFees,
    est_medicines: est.medicines, est_other: est.other, est_package: est.package,
    attendant_phone: old.attendantPhone, patient_occupation: old.occupation, employee_id: old.employeeIdOrCorporate, family_physician_name: old.familyPhysician,
    has_injury: old.accident ? true : undefined, injury_date: old.accident?.dateOfInjury, police_reported: old.accident?.reportedToPolice, fir_no: old.accident?.firNo,
    substance_involved: old.accident?.alcoholOrSubstance,
    gravida: old.maternity?.g, para: old.maternity?.p, living: old.maternity?.l, abortions: old.maternity?.a, expected_delivery: old.maternity?.expectedDeliveryDate,
    treatment_line: Array.isArray(old.lineOfTreatment) ? old.lineOfTreatment.map((t: string) => TREATMENT[t] || t) : undefined,
  }));
  if (old.chronicIllness && !pd.chronic_illness) {
    pd.chronic_illness = Object.entries(old.chronicIllness).filter(([, v]: any) => v?.present).map(([k, v]: any, i) => ({ id: `ci-${i}`, condition: ILLNESS[k] || k, since: v.since || "" }));
  }
  const extra: Record<string, any> = { ...(claim.extra || {}) };
  const others: any[] = Array.isArray(extra.other_providers) ? [...extra.other_providers] : [];
  if (claim.supervisingProviderName && !others.some((r) => r.role === "DQ")) others.push({ id: "op-sup", role: "DQ", name: claim.supervisingProviderName, npi: "" });
  if (claim.referringProviderName && !others.some((r) => r.role === "DN")) others.push({ id: "op-ref", role: "DN", name: claim.referringProviderName, npi: "" });
  if (others.length) extra.other_providers = others;
  if ((old.surgeryName || old.procedureCode) && !(extra.procedures || []).length) extra.procedures = [{ id: "pr-0", code: "", name: old.surgeryName || old.procedureCode, side: "", date: "" }];
  let next: Claim = { ...claim, preauthDetails: pd as any, extra };
  // India admission time joins the date
  if (claim.region === "IN" && claim.admissionDate && old.admissionTime && !String(claim.admissionDate).includes("T")) next.admissionDate = `${claim.admissionDate}T${old.admissionTime}`;
  // Values asked for in the stage prompt and saved beside the claim: only into an empty place
  const keys = specAllKeys();
  for (const [k, v] of Object.entries(customValues)) {
    if (!keys.has(k) || v === "" || v === undefined || v === null) continue;
    for (const sec of CLAIM_SPEC) for (const n of sec.nodes) {
      const node = n.k === k ? n : n.kids?.find((x) => x.k === k);
      if (!node || node.t === "table" || node.t === "group_repeatable") continue;
      const parent = n.k === k ? undefined : n;
      const cur = readLeaf(next, k, node, parent);
      if (cur === undefined || cur === null || cur === "") next = { ...next, ...writeLeaf(next, k, v, node, parent) };
    }
  }
  next.extra = { ...(next.extra || {}), __formV2: true };
  return next;
}

/** A claim already past a "sent" stage gets its sent stamp and a copy made from its own old values. */
export function stampSentPackets(claim: Claim): Claim {
  try {
    const wf = workflowOfClaim(claim, getClaimWorkflows());
    const stages = wf?.stages || [];
    const idx = stages.findIndex((s) => s.id === claim.currentStageId);
    if (idx <= 0) return claim;
    const region = claimRegion(claim);
    let next = claim;
    const at = claim.submittedAt || claim.updatedAt || claim.createdAt || new Date().toISOString();
    for (const m of momentsFor(wf, stages[0].id, stages[idx].id, region)) if (m === "PREAUTH" || m === "SUBMIT" || m === "FINAL") next = markSent(next, m, at, true);
    return next;
  } catch { return claim; }
}

function upgradeRegistry(): void {
  try {
    const keep = specTopKeys();
    const oldGone = new Set([...REMOVED_FIELDS, ...keep, ...specAllKeys()]);
    const raw = localStorage.getItem(FIELD_REGISTRY_STORAGE_KEY);
    if (raw) {
      const reg = JSON.parse(raw);
      if (Array.isArray(reg.claim)) {
        reg.claim = reg.claim
          .filter((f: any) => !(f.source === "system" || oldGone.has(f.key)))
          .map((f: any) => (specSectionIds().has(f.sectionId) ? f : { ...f, sectionId: "sec-clm-links" }));
        localStorage.setItem(FIELD_REGISTRY_STORAGE_KEY, JSON.stringify(reg));
      }
    }
    const rawS = localStorage.getItem(SECTION_REGISTRY_STORAGE_KEY);
    if (rawS) {
      const secs = JSON.parse(rawS);
      if (Array.isArray(secs.claim)) {
        secs.claim = secs.claim.filter((s: any) => s.source === "custom" && !specSectionIds().has(s.id) && !OLD_SECTIONS.includes(s.id));
        localStorage.setItem(SECTION_REGISTRY_STORAGE_KEY, JSON.stringify(secs));
      }
    }
  } catch { }
}

export function upgradeClaimForm(): void {
  if (typeof localStorage === "undefined") return;
  try { if (localStorage.getItem(CLAIM_FORM_FLAG) === "1") return; } catch { return; }
  upgradeRegistry();
  for (const c of getStoredClaims()) {
    if (c.extra?.__formV2) continue;
    let custom: Record<string, any> = {};
    try { custom = JSON.parse(localStorage.getItem(`mantra_claim_fieldvalues_${c.id}`) || "{}"); } catch { }
    saveClaim(stampSentPackets(migrateClaim(c, custom)));
  }
  try { localStorage.setItem(CLAIM_FORM_FLAG, "1"); } catch { }
}
