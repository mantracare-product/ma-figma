import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Download, Eye, FileText, Mail, Upload, X, TriangleAlert } from "lucide-react";
import type { Claim } from "../../../lib/claimsStore";
import {
  CLAIM_FORMS, CLAIM_FORMS_EVENT, ClaimFormKind, ClaimFormRecord, attachSigned, formsForClaim, generateClaimForm, getClaimForms, missingFor,
} from "../../../lib/claimForms";
import { findInsurer } from "../../../lib/insurerDirectory";

const dl = (href: string, name: string) => { const a = document.createElement("a"); a.href = href; a.download = name; a.click(); };
const btn = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle cursor-pointer disabled:opacity-50";

/** Claim form templates for this claim: generate, preview, download, mail, upload the signed copy. */
export default function ClaimFormDocs({ claim, readOnly }: { claim: Claim; readOnly?: boolean }) {
  const [, tick] = useState(0);
  const [ask, setAsk] = useState<{ kind: ClaimFormKind; missing: string[] } | null>(null);
  const [preview, setPreview] = useState<ClaimFormRecord | null>(null);
  useEffect(() => {
    const h = () => tick((t) => t + 1);
    window.addEventListener(CLAIM_FORMS_EVENT, h);
    return () => window.removeEventListener(CLAIM_FORMS_EVENT, h);
  }, []);

  const forms = getClaimForms(claim.id);
  const generate = (kind: ClaimFormKind) => {
    const missing = missingFor(kind, claim);
    if (missing.length) return setAsk({ kind, missing });
    run(kind);
  };
  const run = (kind: ClaimFormKind) => {
    setAsk(null);
    const rec = generateClaimForm(kind, claim);
    toast.success(`${CLAIM_FORMS[kind].label} generated`);
    setPreview(rec);
  };
  const mail = (rec: ClaimFormRecord) => {
    const to = rec.kind === "partc" || rec.kind === "insurer" ? findInsurer(claim.payer?.id, claim.payer?.name)?.preauthEmail : findInsurer(claim.payer?.id, claim.payer?.name)?.claimsEmail;
    dl(rec.signed?.dataUrl || rec.pdf, rec.signed?.name || rec.fileName);
    window.location.href = `mailto:${to || ""}?subject=${encodeURIComponent(`${CLAIM_FORMS[rec.kind].label} · ${claim.claimNumber} · ${claim.patientName}`)}&body=${encodeURIComponent("Please find the form attached.")}`;
    toast.message("Attach the downloaded file to the email");
  };
  const upload = (rec: ClaimFormRecord, f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { attachSigned(rec.id, { name: f.name, dataUrl: String(r.result) }); toast.success("Signed copy saved"); };
    r.readAsDataURL(f);
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-5" data-testid="claim-form-docs">
      <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-fg-tertiary-alt2">Form templates</p>
      {formsForClaim(claim).map((kind) => {
        const rec = forms.find((f) => f.kind === kind);
        return (
          <div key={kind} className="flex flex-wrap items-center gap-2 border-t border-line-subtle py-3 first:border-t-0 first:pt-0" data-testid={`form-${kind}`}>
            <FileText className="h-4 w-4 text-fg-subtle" />
            <span className="mr-auto text-sm font-semibold text-fg">{CLAIM_FORMS[kind].label}</span>
            {rec?.signed && <span className="rounded-full border border-success-200 bg-success-50 px-2 py-0.5 text-[11px] font-bold text-success-fg-700">Signed copy</span>}
            <button type="button" className={btn} disabled={readOnly} onClick={() => generate(kind)} data-testid={`generate-${kind}`}>{kind === "insurer" ? (rec ? "Refresh" : "Add to claim") : rec ? "Regenerate" : "Generate"}</button>
            {rec && (
              <>
                <button type="button" className={btn} onClick={() => setPreview(rec)} data-testid={`preview-${kind}`}><Eye className="h-3.5 w-3.5" />Preview</button>
                <button type="button" className={btn} onClick={() => dl(rec.pdf, rec.fileName)} data-testid={`download-${kind}`}><Download className="h-3.5 w-3.5" />Download</button>
                <button type="button" className={btn} onClick={() => mail(rec)} data-testid={`mail-${kind}`}><Mail className="h-3.5 w-3.5" />Mail</button>
                {!readOnly && (
                  <label className={btn} data-testid={`upload-${kind}`}><Upload className="h-3.5 w-3.5" />Upload signed copy
                    <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => { upload(rec, e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                )}
              </>
            )}
          </div>
        );
      })}

      {ask && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-scrim/40" data-testid="missing-warning">
          <div className="w-[440px] rounded-2xl bg-surface p-5 shadow-2xl">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}><TriangleAlert className="h-4 w-4 text-warning-fg-500" />These fields will stay blank</h2>
            <ul className="mt-3 max-h-60 list-disc space-y-1 overflow-y-auto pl-5 text-xs text-fg-secondary">{ask.missing.map((m) => <li key={m}>{m}</li>)}</ul>
            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" className={btn} onClick={() => setAsk(null)}>Cancel</button>
              <button type="button" className="h-8 cursor-pointer rounded-lg bg-primary-600 px-4 text-xs font-semibold text-fg-on-emphasis" data-testid="generate-anyway" onClick={() => run(ask.kind)}>Generate anyway</button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-[1100] flex justify-end bg-scrim/40">
          <div className="relative flex h-full flex-col bg-surface shadow-2xl" style={{ width: "68vw", minWidth: 780, maxWidth: 1150 }}>
            <button type="button" aria-label="Close preview" onClick={() => setPreview(null)} className="absolute top-4 -left-10 flex h-10 w-10 items-center justify-center rounded-l-full bg-emphasis-soft-alt3 text-fg-on-emphasis cursor-pointer"><X className="h-4 w-4" /></button>
            <div className="flex items-center justify-between bg-surface-subtle-alt px-7 py-4"><h1 className="text-[17px] font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{CLAIM_FORMS[preview.kind].label}</h1>
              <button type="button" className={btn} onClick={() => dl(preview.pdf, preview.fileName)}><Download className="h-3.5 w-3.5" />Download</button></div>
            <iframe title="Form preview" src={preview.pdf} className="min-h-0 flex-1 border-0 bg-surface-subtle" />
          </div>
        </div>
      )}
    </div>
  );
}
