import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Archive, ShieldCheck } from "lucide-react";
import PageTopBar from "../layout/PageTopBar";
import { TableComponent, type TableColumn } from "../ui/TableComponent";
import TableActivityCell from "../activity/TableActivityCell";
import { SegmentedStageBar } from "../common/SegmentedStageBar";
import ClaimDetailDrawer from "../claims/ClaimDetailDrawer";
import ClientPayerDrawer from "./ClientPayerDrawer";
import EligibilityDrawer from "../eligibility/EligibilityDrawer";
import { EligibilityResultBadge } from "../eligibility/EligibilityResultBadge";
import { getPoliciesForClient, saveClientInsurance, coversOf, statusOf, CLIENT_INSURANCE_CHANGED_EVENT, type ClientInsurance } from "../../../lib/clientInsuranceStore";
import { POPULAR_PAYERS, INDIA_PAYERS, CLAIMS_CHANGED_EVENT, getStoredClaims, claimMoney, type Claim } from "../../../lib/claimsStore";
import { ORG_PAYERS_EVENT } from "../../../lib/orgPayersStore";
import { getAllClaimPayments } from "../../../lib/claimPayments";
import { claimAmounts } from "../../../lib/claimAmounts";
import { getClaimWorkflows, isMantraWorkflow, workflowOfClaim } from "../../../lib/claimWorkflows";
import { fmtDate } from "../../../lib/dateFmt";

/**
 * Contact > Insurance. Two sub-tabs (the PageTopBar mode pills, as Forms / Form Flows use):
 *  - Payers: the patient's insurance (clientInsuranceStore), with the Payer drawer (registry module "payer").
 *  - Claims: this patient's claims, matched by clientId, then patientId for old claims. Never by name.
 * Only arranges existing components. All data comes from the stores.
 */

const COVERS_LABEL: Record<string, string> = { medical: "Medical", vision: "Vision", dental: "Dental" };

const payerOf = (p: ClientInsurance) => [...POPULAR_PAYERS, ...INDIA_PAYERS].find((x) => x.id === p.insurerId);

interface Props {
  clientId: string;
  client: any;
  /** Opens the create-claim drawer with this patient filled in. */
  onNewClaim: () => void;
}

export default function ClientInsuranceTab({ clientId, client, onNewClaim }: Props) {
  const [mode, setMode] = useState<"payers" | "claims">("payers");
  const [search, setSearch] = useState("");
  const [version, setVersion] = useState(0);
  const [drawer, setDrawer] = useState<{ policy: ClientInsurance | null } | null>(null);
  const [elgDrawer, setElgDrawer] = useState<{ clientId: string; clientInsuranceId?: string; logId?: string } | null>(null);
  const [openClaim, setOpenClaim] = useState<Claim | null>(null);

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
    setDrawer({ policy });
  };

  const openVerifyDrawer = (policy?: ClientInsurance | null, logId?: string) => {
    const active = policies.filter((p) => statusOf(p) === "active");
    const chosenId = policy?.id || (active.length === 1 ? active[0].id : undefined);
    setElgDrawer({ clientId, clientInsuranceId: chosenId, logId });
  };

  const eligibilityBadge = (p: ClientInsurance) => {
    if (statusOf(p) === "archived" || (p.validTill && p.validTill < new Date().toISOString().slice(0, 10))) {
      return <span className="inline-flex rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-bold text-fg-muted">Expired</span>;
    }
    return <EligibilityResultBadge status={p.eligibility?.status || "not_checked"} />;
  };

  const payerColumns: TableColumn<ClientInsurance>[] = [
    { id: "payer", header: "Payer", render: (p) => <span className="text-sm font-semibold text-fg">{p.insurerName}</span> },
    { id: "covers", header: "Covers", render: (p) => <span className="inline-flex rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-bold text-fg-secondary">{COVERS_LABEL[coversOf(p)]}</span> },
    { id: "planType", header: "Plan type", render: (p) => <span className="text-xs text-fg-secondary">{payerOf(p)?.type || "—"}</span> },
    { id: "plan", header: "Plan", render: (p) => <span className="text-xs text-fg-secondary">{p.planType || "—"}</span> },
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
    {
      id: "lastActivity",
      header: "Last Activity",
      align: "left",
      render: (c) => (
        <TableActivityCell
          clientId={c.clientId || c.patientId || clientId}
          claimId={c.id}
          appointmentId={c.appointmentId ? String(c.appointmentId) : undefined}
          defaultAssignee={isMantraWorkflow(workflowOfClaim(c, workflows)) ? "Mantra" : c.renderingProviderName}
          onOpenActivity={() => setOpenClaim(c)}
        />
      ),
    },
    {
      id: "responsible",
      header: "Responsible",
      align: "left",
      render: (c) => {
        const label = isMantraWorkflow(workflowOfClaim(c, workflows))
          ? "Mantra"
          : c.renderingProviderName || c.renderingProvider || (c as any).responsible || c.billingProviderName || "—";
        return <span className="whitespace-nowrap text-xs text-fg-secondary">{label}</span>;
      },
    },
  ];

  const tabBar = (
    <PageTopBar
      modes={[{ id: "payers", label: "Payers", badge: policies.length }, { id: "claims", label: "Claims", badge: claims.length }]}
      activeMode={mode}
      onModeChange={(m) => { setMode(m as "payers" | "claims"); setSearch(""); }}
      searchQuery={search}
      onSearchChange={setSearch}
      searchPlaceholder={mode === "payers" ? "Search payers..." : "Search claims..."}
      secondaryActions={
        <button
          type="button"
          onClick={() => openVerifyDrawer()}
          data-testid="verify-eligibility-contact-topbar"
          className="inline-flex h-[36px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Verify eligibility</span>
        </button>
      }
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
            { label: "Verify eligibility", icon: <ShieldCheck className="w-3.5 h-3.5" />, onClick: (p) => openVerifyDrawer(p), hidden: (p) => statusOf(p) === "archived" },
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

      <ClientPayerDrawer
        isOpen={!!drawer}
        clientId={clientId}
        client={client}
        policy={drawer?.policy ?? null}
        onClose={() => setDrawer(null)}
        onSaved={(saved) => setDrawer({ policy: saved })}
        onVerifyEligibility={({ clientId: cid, clientInsuranceId, logId }) => {
          setElgDrawer({ clientId: cid, clientInsuranceId, logId });
        }}
        onOpenClaim={(claimId) => {
          const found = claims.find((c) => c.id === claimId);
          if (found) setOpenClaim(found);
        }}
      />

      <EligibilityDrawer
        isOpen={!!elgDrawer}
        clientId={elgDrawer?.clientId}
        clientInsuranceId={elgDrawer?.clientInsuranceId}
        logId={elgDrawer?.logId}
        onClose={() => setElgDrawer(null)}
        onSaved={() => setVersion((v) => v + 1)}
      />

      {openClaim && <ClaimDetailDrawer isOpen onClose={() => setOpenClaim(null)} claim={openClaim} />}
    </div>
  );
}
