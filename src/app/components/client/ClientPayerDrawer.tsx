import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ShieldCheck, Eye, RotateCw, AlertTriangle, CheckCircle2, XCircle, ShieldAlert, X } from "lucide-react";
import { runEligibilityCheck } from "../../../lib/eligibilityRunner";
import { useOrganization } from "../../context/OrganizationContext";
import { useAuth } from "../../context/AuthContext";
import { getCredits } from "../../../lib/claimCredits";
import DrawerShell from "../ui/DrawerShell";
import DrawerTabBar from "../ui/DrawerTabBar";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import PageTopBar from "../layout/PageTopBar";
import { TableComponent, type TableColumn } from "../ui/TableComponent";
import TaskStyleSections, { type TaskStyleSectionDef } from "../ui/TaskStyleSections";
import { FieldBindContext, type FieldBindContextValue } from "../fields/FieldBindContext";
import { useFieldRegistry } from "../../context/FieldRegistryContext";
import {
  conflictingPrimary,
  coversOf,
  newPolicyId,
  saveClientInsurance,
  type ClientInsurance,
} from "../../../lib/clientInsuranceStore";
import { INDIA_PAYERS, POPULAR_PAYERS, getStoredClaims } from "../../../lib/claimsStore";
import { getOrgPayers, ORG_PAYERS_EVENT, type OrgPayer } from "../../../lib/orgPayersStore";
import PayerDrawer from "../claims/PayerDrawer";
import PayerRatesTab from "../claims/PayerRatesTab";
import { getActiveAdminPayers, ADMIN_PAYERS_EVENT } from "../../../lib/adminPayersStore";
import {
  ELIGIBILITY_LOGS_CHANGED_EVENT,
  getLogsFor,
  type EligibilityLog,
} from "../../../lib/eligibilityLogStore";
import { IN_PLAN_TYPE_OPTIONS, PLAN_TYPE_OPTIONS, US_SERVICE_TYPE_OPTIONS } from "../../../lib/eligibilityFormSpec";
import { getStoredClients } from "../../../lib/clientsStore";
import ContactDetailDrawer from "../contacts/ContactDetailDrawer";
import { fmtDate } from "../../../lib/dateFmt";
import { EligibilityResultBadge } from "../eligibility/EligibilityResultBadge";

const SERVICE_TYPE_LABEL = new Map(US_SERVICE_TYPE_OPTIONS.map((o) => [o.value, o.label]));

const payerOf = (idOrName?: string) => {
  if (!idOrName) return undefined;
  const org = getOrgPayers().find((x) => x.id === idOrName || x.name === idOrName);
  if (org) return org;
  return [...POPULAR_PAYERS, ...INDIA_PAYERS].find((x) => x.id === idOrName || x.name === idOrName);
};

export const inferPayerRegion = (payerIdOrName?: string, fallback: "US" | "IN" = "US"): "US" | "IN" => {
  const found = payerOf(payerIdOrName) as any;
  if (found?.region === "IN" || found?.region === "US") return found.region;
  if (payerIdOrName && INDIA_PAYERS.some((p) => p.id === payerIdOrName || p.name === payerIdOrName)) return "IN";
  if (payerIdOrName && POPULAR_PAYERS.some((p) => p.id === payerIdOrName || p.name === payerIdOrName)) return "US";
  return fallback;
};

export function toPayerFieldValues(p: ClientInsurance | null, client: any): Record<string, any> {
  if (!p) {
    return {
      covers: "medical",
      priority: "primary",
      relationship: "Self",
      subscriber_name: client?.name || "",
      subscriber_dob: client?.dob || client?.dateOfBirth || client?.date_of_birth || "",
      patient_dob: client?.dob || client?.dateOfBirth || client?.date_of_birth || "",
      eligibility_status: "Not checked",
    };
  }
  const elgStatus = p.eligibility?.status;
  return {
    payer: p.insurerId,
    payer_id: p.payerId ?? payerOf(p.insurerId)?.payerId ?? "",
    policy_name: (p as any).policyName ?? p.planType ?? "",
    covers: coversOf(p),
    plan_type: p.planType ?? "",
    member_id: p.memberId ?? p.policyNo,
    group_number: p.groupNo ?? "",
    tpa_name: p.tpaName ?? "",
    policy_no: p.policyNo ?? "",
    corporate_name: p.corporateName ?? "",
    employee_id: p.employeeId ?? "",
    effective_date: p.effectiveDate ?? "",
    expiry_date: p.validTill ?? "",
    priority: p.priority,
    relationship: p.relation ?? "Self",
    subscriber_dob: p.subscriberDob ?? "",
    subscriber_name: p.holderName ?? "",
    card_front: p.cardFront ?? "",
    card_back: p.cardBack ?? "",
    eligibility_status:
      elgStatus === "verified" ? "Verified" : elgStatus === "inactive" ? "Inactive" : "Not checked",
    eligibility_checked_at: p.eligibility?.checkedAt ?? "",
    eligibility_service_date: p.eligibility?.serviceDate ?? "",
    copay: p.eligibility?.copay ?? "",
    coinsurance: p.eligibility?.coinsurancePercent ?? "",
    deductible_left: p.eligibility?.deductibleLeft ?? "",
    cover_left: p.eligibility?.coverLeft ?? "",
    copay_percent: p.eligibility?.copayPercent ?? "",
    room_rent_limit: p.eligibility?.roomRentLimit ?? "",
  };
}

export function toClientInsuranceRecord(
  v: Record<string, any>,
  clientId: string,
  base: ClientInsurance | null
): ClientInsurance {
  const orgPayers = getOrgPayers();
  const payer =
    orgPayers.find((x) => x.id === v.payer || x.name === v.payer) ||
    [...POPULAR_PAYERS, ...INDIA_PAYERS].find((x) => x.id === v.payer || x.name === v.payer);
  const memberOrPolicy = String(v.member_id || v.policy_no || "");
  return {
    ...(base ?? {}),
    id: base?.id ?? newPolicyId(),
    clientId,
    insurerId: String(v.payer || base?.insurerId || ""),
    insurerName:
      payer?.name ?? (base?.insurerId === v.payer ? base.insurerName : String(v.payer || "")),
    payerId: payer?.payerId || v.payer_id || base?.payerId || undefined,
    policyNo: String(v.policy_no || memberOrPolicy),
    memberId: v.member_id ? String(v.member_id) : base?.memberId,
    groupNo: v.group_number || undefined,
    tpaName: v.tpa_name || undefined,
    corporateName: v.corporate_name || undefined,
    employeeId: v.employee_id || undefined,
    planType: v.plan_type || v.policy_name || undefined,
    policyName: v.policy_name || undefined,
    effectiveDate: v.effective_date || undefined,
    validTill: v.expiry_date || undefined,
    covers: (v.covers || "medical") as ClientInsurance["covers"],
    priority:
      v.priority === "secondary" ? "secondary" : (v.priority as any) || "primary",
    relation: v.relationship || undefined,
    subscriberDob: v.subscriber_dob || undefined,
    holderName: v.subscriber_name || undefined,
    cardFront: v.card_front || undefined,
    cardBack: v.card_back || undefined,
    status: base?.status ?? "active",
  } as ClientInsurance;
}

function formatBenefitsSummary(log: EligibilityLog): string {
  if (log.status === "not_found" || log.status === "could_not_check") {
    return String(log.result?.failure_reason || "—");
  }
  if (log.status !== "active") return "—";
  if (log.region === "IN") {
    const parts: string[] = [];
    if (log.result?.cover_remaining !== undefined && log.result?.cover_remaining !== "") {
      parts.push(`Cover left ₹${Number(log.result.cover_remaining).toLocaleString("en-IN")}`);
    }
    if (log.result?.policy_copay_percent !== undefined && log.result?.policy_copay_percent !== "") {
      parts.push(`Co-pay ${log.result.policy_copay_percent}%`);
    }
    return parts.length ? parts.join(" · ") : "—";
  }
  const parts: string[] = [];
  if (log.result?.copay_amount !== undefined && log.result?.copay_amount !== "") {
    parts.push(`Copay $${Number(log.result.copay_amount)}`);
  }
  if (log.result?.deductible_remaining !== undefined && log.result?.deductible_remaining !== "") {
    parts.push(`Deductible left $${Number(log.result.deductible_remaining).toLocaleString("en-US")}`);
  }
  return parts.length ? parts.join(" · ") : "—";
}

function formatMethodLabel(log: EligibilityLog): string {
  if (log.source === "imported") return "Earlier check";
  if (log.method === "mantra") return "Through Mantra";
  if (log.method === "portal") return "Portal";
  if (log.method === "phone") return "Phone";
  return "—";
}

export interface ClientPayerDrawerProps {
  isOpen: boolean;
  clientId: string;
  client: any;
  policy: ClientInsurance | null;
  zIndex?: number;
  hideSaveAndVerify?: boolean;
  onClose: () => void;
  onSaved?: (saved: ClientInsurance) => void;
  onVerifyEligibility: (opts: { clientId: string; clientInsuranceId: string; logId?: string }) => void;
  onOpenClaim?: (claimId: string) => void;
}

export default function ClientPayerDrawer({
  isOpen,
  clientId,
  client,
  policy,
  zIndex = 1200,
  hideSaveAndVerify = false,
  onClose,
  onSaved,
  onVerifyEligibility,
  onOpenClaim,
}: ClientPayerDrawerProps) {
  const { getAllSections, getAllFields } = useFieldRegistry();
  const [tab, setTab] = useState<"general" | "rates" | "logs">("general");
  const [values, setValues] = useState<Record<string, any>>({});
  const [sections, setSections] = useState<TaskStyleSectionDef[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [clash, setClash] = useState<{ next: ClientInsurance; first: ClientInsurance } | null>(null);
  const [logSearch, setLogSearch] = useState("");
  const [contactDrawerOpen, setContactDrawerOpen] = useState(false);
  const [orgPayerDrawerState, setOrgPayerDrawerState] = useState<{
    open: boolean;
    payer: OrgPayer | null;
    initialTab: "general" | "rates";
    initialName?: string;
  }>({ open: false, payer: null, initialTab: "rates" });
  const { activeOrganization, updateOrganization } = useOrganization();
  const { user } = useAuth();
  const [inlineVerifyOpen, setInlineVerifyOpen] = useState(false);
  const [inlineServiceDate, setInlineServiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [inlineDob, setInlineDob] = useState("");
  const [inlineBusy, setInlineBusy] = useState(false);
  const [inlineResultLog, setInlineResultLog] = useState<EligibilityLog | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const h = () => setTick((v) => v + 1);
    window.addEventListener(ELIGIBILITY_LOGS_CHANGED_EVENT, h);
    window.addEventListener(ORG_PAYERS_EVENT, h);
    return () => {
      window.removeEventListener(ELIGIBILITY_LOGS_CHANGED_EVENT, h);
      window.removeEventListener(ORG_PAYERS_EVENT, h);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setTab("general");
    setMissing([]);
    setClash(null);
    setLogSearch("");
    setValues(toPayerFieldValues(policy, client));
        setSections(
      getAllSections("payer")
        .filter((s) => s.id !== "sec-pay-eligibility")
        .map((s) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        fieldKeys: s.fieldKeys || [],
        isCustom: s.source !== "system",
        visibleWhen: s.visibleWhen,
      })) as TaskStyleSectionDef[]
    );
  }, [isOpen, policy, client, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const effectiveClient = useMemo(() => {
    const fresh = getStoredClients().find((c: any) => String(c.id) === String(clientId));
    return fresh || client;
  }, [clientId, client, tick]);

  const region = useMemo(() => inferPayerRegion(values.payer || policy?.insurerId, "US"), [values.payer, policy?.insurerId]);
  const needsPatientDob = useMemo(
    () => !(effectiveClient?.dob || effectiveClient?.dateOfBirth || effectiveClient?.date_of_birth),
    [effectiveClient?.dob, effectiveClient?.dateOfBirth, effectiveClient?.date_of_birth]
  );

  const orgPayers = useMemo(() => getOrgPayers(), [tick]);
  const matchedOrgPayer = useMemo(() => {
    const targetId = policy?.insurerId || values.payer;
    const targetName = (policy?.insurerName || "").trim().toLowerCase();
    return (
      orgPayers.find((p) => p.id === targetId) ||
      (targetName ? orgPayers.find((p) => p.name.trim().toLowerCase() === targetName) : undefined) ||
      null
    );
  }, [orgPayers, policy?.insurerId, policy?.insurerName, values.payer]);
  const adminPayers = useMemo(() => getActiveAdminPayers(), [tick]);
  const mergedPayers = useMemo(() => {
    const seen = new Set(orgPayers.map((p) => p.name.toLowerCase()));
    return [
      ...orgPayers,
      ...adminPayers.filter((ap) => !seen.has(ap.name.toLowerCase())),
    ];
  }, [orgPayers, adminPayers]);
  const fieldOptionsOverride = useMemo(() => {
    const payerOpts = mergedPayers.map((p, i) => ({ id: i + 1, label: p.name, value: p.id }));
    const selectedOrgPayer = mergedPayers.find((p) => p.id === values.payer || p.name === values.payer);
    const policyList =
      selectedOrgPayer?.policies && selectedOrgPayer.policies.length > 0
        ? selectedOrgPayer.policies
        : ["Gold PPO", "Silver HMO", "HDHP Saver"];
    return {
      payer: payerOpts,
      policy_name: policyList.map((name, i) => ({ id: i + 1, label: name, value: name })),
      plan_type: region === "IN" ? IN_PLAN_TYPE_OPTIONS : PLAN_TYPE_OPTIONS,
    };
  }, [mergedPayers, values.payer, region]);

  const logs = useMemo(() => {
    if (!policy) return [];
    return getLogsFor(clientId, { insurerId: policy.insurerId, insurerName: policy.insurerName });
  }, [clientId, policy, tick]);

  const shownLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) =>
      `${l.id} ${l.status} ${l.serviceDate} ${l.checkedBy} ${l.result?.failure_reason ?? ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [logs, logSearch]);

  const claimsMap = useMemo(() => {
    const map = new Map<string, string>();
    getStoredClaims().forEach((c) => map.set(c.id, c.claimNumber));
    return map;
  }, [tick]);

  const handleFieldChange = (key: string, val: any) => {
    setValues((prev) => {
      const next = { ...prev, [key]: val };
      if (key === "payer") {
        const found = payerOf(val);
        next.payer_id = found?.payerId || "";
      }
      if (key === "relationship" && val === "Self") {
        next.subscriber_name = effectiveClient?.name || "";
        next.subscriber_dob = effectiveClient?.dob || effectiveClient?.dateOfBirth || effectiveClient?.date_of_birth || "";
      }
      return next;
    });
  };

  const validateAndBuild = (): ClientInsurance | null => {
    const fields = getAllFields("payer");
    const req = fields.filter((f) => {
      if (f.key === "member_id") return region !== "IN";
      if (f.key === "policy_no") return region === "IN";
      if (f.key === "patient_dob") return false;
      if (!f.required) return false;
      if (f.visibleWhen && f.visibleWhen.some((c) => c.key === "@region" && ((c.op === "eq" && c.value !== region) || (c.op === "neq" && c.value === region)))) {
        return false;
      }
      return true;
    });
    const bad = req.filter((f) => !values[f.key]).map((f) => f.key);
    setMissing(bad);
    if (bad.length) {
      toast.error("Please fill in the required fields");
      return null;
    }
    const effectiveValues =
      values.relationship === "Self"
        ? {
            ...values,
            subscriber_name: effectiveClient?.name || values.subscriber_name || "",
            subscriber_dob:
              effectiveClient?.dob ||
              effectiveClient?.dateOfBirth ||
              effectiveClient?.date_of_birth ||
              values.subscriber_dob ||
              "",
          }
        : values;
    return toClientInsuranceRecord(effectiveValues, clientId, policy);
  };

  const commitSave = (next: ClientInsurance, thenVerify = false) => {
    saveClientInsurance(next);
    toast.success(policy ? "Payer updated" : "Payer saved");
    onSaved?.(next);
    if (thenVerify) {
      onVerifyEligibility({ clientId, clientInsuranceId: next.id });
    } else {
      onClose();
    }
  };

  const handleSave = (thenVerify = false) => {
    const next = validateAndBuild();
    if (!next) return;
    const first = conflictingPrimary(next);
    if (first && !thenVerify) {
      setClash({ next, first });
      return;
    }
    commitSave(next, thenVerify);
  };

  const handleVerifyFromExisting = () => {
    if (!policy) {
      handleSave(true);
      return;
    }
    // Check if there are unsaved changes
    const initial = toPayerFieldValues(policy, client);
    const dirty = Object.keys(initial).some((k) => String(initial[k] ?? "") !== String(values[k] ?? ""));
    if (dirty) {
      const next = validateAndBuild();
      if (!next) return;
      saveClientInsurance(next);
      onSaved?.(next);
      onVerifyEligibility({ clientId, clientInsuranceId: next.id });
      return;
    }
    onVerifyEligibility({ clientId, clientInsuranceId: policy.id });
  };

  const bindCtx: FieldBindContextValue = useMemo(
    () => ({
      visibility: { "@region": region, "@needsPatientDob": needsPatientDob, ...values },
      bind: {
        eligibility_status: { readOnly: true },
        eligibility_checked_at: { readOnly: true },
        eligibility_service_date: { readOnly: true },
        copay: { readOnly: true },
        coinsurance: { readOnly: true },
        deductible_left: { readOnly: true },
        cover_left: { readOnly: true },
        copay_percent: { readOnly: true },
        room_rent_limit: { readOnly: true },
        payer_id: { readOnly: true },
      },
      options: fieldOptionsOverride,
    }),
    [region, values, fieldOptionsOverride]
  );

  const renderSectionFooter = (section: TaskStyleSectionDef) => {
    if (section.id !== "sec-pay-eligibility") return null;
    return (
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          {policy?.eligibility?.checkedAt && (
            <span className="text-xs text-fg-muted">
              Checked {fmtDate(policy.eligibility.checkedAt)}
            </span>
          )}
        </div>
        {policy && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleVerifyFromExisting}
            data-testid="verify-eligibility-payer-drawer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Verify eligibility
          </Button>
        )}
      </div>
    );
  };

  const logColumns: TableColumn<EligibilityLog>[] = [
    {
      id: "checkedOn",
      header: "Checked on",
      render: (l) => <span className="text-xs text-fg">{fmtDate(l.checkedAt)}</span>,
    },
    {
      id: "serviceDate",
      header: "Service date",
      render: (l) => <span className="text-xs">{l.serviceDate ? fmtDate(l.serviceDate) : "—"}</span>,
    },
    {
      id: "checkedFor",
      header: "Checked for",
      render: (l) => {
        const val =
          l.region === "IN"
            ? String(l.request?.treatment_type || "—")
            : SERVICE_TYPE_LABEL.get(String(l.request?.service_type || "")) || String(l.request?.service_type || "—");
        return <span className="text-xs">{val}</span>;
      },
    },
    {
      id: "benefits",
      header: "Benefits",
      render: (l) => <span className="text-xs text-fg-secondary">{formatBenefitsSummary(l)}</span>,
    },
    {
      id: "memberId",
      header: "Member ID",
      render: (l) => (
        <span className="font-mono text-xs">
          {String(l.request?.elg_member_id || l.request?.elg_policy_no || l.request?.elg_card_id || "—")}
        </span>
      ),
    },
    {
      id: "checkedBy",
      header: "Checked by",
      render: (l) => <span className="text-xs">{l.checkedBy || "—"}</span>,
    },
  ];

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title={policy ? "Edit Payer" : "Add Payer"}
        subtitle={client?.name}
        icon={<ShieldCheck className="w-4 h-4 text-primary-fg-600" />}
        width="max-w-2xl"
        zIndex={zIndex}
        bodyClassName="p-5 sm:p-6 space-y-5"
        tabs={
          <DrawerTabBar
            drawerId="client-payer-drawer"
            className="flex items-center gap-6 -mb-2.5"
            activeTab={tab}
            onTabChange={(id) => setTab(id as any)}
            tabs={[
              { id: "general", label: "General" },
              ...(region !== "IN" ? [{ id: "rates", label: "Rates" }] : []),
              { id: "logs", label: "Eligibility", count: logs.length },
            ]}
          />
        }
        footer={
          tab === "logs" || tab === "rates" ? (
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              {!policy && !hideSaveAndVerify && (
                <Button
                  variant="outline"
                  onClick={() => handleSave(true)}
                  data-testid="save-and-verify-payer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Save and verify
                </Button>
              )}
              <Button variant="primary" onClick={() => handleSave(false)} data-testid="save-payer">
                Save Payer
              </Button>
            </div>
          )
        }
      >
        {tab === "general" ? (
          <FieldBindContext.Provider value={bindCtx}>
            {region !== "IN" && needsPatientDob && (
              <div
                data-testid="payer-missing-dob-banner"
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-[12.5px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Add the date of birth in the patient's details.</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setContactDrawerOpen(true)}
                  className="shrink-0 bg-white"
                >
                  Open patient details
                </Button>
              </div>
            )}
            <TaskStyleSections
              customFieldsModule="payer"
              columns={2}
              region={region}
              sections={sections}
              fieldValues={values}
              onFieldValueChange={handleFieldChange}
              highlightRequiredKeys={missing}
              fieldOptionsOverride={fieldOptionsOverride}
              fieldLabelOverride={region === "IN" ? { member_id: "Member / card ID" } : undefined}
              fieldRequiredOverride={
                region === "IN"
                  ? { member_id: false, policy_no: true }
                  : { policy_no: false, member_id: true }
              }
              visibilityContext={bindCtx.visibility}
              renderSectionFooter={renderSectionFooter}
            />
          </FieldBindContext.Provider>
        ) : tab === "rates" ? (
          <PayerRatesTab
            readOnly
            orgPayer={matchedOrgPayer}
            missingPayerName={policy?.insurerName}
            zIndex={zIndex}
            onEditRates={() =>
              matchedOrgPayer &&
              setOrgPayerDrawerState({
                open: true,
                payer: matchedOrgPayer,
                initialTab: "rates",
              })
            }
            onAddToPayerList={() =>
              setOrgPayerDrawerState({
                open: true,
                payer: null,
                initialTab: "general",
                initialName: policy?.insurerName || "",
              })
            }
          />
        ) : !policy ? (
          <div className="py-12 text-center text-sm text-fg-muted">
            Save this payer to see its eligibility checks
          </div>
        ) : (
          <div className="space-y-4">
            <PageTopBar
              searchQuery={logSearch}
              onSearchChange={setLogSearch}
              searchPlaceholder="Search eligibility logs..."
              primaryAction={{
                label: "Verify eligibility",
                icon: <ShieldCheck className="w-3.5 h-3.5" />,
                onClick: () => {
                  setInlineResultLog(null);
                  setInlineDob(
                    String(
                      client?.dob ||
                        client?.dateOfBirth ||
                        client?.date_of_birth ||
                        ""
                    )
                  );
                  setInlineVerifyOpen((v) => !v);
                },
              }}
            />

            {/* Inline full-width Verify / Result dropdown section */}
            {(inlineVerifyOpen || inlineResultLog) && (
              <div className="w-full rounded-xl border border-line bg-surface p-4 shadow-xs space-y-3">
                {inlineResultLog ? (
                  (() => {
                    const res = inlineResultLog.result || {};
                    const st = inlineResultLog.status;
                    const logReg = inlineResultLog.region;
                    const heroMap: Record<string, { bg: string; border: string; icon: JSX.Element; title: string }> = {
                      active: {
                        bg: "bg-emerald-50/70",
                        border: "border-emerald-200",
                        icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
                        title: "Coverage is Active",
                      },
                      inactive: {
                        bg: "bg-rose-50/70",
                        border: "border-rose-200",
                        icon: <XCircle className="w-4 h-4 text-rose-600 shrink-0" />,
                        title: "Coverage is Inactive",
                      },
                      not_found: {
                        bg: "bg-amber-50/70",
                        border: "border-amber-200",
                        icon: <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />,
                        title: "Member Not Found",
                      },
                      could_not_check: {
                        bg: "bg-slate-50",
                        border: "border-slate-200",
                        icon: <AlertTriangle className="w-4 h-4 text-slate-600 shrink-0" />,
                        title: "Could Not Check Eligibility",
                      },
                    };
                    const hero = heroMap[st] || heroMap.could_not_check;
                    const metrics: Array<{ label: string; value: string }> = [];
                    if (logReg === "US") {
                      if (res.copay_amount !== undefined && res.copay_amount !== "") metrics.push({ label: "Copay", value: `$${Number(res.copay_amount).toLocaleString("en-US")}` });
                      if (res.coinsurance_percent !== undefined && res.coinsurance_percent !== "") metrics.push({ label: "Coinsurance %", value: `${res.coinsurance_percent}%` });
                      if (res.deductible_total !== undefined && res.deductible_total !== "") metrics.push({ label: "Deductible", value: `$${Number(res.deductible_total).toLocaleString("en-US")}` });
                      if (res.deductible_remaining !== undefined && res.deductible_remaining !== "") metrics.push({ label: "Deductible left", value: `$${Number(res.deductible_remaining).toLocaleString("en-US")}` });
                      if (res.oop_max !== undefined && res.oop_max !== "") metrics.push({ label: "OOP Max", value: `$${Number(res.oop_max).toLocaleString("en-US")}` });
                      if (res.oop_left !== undefined && res.oop_left !== "") metrics.push({ label: "OOP Left", value: `$${Number(res.oop_left).toLocaleString("en-US")}` });
                    } else {
                      if (res.cashless_available) metrics.push({ label: "Cashless", value: String(res.cashless_available) });
                      if (res.sum_insured !== undefined && res.sum_insured !== "") metrics.push({ label: "Sum insured", value: `₹${Number(res.sum_insured).toLocaleString("en-IN")}` });
                      if (res.cover_remaining !== undefined && res.cover_remaining !== "") metrics.push({ label: "Cover left", value: `₹${Number(res.cover_remaining).toLocaleString("en-IN")}` });
                      if (res.policy_copay_percent !== undefined && res.policy_copay_percent !== "") metrics.push({ label: "Co-pay %", value: `${res.policy_copay_percent}%` });
                      if (res.room_limit) metrics.push({ label: "Room rent limit", value: String(res.room_limit) });
                      if (res.waiting_period) metrics.push({ label: "Waiting period", value: String(res.waiting_period) });
                    }
                    return (
                      <div className="space-y-3">
                        <div className={`flex items-start justify-between gap-3 rounded-lg border ${hero.border} ${hero.bg} p-3`}>
                          <div className="flex items-start gap-2.5">
                            <div className="mt-0.5">{hero.icon}</div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-fg">{hero.title}</span>
                                <EligibilityResultBadge status={st} />
                              </div>
                              <p className="text-[11px] text-fg-muted mt-0.5">
                                {inlineResultLog.id} · Service date {fmtDate(inlineResultLog.serviceDate)} · {inlineResultLog.checkedBy}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setInlineResultLog(null);
                              setInlineVerifyOpen(false);
                            }}
                            className="p-1 text-fg-muted hover:text-fg cursor-pointer"
                            aria-label="Close result"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {res.failure_reason && (
                          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-fg">
                            <span className="font-semibold">Reason: </span>
                            {String(res.failure_reason)}
                          </div>
                        )}

                        {metrics.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {metrics.map((m) => (
                              <div key={m.label} className="rounded-lg border border-line-subtle bg-surface-subtle px-3 py-2">
                                <div className="text-[10px] font-medium uppercase tracking-wide text-fg-muted">{m.label}</div>
                                <div className="text-xs font-semibold text-fg mt-0.5">{m.value}</div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-line-subtle text-[11px] text-fg-muted">
                          <span>This is what the payer reported on this date. It is not a promise to pay.</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setInlineResultLog(null);
                              setInlineVerifyOpen(true);
                            }}
                          >
                            <RotateCw className="w-3 h-3" />
                            Check again
                          </Button>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-fg">Verify eligibility for {policy.insurerName}</span>
                      <button
                        type="button"
                        onClick={() => setInlineVerifyOpen(false)}
                        className="p-1 text-fg-muted hover:text-fg cursor-pointer"
                        aria-label="Close"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-fg-muted mb-1">
                          {region === "IN" ? "Admission Date" : "Service Date"}
                        </label>
                        <input
                          type="date"
                          value={inlineServiceDate}
                          onChange={(e) => setInlineServiceDate(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-fg-muted mb-1">
                          Patient Date of Birth
                        </label>
                        <input
                          type="date"
                          value={inlineDob}
                          onChange={(e) => setInlineDob(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg outline-none focus:border-primary-500"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => setInlineVerifyOpen(false)}>
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={inlineBusy}
                        onClick={() => {
                          if (!inlineDob) {
                            toast.error("Patient date of birth is required");
                            return;
                          }
                          if (getCredits() < 5) {
                            toast.error(`Not enough credits (${getCredits()} left). 5 credits required.`);
                            return;
                          }
                          setInlineBusy(true);
                          const res = runEligibilityCheck({
                            clientId,
                            clientInsuranceId: policy.id,
                            region,
                            method: "mantra",
                            serviceDate: inlineServiceDate || new Date().toISOString().slice(0, 10),
                            checkedBy: user?.name || "Staff",
                            request: {
                              elg_client: clientId,
                              elg_payer: policy.id,
                              elg_patient_name: client?.name || "",
                              elg_patient_dob: inlineDob,
                              elg_payer_name: policy.insurerName,
                              elg_payer_id: policy.payerId || "",
                              elg_covers: coversOf(policy),
                              elg_member_id: policy.memberId || policy.policyNo || "",
                              elg_policy_no: policy.policyNo || "",
                              elg_relationship: policy.relation || "Self",
                              elg_subscriber_name: policy.holderName || client?.name || "",
                              elg_subscriber_dob: policy.subscriberDob || inlineDob,
                              service_date: inlineServiceDate,
                              admission_date: inlineServiceDate,
                              service_type: "98",
                              treatment_type: "Planned admission",
                            },
                            orgNpi: (activeOrganization as any)?.npi,
                            saveOrgNpi: (npi) => activeOrganization?.id && updateOrganization(activeOrganization.id, { npi } as any),
                          });
                          setInlineBusy(false);
                          if (res.ok === false) {
                            toast.error(res.error);
                            return;
                          }
                          setInlineVerifyOpen(false);
                          setInlineResultLog(res.log);
                          setTick((v) => v + 1);
                          toast.success(
                            res.creditsUsed > 0
                              ? `Eligibility saved. ${res.creditsUsed} credits used, ${res.balance} left.`
                              : "Eligibility saved."
                          );
                        }}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {inlineBusy ? "Verifying..." : "Verify eligibility · 5"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {logs.length === 0 && !inlineVerifyOpen && !inlineResultLog ? (
              <div className="py-12 text-center space-y-3">
                <p className="text-sm text-fg-muted">No eligibility checks yet</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setInlineResultLog(null);
                    setInlineDob(
                      String(client?.dob || client?.dateOfBirth || client?.date_of_birth || "")
                    );
                    setInlineVerifyOpen(true);
                  }}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verify eligibility
                </Button>
              </div>
            ) : (
              <TableComponent
                data={shownLogs}
                columns={logColumns}
                getRowId={(l) => l.id}
                defaultRowsPerPage={10}
                onRowClick={(l) => {
                  setInlineVerifyOpen(false);
                  setInlineResultLog(l);
                }}
                rowActions={[
                  {
                    label: "View",
                    icon: <Eye className="w-3.5 h-3.5" />,
                    onClick: (l) => {
                      setInlineVerifyOpen(false);
                      setInlineResultLog(l);
                    },
                  },
                  {
                    label: "Check again",
                    icon: <RotateCw className="w-3.5 h-3.5" />,
                    onClick: () => {
                      setInlineResultLog(null);
                      setInlineDob(
                        String(client?.dob || client?.dateOfBirth || client?.date_of_birth || "")
                      );
                      setInlineVerifyOpen(true);
                    },
                  },
                ]}
                emptyMessage="No eligibility logs match your search."
              />
            )}
          </div>
        )}
      </DrawerShell>

      <Modal
        isOpen={!!clash}
        onClose={() => setClash(null)}
        title="Replace primary payer?"
        footer={
          <>
            <Button variant="outline" onClick={() => setClash(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (clash) {
                  const next = clash.next;
                  setClash(null);
                  commitSave(next);
                }
              }}
            >
              Yes, make primary
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-secondary">
          This patient already has <strong>{clash?.first.insurerName}</strong> as their primary payer for this coverage. Saving will make it secondary.
        </p>
      </Modal>

      {contactDrawerOpen && (
        <div className="relative" style={{ zIndex: zIndex + 20 }}>
          <ContactDetailDrawer
            isOpen
            clientId={clientId}
            onClose={() => {
              setContactDrawerOpen(false);
              setTick((v) => v + 1);
            }}
          />
        </div>
      )}

      {orgPayerDrawerState.open && (
        <PayerDrawer
          isOpen
          payer={orgPayerDrawerState.payer}
          initialTab={orgPayerDrawerState.initialTab}
          initialName={orgPayerDrawerState.initialName}
          zIndex={zIndex + 20}
          onClose={() => {
            setOrgPayerDrawerState({ open: false, payer: null, initialTab: "rates" });
            setTick((v) => v + 1);
          }}
          onSaved={() => setTick((v) => v + 1)}
        />
      )}
    </>
  );
}
