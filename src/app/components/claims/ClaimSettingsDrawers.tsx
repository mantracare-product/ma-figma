import { useState } from "react";
import { X, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getClinicSettings, saveClinicSettings } from "../../../lib/clinicSettings";
import { getInsurerDirectory, saveInsurerEntry, deleteInsurerEntry, InsurerEntry } from "../../../lib/insurerDirectory";
import { Grid, TextField } from "./ClaimUi";

const Shell = ({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) => (
  <div className="fixed inset-0 z-[1000] flex justify-end bg-black/40">
    <div className="relative flex h-full flex-col border-l border-slate-200 bg-white shadow-2xl" style={{ width: "68vw", minWidth: 780, maxWidth: 1150 }}>
      <button type="button" onClick={onClose} aria-label="Close drawer" className="absolute top-4 -left-10 z-50 flex h-10 w-10 items-center justify-center rounded-l-full bg-[#1E293B] text-white shadow-lg cursor-pointer"><X className="h-4 w-4" /></button>
      <div className="bg-[#FCFCFD] px-7 pt-5 pb-3"><h1 className="text-[17px] font-bold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>{title}</h1></div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#F8FAFC] p-6"><div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5">{children}</div></div>
      {footer && <div className="flex justify-end gap-2.5 border-t border-slate-200 bg-white px-7 py-3">{footer}</div>}
    </div>
  </div>
);

const btn = "h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer";

/** Hospital details printed on claim documents. */
export function ClinicSettingsDrawer({ onClose }: { onClose: () => void }) {
  const [c, setC] = useState(getClinicSettings());
  const pickStamp = (f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setC((x) => ({ ...x, stampImage: String(r.result) }));
    r.readAsDataURL(f);
  };
  return (
    <Shell title="Clinic details" onClose={onClose} footer={<>
      <button className={`${btn} border border-slate-200 text-slate-700`} onClick={onClose}>Cancel</button>
      <button className={`${btn} bg-blue-600 text-white`} data-testid="save-clinic" onClick={() => { saveClinicSettings(c); toast.success("Saved"); onClose(); }}>Save</button>
    </>}>
      <Grid>
        <TextField label="Hospital name" value={c.hospitalName} onCommit={(v) => setC({ ...c, hospitalName: v })} />
        <TextField label="ROHINI ID" mono value={c.rohiniId} onCommit={(v) => setC({ ...c, rohiniId: v })} />
        <TextField label="Address" span value={c.address} onCommit={(v) => setC({ ...c, address: v })} />
        <TextField label="Email" type="email" value={c.email} onCommit={(v) => setC({ ...c, email: v })} />
      </Grid>
      <div className="mt-5">
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#475569]">Stamp</p>
        {c.stampImage && <img src={c.stampImage} alt="Hospital stamp" className="mb-2 h-20 rounded border border-slate-200 object-contain" />}
        <input type="file" accept="image/*" onChange={(e) => pickStamp(e.target.files?.[0])} className="text-xs" />
      </div>
    </Shell>
  );
}

/** Where to send claim documents. Contact details only; no logins are kept. */
export function InsurerDirectoryDrawer({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<InsurerEntry[]>(getInsurerDirectory());
  const edit = (i: number, patch: Partial<InsurerEntry>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const save = () => {
    getInsurerDirectory().filter((o) => !rows.some((r) => r.id === o.id)).forEach((o) => deleteInsurerEntry(o.id));
    rows.forEach(saveInsurerEntry);
    toast.success("Saved");
    onClose();
  };
  return (
    <Shell title="Insurer directory" onClose={onClose} footer={<>
      <button className={`${btn} border border-slate-200 text-slate-700`} onClick={onClose}>Cancel</button>
      <button className={`${btn} bg-blue-600 text-white`} data-testid="save-directory" onClick={save}>Save</button>
    </>}>
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div key={r.id} className="grid grid-cols-[1fr_1.3fr_1.3fr_auto_auto] items-end gap-3 rounded-xl border border-slate-200 p-3">
            <TextField label="Insurer" value={r.name} onCommit={(v) => edit(i, { name: v })} />
            <TextField label="Preauth email" type="email" value={r.preauthEmail} onCommit={(v) => edit(i, { preauthEmail: v })} />
            <TextField label="Claims email" type="email" value={r.claimsEmail} onCommit={(v) => edit(i, { claimsEmail: v })} />
            <label className="flex items-center gap-1.5 pb-2 text-xs font-medium text-slate-700"><input type="checkbox" checked={r.hardCopyRequired} onChange={(e) => edit(i, { hardCopyRequired: e.target.checked })} />Hard copy</label>
            <button type="button" aria-label="Remove insurer" onClick={() => setRows(rows.filter((_, k) => k !== i))} className="pb-2 text-slate-300 hover:text-red-500 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
            <div className="col-span-full flex items-center gap-3 border-t border-slate-100 pt-2 text-xs text-slate-600">
              <span className="font-semibold">Preauth form</span>
              {r.preauthForm ? (
                <>
                  <span className="truncate" data-testid={`insurer-form-${r.id}`}>{r.preauthForm.name}</span>
                  <button type="button" className="font-semibold text-slate-500 hover:text-red-500 cursor-pointer" onClick={() => edit(i, { preauthForm: undefined })}>Remove</button>
                </>
              ) : (
                <input type="file" accept="application/pdf" aria-label={`Preauth form for ${r.name || "insurer"}`} data-testid={`insurer-form-input-${r.id}`} className="text-xs"
                  onChange={(e) => {
                    const f = e.target.files?.[0]; if (!f) return;
                    const rd = new FileReader();
                    rd.onload = () => edit(i, { preauthForm: { name: f.name, dataUrl: String(rd.result) } });
                    rd.readAsDataURL(f);
                  }} />
              )}
            </div>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setRows([...rows, { id: `ins-${Date.now()}`, name: "", preauthEmail: "", claimsEmail: "", hardCopyRequired: false }])} className="mt-3 flex items-center gap-1 text-xs font-semibold text-slate-500 hover:underline cursor-pointer"><Plus className="h-3.5 w-3.5" />Add insurer</button>
    </Shell>
  );
}
