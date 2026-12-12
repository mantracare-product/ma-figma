import { fmtDateTime } from "../../../lib/dateFmt";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Check, FileText, Upload, X } from "lucide-react";
import type { BridgeDoc, Claim, ClaimDocument, DocKind } from "../../../lib/claimsStore";
import { addClaimDocuments } from "../../../lib/claimRaise";
import { DOC_KINDS, STORAGE_NOTE, claimServiceText, docKindLabel, docProfile, fileToDoc, fmtSize, openDoc, slotSatisfied, toBridgeDoc } from "../../../lib/claimDocs";

/** One file chip: thumbnail for images, icon otherwise, name and size, optional remove. */
export function DocChip({ doc, onRemove }: { doc: BridgeDoc; onRemove?: () => void }) {
  const isImg = !!doc.dataUrl && doc.mime.startsWith("image/");
  return (
    <div className="group flex items-center gap-2 rounded-lg border border-line bg-surface py-1.5 pl-1.5 pr-2 text-xs">
      <button
        type="button"
        onClick={() => doc.dataUrl && openDoc(doc)}
        disabled={!doc.dataUrl}
        title={doc.dataUrl ? "Open" : STORAGE_NOTE}
        className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-muted text-fg-subtle enabled:cursor-pointer"
      >
        {isImg ? <img src={doc.dataUrl} alt="" className="h-full w-full object-cover" /> : <FileText className="h-4 w-4" />}
      </button>
      <span className="min-w-0">
        <span className="block max-w-[170px] truncate font-medium text-fg-soft">{doc.name}</span>
        <span className="block text-fg-subtle">{[fmtSize(doc.size), !doc.dataUrl && STORAGE_NOTE].filter(Boolean).join(" · ")}</span>
      </span>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${doc.name}`} className="rounded p-1 text-fg-subtle hover:bg-danger-50 hover:text-danger-fg-600 cursor-pointer">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/** Typed upload slots for the Create Claim drawer. Controlled: parent keeps the documents. Slots follow docProfile for the region, claim type and service. */
export default function ClaimDocSlots({
  docs,
  onChange,
  region,
  claimType,
  inPatient,
  serviceText,
  invoiceId,
  scribeSessionId,
}: {
  docs: ClaimDocument[];
  onChange: (docs: ClaimDocument[]) => void;
  region?: "IN" | "US";
  claimType?: string;
  inPatient?: boolean;
  serviceText?: string;
  invoiceId?: string;
  scribeSessionId?: string;
}) {
  const list = docs.map(toBridgeDoc);
  const slots = docProfile({ region, claimType: region === "IN" ? claimType : undefined, inPatient, serviceText });
  const have = new Set(list.map((d) => d.kind));
  const auto = (k: DocKind) => !have.has(k) && slotSatisfied(k, have, { region, invoiceId, scribeSessionId });
  const covered = (k: DocKind) => slotSatisfied(k, have, { region, invoiceId, scribeSessionId });
  const missing = slots.filter((s) => s.required && !covered(s.kind));
  const profileKinds = new Set(slots.map((s) => s.kind));
  const extras = list.filter((d) => !profileKinds.has(d.kind));
  const kinds = slots.map((s) => ({ ...s, accept: DOC_KINDS.find((d) => d.kind === s.kind)?.accept || "*/*" }));
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const [busy, setBusy] = useState<DocKind | null>(null);

  const add = async (kind: DocKind, files: FileList | null) => {
    if (!files || !files.length) return;
    setBusy(kind);
    const made = await Promise.all(Array.from(files).map((f) => fileToDoc(f, kind)));
    setBusy(null);
    onChange([...docs, ...made]);
    if (made.some((d) => !d.dataUrl)) toast.message(`Some files were kept by name only: ${STORAGE_NOTE}`);
  };

  return (
    <div className="space-y-3" data-testid="claim-doc-slots">
      <p className="text-xs text-fg-muted" data-testid="doc-missing-count">
        {missing.length > 0
          ? `${missing.length} required document${missing.length > 1 ? "s" : ""} missing: ${missing.map((m) => m.label).join("; ")}. `
          : "All required documents are attached. "}
        You can raise without them. The claims team will ask you for anything missing.
      </p>
      {kinds.map((k) => {
        const mine = list.filter((d) => d.kind === k.kind);
        const isReq = k.required;
        const gen = auto(k.kind);
        return (
          <div key={k.kind} className="rounded-xl border border-line p-3.5" data-testid={`doc-slot-${k.kind}`}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-medium text-fg">
                  {k.label}
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${isReq ? "bg-emphasis text-fg-on-emphasis" : "bg-surface-muted text-fg-tertiary"}`}>{isReq ? "Required" : "Optional"}</span>
                  {mine.length > 0 || gen ? <Check className="h-4 w-4 text-success-fg-600" /> : isReq && <span className="rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-fg-700">Missing</span>}
                </p>
                <p className="mt-0.5 text-xs text-fg-muted">{k.hint}</p>
                {gen && <p className="mt-0.5 text-xs text-success-fg-700">{k.kind === "bill" ? "Generated from the linked invoice." : "Covered by the attached scribe note."}</p>}
              </div>
              <button
                type="button"
                onClick={() => refs.current[k.kind]?.click()}
                disabled={busy === k.kind}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-fg-secondary hover:bg-surface-subtle cursor-pointer disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" /> {busy === k.kind ? "Adding" : "Upload"}
              </button>
              <input
                ref={(el) => { refs.current[k.kind] = el; }}
                type="file"
                multiple
                accept={k.accept}
                className="hidden"
                onChange={(e) => { add(k.kind, e.target.files); e.target.value = ""; }}
              />
            </div>
            {mine.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {mine.map((d) => (
                  <DocChip key={d.id} doc={d} onRemove={() => onChange(docs.filter((x) => x.id !== d.id))} />
                ))}
              </div>
            )}
          </div>
        );
      })}
      {extras.length > 0 && (
        <div className="rounded-xl border border-line p-3.5" data-testid="doc-slot-extras">
          <p className="text-sm font-medium text-fg">Other documents</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {extras.map((d) => (
              <DocChip key={d.id} doc={d} onRemove={() => onChange(docs.filter((x) => x.id !== d.id))} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Documents tab of a claim: what has been sent to the claims team, plus add-more. */
export function ClaimSentDocs({ claim }: { claim: Claim }) {
  const [kind, setKind] = useState<DocKind>("other");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const list = (claim.claimDocuments || []).map(toBridgeDoc).sort((a, b) => b.at - a.at);
  const kindOptions = [
    ...docProfile({ region: claim.region, claimType: claim.region === "IN" ? claim.claimType : undefined, inPatient: /^21|inpatient|in-patient/i.test(claim.placeOfService || ""), serviceText: claimServiceText(claim) }).map((s) => ({ kind: s.kind, label: s.label })),
    { kind: "other" as DocKind, label: "Other" },
  ];
  const raised = !!claim.raisedAt;

  const add = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setBusy(true);
    const made = await Promise.all(Array.from(files).map((f) => fileToDoc(f, kind)));
    const r = addClaimDocuments(claim.id, made);
    setBusy(false);
    if (!r.stored) toast.warning("Storage full in this demo, file name only");
    else toast.success(raised ? `Sent ${made.length === 1 ? made[0].name : `${made.length} files`} to the claims team` : "Saved to the claim");
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-5" data-testid="sent-docs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-fg">{raised ? "Sent to the claims team" : "Claim documents"}</p>
        <div className="flex items-center gap-2">
          <select value={kind} onChange={(e) => setKind(e.target.value as DocKind)} aria-label="Document type" className="h-8 rounded-lg border border-line bg-surface px-2 text-xs text-fg-secondary">
            {kindOptions.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
          </select>
          <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-fg-on-emphasis hover:bg-primary-800-alt3 cursor-pointer disabled:opacity-50">
            <Upload className="h-3.5 w-3.5" /> {busy ? "Adding" : "Add document"}
          </button>
          <input ref={ref} type="file" multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        </div>
      </div>
      {list.length === 0 ? (
        <p className="mt-3 text-sm text-fg-subtle">No documents yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line-subtle">
          {list.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-2.5 text-sm">
              <DocChip doc={d} />
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-fg-tertiary">{docKindLabel(d.kind)}</span>
              <span className="ml-auto text-xs text-fg-subtle">{fmtDateTime(d.at)}</span>
              {d.dataUrl ? (
                <button type="button" onClick={() => openDoc(d)} className="text-xs font-medium text-brand-fg hover:underline cursor-pointer">Open</button>
              ) : (
                <span className="text-xs text-fg-subtle">{STORAGE_NOTE}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
