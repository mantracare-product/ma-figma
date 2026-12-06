/**
 * workspaceBillingDetailsStore.ts
 * Per-workspace storage for Payment Methods, Billing Address, and Transaction History.
 * Newly created organizations start completely empty (no fake cards, addresses, or transactions)
 * unless they completed payment via /payment or added them in /settings/billing.
 */

export interface SavedPaymentMethod {
  id: string;
  provider: string;
  last4: string;
  expiryDate: string;
  cardholderName?: string;
  isDefault: boolean;
}

export interface WorkspaceBillingAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  billingName?: string;
  billingEmail?: string;
}

export interface WorkspaceTransactionItem {
  id: string;
  transactionId: string;
  date: string;
  category: string;
  description: string;
  amount: string;
  status: string;
  invoiceId: string;
}

const PM_KEY = "mantra_workspace_payment_methods_v1";
const ADDR_KEY = "mantra_workspace_billing_address_v1";
const TX_KEY = "mantra_workspace_transactions_v1";
export const WORKSPACE_BILLING_DETAILS_EVENT = "mantra_workspace_billing_details_changed";

function readMap<T>(key: string): Record<string, T> {
  try {
    if (typeof window === "undefined") return {};
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeMap<T>(key: string, map: Record<string, T>): void {
  try {
    if (typeof window !== "undefined") {
      localStorage.setItem(key, JSON.stringify(map));
      window.dispatchEvent(new CustomEvent(WORKSPACE_BILLING_DETAILS_EVENT));
    }
  } catch {}
}

export function detectCardProvider(cardNumber: string): string {
  const digits = (cardNumber || "").replace(/\D/g, "");
  if (!digits) return "";
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2(2[2-9][1-9]|2[3-9]|[3-6]|7[01]|720))/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "Amex";
  if (/^(6011|65|64[4-9]|622)/.test(digits)) return "Discover";
  if (/^(50|60|65|81|82)/.test(digits)) return "RuPay";
  return "Card";
}

export function getWorkspacePaymentMethods(workspaceId: string): SavedPaymentMethod[] {
  if (!workspaceId) return [];
  const map = readMap<SavedPaymentMethod[]>(PM_KEY);
  return Array.isArray(map[workspaceId]) ? map[workspaceId] : [];
}

export function saveWorkspacePaymentMethods(workspaceId: string, methods: SavedPaymentMethod[]): void {
  if (!workspaceId) return;
  const map = readMap<SavedPaymentMethod[]>(PM_KEY);
  map[workspaceId] = methods;
  writeMap(PM_KEY, map);
}

export function addWorkspacePaymentMethod(
  workspaceId: string,
  method: Omit<SavedPaymentMethod, "id">
): SavedPaymentMethod[] {
  const existing = getWorkspacePaymentMethods(workspaceId);
  const next: SavedPaymentMethod[] = [
    ...existing.map((m) => (method.isDefault ? { ...m, isDefault: false } : m)),
    {
      ...method,
      id: `pm-${Date.now()}`,
      isDefault: existing.length === 0 ? true : method.isDefault,
    },
  ];
  saveWorkspacePaymentMethods(workspaceId, next);
  return next;
}

export function getWorkspaceBillingAddress(workspaceId: string): WorkspaceBillingAddress | null {
  if (!workspaceId) return null;
  const map = readMap<WorkspaceBillingAddress>(ADDR_KEY);
  return map[workspaceId] || null;
}

export function saveWorkspaceBillingAddress(
  workspaceId: string,
  address: WorkspaceBillingAddress
): void {
  if (!workspaceId) return;
  const map = readMap<WorkspaceBillingAddress>(ADDR_KEY);
  map[workspaceId] = address;
  writeMap(ADDR_KEY, map);
}

export function getWorkspaceTransactions(workspaceId: string): WorkspaceTransactionItem[] {
  if (!workspaceId) return [];
  const map = readMap<WorkspaceTransactionItem[]>(TX_KEY);
  return Array.isArray(map[workspaceId]) ? map[workspaceId] : [];
}

export function recordWorkspaceTransaction(
  workspaceId: string,
  tx: Omit<WorkspaceTransactionItem, "id" | "transactionId" | "invoiceId" | "date"> & {
    date?: string;
    transactionId?: string;
    invoiceId?: string;
  }
): WorkspaceTransactionItem[] {
  const existing = getWorkspaceTransactions(workspaceId);
  const item: WorkspaceTransactionItem = {
    id: `tx-${Date.now()}`,
    transactionId: tx.transactionId || `TXN-${Math.floor(100000 + Math.random() * 900000)}`,
    invoiceId: tx.invoiceId || `INV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
    date:
      tx.date ||
      new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    category: tx.category,
    description: tx.description,
    amount: tx.amount,
    status: tx.status,
  };
  const next = [item, ...existing];
  const map = readMap<WorkspaceTransactionItem[]>(TX_KEY);
  map[workspaceId] = next;
  writeMap(TX_KEY, map);
  return next;
}
