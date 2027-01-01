import { jsPDF } from "jspdf";
import type { ClientInvoice } from "../app/types/invoiceTypes";
import { currentRegion, money } from "./claimsStore";
import { getClinicSettings } from "./clinicSettings";
import { whoPays } from "./invoiceWhoPays";

/** Money on an invoice follows the region: ₹1,25,000 for India, $1,250.00 for the US. */
export const invoiceMoney = (n: number) => money(currentRegion(), Number(n) || 0);

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

export function invoiceLines(inv: ClientInvoice) {
  return (inv.lineItems || []).map((l) => {
    const gross = (l.quantity || 0) * (l.unitPrice || 0) - (l.discountAmount || 0);
    const tax = gross * ((l.taxPercent || 0) / 100);
    return { description: l.description || "Item", qty: l.quantity || 0, rate: l.unitPrice || 0, tax: l.taxPercent || 0, total: gross + tax };
  });
}

/** What the invoice shows now. Read from the invoice itself so edits show straight away. */
export function invoiceView(inv: ClientInvoice) {
  const lines = invoiceLines(inv);
  const sub = lines.reduce((n, l) => n + l.qty * l.rate, 0);
  const total = inv.total ?? lines.reduce((n, l) => n + l.total, 0);
  const pays = whoPays({ ...inv, total }, []);
  return {
    lines,
    subtotal: inv.subtotal ?? sub,
    discount: inv.discountAmount || 0,
    couponCode: inv.couponCode,
    couponDiscount: inv.couponDiscountAmount || 0,
    tax: inv.taxAmount || 0,
    total,
    paid: inv.amountPaid || 0,
    insurance: pays.insurance,
    patient: pays.patient,
  };
}

export const invoiceTitle = (inv: Pick<ClientInvoice, "clientName" | "invoiceNumber" | "id">) => `${inv.clientName || "Client"} · ${inv.invoiceNumber || inv.id}`;

export function buildInvoiceHtml(inv: ClientInvoice): string {
  const v = invoiceView(inv);
  const clinic = getClinicSettings();
  const row = (a: string, b: string, bold = false) => `<tr><td colspan="3"></td><td class="l${bold ? " b" : ""}">${a}</td><td class="r${bold ? " b" : ""}">${b}</td></tr>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(invoiceTitle(inv))}</title><style>
  body{font-family:Outfit,Arial,sans-serif;color:#0f172a;margin:0;padding:28px;font-size:12px}
  h1{font-size:20px;margin:0 0 2px}.m{color:#64748b}.top{display:flex;justify-content:space-between;margin-bottom:22px}
  table{width:100%;border-collapse:collapse;margin-top:14px}th{text-align:left;background:#f1f5f9;padding:6px 8px;font-size:11px;text-transform:uppercase;color:#475569}
  td{padding:6px 8px;border-bottom:1px solid #e2e8f0}.r{text-align:right;font-variant-numeric:tabular-nums}.l{text-align:right;color:#475569}.b{font-weight:700}
  </style></head><body>
  <div class="top"><div><h1>Invoice ${esc(inv.invoiceNumber || inv.id)}</h1><div class="m">${esc(clinic.hospitalName)}<br>${esc(clinic.address)}</div></div>
  <div style="text-align:right"><div><b>${esc(String(inv.statusLabel || inv.status || "Draft"))}</b></div><div class="m">Issued ${esc(inv.issueDate || (inv.createdAt || "").slice(0, 10))}<br>Due ${esc(inv.dueDate || "")}</div></div></div>
  <div><div class="m">Bill to</div><b>${esc(inv.clientName)}</b><br>${esc(inv.clientEmail || "")} ${esc(inv.clientPhone || "")}<br>${esc(inv.billingAddress || "")}</div>
  <table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Tax</th><th class="r">Amount</th></tr></thead><tbody>
  ${v.lines.map((l) => `<tr><td>${esc(l.description)}</td><td class="r">${l.qty}</td><td class="r">${esc(invoiceMoney(l.rate))}</td><td class="r">${l.tax}%</td><td class="r">${esc(invoiceMoney(l.total))}</td></tr>`).join("") || `<tr><td colspan="5" class="m">No items yet</td></tr>`}
  ${row("Subtotal", esc(invoiceMoney(v.subtotal)))}${v.couponCode && v.couponDiscount ? row(`Coupon (${esc(v.couponCode)})`, "-" + esc(invoiceMoney(v.couponDiscount))) : ""}${v.discount ? row("Discount", "-" + esc(invoiceMoney(v.discount))) : ""}${v.tax ? row("Tax", esc(invoiceMoney(v.tax))) : ""}
  ${row("Total", esc(invoiceMoney(v.total)), true)}${v.insurance ? row("Insurance pays", esc(invoiceMoney(v.insurance))) + row("Patient pays", esc(invoiceMoney(v.patient))) : ""}
  ${v.paid ? row("Paid", esc(invoiceMoney(v.paid))) + row("Balance", esc(invoiceMoney(Math.max(0, v.total - v.paid))), true) : ""}
  </tbody></table>${inv.notes ? `<p class="m">${esc(inv.notes)}</p>` : ""}</body></html>`;
}

/** Plain PDF of the same invoice (the Download button). */
export function buildInvoicePdf(inv: ClientInvoice): jsPDF {
  const v = invoiceView(inv);
  const clinic = getClinicSettings();
  const d = new jsPDF({ unit: "mm", format: "a4" });
  const R = 192;
  // jsPDF's built-in fonts have no rupee sign, so amounts print as Rs
  const m = (n: number) => invoiceMoney(n).replace("₹", "Rs ");
  d.setFont("helvetica", "bold").setFontSize(16).text(`Invoice ${inv.invoiceNumber || inv.id}`, 18, 22);
  d.setFont("helvetica", "normal").setFontSize(9).setTextColor(100).text([clinic.hospitalName, clinic.address], 18, 28);
  d.text([`Issued ${inv.issueDate || (inv.createdAt || "").slice(0, 10)}`, `Due ${inv.dueDate || ""}`], R, 22, { align: "right" });
  d.setTextColor(0).setFont("helvetica", "bold").setFontSize(10).text(`Bill to: ${inv.clientName || ""}`, 18, 46);
  let y = 58;
  d.setFillColor(241, 245, 249).rect(18, y - 5, R - 18, 7, "F").setFontSize(8);
  d.text("ITEM", 20, y).text("QTY", 120, y, { align: "right" }).text("RATE", 150, y, { align: "right" }).text("AMOUNT", R - 2, y, { align: "right" });
  d.setFont("helvetica", "normal").setFontSize(9);
  v.lines.forEach((l) => {
    y += 8;
    d.text(String(l.description).slice(0, 60), 20, y).text(String(l.qty), 120, y, { align: "right" }).text(m(l.rate), 150, y, { align: "right" }).text(m(l.total), R - 2, y, { align: "right" });
  });
  y += 10;
  const row = (a: string, b: string, bold = false) => { d.setFont("helvetica", bold ? "bold" : "normal").text(a, 150, y, { align: "right" }).text(b, R - 2, y, { align: "right" }); y += 6; };
  row("Subtotal", m(v.subtotal)); if (v.couponCode && v.couponDiscount) row(`Coupon (${v.couponCode})`, "-" + m(v.couponDiscount)); if (v.discount) row("Discount", "-" + m(v.discount)); if (v.tax) row("Tax", m(v.tax));
  row("Total", m(v.total), true);
  if (v.insurance) { row("Insurance pays", m(v.insurance)); row("Patient pays", m(v.patient)); }
  if (v.paid) { row("Paid", m(v.paid)); row("Balance", m(Math.max(0, v.total - v.paid)), true); }
  return d;
}
