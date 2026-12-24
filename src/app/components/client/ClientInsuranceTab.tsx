import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, Plus, Pencil, Archive, Zap, ShieldCheck } from "lucide-react";
import PageTopBar from "../layout/PageTopBar";
import { TableComponent, type TableColumn } from "../ui/TableComponent";
import DrawerShell from "../ui/DrawerShell";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import DraggableOverviewSections, { type OverviewSection } from "../profile/DraggableOverviewSections";
import { FieldInputRenderer } from "../fields/FieldInputRenderer";
import { SegmentedStageBar } from "../common/SegmentedStageBar";
import ClaimDetailDrawer from "../claims/ClaimDetailDrawer";
import { useFieldRegistry } from "../../context/FieldRegistryContext";
import { getPoliciesForClient, saveClientInsurance, conflictingPrimary, newPolicyId, coversOf, statusOf, CLIENT_INSURANCE_CHANGED_EVENT, type ClientInsurance } from "../../../lib/clientInsuranceStore";
import { POPULAR_PAYERS, INDIA_PAYERS, CLAIMS_CHANGED_EVENT, getStoredClaims, claimMoney, type Claim } from "../../../lib/claimsStore";
import { getOrgPayers, ORG_PAYERS_EVENT } from "../../../lib/orgPayersStore";
import { runEligibilityForPolicy } from "../../../lib/claimActions";
import { getAllClaimPayments } from "../../../lib/claimPayments";
import { claimAmounts } from "../../../lib/claimAmounts";
import { getClaimWorkflows, workflowOfClaim } from "../../../lib/claimWorkflows";
import { fmtDate } from "../../../lib/dateFmt";

/**
 * Contact > Insurance. Two sub-tabs (the PageTopBar mode pills, as Forms / Form Flows use):
 *  - Payers: the patient's insurance (clientInsuranceStore), with the Payer drawer (registry module "payer").
 *  - Claims: this patient's claims, matched by clientId, then patientId for old claims. Never by name.
 * Only arranges existing components. All data comes from the stores.
 */

const COVERS_LABEL: Record<string, string> = { medical: "Medical", vision: "Vision", dental: "Dental" };

const payerOf = (p: ClientInsurance) => [...POPULAR_PAYERS, ...INDIA_PAYERS].find((x) => x.id === p.insurerId);

/** Values shown in the drawer, from a saved payer (or the patient, for a new one). */
function toFieldValues(p: ClientInsurance | null, client: any): Record<string, any> {
  if (!p) {
    return { covers: "medical", priority: "primary", relationship: "Self", subscriber_name: client?.name || "", subscriber_dob: client?.dob || client?.dateOfBirth || client?.date_of_birth || "" };
  }
  return {
    payer: p.insurerId, policy_name: (p as any).policyName ?? p.planType ?? "", covers: coversOf(p), plan_type: p.planType ?? "",
    member_id: p.memberId ?? p.policyNo, group_number: p.groupNo ?? "", effective_date: p.effectiveDate ?? "", expiry_date: p.validTill ?? "",
    priority: p.priority, relationship: p.relation ?? "Self", subscriber_dob: p.subscriberDob ?? "", subscriber_name: p.holderName ?? "",
    card_front: p.cardFront ?? "", card_back: p.cardBack ?? "",
  };
}

function toPolicy(v: Record<string, any>, clientId: string, base: ClientInsurance | null): ClientInsurance {
  const orgPayers = getOrgPayers();
  const payer = orgPayers.find((x) => x.id === v.payer || x.name === v.payer) || [...POPULAR_PAYERS, ...INDIA_PAYERS].find((x) => x.id === v.payer);
  return {
    ...(base ?? {}),
    id: base?.id ?? newPolicyId(), clientId,
    insurerId: String(v.payer || base?.insurerId || ""), insurerName: payer?.name ?? (base?.insurerId === v.payer ? base.insurerName : String(v.payer || "")),
    payerId: payer?.payerId || undefined, policyNo: String(v.member_id || ""), memberId: String(v.member_id || ""),
    groupNo: v.group_number || undefined, planType: v.plan_type || v.policy_name || undefined, policyName: v.policy_name || undefined, effectiveDate: v.effective_date || undefined, validTill: v.expiry_date || undefined,
    covers: (v.covers || "medical") as ClientInsurance["covers"], priority: v.priority === "secondary" ? "secondary" : "primary",
    relation: v.relationship || undefined, subscriberDob: v.subscriber_dob || undefined, holderName: v.subscriber_name || undefined,
    cardFront: v.card_front || undefined, cardBack: v.card_back || undefined, status: base?.status ?? "active",
  } as ClientInsurance;
}

interface Props {
  clientId: string;
  client: any;
  /** Opens the create-claim drawer with this patient filled in. */
  onNewClaim: () => void;
}

export default function ClientInsuranceTab({ clientId, client, onNewClaim }: Props) {
  const { getAllSections } = useFieldRegistry();
  const [mode, setMode] = useState<"payers" | "claims">("payers");
  const [search, setSearch] = useState("");
  const [version, setVersion] = useState(0);
  const [drawer, setDrawer] = useState<{ policy: ClientInsurance | null } | null>(null);
  const [values, setValues] = useState<Record<string, any>>({});
  const [sections, setSections] = useState<OverviewSection[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [clash, setClash] = useState<{ next: ClientInsurance; first: ClientInsurance } | null>(null);
  const [openClaim, setOpenClaim] = useState<Claim | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const h = () => setVersion((v) => v + 1);
    window.addEventListener(CLIENT_INSURANCE_CHANGED_EVENT, h);
    window.addEventListener(CLAIMS_CHANGED_EVENT, h);
    window.addEventListener(ORG_PAYERS_EVENT, h);
    return () => {
      window.removeEventListener(CLIENT_INSURANCE_CHANGED_EVENT, h);
      window.removeEventListener(CLAIMS_CHANGED_EVENT, h);
      window.removeEventListener(ORG_PAYERS_EVENT, h);
    };
  }, []);

  const orgPayers = useMemo(() => getOrgPayers(), [version]);
  const fieldOptionsOverride = useMemo(() => {
    const payerOpts = orgPayers.map((p, i) => ({ id: p.id || i + 1, label: p.name, value: p.id }));
    const selectedOrgPayer = orgPayers.find((p) => p.id === values.payer || p.name === values.payer);
    const policyList =
      selectedOrgPayer?.policies && selectedOrgPayer.policies.length > 0
        ? selectedOrgPayer.policies
        : ["Gold PPO", "Silver HMO", "HDHP Saver"];
    return {
      payer: payerOpts,
      policy_name: policyList.map((name, i) => ({ id: i + 1, label: name, value: name })),
    };
  }, [orgPayers, values.payer]);

  const policies = useMemo(() => getPoliciesForClient(clientId), [clientId, version]);
  const claims = useMemo(
    () => getStoredClaims().filter((c) => (c.clientId ? String(c.clientId) === String(clientId) : String(c.patientId) === String(clientId))),
    [clientId, version],
  );
  const payments = useMemo(() => getAllClaimPayments(), [version]);
  const workflows = useMemo(() => getClaimWorkflows(), [version]);

  const q = search.trim().toLowerCase();
  const shownPolicies = policies.filter((p) => !q || `${p.insurerName} ${p.memberId ?? ""} ${p.groupNo ?? ""}`.toLowerCase().includes(q));
  const shownClaims = claims.filter((c) => !q || `${c.claimNumber} ${c.payer?.name ?? ""} ${c.appointmentTitle ?? ""}`.toLowerCase().includes(q));

  const openDrawer = (policy: ClientInsurance | null) => {
    setValues(toFieldValues(policy, client));
    setSections(
      getAllSections("payer").map((s) => ({ id: s.id, title: s.title, description: s.description, fieldKeys: s.fieldKeys, isCustom: s.source !== "system" })) as OverviewSection[],
    );
    setMissing([]);
    setDrawer({ policy });
  };

  const setField = (k: string, v: any) =>
    setValues((prev) => {
      const next = { ...prev, [k]: v };
      if (k === "payer") {
        const selectedPayer = orgPayers.find((x) => x.id === v || x.name === v);
        const payerPolicies = selectedPayer?.policies || [];
        if (payerPolicies.length > 0) {
          next.policy_name = payerPolicies.includes(next.policy_name) ? next.policy_name : payerPolicies[0];
        } else {
          next.policy_name = "";
        }
      }
      // Subscriber is the patient: name and date of birth come from the contact
      if (k === "relationship" && v === "Self") {
        next.subscriber_name = client?.name || next.subscriber_name;
        next.subscriber_dob = client?.dob || client?.dateOfBirth || client?.date_of_birth || next.subscriber_dob;
      }
      return next;
    });

  const commit = (policy: ClientInsurance) => {
    saveClientInsurance(policy);
    setDrawer(null);
    setClash(null);
    toast.success("Payer saved");
  };

  const save = () => {
    const required: Array<[string, string]> = [["payer", "Payer"], ["covers", "Covers"], ["member_id", "Member ID"], ["relationship", "Relationship to patient"]];
    const lack = required.filter(([k]) => !values[k]);
    if (lack.length) {
      setMissing(lack.map(([k]) => k));
      toast.error(`Fill in: ${lack.map(([, l]) => l).join(", ")}`);
      return;
    }
    const next = toPolicy(values, clientId, drawer?.policy ?? null);
    const first = conflictingPrimary(next);
    if (first) setClash({ next, first });
    else commit(next);
  };

  const check = (p: ClientInsurance) => {
    setBusy(true);
    setTimeout(() => {
      const r = runEligibilityForPolicy(p.id);
      setBusy(false);
      if (r.ok === true) toast.success(`Eligibility verified. ${r.cost} credits used, ${r.balance} left.`);
      else toast.error((r as { error: string }).error);
    }, 600);
  };

  const eligibilityBadge = (p: ClientInsurance) => {
    if (statusOf(p) === "archived" || (p.validTill && p.validTill < new Date().toISOString().slice(0, 10))) return <span className="inline-flex rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-bold text-fg-muted">Expired</span>;
    if (p.eligibility?.status === "verified") return <span className="inline-flex items-center gap-1 rounded-full border border-success-200 bg-success-50 px-2.5 py-0.5 text-[11px] font-bold text-success-fg-700"><BadgeCheck className="h-3.5 w-3.5" />Verified</span>;
    return <span className="text-xs text-fg-subtle">Not checked</span>;
  };

  const payerColumns: TableColumn<ClientInsurance>[] = [
    { id: "payer", header: "Payer", render: (p) => (<div><div className="text-sm font-semibold text-fg">{p.insurerName}</div><div className="text-[11px] text-fg-subtle">{[payerOf(p)?.type, p.planType].filter(Boolean).join(" · ") || (coversOf(p) === "vision" ? "Vision plan" : "")}</div></div>) },
    { id: "covers", header: "Covers", render: (p) => <span className="inline-flex rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-bold text-fg-secondary">{COVERS_LABEL[coversOf(p)]}</span> },
    { id: "priority", header: "Priority", render: (p) => <span className="text-xs text-fg-secondary">{statusOf(p) === "archived" ? "Archived" : p.priority === "primary" ? "Primary" : "Secondary"}</span> },
    { id: "member", header: "Member ID", render: (p) => <span className="font-mono text-xs">{p.memberId || p.policyNo || "—"}</span> },
    { id: "group", header: "Group No.", render: (p) => <span className="text-xs">{p.groupNo || "—"}</span> },
    { id: "subscriber", header: "Subscriber", render: (p) => <span className="text-xs">{p.relation || "Self"}</span> },
    { id: "validTill", header: "Valid till", render: (p) => <span className="text-xs">{p.validTill ? fmtDate(p.validTill) : "—"}</span> },
    { id: "eligibility", header: "Eligibility", render: eligibilityBadge },
  ];

  const claimColumns: TableColumn<Claim>[] = [
    { id: "claim", header: "Claim ID", render: (c) => <span className="font-mono text-xs font-semibold">{c.claimNumber}</span> },
    { id: "payer", header: "Payer", render: (c) => <span className="text-xs">{c.payer?.name || "—"}</span> },
    { id: "appointment", header: "Appointment", render: (c) => <span className="text-xs">{c.appointmentId ? c.appointmentTitle || c.appointmentId : "—"}</span> },
    { id: "serviceDate", header: "Service date", render: (c) => <span className="text-xs">{c.serviceDate ? fmtDate(c.serviceDate) : "—"}</span> },
    {
      id: "stage", header: "Stage",
      render: (c) => {
        const wf = workflowOfClaim(c, workflows);
        const st = wf.stages.find((s) => s.id === c.currentStageId);
        return <SegmentedStageBar stages={wf.stages} currentStageName={st?.name} currentStageId={st?.id} interactive={false} />;
      },
    },
    { id: "claimed", header: "Claimed", align: "right", render: (c) => <span className="text-xs font-mono">{claimMoney(c, c.totalCharge)}</span> },
    { id: "received", header: "Received", align: "right", render: (c) => <span className="text-xs font-mono">{claimMoney(c, claimAmounts(c, payments.filter((p) => p.claimId === c.id)).received || c.amountPaid || 0)}</span> },
    { id: "patientPays", header: "Patient pays", align: "right", render: (c) => <span className="text-xs font-mono">{claimMoney(c, c.patientResponsibility ?? claimAmounts(c, []).patientPays)}</span> },
  ];

  const eligibilitySection = (section: OverviewSection) => {
    if (section.id !== "sec-payer-eligibility") return null;
    const pol = drawer?.policy;
    const ok = pol?.eligibility?.status === "verified";
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-fg-muted">
            {ok ? (<><span className="inline-flex items-center gap-1 rounded-full border border-success-200 bg-success-50 px-2.5 py-0.5 text-[11px] font-bold text-success-fg-700"><BadgeCheck className="h-3.5 w-3.5" />Verified</span><span>Checked {fmtDate(pol!.eligibility!.checkedAt || "")}</span></>) : <span>{pol ? "Not checked yet" : "Save the payer, then check eligibility"}</span>}
          </div>
          {pol && (
            <Button variant="outline" size="sm" disabled={busy} onClick={() => check(pol)} data-testid="check-eligibility">
              <Zap className="h-3.5 w-3.5" /> Check eligibility · 5
            </Button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {(["copay", "coinsurance", "deductible_left"] as const).map((k) => (
            <FieldInputRenderer key={k} field={{ key: k, label: k === "copay" ? "Copay" : k === "coinsurance" ? "Coinsurance (%)" : "Deductible left", inputType: k === "coinsurance" ? "number" : "money", currency: "USD", module: "payer" }} value={values[k] ?? ""} onChange={() => {}} disabled />
          ))}
        </div>
      </div>
    );
  };

  const tabBar = (
    <PageTopBar
      modes={[{ id: "payers", label: "Payers", badge: policies.length }, { id: "claims", label: "Claims", badge: claims.length }]}
      activeMode={mode}
      onModeChange={(m) => { setMode(m as "payers" | "claims"); setSearch(""); }}
      searchQuery={search}
      onSearchChange={setSearch}
      searchPlaceholder={mode === "payers" ? "Search payers..." : "Search claims..."}
      primaryAction={
        mode === "payers"
          ? { label: "Add Payer", icon: <Plus className="w-3.5 h-3.5" />, onClick: () => openDrawer(null), className: "bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis" }
          : { label: "New Claim", icon: <Plus className="w-3.5 h-3.5" />, onClick: onNewClaim, className: "bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis" }
      }
    />
  );

  return (
    <div className="space-y-4" data-testid="client-insurance-tab">
      {tabBar}

      {mode === "payers" ? (
        <TableComponent
          data={shownPolicies}
          columns={payerColumns}
          getRowId={(p) => p.id}
          onRowClick={(p) => openDrawer(p)}
          rowActions={[
            { label: "Edit", icon: <Pencil className="w-3.5 h-3.5" />, onClick: (p) => openDrawer(p) },
            { label: "Check eligibility", icon: <ShieldCheck className="w-3.5 h-3.5" />, onClick: (p) => check(p), hidden: (p) => statusOf(p) === "archived" },
            { label: "Archive", icon: <Archive className="w-3.5 h-3.5" />, onClick: (p) => { saveClientInsurance({ ...p, status: "archived" }); toast.success("Payer archived"); }, hidden: (p) => statusOf(p) === "archived" },
          ]}
          emptyMessage="No payers yet. Add the patient's insurance to bill it."
        />
      ) : (
        <TableComponent
          data={shownClaims}
          columns={claimColumns}
          getRowId={(c) => c.id}
          onRowClick={(c) => setOpenClaim(c)}
          emptyMessage="No claims for this patient."
        />
      )}

      <DrawerShell
        isOpen={!!drawer}
        onClose={() => setDrawer(null)}
        title={drawer?.policy ? "Edit Payer" : "Add Payer"}
        subtitle={client?.name}
        icon={<ShieldCheck className="w-4 h-4 text-primary-fg-600" />}
        width="max-w-2xl"
        zIndex={1200}
        bodyClassName="p-5 sm:p-6 space-y-5"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setDrawer(null)}>Cancel</Button>
            <Button variant="primary" onClick={save} data-testid="save-payer">Save Payer</Button>
          </div>
        }
      >
        <DraggableOverviewSections
          mode="claim"
          customFieldsModule="payer"
          columns={2}
          sections={sections}
          onSectionsChange={setSections}
          fieldValues={values}
          onFieldValueChange={setField}
          fieldOptionsOverride={fieldOptionsOverride}
          highlightRequiredKeys={missing}
        />
      </DrawerShell>

      <Modal
        isOpen={!!clash}
        onClose={() => setClash(null)}
        title="Replace the primary payer?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => clash && commit({ ...clash.next, priority: "secondary" })}>Keep the first as primary</Button>
            <Button variant="primary" onClick={() => clash && commit(clash.next)}>Make the first one secondary</Button>
          </div>
        }
      >
        <p className="text-sm text-fg-secondary">
          {clash && `${clash.first.insurerName} is already the primary ${COVERS_LABEL[coversOf(clash.first)].toLowerCase()} payer. Make it secondary and set ${clash.next.insurerName} as primary?`}
        </p>
      </Modal>

      {openClaim && <ClaimDetailDrawer isOpen onClose={() => setOpenClaim(null)} claim={openClaim} />}
    </div>
  );
}
