import { useState } from "react";
import { Pencil, Plus, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import type { Claim, ClaimDiagnosisCode, ClaimServiceLine } from "../../../lib/claimsStore";
import { claimMoney, saveClaim } from "../../../lib/claimsStore";
import { INDIA_PROCEDURES } from "../../../lib/indiaProcedures";
import ICDCodeInput from "../ui/ICDCodeInput";

const POINTERS: ClaimDiagnosisCode["pointer"][] = ["A", "B", "C", "D"];
const field = "h-8 w-full rounded-md border border-line bg-surface px-2 text-xs text-fg-soft outline-none focus:border-primary-400";
const lineTotal = (l: ClaimServiceLine) => (Number(l.chargeAmount) || 0) * (Number(l.units) || 1);

/**
 * Diagnoses and charges on the claim overview. Shows what was filled from the visit, scribe note and invoice,
 * and lets the clinic fix it in place. Read only when Mantra is working the claim.
 */
export default function ClaimCodingCard({ claim, readOnly, onSaved }: { claim: Claim; readOnly?: boolean; onSaved: (c: Claim) => void }) {
  const india = claim.region === "IN";
  const [editing, setEditing] = useState(false);
  const [dx, setDx] = useState<ClaimDiagnosisCode[]>([]);
  const [lines, setLines] = useState<ClaimServiceLine[]>([]);

  const start = () => {
    setDx((claim.diagnosisCodes || []).map((d) => ({ ...d })));
    setLines((claim.lines || []).map((l) => ({ ...l })));
    setEditing(true);
  };

  const save = () => {
    const cleanDx = dx.filter((d) => d.code.trim()).map((d, i) => ({ ...d, pointer: POINTERS[i] }));
    const cleanLines = lines.filter((l) => l.cptCode.trim() || l.description.trim());
    const updated: Claim = {
      ...claim,
      diagnosisCodes: cleanDx,
      lines: cleanLines,
      totalCharge: cleanLines.reduce((n, l) => n + lineTotal(l), 0),
      updatedAt: new Date().toISOString(),
    };
    saveClaim(updated);
    onSaved(updated);
    setEditing(false);
    toast.success("Saved");
  };

  const setLine = (id: string, patch: Partial<ClaimServiceLine>) => setLines((p) => p.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const shownDx = claim.diagnosisCodes || [];
  const shownLines = claim.lines || [];

  return (
    <div className="rounded-xl border border-line bg-surface p-5 shadow-xs" data-testid="coding-card">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>Diagnosis and charges</h3>
        {readOnly ? (
          <span className="text-[11px] text-fg-subtle">Mantra handles coding</span>
        ) : editing ? (
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setEditing(false)} className="inline-flex h-7 items-center gap-1 rounded-md border border-line px-2 text-xs text-fg-tertiary hover:bg-surface-subtle cursor-pointer"><X className="h-3 w-3" /> Cancel</button>
            <button type="button" onClick={save} data-testid="coding-save" className="inline-flex h-7 items-center gap-1 rounded-md bg-primary-600 px-2.5 text-xs font-semibold text-fg-on-emphasis hover:bg-primary-700 cursor-pointer"><Check className="h-3 w-3" /> Save</button>
          </div>
        ) : (
          <button type="button" onClick={start} data-testid="coding-edit" className="inline-flex h-7 items-center gap-1 rounded-md border border-line px-2 text-xs font-medium text-fg-tertiary hover:bg-surface-subtle cursor-pointer"><Pencil className="h-3 w-3" /> Edit</button>
        )}
      </div>

      {/* Diagnoses */}
      <p className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">{india ? "Diagnosis (ICD-10)" : "Diagnosis (ICD-10-CM)"}</p>
      {editing ? (
        <div className="space-y-2">
          {dx.map((d, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary-100 font-mono text-xs font-bold text-primary-fg-700">{POINTERS[i]}</span>
              <div className="min-w-0 flex-1">
                <ICDCodeInput
                  value={d.code}
                  region={india ? "IN" : "US"}
                  placeholder={india ? "H25.1" : "H25.11"}
                  onChange={(code, opt) => setDx((p) => p.map((x, j) => (j === i ? { ...x, code, description: opt?.shortDescription ?? x.description } : x)))}
                />
              </div>
              <button type="button" aria-label="Remove diagnosis" onClick={() => setDx((p) => p.filter((_, j) => j !== i))} className="text-fg-faint hover:text-danger-fg-500 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {dx.length < 4 && (
            <button type="button" onClick={() => setDx((p) => [...p, { pointer: POINTERS[p.length], code: "", description: "" }])} className="inline-flex items-center gap-1 text-xs font-medium text-primary-fg-600 hover:underline cursor-pointer"><Plus className="h-3 w-3" /> Add diagnosis</button>
          )}
        </div>
      ) : shownDx.length === 0 ? (
        <p className="text-xs text-fg-subtle">None yet</p>
      ) : (
        <ul className="space-y-1.5">
          {shownDx.map((d, i) => (
            <li key={i} className="flex items-baseline gap-2 text-sm">
              <span className="w-4 font-mono text-[11px] font-bold text-primary-fg-600">{d.pointer}</span>
              <span className="font-mono font-semibold text-fg">{d.code}</span>
              <span className="truncate text-xs text-fg-muted">{d.description}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Charges */}
      <p className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">{india ? "Package and charges" : "Services and charges"}</p>
      {editing ? (
        <div className="space-y-2">
          {india && <datalist id="cc-procedures">{INDIA_PROCEDURES.map((p) => <option key={p.name} value={p.name} />)}</datalist>}
          <div className="grid grid-cols-[1fr_110px_56px_90px_20px] gap-2 text-[10px] font-semibold uppercase text-fg-subtle">
            <span>{india ? "Package / procedure" : "Description"}</span><span>{india ? "Insurer code" : "CPT"}</span><span>Qty</span><span className="text-right">{india ? "Rate" : "Charge"}</span><span />
          </div>
          {lines.map((l) => (
            <div key={l.id} className="grid grid-cols-[1fr_110px_56px_90px_20px] items-center gap-2">
              <input className={field} list={india ? "cc-procedures" : undefined} value={l.description} onChange={(e) => setLine(l.id, { description: e.target.value })} />
              <input className={field + " font-mono"} value={l.cptCode} onChange={(e) => setLine(l.id, { cptCode: e.target.value })} />
              <input className={field} type="number" min={1} value={l.units} onChange={(e) => setLine(l.id, { units: parseInt(e.target.value) || 1 })} />
              <input className={field + " text-right"} type="number" min={0} value={l.chargeAmount} onChange={(e) => setLine(l.id, { chargeAmount: parseFloat(e.target.value) || 0 })} />
              <button type="button" aria-label="Remove line" onClick={() => setLines((p) => p.filter((x) => x.id !== l.id))} className="text-fg-faint hover:text-danger-fg-500 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setLines((p) => [...p, { id: `ln-${Date.now()}`, serviceDate: claim.serviceDate, cptCode: "", description: "", diagnosisPointer: "A", units: 1, chargeAmount: 0 }])}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary-fg-600 hover:underline cursor-pointer"
          >
            <Plus className="h-3 w-3" /> Add line
          </button>
        </div>
      ) : shownLines.length === 0 ? (
        <p className="text-xs text-fg-subtle">None yet</p>
      ) : (
        <ul className="divide-y divide-line-subtle">
          {shownLines.map((l, i) => (
            <li key={l.id || i} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate text-fg">{l.description || "-"}</p>
                <p className="text-[11px] text-fg-subtle">{[l.cptCode, (l.units || 1) > 1 ? `x${l.units}` : ""].filter(Boolean).join(" · ")}</p>
              </div>
              <span className="font-mono text-xs font-semibold text-fg-soft">{claimMoney(claim, lineTotal(l))}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-line-subtle pt-3 text-sm">
        <span className="font-medium text-fg-muted">Total</span>
        <span className="font-mono font-semibold text-fg">
          {claimMoney(claim, editing ? lines.reduce((n, l) => n + lineTotal(l), 0) : claim.totalCharge || 0)}
        </span>
      </div>
    </div>
  );
}
