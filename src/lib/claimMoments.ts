import type { Claim } from "./claimsStore";
import type { Process } from "./useProcessStore";
import { CLAIM_SPEC, CLAIM_LISTS, type Moment, type SpecNode, type SpecSection } from "./claimFormSpec";
import { buildFormModel, claimRegion } from "./claimFormModel";
import { isVisibleWhen } from "./fieldVisibility";
import { writeLeaf, TABLES } from "./claimFieldBinding";
import type { MissingRequiredField } from "./processFieldValidation";

/**
 * Stages to moments. A moment is a point in a claim's life when some fields must be filled
 * (sent, approved, closed). Stages are matched by their id in the workflow store (the stage's systemCategory,
 * which is the stage id for the built-in claim workflows), never by their display name.
 */
const ORDER: Moment[] = ["PREAUTH", "PREAUTH_OK", "FINAL", "FINAL_OK"];

export function claimMoment(workflow: Pick<Process, "stages"> | undefined, stageId: string | undefined, region: "IN" | "US"): Moment | null {
  const st: any = workflow?.stages?.find((s) => String(s.id) === String(stageId));
  if (!st) return null;
  const cat = String(st.systemCategory || st.id);
  if (cat === "denied" || cat === "cancelled") return "CLOSED";
  if (region === "US") return cat === "ready" || cat === "submitted" || cat === "ins-3" ? "SUBMIT" : null;
  switch (cat) {
    case "preauth": return "PREAUTH";
    case "initial_approval": return "PREAUTH_OK";
    case "ready": case "submitted": case "dispatch": return "FINAL";
    case "final_approval": return "FINAL_OK";
  }
  return null;
}

/** Every moment a move passes through. A move to Denied or Cancelled checks only CLOSED. */
export function momentsFor(workflow: Pick<Process, "stages"> | undefined, fromId: string | undefined, toId: string, region: "IN" | "US"): Moment[] {
  const to = claimMoment(workflow, toId, region);
  if (to === "CLOSED") return ["CLOSED"];
  const stages = workflow?.stages || [];
  const a = Math.max(0, stages.findIndex((s) => String(s.id) === String(fromId)));
  const b = stages.findIndex((s) => String(s.id) === String(toId));
  if (b <= a) return [];
  const out: Moment[] = [];
  for (let i = a + 1; i <= b; i++) {
    const m = claimMoment(workflow, stages[i].id, region);
    if (m && m !== "CLOSED" && !out.includes(m)) out.push(m);
  }
  return out;
}

const empty = (v: any) => v === undefined || v === null || v === "" || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.length === 0);
const optionLabel = (list: string | undefined, v: any) => (list ? CLAIM_LISTS[list]?.find(([val]) => val === v)?.[1] : undefined) ?? v;

export interface MissingItem extends MissingRequiredField {
  node: SpecNode;
  /** Group key or table key. */
  parent?: SpecNode;
  row?: number;
  /** The unsent packet this belongs to, "bill" for fields only the final bill can fill. */
  bill?: boolean;
}

/** Does this node's moment fire for the moments being crossed? */
const fires = (n: SpecNode, moments: Moment[], region: "IN" | "US", section: SpecSection): boolean => {
  const req = n.req;
  if (!req || req === "ALWAYS" || req === "ROW") return false;
  const first: Moment = region === "IN" ? "PREAUTH" : "SUBMIT";
  const eff: Moment = req === "FIRST" || req === "SHOWN" ? (section.id === "sec-clm-preauth" || region === "IN" ? first : "SUBMIT") : req;
  return moments.includes(eff);
};

/** Fields still empty for the given moments. Hidden fields are never required. Old claims are never checked on open. */
export function missingForMoments(claim: Claim, moments: Moment[]): MissingItem[] {
  if (!moments.length) return [];
  const region = claimRegion(claim);
  const m = buildFormModel(claim);
  // Judge what will be on screen once the move is done: the packets are sent, and fields this move asks for will be filled
  const vis: Record<string, any> = { ...m.vis };
  const stamp: Partial<Record<Moment, string>> = { PREAUTH: "preauth_sent_at", SUBMIT: "submitted_at", FINAL: "final_sent_at" };
  // A later moment means the earlier packets are already out
  const earlier: Partial<Record<Moment, string[]>> = {
    PREAUTH: ["preauth_sent_at"], PREAUTH_OK: ["preauth_sent_at"], FINAL: ["preauth_sent_at", "final_sent_at"], FINAL_OK: ["preauth_sent_at", "final_sent_at"], SUBMIT: ["submitted_at"],
  };
  for (const mo of moments) {
    for (const k of earlier[mo] || []) if (!vis[k]) vis[k] = true;
    if (mo !== "CLOSED") vis["@sent"] = true;
    if (mo === "CLOSED") vis["@closed"] = true;
  }
  void stamp;
  for (const s of CLAIM_SPEC) for (const n of s.nodes) for (const k of n.kids || [n]) {
    if (fires(k, moments, region, s) && !vis[k.k]) vis[k.k] = "__pending__";
  }
  const out: MissingItem[] = [];
  const closedOnly = moments.length === 1 && moments[0] === "CLOSED";
  for (const s of CLAIM_SPEC) {
    if (s.rule && !isVisibleWhen(s.rule, vis)) continue;
    for (const n of s.nodes) {
      if (n.rule && !isVisibleWhen(n.rule, vis)) continue;
      if (n.t === "group") {
        for (const k of n.kids || []) {
          if (k.rule && !isVisibleWhen(k.rule, vis)) continue;
          if (!fires(k, moments, region, s)) continue;
          if (empty(m.values[n.k]?.[k.k]) && m.values[n.k]?.[k.k] !== 0 && m.values[n.k]?.[k.k] !== false) {
            out.push({ key: k.k, label: k.l, sectionId: s.id, sectionTitle: s.title, node: k, parent: n, bill: k.k.startsWith("final_bill") });
          }
        }
      } else if (n.t === "table" || n.t === "group_repeatable") {
        const rows: any[] = m.values[n.k] || [];
        if (fires(n, moments, region, s) && rows.length === 0) {
          out.push({ key: n.k, label: n.l, sectionId: s.id, sectionTitle: s.title, node: n, bill: n.k === "service_lines" && region === "IN" });
        }
        rows.forEach((row, i) => {
          for (const k of n.kids || []) {
            if (k.rule && !isVisibleWhen(k.rule, vis)) continue;
            const needs = k.req === "ROW" || fires(k, moments, region, s);
            if (needs && empty(row[k.k]) && row[k.k] !== 0) {
              out.push({ key: `${n.k}::${i}::${k.k}`, label: `${n.l} row ${i + 1}: ${k.l}`, sectionId: s.id, sectionTitle: s.title, node: k, parent: n, row: i });
            }
          }
        });
      } else if (fires(n, moments, region, s) || (closedOnly && n.req === "CLOSED")) {
        const v = m.values[n.k];
        if (empty(v) && v !== 0 && v !== false) out.push({ key: n.k, label: n.l, sectionId: s.id, sectionTitle: s.title, node: n, bill: n.k === "claim_invoice" });
      }
    }
  }
  return out;
}

/** Plain field definitions for the missing items, so the existing RequiredFieldsModal can draw the same inputs. */
export function virtualFieldsFor(items: MissingItem[]): any[] {
  return items.map((it, i) => ({
    id: -(1000 + i), key: it.key, label: it.label, module: "claim", source: "system", createdAt: 0, showAlways: true,
    inputType: ["icd_code", "cpt_code"].includes(it.node.t) ? "text" : it.node.t,
    options: it.node.list ? CLAIM_LISTS[it.node.list].map(([value, label], n) => ({ id: n + 1, label, value })) : undefined,
    ...(it.node.t === "multiselect" ? { selectionMode: "multiple" } : {}),
  }));
}

/** Save what the user typed in the required-fields prompt to the same places the drawer writes. */
export function applyFilledValues(claim: Claim, filled: Record<string, any>, items: MissingItem[]): Claim {
  let work = { ...claim };
  const rowEdits: Record<string, Record<number, Record<string, any>>> = {};
  for (const it of items) {
    if (!(it.key in filled) || empty(filled[it.key])) continue;
    if (it.row !== undefined && it.parent) {
      (rowEdits[it.parent.k] ||= {})[it.row] = { ...(rowEdits[it.parent.k]?.[it.row] || {}), [it.node.k]: filled[it.key] };
    } else work = { ...work, ...writeLeaf(work, it.node.k, filled[it.key], it.node, it.parent) };
  }
  for (const [tableKey, rows] of Object.entries(rowEdits)) {
    const model = buildFormModel(work);
    const next = ((model.values[tableKey] as any[]) || []).map((r, i) => ({ ...r, ...(rows[i] || {}) }));
    work = { ...work, ...(TABLES[tableKey] ? TABLES[tableKey].write(next, work) : { extra: { ...(work.extra || {}), [tableKey]: next } }) };
  }
  return work;
}

export { optionLabel };

// ─── locking ─────────────────────────────────────
import { snapshotValues } from "./claimFormModel";
import { specNode, specChild } from "./claimFormSpec";

const SENT_FIELD: Partial<Record<Moment, [key: string, group: string]>> = {
  PREAUTH: ["preauth_sent_at", "initial_approval_group"],
  SUBMIT: ["submitted_at", "us_result_group"],
  FINAL: ["final_sent_at", "final_approval_group"],
};

/**
 * A packet was sent: stamp the "sent on" field, save a copy of every visible value (bound ones included)
 * and let the sections that lock on it become read-only. Sending twice keeps the first copy.
 */
export function markSent(claim: Claim, moment: Moment, at = new Date().toISOString(), ownOnly = false): Claim {
  const f = SENT_FIELD[moment];
  if (!f) return claim;
  const [key, group] = f;
  const parent = specNode(group);
  const node = specChild(group, key);
  const already = (claim.extra?.[group] as any)?.[key];
  if (already) return claim;
  const copy = snapshotValues(claim, ownOnly);
  const withStamp = { ...claim, ...writeLeaf(claim, key, at, node, parent) } as Claim;
  return { ...withStamp, ...(moment === "SUBMIT" ? { submittedAt: at } : {}), sentCopies: { ...(claim.sentCopies || {}), [key]: copy } };
}
