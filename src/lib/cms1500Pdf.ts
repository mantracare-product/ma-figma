import { jsPDF } from "jspdf";
import type { Claim } from "./claimsStore";
import { getPolicy } from "./clientInsuranceStore";

/**
 * Download a claim as a CMS-1500 (02/12) style PDF. Preview only: it never changes the claim.
 * A plain, printable layout of the form's boxes, not the pre-printed red form.
 */

const RED: [number, number, number] = [185, 28, 28];
const GREY: [number, number, number] = [100, 116, 139];

const money = (n: number) => `$${(Number(n) || 0).toFixed(2)}`;
const dateText = (s?: string) => {
  if (!s) return "";
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`;
};

/** Boxes that are empty on the form; listed as a warning before generating. */
export function cms1500Missing(claim: Claim): string[] {
  const out: string[] = [];
  const need: [string, unknown][] = [
    ["Patient name", claim.patientName], ["Birth date", claim.patientDob], ["Sex", claim.patientGender],
    ["Patient address", claim.patientAddress], ["Insured's ID number", claim.insuredId], ["Payer", claim.payer?.name],
    ["Diagnosis codes", claim.diagnosisCodes?.length], ["Service lines", claim.lines?.length],
    ["Rendering provider NPI", claim.renderingProviderNpi], ["Billing provider NPI", claim.billingProviderNpi],
    ["Federal tax ID", claim.billingProviderTaxId], ["Place of service", claim.placeOfService],
  ];
  for (const [label, v] of need) if (!v) out.push(label);
  if ((claim.lines || []).some((l) => !l.cptCode)) out.push("CPT code on every line");
  return out;
}

export function exportCms1500Pdf(claim: Claim) {
  buildCms1500Pdf(claim).save(`${claim.claimNumber}_CMS1500.pdf`);
}

/** Builds the PDF without saving it, so it can be previewed, stored or mailed. */
export function buildCms1500Pdf(claim: Claim): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const W = doc.internal.pageSize.getWidth();
  const M = 36;
  const inner = W - M * 2;
  let y = M;

  doc.setTextColor(...RED);
  doc.setFont("helvetica", "bold").setFontSize(13).text("HEALTH INSURANCE CLAIM FORM", M, y + 8);
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...GREY);
  doc.text("Approved by NUCC 02/12  |  OMB-0938-1197", M, y + 20);
  doc.text(`Claim ${claim.claimNumber}`, W - M, y + 8, { align: "right" });
  y += 30;
  doc.setDrawColor(...RED).setLineWidth(1.5).line(M, y, W - M, y);
  y += 10;

  // A labelled box. `cols` is the width in 12ths of the row.
  const box = (label: string, value: string, x: number, w: number, h = 34) => {
    doc.setDrawColor(203, 213, 225).setLineWidth(0.6).rect(x, y, w, h);
    doc.setFont("helvetica", "bold").setFontSize(6.5).setTextColor(...RED).text(label, x + 4, y + 9, { maxWidth: w - 8 });
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(15, 23, 42);
    doc.text(doc.splitTextToSize(value || " ", w - 8).slice(0, 2), x + 4, y + 21);
  };
  const row = (cells: [string, string, number][], h = 34) => {
    let x = M;
    for (const [label, value, span] of cells) {
      const w = (inner * span) / 12;
      box(label, value, x, w, h);
      x += w;
    }
    y += h;
  };
  const heading = (text: string) => {
    y += 8;
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...RED).text(text.toUpperCase(), M, y);
    y += 5;
  };

  row([
    ["CARRIER / PAYER", `${claim.payer?.name || ""}\n${claim.payer?.address || ""}`, 8],
    ["PAYER ID / TYPE", `${claim.payer?.payerId || ""}  ${claim.payer?.type || ""}`, 4],
  ], 40);

  heading("Patient and insured (boxes 1 to 13)");
  row([
    ["1. PROGRAM", claim.payer?.type || "", 6],
    ["1a. INSURED'S I.D. NUMBER", claim.insuredId || "", 6],
  ]);
  row([
    ["2. PATIENT'S NAME", claim.patientName || "", 6],
    ["3. BIRTH DATE / SEX", `${dateText(claim.patientDob)}   ${claim.patientGender || ""}`, 6],
  ]);
  row([
    ["5. PATIENT'S ADDRESS AND PHONE", `${claim.patientAddress || ""}  ${claim.patientPhone || ""}`, 6],
    ["4 and 7. INSURED / GROUP NUMBER", `${claim.patientName || ""} (Self)   ${claim.groupNumber || ""}`, 6],
  ]);
  const secondary = getPolicy(claim.secondaryInsuranceId);
  row([
    ["9. OTHER INSURED / SECONDARY PLAN", secondary ? `${secondary.insurerName}  Policy ${secondary.policyNo}${secondary.groupNo ? "  Group " + secondary.groupNo : ""}` : "", 6],
    ["11. INSURED'S POLICY GROUP OR FECA NUMBER", claim.groupNumber || "", 6],
  ]);
  row([
    ["17. REFERRING / SUPERVISING PROVIDER", claim.referringProviderName || claim.supervisingProviderName || "", 6],
    ["18. HOSPITALIZATION DATES (FROM / TO)", `${dateText(claim.admissionDate)}   ${dateText(claim.dischargeDate)}`, 6],
  ]);
  row([
    ["12. PATIENT'S SIGNATURE", "Signature on file", 6],
    ["13. INSURED'S SIGNATURE", "Signature on file", 6],
  ]);

  heading("Diagnosis (box 21, ICD-10-CM)");
  const dx = claim.diagnosisCodes || [];
  row([[ "21. DIAGNOSIS", dx.map((d) => `${d.pointer}. ${d.code}`).join("    "), 12 ]]);

  const freq = String(claim.extra?.claim_frequency || "");
  const isCorrected = freq === "7" || freq === "replacement";
  const origRef = String(claim.extra?.original_claim_ref || claim.insurerClaimNo || "");
  const authClean = String(claim.priorAuthNumber || "").replace(/[\s-]/g, "");
  row([
    ["22. RESUBMISSION CODE / ORIGINAL REF. NO.", isCorrected ? `7   ${origRef}` : "", 6],
    ["23. PRIOR AUTHORIZATION NUMBER", authClean, 6],
  ]);

  heading("Service lines (box 24)");
  const cols = [
    { h: "24A Date", w: 0.16 },
    { h: "24B POS", w: 0.08 },
    { h: "24D CPT / Mod", w: 0.2 },
    { h: "24E Ptr", w: 0.08 },
    { h: "24F Charges", w: 0.16 },
    { h: "24G Units", w: 0.08 },
    { h: "24J Rendering NPI", w: 0.24 },
  ];
  let x = M;
  doc.setFillColor(248, 250, 252).rect(M, y, inner, 16, "F");
  doc.setFont("helvetica", "bold").setFontSize(6.5).setTextColor(...RED);
  for (const c of cols) {
    doc.text(c.h, x + 4, y + 11);
    x += inner * c.w;
  }
  y += 16;
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(15, 23, 42);
  for (const l of claim.lines || []) {
    const vals = [
      dateText(l.serviceDate),
      (claim.placeOfService || "").split(" ")[0],
      `${l.cptCode || ""}${l.modifier ? " " + l.modifier : ""}`,
      String(l.diagnosisPointer || ""),
      money(l.chargeAmount),
      String(l.units ?? ""),
      claim.renderingProviderNpi || "",
    ];
    x = M;
    doc.setDrawColor(226, 232, 240).line(M, y + 16, W - M, y + 16);
    vals.forEach((v, i) => {
      doc.text(v, x + 4, y + 11);
      x += inner * cols[i].w;
    });
    y += 16;
  }

  heading("Totals and providers (boxes 25 to 33)");
  row([
    ["25. FEDERAL TAX I.D.", claim.billingProviderTaxId || "", 4],
    ["26. PATIENT'S ACCOUNT NO.", claim.patientId || "", 4],
    ["27. ACCEPT ASSIGNMENT?", "Yes", 4],
  ]);
  const balance = Math.max(0, (claim.totalCharge || 0) - (claim.amountPaid || 0) - (claim.contractualAdjustment || 0));
  row([
    ["28. TOTAL CHARGE", money(claim.totalCharge), 4],
    ["29. AMOUNT PAID", money(claim.amountPaid), 4],
    ["30. BALANCE DUE", money(balance), 4],
  ]);
  row([
    ["31. PHYSICIAN", `${claim.renderingProviderName || ""}\n${dateText(claim.serviceDate)}`, 4],
    ["32. SERVICE FACILITY", `${claim.facility || claim.billingProviderName || ""}\n${claim.placeOfService || ""}`, 4],
    ["33. BILLING PROVIDER", `${claim.billingProviderName || ""}\nNPI ${claim.billingProviderNpi || ""}`, 4],
  ], 44);

  return doc;
}
