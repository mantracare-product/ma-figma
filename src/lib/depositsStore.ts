import { saveClientDocument, StoredClientDocument } from "./clientDocumentsStore";

export interface ClientDeposit {
  id: string;
  clientId: string;
  clientName: string;
  amount: number;
  remainingBalance: number;
  method: string;
  reference?: string;
  date: string;
  note?: string;
  receiptDocId?: string;
  createdAt: string;
}

const STORAGE_KEY = "mantra_client_deposits_v1";
export const DEPOSITS_CHANGED_EVENT = "mantra_deposits_changed";

function notify() {
  try {
    window.dispatchEvent(new Event(DEPOSITS_CHANGED_EVENT));
    window.dispatchEvent(new Event("mantra_payments_changed"));
  } catch {}
}

const SAMPLE_DEPOSITS: ClientDeposit[] = [
  {
    id: "DEP-100241",
    clientId: "cl-1",
    clientName: "Sarah Johnson",
    amount: 500,
    remainingBalance: 500,
    method: "Bank Transfer",
    reference: "NEFT-884210",
    date: "2026-12-10",
    note: "Advance retainer for upcoming consultations",
    createdAt: "2026-12-10T09:30:00.000Z",
  },
  {
    id: "DEP-100242",
    clientId: "cl-2",
    clientName: "Michael Chen",
    amount: 1200,
    remainingBalance: 750,
    method: "Card",
    reference: "CRD-55219",
    date: "2026-12-08",
    note: "Surgical package advance deposit",
    createdAt: "2026-12-08T14:15:00.000Z",
  },
  {
    id: "DEP-100243",
    clientId: "cl-3",
    clientName: "Emma Davis",
    amount: 300,
    remainingBalance: 300,
    method: "UPI",
    reference: "UPI-992014",
    date: "2026-12-05",
    note: "Prepaid therapy credit",
    createdAt: "2026-12-05T11:00:00.000Z",
  },
];

export function getStoredDeposits(): ClientDeposit[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_DEPOSITS));
      return SAMPLE_DEPOSITS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SAMPLE_DEPOSITS;
  } catch {
    return SAMPLE_DEPOSITS;
  }
}

function saveDeposits(list: ClientDeposit[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {}
  notify();
}

export function getClientDepositBalance(clientId: string): number {
  if (!clientId) return 0;
  return Math.round(
    getStoredDeposits()
      .filter((d) => d.clientId === clientId && d.remainingBalance > 0)
      .reduce((sum, d) => sum + d.remainingBalance, 0) * 100
  ) / 100;
}

export function generateDepositReceiptDocument(deposit: ClientDeposit): StoredClientDocument {
  const docId = `doc-dep-${deposit.id}`;
  const doc: StoredClientDocument = {
    id: docId,
    clientId: deposit.clientId,
    entityId: deposit.clientId,
    entityType: "client",
    name: `Deposit Receipt - ${deposit.id} (${deposit.clientName})`,
    category: "Deposit Receipts",
    fileType: "pdf",
    fileSize: "12 KB",
    uploadedDate: deposit.date,
    uploadedBy: "Billing",
    status: "Verified",
    notes: `Advance deposit of ${deposit.amount.toFixed(2)} received via ${deposit.method}${deposit.reference ? ` (Ref: ${deposit.reference})` : ""}.`,
    generatedContent: [
      `DEPOSIT RECEIPT`,
      `Receipt ID: ${deposit.id}`,
      `Date: ${deposit.date}`,
      `Client: ${deposit.clientName}`,
      `Amount Deposited: ${deposit.amount.toFixed(2)}`,
      `Payment Method: ${deposit.method}`,
      deposit.reference ? `Reference: ${deposit.reference}` : null,
      deposit.note ? `Notes: ${deposit.note}` : null,
      `Status: Verified (Available for future invoices)`,
    ]
      .filter(Boolean)
      .join("\n"),
  };
  saveClientDocument(doc);
  return doc;
}

export function addDeposit(input: {
  clientId: string;
  clientName: string;
  amount: number;
  method: string;
  reference?: string;
  date?: string;
  note?: string;
}): ClientDeposit {
  const now = new Date();
  const date = input.date || now.toISOString().split("T")[0];
  const amount = Math.round((Number(input.amount) || 0) * 100) / 100;
  const id = `DEP-${String(Date.now()).slice(-6)}`;
  const deposit: ClientDeposit = {
    id,
    clientId: input.clientId,
    clientName: input.clientName,
    amount,
    remainingBalance: amount,
    method: input.method || "Bank Transfer",
    reference: input.reference?.trim() || undefined,
    date,
    note: input.note?.trim() || undefined,
    createdAt: now.toISOString(),
  };

  const receiptDoc = generateDepositReceiptDocument(deposit);
  deposit.receiptDocId = receiptDoc.id;

  const list = getStoredDeposits();
  saveDeposits([deposit, ...list]);
  return deposit;
}

export function topUpDeposit(depositId: string, amount: number): ClientDeposit | null {
  const addAmt = Math.round((Number(amount) || 0) * 100) / 100;
  if (!depositId || addAmt <= 0) return null;
  const list = getStoredDeposits();
  let updated: ClientDeposit | null = null;
  const next = list.map((d) => {
    if (d.id !== depositId) return d;
    updated = {
      ...d,
      amount: Math.round((d.amount + addAmt) * 100) / 100,
      remainingBalance: Math.round((d.remainingBalance + addAmt) * 100) / 100,
    };
    return updated;
  });
  if (updated) saveDeposits(next);
  return updated;
}

export function consumeSelectedDeposits(
  depositIds: string[],
  amount: number
): { used: number; remaining: number; breakdown: Array<{ id: string; used: number }> } {
  let toDeduct = Math.round((Number(amount) || 0) * 100) / 100;
  if (!depositIds.length || toDeduct <= 0) return { used: 0, remaining: toDeduct, breakdown: [] };

  const list = getStoredDeposits();
  let used = 0;
  const breakdown: Array<{ id: string; used: number }> = [];

  for (const depId of depositIds) {
    if (toDeduct <= 0) break;
    const idx = list.findIndex((d) => d.id === depId);
    if (idx === -1) continue;
    const avail = Number(list[idx].remainingBalance) || 0;
    if (avail <= 0) continue;
    const take = Math.round(Math.min(avail, toDeduct) * 100) / 100;
    list[idx] = {
      ...list[idx],
      remainingBalance: Math.round((avail - take) * 100) / 100,
    };
    breakdown.push({ id: depId, used: take });
    used = Math.round((used + take) * 100) / 100;
    toDeduct = Math.round((toDeduct - take) * 100) / 100;
  }

  saveDeposits(list);
  return { used, remaining: toDeduct, breakdown };
}

export function consumeClientDeposit(clientId: string, amount: number): { used: number; remaining: number } {
  let toDeduct = Math.round((Number(amount) || 0) * 100) / 100;
  if (!clientId || toDeduct <= 0) return { used: 0, remaining: 0 };

  const list = getStoredDeposits();
  let used = 0;

  // FIFO deduction across oldest deposits first
  const orderedIndices = list
    .map((d, idx) => ({ d, idx }))
    .filter(({ d }) => d.clientId === clientId && d.remainingBalance > 0)
    .sort((a, b) => a.d.createdAt.localeCompare(b.d.createdAt));

  for (const { idx } of orderedIndices) {
    if (toDeduct <= 0) break;
    const avail = list[idx].remainingBalance;
    const take = Math.min(avail, toDeduct);
    list[idx] = {
      ...list[idx],
      remainingBalance: Math.round((avail - take) * 100) / 100,
    };
    used = Math.round((used + take) * 100) / 100;
    toDeduct = Math.round((toDeduct - take) * 100) / 100;
  }

  saveDeposits(list);
  const remaining = Math.round(
    list
      .filter((d) => d.clientId === clientId && d.remainingBalance > 0)
      .reduce((sum, d) => sum + d.remainingBalance, 0) * 100
  ) / 100;

  return { used, remaining };
}

export function refundDeposit(
  depositId: string,
  amount: number
): { refunded: number; remaining: number } | null {
  const refundAmt = Math.round((Number(amount) || 0) * 100) / 100;
  if (!depositId || refundAmt <= 0) return null;

  const list = getStoredDeposits();
  const idx = list.findIndex((d) => d.id === depositId);
  if (idx === -1) return null;

  const avail = Math.round((Number(list[idx].remainingBalance) || 0) * 100) / 100;
  const refunded = Math.round(Math.min(avail, refundAmt) * 100) / 100;
  if (refunded <= 0) return null;

  const remaining = Math.round((avail - refunded) * 100) / 100;
  list[idx] = { ...list[idx], remainingBalance: remaining };
  saveDeposits(list);
  return { refunded, remaining };
}
