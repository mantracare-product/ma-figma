import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ShieldCheck } from "lucide-react";
import Button from "../ui/Button";
import CreateClaimDrawer from "./CreateClaimDrawer";
import { Claim, CLAIMS_CHANGED_EVENT, INDIA_PAYERS, POPULAR_PAYERS, claimMoney, getStoredClaims } from "../../../lib/claimsStore";
import { needsYou, RAISED_STAGE_ID } from "../../../lib/claimRaise";

/** Live list of the real claims (the same data the Insurance & Claims page shows). */
export function useClaims(): Claim[] {
  const [claims, setClaims] = useState<Claim[]>(() => getStoredClaims());
  useEffect(() => {
    const sync = () => setClaims(getStoredClaims());
    window.addEventListener(CLAIMS_CHANGED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CLAIMS_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return claims;
}

/** Plain-language status for places outside the claims pipeline. */
export function plainStatus(c: Claim): { label: string; tone: string } {
  if (needsYou(c)) return { label: "Needs you", tone: "bg-warning-50 text-warning-fg-700 border-warning-200" };
  if (c.status === "Paid") return { label: "Settled", tone: "bg-success-50 text-success-fg-700 border-success-200" };
  if (c.status === "Rejected" || c.status === "Denied") return { label: "Rejected", tone: "bg-danger-50 text-danger-fg-700 border-danger-200" };
  if (c.status === "Submitted" || c.status === "Under Review" || c.status === "Accepted")
    return { label: "With insurer", tone: "bg-primary-50 text-primary-fg-700 border-primary-200" };
  if (c.raisedAt || c.currentStageId === RAISED_STAGE_ID) return { label: "With claims team", tone: "bg-accent-violet-50 text-accent-violet-fg-700 border-accent-violet-200" };
  return { label: "Getting ready", tone: "bg-surface-muted text-fg-secondary border-line" };
}

export function StatusPill({ claim }: { claim: Claim }) {
  const s = plainStatus(claim);
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${s.tone}`}>{s.label}</span>;
}

const money = (n: number) => "$" + (n || 0).toLocaleString("en-US");

const APPT_INS_KEY = "mantra_appt_insurance_v1";
type ApptInsurance = { payerId: string; policyNo: string; region: "IN" | "US"; status: "Verifying" | "Verified" };

const loadApptInsurance = (): Record<string, ApptInsurance> => {
  try {
    return JSON.parse(localStorage.getItem(APPT_INS_KEY) || "{}");
  } catch {
    return {};
  }
};

/** Insurance on an appointment: capture it before the visit, then create the claim from the same visit. */
export function AppointmentClaimCard({
  appointmentId,
  patient,
}: {
  appointmentId?: string | number;
  patient?: string;
}) {
  const claims = useClaims();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [ins, setIns] = useState<ApptInsurance | null>(() => (appointmentId != null ? loadApptInsurance()[String(appointmentId)] ?? null : null));
  const [payerId, setPayerId] = useState(INDIA_PAYERS[0].id);
  const [policy, setPolicy] = useState("");
  const claim = claims.find((c) => appointmentId != null && c.appointmentId != null && String(c.appointmentId) === String(appointmentId));
  const payerName = (id: string) => [...INDIA_PAYERS, ...POPULAR_PAYERS].find((p) => p.id === id)?.name ?? id;

  const saveIns = (next: ApptInsurance | null) => {
    setIns(next);
    if (appointmentId == null) return;
    const all = loadApptInsurance();
    if (next) all[String(appointmentId)] = next;
    else delete all[String(appointmentId)];
    localStorage.setItem(APPT_INS_KEY, JSON.stringify(all));
  };

  return (
    <div className="rounded-xl border border-line bg-surface p-4" data-testid="appt-claim-card">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
          <ShieldCheck className="h-4 w-4 text-brand-fg" /> Insurance
        </h3>
        {claim && <StatusPill claim={claim} />}
      </div>

      {claim ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-fg-tertiary">{claim.claimNumber} · {claim.payer?.name} · {claimMoney(claim, claim.totalCharge)}</span>
          <Link to={`/claims?claim=${claim.id}`} className="font-semibold text-brand-fg hover:underline">Open claim</Link>
        </div>
      ) : adding ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-fg-muted">Insurer / TPA
              <select value={payerId} onChange={(e) => setPayerId(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm text-fg">
                {INDIA_PAYERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="text-xs text-fg-muted">Policy number
              <input value={policy} onChange={(e) => setPolicy(e.target.value)} placeholder="e.g. SH-219922" className="mt-1 h-9 w-full rounded-lg border border-line px-2 text-sm text-fg" />
            </label>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="blue" disabled={!policy.trim()} onClick={() => { saveIns({ payerId, policyNo: policy.trim(), region: "IN", status: "Verifying" }); setAdding(false); }}>Save insurance</Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </div>
      ) : ins ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-fg-secondary">{payerName(ins.payerId)} · {ins.policyNo}</span>
            <span className={"rounded-full border px-2.5 py-0.5 text-[11px] font-medium " + (ins.status === "Verified" ? "border-success-200 bg-success-50 text-success-fg-700" : "border-warning-200 bg-warning-50 text-warning-fg-700")}>
              {ins.status === "Verified" ? "Cover verified" : "Claims team is verifying"}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Button size="sm" variant="blue" onClick={() => setOpen(true)}>Create claim</Button>
            <button type="button" className="text-xs text-fg-subtle underline hover:text-fg-tertiary cursor-pointer" onClick={() => saveIns(null)}>Remove</button>
            {ins.status === "Verifying" && (
              <button type="button" className="ml-auto text-[11px] text-fg-subtle underline hover:text-fg-tertiary cursor-pointer" title="Demo: what the claims team sends back" onClick={() => saveIns({ ...ins, status: "Verified" })}>
                Demo: team verifies
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-fg-muted">Paying through insurance? Add the policy before the visit so the claims team can check it, then create the claim after.</p>
          <div className="flex shrink-0 gap-2">
            <Button size="sm" variant="outline" onClick={() => setAdding(true)}>Add insurance</Button>
            <Button size="sm" variant="blue" onClick={() => setOpen(true)}>Create claim</Button>
          </div>
        </div>
      )}

      {open && (
        <CreateClaimDrawer
          isOpen={open}
          onClose={() => setOpen(false)}
          initialAppointmentId={appointmentId != null ? String(appointmentId) : undefined}
          initialPatientName={patient}
          initialInsurance={ins ? { payerId: ins.payerId, policyNo: ins.policyNo, region: ins.region } : undefined}
          onClaimCreated={() => setOpen(false)}
        />
      )}
    </div>
  );
}

/** One row on Overview: money waiting on insurers and claims that need the clinic. */
export function ClaimsOverviewRow() {
  const claims = useClaims();
  const needs = claims.filter(needsYou).length;
  const waiting = claims
    .filter((c) => ["Submitted", "Under Review", "Accepted"].includes(c.status) || (c.raisedAt && c.status === "Ready to Submit"))
    .reduce((sum, c) => sum + (c.totalCharge - (c.amountPaid || 0)), 0);
  return (
    <div className="col-span-1 md:col-span-2 lg:col-span-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Link to="/claims" className="flex items-center justify-between rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-brand/40">
        <div>
          <div className="text-xs font-medium text-fg-muted">Money waiting on insurers</div>
          <div className="mt-1 text-2xl font-semibold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{money(waiting)}</div>
        </div>
        <ShieldCheck className="h-6 w-6 text-brand-fg" />
      </Link>
      <Link to="/claims" className={`flex items-center justify-between rounded-2xl border p-5 transition-colors ${needs > 0 ? "border-warning-200 bg-warning-50 hover:border-warning-300" : "border-line bg-surface"}`}>
        <div>
          <div className="text-xs font-medium text-fg-muted">Claims needing you</div>
          <div className={`mt-1 text-2xl font-semibold ${needs > 0 ? "text-warning-fg-700" : "text-fg"}`} style={{ fontFamily: "Outfit, sans-serif" }}>{needs}</div>
        </div>
        <span className="text-xs font-semibold text-brand-fg">Open</span>
      </Link>
    </div>
  );
}

/** Claims card on the client profile. */
export function ClientClaimsCard({ patient }: { patient?: string }) {
  const claims = useClaims();
  const mine = claims.filter((c) => patient && c.patientName?.toLowerCase() === patient.toLowerCase());
  if (mine.length === 0) return null;
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
          <ShieldCheck className="h-4 w-4 text-brand-fg" /> Insurance claims
        </h3>
        <Link to="/claims" className="text-xs font-semibold text-brand-fg hover:underline">All claims</Link>
      </div>
      <ul className="divide-y divide-line-subtle">
        {mine.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <Link to={`/claims?claim=${c.id}`} className="min-w-0">
              <div className="truncate font-medium text-fg-soft">{c.appointmentTitle || c.lines?.[0]?.description || c.claimNumber}</div>
              <div className="text-xs text-fg-muted">{c.payer?.name} · {c.serviceDate} · {claimMoney(c, c.totalCharge)}</div>
            </Link>
            <StatusPill claim={c} />
          </li>
        ))}
      </ul>
    </div>
  );
}
