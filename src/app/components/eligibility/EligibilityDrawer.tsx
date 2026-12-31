import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Eye,
  Glasses,
  Info,
  Percent,
  Plus,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  User,
  Wallet,
  XCircle,
} from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { Button } from "../ui/Button";
import { InfoTooltip } from "../help/InfoTooltip";
import TaskStyleSections from "../ui/TaskStyleSections";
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
  type EligibilityLog,
} from "../../../lib/eligibilityLogStore";
import { runEligibilityCheck } from "../../../lib/eligibilityRunner";
import {
  CHECK_METHOD_OPTIONS,
  ELIGIBILITY_SECTIONS,
  IN_CHECK_METHOD_OPTIONS,
  IN_PLAN_TYPE_OPTIONS,
  PLAN_TYPE_OPTIONS,
  US_MANUAL_METHOD_OPTIONS,
} from "../../../lib/eligibilityFormSpec";
import { isVisibleWhen } from "../../../lib/fieldVisibility";
import { fmtDate } from "../../../lib/dateFmt";
import ClientPayerDrawer, { inferPayerRegion } from "../client/ClientPayerDrawer";
import ContactDetailDrawer from "../contacts/ContactDetailDrawer";
import { EligibilityResultBadge } from "./EligibilityResultBadge";

const isValidNpi = (v: unknown): string => {
  const s = String(v || "").trim();
  return /^\d{10}$/.test(s) ? s : "";
};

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
  const [npiFieldError, setNpiFieldError] = useState<string | null>(null);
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
    setNpiFieldError(null);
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

      // Default check_method by region (India has no Through Mantra; US with payerId is always mantra; US without payerId is portal/phone)
      if (region === "IN") {
        if (next.check_method !== "portal" && next.check_method !== "phone") {
          next.check_method = "portal";
        }
      } else if (pol?.payerId) {
        next.check_method = "mantra";
      } else if (pol && !pol.payerId) {
        if (next.check_method !== "portal" && next.check_method !== "phone") {
          next.check_method = "portal";
        }
      } else if (!next.check_method) {
        next.check_method = "mantra";
      }

      // Default service_type / treatment_type
      if (!next.service_type) {
        next.service_type = DEFAULT_SERVICE_BY_COVERS[next.elg_covers || "medical"] || "98";
      }
      if (!next.treatment_type) {
        next.treatment_type = "Planned admission";
      }

      // Doctor / Org NPI & default NPI to send
      const pickedDoc = teamMembers.find((m) => String(m.id) === String(next.provider || ""));
      const docNpi = isValidNpi((pickedDoc as any)?.npi || (pickedDoc as any)?.customFields?.npi);
      const orgNpi = isValidNpi((activeOrganization as any)?.npi || (activeOrganization as any)?.customFields?.npi);
      if (!next.npi_to_send) {
        next.npi_to_send = docNpi ? "provider" : "organization";
      }
      next.provider_npi = next.npi_to_send === "provider" ? docNpi : orgNpi;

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
    if (propLogId && viewLog) return;
    setNpiFieldError(null);

    if (
      viewLog &&
      (key === "elg_client" ||
        key === "elg_payer" ||
        key === "service_date" ||
        key === "service_type" ||
        key === "npi_to_send" ||
        key === "provider")
    ) {
      setViewLog(null);
    }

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

    if (propLogId && viewLog) {
      // Saved log opened from Eligibility logs: everything is read-only
      getAllFields("eligibility").forEach((f) => {
        bind[f.key] = { readOnly: true };
      });
    } else {
      if (claim) {
        bind.elg_client = ro("From claim");
        bind.elg_claim = ro("From claim");
        bind.provider = ro("From claim");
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
    const methodOpts =
      region === "IN"
        ? IN_CHECK_METHOD_OPTIONS
        : !hasPayerId
          ? US_MANUAL_METHOD_OPTIONS
          : CHECK_METHOD_OPTIONS;

    const orgNpi = isValidNpi(org?.npi || org?.customFields?.npi);
    const docNpi = isValidNpi(pickedDoc?.npi || pickedDoc?.customFields?.npi);
    const docLabel = pickedDoc
      ? `Dr. ${pickedDoc.name} · ${docNpi || "No NPI saved"}`
      : "Individual provider · No NPI saved";
    const npiToSendOpts = [
      { id: 1, label: `Organization · ${orgNpi || "No NPI saved"}`, value: "organization" },
      { id: 2, label: docLabel, value: "provider" },
    ];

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
        elg_plan_type: region === "IN" ? IN_PLAN_TYPE_OPTIONS : PLAN_TYPE_OPTIONS,
        provider: teamMembers.map((m, i) => ({ id: i + 1, label: m.name, value: String(m.id) })),
        npi_to_send: npiToSendOpts,
        check_method: viewLog ? CHECK_METHOD_OPTIONS : methodOpts,
      },
    };
  }, [
    selectedClient,
    selectedPolicy,
    teamMembers,
    activeOrganization,
    values,
    propLogId,
    viewLog,
    claim,
    clients,
    clientActivePolicies,
    selectedClientId,
    mantraAllowed,
    hasPayerId,
    region,
    getAllFields,
  ]);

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
  const activeServiceDate = region === "IN" ? values.admission_date : values.service_date;
  const isExpiredOnServiceDate =
    Boolean(values.elg_valid_till && activeServiceDate) && String(values.elg_valid_till) < String(activeServiceDate);

  const handleRun = () => {
    if (busy) return;
    if (region === "US" && missingBannerItems.length > 0) {
      toast.error("Please add the missing required details first.");
      return;
    }
    const method = (
      region === "IN"
        ? values.check_method === "phone"
          ? "phone"
          : "portal"
        : hasPayerId
          ? "mantra"
          : values.check_method === "phone"
            ? "phone"
            : "portal"
    ) as "mantra" | "portal" | "phone";

    if (region === "US" && method === "mantra" && !hasEnoughCredits) {
      toast.error(`Not enough credits (${credits} left). 5 credits required.`);
      return;
    }

    const pickedDoc = teamMembers.find((m) => String(m.id) === String(values.provider || ""));
    const docNpi = isValidNpi((pickedDoc as any)?.npi || (pickedDoc as any)?.customFields?.npi);
    const orgNpi = isValidNpi((activeOrganization as any)?.npi || (activeOrganization as any)?.customFields?.npi);
    const npiChoice: "organization" | "provider" =
      values.npi_to_send === "provider" ? "provider" : "organization";
    const chosenNpi = npiChoice === "provider" ? docNpi : orgNpi;

    if (region === "US" && method === "mantra" && !chosenNpi) {
      setNpiFieldError("Add the NPI in the organization or team member drawer.");
      return;
    }
    setNpiFieldError(null);
    const visCtx = bindCtx.visibility;
    const topKeys =
      region === "IN"
        ? ["elg_client", "elg_payer", "check_method", "admission_date", "treatment_type", "planned_treatment", "estimated_amount"]
        : ["elg_client", "elg_payer", "service_date", "service_type", ...(!hasPayerId ? ["check_method"] : [])];
    const resultKeys =
      method === "mantra"
        ? []
        : (ELIGIBILITY_SECTIONS.find((s) => s.id === "sec-elg-result")?.fields || []).map(
            (f) => f.key
          );
    const keysToValidate = [...topKeys, ...resultKeys];

    const missingKeys: string[] = [];
    keysToValidate.forEach((k) => {
      const f = fieldByKey[k];
      if (!f || !f.required) return;
      if (!isVisibleWhen(f.visibleWhen, visCtx)) return;
      const v = values[k];
      if (v === undefined || v === null || v === "") {
        if (!missingKeys.includes(k)) missingKeys.push(k);
      }
    });

    if (missingKeys.length > 0) {
      setInvalidKeys(missingKeys);
      toast.error("Please fill in the required fields");
      bodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const effectiveRequest =
      values.elg_relationship === "Self"
        ? {
            ...values,
            elg_subscriber_name: values.elg_patient_name || (selectedClient as any)?.name || "",
            elg_subscriber_dob:
              values.elg_patient_dob ||
              (selectedClient as any)?.dob ||
              (selectedClient as any)?.dateOfBirth ||
              (selectedClient as any)?.date_of_birth ||
              "",
          }
        : values;

    setInvalidKeys([]);
    setBusy(true);

    const sDate = (region === "IN" ? values.admission_date : values.service_date) || todayIso();
    const res = runEligibilityCheck({
      clientId: selectedClientId,
      clientInsuranceId: selectedPolicyId,
      claimId: propClaimId,
      region,
      method,
      serviceDate: sDate,
      providerId: values.provider ? String(values.provider) : undefined,
      npiToSend: region === "US" && method === "mantra" ? npiChoice : undefined,
      npiSent: region === "US" && method === "mantra" ? chosenNpi : undefined,
      providerName:
        region === "US" && method === "mantra" && npiChoice === "provider"
          ? pickedDoc?.name
          : undefined,
      checkedBy: user?.name || "Staff",
      request: effectiveRequest,
      manualResult: method === "mantra" ? undefined : values,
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
    const isInvalid = invalidKeys.includes(key) || (key === "npi_to_send" && Boolean(npiFieldError));
    const isReadOnly = Boolean(f.readOnly || bindInfo?.readOnly);

    const tooltipText =
      region === "IN"
        ? f.helpTextIN || f.helpText || f.tooltip || ""
        : f.helpText || f.tooltip || "";

    return (
      <div key={key} className={opts?.colSpan2 ? "sm:col-span-2" : ""}>
        <div className="flex items-center gap-1.5 min-w-0 mb-1.5">
          <label className="text-[13px] font-medium text-fg-secondary truncate">
            {opts?.labelOverride || f.label}
            {f.required && <span className="text-danger-fg-500 ml-0.5">*</span>}
          </label>
          {tooltipText && <InfoTooltip content={tooltipText} />}
        </div>
        <div className={isInvalid ? "rounded-lg ring-1 ring-danger-500" : ""}>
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
          <p className="mt-1 text-[11px] text-danger-fg-600">
            {key === "npi_to_send" && npiFieldError ? npiFieldError : "This field is required"}
          </p>
        )}
      </div>
    );
  };

  interface MissingBannerItem {
    key: string;
    message: string;
    buttonLabel: string;
    onOpen: () => void;
  }

  const missingBannerItems: MissingBannerItem[] = useMemo(() => {
    if (viewLog || !selectedClientId || !selectedPolicyId || region !== "US") return [];
    const items: MissingBannerItem[] = [];
    const cli: any = selectedClient;
    const pol: any = selectedPolicy;

    const dob = cli?.dob || cli?.dateOfBirth || cli?.date_of_birth;
    if (!dob) {
      items.push({
        key: "patient_dob",
        message: "Add the date of birth in the patient's details.",
        buttonLabel: "Open patient details",
        onOpen: () => setContactDrawerId(String(selectedClientId)),
      });
    }

    if (!pol?.memberId) {
      items.push({
        key: "member_id",
        message: "Add the Member ID to this payer.",
        buttonLabel: "Open payer",
        onOpen: () => setPayerDrawerOpen({ policy: pol }),
      });
    }

    if (pol && pol.relation !== "Self") {
      if (!pol.holderName) {
        items.push({
          key: "subscriber_name",
          message: "Add the Policyholder's name to this payer.",
          buttonLabel: "Open payer",
          onOpen: () => setPayerDrawerOpen({ policy: pol }),
        });
      }
      if (!pol.subscriberDob) {
        items.push({
          key: "subscriber_dob",
          message: "Add the Policyholder's date of birth to this payer.",
          buttonLabel: "Open payer",
          onOpen: () => setPayerDrawerOpen({ policy: pol }),
        });
      }
    }

    return items;
  }, [
    viewLog,
    selectedClientId,
    selectedPolicyId,
    region,
    selectedClient,
    selectedPolicy,
  ]);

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

  const isManualMethod = region === "IN" || !hasPayerId;

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title="Verify eligibility"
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
                disabled={busy}
                onClick={handleRun}
              >
                <RotateCw className="w-3.5 h-3.5" />
                {busy ? "Checking..." : "Check again"}
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={
                  busy ||
                  !selectedClientId ||
                  !selectedPolicyId ||
                  missingBannerItems.length > 0 ||
                  (region === "US" && !isManualMethod && !hasEnoughCredits)
                }
                onClick={handleRun}
                data-testid="run-eligibility-submit"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {busy
                  ? "Saving..."
                  : isManualMethod
                  ? "Save result"
                  : "Verify eligibility · 5"}
              </Button>
            </div>
          )
        }
      >
        <div ref={bodyRef} className="space-y-4">
          <FieldBindContext.Provider value={bindCtx}>
            <div className="space-y-4">
              {/* 1. Top Section: Client, Payer, Service date, Service type, NPI to send / How to check */}
              <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <User className="w-4 h-4 text-fg-muted" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                      Patient and insurance
                    </h3>
                    <InfoTooltip content="Pick the patient, the policy and the visit you are checking." />
                  </div>
                  {values.elg_claim && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-fg-secondary">
                      Claim {String(values.elg_claim)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderField("elg_client")}
                  {renderField("elg_payer")}
                  {region === "IN" ? (
                    <>
                      {renderField("check_method")}
                      {renderField("admission_date")}
                      {renderField("treatment_type")}
                      {renderField("planned_treatment")}
                      {renderField("estimated_amount")}
                    </>
                  ) : (
                    <>
                      {renderField("service_date")}
                      {renderField("service_type")}
                      {selectedPolicyId && hasPayerId && (
                        <>
                          {renderField("npi_to_send")}
                          {values.npi_to_send === "provider" && renderField("provider")}
                        </>
                      )}
                      {selectedPolicyId && !hasPayerId && renderField("check_method")}
                    </>
                  )}
                </div>

                {selectedClientId && clientActivePolicies.length === 0 && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-line bg-surface-subtle px-3 py-2.5 text-xs text-fg-secondary">
                    <span>No payer saved for this client yet.</span>
                    <Button variant="outline" size="sm" onClick={() => setPayerDrawerOpen({ policy: null })}>
                      <Plus className="w-3.5 h-3.5" />
                      Add payer
                    </Button>
                  </div>
                )}

                {region === "US" && selectedPolicyId && hasPayerId && !hasEnoughCredits && !viewLog && (
                  <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>Not enough credits ({credits} left). 5 credits are required to verify eligibility.</span>
                  </div>
                )}
              </div>

              {busy ? (
                <div className="rounded-xl border border-line bg-surface p-6 flex items-center justify-center gap-2.5 text-xs text-fg-secondary">
                  <RotateCw className="w-4 h-4 animate-spin text-fg-muted" />
                  <span>Checking eligibility...</span>
                </div>
              ) : viewLog ? (
                /* ───────────────────────── RESULT ON SAME SCREEN ───────────────────────── */
                (() => {
                  const res = viewLog.result || {};
                  const req = viewLog.request || {};
                  const logRegion = viewLog.region;
                  const status = viewLog.status;
                  const isVision = String(req.elg_covers || "").toLowerCase() === "vision";

                  const formatPair = (left: any, total: any) => {
                    const hasLeft = left !== undefined && left !== null && left !== "";
                    const hasTotal = total !== undefined && total !== null && total !== "";
                    if (hasLeft && hasTotal) return `${fmtMoney(left, logRegion)} of ${fmtMoney(total, logRegion)}`;
                    if (hasLeft) return fmtMoney(left, logRegion);
                    return "Not stated";
                  };

                  const coverPeriodText =
                    res.cover_start || res.cover_end
                      ? `${res.cover_start ? fmtDate(String(res.cover_start)) : "—"} – ${res.cover_end ? fmtDate(String(res.cover_end)) : "—"}`
                      : "Not stated";

                  const compactCards: Array<{ label: string; value: string; icon: React.ReactNode }> =
                    logRegion === "US"
                      ? isVision
                        ? [
                            { label: "Copay", value: fmtMoney(res.copay_amount, "US") || "Not stated", icon: <DollarSign className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Next eye exam", value: res.exam_available_from ? fmtDate(String(res.exam_available_from)) : "Not stated", icon: <Eye className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Frames allowance", value: fmtMoney(res.frames_allowance, "US") || "Not stated", icon: <Glasses className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Next frames", value: res.frames_available_from ? fmtDate(String(res.frames_available_from)) : "Not stated", icon: <Calendar className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Cover period", value: coverPeriodText, icon: <Calendar className="w-3.5 h-3.5 text-fg-muted" /> },
                          ]
                        : [
                            { label: "Copay", value: fmtMoney(res.copay_amount, "US") || "Not stated", icon: <DollarSign className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Coinsurance", value: res.coinsurance_percent !== undefined && res.coinsurance_percent !== "" ? `${res.coinsurance_percent}%` : "Not stated", icon: <Percent className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Deductible left", value: formatPair(res.deductible_remaining, res.deductible_total), icon: <Wallet className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Out-of-pocket left", value: formatPair(res.oop_left, res.oop_max), icon: <CreditCard className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Prior auth", value: optionLabel("prior_auth_needed", res.prior_auth_needed) || "Not stated", icon: <ShieldCheck className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Network", value: optionLabel("network_status", res.network_status) || "Not stated", icon: <Building2 className="w-3.5 h-3.5 text-fg-muted" /> },
                            { label: "Cover period", value: coverPeriodText, icon: <Calendar className="w-3.5 h-3.5 text-fg-muted" /> },
                          ]
                      : [
                          { label: "Cashless", value: optionLabel("cashless_available", res.cashless_available) || "Not stated", icon: <Building2 className="w-3.5 h-3.5 text-fg-muted" /> },
                          { label: "Sum insured", value: fmtMoney(res.sum_insured, "IN") || "Not stated", icon: <Wallet className="w-3.5 h-3.5 text-fg-muted" /> },
                          { label: "Cover left", value: fmtMoney(res.cover_remaining, "IN") || "Not stated", icon: <CreditCard className="w-3.5 h-3.5 text-fg-muted" /> },
                          { label: "Co-pay", value: res.policy_copay_percent !== undefined && res.policy_copay_percent !== "" ? `${res.policy_copay_percent}%` : "Not stated", icon: <Percent className="w-3.5 h-3.5 text-fg-muted" /> },
                          { label: "Waiting period", value: optionLabel("waiting_period", res.waiting_period) || "Not stated", icon: <Calendar className="w-3.5 h-3.5 text-fg-muted" /> },
                        ];

                  return (
                    <div
                      className="rounded-xl border border-line bg-surface p-4 space-y-3"
                      data-testid="eligibility-result-section"
                    >
                      <div className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-fg-muted" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                          Result
                        </h3>
                        <InfoTooltip content="What the insurer said. It is not a promise to pay." />
                      </div>

                      <div className="space-y-3.5" data-testid="eligibility-result-cards">
                        <div>
                          <div className="text-[13px] font-medium text-fg-secondary mb-1.5">
                            Status
                          </div>
                          <div className="w-full rounded-full border border-line bg-surface-subtle px-4 py-2 flex items-center">
                            <EligibilityResultBadge status={status} />
                          </div>
                        </div>

                        <div>
                          <div className="text-[13px] font-medium text-fg-secondary mb-1.5">
                            Insurer
                          </div>
                          <div className="w-full rounded-full border border-line bg-surface-subtle px-4 py-2 text-sm font-medium text-fg">
                            {viewLog.insurerName}
                          </div>
                        </div>

                        {res.plan_name && (
                          <div>
                            <div className="text-[13px] font-medium text-fg-secondary mb-1.5">
                              Plan name
                            </div>
                            <div className="w-full rounded-full border border-line bg-surface-subtle px-4 py-2 text-sm font-medium text-fg">
                              {String(res.plan_name)}
                            </div>
                          </div>
                        )}

                        <div>
                          <div className="text-[13px] font-medium text-fg-secondary mb-1.5">
                            Service date
                          </div>
                          <div className="w-full rounded-full border border-line bg-surface-subtle px-4 py-2 text-sm font-medium text-fg">
                            {fmtDate(viewLog.serviceDate)}
                          </div>
                        </div>

                        {status !== "active" ? (
                          <div>
                            <div className="text-[13px] font-medium text-fg-secondary mb-1.5">
                              Reason
                            </div>
                            <div className="w-full rounded-2xl border border-line bg-surface-subtle px-4 py-2.5 text-sm font-medium text-fg">
                              {String(res.failure_reason || "No reason provided.")}
                            </div>
                          </div>
                        ) : (
                          <>
                            {compactCards.map((card) => (
                              <div key={card.label}>
                                <div className="text-[13px] font-medium text-fg-secondary mb-1.5">
                                  {card.label}
                                </div>
                                <div className="w-full rounded-full border border-line bg-surface-subtle px-4 py-2 text-sm font-medium text-fg">
                                  {card.value}
                                </div>
                              </div>
                            ))}

                            {res.not_covered && (
                              <div>
                                <div className="text-[13px] font-medium text-fg-secondary mb-1.5">
                                  Not covered
                                </div>
                                <div className="w-full rounded-2xl border border-line bg-surface-subtle px-4 py-2.5 text-sm font-medium text-fg">
                                  {String(res.not_covered)}
                                </div>
                              </div>
                            )}

                            {res.result_note && (
                              <div>
                                <div className="text-[13px] font-medium text-fg-secondary mb-1.5">
                                  Note
                                </div>
                                <div className="w-full rounded-2xl border border-line bg-surface-subtle px-4 py-2.5 text-sm font-medium text-fg">
                                  {String(res.result_note)}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <>
                  {/* 2. Missing-detail Warning Banner */}
                  {missingBannerItems.length > 0 && (
                    <div
                      data-testid="eligibility-missing-banner"
                      className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-2.5"
                    >
                      {missingBannerItems.map((item) => (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-3 text-xs text-amber-900"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>{item.message}</span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={item.onOpen}
                            className="shrink-0 bg-white"
                          >
                            {item.buttonLabel}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 3. Read-only Summary */}
                  {selectedClientId && selectedPolicyId && (
                    <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
                      <div className="flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-fg-muted" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                          Details from records
                        </h3>
                        <InfoTooltip content="Taken from the patient and payer records." />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 rounded-lg bg-surface-subtle border border-line-subtle px-3.5 py-3 text-xs">
                        <div>
                          <span className="text-[10px] text-fg-muted block">Patient</span>
                          <span className="font-medium text-fg">
                            {String(values.elg_patient_name || "—")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-fg-muted block">Date of birth</span>
                          <span className={values.elg_patient_dob ? "font-medium text-fg" : "text-amber-600 font-medium"}>
                            {values.elg_patient_dob ? fmtDate(String(values.elg_patient_dob)) : "Missing"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-fg-muted block">Sex</span>
                          <span className="font-medium text-fg">
                            {String(values.elg_patient_sex || "—")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-fg-muted block">Phone</span>
                          <span className="font-medium text-fg">
                            {String(values.elg_patient_phone || "—")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-fg-muted block">
                            {region === "IN" ? "Policy no." : "Member ID"}
                          </span>
                          <span className="font-medium text-fg">
                            {String((region === "IN" ? values.elg_policy_no : values.elg_member_id) || "Missing")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-fg-muted block">Insurer</span>
                          <span className="font-medium text-fg">
                            {String(values.elg_payer_name || "—")}
                            {region === "US" && values.elg_payer_id ? ` (${values.elg_payer_id})` : ""}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-fg-muted block">Relationship</span>
                          <span className="font-medium text-fg">
                            {String(values.elg_relationship || "Self")}
                          </span>
                        </div>
                        {values.elg_relationship !== "Self" && (
                          <>
                            <div>
                              <span className="text-[10px] text-fg-muted block">Policyholder</span>
                              <span className="font-medium text-fg">
                                {String(values.elg_subscriber_name || "Missing")}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-fg-muted block">Policyholder DOB</span>
                              <span className="font-medium text-fg">
                                {values.elg_subscriber_dob ? fmtDate(String(values.elg_subscriber_dob)) : "Missing"}
                              </span>
                            </div>
                          </>
                        )}
                      </div>

                      {isExpiredOnServiceDate && (
                        <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                          <span>Policy expired on this date.</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 4. Record result (only when no payerId in US, or in IN) */}
                  {selectedClientId && selectedPolicyId && isManualMethod && (
                    <div className="rounded-xl border border-line bg-surface p-4 space-y-3.5">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-fg-muted" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
                          Record result
                        </h3>
                        <InfoTooltip content="Type what the portal or the person on the phone said." />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(ELIGIBILITY_SECTIONS.find((s) => s.id === "sec-elg-result")?.fields || []).map(
                          (rf) => renderField(rf.key, { colSpan2: rf.colSpan === 3 })
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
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
        <div className="relative" style={{ zIndex: zIndex + 20 }}>
          <ContactDetailDrawer
            isOpen
            clientId={contactDrawerId}
            onClose={() => {
              setContactDrawerId(null);
              setTick((v) => v + 1);
            }}
          />
        </div>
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
        <TaskStyleSections
          customFieldsModule="client"
          columns={1}
          sections={[
            {
              id: "sec-elg-new-client",
              title: "Client Details",
              description: "Basic patient details required before checking eligibility.",
              fieldKeys: ["name", "phone", "email", "date_of_birth", "gender"],
            },
          ]}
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
