import type { Claim } from "./claimsStore";
import { CLAIM_SPEC, specNode, type SpecNode } from "./claimFormSpec";
import { savedFormValues, readLeaf, flatFormValues, TABLES } from "./claimFieldBinding";
import { resolveClaimBind, sourceOf, SOURCE_LABEL, totalClaimedOf } from "./claimBindSources";
import { isVisibleWhen } from "./fieldVisibility";
import { regionOf } from "./regionMoney";
import { getOrgPayers } from "./orgPayersStore";
import { workflowOfClaim } from "./claimWorkflows";
import { findInsurer } from "./insurerDirectory";
import type { BindInfo } from "../app/components/fields/FieldBindContext";

/**
 * Everything the claim drawer needs to draw the form: the values (with bound fields filled from their sources),
 * which fields are read-only and why, and the context the visibility rules test.
 */
const empty = (v: any) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

export type LockKey = "submitted_at" | "preauth_sent_at" | "final_sent_at";

export function claimRegion(c: Claim): "IN" | "US" {
  if (c.region) return c.region;
  const name = (c.payer?.name || "").toLowerCase();
  const rec: any = getOrgPayers().find((p) => p.name.toLowerCase() === name);
  return rec?.region === "IN" || rec?.region === "US" ? rec.region : regionOf();
}

/** The value of a field wherever it sits in the form (top level or inside a group). */
export function leafAnywhere(c: Claim, key: string): any {
  for (const s of CLAIM_SPEC) for (const n of s.nodes) {
    if (n.k === key) return readLeaf(c, key, n);
    const kid = n.kids?.find((k) => k.k === key);
    if (n.t === "group" && kid) return readLeaf(c, key, kid, n);
  }
  return undefined;
}

/** "FIRST_SENT" and "@firstSentFinal" name different fields in the US and in India. */
export function lockField(lock: string | undefined, region: "IN" | "US"): LockKey | undefined {
  if (!lock) return undefined;
  if (lock === "FIRST_SENT") return region === "IN" ? "preauth_sent_at" : "submitted_at";
  if (lock === "@firstSentFinal") return region === "IN" ? "final_sent_at" : "submitted_at";
  return lock as LockKey;
}
export const isLocked = (c: Claim, lock: string | undefined) => {
  const f = lockField(lock, claimRegion(c));
  return !!f && !empty(leafAnywhere(c, f));
};

export function claimIsSent(c: Claim): boolean {
  return !empty(leafAnywhere(c, claimRegion(c) === "IN" ? "preauth_sent_at" : "submitted_at"));
}

export function formContext(c: Claim): Record<string, any> {
  const region = claimRegion(c);
  const payerRec: any = getOrgPayers().find((p) => p.name.toLowerCase() === (c.payer?.name || "").toLowerCase());
  const dir: any = findInsurer(c.payer?.payerId, c.payer?.name);
  const status = String(c.status || "").toLowerCase();
  const wfName = (workflowOfClaim({ workflowId: c.workflowId })?.name || "").toLowerCase();
  const derivedUsForm =
    wfName.includes("ub-04") || wfName.includes("ub04") || wfName.includes("institutional")
      ? "institutional"
      : wfName.includes("ada") || wfName.includes("dental")
      ? "dental"
      : (c.formType || "professional").toLowerCase();
  return {
    "@region": region,
    "@claimForm": region === "IN" ? (wfName.includes("reimbursement") ? "reimbursement" : "cashless") : derivedUsForm,
    "@sent": claimIsSent(c),
    "@needsHardCopy": !!(payerRec?.hardCopyRequired || dir?.hardCopy || dir?.hardCopyRequired),
    "@closed": status === "denied" || status === "cancelled",
  };
}

let OWN_ONLY = false;
const firstLive = (paths: string | string[] | undefined, c: Claim) => {
  if (OWN_ONLY) return undefined;
  for (const p of ([] as string[]).concat(paths || [])) { const v = resolveClaimBind(p, c); if (!empty(v)) return { v, path: p }; }
  return undefined;
};

const defaultOf = (n: SpecNode, c: Claim) => {
  if (n.k === "patient_signature") return undefined;
  return n.def;
};

export interface FormModel {
  values: Record<string, any>;
  bind: Record<string, BindInfo>;
  readOnlyKeys: string[];
  vis: Record<string, any>;
}

export function buildFormModel(c: Claim, onOpen?: (source: string) => void): FormModel {
  const region = claimRegion(c);
  const saved = savedFormValues(c);
  const values: Record<string, any> = {};
  const bind: Record<string, BindInfo> = {};
  const readOnlyKeys: string[] = [];
  const ctx = formContext(c);

  const lockedSection = (lock?: string) => isLocked(c, lock);
  const copyOf = (lock?: string): Record<string, any> | undefined => {
    const f = lockField(lock, region);
    return f ? c.sentCopies?.[f] : undefined;
  };

  const leaf = (n: SpecNode, parent: SpecNode | undefined, sectionLock?: string): any => {
    const stored = parent ? saved[parent.k]?.[n.k] : saved[n.k];
    const lock = sectionLock;
    const exempt = parent?.k === "resubmission_group" || (parent?.k === "maternity_group" && !isLocked(c, "final_sent_at"));
    const locked = !exempt && lockedSection(lock);
    const copy = copyOf(lock);
    if (locked && copy && n.k in copy) {
      bind[n.k] = { label: n.bind ? "Sent" : undefined, readOnly: true };
      return copy[n.k];
    }
    if (n.bind) {
      const live = firstLive(n.bind, c);
      const ro = n.ro || locked;
      if (n.bind && ([] as string[]).concat(n.bind).every((p) => sourceOf(p) === "calc" || sourceOf(p) === "payments" || sourceOf(p) === "invoice")) {
        bind[n.k] = { label: SOURCE_LABEL[sourceOf(([] as string[]).concat(n.bind)[0])], readOnly: true };
        return live ? live.v : (empty(stored) ? "" : stored);
      }
      if (live && !locked) { bind[n.k] = { label: SOURCE_LABEL[sourceOf(live.path)], readOnly: true, onOpen: onOpen ? () => onOpen(sourceOf(live.path)) : undefined }; return live.v; }
      if (!empty(stored)) { bind[n.k] = { readOnly: !!ro }; return stored; }
      bind[n.k] = { readOnly: !!ro };
      return n.def ?? "";
    }
    if (n.ro || locked) bind[n.k] = { readOnly: true };
    return empty(stored) ? (defaultOf(n, c) ?? stored ?? "") : stored;
  };

  for (const s of CLAIM_SPEC) {
    const secLocked = lockedSection(s.lock);
    for (const n of s.nodes) {
      if (n.t === "group") {
        if (n.display === "table") {
          if (Array.isArray(saved[n.k])) {
            values[n.k] = saved[n.k];
          } else {
            const g: Record<string, any> = {};
            let hasAny = false;
            for (const k of n.kids || []) {
              const val = leaf(k, n, s.lock);
              g[k.k] = val;
              if (!empty(val)) hasAny = true;
            }
            values[n.k] = hasAny ? [g] : [];
          }
        } else {
          const g: Record<string, any> = {};
          for (const k of n.kids || []) g[k.k] = leaf(k, n, s.lock);
          values[n.k] = g;
        }
      } else if (n.t === "table" || n.t === "group_repeatable") {
        const lock = n.lock || s.lock;
        const stored: any[] = saved[n.k] || [];
        let rows = stored;
        let ro = lockedSection(lock) || !!n.kids?.every((k) => k.ro);
        const live = n.bind ? firstLive(n.bind, c) : undefined;
        if (live && Array.isArray(live.v) && live.v.length && !lockedSection(lock) && (n.k === "diagnoses" ? !!c.encounterIds?.length : true)) {
          rows = live.v; ro = true;
          bind[n.k] = { label: SOURCE_LABEL[sourceOf(live.path)], readOnly: true };
        }
        if (n.k === "service_lines" && c.encounterIds?.length) { ro = true; bind[n.k] = { label: SOURCE_LABEL.encounters, readOnly: true }; }
        if (n.k === "diagnoses" || n.k === "procedures") if (c.encounterIds?.length) ro = ro || false;
        values[n.k] = rows;
        if (ro) readOnlyKeys.push(n.k);
      } else {
        values[n.k] = leaf(n, undefined, s.lock);
        if (bind[n.k]?.readOnly || secLocked || n.ro) readOnlyKeys.push(n.k);
      }
      if (secLocked && !readOnlyKeys.includes(n.k) && n.k !== "resubmission_group" && n.k !== "maternity_group") readOnlyKeys.push(n.k);
    }
  }
  // Total claimed and the estimate never come from typing
  if (!values.billed_amount && values.billed_amount !== 0) values.billed_amount = totalClaimedOf(c);
  // Cashless India claims have no claim form field
  if (region === "IN") values.claim_type = "";
  const vis = { ...flatFormValues(values), ...ctx };
  return { values, bind, readOnlyKeys, vis };
}

/** Copy every visible value now, so a later change in the contact or policy never rewrites a sent claim. */
export function snapshotValues(c: Claim, ownOnly = false): Record<string, any> {
  OWN_ONLY = ownOnly;
  let m: FormModel;
  try { m = buildFormModel({ ...c, sentCopies: undefined }); } finally { OWN_ONLY = false; }
  const out: Record<string, any> = {};
  for (const s of CLAIM_SPEC) for (const n of s.nodes) {
    if (s.rule && !isVisibleWhen(s.rule, m.vis)) continue;
    if (n.rule && !isVisibleWhen(n.rule, m.vis)) continue;
    if (n.t === "group") for (const k of n.kids || []) { if (k.rule && !isVisibleWhen(k.rule, m.vis)) continue; out[k.k] = m.values[n.k]?.[k.k]; }
    else out[n.k] = m.values[n.k];
  }
  return out;
}

export { TABLES, specNode };
