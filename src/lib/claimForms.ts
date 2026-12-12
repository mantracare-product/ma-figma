import type { Claim } from "./claimsStore";
import { buildCms1500Pdf, cms1500Missing } from "./cms1500Pdf";
import { findInsurer } from "./insurerDirectory";
import { buildPartCPdf, partCMissing } from "./preauthPartCPdf";
import { buildIndiaClaimDoc } from "./indiaClaimPdf";
import { claimDocSlots } from "./claimRaise";
import { jsPDF } from "jspdf";
import { fmtDate } from "./dateFmt";

/** The two claim form templates. Part C is shown on India claims only, CMS-1500 on US claims only. */
export type ClaimFormKind = "partc" | "cover" | "summary" | "cms1500" | "insurer";

export const CLAIM_FORMS: Record<ClaimFormKind, { label: string; region: "IN" | "US" }> = {
  partc: { label: "Preauth request (Part C)", region: "IN" },
  cover: { label: "Cover letter", region: "IN" },
  summary: { label: "Claim summary", region: "IN" },
  cms1500: { label: "CMS-1500", region: "US" },
  insurer: { label: "Insurer preauth form", region: "IN" },
};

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

/** Builds the PDF from the claim and stores it. Empty fields stay blank; they are recorded in `missing`. */
export function generateClaimForm(kind: ClaimFormKind, claim: Claim): ClaimFormRecord {
  // The insurer's own form is the clinic's uploaded file as it is; the claim gets its own copy to sign and send
  const uploaded = kind === "insurer" ? insurerFormFor(claim) : undefined;
  const doc = kind === "partc" ? buildPartCPdf(claim) : kind === "cms1500" ? buildCms1500Pdf(claim) : kind === "cover" ? buildCoverLetterPdf(claim) : kind === "summary" ? buildIndiaClaimDoc(claim) : null;
  const rec: ClaimFormRecord = {
    id: `form-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    claimId: claim.id, kind,
    generatedAt: new Date().toISOString(),
    fileName: uploaded ? `${claim.claimNumber}_${uploaded.name}` : `${claim.claimNumber}_${kind === "partc" ? "PreauthPartC" : kind === "cover" ? "CoverLetter" : kind === "summary" ? "ClaimSummary" : "CMS1500"}.pdf`,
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
