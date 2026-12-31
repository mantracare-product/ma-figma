import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Edit3,
  ExternalLink,
  Info,
  Phone,
  Plus,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { Button } from "../ui/Button";
import DraggableOverviewSections from "../profile/DraggableOverviewSections";
import { FieldInputRenderer } from "../fields/FieldInputRenderer";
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

      // Always run via API (Through Mantra)
      next.check_method = "mantra";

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

  const [showAllDetails, setShowAllDetails] = useState(false);

  const allEligibilityFields = useMemo(() => {
    const reg = getAllFields("eligibility");
    if (reg.length > 0) return reg;
    return ELIGIBILITY_SECTIONS.flatMap((s) =>
      s.fields.map((f) => ({
        key: f.key,
        label: f.label,
        inputType: f.inputType as any,
        required: f.required,
        readOnly: f.readOnly,
        visibleWhen: f.rule,
        bindFrom: f.bindFrom,
        helpText: f.helpText,
        options: f.options,
        defaultValue: f.defaultValue,
      }))
    );
  }, [getAllFields]);

  const fieldByKey = useMemo(() => {
    const map: Record<string, any> = {};
    allEligibilityFields.forEach((f) => {
      map[f.key] = f;
    });
    return map;
  }, [allEligibilityFields]);

  const sections = useMemo(() => {
    const regSecs = getAllSections("eligibility");
    return (regSecs.length > 0
      ? regSecs
      : ELIGIBILITY_SECTIONS.map((s) => ({
          id: s.id,
          title: s.title,
          module: "eligibility" as const,
          source: "system" as const,
          fieldKeys: s.fields.map((f) => f.key),
          visibleWhen: s.rule,
          columns: s.cols,
        }))) as Array<{
      id: string;
      title: string;
      fieldKeys?: string[];
      visibleWhen?: any;
    }>;
  }, [getAllSections]);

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

  const handleRun = () => {
    if (busy || viewLog) return;
    if (!hasEnoughCredits) {
      toast.error(`Not enough credits (${credits} left). 5 credits required.`);
      return;
    }
    const visCtx = bindCtx.visibility;
    const keysToValidate = [
      "elg_client",
      "elg_payer",
      ...detailKeys,
      region === "IN" ? "admission_date" : "service_date",
    ];

    const missingKeys: string[] = [];
    keysToValidate.forEach((k) => {
      const f = fieldByKey[k];
      if (!f || !f.required) return;
      if (!isVisibleWhen(f.visibleWhen, visCtx)) return;
      const v = values[k];
      if (v === undefined || v === null || v === "") {
        missingKeys.push(k);
      }
    });

    if (missingKeys.length > 0) {
      setInvalidKeys(missingKeys);
      toast.error("Please fill in the required fields");
      bodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setInvalidKeys([]);
    setBusy(true);

    const method = "mantra" as const;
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
      manualResult: undefined,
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

  const isFieldVisible = (key: string) => {
    const f = fieldByKey[key];
    if (!f) return false;
    return isVisibleWhen(f.visibleWhen, bindCtx.visibility);
  };

  const renderField = (key: string, opts?: { labelOverride?: string; colSpan2?: boolean }) => {
    const f = fieldByKey[key];
    if (!f || !isVisibleWhen(f.visibleWhen, bindCtx.visibility)) return null;
    const bindInfo = bindCtx.bind?.[key];
    const overrideOpts = (bindCtx.options as Record<string, any> | undefined)?.[key];
    const resolvedField = overrideOpts ? { ...f, options: overrideOpts } : f;
    const isInvalid = invalidKeys.includes(key);
    const isReadOnly = Boolean(f.readOnly || bindInfo?.readOnly);

    return (
      <div key={key} className={opts?.colSpan2 ? "sm:col-span-2" : ""}>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
            {opts?.labelOverride || f.label}
            {f.required && <span className="text-rose-500 ml-0.5">*</span>}
          </label>
          {bindInfo?.label && (
            bindInfo.onOpen ? (
              <button
                type="button"
                onClick={bindInfo.onOpen}
                className="inline-flex items-center gap-1 text-[10px] font-medium text-primary-fg-600 hover:underline"
              >
                {bindInfo.label}
                <ExternalLink className="w-2.5 h-2.5" />
              </button>
            ) : (
              <span className="text-[10px] font-medium text-[#94A3B8]">{bindInfo.label}</span>
            )
          )}
        </div>
        <div className={isInvalid ? "rounded-lg ring-1 ring-rose-500" : ""}>
          <FieldInputRenderer
            field={resolvedField}
            value={values[key]}
            onChange={(val) => {
              if (invalidKeys.includes(key)) {
                setInvalidKeys((prev) => prev.filter((k) => k !== key));
              }
              handleFieldChange(key, val);
            }}
            disabled={isReadOnly}
            rowValues={values}
          />
        </div>
        {isInvalid && (
          <p className="mt-1 text-[11px] text-rose-600">This field is required</p>
        )}
        {!isInvalid && f.helpText && (
          <p className="mt-1 text-[11px] text-[#94A3B8]">{f.helpText}</p>
        )}
      </div>
    );
  };

  // Missing required fields in Patient / Policy / Subscriber so we surface them inline cleanly
  const detailKeys = useMemo(
    () => [
      "elg_patient_name",
      "elg_patient_dob",
      "elg_patient_sex",
      "elg_patient_phone",
      "elg_payer_name",
      "elg_payer_id",
      "elg_covers",
      "elg_plan_type",
      "elg_member_id",
      "elg_group_number",
      "elg_tpa_name",
      "elg_policy_no",
      "elg_card_id",
      "elg_corporate_name",
      "elg_employee_id",
      "elg_valid_till",
      "elg_relationship",
      "elg_subscriber_name",
      "elg_subscriber_dob",
    ],
    []
  );

  const missingRequiredDetailKeys = useMemo(() => {
    if (!selectedClientId || !selectedPolicyId) return [];
    return detailKeys.filter((k) => {
      const f = fieldByKey[k];
      if (!f || !f.required) return false;
      if (!isVisibleWhen(f.visibleWhen, bindCtx.visibility)) return false;
      const v = values[k];
      return v === undefined || v === null || v === "";
    });
  }, [detailKeys, fieldByKey, bindCtx.visibility, values, selectedClientId, selectedPolicyId]);

  const fmtMoney = (val: any, reg: "US" | "IN") => {
    if (val === undefined || val === null || val === "") return "";
    const num = Number(val);
    if (Number.isNaN(num)) return String(val);
    return reg === "IN"
      ? `₹${num.toLocaleString("en-IN")}`
      : `$${num.toLocaleString("en-US")}`;
  };

  const optionLabel = (key: string, val: any) => {
    if (val === undefined || val === null || val === "") return "";
    const f = fieldByKey[key];
    const match = (f?.options || []).find((o: any) => String(o.value) === String(val));
    return match ? match.label : String(val);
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
                    check_method: "mantra",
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
                disabled={busy || !selectedClientId || !selectedPolicyId || !hasEnoughCredits}
                onClick={handleRun}
                data-testid="run-eligibility-submit"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {busy ? "Verifying..." : "Verify eligibility · 5"}
              </Button>
            </div>
          )
        }
      >
        <div ref={bodyRef} className="space-y-4">
          <FieldBindContext.Provider value={bindCtx}>
            {viewLog ? (
              /* ───────────────────────── RESULT / LOG VIEW MODE ───────────────────────── */
              (() => {
                const res = viewLog.result || {};
                const req = viewLog.request || {};
                const logRegion = viewLog.region;
                const status = viewLog.status;

                const heroStyles: Record<string, { bg: string; border: string; icon: JSX.Element; title: string }> = {
                  active: {
                    bg: "bg-emerald-50/80",
                    border: "border-emerald-200",
                    icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
                    title: "Coverage is Active",
                  },
                  inactive: {
                    bg: "bg-rose-50/80",
                    border: "border-rose-200",
                    icon: <XCircle className="w-5 h-5 text-rose-600 shrink-0" />,
                    title: "Coverage is Inactive",
                  },
                  not_found: {
                    bg: "bg-amber-50/80",
                    border: "border-amber-200",
                    icon: <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />,
                    title: "Member Not Found",
                  },
                  could_not_check: {
                    bg: "bg-slate-50",
                    border: "border-slate-200",
                    icon: <AlertTriangle className="w-5 h-5 text-slate-600 shrink-0" />,
                    title: "Could Not Check Eligibility",
                  },
                };
                const hero = heroStyles[status] || heroStyles.could_not_check;
                const methodLabel =
                  viewLog.source === "imported"
                    ? "Earlier check"
                    : viewLog.method === "mantra"
                      ? "Through Mantra"
                      : viewLog.method === "phone"
                        ? "Phone"
                        : "Insurer or TPA portal";

                const benefitItems: Array<{ label: string; value: string }> = [];
                const pushIf = (label: string, val: string) => {
                  if (val) benefitItems.push({ label, value: val });
                };

                if (res.plan_name) pushIf("Plan name", String(res.plan_name));
                if (res.cover_start) pushIf("Cover starts", fmtDate(String(res.cover_start)));
                if (res.cover_end) pushIf("Cover ends", fmtDate(String(res.cover_end)));

                if (logRegion === "US") {
                  pushIf("Copay", fmtMoney(res.copay_amount, "US"));
                  if (res.coinsurance_percent !== undefined && res.coinsurance_percent !== "") {
                    pushIf("Coinsurance (patient pays)", `${res.coinsurance_percent}%`);
                  }
                  pushIf("Deductible", fmtMoney(res.deductible_total, "US"));
                  pushIf("Deductible left", fmtMoney(res.deductible_remaining, "US"));
                  pushIf("Out-of-pocket max", fmtMoney(res.oop_max, "US"));
                  pushIf("Out-of-pocket left", fmtMoney(res.oop_left, "US"));
                  pushIf("Prior authorization", optionLabel("prior_auth_needed", res.prior_auth_needed));
                  pushIf("Clinic in network", optionLabel("network_status", res.network_status));
                  if (res.exam_available_from) pushIf("Next eye exam from", fmtDate(String(res.exam_available_from)));
                  pushIf("Frames allowance", fmtMoney(res.frames_allowance, "US"));
                  if (res.frames_available_from) pushIf("Next frames from", fmtDate(String(res.frames_available_from)));
                } else {
                  pushIf("Cashless at this hospital", optionLabel("cashless_available", res.cashless_available));
                  pushIf("Sum insured", fmtMoney(res.sum_insured, "IN"));
                  pushIf("Cover left", fmtMoney(res.cover_remaining, "IN"));
                  if (res.policy_copay_percent !== undefined && res.policy_copay_percent !== "") {
                    pushIf("Co-pay (patient pays)", `${res.policy_copay_percent}%`);
                  }
                  if (res.room_limit) pushIf("Room rent limit", String(res.room_limit));
                  pushIf("Limit for this treatment", fmtMoney(res.treatment_limit, "IN"));
                  pushIf("Waiting period", optionLabel("waiting_period", res.waiting_period));
                }

                return (
                  <div className="space-y-4">
                    {/* Status Hero Card */}
                    <div className={`rounded-xl border ${hero.border} ${hero.bg} p-4 space-y-3`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5">{hero.icon}</div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-semibold text-[#0F172A]">{hero.title}</h3>
                              <EligibilityResultBadge status={status} />
                            </div>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              {viewLog.insurerName} · Checked for {fmtDate(viewLog.serviceDate)} · {methodLabel}
                              {viewLog.creditsUsed > 0 ? ` · ${viewLog.creditsUsed} credits` : ""}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono font-medium text-[#64748B] bg-white/80 border border-black/5 rounded-md px-2 py-0.5 shrink-0">
                          {viewLog.id}
                        </span>
                      </div>

                      {res.failure_reason && (
                        <div className="rounded-lg bg-white/90 border border-black/5 px-3 py-2 text-xs text-[#0F172A]">
                          <span className="font-semibold">Reason: </span>
                          {String(res.failure_reason)}
                        </div>
                      )}

                      <div className="flex flex-col gap-0.5 text-[11px] text-[#64748B] pt-1 border-t border-black/5">
                        <span>This is what the payer reported on this date. It is not a promise to pay.</span>
                        {viewLog.source === "demo" && (
                          <span className="font-medium text-[#475569]">
                            Demo result. It did not come from the payer.
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Benefits Breakdown */}
                    {(benefitItems.length > 0 || res.not_covered || res.result_note || res.spoke_to || res.reference_no) && (
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                            Coverage & Benefits
                          </h4>
                          {req.elg_covers && (
                            <span className="text-[11px] font-medium text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-2 py-0.5">
                              {COVERS_LABEL[String(req.elg_covers)] || String(req.elg_covers)}
                            </span>
                          )}
                        </div>

                        {benefitItems.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {benefitItems.map((item) => (
                              <div
                                key={item.label}
                                className="rounded-lg border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2"
                              >
                                <div className="text-[10px] font-medium uppercase tracking-wide text-[#64748B]">
                                  {item.label}
                                </div>
                                <div className="text-sm font-semibold text-[#0F172A] mt-0.5 truncate" title={item.value}>
                                  {item.value}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {(res.spoke_to || res.reference_no) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
                            {res.spoke_to && (
                              <div className="rounded-lg bg-[#F8FAFC] border border-[#F1F5F9] px-3 py-2">
                                <span className="text-[#64748B]">Spoke to: </span>
                                <span className="font-medium text-[#0F172A]">{String(res.spoke_to)}</span>
                              </div>
                            )}
                            {res.reference_no && (
                              <div className="rounded-lg bg-[#F8FAFC] border border-[#F1F5F9] px-3 py-2">
                                <span className="text-[#64748B]">Reference no.: </span>
                                <span className="font-medium text-[#0F172A]">{String(res.reference_no)}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {res.not_covered && (
                          <div className="rounded-lg bg-amber-50/60 border border-amber-200/70 px-3 py-2 text-xs text-[#0F172A]">
                            <span className="font-semibold text-amber-900">Not covered: </span>
                            {String(res.not_covered)}
                          </div>
                        )}

                        {res.result_note && (
                          <div className="rounded-lg bg-[#F8FAFC] border border-[#F1F5F9] px-3 py-2 text-xs text-[#334155]">
                            <span className="font-semibold text-[#0F172A]">Note: </span>
                            {String(res.result_note)}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Recorded Snapshot */}
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                        Checked Details Snapshot
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs">
                        <div>
                          <span className="text-[#94A3B8] block text-[10px]">Patient</span>
                          <span className="font-medium text-[#0F172A]">{String(req.elg_patient_name || "—")}</span>
                        </div>
                        <div>
                          <span className="text-[#94A3B8] block text-[10px]">Date of birth</span>
                          <span className="font-medium text-[#0F172A]">
                            {req.elg_patient_dob ? fmtDate(String(req.elg_patient_dob)) : "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#94A3B8] block text-[10px]">
                            {logRegion === "IN" ? "Policy no." : "Member ID"}
                          </span>
                          <span className="font-medium text-[#0F172A]">
                            {String((logRegion === "IN" ? req.elg_policy_no : req.elg_member_id) || req.elg_card_id || "—")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#94A3B8] block text-[10px]">Insurer</span>
                          <span className="font-medium text-[#0F172A]">{viewLog.insurerName || "—"}</span>
                        </div>
                        <div>
                          <span className="text-[#94A3B8] block text-[10px]">
                            {logRegion === "IN" ? "Treatment type" : "Service type"}
                          </span>
                          <span className="font-medium text-[#0F172A]">
                            {logRegion === "IN"
                              ? String(req.treatment_type || "—")
                              : optionLabel("service_type", req.service_type) || "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#94A3B8] block text-[10px]">Checked by</span>
                          <span className="font-medium text-[#0F172A]">{viewLog.checkedBy || "—"}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              /* ───────────────────────── INPUT / VERIFY MODE ───────────────────────── */
              <div className="space-y-4">
                {/* 1. Client & Payer Picker */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-[#64748B]" />
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                        Patient & Insurance
                      </h3>
                    </div>
                    {values.elg_claim && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                        Claim {String(values.elg_claim)}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {renderField("elg_client")}
                    {renderField("elg_payer")}
                  </div>

                  {selectedClientId && clientActivePolicies.length === 0 && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#64748B]">
                      <span>No payer saved for this client yet.</span>
                      <Button variant="outline" size="sm" onClick={() => setPayerDrawerOpen({ policy: null })}>
                        <Plus className="w-3.5 h-3.5" />
                        Add payer
                      </Button>
                    </div>
                  )}
                </div>

                {/* 2. Auto-filled Patient & Policy Summary (only once both picked) */}
                {selectedClientId && selectedPolicyId && (
                  <>
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-[#64748B]" />
                          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                            Auto-filled Details
                          </h3>
                          {missingRequiredDetailKeys.length === 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" />
                              Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                              {missingRequiredDetailKeys.length} required missing
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAllDetails((v) => !v)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
                        >
                          <Edit3 className="w-3 h-3" />
                          {showAllDetails ? "Hide details" : "Edit details"}
                          {showAllDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      {/* Compact Read-only Summary Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9] px-3 py-2.5 text-xs">
                        <div>
                          <span className="text-[10px] text-[#94A3B8] block">Patient</span>
                          <span className="font-medium text-[#0F172A]">
                            {String(values.elg_patient_name || "—")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#94A3B8] block">Date of birth</span>
                          <span className={values.elg_patient_dob ? "font-medium text-[#0F172A]" : "text-amber-600 font-medium"}>
                            {values.elg_patient_dob ? fmtDate(String(values.elg_patient_dob)) : "Missing"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#94A3B8] block">
                            {region === "IN" ? "Policy no." : "Member ID"}
                          </span>
                          <span className="font-medium text-[#0F172A]">
                            {String((region === "IN" ? values.elg_policy_no : values.elg_member_id) || "Missing")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#94A3B8] block">Insurer</span>
                          <span className="font-medium text-[#0F172A]">
                            {String(values.elg_payer_name || "—")}
                            {region === "US" && values.elg_payer_id ? ` (${values.elg_payer_id})` : ""}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#94A3B8] block">Policyholder</span>
                          <span className="font-medium text-[#0F172A]">
                            {String(values.elg_subscriber_name || "—")} ({String(values.elg_relationship || "Self")})
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#94A3B8] block">Valid till</span>
                          <span className="font-medium text-[#0F172A]">
                            {values.elg_valid_till ? fmtDate(String(values.elg_valid_till)) : "—"}
                          </span>
                        </div>
                      </div>

                      {isExpiredOnServiceDate && (
                        <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                          <span>Policy expired on this date. You can still run the check.</span>
                        </div>
                      )}

                      {/* Missing Required Fields Prompt (always visible if any required detail is missing) */}
                      {!showAllDetails && missingRequiredDetailKeys.length > 0 && (
                        <div className="pt-1 space-y-2.5">
                          <p className="text-[11px] font-medium text-[#64748B]">
                            Fill in missing required details (saved automatically to the record):
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {missingRequiredDetailKeys.map((k) => renderField(k))}
                          </div>
                        </div>
                      )}

                      {/* Full Editable Details (only when expanded) */}
                      {showAllDetails && (
                        <div className="pt-2 border-t border-[#F1F5F9] space-y-4">
                          <div>
                            <p className="text-[11px] font-semibold text-[#475569] mb-2">Patient</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {renderField("elg_patient_name")}
                              {renderField("elg_patient_dob")}
                              {renderField("elg_patient_sex")}
                              {renderField("elg_patient_phone")}
                            </div>
                          </div>
                          <div>
                            <p className="text-[11px] font-semibold text-[#475569] mb-2">Policy</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {renderField("elg_payer_name")}
                              {renderField("elg_payer_id")}
                              {renderField("elg_covers")}
                              {renderField("elg_plan_type")}
                              {renderField("elg_member_id")}
                              {renderField("elg_group_number")}
                              {renderField("elg_tpa_name")}
                              {renderField("elg_policy_no")}
                              {renderField("elg_card_id")}
                              {renderField("elg_corporate_name")}
                              {renderField("elg_employee_id")}
                              {renderField("elg_valid_till")}
                            </div>
                          </div>
                          <div>
                            <p className="text-[11px] font-semibold text-[#475569] mb-2">Policyholder</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {renderField("elg_relationship")}
                              {renderField("elg_subscriber_name")}
                              {renderField("elg_subscriber_dob")}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Date field + Checked today / Credits notices */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        {renderField(region === "IN" ? "admission_date" : "service_date")}
                      </div>

                      {!hasEnoughCredits && (
                        <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                          <span>Not enough credits ({credits} left). 5 credits are required to verify eligibility.</span>
                        </div>
                      )}

                      {checkedTodayLog && (
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-sky-50 border border-sky-200 px-3 py-2 text-xs text-sky-900">
                          <div className="flex items-center gap-2">
                            <Info className="w-3.5 h-3.5 shrink-0 text-sky-600" />
                            <span>
                              Checked today at {new Date(checkedTodayLog.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} by{" "}
                              {checkedTodayLog.checkedBy}:{" "}
                              <strong className="capitalize">{checkedTodayLog.status.replace(/_/g, " ")}</strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setViewLog(checkedTodayLog);
                              setValues({
                                ...checkedTodayLog.request,
                                ...checkedTodayLog.result,
                                elg_client: checkedTodayLog.clientId,
                                elg_payer: checkedTodayLog.clientInsuranceId,
                              });
                            }}
                            className="font-semibold text-sky-700 hover:underline shrink-0"
                          >
                            View log
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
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
