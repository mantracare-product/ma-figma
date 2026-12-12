import { fmtDate } from "../../../lib/dateFmt";
import { findInsurer } from "../../../lib/insurerDirectory";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, Zap } from "lucide-react";
import {
  INDIA_PAYERS, POPULAR_PAYERS, claimMoney,
  type ChronicIllness, type Claim, type ClaimDocument, type ClaimQuery, type PreauthDetails,
} from "../../../lib/claimsStore";
import { claimAmounts } from "../../../lib/claimAmounts";
import type { Payment } from "../../types/invoiceTypes";
import { getPoliciesForClient, newPolicyId, saveClientInsurance, type ClientInsurance } from "../../../lib/clientInsuranceStore";
import { CLOSURE_REASONS } from "../../../lib/claimStageRules";
import { AddLink, ClaimCard, Field, FileField, Grid, SegToggle, SelectField, TextArea, TextField } from "./ClaimUi";
import { nextStep } from "../../../lib/claimNextStep";
import ClaimCodingCard from "./ClaimCodingCard";

export type CardId = "patient" | "insurance" | "visit" | "coding" | "preauth" | "approvals" | "queries" | "courier" | "closure";
export const DEFAULT_ORDER: CardId[] = ["patient", "insurance", "visit", "coding", "preauth", "approvals", "queries", "courier", "closure"];

export interface CardsCtx {
  claim: Claim;
  payments: Payment[];
  /** Mantra works this claim: everything is read only. */
  readOnly: boolean;
  patch: (p: Partial<Claim>) => void;
  /** Self-managed and allowed to spend credits. */
  canCheckEligibility: boolean;
  onCheckEligibility: () => void;
  /** Move the claim to the stage in this system category (used by Add query). Returns false if the workflow has none. */
  moveToCategory: (category: string) => boolean;
  /** The stage category the claim is in now. */
  stageCategory?: string;
  stageIsLost: boolean;
}

const sub = "mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle";
const today = () => new Date().toISOString().slice(0, 10);

/* ───────────── Next step ───────────── */
export function NextStepCard({ claim, payments, stage, mantra }: { claim: Claim; payments: Payment[]; stage?: { id: string; systemCategory?: string; stageCategory?: string }; mantra: boolean }) {
  const ns = nextStep(claim, stage, claimAmounts(claim, payments), mantra);
  if (ns.text === "—") return null;
  const shown = ns.missing.slice(0, 4);
  const more = ns.missing.length - shown.length;
  return (
    <div className={`rounded-2xl border px-5 py-3.5 shadow-xs ${ns.done ? "border-line bg-surface" : ns.missing.length ? "border-warning-200 bg-warning-50/60" : "border-primary-200 bg-primary-50/50"}`} data-testid="next-step-card">
      <p className="text-sm font-semibold text-fg"><span className="text-fg-muted">{ns.done ? "Status: " : "Next: "}</span><span data-testid="next-step-text">{ns.done ? ns.long : ns.long.charAt(0).toLowerCase() + ns.long.slice(1)}</span>{ns.done ? "" : "."}</p>
      {ns.missing.length > 0 && (
        <p className="mt-1 text-xs font-medium text-warning-fg-800" data-testid="next-step-missing">Missing: {shown.join(", ")}{more > 0 ? ` +${more} more` : ""}.</p>
      )}
    </div>
  );
}

/* ───────────── Money strip ───────────── */
export function MoneyStrip({ claim, payments }: { claim: Claim; payments: Payment[] }) {
  const a = claimAmounts(claim, payments);
  const cells: Array<[string, number, string?]> = [
    ["Claimed", a.claimed], ["Approved", a.approved], ["Received", a.received], ["Patient pays", a.patientPays],
  ];
  return (
    <div className="rounded-2xl border border-line bg-surface px-5 py-4 shadow-xs" data-testid="money-strip">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-x-4 gap-y-3">
        {cells.map(([l, v]) => (
          <div key={l}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary-alt2">{l}</p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-fg" data-testid={`money-${l.toLowerCase().replace(" ", "-")}`}>{claimMoney(claim, v)}</p>
          </div>
        ))}
      </div>
      {a.patientPays > 0 && (
        <p className="mt-3 border-t border-line-subtle pt-3 text-xs font-semibold text-warning-fg-700" data-testid="collect-from-patient">
          Collect from patient {claimMoney(claim, a.patientPays)}
        </p>
      )}
    </div>
  );
}

/* ───────────── Patient ───────────── */
function PatientCard({ claim, patch, readOnly }: CardsCtx) {
  return (
    <Grid>
      <TextField label="Name" value={claim.patientName} disabled={readOnly} onCommit={(v) => patch({ patientName: v })} />
      <TextField label="Date of birth" type="date" value={claim.patientDob} disabled={readOnly} onCommit={(v) => patch({ patientDob: v })} />
      <TextField label="Phone" type="tel" value={claim.patientPhone} disabled={readOnly} onCommit={(v) => patch({ patientPhone: v })} />
      <TextField label="Email" type="email" value={claim.patientEmail} disabled={readOnly} onCommit={(v) => patch({ patientEmail: v })} />
      <TextField label="Address" span value={claim.patientAddress} disabled={readOnly} onCommit={(v) => patch({ patientAddress: v })} />
    </Grid>
  );
}

/* ───────────── Insurance ───────────── */
function InsuranceCard({ claim, patch, readOnly, canCheckEligibility, onCheckEligibility }: CardsCtx) {
  const india = claim.region === "IN";
  const payers = india ? INDIA_PAYERS : POPULAR_PAYERS;
  const [version, setVersion] = useState(0);
  const policies = useMemo(() => (claim.patientId ? getPoliciesForClient(claim.patientId) : []), [claim.patientId, version]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ insurerId: payers[0].id, policyNo: "", tpaName: "" });

  const choose = (id: string) => {
    const pol = policies.find((p) => p.id === id);
    if (!pol) return patch({ insuranceId: undefined });
    const payer = [...INDIA_PAYERS, ...POPULAR_PAYERS].find((p) => p.id === pol.insurerId);
    patch({
      insuranceId: pol.id,
      payer: payer ?? { id: pol.insurerId, name: pol.insurerName, payerId: pol.insurerId, type: "Private" },
      insuredId: pol.policyNo,
      tpaName: pol.tpaName,
      groupNumber: pol.groupNo ?? claim.groupNumber,
    });
  };

  const addPolicy = () => {
    if (!claim.patientId || !draft.policyNo.trim()) return;
    const payer = payers.find((p) => p.id === draft.insurerId)!;
    const pol: ClientInsurance = {
      id: newPolicyId(), clientId: claim.patientId, insurerId: payer.id, insurerName: payer.name,
      tpaName: draft.tpaName.trim() || undefined, policyNo: draft.policyNo.trim(),
      priority: policies.some((p) => p.priority === "primary") ? "secondary" : "primary",
    };
    saveClientInsurance(pol);
    setVersion((v) => v + 1);
    setAdding(false);
    setDraft({ insurerId: payers[0].id, policyNo: "", tpaName: "" });
    patch({ insuranceId: pol.id, payer, insuredId: pol.policyNo, tpaName: pol.tpaName });
    toast.success("Policy saved to the client");
  };

  const secondary = policies.filter((p) => p.id !== claim.insuranceId);
  const [showSecondary, setShowSecondary] = useState(false);

  // The claim's own policy always shows, even when the client has none saved
  const matched = policies.find((p) => p.id === claim.insuranceId) || policies.find((p) => p.policyNo === claim.insuredId && claim.insuredId);
  const ownLabel = claim.insuredId && !/^INS-0+$/.test(claim.insuredId) ? `${claim.payer?.name || "Policy"} · ${claim.insuredId}` : "";
  const policyOptions = [
    ...(matched || !ownLabel ? [] : [{ value: "__claim", label: ownLabel }]),
    ...policies.map((p) => ({ value: p.id, label: `${p.insurerName} · ${p.policyNo}` })),
  ];
  const policyValue = matched?.id || (ownLabel ? "__claim" : undefined);
  const secPolicy = policies.find((p) => p.id === claim.secondaryInsuranceId);

  return (
    <div>
      <Grid>
        <SelectField
          label="Policy" span disabled={readOnly || policyOptions.length === 0}
          value={policyValue} placeholder={policyOptions.length ? "Choose a saved policy" : "No saved policies"}
          options={policyOptions}
          onCommit={(id) => { if (id !== "__claim") choose(id); }}
        />
        <SelectField
          label="Insurer" value={claim.payer?.id} disabled={readOnly}
          options={payers.map((p) => ({ value: p.id, label: p.name }))}
          onCommit={(id) => { const p = payers.find((x) => x.id === id); if (p) patch({ payer: p }); }}
        />
        {india && <TextField label="TPA" value={claim.tpaName} disabled={readOnly} onCommit={(v) => patch({ tpaName: v || undefined })} />}
        <TextField label={india ? "Policy / card no." : "Member ID"} value={claim.insuredId} disabled={readOnly} onCommit={(v) => patch({ insuredId: v })} />
        {!india && <TextField label="Group no." value={claim.groupNumber} disabled={readOnly} onCommit={(v) => patch({ groupNumber: v })} />}
        {india && (
          <SelectField label="Claim type" value={claim.claimType} disabled={readOnly} options={["Cashless", "Reimbursement"]}
            onCommit={(v) => patch({ claimType: v as Claim["claimType"] })} />
        )}
        <SegToggle<"mantra" | "self"> label="Handled by" testId="handled-by-card" value={readOnly ? "mantra" : "self"}
          options={[{ value: "mantra", label: "Mantra" }, { value: "self", label: "You" }]} />
      </Grid>

      <div className="mt-3 rounded-xl border border-line-subtle px-3.5 py-2" data-testid="secondary-insurance-row">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary-alt2">Secondary insurance</span>
          <span className="flex items-center gap-3">
            <span className="truncate text-xs text-fg-tertiary" data-testid="secondary-value">{secPolicy ? `${secPolicy.insurerName} · ${secPolicy.policyNo}` : "None"}</span>
            {!readOnly && (
              <button type="button" onClick={() => setShowSecondary((v) => !v)} aria-expanded={showSecondary} data-testid="toggle-secondary"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer">
                {showSecondary ? "Done" : secPolicy ? "Change" : "+ Add"}
              </button>
            )}
          </span>
        </div>
        {showSecondary && (
          <div className="mt-2" data-testid="secondary-insurance">
            <SelectField
              label="Secondary policy" value={claim.secondaryInsuranceId} disabled={readOnly || secondary.length === 0}
              placeholder={secondary.length ? "None" : "No other saved policies"}
              options={secondary.map((p) => ({ value: p.id, label: `${p.insurerName} · ${p.policyNo}` }))}
              onCommit={(v) => patch({ secondaryInsuranceId: v || undefined })}
            />
          </div>
        )}
      </div>

      {india && (() => {
        const e = findInsurer(claim.payer?.id, claim.payer?.name);
        if (!e) return null;
        return (
          <div className="mt-3 space-y-0.5">
            {e.preauthEmail && <p className="truncate text-xs text-fg-muted" data-testid="send-by" title={e.preauthEmail}>Send by: <span className="font-medium text-fg-secondary">Email {e.preauthEmail}</span></p>}
            {e.hardCopyRequired && <p className="text-xs text-fg-muted" data-testid="courier-note">Courier hard copy needed</p>}
          </div>
        );
      })()}

      <div className="mt-4 flex items-center justify-between">
        {claim.eligibility?.verified === true ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-success-200 bg-success-50 px-2.5 py-0.5 text-[11px] font-bold text-success-fg-700" data-testid="eligibility-badge">
            <BadgeCheck className="h-3.5 w-3.5" /> Verified
          </span>
        ) : <span />}
        {!readOnly && (
          <button
            type="button" onClick={onCheckEligibility} disabled={!canCheckEligibility} data-testid="check-eligibility"
            title={canCheckEligibility ? "Costs 5 credits" : "Not available"}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5 text-warning-fg-500" /> Check eligibility · 5
          </button>
        )}
      </div>

      {!readOnly && (
        adding ? (
          <div className="mt-3 rounded-xl border border-line bg-surface-subtle/60 p-3.5">
            <Grid>
              <SelectField label="Insurer" value={draft.insurerId} options={payers.map((p) => ({ value: p.id, label: p.name }))} onCommit={(v) => setDraft({ ...draft, insurerId: v || payers[0].id })} />
              <TextField label="Policy no." value={draft.policyNo} onCommit={(v) => setDraft({ ...draft, policyNo: v })} />
              {india && <TextField label="TPA" value={draft.tpaName} onCommit={(v) => setDraft({ ...draft, tpaName: v })} />}
            </Grid>
            <div className="mt-3 flex justify-end gap-3">
              <button type="button" onClick={() => setAdding(false)} className="text-xs font-semibold text-fg-muted hover:text-fg-secondary cursor-pointer">Cancel</button>
              <button type="button" onClick={addPolicy} disabled={!draft.policyNo.trim() || !claim.patientId} className="text-xs font-semibold text-primary-fg-600 hover:underline disabled:opacity-40 cursor-pointer">Save policy</button>
            </div>
          </div>
        ) : (
          <AddLink onClick={() => setAdding(true)} disabled={!claim.patientId}>Add policy</AddLink>
        )
      )}

    </div>
  );
}

/* ───────────── Visit ───────────── */
function VisitCard({ claim, patch, readOnly }: CardsCtx) {
  const india = claim.region === "IN";
  return (
    <Grid>
      <TextField label="Facility" value={claim.facility} disabled={readOnly} onCommit={(v) => patch({ facility: v })} />
      <TextField label={india ? "Treating doctor" : "Rendering provider"} value={claim.renderingProviderName} disabled={readOnly} onCommit={(v) => patch({ renderingProviderName: v })} />
      {!india && (
        <>
          <TextField label="Supervising provider" value={claim.supervisingProviderName} disabled={readOnly} onCommit={(v) => patch({ supervisingProviderName: v })} />
          <TextField label="Referring provider" value={claim.referringProviderName} disabled={readOnly} onCommit={(v) => patch({ referringProviderName: v })} />
          <TextField label="Provider NPI" mono value={claim.renderingProviderNpi} disabled={readOnly} onCommit={(v) => patch({ renderingProviderNpi: v })} />
          <TextField label="Place of service" value={claim.placeOfService} disabled={readOnly} onCommit={(v) => patch({ placeOfService: v })} />
        </>
      )}
      <TextField label="Admission date" type="date" value={claim.admissionDate} disabled={readOnly} onCommit={(v) => patch({ admissionDate: v || undefined })} />
      <TextField label="Discharge date" type="date" value={claim.dischargeDate} disabled={readOnly} onCommit={(v) => patch({ dischargeDate: v || undefined })} />
    </Grid>
  );
}

/* ───────────── Preauth details (India) ───────────── */
const ILLNESS: Array<[ChronicIllness, string]> = [
  ["diabetes", "Diabetes"], ["heart_disease", "Heart disease"], ["hypertension", "Hypertension"], ["hyperlipidaemia", "Hyperlipidaemia"],
  ["osteoarthritis", "Osteoarthritis"], ["asthma_copd", "Asthma / COPD"], ["cancer", "Cancer"], ["alcohol_drug_use", "Alcohol / drug use"],
  ["hiv_std", "HIV / STD"], ["other", "Other"],
];
const TREATMENT: Array<[NonNullable<PreauthDetails["lineOfTreatment"]>[number], string]> = [
  ["medical", "Medical"], ["surgical", "Surgical"], ["intensive_care", "Intensive care"], ["investigation", "Investigation"], ["non_allopathic", "Non-allopathic"],
];
const ESTIMATE: Array<[keyof NonNullable<PreauthDetails["estimate"]>, string]> = [
  ["roomPerDay", "Room per day"], ["investigations", "Investigations"], ["icu", "ICU"], ["ot", "OT"],
  ["professionalFees", "Professional fees"], ["medicines", "Medicines, consumables, implants"], ["other", "Other"], ["package", "Package"],
];

export const estimateTotal = (pd?: PreauthDetails) => {
  const e = pd?.estimate || {};
  const days = pd?.expectedDays || 0;
  return (e.roomPerDay || 0) * days + (e.investigations || 0) + (e.icu || 0) + (e.ot || 0) + (e.professionalFees || 0) + (e.medicines || 0) + (e.other || 0) + (e.package || 0);
};

/** Filled / total preauth fields, for the "12/30" count on the card header. */
export function preauthCount(claim: Claim): [number, number] {
  const pd: PreauthDetails = claim.preauthDetails || {};
  const has = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);
  const signed = has(claim.signedPreauth);
  if (claim.region !== "IN") {
    const f = [pd.surgeryName, pd.procedureCode, pd.expectedDays, pd.admissionType, signed || undefined];
    return [f.filter(has).length, f.length];
  }
  const f: unknown[] = [
    pd.complaintAndFindings, pd.durationDays, pd.firstConsultationDate, pd.pastHistory,
    Object.values(pd.chronicIllness || {}).some((x) => x?.present === true) || undefined,
    pd.lineOfTreatment,
    pd.surgeryName, pd.procedureCode, pd.doctorPhone, pd.doctorQualification, pd.doctorRegistrationNo,
    pd.admissionType, pd.admissionTime, pd.roomType, pd.expectedDays, pd.icuDays,
    ...ESTIMATE.map(([k]) => pd.estimate?.[k]),
    pd.attendantPhone, pd.occupation, pd.employeeIdOrCorporate, pd.familyPhysician, pd.otherHealthInsurance,
    signed || undefined,
  ];
  return [f.filter(has).length, f.length];
}

const Check = ({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <label className="flex items-center gap-2 text-xs font-medium text-fg-soft-alt">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-3.5 w-3.5 cursor-pointer rounded border-line-strong" />
    {label}
  </label>
);

function PreauthCard({ claim, patch, readOnly }: CardsCtx) {
  const pd: PreauthDetails = claim.preauthDetails || {};
  const set = (p: Partial<PreauthDetails>) => patch({ preauthDetails: { ...pd, ...p } });
  const n = (v: string) => (v === "" ? undefined : Number(v));
  const total = estimateTotal(pd);
  const accidentOn = !!pd.accident;
  const maternityOn = !!pd.maternity;
  if (claim.region !== "IN") {
    // US prior auth: only what a prior auth needs (diagnosis and dates are on their own cards)
    return (
      <div data-testid="prior-auth-details">
        <Grid>
          <TextField label="Procedure" value={pd.surgeryName} disabled={readOnly} onCommit={(v) => set({ surgeryName: v })} />
          <TextField label="Procedure code (CPT)" mono value={pd.procedureCode} disabled={readOnly} onCommit={(v) => set({ procedureCode: v })} />
          <TextField label="Expected days" money value={pd.expectedDays} disabled={readOnly} onCommit={(v) => set({ expectedDays: n(v) })} />
          <SelectField label="Type" value={pd.admissionType} disabled={readOnly} options={[{ value: "planned", label: "Planned" }, { value: "emergency", label: "Emergency" }]}
            onCommit={(v) => set({ admissionType: (v || undefined) as PreauthDetails["admissionType"] })} />
          <FileField label="Signed prior auth" kind="preauth_form" value={claim.signedPreauth} disabled={readOnly} onCommit={(d) => patch({ signedPreauth: d })} />
        </Grid>
      </div>
    );
  }
  return (
    <div>
      <Grid>
        <TextArea label="Complaint and findings" value={pd.complaintAndFindings} disabled={readOnly} onCommit={(v) => set({ complaintAndFindings: v })} />
        <TextField label="Duration (days)" money value={pd.durationDays} disabled={readOnly} onCommit={(v) => set({ durationDays: n(v) })} />
        <TextField label="First consultation" type="date" value={pd.firstConsultationDate} disabled={readOnly} onCommit={(v) => set({ firstConsultationDate: v })} />
        <TextArea label="Past history" value={pd.pastHistory} disabled={readOnly} onCommit={(v) => set({ pastHistory: v })} />
      </Grid>

      <p className={sub}>Chronic illness</p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        {ILLNESS.map(([k, l]) => {
          const cur = pd.chronicIllness?.[k];
          return (
            <div key={k} className="flex items-center gap-2">
              <Check label={l} checked={cur?.present === true} disabled={readOnly}
                onChange={(v) => set({ chronicIllness: { ...pd.chronicIllness, [k]: { present: v, since: cur?.since } } })} />
              {cur?.present === true && (
                <input aria-label={`${l} since`} placeholder="Since" disabled={readOnly} defaultValue={cur.since}
                  onBlur={(e) => set({ chronicIllness: { ...pd.chronicIllness, [k]: { present: true, since: e.target.value } } })}
                  className="h-6 w-20 rounded-md border border-line px-1.5 text-[11px]" />
              )}
            </div>
          );
        })}
      </div>

      <p className={sub}>Line of treatment</p>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {TREATMENT.map(([k, l]) => (
          <Check key={k} label={l} disabled={readOnly} checked={pd.lineOfTreatment?.includes(k) === true}
            onChange={(v) => set({ lineOfTreatment: v ? [...(pd.lineOfTreatment || []), k] : (pd.lineOfTreatment || []).filter((x) => x !== k) })} />
        ))}
      </div>

      <p className={sub}>Surgery and doctor</p>
      <Grid>
        <TextField label="Surgery name" value={pd.surgeryName} disabled={readOnly} onCommit={(v) => set({ surgeryName: v })} />
        <TextField label="Procedure code" mono value={pd.procedureCode} disabled={readOnly} onCommit={(v) => set({ procedureCode: v })} />
        <TextField label="Doctor phone" type="tel" value={pd.doctorPhone} disabled={readOnly} onCommit={(v) => set({ doctorPhone: v })} />
        <TextField label="Qualification" value={pd.doctorQualification} disabled={readOnly} onCommit={(v) => set({ doctorQualification: v })} />
        <TextField label="Registration no." value={pd.doctorRegistrationNo} disabled={readOnly} onCommit={(v) => set({ doctorRegistrationNo: v })} />
      </Grid>

      <p className={sub}>Admission</p>
      <Grid>
        <SelectField label="Type" value={pd.admissionType} disabled={readOnly} options={[{ value: "planned", label: "Planned" }, { value: "emergency", label: "Emergency" }]}
          onCommit={(v) => set({ admissionType: (v || undefined) as PreauthDetails["admissionType"] })} />
        <TextField label="Admission time" type="time" value={pd.admissionTime} disabled={readOnly} onCommit={(v) => set({ admissionTime: v })} />
        <TextField label="Room type" value={pd.roomType} disabled={readOnly} onCommit={(v) => set({ roomType: v })} />
        <TextField label="Expected days" money value={pd.expectedDays} disabled={readOnly} onCommit={(v) => set({ expectedDays: n(v) })} />
        <TextField label="ICU days" money value={pd.icuDays} disabled={readOnly} onCommit={(v) => set({ icuDays: n(v) })} />
      </Grid>

      <p className={sub}>Estimate</p>
      <Grid>
        {ESTIMATE.map(([k, l]) => (
          <TextField key={k} label={l} money value={pd.estimate?.[k]} disabled={readOnly} onCommit={(v) => set({ estimate: { ...pd.estimate, [k]: n(v) } })} />
        ))}
      </Grid>
      <div className="mt-3 flex items-center justify-between border-t border-line-subtle pt-3 text-sm">
        <span className="font-medium text-fg-muted">Estimated total</span>
        <span className="font-mono font-semibold tabular-nums text-fg" data-testid="estimate-total">{claimMoney(claim, total)}</span>
      </div>

      <p className={sub}>Other details</p>
      <Grid>
        <TextField label="Attendant phone" type="tel" value={pd.attendantPhone} disabled={readOnly} onCommit={(v) => set({ attendantPhone: v })} />
        <TextField label="Occupation" value={pd.occupation} disabled={readOnly} onCommit={(v) => set({ occupation: v })} />
        <TextField label="Employee ID / corporate" value={pd.employeeIdOrCorporate} disabled={readOnly} onCommit={(v) => set({ employeeIdOrCorporate: v })} />
        <TextField label="Family physician" value={pd.familyPhysician} disabled={readOnly} onCommit={(v) => set({ familyPhysician: v })} />
        <SelectField label="Other health insurance" value={pd.otherHealthInsurance === true ? "yes" : pd.otherHealthInsurance === false ? "no" : ""} disabled={readOnly}
          options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]}
          onCommit={(v) => set({ otherHealthInsurance: v === "yes" ? true : v === "no" ? false : undefined })} />
      </Grid>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        <Check label="Due to injury or accident" checked={accidentOn} disabled={readOnly} onChange={(v) => set({ accident: v ? {} : undefined })} />
        <Check label="Maternity" checked={maternityOn} disabled={readOnly} onChange={(v) => set({ maternity: v ? {} : undefined })} />
      </div>
      {accidentOn && (
        <>
          <p className={sub}>Accident</p>
          <Grid>
            <TextField label="Date of injury" type="date" value={pd.accident?.dateOfInjury} disabled={readOnly} onCommit={(v) => set({ accident: { ...pd.accident, dateOfInjury: v } })} />
            <TextField label="FIR no." value={pd.accident?.firNo} disabled={readOnly} onCommit={(v) => set({ accident: { ...pd.accident, firNo: v } })} />
          </Grid>
          <div className="mt-3 flex gap-6">
            <Check label="Reported to police" checked={pd.accident?.reportedToPolice === true} disabled={readOnly} onChange={(v) => set({ accident: { ...pd.accident, reportedToPolice: v } })} />
            <Check label="Alcohol or substance involved" checked={pd.accident?.alcoholOrSubstance === true} disabled={readOnly} onChange={(v) => set({ accident: { ...pd.accident, alcoholOrSubstance: v } })} />
          </div>
        </>
      )}
      {maternityOn && (
        <>
          <p className={sub}>Maternity</p>
          <Grid cols={3}>
            {(["g", "p", "l", "a"] as const).map((k) => (
              <TextField key={k} label={k.toUpperCase()} money value={pd.maternity?.[k]} disabled={readOnly} onCommit={(v) => set({ maternity: { ...pd.maternity, [k]: n(v) } })} />
            ))}
            <TextField label="Expected delivery" type="date" value={pd.maternity?.expectedDeliveryDate} disabled={readOnly} onCommit={(v) => set({ maternity: { ...pd.maternity, expectedDeliveryDate: v } })} />
          </Grid>
        </>
      )}

      <p className={sub}>Signed form</p>
      <Grid>
        <FileField label="Signed preauth" kind="preauth_form" value={claim.signedPreauth} disabled={readOnly} onCommit={(d) => patch({ signedPreauth: d })} />
      </Grid>
    </div>
  );
}

/* ───────────── Approvals ───────────── */
function ApprovalsCard({ claim, patch, readOnly }: CardsCtx) {
  const n = (v: string) => (v === "" ? undefined : Number(v));
  return (
    <Grid>
      <TextField label="Insurer claim no." value={claim.insurerClaimNo} disabled={readOnly} onCommit={(v) => patch({ insurerClaimNo: v || undefined })} />
      <TextField label="Final bill amount" money value={claim.finalBillAmount} disabled={readOnly} onCommit={(v) => patch({ finalBillAmount: n(v) })} />
      <TextField label="Initial approved amount" money value={claim.initialApprovedAmount} disabled={readOnly} onCommit={(v) => patch({ initialApprovedAmount: n(v) })} />
      <FileField label="Initial approval letter" kind="other" value={claim.initialApprovalLetter} disabled={readOnly} onCommit={(d) => patch({ initialApprovalLetter: d })} />
      <TextField label="Final approved amount" money value={claim.finalApprovedAmount} disabled={readOnly} onCommit={(v) => patch({ finalApprovedAmount: n(v) })} />
      <FileField label="Final approval letter" kind="other" value={claim.finalApprovalLetter} disabled={readOnly} onCommit={(d) => patch({ finalApprovalLetter: d })} />
    </Grid>
  );
}

/* ───────────── Queries ───────────── */
function QueriesCard({ claim, patch, readOnly, moveToCategory, stageCategory }: CardsCtx) {
  const list = claim.queries || [];
  const reimb = claim.claimType === "Reimbursement";
  const afterApproval = ["initial_approval", "ready", "submitted", "final_query", "final_approval", "dispatch", "paid"].includes(stageCategory || "");
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [round, setRound] = useState<ClaimQuery["round"]>(reimb || afterApproval ? "final" : "preauth");
  useEffect(() => { setRound(reimb || afterApproval ? "final" : "preauth"); }, [reimb, afterApproval]);

  const save = () => {
    if (!text.trim()) return;
    const q: ClaimQuery = { id: `q-${Date.now()}`, round, askedOn: today(), asked: text.trim() };
    patch({ queries: [q, ...list] });
    // One Query stage covers both rounds; reimbursement workflows still have their own final query stage
    if (round === "preauth" ? true : !moveToCategory("final_query")) moveToCategory("in_review");
    setText(""); setAdding(false);
  };
  const update = (id: string, p: Partial<ClaimQuery>) => patch({ queries: list.map((q) => (q.id === id ? { ...q, ...p } : q)) });

  return (
    <div>
      {list.length === 0 && !adding && <p className="text-xs text-fg-subtle">None</p>}
      <ul className="space-y-3">
        {list.map((q) => (
          <li key={q.id} className="rounded-xl border border-line-subtle p-3.5" data-testid="query-row">
            <div className="mb-2 flex items-center gap-2 text-[11px] text-fg-subtle">
              <span className="rounded-full bg-surface-muted px-2 py-0.5 font-semibold text-fg-tertiary">{q.round === "preauth" ? "Preauth" : "Final"}</span>
              <span>Asked {fmtDate(q.askedOn)}</span>
              {q.repliedOn && <span>· Replied {fmtDate(q.repliedOn)}</span>}
            </div>
            <p className="text-xs font-medium text-fg-soft-alt">{q.asked}</p>
            <div className="mt-3">
              <TextArea label="Reply" value={q.reply} disabled={readOnly} onCommit={(v) => update(q.id, { reply: v, repliedOn: v ? q.repliedOn || today() : undefined })} />
            </div>
            <div className="mt-3 space-y-2">
              {(q.attachments || []).map((d) => <p key={d.id} className="truncate text-[11px] text-fg-muted">{d.name}</p>)}
              {!readOnly && (
                <FileField label="Attach" value={undefined} onCommit={(d) => d && update(q.id, { attachments: [...(q.attachments || []), d as ClaimDocument] })} />
              )}
            </div>
          </li>
        ))}
      </ul>
      {!readOnly && (adding ? (
        <div className="mt-3 rounded-xl border border-line bg-surface-subtle/60 p-3.5">
          <Grid>
            {!reimb && <SelectField label="Round" value={round} options={[{ value: "preauth", label: "Preauth" }, { value: "final", label: "Final" }]} onCommit={(v) => setRound((v || "preauth") as ClaimQuery["round"])} />}
            <TextArea label="What was asked" value={text} onCommit={setText} />
          </Grid>
          <div className="mt-3 flex justify-end gap-3">
            <button type="button" onClick={() => setAdding(false)} className="text-xs font-semibold text-fg-muted hover:text-fg-secondary cursor-pointer">Cancel</button>
            <button type="button" onClick={save} data-testid="save-query" className="text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer">Save query</button>
          </div>
        </div>
      ) : <AddLink onClick={() => setAdding(true)}>Add query</AddLink>)}
    </div>
  );
}

/* ───────────── Courier ───────────── */
function CourierCard({ claim, patch, readOnly }: CardsCtx) {
  return (
    <Grid>
      <TextField label="Courier date" type="date" value={claim.courier?.date} disabled={readOnly} onCommit={(v) => patch({ courier: { ...claim.courier, date: v || undefined } })} />
      <TextField label="Tracking / POD no." value={claim.courier?.trackingNo} disabled={readOnly} onCommit={(v) => patch({ courier: { ...claim.courier, trackingNo: v || undefined } })} />
    </Grid>
  );
}

/* ───────────── Closure ───────────── */
function ClosureCard({ claim, patch, readOnly }: CardsCtx) {
  return (
    <Grid>
      <SelectField label="Reason" value={claim.closure?.reason} disabled={readOnly} options={CLOSURE_REASONS}
        onCommit={(v) => patch({ closure: v ? { ...claim.closure, reason: v as NonNullable<Claim["closure"]>["reason"] } : undefined })} />
      <TextField label="Note" value={claim.closure?.note} disabled={readOnly || !claim.closure}
        onCommit={(v) => claim.closure && patch({ closure: { ...claim.closure, note: v || undefined } })} />
    </Grid>
  );
}

/* ───────────── Registry ───────────── */
export const CARD_TITLES: Record<CardId, string> = {
  patient: "Patient", insurance: "Insurance", visit: "Visit", coding: "Diagnosis and charges", preauth: "Preauth details",
  approvals: "Approvals", queries: "Queries", courier: "Courier", closure: "Closure",
};

/** Which cards a claim shows. */
export function visibleCards(c: Claim, stageIsLost: boolean): CardId[] {
  const india = c.region === "IN";
  return DEFAULT_ORDER.filter((id) => {
    if (id === "courier") return india && (!findInsurer(c.payer?.id, c.payer?.name) || findInsurer(c.payer?.id, c.payer?.name)!.hardCopyRequired || !!c.courier);
    if (id === "closure") return stageIsLost || !!c.closure;
    return true;
  });
}

export function CardBody({ id, ctx }: { id: CardId; ctx: CardsCtx }) {
  switch (id) {
    case "patient": return <PatientCard {...ctx} />;
    case "insurance": return <InsuranceCard {...ctx} />;
    case "visit": return <VisitCard {...ctx} />;
    case "coding": return <ClaimCodingCard claim={ctx.claim} readOnly={ctx.readOnly} onSaved={(c) => ctx.patch(c)} />;
    case "preauth": return <PreauthCard {...ctx} />;
    case "approvals": return <ApprovalsCard {...ctx} />;
    case "queries": return <QueriesCard {...ctx} />;
    case "courier": return <CourierCard {...ctx} />;
    case "closure": return <ClosureCard {...ctx} />;
  }
}

export { ClaimCard };
