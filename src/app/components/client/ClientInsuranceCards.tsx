import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { ClaimCard, Grid, SelectField, TextArea, TextField } from "../claims/ClaimUi";
import { INDIA_PAYERS } from "../../../lib/claimsStore";
import {
  CLIENT_INSURANCE_CHANGED_EVENT, deleteClientInsurance, getPoliciesForClient, newPolicyId, saveClientInsurance,
} from "../../../lib/clientInsuranceStore";
import { getClientDefaults, saveClientDefaults } from "../../../lib/clientDefaultsStore";
import { getStoredCallLogs, PROCESS_LOGS_STORE_EVENT } from "../../../lib/processLogsStore";

/** Insurance policies saved on the client, with + Add. Claims, invoices and appointments pick from these. */
export function ClientInsuranceCard({ clientId }: { clientId: string }) {
  const [v, setV] = useState(0);
  const [adding, setAdding] = useState(false);
  const [d, setD] = useState({ insurerId: INDIA_PAYERS[0].id, policyNo: "", tpaName: "", validTill: "" });
  useEffect(() => {
    const h = () => setV((x) => x + 1);
    window.addEventListener(CLIENT_INSURANCE_CHANGED_EVENT, h);
    return () => window.removeEventListener(CLIENT_INSURANCE_CHANGED_EVENT, h);
  }, []);
  const policies = useMemo(() => getPoliciesForClient(clientId), [clientId, v]);
  const add = () => {
    const payer = INDIA_PAYERS.find((p) => p.id === d.insurerId)!;
    saveClientInsurance({
      id: newPolicyId(), clientId, insurerId: payer.id, insurerName: payer.name, policyNo: d.policyNo.trim(),
      tpaName: d.tpaName.trim() || undefined, validTill: d.validTill || undefined,
      priority: policies.some((p) => p.priority === "primary") ? "secondary" : "primary",
    });
    setD({ insurerId: INDIA_PAYERS[0].id, policyNo: "", tpaName: "", validTill: "" });
    setAdding(false);
    toast.success("Policy saved");
  };
  return (
    <ClaimCard id="client-insurance" title="Insurance" right={!adding && <button type="button" onClick={() => setAdding(true)} data-testid="add-policy" className="inline-flex items-center gap-1 text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer"><Plus className="h-3.5 w-3.5" />Add</button>}>
      {policies.length === 0 && !adding && <p className="text-xs text-fg-subtle">No policies</p>}
      <div className="space-y-2">
        {policies.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-xl border border-line px-3.5 py-2 text-xs" data-testid="policy-row">
            <span className="font-medium text-fg-soft">{p.insurerName} · <span className="font-mono">{p.policyNo}</span>{p.tpaName ? ` · ${p.tpaName}` : ""}</span>
            <span className="flex items-center gap-3">
              <span className="font-semibold capitalize text-fg-subtle">{p.priority}</span>
              <button type="button" aria-label="Remove policy" onClick={() => deleteClientInsurance(p.id)} className="text-fg-faint hover:text-danger-fg-500 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
            </span>
          </div>
        ))}
      </div>
      {adding && (
        <div className="mt-3 rounded-xl border border-line bg-surface-subtle/60 p-3.5">
          <Grid>
            <SelectField label="Insurer" value={d.insurerId} options={INDIA_PAYERS.map((p) => ({ value: p.id, label: p.name }))} onCommit={(x) => setD({ ...d, insurerId: x || INDIA_PAYERS[0].id })} />
            <TextField label="Policy no." value={d.policyNo} onCommit={(x) => setD({ ...d, policyNo: x })} />
            <TextField label="TPA" value={d.tpaName} onCommit={(x) => setD({ ...d, tpaName: x })} />
            <TextField label="Valid till" type="date" value={d.validTill} onCommit={(x) => setD({ ...d, validTill: x })} />
          </Grid>
          <div className="mt-3 flex justify-end gap-3">
            <button type="button" onClick={() => setAdding(false)} className="text-xs font-semibold text-fg-muted cursor-pointer">Cancel</button>
            <button type="button" disabled={!d.policyNo.trim()} onClick={add} className="text-xs font-semibold text-primary-fg-600 hover:underline disabled:opacity-40 cursor-pointer">Save policy</button>
          </div>
        </div>
      )}
    </ClaimCard>
  );
}

/** Defaults that carry into new claims: Diagnosis, Medications, Treatment plan. */
export function ClientDefaultsCards({ clientId }: { clientId: string }) {
  const [vals, setVals] = useState(() => getClientDefaults(clientId));
  useEffect(() => setVals(getClientDefaults(clientId)), [clientId]);
  const set = (k: keyof typeof vals) => (v: string) => setVals(saveClientDefaults(clientId, { [k]: v }));
  return (
    <>
      <ClaimCard id="default-diagnosis" title="Diagnosis"><TextArea label="" ariaLabel="Diagnosis" value={vals.diagnosis} onCommit={set("diagnosis")} /></ClaimCard>
      <ClaimCard id="default-medications" title="Medications"><TextArea label="" ariaLabel="Medications" value={vals.medications} onCommit={set("medications")} /></ClaimCard>
      <ClaimCard id="default-plan" title="Treatment plan"><TextArea label="" ariaLabel="Treatment plan" value={vals.treatmentPlan} onCommit={set("treatmentPlan")} /></ClaimCard>
    </>
  );
}

/** Calls tab: this client's calls, newest first. */
export function ClientCallsTab({ clientId, clientName }: { clientId: string; clientName: string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const h = () => setV((x) => x + 1);
    window.addEventListener(PROCESS_LOGS_STORE_EVENT, h);
    return () => window.removeEventListener(PROCESS_LOGS_STORE_EVENT, h);
  }, []);
  const rows = useMemo(
    () => getStoredCallLogs().filter((l) => l.clientId === clientId || (l.client || "").toLowerCase() === clientName.toLowerCase()).sort((a, b) => b.date.localeCompare(a.date)),
    [clientId, clientName, v],
  );
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface" data-testid="client-calls">
      <table className="w-full text-xs">
        <thead><tr className="bg-emphasis-soft text-left text-[11px] font-semibold uppercase tracking-wide text-fg-on-emphasis">
          <th className="px-3 py-2">Date</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Process</th><th className="px-3 py-2">Stage</th><th className="px-3 py-2 text-right">Duration</th>
        </tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-fg-subtle">No calls</td></tr>}
          {rows.map((l) => (
            <tr key={l.id} className="h-8 border-t border-line-subtle">
              <td className="px-3 font-mono text-fg-tertiary">{l.date}</td><td className="px-3 text-fg-secondary">{l.type}</td>
              <td className="px-3 text-fg-secondary">{l.process}</td><td className="px-3 text-fg-secondary">{l.currentStage}</td>
              <td className="px-3 text-right font-mono tabular-nums">{l.duration}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
