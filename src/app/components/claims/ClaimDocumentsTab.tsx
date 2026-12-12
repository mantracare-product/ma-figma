import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Upload } from "lucide-react";
import type { Claim, DocKind } from "../../../lib/claimsStore";
import { addClaimDocuments, claimDocSlots } from "../../../lib/claimRaise";
import { CLAIM_FORMS, CLAIM_FORMS_EVENT, getClaimForms } from "../../../lib/claimForms";
import { DOC_KINDS, STORAGE_NOTE, docKindLabel, fileToDoc, fmtSize, openDoc, toBridgeDoc } from "../../../lib/claimDocs";
import ClaimFormDocs from "./ClaimFormDocs";
import { CLIENT_DOCUMENTS_EVENT, getStoredClientDocuments, type StoredClientDocument } from "../../../lib/clientDocumentsStore";

/** Documents saved on this claim before it had its own files table (the old "Claim Documents & EDI" block). */
const savedFor = (claim: Claim): StoredClientDocument[] =>
  getStoredClientDocuments().filter((d) => d.entityType === "claim" && d.entityId === claim.id);

function openSaved(d: StoredClientDocument) {
  const url = d.pdfBlobUrl || d.pdfBase64;
  if (url) {
    if (url.startsWith("data:")) return void openDoc({ dataUrl: url, mime: "application/pdf" });
    return void window.open(url, "_blank", "noopener");
  }
  const href = URL.createObjectURL(new Blob([d.generatedContent || d.name], { type: "text/plain" }));
  window.open(href, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}

import { fmtDate } from "../../../lib/dateFmt";

/** Documents tab: what is required (upload on each row), the form templates, then every file in one table. */
export default function ClaimDocumentsTab({ claim, readOnly }: { claim: Claim; readOnly?: boolean }) {
  const slots = claimDocSlots(claim);
  const required = slots.filter((s) => s.required);
  const optional = slots.filter((s) => !s.required);
  const done = required.filter((s) => s.ok).length;
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const [busy, setBusy] = useState<DocKind | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    const h = () => tick((t) => t + 1);
    window.addEventListener(CLAIM_FORMS_EVENT, h);
    window.addEventListener(CLIENT_DOCUMENTS_EVENT, h);
    return () => { window.removeEventListener(CLAIM_FORMS_EVENT, h); window.removeEventListener(CLIENT_DOCUMENTS_EVENT, h); };
  }, []);

  // Raw kind kept, so a PAN card reads as PAN here
  const files = (claim.claimDocuments || []).map((d) => ({ ...toBridgeDoc(d), kind: (d.kind || toBridgeDoc(d).kind) as DocKind })).sort((a, b) => b.at - a.at);
  const forms = getClaimForms(claim.id);
  const saved = savedFor(claim);
  const have = (k: DocKind) => files.some((f) => f.kind === k);

  const add = async (kind: DocKind, list: FileList | null) => {
    if (!list || !list.length) return;
    setBusy(kind);
    const made = await Promise.all(Array.from(list).map((f) => fileToDoc(f, kind)));
    const r = addClaimDocuments(claim.id, made);
    setBusy(null);
    if (!r.stored) toast.warning("Storage full in this demo, file name only");
    else toast.success(claim.raisedAt ? `Sent ${made.length === 1 ? made[0].name : `${made.length} files`} to the claims team` : "Saved to the claim");
  };

  const row = (s: (typeof slots)[number]) => {
    const mine = have(s.kind);
    const auto = s.ok && !mine;
    return (
      <li key={s.kind} className="flex items-center gap-3 py-2" data-testid={`doc-slot-${s.kind}`}>
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${s.ok ? "bg-success-100 text-success-fg-700" : "border border-line-strong text-transparent"}`}><Check className="h-3 w-3" /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-fg">{s.label}</p>
          <p className="truncate text-xs text-fg-muted">{auto ? (s.kind === "bill" ? "From the linked invoice" : "Covered by the attached note") : s.hint}</p>
        </div>
        {!s.ok && s.required && <span className="rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-fg-700">Missing</span>}
        <button type="button" onClick={() => refs.current[s.kind]?.click()} disabled={busy === s.kind}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle cursor-pointer disabled:opacity-50">
          <Upload className="h-3.5 w-3.5" /> {busy === s.kind ? "Adding" : "Upload"}
        </button>
        <input ref={(el) => { refs.current[s.kind] = el; }} type="file" multiple accept={DOC_KINDS.find((d) => d.kind === s.kind)?.accept || "*/*"} className="hidden"
          onChange={(e) => { add(s.kind, e.target.files); e.target.value = ""; }} />
      </li>
    );
  };

  type FileRow = { key: string; name: string; type: string; added: string; size?: string; open?: () => void; note?: string };
  const table: FileRow[] = [
    ...files.map((d) => ({ key: d.id, name: d.name, type: docKindLabel(d.kind), added: fmtDate(d.at), size: fmtSize(d.size), open: d.dataUrl ? () => openDoc(d) : undefined, note: d.dataUrl ? undefined : STORAGE_NOTE })),
    ...saved.map((d) => ({ key: d.id, name: d.name, type: d.category || "Saved document", added: fmtDate(d.uploadedDate.replace(" ", "T")), size: d.fileSize, open: () => openSaved(d) })),
    ...forms.map((f) => ({ key: f.id, name: f.signed?.name || f.fileName, type: `${CLAIM_FORMS[f.kind].label}${f.signed ? " (signed)" : ""}`, added: fmtDate(f.signed?.at || f.generatedAt), open: () => openDoc({ dataUrl: f.signed?.dataUrl || f.pdf, mime: "application/pdf" }) })),
  ];

  return (
    <div className="space-y-5" data-testid="claim-documents">
      <div className="rounded-2xl border border-line bg-surface p-5" data-testid="required-docs">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary-alt2">Required documents</p>
          <span className="text-xs font-semibold tabular-nums text-fg-muted" data-testid="required-count">{done}/{required.length}</span>
        </div>
        <ul className="divide-y divide-line-subtle">{required.map(row)}</ul>
        {optional.length > 0 && (
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-fg-muted hover:text-fg-soft">Optional ({optional.length})</summary>
            <ul className="divide-y divide-line-subtle">{optional.map(row)}</ul>
          </details>
        )}
      </div>

      <ClaimFormDocs claim={claim} readOnly={readOnly} />

      <div className="overflow-hidden rounded-2xl border border-line-alt/90 bg-surface" data-testid="files-table">
        <table className="w-full border-collapse text-xs">
          <thead className="bg-gradient-to-r from-brand-navy to-brand-navy-2 text-fg-on-emphasis">
            <tr className="text-left uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
              {["File", "Type", "Added", "Size", ""].map((h) => <th key={h} className="px-3.5 py-2 font-semibold whitespace-nowrap">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {table.length === 0 ? (
              <tr><td colSpan={5} className="px-3.5 py-6 text-center text-fg-subtle">No files yet</td></tr>
            ) : table.map((r) => (
              <tr key={r.key} className="h-[32px] border-b border-border/60 hover:bg-surface-muted" data-testid="file-row">
                <td className="max-w-[320px] truncate px-3.5 py-1 font-medium text-fg-soft" title={r.name}>{r.name}</td>
                <td className="px-3.5 py-1 whitespace-nowrap text-fg-tertiary">{r.type}</td>
                <td className="px-3.5 py-1 whitespace-nowrap font-mono tabular-nums text-fg-tertiary">{r.added}</td>
                <td className="px-3.5 py-1 whitespace-nowrap font-mono tabular-nums text-fg-muted">{r.size || "-"}</td>
                <td className="px-3.5 py-1 text-right whitespace-nowrap">
                  {r.open ? <button type="button" onClick={r.open} className="font-semibold text-brand-fg hover:underline cursor-pointer">Open</button> : <span className="text-fg-subtle">{r.note || ""}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
