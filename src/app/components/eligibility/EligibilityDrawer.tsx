import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Plus, RotateCw, ShieldCheck } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { Button } from "../ui/Button";
import DraggableOverviewSections, { type OverviewSection } from "../profile/DraggableOverviewSections";
import { FieldBindContext, type BindInfo, type FieldBindContextValue } from "../fields/FieldBindContext";
import { useFieldRegistry } from "../../context/FieldRegistryContext";
import { useOrganization } from "../../context/OrganizationContext";
import { useAuth } from "../../context/AuthContext";
import { getCredits, CREDITS_CHANGED_EVENT } from "../../../lib/claimCredits";
import {
  coversOf,
  getPoliciesForClient,
  getPolicy,
  CLIENT_INSURANCE_CHANGED_EVENT,
  type ClientInsurance,
} from "../../../lib/clientInsuranceStore";
import { getStoredClients, saveStoredClients } from "../../../lib/clientsStore";
import { getStoredClaims, saveClaim } from "../../../lib/claimsStore";
import { getStoredTeamMembers } from "../../../lib/teamStore";
import {
  ELIGIBILITY_LOGS_CHANGED_EVENT,
  getEligibilityLog,
  getLogsFor,
  type EligibilityLog,
} from "../../../lib/eligibilityLogStore";
import { runEligibilityCheck } from "../../../lib/eligibilityRunner";
import {
  CHECK_METHOD_OPTIONS,
  ELIGIBILITY_SECTIONS,
} from "../../../lib/eligibilityFormSpec";
import { isVisibleWhen } from "../../../lib/fieldVisibility";
import { fmtDate } from "../../../lib/dateFmt";
import ClientPayerDrawer, { inferPayerRegion } from "../client/ClientPayerDrawer";
import ContactDetailDrawer from "../contacts/ContactDetailDrawer";
import { EligibilityResultBadge } from "./EligibilityResultBadge";

const COVERS_LABEL: Record<string, string> = { medical: "Medical", vision: "Vision", dental: "Dental" };

const DEFAULT_SERVICE_BY_COVERS: Record<string, string> = {
  medical: "98",
  vision: "AL",
  dental: "35",
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export interface EligibilityDrawerProps {
  isOpen: boolean;
  clientId?: string;
  clientInsuranceId?: string;
  claimId?: string;
  serviceDate?: string;
  providerId?: string;
  logId?: string;
  zIndex?: number;
  onClose: () => void;
  onSaved?: (log: EligibilityLog) => void;
}

export default function EligibilityDrawer({
  isOpen,
  clientId: propClientId,
  clientInsuranceId: propPolicyId,
  claimId: propClaimId,
  serviceDate: propServiceDate,
  providerId: propProviderId,
  logId: propLogId,
  zIndex = 1300,
  onClose,
  onSaved,
}: EligibilityDrawerProps) {
  const { getAllSections, getAllFields } = useFieldRegistry();
  const { activeOrganization, updateOrganization } = useOrganization();
  const { user } = useAuth();

  const bodyRef = useRef<HTMLDivElement>(null);
  const [tick, setTick] = useState(0);
  const [credits, setCredits] = useState(() => getCredits());
  const [values, setValues] = useState<Record<string, any>>({});
  const [invalidKeys, setInvalidKeys] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [viewLog, setViewLog] = useState<EligibilityLog | null>(null);

  // Stacked sub-drawers
  const [payerDrawerOpen, setPayerDrawerOpen] = useState<{ policy: ClientInsurance | null } | null>(null);
  const [contactDrawerId, setContactDrawerId] = useState<string | null>(null);
  const [createClientDrawer, setCreateClientDrawer] = useState<{ open: boolean; values: Record<string, any> }>({
    open: false,
    values: {},
  });

  useEffect(() => {
    const h = () => setTick((v) => v + 1);
    const hc = () => setCredits(getCredits());
    window.addEventListener(CLIENT_INSURANCE_CHANGED_EVENT, h);
    window.addEventListener(ELIGIBILITY_LOGS_CHANGED_EVENT, h);
    window.addEventListener(CREDITS_CHANGED_EVENT, hc);
    return () => {
      window.removeEventListener(CLIENT_INSURANCE_CHANGED_EVENT, h);
      window.removeEventListener(ELIGIBILITY_LOGS_CHANGED_EVENT, h);
      window.removeEventListener(CREDITS_CHANGED_EVENT, hc);
    };
  }, []);

  const clients = useMemo(() => getStoredClients(), [tick]);
  const teamMembers = useMemo(() => getStoredTeamMembers(), [tick]);
  const claim = useMemo(
    () => (propClaimId ? getStoredClaims().find((c) => c.id === propClaimId) : undefined),
    [propClaimId, tick]
  );

  // Initialize state when drawer opens
  useEffect(() => {
    if (!isOpen) return;
    setInvalidKeys([]);
    setBusy(false);

    if (propLogId) {
      const found = getEligibilityLog(propLogId) || null;
      setViewLog(found);
      if (found) {
        setValues({
          elg_client: found.clientId,
          elg_payer: found.clientInsuranceId,
          elg_claim: found.claimId ? getStoredClaims().find((c) => c.id === found.claimId)?.claimNumber || found.claimId : "",
          check_method: found.method || "mantra",
          ...found.request,
          ...found.result,
        });
      }
      return;
    }

    setViewLog(null);
    const initClientId = propClientId || claim?.clientId || claim?.patientId || "";
    const activePolicies = initClientId ? getPoliciesForClient(initClientId, false) : [];
    const initPolicyId =
      propPolicyId ||
      claim?.insuranceId ||
      (activePolicies.length === 1 ? activePolicies[0].id : "");

    const seedValues: Record<string, any> = {
      elg_client: initClientId,
      elg_payer: initPolicyId,
      elg_claim: claim?.claimNumber || "",
      provider: propProviderId || (claim as any)?.providerId || "",
      service_date: propServiceDate || claim?.serviceDate || todayIso(),
      admission_date: propServiceDate || claim?.serviceDate || todayIso(),
    };
    setValues(seedValues);
  }, [isOpen, propLogId, propClientId, propPolicyId, propClaimId, propServiceDate, propProviderId]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedClientId = String(values.elg_client || "");
  const selectedClient = useMemo(
    () => clients.find((c) => String(c.id) === selectedClientId),
    [clients, selectedClientId]
  );
  const clientActivePolicies = useMemo(
    () => (selectedClientId ? getPoliciesForClient(selectedClientId, false) : []),
    [selectedClientId, tick]
  );
  const selectedPolicyId = String(values.elg_payer || "");
  const selectedPolicy = useMemo(
    () => (selectedPolicyId ? getPolicy(selectedPolicyId) : undefined),
    [selectedPolicyId, tick]
  );

  const orgRegion: "US" | "IN" =
    (activeOrganization as any)?.region === "IN" || (activeOrganization as any)?.country === "India"
      ? "IN"
      : "US";
  const region: "US" | "IN" = viewLog
    ? viewLog.region
    : claim?.region === "IN" || claim?.region === "US"
      ? claim.region
      : selectedPolicy
        ? inferPayerRegion(selectedPolicy.insurerId || selectedPolicy.insurerName, orgRegion)
        : orgRegion;

  const hasPayerId = Boolean(selectedPolicy?.payerId);
  const hasEnoughCredits = credits >= 5;
  const mantraAllowed = region === "US" && hasPayerId && hasEnoughCredits;

  // Populate defaults & bindable source fields whenever client/policy/provider/region changes (in edit mode)
  useEffect(() => {
    if (!isOpen || viewLog) return;
    setValues((prev) => {
      const next = { ...prev };
      const pol = selectedPolicy;
      const cli = selectedClient as any;

      if (cli) {
        if (cli.name) next.elg_patient_name = cli.name;
        const dob = cli.dob || cli.dateOfBirth || cli.date_of_birth;
        if (dob) next.elg_patient_dob = dob;
        if (cli.gender) next.elg_patient_sex = cli.gender;
        if (cli.phone) next.elg_patient_phone = cli.phone;
      }

      if (pol) {
        next.elg_payer_name = pol.insurerName;
        next.elg_payer_id = pol.payerId || "";
        next.elg_covers = coversOf(pol);
        if (pol.planType) next.elg_plan_type = pol.planType;
        if (pol.memberId || pol.policyNo) {
          next.elg_member_id = pol.memberId || pol.policyNo;
          next.elg_card_id = pol.memberId || pol.policyNo;
        }
        if (pol.groupNo) next.elg_group_number = pol.groupNo;
        if (pol.tpaName) next.elg_tpa_name = pol.tpaName;
        if (pol.policyNo) next.elg_policy_no = pol.policyNo;
        if (pol.corporateName) next.elg_corporate_name = pol.corporateName;
        if (pol.employeeId) next.elg_employee_id = pol.employeeId;
        if (pol.validTill) next.elg_valid_till = pol.validTill;

        const rel = pol.relation || "Self";
        next.elg_relationship = rel;
        if (rel === "Self" && cli) {
          if (cli.name) next.elg_subscriber_name = cli.name;
          const dob = cli.dob || cli.dateOfBirth || cli.date_of_birth;
          if (dob) next.elg_subscriber_dob = dob;
        } else {
          if (pol.holderName) next.elg_subscriber_name = pol.holderName;
          if (pol.subscriberDob) next.elg_subscriber_dob = pol.subscriberDob;
        }
      }

      // Default check_method
      if (!next.check_method || (next.check_method === "mantra" && !mantraAllowed)) {
        next.check_method = mantraAllowed ? "mantra" : "portal";
      }

      // Default service_type / treatment_type
      if (!next.service_type) {
        next.service_type = DEFAULT_SERVICE_BY_COVERS[next.elg_covers || "medical"] || "98";
      }
      if (!next.treatment_type) {
        next.treatment_type = "Planned admission";
      }

      // Doctor / Org NPI
      const pickedDoc = teamMembers.find((m) => String(m.id) === String(next.provider || ""));
      const docNpi = (pickedDoc as any)?.npi;
      const orgNpi = (activeOrganization as any)?.npi;
      if (docNpi) next.provider_npi = docNpi;
      else if (!next.provider && orgNpi) next.provider_npi = orgNpi;

      // Claim fields
      if (claim) {
        next.elg_claim = claim.claimNumber;
        if ((claim as any).plannedTreatment) next.planned_treatment = (claim as any).plannedTreatment;
        if ((claim as any).estimatedAmount) next.estimated_amount = (claim as any).estimatedAmount;
      }

      return next;
    });
  }, [isOpen, viewLog, selectedClient, selectedPolicy, mantraAllowed, teamMembers, activeOrganization, claim, tick]);

  const handleFieldChange = (key: string, val: any) => {
    if (viewLog) return;

    if (key === "elg_client") {
      if (val === "__add_client__") {
        setCreateClientDrawer({ open: true, values: { contact_type: "Patient" } });
        return;
      }
      if (claim) return; // cannot change client when opened from a claim
      const nextPolicies = val ? getPoliciesForClient(String(val), false) : [];
      setValues({
        elg_client: val,
        elg_payer: nextPolicies.length === 1 ? nextPolicies[0].id : "",
        service_date: values.service_date || todayIso(),
        admission_date: values.admission_date || todayIso(),
        provider: values.provider || "",
      });
      setInvalidKeys([]);
      return;
    }

    if (key === "elg_payer") {
      if (val === "__add_payer__") {
        if (!selectedClientId) {
          toast.error("Select a client first");
          return;
        }
        setPayerDrawerOpen({ policy: null });
        return;
      }
      // If opened from an unsent claim with no saved policy, save chosen policy onto the claim
      if (claim && !claim.submittedAt && !claim.raisedAt && val) {
        const pol = getPolicy(String(val));
        if (pol) {
          saveClaim({
            ...claim,
            insuranceId: pol.id,
            payer: { id: pol.insurerId, payerId: pol.payerId || "", name: pol.insurerName, type: claim.payer?.type || "Commercial" },
            updatedAt: new Date().toISOString(),
          });
        }
      }
      setValues((prev) => ({
        ...prev,
        elg_payer: val,
        check_method: undefined,
        service_type: undefined,
      }));
      setInvalidKeys([]);
      return;
    }

    setValues((prev) => {
      const next = { ...prev, [key]: val };
      if (key === "elg_relationship" && val === "Self" && selectedClient) {
        const cli: any = selectedClient;
        if (cli.name) next.elg_subscriber_name = cli.name;
        const dob = cli.dob || cli.dateOfBirth || cli.date_of_birth;
        if (dob) next.elg_subscriber_dob = dob;
      }
      if (key === "elg_covers") {
        next.service_type = DEFAULT_SERVICE_BY_COVERS[val] || "98";
      }
      if (key === "provider") {
        const doc = teamMembers.find((m) => String(m.id) === String(val));
        const docNpi = (doc as any)?.npi;
        const orgNpi = (activeOrganization as any)?.npi;
        next.provider_npi = docNpi || (!val ? orgNpi || "" : "");
      }
      return next;
    });
  };

  // Build FieldBindContext (source labels, read-only flags, and dynamic options)
  const bindCtx: FieldBindContextValue = useMemo(() => {
    const cli: any = selectedClient;
    const pol: any = selectedPolicy;
    const pickedDoc: any = teamMembers.find((m) => String(m.id) === String(values.provider || ""));
    const org: any = activeOrganization;

    const bind: Record<string, BindInfo | undefined> = {};
    const ro = (label: string, onOpen?: () => void): BindInfo => ({
      label,
      readOnly: true,
      onOpen,
    });

    if (viewLog) {
      // Everything is read-only in view mode
      getAllFields("eligibility").forEach((f) => {
        bind[f.key] = { readOnly: true };
      });
    } else {
      if (claim) {
        bind.elg_client = ro("From claim");
        bind.elg_claim = ro("From claim");
      }
      if (cli) {
        if (cli.name) bind.elg_patient_name = ro("From contact", () => setContactDrawerId(String(cli.id)));
        if (cli.dob || cli.dateOfBirth || cli.date_of_birth) {
          bind.elg_patient_dob = ro("From contact", () => setContactDrawerId(String(cli.id)));
        }
        if (cli.gender) bind.elg_patient_sex = ro("From contact", () => setContactDrawerId(String(cli.id)));
        if (cli.phone) bind.elg_patient_phone = ro("From contact", () => setContactDrawerId(String(cli.id)));
      }
      if (pol) {
        const openPol = () => setPayerDrawerOpen({ policy: pol });
        if (pol.insurerName) bind.elg_payer_name = ro("From payer", openPol);
        bind.elg_payer_id = ro("From payer", openPol);
        if (pol.covers) bind.elg_covers = ro("From payer", openPol);
        if (pol.planType) bind.elg_plan_type = ro("From payer", openPol);
        if (pol.memberId || pol.policyNo) {
          bind.elg_member_id = ro("From payer", openPol);
          bind.elg_card_id = ro("From payer", openPol);
        }
        if (pol.groupNo) bind.elg_group_number = ro("From payer", openPol);
        if (pol.tpaName) bind.elg_tpa_name = ro("From payer", openPol);
        if (pol.policyNo) bind.elg_policy_no = ro("From payer", openPol);
        if (pol.corporateName) bind.elg_corporate_name = ro("From payer", openPol);
        if (pol.employeeId) bind.elg_employee_id = ro("From payer", openPol);
        if (pol.validTill) bind.elg_valid_till = ro("From payer", openPol);
        if (pol.relation) bind.elg_relationship = ro("From payer", openPol);
        if (pol.relation === "Self" && cli) {
          if (cli.name) bind.elg_subscriber_name = ro("From contact", () => setContactDrawerId(String(cli.id)));
          if (cli.dob || cli.dateOfBirth || cli.date_of_birth) {
            bind.elg_subscriber_dob = ro("From contact", () => setContactDrawerId(String(cli.id)));
          }
        } else {
          if (pol.holderName) bind.elg_subscriber_name = ro("From payer", openPol);
          if (pol.subscriberDob) bind.elg_subscriber_dob = ro("From payer", openPol);
        }
      }
      if (pickedDoc?.npi) {
        bind.provider_npi = ro("From doctor");
      } else if (!values.provider && org?.npi) {
        bind.provider_npi = ro("From organization");
      }
    }

    const clientOpts = [
      ...clients.map((c, i) => ({ id: i + 1, label: c.name, value: String(c.id) })),
      { id: 999999, label: "+ Add new client", value: "__add_client__" },
    ];
    const payerOpts = [
      ...clientActivePolicies.map((p, i) => ({
        id: i + 1,
        label: `${p.insurerName} · ${COVERS_LABEL[coversOf(p)] || "Medical"} · ${
          p.priority === "primary" ? "Primary" : "Secondary"
        } · ${p.memberId || p.policyNo || "No ID"}`,
        value: p.id,
      })),
      ...(selectedClientId ? [{ id: 999999, label: "+ Add payer", value: "__add_payer__" }] : []),
    ];
    const methodOpts = CHECK_METHOD_OPTIONS.filter((o) => {
      if (o.value === "mantra" && !mantraAllowed) return false;
      return true;
    });

    return {
      visibility: {
        "@region": region,
        "@showResult": Boolean(viewLog) || values.check_method === "portal" || values.check_method === "phone",
        ...values,
      },
      bind,
      options: {
        elg_client: clientOpts,
        elg_payer: payerOpts,
        provider: teamMembers.map((m, i) => ({ id: i + 1, label: m.name, value: String(m.id) })),
        check_method: viewLog ? CHECK_METHOD_OPTIONS : methodOpts,
      },
    };
  }, [
    selectedClient,
    selectedPolicy,
    teamMembers,
    activeOrganization,
    values,
    viewLog,
    claim,
    clients,
    clientActivePolicies,
    selectedClientId,
    mantraAllowed,
    region,
    getAllFields,
  ]);

  // Sections from registry; in view mode, move Result first and hide empty fields
  const sections: OverviewSection[] = useMemo(() => {
    const regSecs = getAllSections("eligibility");
    const mappedBase = (regSecs.length > 0 ? regSecs : ELIGIBILITY_SECTIONS.map((s) => ({
      id: s.id,
      title: s.title,
      module: "eligibility" as const,
      source: "system" as const,
      fieldKeys: s.fields.map((f) => f.key),
      visibleWhen: s.rule,
      columns: s.cols,
    }))).map((s) => ({
      id: s.id,
      title: s.title,
      description: (s as any).description,
      fieldKeys:
        viewLog && s.id === "sec-elg-result"
          ? (s.fieldKeys || []).filter(
              (k) => k === "result_status" || (values[k] !== undefined && values[k] !== null && values[k] !== "")
            )
          : s.fieldKeys || [],
      isCustom: s.source !== "system",
      visibleWhen: s.visibleWhen,
    })) as OverviewSection[];

    if (!viewLog) return mappedBase;
    const resultSec = mappedBase.find((s) => s.id === "sec-elg-result");
    const others = mappedBase.filter((s) => s.id !== "sec-elg-result");
    return resultSec ? [resultSec, ...others] : mappedBase;
  }, [getAllSections, viewLog, values]);

  // Checked today notice
  const checkedTodayLog = useMemo(() => {
    if (viewLog || !selectedClientId || !selectedPolicy) return undefined;
    const sDate = region === "IN" ? values.admission_date : values.service_date;
    const sType = region === "IN" ? values.treatment_type : values.service_type;
    const today = todayIso();
    return getLogsFor(selectedClientId, {
      insurerId: selectedPolicy.insurerId,
      insurerName: selectedPolicy.insurerName,
    }).find(
      (l) =>
        l.clientInsuranceId === selectedPolicy.id &&
        l.checkedAt.slice(0, 10) === today &&
        l.serviceDate === sDate &&
        (region === "IN" ? l.request?.treatment_type === sType : l.request?.service_type === sType)
    );
  }, [viewLog, selectedClientId, selectedPolicy, region, values.admission_date, values.service_date, values.treatment_type, values.service_type, tick]);

  const activeServiceDate = region === "IN" ? values.admission_date : values.service_date;
  const isExpiredOnServiceDate =
    Boolean(values.elg_valid_till && activeServiceDate) && String(values.elg_valid_till) < String(activeServiceDate);
  const isEstimateOverCover =
    region === "IN" &&
    values.estimated_amount &&
    values.cover_remaining &&
    Number(values.cover_remaining) < Number(values.estimated_amount);

  const handleRun = () => {
    if (busy || viewLog) return;
    const fields = getAllFields("eligibility");
    const visCtx = bindCtx.visibility;

    // Validate visible required fields
    const missingKeys: string[] = [];
    sections.forEach((sec) => {
      if (!isVisibleWhen(sec.visibleWhen, visCtx)) return;
      (sec.fieldKeys || []).forEach((k) => {
        const f = fields.find((fd) => fd.key === k);
        if (!f || !f.required) return;
        if (!isVisibleWhen(f.visibleWhen, visCtx)) return;
        const v = values[k];
        if (v === undefined || v === null || v === "") {
          missingKeys.push(k);
        }
      });
    });

    if (missingKeys.length > 0) {
      setInvalidKeys(missingKeys);
      toast.error("Please fill in the required fields");
      bodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setInvalidKeys([]);
    setBusy(true);

    const method = (values.check_method || "portal") as "mantra" | "portal" | "phone";
    const sDate = (region === "IN" ? values.admission_date : values.service_date) || todayIso();
    const res = runEligibilityCheck({
      clientId: selectedClientId,
      clientInsuranceId: selectedPolicyId,
      claimId: propClaimId,
      region,
      method,
      serviceDate: sDate,
      providerId: values.provider ? String(values.provider) : undefined,
      checkedBy: user?.name || "Staff",
      request: values,
      manualResult: method === "mantra" ? undefined : values,
      orgNpi: (activeOrganization as any)?.npi,
      saveOrgNpi: (npi) => activeOrganization?.id && updateOrganization(activeOrganization.id, { npi } as any),
    });

    setBusy(false);
    if (res.ok === false) {
      toast.error(res.error);
      return;
    }

    if (res.creditsUsed > 0) {
      toast.success(`Eligibility saved. ${res.creditsUsed} credits used, ${res.balance} left.`);
    } else {
      toast.success("Eligibility saved.");
    }

    setViewLog(res.log);
    setValues((prev) => ({
      ...prev,
      ...res.log.request,
      ...res.log.result,
    }));
    onSaved?.(res.log);
  };

  const renderSectionFooter = (section: OverviewSection) => {
    if (section.id === "sec-elg-who" && selectedClientId && clientActivePolicies.length === 0 && !viewLog) {
      return (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-subtle px-3 py-2 text-xs text-fg-muted">
          <span>No payer saved for this client</span>
          <Button variant="outline" size="sm" onClick={() => setPayerDrawerOpen({ policy: null })}>
            <Plus className="w-3.5 h-3.5" />
            Add payer
          </Button>
        </div>
      );
    }
    if (section.id === "sec-elg-request" && !viewLog) {
      return (
        <div className="space-y-1.5 text-xs">
          {region === "US" && !hasPayerId && selectedPolicy && (
            <p className="text-fg-muted">Through Mantra disabled: This payer has no payer ID.</p>
          )}
          {region === "US" && hasPayerId && !hasEnoughCredits && (
            <p className="text-warning-fg-700">
              Through Mantra disabled: Not enough credits ({credits} left). Portal and Phone still work.
            </p>
          )}
          {checkedTodayLog && (
            <p className="text-fg-secondary">
              Checked today at {new Date(checkedTodayLog.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} by{" "}
              {checkedTodayLog.checkedBy}: <strong>{checkedTodayLog.status}</strong>{" "}
              <button
                type="button"
                onClick={() => {
                  setViewLog(checkedTodayLog);
                  setValues({
                    elg_client: checkedTodayLog.clientId,
                    elg_payer: checkedTodayLog.clientInsuranceId,
                    check_method: checkedTodayLog.method || "mantra",
                    ...checkedTodayLog.request,
                    ...checkedTodayLog.result,
                  });
                }}
                className="text-brand-fg underline cursor-pointer ml-1"
              >
                View log ({checkedTodayLog.id})
              </button>
            </p>
          )}
        </div>
      );
    }
    if (section.id === "sec-elg-policy" && isExpiredOnServiceDate) {
      return (
        <div className="flex items-center gap-1.5 text-xs text-warning-fg-700">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Policy expired on this date</span>
        </div>
      );
    }
    if (section.id === "sec-elg-result") {
      return (
        <div className="space-y-2 pt-1">
          {viewLog && (
            <div className="flex items-center gap-2">
              <EligibilityResultBadge status={viewLog.status} />
            </div>
          )}
          {isEstimateOverCover && (
            <div className="flex items-center gap-1.5 text-xs text-warning-fg-700">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Estimate is higher than the cover left</span>
            </div>
          )}
          {viewLog && (
            <div className="text-[11px] text-fg-muted space-y-0.5">
              <p>This is what the payer reported on this date. It is not a promise to pay.</p>
              {viewLog.source === "demo" && <p>Demo result. It did not come from the payer.</p>}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  const subtitle = viewLog
    ? `${viewLog.id} · ${fmtDate(viewLog.checkedAt)} · ${viewLog.checkedBy}`
    : selectedClient && selectedPolicy
      ? `${selectedClient.name} · ${selectedPolicy.insurerName}`
      : undefined;

  const isManualMethod = values.check_method === "portal" || values.check_method === "phone";

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title="Verify eligibility"
        subtitle={subtitle}
        icon={<ShieldCheck className="w-4 h-4 text-primary-fg-600" />}
        width="max-w-2xl"
        zIndex={zIndex}
        bodyClassName="p-5 sm:p-6 space-y-5"
        footer={
          viewLog ? (
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const keepReq = { ...viewLog.request };
                  const clientIdKeep = viewLog.clientId;
                  const payerIdKeep = viewLog.clientInsuranceId;
                  setViewLog(null);
                  setValues({
                    ...keepReq,
                    elg_client: clientIdKeep,
                    elg_payer: payerIdKeep,
                    check_method: viewLog.method || (mantraAllowed ? "mantra" : "portal"),
                  });
                }}
              >
                <RotateCw className="w-3.5 h-3.5" />
                Check again
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={busy || !selectedClientId || !selectedPolicyId}
                onClick={handleRun}
                data-testid="run-eligibility-submit"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {busy
                  ? "Verifying..."
                  : isManualMethod
                    ? "Save result"
                    : "Verify eligibility · 5"}
              </Button>
            </div>
          )
        }
      >
        <div ref={bodyRef}>
          <FieldBindContext.Provider value={bindCtx}>
            <DraggableOverviewSections
              mode="claim"
              customFieldsModule="eligibility"
              columns={2}
              sections={sections}
              onSectionsChange={() => {}}
              fieldValues={values}
              onFieldValueChange={handleFieldChange}
              highlightRequiredKeys={invalidKeys}
              fieldOptionsOverride={bindCtx.options}
              visibilityContext={bindCtx.visibility}
              readOnlyKeys={viewLog ? getAllFields("eligibility").map((f) => f.key) : undefined}
              renderSectionFooter={renderSectionFooter}
            />
          </FieldBindContext.Provider>
        </div>
      </DrawerShell>

      {/* + Add payer / edit payer on top */}
      {payerDrawerOpen && selectedClientId && (
        <ClientPayerDrawer
          isOpen
          clientId={selectedClientId}
          client={selectedClient}
          policy={payerDrawerOpen.policy}
          zIndex={zIndex + 20}
          hideSaveAndVerify
          onClose={() => setPayerDrawerOpen(null)}
          onSaved={(saved) => {
            setValues((prev) => ({ ...prev, elg_payer: saved.id }));
            setTick((v) => v + 1);
            setPayerDrawerOpen(null);
          }}
          onVerifyEligibility={() => {}}
        />
      )}

      {/* Open contact drawer on top */}
      {contactDrawerId && (
        <ContactDetailDrawer
          isOpen
          clientId={contactDrawerId}
          onClose={() => {
            setContactDrawerId(null);
            setTick((v) => v + 1);
          }}
        />
      )}

      {/* + Add new client drawer on top */}
      <DrawerShell
        isOpen={createClientDrawer.open}
        onClose={() => setCreateClientDrawer({ open: false, values: {} })}
        title="Add New Client"
        width="max-w-lg"
        zIndex={zIndex + 20}
        bodyClassName="p-5 sm:p-6 space-y-4"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateClientDrawer({ open: false, values: {} })}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                const v = createClientDrawer.values;
                if (!String(v.name || "").trim()) {
                  toast.error("Client name is required");
                  return;
                }
                const existing = getStoredClients();
                const newId = `CL-${Date.now().toString().slice(-4)}`;
                const created: any = {
                  id: newId,
                  name: String(v.name).trim(),
                  phone: String(v.phone || ""),
                  email: String(v.email || ""),
                  dob: v.date_of_birth || "",
                  dateOfBirth: v.date_of_birth || "",
                  gender: v.gender || "",
                  contactType: "Patient",
                  contact_type: "Patient",
                  status: "Active",
                  createdAt: new Date().toISOString().slice(0, 10),
                };
                saveStoredClients([created, ...existing]);
                setCreateClientDrawer({ open: false, values: {} });
                setTick((t) => t + 1);
                setValues((prev) => ({
                  ...prev,
                  elg_client: newId,
                  elg_payer: "",
                }));
                toast.success(`Client "${created.name}" created`);
              }}
            >
              Save Client
            </Button>
          </div>
        }
      >
        <DraggableOverviewSections
          mode="client"
          customFieldsModule="client"
          columns={1}
          sections={[
            {
              id: "sec-elg-new-client",
              title: "Client Details",
              isCustom: false,
              fieldKeys: ["name", "phone", "email", "date_of_birth", "gender"],
            },
          ]}
          onSectionsChange={() => {}}
          fieldValues={createClientDrawer.values}
          onFieldValueChange={(k, val) =>
            setCreateClientDrawer((prev) => ({
              ...prev,
              values: { ...prev.values, [k]: val },
            }))
          }
        />
      </DrawerShell>
    </>
  );
}
