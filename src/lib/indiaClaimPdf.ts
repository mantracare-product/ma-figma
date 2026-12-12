import { jsPDF } from "jspdf";
import type { Claim } from "./claimsStore";
import { fmtDate } from "./dateFmt";
import { claimDocSlots } from "./claimRaise";

/**
 * Download an India claim as a PDF summary a TPA or insurer desk can read: patient, policy, diagnosis,
 * treatment, charges and the documents attached. It is a plain summary, not an insurer's own claim form
 * (each insurer and TPA has its own). Never changes the claim.
 */

const GREY: [number, number, number] = [100, 116, 139];
const INK: [number, number, number] = [15, 23, 42];
const BLUE: [number, number, number] = [20, 86, 240];
const rupees = (n: number) => "Rs " + (Number(n) || 0).toLocaleString("en-IN");
const dateText = (s?: string) => (s ? fmtDate(s) : "");

/** The one-page claim summary as a jsPDF document. */
export function buildIndiaClaimDoc(claim: Claim) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 40;
  const inner = W - M * 2;
  let y = M;

  const ensure = (h: number) => {
    if (y + h > H - M) {
      doc.addPage();
      y = M;
    }
  };
  const heading = (t: string) => {
    ensure(30);
    y += 12;
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...BLUE).text(t.toUpperCase(), M, y);
    y += 4;
    doc.setDrawColor(...BLUE).setLineWidth(0.8).line(M, y, W - M, y);
    y += 12;
  };
  // Two label/value pairs per row
  const pairs = (rows: [string, string][]) => {
    for (let i = 0; i < rows.length; i += 2) {
      ensure(28);
      [rows[i], rows[i + 1]].forEach((r, col) => {
        if (!r) return;
        const x = M + col * (inner / 2);
        doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...GREY).text(r[0], x, y);
        doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...INK).text(doc.splitTextToSize(r[1] || "-", inner / 2 - 12).slice(0, 2), x, y + 12);
      });
      y += 28;
    }
  };

  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...INK).text("Insurance claim summary", M, y + 6);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...GREY);
  doc.text(`Claim ${claim.claimNumber}  |  ${claim.claimType || "Cashless"}`, M, y + 22);
  doc.text(`Date ${dateText(new Date().toISOString())}`, W - M, y + 6, { align: "right" });
  y += 30;

  heading("Patient");
  pairs([
    ["Name", claim.patientName],
    ["Date of birth", dateText(claim.patientDob)],
    ["Phone", claim.patientPhone],
    ["Address", claim.patientAddress],
  ]);

  heading("Insurance");
  pairs([
    ["Insurer / TPA", claim.payer?.name || ""],
    ["Policy / card number", claim.insuredId],
    ["Claim type", claim.claimType || "Cashless"],
    ["Pre-auth reference", claim.preauthRef || "Not yet"],
  ]);

  heading("Treatment");
  pairs([
    ["Treating doctor", claim.renderingProviderName],
    ["Hospital / clinic", claim.billingProviderName],
    ["Package / procedure", claim.packageName || claim.lines?.[0]?.description || ""],
    ["Date of service", dateText(claim.serviceDate)],
  ]);

  heading("Diagnosis (ICD-10)");
  const dx = (claim.diagnosisCodes || []).filter((d) => d.code || d.description);
  if (dx.length === 0) {
    pairs([["Diagnosis", "Not added"]]);
  } else {
    for (const d of dx) {
      ensure(16);
      doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...INK).text(d.code || "-", M, y);
      doc.setFont("helvetica", "normal").text(d.description || "", M + 70, y);
      y += 16;
    }
  }

  heading("Charges");
  ensure(20);
  doc.setFillColor(248, 250, 252).rect(M, y - 10, inner, 16, "F");
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...GREY);
  doc.text("ITEM", M + 6, y);
  doc.text("CODE", M + inner * 0.55, y);
  doc.text("QTY", M + inner * 0.72, y);
  doc.text("AMOUNT", W - M - 6, y, { align: "right" });
  y += 16;
  doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(...INK);
  for (const l of claim.lines || []) {
    ensure(16);
    doc.text(doc.splitTextToSize(l.description || "-", inner * 0.5)[0], M + 6, y);
    doc.text(l.cptCode || "-", M + inner * 0.55, y);
    doc.text(String(l.units ?? 1), M + inner * 0.72, y);
    doc.text(rupees((Number(l.chargeAmount) || 0) * (Number(l.units) || 1)), W - M - 6, y, { align: "right" });
    y += 16;
  }
  ensure(24);
  doc.setDrawColor(203, 213, 225).line(M, y - 6, W - M, y - 6);
  doc.setFont("helvetica", "bold").setFontSize(11);
  doc.text("Total claimed", M + 6, y + 8);
  doc.text(rupees(claim.totalCharge), W - M - 6, y + 8, { align: "right" });
  y += 22;

  heading("Documents attached");
  for (const slot of claimDocSlots(claim)) {
    ensure(14);
    doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(...(slot.ok ? INK : GREY));
    doc.text(`${slot.ok ? "[x]" : "[ ]"}  ${slot.label}${slot.required ? "" : " (optional)"}`, M, y);
    y += 14;
  }

  return doc;
}

export function exportIndiaClaimPdf(claim: Claim) {
  buildIndiaClaimDoc(claim).save(`${claim.claimNumber}_claim_summary.pdf`);
}
