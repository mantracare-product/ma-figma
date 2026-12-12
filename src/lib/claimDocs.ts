import type { BridgeDoc, ClaimDocument, DocKind } from "./claimsStore";

export type { BridgeDoc, DocKind };

export interface DocKindMeta {
  kind: DocKind;
  label: string;
  /** Why the claims team needs it. */
  hint: string;
  accept: string;
}

const IMG_PDF = "image/*,application/pdf";

export const DOC_KINDS: DocKindMeta[] = [
  { kind: "card", label: "Insurance card", hint: "Lets the claims team verify the policy and member ID with the insurer.", accept: IMG_PDF },
  { kind: "kyc", label: "Photo ID", hint: "Insurers match the patient's identity before they pay.", accept: IMG_PDF },
  { kind: "pan", label: "PAN card", hint: "Insurers ask for the patient's PAN on cashless claims.", accept: IMG_PDF },
  { kind: "prescription", label: "Prescription or clinical note", hint: "Shows the treatment was medically needed.", accept: IMG_PDF },
  { kind: "reports", label: "Reports and investigations", hint: "OCT, labs, scans: the evidence behind the diagnosis.", accept: IMG_PDF },
  { kind: "discharge", label: "Discharge summary", hint: "Summary of the stay and treatment given.", accept: IMG_PDF },
  { kind: "bill", label: "Bill", hint: "Itemised bill or original bills and receipts.", accept: IMG_PDF },
  { kind: "preauth_form", label: "Pre-auth form", hint: "Pre-authorisation request form, signed and stamped by the hospital.", accept: IMG_PDF },
  { kind: "claim_form", label: "Claim form", hint: "Signed reimbursement claim form.", accept: IMG_PDF },
  { kind: "consent", label: "Consent and assignment of benefits", hint: "Signed assignment of benefits and HIPAA consent.", accept: IMG_PDF },
  { kind: "cheque", label: "Cancelled cheque or bank details", hint: "Where the insurer pays the reimbursement.", accept: IMG_PDF },
  { kind: "implant", label: "Implant / IOL invoice", hint: "Implant or IOL invoice and sticker.", accept: IMG_PDF },
  { kind: "referral", label: "Referral or prior authorization", hint: "Referral or prior authorization, if the payer requires it.", accept: IMG_PDF },
  { kind: "eob", label: "Primary payer EOB", hint: "Explanation of benefits from the primary payer (secondary claims).", accept: IMG_PDF },
  { kind: "other", label: "Other", hint: "Anything else that supports the claim.", accept: "*/*" },
];

export const docKindLabel = (k?: DocKind) => DOC_KINDS.find((d) => d.kind === (k || "other"))?.label || "Other";

export interface DocProfileInput {
  region?: "IN" | "US";
  claimType?: string;
  inPatient?: boolean;
  serviceText?: string;
}

export interface DocSlot {
  kind: DocKind;
  label: string;
  hint: string;
  required: boolean;
}

const SURGICAL = /surgery|cataract|iol|implant|vitrectomy|lasik/i;

/** Service text of a claim, used to decide whether implant papers apply. */
export function claimServiceText(c: { packageName?: string; appointmentTitle?: string; lines?: { description?: string }[] }) {
  return [c.packageName, c.appointmentTitle, ...(c.lines || []).map((l) => l.description)].filter(Boolean).join(" ");
}

/** Single source of truth: which documents this claim needs, by region and claim type. */
export function docProfile(c: DocProfileInput): DocSlot[] {
  const s = (kind: DocKind, label: string, hint: string, required = true): DocSlot => ({ kind, label, hint, required });
  if (c.region === "US") {
    return [
      s("card", "Insurance card", "Front and back"),
      s("kyc", "Photo ID", "Matches the card"),
      s("consent", "Consent forms", "Benefits assignment and HIPAA"),
      s("prescription", "Clinical note", "Counts as attached when a scribe note is linked"),
      s("referral", "Referral or prior auth", "If the payer requires it", false),
      s("eob", "Primary payer EOB", "Secondary claims only", false),
      s("reports", "Reports", "Labs, imaging, results", false),
      ...(c.inPatient ? [s("discharge", "Discharge summary", "Required for in-patient")] : []),
    ];
  }
  const card = s("card", "Health e-card", "Insurer or TPA card");
  if (c.claimType === "Reimbursement") {
    return [
      card,
      s("kyc", "PAN or photo ID", "PAN, Aadhaar or passport"),
      s("claim_form", "Claim form", "Signed by the patient"),
      s("prescription", "Doctor's note", "Admission advice or treatment note"),
      s("reports", "Investigation reports", "OCT, labs, scans"),
      s("discharge", "Discharge summary", "Stay and treatment"),
      s("bill", "Bills and receipts", "Originals the patient paid"),
      s("cheque", "Bank details", "Cancelled cheque for payout"),
    ];
  }
  return [
    card,
    s("kyc", "Aadhaar or photo ID", "Aadhaar, passport or similar"),
    s("pan", "PAN card", "Insurers ask for it on cashless claims"),
    s("prescription", "Doctor's note", "Admission advice or treatment note"),
    s("reports", "Investigation reports", "OCT, labs, scans"),
    s("preauth_form", "Pre-auth form", "Signed and stamped by the hospital"),
    ...(SURGICAL.test(c.serviceText || "") ? [s("implant", "Implant / IOL invoice", "With sticker")] : []),
    s("discharge", "Discharge summary", "Stay and treatment"),
    s("bill", "Itemised bill", "Taken from the invoice when linked"),
  ];
}

/** Is this slot already covered, by an upload or by something the app generates? */
export function slotSatisfied(
  kind: DocKind,
  have: Set<DocKind> | DocKind[],
  c: { region?: "IN" | "US"; invoiceId?: string; scribeSessionId?: string },
) {
  const h = have instanceof Set ? have : new Set(have);
  if (h.has(kind)) return true;
  if (kind === "bill" && c.region !== "US" && !!c.invoiceId) return true;
  if (kind === "prescription" && c.region === "US" && !!c.scribeSessionId) return true;
  return false;
}

export const STORAGE_NOTE = "preview not stored in this demo";
const MAX_IMAGE_SIDE = 1200;
const MAX_PDF_BYTES = 900 * 1024;

const uid = () => `doc-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

async function downscaleImage(file: File): Promise<string> {
  const src = await readAsDataUrl(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("image decode failed"));
    i.src = src;
  });
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return src;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.8);
}

/** Turn a picked file into a BridgeDoc. Images are shrunk; big PDFs and other types keep name and size only. */
export async function fileToDoc(file: File, kind: DocKind): Promise<BridgeDoc> {
  const doc: BridgeDoc = { id: uid(), name: file.name, kind, mime: file.type || "application/octet-stream", size: file.size, at: Date.now() };
  try {
    if (file.type.startsWith("image/")) {
      doc.dataUrl = await downscaleImage(file);
      doc.mime = "image/jpeg";
    } else if (file.type === "application/pdf" && file.size <= MAX_PDF_BYTES) {
      doc.dataUrl = await readAsDataUrl(file);
    }
  } catch {
    /* keep name and size only */
  }
  return doc;
}

/** Normalise stored entries (old ones have no kind and an ISO string for `at`). */
export function toBridgeDoc(d: ClaimDocument): BridgeDoc {
  const at = typeof d.at === "number" ? d.at : Date.parse(d.at) || Date.now();
  // RCM.MA does not know PAN as its own kind, so it goes over the bridge as an ID document
  return { id: d.id, name: d.name, kind: d.kind === "pan" ? "kyc" : d.kind || "other", mime: d.mime || "", size: d.size || 0, dataUrl: d.dataUrl, at };
}

export const toBridgeDocs = (list?: ClaimDocument[]) => (list || []).map(toBridgeDoc);

export function hasStoredPreview(d: { dataUrl?: string }) {
  return !!d.dataUrl;
}

export function fmtSize(bytes: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Open a stored document in a new tab (via a blob, since browsers block data: URL navigation). */
export function openDoc(d: { dataUrl?: string; mime?: string }) {
  if (!d.dataUrl) return false;
  try {
    const [head, b64] = d.dataUrl.split(",");
    const mime = /data:([^;]+)/.exec(head)?.[1] || d.mime || "application/octet-stream";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return true;
  } catch {
    return false;
  }
}

/** Guess which kind of document a team request is asking for, from its title. */
export function inferDocKind(title: string): DocKind {
  const t = title.toLowerCase();
  if (/discharge/.test(t)) return "discharge";
  if (/pre-?auth(orisation|orization)?\s*(request\s*)?form/.test(t)) return "preauth_form";
  if (/claim form/.test(t)) return "claim_form";
  if (/consent|hipaa|assignment of benefits|\baob\b/.test(t)) return "consent";
  if (/cheque|\bcheck\b|bank (detail|account|proof)|passbook/.test(t)) return "cheque";
  if (/implant|\biol\b|sticker/.test(t)) return "implant";
  if (/referral|prior auth/.test(t)) return "referral";
  if (/\beob\b|explanation of benefits/.test(t)) return "eob";
  if (/\bbills?\b|invoice|receipt|superbill/.test(t)) return "bill";
  if (/card|insurance/.test(t)) return "card";
  if (/\bid\b|kyc|aadhaar|aadhar|passport|\bpan\b|photo id/.test(t)) return "kyc";
  if (/prescription|doctor'?s note|treatment note|encounter note|clinical note|admission advice/.test(t)) return "prescription";
  if (/report|scan|lab|oct|investigation/.test(t)) return "reports";
  return "other";
}

/** Kinds that must be present for this claim (wrapper over docProfile). */
export function requiredKinds(opts: DocProfileInput): DocKind[] {
  return docProfile(opts).filter((d) => d.required).map((d) => d.kind);
}
