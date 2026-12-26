import type { Claim } from "./claimsStore";
import { buildCms1500Pdf, cms1500Missing } from "./cms1500Pdf";
import { findInsurer } from "./insurerDirectory";
import { buildPartCPdf, partCMissing } from "./preauthPartCPdf";
import { buildIndiaClaimDoc } from "./indiaClaimPdf";
import { claimDocSlots } from "./claimRaise";
import { jsPDF } from "jspdf";
import { fmtDate } from "./dateFmt";

/** The two claim form templates. Part C is shown on India claims only, CMS-1500 on US claims only. */
export type ClaimFormKind = "partc" | "cover" | "summary" | "cms1500" | "ub04" | "ada" | "insurer";

export const CLAIM_FORMS: Record<ClaimFormKind, { label: string; region: "IN" | "US" }> = {
  partc: { label: "Preauth request (Part C)", region: "IN" },
  cover: { label: "Cover letter", region: "IN" },
  summary: { label: "Claim summary", region: "IN" },
  cms1500: { label: "CMS-1500 (Professional)", region: "US" },
  ub04: { label: "UB-04 (Institutional)", region: "US" },
  ada: { label: "ADA Dental", region: "US" },
  insurer: { label: "Insurer preauth form", region: "IN" },
};

export function defaultFormKindForClaim(c: Pick<Claim, "region" | "formType">, workflowName?: string): ClaimFormKind {
  const wf = (workflowName || c.formType || "").toLowerCase();
  if (c.region === "IN") return "summary";
  if (wf.includes("ub-04") || wf.includes("ub04") || wf.includes("institutional")) return "ub04";
  if (wf.includes("ada") || wf.includes("dental")) return "ada";
  return "cms1500";
}

/** The insurer's own form that the clinic uploaded in the insurer directory, if this claim's insurer has one. */
export const insurerFormFor = (c: Pick<Claim, "payer">) => findInsurer(c.payer?.id, c.payer?.name)?.preauthForm;

export const formsForClaim = (c: Pick<Claim, "region" | "payer">): ClaimFormKind[] =>
  (Object.keys(CLAIM_FORMS) as ClaimFormKind[])
    .filter((k) => CLAIM_FORMS[k].region === (c.region === "US" ? "US" : "IN"))
    .filter((k) => k !== "insurer" || !!insurerFormFor(c));

export const missingFor = (kind: ClaimFormKind, c: Claim): string[] =>
  kind === "partc" ? partCMissing(c) : kind === "cms1500" ? cms1500Missing(c)
    : kind === "cover" ? [!c.payer?.name && "Insurer", !c.insuredId && "Policy number"].filter(Boolean) as string[]
    : [];

/** A one-page covering letter to the insurer listing what is enclosed. */
function buildCoverLetterPdf(c: Claim) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const M = 56;
  let y = 70;
  const line = (t: string, bold = false, gap = 18) => {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(11).setTextColor(15, 23, 42);
    const rows = doc.splitTextToSize(t, 480) as string[];
    doc.text(rows, M, y);
    y += rows.length * 14 + (gap - 14);
  };
  const rs = (n: number) => "Rs " + (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  line(fmtDate(new Date()), false, 26);
  line("To", true, 14);
  line(`The Claims Department\n${c.payer?.name || ""}${c.tpaName ? `\nc/o ${c.tpaName}` : ""}`, false, 26);
  line(`Subject: ${c.claimType === "Reimbursement" ? "Reimbursement claim" : "Cashless claim"} ${c.claimNumber}`, true, 24);
  line("Dear Sir or Madam,", false, 20);
  line(`Please find enclosed the claim for ${c.patientName}, policy no. ${c.insuredId || "-"}${c.facility ? `, treated at ${c.facility}` : ""}. The amount claimed is ${rs(c.totalCharge)}.`, false, 22);
  const encl = claimDocSlots(c).filter((s) => s.ok).map((s) => s.label);
  line("Enclosures", true, 16);
  (encl.length ? encl : ["None attached yet"]).forEach((e, i) => line(`${i + 1}. ${e}`, false, 16));
  y += 14;
  line("Kindly process the claim and let us know if anything more is needed.", false, 30);
  line("Yours faithfully,", false, 40);
  line(c.facility || "The clinic");
  return doc;
}

export interface ClaimFormRecord {
  id: string;
  claimId: string;
  kind: ClaimFormKind;
  generatedAt: string;
  fileName: string;
  pdf: string; // data URL
  missing: string[];
  signed?: { name: string; dataUrl: string; at: string };
}

const KEY = "mantra_claim_forms_v1";
export const CLAIM_FORMS_EVENT = "mantra_claim_forms_changed";
const readAll = (): ClaimFormRecord[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const writeAll = (l: ClaimFormRecord[]) => { localStorage.setItem(KEY, JSON.stringify(l)); window.dispatchEvent(new Event(CLAIM_FORMS_EVENT)); };

export const getClaimForms = (claimId: string) => readAll().filter((f) => f.claimId === claimId);

function buildFormSummaryPdf(title: string, c: Claim) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const M = 56;
  let y = 70;
  const line = (t: string, bold = false, gap = 18) => {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(11).setTextColor(15, 23, 42);
    const rows = doc.splitTextToSize(t, 480) as string[];
    doc.text(rows, M, y);
    y += rows.length * 14 + (gap - 14);
  };
  line(title, true, 24);
  line(`Claim ID: ${c.claimNumber}`, false, 18);
  line(`Patient: ${c.patientName || "-"}`, false, 18);
  line(`Payer: ${c.payer?.name || "-"}`, false, 18);
  line(`Policy / Member ID: ${c.insuredId || "-"}`, false, 18);
  line(`Service Date: ${c.serviceDate ? fmtDate(c.serviceDate) : "-"}`, false, 24);
  line(`Total Charge: $${(Number(c.totalCharge) || 0).toFixed(2)}`, true, 18);
  return doc;
}

/** Builds the PDF from the claim and stores it. Empty fields stay blank; they are recorded in `missing`. */
export function generateClaimForm(kind: ClaimFormKind, claim: Claim): ClaimFormRecord {
  // The insurer's own form is the clinic's uploaded file as it is; the claim gets its own copy to sign and send
  const uploaded = kind === "insurer" ? insurerFormFor(claim) : undefined;
  const doc =
    kind === "partc"
      ? buildPartCPdf(claim)
      : kind === "cms1500"
      ? buildCms1500Pdf(claim)
      : kind === "ub04"
      ? buildFormSummaryPdf("UB-04 Institutional Claim (837I)", claim)
      : kind === "ada"
      ? buildFormSummaryPdf("ADA Dental Claim (837D)", claim)
      : kind === "cover"
      ? buildCoverLetterPdf(claim)
      : kind === "summary"
      ? buildIndiaClaimDoc(claim)
      : null;
  const fileLabel =
    kind === "partc"
      ? "PreauthPartC"
      : kind === "cover"
      ? "CoverLetter"
      : kind === "summary"
      ? "ClaimSummary"
      : kind === "ub04"
      ? "UB04"
      : kind === "ada"
      ? "ADADental"
      : "CMS1500";
  const rec: ClaimFormRecord = {
    id: `form-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    claimId: claim.id, kind,
    generatedAt: new Date().toISOString(),
    fileName: uploaded ? `${claim.claimNumber}_${uploaded.name}` : `${claim.claimNumber}_${fileLabel}.pdf`,
    pdf: uploaded ? uploaded.dataUrl : doc!.output("datauristring"),
    missing: missingFor(kind, claim),
  };
  writeAll([rec, ...readAll().filter((f) => !(f.claimId === claim.id && f.kind === kind))]);
  return rec;
}

export function attachSigned(id: string, file: { name: string; dataUrl: string }) {
  writeAll(readAll().map((f) => (f.id === id ? { ...f, signed: { ...file, at: new Date().toISOString() } } : f)));
}

export function removeClaimForm(id: string) { writeAll(readAll().filter((f) => f.id !== id)); }
