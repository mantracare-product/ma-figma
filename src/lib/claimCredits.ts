/**
 * Credits for self-managed claims. A clinic working a claim itself can press a button that calls a
 * Mantra integration (eligibility check, pre-auth, claim submission, remittance). Each press spends credits.
 * Prototype: balance and log live in localStorage and the "integration" returns a canned result.
 * Mantra-managed claims never spend credits (they are billed by plan or percentage, outside this prototype).
 */

const KEY = "mantra_claim_credits_v1";
export const CREDITS_CHANGED_EVENT = "claimCredits_changed";
export const STARTING_CREDITS = 250;

export type CreditAction = "eligibility" | "preauth" | "submit" | "remittance";

export interface CreditActionDef {
  id: CreditAction;
  label: string;
  /** Short line under the button. */
  blurb: string;
  cost: number;
  /** Stage systemCategory this action belongs to. */
  stageCategory: string;
}

export const CREDIT_ACTIONS: CreditActionDef[] = [
  { id: "eligibility", label: "Verify eligibility", blurb: "Verify cover and benefits through the clearinghouse", cost: 5, stageCategory: "verified_coverage" },
  { id: "preauth", label: "Submit pre-auth", blurb: "Send the pre-authorisation request to the insurer", cost: 10, stageCategory: "preauth" },
  { id: "submit", label: "Submit claim", blurb: "Send the claim to the payer through the clearinghouse", cost: 10, stageCategory: "submitted" },
  { id: "remittance", label: "Fetch remittance", blurb: "Pull the payment advice (ERA) from the payer", cost: 5, stageCategory: "paid" },
];

export const actionsForStage = (systemCategory?: string) => CREDIT_ACTIONS.filter((a) => a.stageCategory === systemCategory);

export interface CreditLogItem {
  id: string;
  at: string;
  claimId: string;
  action: CreditAction;
  cost: number;
}

interface CreditState {
  balance: number;
  log: CreditLogItem[];
  /** Steps a clinic has switched off. Missing means on. */
  off?: Partial<Record<CreditAction, boolean>>;
}

function read(): CreditState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as CreditState;
  } catch {
    /* fall through */
  }
  return { balance: STARTING_CREDITS, log: [] };
}

function write(s: CreditState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full: keep going, the balance just will not persist */
  }
  window.dispatchEvent(new Event(CREDITS_CHANGED_EVENT));
}

export const getCredits = () => read().balance;
export const getCreditLog = () => read().log;
export const isActionEnabled = (a: CreditAction) => !read().off?.[a];

/** Turn a paid step on or off for the whole clinic. */
export function setActionEnabled(a: CreditAction, on: boolean) {
  const s = read();
  write({ ...s, off: { ...s.off, [a]: !on } });
}

/** Demo control: top up. */
export function addCredits(n: number) {
  const s = read();
  write({ ...s, balance: s.balance + n });
}

export type SpendResult = { ok: true; balance: number } | { ok: false; error: "insufficient"; balance: number; needed: number };

/** Spend credits for one integration call. Fails without charging when the balance is too low. */
export function spendCredits(action: CreditAction, claimId: string): SpendResult {
  const def = CREDIT_ACTIONS.find((a) => a.id === action)!;
  const s = read();
  if (s.off?.[action]) return { ok: false, error: "insufficient", balance: s.balance, needed: def.cost };
  if (s.balance < def.cost) return { ok: false, error: "insufficient", balance: s.balance, needed: def.cost };
  const item: CreditLogItem = { id: `cr-${Date.now()}-${Math.floor(Math.random() * 1000)}`, at: new Date().toISOString(), claimId, action, cost: def.cost };
  const next = { ...s, balance: s.balance - def.cost, log: [item, ...s.log].slice(0, 200) };
  write(next);
  return { ok: true, balance: next.balance };
}
