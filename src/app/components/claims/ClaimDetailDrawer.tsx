import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Shield,
  FileText,
  Calendar,
  CheckCircle2,
  Clock,
  Send,
  Plus,
  Layers,
  Settings,
  Copy,
  Check,
  ExternalLink,
  Download,
  Printer,
  Sparkles,
  Receipt,
  FileCheck,
  AlertCircle,
  HelpCircle,
  Edit,
  Trash2,
  PanelRightClose,
  PanelRightOpen,
  ChevronRight,
  ChevronLeft,
  FileDown,
  Zap,
  ShieldCheck,
} from "lucide-react";
import { exportCms1500Pdf } from "../../../lib/cms1500Pdf";
import { exportIndiaClaimPdf } from "../../../lib/indiaClaimPdf";
import { useClaimAccess } from "../../../lib/claimAccess";
import {
  Claim,
  ClaimStatus,
  ClaimDiagnosisCode,
  ClaimServiceLine,
  getStoredClaims,
  saveClaim,
  generateClaimNumber,
  moveClaimToStage,
  submitClaimElectronically,
  CLAIMS_CHANGED_EVENT,
  claimMoney,
} from "../../../lib/claimsStore";
import { ensureInvoiceOnClaimSubmit } from "../../../lib/claimLifecycle";
import {
  consumeAuthUnits,
  findMatchingAuths,
  newPriorAuthId,
  releaseAuthUnits,
  savePriorAuth,
  type PriorAuth,
} from "../../../lib/priorAuthStore";
import { ChevronStageRibbon } from "../common/ChevronStageRibbon";
import { FieldInputRenderer } from "../fields/FieldInputRenderer";
import PremiumSelect from "../ui/PremiumSelect";
import { isVisibleWhen } from "../../../lib/fieldVisibility";
import { claimPatchFromField } from "../../../lib/claimFieldBinding";
import { generateFinalBill } from "../../../lib/rcmBillingActions";
import { buildFormModel, isLocked, claimRegion } from "../../../lib/claimFormModel";
import { getClaimPayments } from "../../../lib/claimPayments";
import { markSent, claimMoment, momentsFor, missingForMoments, virtualFieldsFor, applyFilledValues, type MissingItem } from "../../../lib/claimMoments";
import { FieldBindContext } from "../fields/FieldBindContext";
import { CLAIM_SPEC } from "../../../lib/claimFormSpec";
import { getOrgPayers } from "../../../lib/orgPayersStore";
import { getEncountersForClient } from "../../../lib/encountersStore";
import { CLOSURE_REASONS } from "../../../lib/claimStageRules";
import { encountersOfAppointment, policyChoices } from "../../../lib/claimBindSources";
import { getEncounter, getEncountersForAppointment, getEncounterProcess } from "../../../lib/encountersStore";
import InvoicePaymentsTab from "../invoices/InvoicePaymentsTab";
import { fmtMoney as fmtUsdOrInr } from "../../../lib/regionMoney";
import DraggableOverviewSections, { OverviewSection } from "../profile/DraggableOverviewSections";
import ActivityTab, { ActivityLogEntry } from "../activity/ActivityTab";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import DocumentsTab from "../profile/DocumentsTab";
import { getStoredClientDocuments, CLIENT_DOCUMENTS_EVENT } from "../../../lib/clientDocumentsStore";
import {
  useFieldRegistry,
  FieldDefinition,
  SectionDefinition,
  SECTION_REGISTRY_EVENT,
  FIELD_REGISTRY_EVENT,
} from "../../context/FieldRegistryContext";
import { useOrganization } from "../../context/OrganizationContext";
import { getStoredProcesses, DEFAULT_ENTITY_PROCESSES, Process, Stage } from "../../../lib/useProcessStore";
import { appendActivity, getActivity, subscribeToActivity } from "../../../lib/activityEngine";
import { toast } from "sonner";
import { statusForStage } from "../../../lib/claimStatus";
import RequiredFieldsModal from "../deals/RequiredFieldsModal";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../../lib/processFieldValidation";
import { withRaisedStage } from "../../../lib/claimRaise";
import ClaimTeamPanel from "./ClaimTeamPanel";
import { NextStepCard } from "./ClaimSummaryCards";
import ClaimPaymentsTab from "./ClaimPaymentsTab";
import ClaimFooter, { footerActionFor } from "./ClaimFooter";
import { applyInvoice, applyAppointment, claimTitle as titleOf, claimSubtitle } from "../../../lib/claimLinking";
import { runClaimAction } from "../../../lib/claimActions";
import { CREDITS_CHANGED_EVENT, getCredits, isActionEnabled } from "../../../lib/claimCredits";
import { useInvoices } from "../../context/InvoiceContext";
import { appointmentService } from "../../../lib/appointmentService";
import type { Payment } from "../../types/invoiceTypes";
import { workflowOfClaim, isMantraWorkflow, defaultWorkflowFor, getClaimWorkflows } from "../../../lib/claimWorkflows";
import { defaultFormKindForClaim, generateClaimForm } from "../../../lib/claimForms";
import { currentRegion, INDIA_PAYERS, POPULAR_PAYERS } from "../../../lib/claimsStore";
import { claimReadiness, raiseClaim } from "../../../lib/claimRaise";
import { useClients } from "../../../lib/clientsStore";
import { getPoliciesForClient } from "../../../lib/clientInsuranceStore";
import EligibilityDrawer from "../eligibility/EligibilityDrawer";


export interface ClaimDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  claim: Claim | null;
  isCreateMode?: boolean;
  /** Tab to open on (the Next step column opens the tab where the action is). */
  initialTab?: "overview" | "payments" | "documents";
  onEditClaim?: (claim: Claim) => void;
  onOpenCMS1500?: (claim: Claim) => void;
  onClaimCreated?: (createdClaim: Claim, autoOpenSubmitModal?: boolean) => void;
  initialAppointmentId?: string;
  initialClientId?: string;
  initialInvoiceId?: string;
  initialPatientName?: string;
  initialInsurance?: { payerId: string; policyNo: string; region: "IN" | "US" };
  initialWorkflowId?: string;
}

const createEmptyClaim = (seedRegion?: "IN" | "US", seedWorkflowId?: string): Claim => {
  const r = seedRegion || currentRegion();
  const defaultPayer = (r === "IN" ? INDIA_PAYERS : POPULAR_PAYERS)[0];
  const claimType = r === "IN" ? "Cashless" : undefined;
  const wf = seedWorkflowId
    ? getClaimWorkflows().find((w) => w.id === seedWorkflowId) || defaultWorkflowFor(claimType, getClaimWorkflows(), "mantra")
    : defaultWorkflowFor(claimType, getClaimWorkflows(), "mantra");
  const today = new Date().toISOString().slice(0, 10);

  return {
    id: `clm-${Date.now()}`,
    claimNumber: generateClaimNumber(),
    region: r,
    claimType,
    workflowId: wf?.id,
    patientId: "",
    patientName: "",
    patientDob: "",
    patientGender: "Female",
    patientAddress: "",
    patientPhone: "",
    insuredId: "",
    groupNumber: "",
    payer: {
      id: defaultPayer.id,
      name: defaultPayer.name,
      payerId: defaultPayer.payerId,
      type: defaultPayer.type,
    },
    serviceDate: today,
    placeOfService: "11 - Office",
    submissionMethod: "clearinghouse",
    status: "Draft",
    statusLabel: "Draft",
    totalCharge: 0,
    amountPaid: 0,
    lines: [
      {
        id: `line-${Date.now()}`,
        serviceDate: today,
        cptCode: "",
        description: "",
        modifier: "",
        diagnosisPointer: "A",
        units: 1,
        chargeAmount: 0,
      },
    ],
    diagnosisCodes: [{ pointer: "A", code: "", description: "" }],
    renderingProviderName: "Dr. Priya Sharma",
    renderingProviderNpi: "1487920194",
    billingProviderName: "MantraCare Health Center LLC",
    billingProviderNpi: "1932840192",
    billingProviderTaxId: "XX-XXX4912",
    billingProviderAddress: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

export default function ClaimDetailDrawer({
  isOpen,
  onClose,
  claim,
  isCreateMode = false,
  initialTab,
  onEditClaim,
  onOpenCMS1500,
  onClaimCreated,
  initialAppointmentId,
  initialClientId,
  initialInvoiceId,
  initialPatientName,
  initialInsurance,
  initialWorkflowId,
}: ClaimDetailDrawerProps) {
  const navigate = useNavigate();
  const { activeOrganization } = useOrganization();
  const { clients } = useClients();
  const { invoices, updateInvoice } = useInvoices();
  const { getAllFields, getAllSections } = useFieldRegistry();

  const [requiredFieldsModalState, setRequiredFieldsModalState] = useState<{
    isOpen: boolean;
    targetStage: Stage | null;
    missingFields: MissingRequiredField[];
    items: MissingItem[];
  }>({
    isOpen: false,
    targetStage: null,
    missingFields: [],
    items: [],
  });

  // Active Tab
  const [activeTab, setActiveTab] = useState<"overview" | "payments" | "documents">("overview");
  const [copiedId, setCopiedId] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(true);
  const [recordPaymentSignal, setRecordPaymentSignal] = useState(0);

  // Field Management Modals

  // Live Claim state
  const [savedClaimId, setSavedClaimId] = useState<string | null>(null);
  const [liveClaim, setLiveClaim] = useState<Claim | null>(() => {
    if (claim) return claim;
    if (isCreateMode) return createEmptyClaim(initialInsurance?.region, initialWorkflowId);
    return null;
  });

  const isSaved = Boolean(claim || savedClaimId);
  const effectiveCreateMode = !isSaved;

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab || "overview");
    if (claim) {
      setSavedClaimId(null);
      setLiveClaim(claim);
      return;
    }
    if (isCreateMode) {
      setSavedClaimId(null);
      let draft = createEmptyClaim(initialInsurance?.region, initialWorkflowId);

      if (initialClientId || initialPatientName) {
        const matchedClient = clients.find(
          (c) =>
            (initialClientId && String(c.id) === String(initialClientId)) ||
            (initialPatientName && c.name.toLowerCase() === initialPatientName.toLowerCase())
        );
        if (matchedClient) {
          draft = {
            ...draft,
            patientId: matchedClient.id,
            patientName: matchedClient.name,
            patientPhone: matchedClient.phone || "",
            patientEmail: matchedClient.email || "",
          };
          const pols = getPoliciesForClient(matchedClient.id);
          if (pols.length > 0) {
            const p = pols[0];
            const payer = [...INDIA_PAYERS, ...POPULAR_PAYERS].find((x) => x.id === p.insurerId);
            draft = {
              ...draft,
              insuranceId: p.id,
              payer: payer || { id: p.insurerId, name: p.insurerName, payerId: p.insurerId, type: "Private" },
              insuredId: p.policyNo,
              tpaName: p.tpaName,
              groupNumber: p.groupNo || "",
            };
          }
        } else if (initialPatientName) {
          draft = { ...draft, patientId: initialClientId || "", patientName: initialPatientName };
        }
      }

      if (initialInsurance) {
        const payers = initialInsurance.region === "IN" ? INDIA_PAYERS : POPULAR_PAYERS;
        const p = payers.find((x) => x.id === initialInsurance.payerId);
        draft = {
          ...draft,
          region: initialInsurance.region,
          payer: p || draft.payer,
          insuredId: initialInsurance.policyNo || draft.insuredId,
        };
      }

      if (initialAppointmentId) {
        const apt = appointmentService.getAppointments().find((a) => String(a.id) === String(initialAppointmentId));
        if (apt) draft = applyAppointment(draft, apt);
      }

      if (initialInvoiceId) {
        const inv = invoices.find((i) => String(i.id) === String(initialInvoiceId));
        if (inv) {
          draft = applyInvoice(draft, inv);
          if (inv.insuranceId && inv.clientId) {
            const pol = getPoliciesForClient(inv.clientId).find((p) => p.id === inv.insuranceId);
            if (pol) {
              const payer = [...INDIA_PAYERS, ...POPULAR_PAYERS].find((x) => x.id === pol.insurerId);
              draft = {
                ...draft,
                insuranceId: pol.id,
                payer: payer || { id: pol.insurerId, name: pol.insurerName, payerId: pol.insurerId, type: "Private" },
                insuredId: pol.policyNo,
                tpaName: pol.tpaName,
              };
            }
          }
        }
      }

      setLiveClaim(draft);
    } else {
      setLiveClaim(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claim?.id, isOpen, isCreateMode, initialClientId, initialAppointmentId, initialInvoiceId, initialPatientName]);

  // Sync when claim is modified elsewhere
  useEffect(() => {
    const handleClaimsChange = () => {
      const targetId = savedClaimId || claim?.id;
      if (!targetId) return;
      const all = getStoredClaims();
      const found = all.find((c) => c.id === targetId);
      if (found) setLiveClaim(found);
    };
    window.addEventListener(CLAIMS_CHANGED_EVENT, handleClaimsChange);
    window.addEventListener("storage", handleClaimsChange);
    return () => {
      window.removeEventListener(CLAIMS_CHANGED_EVENT, handleClaimsChange);
      window.removeEventListener("storage", handleClaimsChange);
    };
  }, [claim?.id, savedClaimId]);

  // Insurance Process & Stages
  // The workflow this claim follows (clinic-managed or Mantra-managed) decides its stages
  const insuranceProcess: Process = useMemo(
    () => workflowOfClaim({ workflowId: liveClaim?.workflowId }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [liveClaim?.workflowId],
  );
  const mantraManaged = isMantraWorkflow(insuranceProcess);
  const claimAccess = useClaimAccess();

  const claimStages: Stage[] = useMemo(() => {
    return insuranceProcess.stages || DEFAULT_ENTITY_PROCESSES.insurance.stages;
  }, [insuranceProcess]);

  // Current stage resolution
  const currentClaimStage = useMemo(() => {
    if (!liveClaim) return claimStages[0];
    if (liveClaim.currentStageId) {
      const match = claimStages.find((s) => s.id === liveClaim.currentStageId);
      if (match) return match;
    }
    if (liveClaim.statusLabel) {
      const match = claimStages.find((s) => s.name.toLowerCase() === liveClaim.statusLabel?.toLowerCase());
      if (match) return match;
    }
    const matchCat = claimStages.find(
      (s) => s.systemCategory === liveClaim.status || s.name.toLowerCase() === (liveClaim.status || "").toLowerCase()
    );
    return matchCat || claimStages[0];
  }, [liveClaim, claimStages]);

  // Preauth details start closed, and open by themselves while the claim is at Docs or Preauth
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => { bodyRef.current?.scrollTo?.(0, 0); }, [activeTab]);

  // Client ID fallback
  const effectiveClientId = useMemo(() => {
    if (!liveClaim) return "client-default";
    return liveClaim.patientId || `patient-${liveClaim.id}`;
  }, [liveClaim]);

  // Formatted Claim Title
  const claimTitle = useMemo(() => {
    if (isCreateMode || !liveClaim?.patientName) {
      return "New Insurance Claim";
    }
    const patientName = liveClaim.patientName || "Client";
    const dateStr = liveClaim.serviceDate || (liveClaim.createdAt ? liveClaim.createdAt.slice(0, 10) : "2026-10-15");
    return `${patientName}_Claim_${dateStr}`;
  }, [liveClaim, isCreateMode]);

  // Sections come from the field registry (module "claim"); only their order is kept per organization
  const sectionOrderKey = `mantra_claim_section_order_v5_${activeOrganization?.id || "default"}`;
  const [sectionOrder, setSectionOrder] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(sectionOrderKey) || "[]"); } catch { return []; }
  });
  const [registryTick, setRegistryTick] = useState(0);
  useEffect(() => {
    const bump = () => setRegistryTick((t) => t + 1);
    window.addEventListener(SECTION_REGISTRY_EVENT, bump);
    window.addEventListener(FIELD_REGISTRY_EVENT, bump);
    return () => { window.removeEventListener(SECTION_REGISTRY_EVENT, bump); window.removeEventListener(FIELD_REGISTRY_EVENT, bump); };
  }, []);
  const registrySections = useMemo<OverviewSection[]>(() => {
    const list = getAllSections("claim").map((sec) => ({
      id: sec.id, title: sec.title, description: sec.description, iconName: (sec.iconName as any) || "layers",
      source: sec.source || "custom", module: "claim" as const, fieldKeys: sec.fieldKeys || [], isCustom: sec.source !== "system", visibleWhen: sec.visibleWhen,
    })) as OverviewSection[];
    const rank = (id: string) => { const i = sectionOrder.indexOf(id); return i < 0 ? 999 : i; };
    return sectionOrder.length ? [...list].sort((x, y) => rank(x.id) - rank(y.id)) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getAllSections, registryTick, sectionOrder]);
  const handleSectionsChange = (next: OverviewSection[]) => {
    const ids = next.map((x) => x.id);
    setSectionOrder(ids);
    try { localStorage.setItem(sectionOrderKey, JSON.stringify(ids)); } catch { }
  };

  const [payments, setPayments] = useState<Payment[]>([]);
  useEffect(() => {
    if (!liveClaim || isCreateMode) { setPayments([]); return; }
    const load = () => setPayments(getClaimPayments(liveClaim.id));
    load();
    window.addEventListener("mantra_payments_changed", load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener("mantra_payments_changed", load);
      window.removeEventListener("storage", load);
    };
  }, [liveClaim?.id, isCreateMode]);

  const [credits, setCredits] = useState(getCredits());
  useEffect(() => {
    const sync = () => setCredits(getCredits());
    window.addEventListener(CREDITS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CREDITS_CHANGED_EVENT, sync);
  }, []);
  const [stepBusy, setStepBusy] = useState(false);

  /** Save a change onto the stored claim (or draft state before first save). */
  // New claim: the header shows no insurer or claim type until one is chosen
  const [pickedInsurance, setPickedInsurance] = useState(false);
  useEffect(() => { if (isOpen) setPickedInsurance(false); }, [isOpen, claim?.id]);
  const patchClaim = (p: Partial<Claim>) => {
    if (!liveClaim) return;
    if (effectiveCreateMode) {
      if ("payer" in p || "insuranceId" in p || "claimType" in p) setPickedInsurance(true);
      setLiveClaim((prev) => (prev ? { ...prev, ...p } : prev));
      return;
    }
    const base = getStoredClaims().find((c) => c.id === liveClaim.id) ?? liveClaim;
    const next = { ...base, ...p };
    saveClaim(next);
    setLiveClaim(next);
  };

  const runStep = (id: "eligibility" | "preauth" | "submit") => {
    if (!liveClaim) return;
    setStepBusy(true);
    // The real integration is a network call; the prototype pretends it takes a moment.
    setTimeout(() => {
      const r = runClaimAction(liveClaim.id, id);
      setStepBusy(false);
      if (r.ok === true) { setLiveClaim(r.claim); toast.success(`Done. ${r.cost} credits used, ${r.balance} left.`); }
      else toast.error((r as { error: string }).error);
    }, 700);
  };

  const linkAppointment = (id: string) => {
    const a = appointmentService.getAppointments().find((x) => String(x.id) === id);
    if (!a || !liveClaim) return;
    const base = effectiveCreateMode ? liveClaim : (getStoredClaims().find((c) => c.id === liveClaim.id) ?? liveClaim);
    const next = applyAppointment(base, a);
    if (!effectiveCreateMode) saveClaim(next);
    setLiveClaim(next);
  };
  const clientInvoices = useMemo(
    () => invoices.filter((i) => liveClaim?.patientId && String(i.clientId) === String(liveClaim.patientId)),
    [invoices, liveClaim?.patientId],
  );
  const clientAppointments = useMemo(
    () => (liveClaim ? appointmentService.getAppointments().filter((a) => (a.clientId && a.clientId === liveClaim.patientId) || (!!liveClaim.patientName && a.clientName === liveClaim.patientName)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [liveClaim?.patientId, liveClaim?.patientName],
  );

  // Field Values state
  const [fieldValues, setFieldValues] = useState<Record<string, any>>({});

  // Only fields an admin added keep their value here. Every claim form field is saved on the claim itself.
  useEffect(() => {
    if (!liveClaim || isCreateMode) { setFieldValues({}); return; }
    try {
      const customSaved = localStorage.getItem(`mantra_claim_fieldvalues_${liveClaim.id}`);
      setFieldValues(customSaved ? JSON.parse(customSaved) : {});
    } catch { setFieldValues({}); }
  }, [liveClaim?.id, isCreateMode]);

  const handleFieldValueChange = (key: string, value: any) => {
    if (!liveClaim) return;
    // The links and the policy choose other records, so they fill more than one thing
    if (key === "claim_client") { pickClient(value); return; }
    if (key === "claim_appointment") { value ? linkAppointment(String(value)) : unlinkAppointment(); return; }
    if (key === "claim_policy") { pickPolicy(value); return; }
    const patch = claimPatchFromField(liveClaim, key, value);
    if (patch) { patchClaim(patch); return; }
    // A field an admin added: its value is kept beside the claim
    setFieldValues((prev) => {
      const next = { ...prev, [key]: value };
      if (!isCreateMode && liveClaim?.id) {
        try { localStorage.setItem(`mantra_claim_fieldvalues_${liveClaim.id}`, JSON.stringify(next)); } catch { }
      }
      return next;
    });
  };


  const executeStageSelect = (targetStage: Stage) => {
    if (!liveClaim) return;

    try {
      let updated = moveClaimToStage(liveClaim.id, targetStage.id, targetStage.name, targetStage.systemCategory);
      if (updated) {
        // Reaching a "sent" stage stamps the packet and keeps a copy of what was sent
        const region = claimRegion(updated);
        const moment = claimMoment(insuranceProcess, targetStage.id, region);
        const packets = momentsFor(insuranceProcess, currentClaimStage?.id, targetStage.id, region).filter((m) => m === "PREAUTH" || m === "SUBMIT" || m === "FINAL");
        for (const m of packets.length ? packets : moment ? [moment] : []) updated = markSent(updated, m);
        if (updated !== undefined) { saveClaim(updated); setLiveClaim(updated); }
        // Paid with no insurance payment yet: open Record payment instead of asking for amount, UTR and date
        if (targetStage.systemCategory === "paid" && getClaimPayments(updated.id).length === 0) {
          setActiveTab("payments");
          setRecordPaymentSignal((n) => n + 1);
        }
      }

      const primaryId = liveClaim.patientId || effectiveClientId;
      appendActivity({
        clientId: primaryId,
        claimId: liveClaim.id,
        appointmentId: liveClaim.appointmentId ? String(liveClaim.appointmentId) : undefined,
        processId: insuranceProcess.id,
        processName: insuranceProcess.name,
        type: "stage_update" as any,
        refId: liveClaim.id,
        fromStage: currentClaimStage?.name || "Draft & Intake",
        toStage: targetStage.name,
        status: "completed",
        createdBy: "user",
        details: {
          primary: `Claim stage updated to "${targetStage.name}"`,
          secondary: `Moved from ${currentClaimStage?.name || "Draft & Intake"}`,
        },
      });

      toast.success(`Claim moved to "${targetStage.name}"`);
    } catch (e) {
      console.warn("[ClaimDetailDrawer] Failed to move stage:", e);
    }
  };

  // Stage Progression Handler with Required Fields Validation
  const handleStageSelect = (targetStage: Stage) => {
    if (!liveClaim || targetStage.id === currentClaimStage?.id) return;
    if (mantraManaged) {
      toast.info("Mantra moves this claim.");
      return;
    }

    const region = claimRegion(liveClaim);
    const moments = momentsFor(insuranceProcess, currentClaimStage?.id, targetStage.id, region);
    const items = missingForMoments(liveClaim, moments);
    // Fields an admin added and made required still use the stage names they were given
    const custom = getMissingRequiredProcessFields({
      module: "claim",
      currentStageName: targetStage.fullName || targetStage.name,
      allFields: getAllFields("claim").filter((f) => f.source !== "system"),
      fieldValues,
    });
    const onlyBill = items.length > 0 && custom.length === 0 && items.every((i) => i.bill);
    if (onlyBill) {
      toast.error("Generate final bill first");
      return;
    }
    if (items.length + custom.length > 0) {
      setRequiredFieldsModalState({ isOpen: true, targetStage, missingFields: [...items, ...custom], items });
      return;
    }

    executeStageSelect(targetStage);
  };

  // Activity logs subscription
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);
  useEffect(() => {
    if (!liveClaim) return;

    const candidateIds = [
      liveClaim.patientId,
      liveClaim.id,
      liveClaim.claimNumber,
      effectiveClientId,
    ].filter(Boolean) as string[];

    const load = () => {
      if (effectiveCreateMode) {
        setActivities([]);
        return;
      }

      // The patient id is shared by all of a patient's claims, so keep only this claim's own entries
      const mine = (l: any[]) => l.filter((x) => !x.claimId || x.claimId === liveClaim.id);
      let list: any[] = mine(getActivity(candidateIds, undefined, {
        claimId: liveClaim.id,
        appointmentId: liveClaim.appointmentId ? String(liveClaim.appointmentId) : undefined,
      }) as any[]);

      // If empty, populate baseline clinical and submission logs
      if (list.length === 0) {
        const baseTime = liveClaim.createdAt ? new Date(liveClaim.createdAt).getTime() : Date.now() - 3600000;

        // 1. Claim Created
        appendActivity({
          clientId: liveClaim.patientId || effectiveClientId,
          claimId: liveClaim.id,
          processId: insuranceProcess.id,
          processName: insuranceProcess.name,
          type: "status_change" as any,
          refId: liveClaim.id,
          status: "completed",
          createdBy: "user",
          timestamp: new Date(baseTime).toISOString(),
          details: {
            primary: `Claim ${liveClaim.claimNumber} prepared for ${liveClaim.patientName}`,
            secondary: `Payer: ${liveClaim.payer?.name} · Total Billed: ${claimMoney(liveClaim, liveClaim.totalCharge || 0)}`,
          },
        });

        // 3. Stage Updated
        const activeStageName = currentClaimStage?.name || liveClaim.statusLabel || "Draft & Intake";
        appendActivity({
          clientId: liveClaim.patientId || effectiveClientId,
          claimId: liveClaim.id,
          processId: insuranceProcess.id,
          processName: insuranceProcess.name,
          type: "stage_update" as any,
          refId: liveClaim.id,
          fromStage: "Draft & Intake",
          toStage: activeStageName,
          status: "completed",
          createdBy: "system",
          timestamp: new Date(baseTime + 360000).toISOString(),
          details: {
            primary: `Claim stage updated to "${activeStageName}"`,
            secondary: `Current lifecycle: ${liveClaim.status}`,
          },
        });

        list = mine(getActivity(candidateIds, undefined, {
          claimId: liveClaim.id,
          appointmentId: liveClaim.appointmentId ? String(liveClaim.appointmentId) : undefined,
        }) as any[]);
      }

      setActivities(list as any);
    };

    load();
    const unsub = subscribeToActivity(candidateIds, load, {
      claimId: liveClaim.id,
      appointmentId: liveClaim.appointmentId ? String(liveClaim.appointmentId) : undefined,
    });
    return unsub;
  }, [liveClaim?.id, liveClaim?.status, liveClaim?.currentStageId, effectiveClientId, insuranceProcess.name, currentClaimStage?.name, effectiveCreateMode]);

  const [elgDrawerOpen, setElgDrawerOpen] = useState<{ logId?: string } | null>(null);
  const [claimDocsCount, setClaimDocsCount] = useState(0);
  useEffect(() => {
    const refreshDocsCount = () => {
      if (!liveClaim?.id) { setClaimDocsCount(0); return; }
      const all = getStoredClientDocuments();
      setClaimDocsCount(all.filter((d) => (d as any).claimId === liveClaim.id).length);
    };
    refreshDocsCount();
    window.addEventListener(CLIENT_DOCUMENTS_EVENT, refreshDocsCount);
    return () => window.removeEventListener(CLIENT_DOCUMENTS_EVENT, refreshDocsCount);
  }, [liveClaim?.id]);

  if (!isOpen || !liveClaim) return null;

  const handleCopyClaimId = () => {
    navigator.clipboard?.writeText(liveClaim.claimNumber);
    setCopiedId(true);
    toast.success("Claim ID copied to clipboard");
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleSaveClaim = (mode: "draft" | "create" = "create") => {
    if (!liveClaim) return;
    if (!liveClaim.patientName?.trim()) {
      toast.error("Please select or enter a client");
      return;
    }

    const targetStage = mode === "draft" ? claimStages[0] : (claimStages[1] || claimStages[0]);
    const missing = [
      ...(!liveClaim.insuranceId && !liveClaim.payer?.name ? [{ label: "Policy" }] : []),
    ];
    if (missing.length > 0) {
      toast.error(`Missing required fields: ${missing.map((m) => m.label).join(", ")}`);
      return;
    }

    const totalCharge =
      liveClaim.lines && liveClaim.lines.length > 0
        ? liveClaim.lines.reduce((s, l) => s + (Number(l.chargeAmount) || 0) * (Number(l.units) || 1), 0)
        : liveClaim.totalCharge || 0;

    const firstStage = claimStages[0];
    let saved: Claim = {
      ...liveClaim,
      id: liveClaim.id || `clm-${Date.now()}`,
      claimNumber: liveClaim.claimNumber || generateClaimNumber(),
      totalCharge,
      status: mode === "draft" ? "Draft" : "Ready to Submit",
      statusLabel: firstStage?.name || "Draft",
      currentStageId: firstStage?.id,
      createdAt: liveClaim.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (mode === "create" && isMantraWorkflow(insuranceProcess)) {
      saved = raiseClaim(saved);
    } else {
      saveClaim(saved);
    }

    // Auto-generate the claim form document matching the workflow (just like Invoices auto-generates invoice PDFs)
    try {
      generateClaimForm(defaultFormKindForClaim(saved, insuranceProcess.name), saved);
    } catch {
      // ignore PDF generation errors
    }

    if (saved.invoiceId) {
      const inv = invoices.find((i) => i.id === saved.invoiceId);
      if (inv) {
        updateInvoice(inv.id, {
          billingType: "insurance",
          claimIds: Array.from(new Set([...(inv.claimIds || []), saved.id])),
        });
      }
    }

    appendActivity({
      clientId: saved.patientId || saved.id,
      claimId: saved.id,
      processId: insuranceProcess.id,
      processName: insuranceProcess.name,
      type: "status_change" as any,
      refId: saved.id,
      status: "completed",
      createdBy: "user",
      timestamp: new Date().toISOString(),
      details: {
        primary: `Claim ${saved.claimNumber} ${mode === "draft" ? "saved as draft" : "created"} for ${saved.patientName}`,
        secondary: `Status: ${saved.status} · Billed: ${claimMoney(saved, saved.totalCharge)}`,
      },
    });

    setSavedClaimId(saved.id);
    setLiveClaim(saved);
    toast.success(mode === "draft" ? `Draft claim ${saved.claimNumber} saved` : `Claim ${saved.claimNumber} created!`);
    if (onClaimCreated) {
      onClaimCreated(saved, false);
    }
  };

  const handleSaveExistingChanges = () => {
    if (!liveClaim) return;
    const updated: Claim = { ...liveClaim, updatedAt: new Date().toISOString() };
    saveClaim(updated);
    setLiveClaim(updated);
    toast.success("Claim changes saved ✓");
  };

  const handleSubmitClearinghouse = async () => {
    setIsSubmitting(true);
    try {
      const updated = await submitClaimElectronically(liveClaim.id);
      setLiveClaim(updated);
      toast.success("Electronic 837P Claim successfully transmitted to Clearinghouse!");
    } catch (err: any) {
      toast.error(err.message || "Clearinghouse transmission failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const stageCat = currentClaimStage?.systemCategory;
  const stageIsLost = currentClaimStage?.stageCategory === "lost";
  const moveToCategory = (category: string) => {
    const st = claimStages.find((x) => x.systemCategory === category);
    if (!st) return false;
    executeStageSelect(st);
    return true;
  };
  const selfManaged = !mantraManaged && !liveClaim.raisedAt;
  const readiness = claimReadiness(liveClaim);
  const footerAction = selfManaged && !effectiveCreateMode
    ? footerActionFor(liveClaim, currentClaimStage?.id, {
      signedMissing: !liveClaim.signedPreauth, allowed: claimAccess.canSpendCredits,
      enabled: isActionEnabled, low: (n) => credits < n,
    })
    : null;
  const downloadForm = () => (liveClaim.region === "IN" ? exportIndiaClaimPdf(liveClaim) : exportCms1500Pdf(liveClaim));
  const mailForm = () => {
    const subject = encodeURIComponent(`Claim ${liveClaim.claimNumber} · ${liveClaim.patientName}`);
    window.location.href = `mailto:?subject=${subject}`;
    toast.info("Attach the downloaded file");
  };
  const docCount = claimDocsCount || liveClaim.claimDocuments?.length || 0;
  const lockAll = !effectiveCreateMode && mantraManaged;
  const model = buildFormModel(liveClaim, (src) => { if (src === "contact" && effectiveClientId) window.open(`/clients/${effectiveClientId}`, "_blank"); });
  const rank = (id: string) => { const i = sectionOrder.indexOf(id); return i < 0 ? 999 : i; };
  const sent = !!model.vis["@sent"];
  const shownSections = registrySections
    .filter((sec) => isVisibleWhen(sec.visibleWhen, model.vis))
    .map((sec) => {
      const spec = CLAIM_SPEC.find((x) => x.id === sec.id);
      return {
        ...sec,
        gridColumns: Math.min(spec?.cols || 1, isActivityCollapsed ? 5 : 2),
        showAsDropdown: spec?.collapsed === true || (spec?.collapsed === "afterSend" && sent),
        fieldKeys: sec.fieldKeys,
      };
    });
  const overviewReadOnly = lockAll ? shownSections.flatMap((x) => x.fieldKeys) : [...model.readOnlyKeys, ...(effectiveCreateMode ? [] : ["claim_client", "claim_number"])];

  // Choices that come from data. The fields themselves, their labels and types come from the registry.
  const options = (() => {
    const opt = (value: string, label: string, i: number) => ({ id: i + 1, label, value });
    const encProc = getEncounterProcess();
    const stageName = (e: any) => encProc.stages.find((x) => x.id === e.stageId)?.name || "";
    const encs = new Map<string, any>();
    const pool = liveClaim.appointmentId
      ? encountersOfAppointment(String(liveClaim.appointmentId))
      : getEncountersForClient(String(liveClaim.clientId || liveClaim.patientId || "")).filter((e) => !e.appointmentId);
    pool.forEach((e) => encs.set(e.id, e));
    (liveClaim.encounterIds || []).forEach((id) => { if (!encs.has(id)) { const e = getEncounter(id); if (e) encs.set(id, e); } });
    const policies = policyChoices(liveClaim);
    const polLabel = (p: any) => `${p.insurerName} · ${p.memberId || p.policyNo || "no ID"}`;
    const withCurrent = (list: Array<{ id: number; label: string; value: string }>, value?: string, label?: string) =>
      value && !list.some((o) => o.value === value) ? [...list, opt(value, label || value, list.length)] : list;
    const out: Record<string, Array<{ id: number; label: string; value: string }>> = {
      claim_client: withCurrent(clients.map((c, i) => opt(String(c.id), `${c.name}${c.phone ? ` · ${c.phone}` : ""}`, i)), String(liveClaim.clientId || liveClaim.patientId || ""), liveClaim.patientName),
      claim_appointment: withCurrent([...clientAppointments].sort((a: any, b: any) => String(b.date).localeCompare(String(a.date))).map((a, i) => opt(String(a.id), `${a.title || a.serviceName || "Visit"} · ${a.date}`, i)), liveClaim.appointmentId ? String(liveClaim.appointmentId) : "", liveClaim.appointmentTitle),
      claim_encounters: Array.from(encs.values()).map((e, i) => opt(e.id, `${e.id} · ${e.type} · ${e.providerName}${stageName(e) ? ` · ${stageName(e)}` : ""}`, i)),
      claim_policy: withCurrent(policies.map((p, i) => opt(p.id, polLabel(p), i)), liveClaim.insuranceId),
      secondary_policy: policies.filter((p) => p.id !== liveClaim.insuranceId).map((p, i) => opt(p.id, polLabel(p), i)),
      closure_reason: CLOSURE_REASONS.map((r: any, i: number) => (typeof r === "string" ? opt(r, r, i) : opt(r.value, r.label, i))),
      "diagnoses.dx_pointers": [],
      "service_lines.dx_pointers": (liveClaim.diagnosisCodes || []).map((d, i) => opt(d.pointer, `${d.pointer} · ${d.code}`, i)),
      "line_extras.line_no": (liveClaim.lines || []).map((l, i) => opt(l.id, `${i + 1} · ${l.description || l.cptCode || "Line"}`, i)),
    };
    return out;
  })();
  const applyReusableAuth = (auth: PriorAuth) => {
    if (!liveClaim) return;
    const approvedServices = auth.codes.map((c, i) => ({
      id: `pa-svc-${i}`,
      code: c.code,
      units: c.units,
    }));
    const nextExtra = {
      ...(liveClaim.extra || {}),
      us_preauth_decision: "approved",
      us_preauth_approved_services: approvedServices,
      us_preauth_valid_from: auth.validFrom,
      us_preauth_valid_to: auth.validTo,
    };
    const st = claimStages.find((s) => s.id === "ins-preauth-approved") || claimStages.find((s) => s.systemCategory === "preauth_approved");
    const next: Claim = {
      ...liveClaim,
      priorAuthNumber: auth.authNumber,
      usedAuthId: auth.id,
      preauthNeeded: true,
      extra: nextExtra,
      ...(st ? { currentStageId: st.id, statusLabel: st.name, status: statusForStage(st, liveClaim.status, st.name) } : {}),
      updatedAt: new Date().toISOString(),
    };
    if (!effectiveCreateMode) saveClaim(next);
    setLiveClaim(next);
    toast.success(`Applied authorization ${auth.authNumber}`);
  };

  const handleUsAction = (
    kind: "save" | "send_preauth" | "record_decision" | "submit" | "mark_rejected" | "correct_resubmit"
  ) => {
    if (!liveClaim) return;
    const now = new Date().toISOString();
    const extra = liveClaim.extra || {};

    if (kind === "save") {
      if (effectiveCreateMode) {
        handleSaveClaim("draft");
        return;
      }
      saveClaim({ ...liveClaim, updatedAt: now });
      toast.success("Claim saved");
      return;
    }

    if (kind === "send_preauth") {
      const missing: string[] = [];
      if (!liveClaim.patientName) missing.push("Patient name");
      if (!liveClaim.patientDob) missing.push("Patient date of birth");
      if (!liveClaim.patientGender) missing.push("Patient sex");
      if (!liveClaim.patientAddress) missing.push("Patient address");
      if (!liveClaim.payer?.name) missing.push("Insurer");
      if (!liveClaim.insuredId) missing.push("Member ID");
      if (!liveClaim.billingProviderNpi) missing.push("Billing NPI");
      if (!liveClaim.renderingProviderName) missing.push("Treating doctor");
      if (!liveClaim.renderingProviderNpi) missing.push("Doctor NPI");
      if (!Array.isArray(extra.us_preauth_diagnoses) || extra.us_preauth_diagnoses.length === 0) {
        missing.push("Planned diagnoses");
      }
      if (!Array.isArray(extra.us_preauth_services) || extra.us_preauth_services.length === 0) {
        missing.push("Planned services");
      }
      if (!extra.us_preauth_from) missing.push("Requested from");
      if (!extra.us_preauth_reason) missing.push("Clinical reason");
      if (missing.length > 0) {
        toast.error(`Missing required fields: ${missing.slice(0, 4).join(", ")}${missing.length > 4 ? "..." : ""}`);
        return;
      }
      const st = claimStages.find((s) => s.id === "ins-prior-auth") || claimStages.find((s) => s.systemCategory === "preauth");
      const histEntry = {
        id: `pa-hist-${Date.now()}`,
        sentAt: now,
        sentBy: "Staff",
        requestType: String(extra.us_preauth_request_type || "new"),
      };
      const next: Claim = {
        ...liveClaim,
        extra: { ...extra, us_preauth_sent_at: now },
        preauthHistory: [histEntry, ...(liveClaim.preauthHistory || [])],
        ...(st ? { currentStageId: st.id, statusLabel: st.name, status: statusForStage(st, liveClaim.status, st.name) } : {}),
        updatedAt: now,
      };
      saveClaim(next);
      setLiveClaim(next);
      toast.success("Pre-auth sent");
      return;
    }

    if (kind === "record_decision") {
      const dec = String(extra.us_preauth_decision || "");
      if (!dec) { toast.error("Select a decision"); return; }
      if ((dec === "approved" || dec === "partially_approved") && !liveClaim.priorAuthNumber) {
        toast.error("Authorization number is required");
        return;
      }
      if ((dec === "partially_approved" || dec === "rejected") && !extra.us_preauth_decision_reason) {
        toast.error("Reason is required");
        return;
      }
      const targetId = dec === "rejected" ? "ins-preauth-rejected" : "ins-preauth-approved";
      const st = claimStages.find((s) => s.id === targetId);
      let usedAuthId = liveClaim.usedAuthId;
      if (dec === "approved" || dec === "partially_approved") {
        const rawSvcs = Array.isArray(extra.us_preauth_approved_services) && extra.us_preauth_approved_services.length > 0
          ? extra.us_preauth_approved_services
          : Array.isArray(extra.us_preauth_services)
            ? extra.us_preauth_services
            : [];
        const codes = rawSvcs.map((r: any) => ({
          code: String(r.code || "").trim().toUpperCase(),
          units: Math.max(1, Number(r.units) || 1),
        })).filter((c: any) => c.code);
        const totalUnits = codes.reduce((s: number, c: any) => s + c.units, 0) || 1;
        const paId = usedAuthId || newPriorAuthId();
        savePriorAuth({
          id: paId,
          authNumber: liveClaim.priorAuthNumber!,
          patientId: String(liveClaim.clientId || liveClaim.patientId),
          payerId: liveClaim.payer?.id || liveClaim.insuranceId || "",
          payerName: liveClaim.payer?.name || "",
          codes,
          totalUnits,
          usedUnits: 0,
          validFrom: String(extra.us_preauth_valid_from || liveClaim.serviceDate || now.slice(0, 10)),
          validTo: String(extra.us_preauth_valid_to || ""),
          createdAt: now,
        });
        usedAuthId = paId;
      }
      const hist = [...(liveClaim.preauthHistory || [])];
      if (hist.length > 0) {
        hist[0] = {
          ...hist[0],
          result: dec,
          reason: extra.us_preauth_decision_reason ? String(extra.us_preauth_decision_reason) : undefined,
          decisionDate: String(extra.us_preauth_decision_date || now.slice(0, 10)),
        };
      }
      const next: Claim = {
        ...liveClaim,
        usedAuthId,
        preauthHistory: hist,
        ...(st ? { currentStageId: st.id, statusLabel: st.name, status: statusForStage(st, liveClaim.status, st.name) } : {}),
        updatedAt: now,
      };
      saveClaim(next);
      setLiveClaim(next);
      toast.success(dec === "rejected" ? "Pre-auth marked rejected" : "Pre-auth decision saved");
      return;
    }

    if (kind === "submit" || kind === "correct_resubmit") {
      const missing: string[] = [];
      if (!liveClaim.patientName) missing.push("Patient name");
      if (!liveClaim.patientDob) missing.push("Date of birth");
      if (!liveClaim.insuredId) missing.push("Member ID");
      if (!liveClaim.serviceDate) missing.push("Service date");
      if (!liveClaim.placeOfService) missing.push("Place of service");
      if (!liveClaim.diagnosisCodes || liveClaim.diagnosisCodes.length === 0) missing.push("Diagnoses");
      if (!liveClaim.lines || liveClaim.lines.length === 0) missing.push("Charges");
      if (liveClaim.preauthNeeded && !liveClaim.priorAuthNumber) missing.push("Authorization number");
      if (missing.length > 0) {
        toast.error(`Missing required fields: ${missing.slice(0, 4).join(", ")}${missing.length > 4 ? "..." : ""}`);
        return;
      }
      const isCorrected = kind === "correct_resubmit" && Boolean(liveClaim.insurerClaimNo);
      const nextExtra = isCorrected
        ? { ...extra, claim_frequency: "7", original_claim_ref: liveClaim.insurerClaimNo }
        : { ...extra, claim_frequency: extra.claim_frequency || "1" };
      if (liveClaim.usedAuthId) {
        const totalLineUnits = (liveClaim.lines || []).reduce((s, l) => s + Math.max(1, Number(l.units) || 1), 0) || 1;
        consumeAuthUnits(liveClaim.usedAuthId, liveClaim.id, totalLineUnits);
      }
      const invoiceId = ensureInvoiceOnClaimSubmit(liveClaim);
      const st = claimStages.find((s) => s.id === "ins-3") || claimStages.find((s) => s.systemCategory === "submitted");
      const subEntry = {
        id: `sub-${Date.now()}`,
        date: now,
        type: (isCorrected ? "corrected" : "original") as "original" | "corrected",
        payerClaimNumber: liveClaim.insurerClaimNo,
        result: "Submitted",
      };
      const next: Claim = {
        ...liveClaim,
        invoiceId: invoiceId || liveClaim.invoiceId,
        submittedAt: liveClaim.submittedAt || now,
        extra: nextExtra,
        submissionHistory: [subEntry, ...(liveClaim.submissionHistory || [])],
        ...(st ? { currentStageId: st.id, statusLabel: st.name, status: statusForStage(st, liveClaim.status, st.name) } : {}),
        updatedAt: now,
      };
      saveClaim(next);
      setLiveClaim(next);
      toast.success(isCorrected ? "Corrected claim resubmitted" : "Claim submitted");
      return;
    }

    if (kind === "mark_rejected") {
      if (liveClaim.usedAuthId) {
        releaseAuthUnits(liveClaim.usedAuthId, liveClaim.id);
      }
      const st = claimStages.find((s) => s.id === "ins-6") || claimStages.find((s) => s.systemCategory === "failed");
      const subEntry = {
        id: `sub-${Date.now()}`,
        date: now,
        type: "original" as const,
        payerClaimNumber: liveClaim.insurerClaimNo,
        result: "Rejected",
      };
      const next: Claim = {
        ...liveClaim,
        submissionHistory: [subEntry, ...(liveClaim.submissionHistory || [])],
        ...(st ? { currentStageId: st.id, statusLabel: st.name, status: statusForStage(st, liveClaim.status, st.name) } : {}),
        updatedAt: now,
      };
      saveClaim(next);
      setLiveClaim(next);
      toast.success("Claim marked rejected");
    }
  };

  // The two actions that are not fields: Verify eligibility, and Generate final bill
  const renderSectionFooter = (section: OverviewSection): React.ReactNode => {
    if (section.id === "sec-clm-preauth-us" && liveClaim.region !== "IN") {
      const codes = (liveClaim.lines || []).map((l) => l.cptCode).filter(Boolean);
      const matches = findMatchingAuths(
        liveClaim.clientId || liveClaim.patientId,
        liveClaim.payer?.id || liveClaim.insuranceId,
        codes,
        liveClaim.serviceDate
      );
      if (matches.length === 0) return null;
      return (
        <div className="space-y-2">
          <span className="text-[11px] font-semibold text-fg-secondary block">
            Use existing authorization
          </span>
          <div className="flex flex-wrap gap-2">
            {matches.map((pa) => {
              const left = Math.max(0, pa.totalUnits - pa.usedUnits);
              return (
                <button
                  key={pa.id}
                  type="button"
                  onClick={() => applyReusableAuth(pa)}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface-subtle hover:bg-surface-muted px-3 py-1.5 text-xs font-medium text-fg cursor-pointer"
                >
                  <span className="font-mono font-semibold">{pa.authNumber}</span>
                  <span className="text-fg-muted">
                    {left} of {pa.totalUnits} visits left
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }
    if (section.id === "sec-clm-insurance") {
      if (effectiveCreateMode || mantraManaged || liveClaim.raisedAt) return null;
      return (
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setElgDrawerOpen({})}
            data-testid="verify-eligibility-claim"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Verify eligibility
          </button>
        </div>
      );
    }
    if (section.id === "sec-clm-discharge" && !liveClaim.invoiceId && !mantraManaged && !isLocked(liveClaim, "final_sent_at")) {
      return (
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-fg-subtle">No final bill yet</span>
          <button type="button" data-testid="generate-final-bill" onClick={() => {
            const r = generateFinalBill(liveClaim.id);
            if (r.ok === true) { setLiveClaim(getStoredClaims().find((c) => c.id === liveClaim.id) || liveClaim); toast.success(r.value.created ? "Final bill made" : "Final bill linked"); }
            else toast.error((r as { error: string }).error);
          }} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle cursor-pointer">Generate final bill</button>
        </div>
      );
    }
    return null;
  };
  const bindCtxValue = { visibility: model.vis, bind: model.bind, options, maxColumns: isActivityCollapsed ? 4 : 2 };

  const pickClient = (cid: string) => {
    const c = clients.find((x) => String(x.id) === String(cid));
    if (!c) return;
    patchClaim({
      patientId: c.id, clientId: c.id, patientName: c.name, patientPhone: c.phone || "",
      appointmentId: undefined, appointmentTitle: undefined, invoiceId: undefined, invoiceNumber: undefined, encounterIds: undefined,
      insuranceId: undefined, secondaryInsuranceId: undefined,
    });
    // Choose the patient's primary payer by default
    const pol = policyChoices({ ...liveClaim, clientId: c.id, patientId: c.id } as Claim)[0];
    if (pol) setTimeout(() => pickPolicy(pol.id, c.id), 0);
  };
  const pickPolicy = (policyId: string, clientId?: string) => {
    const pol = policyChoices({ ...liveClaim, clientId: clientId || liveClaim.clientId, patientId: clientId || liveClaim.patientId } as Claim).find((p) => p.id === policyId);
    if (!pol) { patchClaim({ insuranceId: undefined }); return; }
    const payer = [...INDIA_PAYERS, ...POPULAR_PAYERS].find((x) => x.id === pol.insurerId);
    const org = getOrgPayers().find((x) => x.id === pol.insurerId || x.name === pol.insurerName);
    patchClaim({
      insuranceId: pol.id,
      payer: payer || (org as any) || { id: pol.insurerId, name: pol.insurerName, payerId: pol.payerId || pol.insurerId, type: "Private" as const },
      insuredId: pol.memberId || pol.policyNo, tpaName: pol.tpaName, groupNumber: pol.groupNo,
      ...(org?.region === "IN" || org?.region === "US" ? { region: org.region } : {}),
    });
  };
  const unlinkAppointment = () => patchClaim({ appointmentId: undefined, appointmentTitle: undefined, encounterIds: undefined });
  const changeWorkflow = (wfId: string) => {
    const wf = getClaimWorkflows().find((w) => w.id === wfId);
    if (!wf || wf.id === liveClaim.workflowId) return;
    const wfLower = wf.name.toLowerCase();
    const nextFormType =
      wfLower.includes("ub-04") || wfLower.includes("ub04") || wfLower.includes("institutional")
        ? ("Institutional" as const)
        : wfLower.includes("ada") || wfLower.includes("dental")
          ? ("Dental" as const)
          : ("Professional" as const);
    const first = wf.stages[0];
    if (effectiveCreateMode) { patchClaim({ workflowId: wf.id, formType: nextFormType }); return; }
    const base = getStoredClaims().find((c) => c.id === liveClaim.id) ?? liveClaim;
    const next: Claim = { ...base, workflowId: wf.id, formType: nextFormType, currentStageId: first?.id, statusLabel: first?.name || base.statusLabel, status: statusForStage(first, base.status, first?.name || base.statusLabel), updatedAt: new Date().toISOString() };
    saveClaim(next);
    setLiveClaim(next);
    toast.success(`Workflow changed to ${wf.name}`);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end bg-scrim/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        data-drawer-panel className="w-full bg-surface h-full shadow-2xl flex flex-col border-l border-line/80 overflow-visible animate-in slide-in-from-right duration-300 relative"
        style={{
          width: "68vw",
          minWidth: "780px",
          maxWidth: "1150px",
        }}
      >
        {/* Floating Outside-Left Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 -left-10 w-10 h-10 rounded-l-full bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis shadow-lg flex items-center justify-center transition-colors cursor-pointer z-50"
          title="Close (Esc)"
          aria-label="Close drawer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* ── Pearl-White Top Header ── */}
        <div className="flex-shrink-0 bg-surface-subtle-alt px-7 pt-5 pb-3 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1
              className="text-[17px] font-bold text-fg tracking-tight truncate leading-snug"
              style={{ fontFamily: "Outfit, sans-serif" }}
              data-testid="claim-title"
            >
              {effectiveCreateMode && !liveClaim.patientId && !liveClaim.patientName ? "New claim" : titleOf(liveClaim)}
            </h1>
            <p className="text-xs text-fg-subtle mt-0.5 truncate" style={{ fontFamily: "Outfit, sans-serif" }} data-testid="claim-subtitle">
              {effectiveCreateMode && !pickedInsurance ? `#${liveClaim.claimNumber.replace(/^#/, "")}` : claimSubtitle(liveClaim)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">Workflow</span>
            <PremiumSelect
              size="sm"
              ariaLabel="Claim workflow"
              value={insuranceProcess.id}
              options={getClaimWorkflows().map((w) => ({ value: w.id, label: w.name }))}
              disabled={!!liveClaim.raisedAt}
              className="!w-auto min-w-[200px]"
              onChange={changeWorkflow}
            />
          </div>
        </div>

        {/* ── Stage Progression Ribbon (Interactive Chevron) ── */}
        <div className="flex-shrink-0 bg-surface-subtle-alt px-7 py-2">
          <ChevronStageRibbon
            stages={claimStages}
            activeStageId={effectiveCreateMode ? claimStages[0]?.id : currentClaimStage.id}
            activeStageName={effectiveCreateMode ? claimStages[0]?.name : currentClaimStage.name}
            onStageClick={(stg) => {
              if (effectiveCreateMode) return;
              const matched = claimStages.find(
                (s) => String(s.id) === String(stg.id) || s.name.toLowerCase() === stg.name.toLowerCase()
              );
              if (matched) handleStageSelect(matched);
            }}
          />
        </div>

        {/* ── Clean SaaS Navigation Tabs Bar ── */}
        <div className="flex-shrink-0 bg-surface-subtle-alt border-b border-line-subtle px-7 flex items-center justify-between">
          <div className="flex items-center gap-7">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`py-3 text-[13px] relative transition-colors cursor-pointer ${activeTab === "overview"
                ? "text-brand-fg font-semibold"
                : "text-fg-subtle hover:text-fg-secondary font-medium"
                }`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Overview
              {activeTab === "overview" && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("payments")}
              data-testid="tab-payments"
              className={`py-3 text-[13px] relative transition-colors cursor-pointer ${activeTab === "payments"
                ? "text-brand-fg font-semibold"
                : "text-fg-subtle hover:text-fg-secondary font-medium"
                }`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Payments{!effectiveCreateMode && ` (${payments.length})`}
              {activeTab === "payments" && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("documents")}
              className={`py-3 text-[13px] relative transition-colors cursor-pointer ${activeTab === "documents"
                ? "text-brand-fg font-semibold"
                : "text-fg-subtle hover:text-fg-secondary font-medium"
                }`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Documents{!effectiveCreateMode && ` (${docCount})`}
              {activeTab === "documents" && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />}
            </button>
          </div>

        </div>

        {/* ── Scrollable Body Area ── */}
        <div ref={bodyRef} className="flex-1 overflow-y-auto bg-surface-subtle/50">
          {/* ─────────────────────────────────────────────────────────────
              TAB 1: OVERVIEW (Animated Collapsible Activity Shutter)
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "overview" && (
            <div className="p-6">
              <div className="flex flex-col lg:flex-row gap-6 items-start relative">
                {/* LEFT COLUMN: Draggable Overview Sections & Custom Fields */}
                <motion.div
                  layout
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="flex-1 min-w-0 space-y-5 w-full"
                >
                  {liveClaim.appointmentCancelled && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Appointment cancelled</span>
                    </div>
                  )}
                  {liveClaim.extra?.us_preauth_decision === "partially_approved" && (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
                      Partially approved
                    </div>
                  )}
                  {!effectiveCreateMode && (mantraManaged || liveClaim.raisedAt) && <ClaimTeamPanel claim={liveClaim} stages={claimStages} />}
                  {!effectiveCreateMode && <NextStepCard claim={liveClaim} payments={payments} stage={currentClaimStage} mantra={mantraManaged} />}
                  <FieldBindContext.Provider value={bindCtxValue}>
                    <DraggableOverviewSections
                      visibilityContext={model.vis}
                      mode="claim"
                      customFieldsModule="claim"
                      pipelineStages={claimStages.map((st) => st.name)}
                      sections={shownSections}
                      onSectionsChange={handleSectionsChange}
                      fieldValues={{ ...fieldValues, ...model.values }}
                      onFieldValueChange={handleFieldValueChange}
                      renderSectionFooter={renderSectionFooter}
                      readOnlyKeys={overviewReadOnly}
                      client={{
                        id: effectiveClientId,
                        name: liveClaim.patientName || "",
                        phone: liveClaim.patientPhone || "",
                        email: liveClaim.patientEmail || "",
                      }}
                      columns={2}
                    />
                  </FieldBindContext.Provider>
                </motion.div>

                {/* RIGHT COLUMN: Animated Shutter Activity Section OR Collapsed Trigger Handle */}
                <ActivitySidebarShell
                  isCollapsed={isActivityCollapsed}
                  onCollapsedChange={setIsActivityCollapsed}
                  activities={activities}
                  clientId={effectiveClientId}
                  clientName={liveClaim.patientName || "Client"}
                  clientPhone={liveClaim.patientPhone}
                  claimId={liveClaim.id}
                  processId={insuranceProcess.id}
                  processName="Insurance and Claims"
                  exportFilenamePrefix={liveClaim.patientName || "claim"}
                  motionKeyPrefix="claim"
                  sticky
                >
                  <div className="w-full min-w-[360px] bg-surface rounded-xl border border-line p-5 shadow-xs lg:max-h-[calc(100vh-330px)] overflow-y-auto" data-testid="claim-activity-panel">
                    <ActivityTab
                      activity={activities}
                      clientId={effectiveClientId}
                      clientName={liveClaim.patientName || "Client"}
                      clientPhone={liveClaim.patientPhone}
                      claimId={liveClaim.id}
                      processId={insuranceProcess.id}
                      processName="Insurance and Claims"
                      onCloseParentDrawer={onClose}
                      emptyMessage={effectiveCreateMode ? "No activity logs yet for this new claim. Save the claim to start tracking workflow history." : "No activity logs yet for this claim"}
                    />
                  </div>
                </ActivitySidebarShell>
              </div>
            </div>
          )}

          {activeTab === "payments" && (
            effectiveCreateMode ? (
              <div className="p-6">
                <div className="rounded-xl border border-line bg-surface p-10 text-center text-xs font-medium text-fg-muted">
                  Save the claim to add payments.
                </div>
              </div>
            ) : (
              <ClaimPaymentsTab
                claim={liveClaim}
                payments={payments}
                readOnly={mantraManaged}
                canFetch={selfManaged && claimAccess.canSpendCredits && isActionEnabled("remittance") && credits >= 5}
                onChanged={() => setPayments(getClaimPayments(liveClaim.id))}
                alreadyPaid={stageCat === "paid"}
                openRecordSignal={recordPaymentSignal}
                onMoveToPaid={() => { const st = claimStages.find((x) => x.systemCategory === "paid"); if (st) handleStageSelect(st); }}
              />
            )
          )}

          {/* ─────────────────────────────────────────────────────────────
              TAB 2: DOCUMENTS (Templates, CMS-1500, EOB, Scoped Tab)
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "documents" && (
            <div className="p-6 space-y-6">
              {effectiveCreateMode ? (
                <div className="rounded-xl border border-line bg-surface p-10 text-center text-xs font-medium text-fg-muted">
                  Save the claim to manage documents.
                </div>
              ) : (
                <DocumentsTab
                  client={{
                    id: effectiveClientId || "CL-001",
                    name: liveClaim.patientName || "Patient",
                    email: liveClaim.patientEmail || "",
                    phone: liveClaim.patientPhone || "",
                  }}
                  processName="Claim"
                  title="Claim Documents"
                  entityType="claim"
                  entityId={liveClaim.id}
                  claimData={liveClaim}
                  hideClientDefaultDocs={true}
                />
              )}
            </div>
          )}

        </div>

        {!effectiveCreateMode && liveClaim.region === "IN" && (
          <ClaimFooter
            claim={liveClaim} mantra={!selfManaged} credits={credits} action={footerAction} busy={stepBusy}
            canExport={claimAccess.canExport} onRun={(id) => runStep(id)} onDownload={downloadForm} onMail={mailForm}
          />
        )}
        {!effectiveCreateMode && liveClaim.region !== "IN" && (() => {
          const stId = currentClaimStage?.id || liveClaim.currentStageId || "ins-1";
          const needAuthMissing = Boolean(liveClaim.preauthNeeded && !liveClaim.priorAuthNumber);
          const btnCls = "h-9 px-4 rounded-lg border border-line hover:bg-surface-subtle text-fg-secondary text-xs font-semibold transition-colors cursor-pointer";
          const primCls = "h-9 px-4 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-fg-on-emphasis text-xs font-semibold transition-colors cursor-pointer";
          return (
            <div className="flex-shrink-0 bg-surface border-t border-line px-7 py-3 flex items-center justify-between gap-2.5" data-testid="us-claim-footer">
              <div className="flex items-center gap-2">
                {claimAccess.canExport && (
                  <button type="button" onClick={downloadForm} className={btnCls}>
                    Download CMS-1500
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                {stId === "ins-5" || stId === "ins-cancelled" ? (
                  <button type="button" onClick={onClose} className={btnCls}>Close</button>
                ) : stId === "ins-prior-auth" ? (
                  <>
                    <button type="button" onClick={() => handleUsAction("save")} className={btnCls}>Save</button>
                    <button type="button" onClick={() => handleUsAction("record_decision")} className={primCls}>Record decision</button>
                  </>
                ) : stId === "ins-preauth-approved" ? (
                  <>
                    <button type="button" onClick={() => handleUsAction("save")} className={btnCls}>Save</button>
                    <button type="button" onClick={() => handleUsAction("submit")} className={primCls}>Submit claim</button>
                  </>
                ) : stId === "ins-preauth-rejected" ? (
                  <>
                    <button type="button" onClick={() => handleUsAction("save")} className={btnCls}>Save</button>
                    <button type="button" onClick={() => handleUsAction("send_preauth")} className={primCls}>Fix and resend pre-auth</button>
                  </>
                ) : stId === "ins-3" || stId === "ins-4" ? (
                  <>
                    <button type="button" onClick={() => handleUsAction("save")} className={btnCls}>Save</button>
                    <button type="button" onClick={() => handleUsAction("mark_rejected")} className={btnCls}>Mark rejected</button>
                    <button type="button" onClick={() => setActiveTab("payments")} className={primCls}>Record payment</button>
                  </>
                ) : stId === "ins-6" ? (
                  <>
                    <button type="button" onClick={() => handleUsAction("save")} className={btnCls}>Save</button>
                    <button type="button" onClick={() => handleUsAction("correct_resubmit")} className={primCls}>Correct and resubmit</button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => handleUsAction("save")} className={btnCls}>Save as draft</button>
                    {liveClaim.preauthNeeded && (
                      <button type="button" onClick={() => handleUsAction("send_preauth")} className={btnCls}>Send for pre-auth</button>
                    )}
                    <button
                      type="button"
                      disabled={needAuthMissing}
                      title={needAuthMissing ? "Pre-auth is needed and there is no authorization number" : undefined}
                      onClick={() => handleUsAction("submit")}
                      className={primCls}
                    >
                      Submit claim
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })()}
        {effectiveCreateMode && (
          <div className="flex-shrink-0 bg-surface border-t border-line px-7 py-3 flex items-center justify-end gap-2.5" data-testid="claim-create-footer">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-line hover:bg-surface-subtle text-fg-secondary text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSaveClaim("draft")}
              data-testid="save-draft-claim"
              className="h-9 px-4 rounded-lg border border-line hover:bg-surface-subtle text-fg-secondary text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              Save draft
            </button>
            <button
              type="button"
              onClick={() => handleSaveClaim("create")}
              data-testid="create-claim-submit"
              className="h-9 px-4 rounded-lg bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create claim</span>
            </button>
          </div>
        )}

        {/* Required Fields Modal when stage changes */}
        <RequiredFieldsModal
          isOpen={requiredFieldsModalState.isOpen}
          onClose={() => setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }))}
          clientName={liveClaim?.patientName || "Claim"}
          clientId={effectiveClientId}
          processName="Insurance Process"
          targetStageName={requiredFieldsModalState.targetStage?.name || ""}
          missingFields={requiredFieldsModalState.missingFields}
          allFields={[...getAllFields("claim"), ...virtualFieldsFor(requiredFieldsModalState.items)]}
          initialValues={fieldValues}
          onConfirm={(filledValues) => {
            if (!liveClaim) return;
            // What was typed goes to the same place the drawer saves it, so nothing is asked twice
            const next = applyFilledValues(liveClaim, filledValues, requiredFieldsModalState.items);
            saveClaim(next);
            setLiveClaim(next);
            const customKeys = Object.keys(filledValues).filter((k) => !requiredFieldsModalState.items.some((it) => it.key === k));
            if (customKeys.length) {
              const updated = { ...fieldValues, ...Object.fromEntries(customKeys.map((k) => [k, filledValues[k]])) };
              setFieldValues(updated);
              try { localStorage.setItem(`mantra_claim_fieldvalues_${liveClaim.id}`, JSON.stringify(updated)); } catch { }
            }
            if (requiredFieldsModalState.targetStage) {
              executeStageSelect(requiredFieldsModalState.targetStage);
            }
            setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }));
          }}
        />
        <EligibilityDrawer
          isOpen={!!elgDrawerOpen}
          clientId={liveClaim?.clientId || liveClaim?.patientId}
          clientInsuranceId={liveClaim?.insuranceId}
          claimId={liveClaim?.id}
          serviceDate={liveClaim?.serviceDate}
          providerId={(liveClaim as any)?.providerId}
          logId={elgDrawerOpen?.logId}
          onClose={() => setElgDrawerOpen(null)}
          onSaved={() => {
            if (liveClaim) {
              setLiveClaim(getStoredClaims().find((c) => c.id === liveClaim.id) || liveClaim);
            }
          }}
        />
      </div>
    </div>
  );
}
