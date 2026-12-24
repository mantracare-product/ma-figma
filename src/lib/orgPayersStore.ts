import { INDIA_PAYERS, POPULAR_PAYERS, type ClaimPayer } from "./claimsStore";

/**
 * The payers the organization bills (Claims > Payers). Starts from the built-in US and India payer lists, then
 * the clinic can add, edit and remove its own. Contact emails live in the insurer directory, not here.
 */
export interface OrgPayer extends ClaimPayer {
  region: "US" | "IN";
  policies?: string[];
  createdAt?: string;
}

export const ORG_PAYERS_KEY = "mantra_org_payers_v1";
export const ORG_PAYERS_EVENT = "mantra_org_payers_changed";

const DEFAULT_PAYER_POLICIES = ["Gold PPO", "Silver HMO", "HDHP Saver"];

const seed = (): OrgPayer[] => [
  ...POPULAR_PAYERS.map((p) => ({ ...p, region: "US" as const, policies: DEFAULT_PAYER_POLICIES })),
  ...INDIA_PAYERS.map((p) => ({ ...p, region: "IN" as const, policies: ["Individual Health", "Family Floater", "Corporate Group"] })),
];

export function getOrgPayers(): OrgPayer[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(ORG_PAYERS_KEY) || "null");
    if (!Array.isArray(parsed)) return seed();
    // A list saved before contact details existed gets them from the sample payers, without touching anything typed in
    const base = new Map(seed().map((p) => [p.id, p]));
    return parsed.map((p: OrgPayer) => {
      const b = base.get(p.id);
      return b ? { ...p, address: p.address ?? b.address, contactPhone: p.contactPhone ?? b.contactPhone, contactEmail: p.contactEmail ?? b.contactEmail } : p;
    });
  } catch {
    return seed();
  }
}

function write(list: OrgPayer[]) {
  localStorage.setItem(ORG_PAYERS_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(ORG_PAYERS_EVENT));
}

export function saveOrgPayer(p: OrgPayer): OrgPayer[] {
  const list = getOrgPayers();
  const i = list.findIndex((x) => x.id === p.id);
  const next = i >= 0 ? list.map((x, k) => (k === i ? p : x)) : [...list, { ...p, createdAt: new Date().toISOString() }];
  write(next);
  return next;
}

export function deleteOrgPayer(id: string): OrgPayer[] {
  const next = getOrgPayers().filter((x) => x.id !== id);
  write(next);
  return next;
}

export const newPayerId = () => `payer-${Date.now().toString(36)}`;
