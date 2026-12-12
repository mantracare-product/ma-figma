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
import { ChevronStageRibbon } from "../common/ChevronStageRibbon";
import DraggableOverviewSections, { OverviewSection } from "../profile/DraggableOverviewSections";
import ActivityTab, { ActivityLogEntry } from "../activity/ActivityTab";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import ClaimDocumentsTab from "./ClaimDocumentsTab";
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
import { SelectFieldsModal, CreateFieldModal } from "../help/FieldManager";
import { AdminSectionDrawer } from "../../pages/admin/components/AdminSectionDrawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "../ui/dropdown-menu";
import { toast } from "sonner";
import { claimFieldValues, commitFieldValues } from "../../../lib/claimStageRules";
import RequiredFieldsModal from "../deals/RequiredFieldsModal";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../../lib/processFieldValidation";
import { withRaisedStage } from "../../../lib/claimRaise";
import ClaimTeamPanel from "./ClaimTeamPanel";
import ClaimCodingCard from "./ClaimCodingCard";
import { ClaimCard, SegToggle } from "./ClaimUi";
import { CardBody, MoneyStrip, NextStepCard, preauthCount, CARD_TITLES, DEFAULT_ORDER, visibleCards, type CardId, type CardsCtx } from "./ClaimOverviewCards";
import ClaimPaymentsTab from "./ClaimPaymentsTab";
import ClaimFooter, { footerActionFor } from "./ClaimFooter";
import { getClaimPayments } from "../../../lib/claimPayments";
import { applyInvoice, applyAppointment, claimTitle as titleOf, claimSubtitle } from "../../../lib/claimLinking";
import { runClaimAction } from "../../../lib/claimActions";
import { CREDITS_CHANGED_EVENT, getCredits, isActionEnabled } from "../../../lib/claimCredits";
import { useInvoices } from "../../context/InvoiceContext";
import { appointmentService } from "../../../lib/appointmentService";
import type { Payment } from "../../types/invoiceTypes";
import { workflowOfClaim, isMantraWorkflow, defaultWorkflowFor, getClaimWorkflows } from "../../../lib/claimWorkflows";
import { currentRegion, INDIA_PAYERS, POPULAR_PAYERS } from "../../../lib/claimsStore";
import { claimReadiness, raiseClaim } from "../../../lib/claimRaise";
import { useClients } from "../../../lib/clientsStore";
import { getPoliciesForClient } from "../../../lib/clientInsuranceStore";
import { Grid, SelectField } from "./ClaimUi";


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

const DEFAULT_CLAIM_SECTIONS: OverviewSection[] = [
  {
    id: "sec-clm-details",
    title: "Claim Details",
    description: "Claim ID, service date, billed amount, and submission type",
    iconName: "file-text",
    source: "system",
    module: "claim",
    fieldKeys: [
      "claim_number",
      "service_date",
      "billed_amount",
      "claim_type",
      "place_of_service",
    ],
  },
  {
    id: "sec-clm-patient",
    title: "Patient & Policy Information",
    description: "Patient coordinates, insurance payer, and coverage policy",
    iconName: "user",
    source: "system",
    module: "claim",
    fieldKeys: [
      "client_name",
      "client_email",
      "client_phone",
      "patient_dob",
      "payer_name",
      "policy_number",
      "group_number",
    ],
  },
  {
    id: "sec-clm-billing",
    title: "Billing & Diagnosis",
    description: "Diagnosis codes, procedure codes, prior auth, and billing provider",
    iconName: "table",
    source: "system",
    module: "claim",
    fieldKeys: [
      "provider_npi",
      "prior_auth_number",
      "allowed_amount",
      "paid_amount",
    ],
  },
];

/** Fields added from Configure Sections need a section to live in. */
const withExtraSection = (list: OverviewSection[]): OverviewSection[] =>
  list.length > 0
    ? [...list]
    : [{ id: "sec-clm-extra", title: "Custom fields", description: "", iconName: "layers" as any, source: "custom", module: "claim", fieldKeys: [], isCustom: true }];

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
  const { getSectionsForOrg, getFieldsForOrg, getAllFields, addCustomSection, updateCustomSection } = useFieldRegistry();

  const [requiredFieldsModalState, setRequiredFieldsModalState] = useState<{
    isOpen: boolean;
    targetStage: Stage | null;
    missingFields: MissingRequiredField[];
  }>({
    isOpen: false,
    targetStage: null,
    missingFields: [],
  });

  // Active Tab
  const [activeTab, setActiveTab] = useState<"overview" | "payments" | "documents">("overview");
  const [copiedId, setCopiedId] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);

  // Field Management Modals
  const [fieldManagerOpen, setFieldManagerOpen] = useState(false);
  const [fieldManagerMode, setFieldManagerMode] = useState<"select" | "create">("select");
  const [sectionDrawerOpen, setSectionDrawerOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionDefinition | null>(null);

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
  const [preauthOverride, setPreauthOverride] = useState<boolean | undefined>(undefined);
  useEffect(() => { setPreauthOverride(undefined); }, [currentClaimStage?.id, liveClaim?.id]);
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => { bodyRef.current?.scrollTo?.(0, 0); }, [activeTab]);
  const preauthOpen = preauthOverride ?? ["docs_pending", "preauth"].includes(currentClaimStage?.systemCategory || "");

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

  // Local storage key for custom section configuration
  const claimSectionsStorageKey = useMemo(() => {
    // v3: the built-in cards replaced the old default sections in both create and view modes
    return `mantra_claim_sections_v3_${activeOrganization?.id || "default"}`;
  }, [activeOrganization?.id]);

  // Load custom sections without sec-clm-custom
  const [claimSections, setClaimSections] = useState<OverviewSection[]>(() => {
    try {
      const saved = localStorage.getItem(claimSectionsStorageKey);
      if (saved) {
        const parsed: OverviewSection[] = JSON.parse(saved);
        const filtered = parsed.filter((s) => s.id !== "sec-clm-custom");
        if (filtered.length > 0) return filtered;
      }
    } catch { }
    return [];
  });

  // Re-sync registered sections
  useEffect(() => {
    try {
      const registeredSecs = getSectionsForOrg("claim", activeOrganization);
      if (registeredSecs && registeredSecs.length > 0) {
        setClaimSections((prev) => {
          const merged = prev.filter((s) => s.id !== "sec-clm-custom");
          registeredSecs.forEach((rs) => {
            if (!isCreateMode && rs.source !== "custom") return;
            if (rs.id !== "sec-clm-custom" && !merged.some((s) => s.id === rs.id)) {
              merged.push({
                id: rs.id,
                title: rs.title,
                description: rs.description,
                iconName: rs.iconName as any || "layers",
                source: rs.source || "custom",
                module: "claim",
                fieldKeys: rs.fieldKeys || [],
                isCustom: rs.source === "custom",
              });
            }
          });
          return merged;
        });
      }
    } catch { }
  }, [getSectionsForOrg, activeOrganization]);

  const handleSectionsChange = (newSections: OverviewSection[]) => {
    const cleaned = newSections.filter((s) => s.id !== "sec-clm-custom");
    setClaimSections(cleaned);
    try {
      localStorage.setItem(claimSectionsStorageKey, JSON.stringify(cleaned));
    } catch { }
  };

  // ── Overview cards: edits save straight onto the claim (or draft in create mode) ──
  const cardsKey = `mantra_claim_cards_v2_${activeOrganization?.id || "default"}`;
  const [cardsState, setCardsState] = useState<{ order: CardId[]; collapsed: Partial<Record<CardId, boolean>> }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(cardsKey) || "null");
      if (saved && Array.isArray(saved.order)) {
        // New cards added later still appear: append any that the saved order does not know
        const known: CardId[] = saved.order.filter((id: CardId) => DEFAULT_ORDER.includes(id));
        return { order: [...known, ...DEFAULT_ORDER.filter((id) => !known.includes(id))], collapsed: saved.collapsed || {} };
      }
    } catch { }
    return { order: DEFAULT_ORDER, collapsed: {} };
  });
  const saveCards = (next: typeof cardsState) => {
    setCardsState(next);
    try { localStorage.setItem(cardsKey, JSON.stringify(next)); } catch { }
  };
  const [dragging, setDragging] = useState<CardId | null>(null);
  const dropOn = (target: CardId) => {
    if (!dragging || dragging === target) return;
    const order = cardsState.order.filter((id) => id !== dragging);
    order.splice(order.indexOf(target), 0, dragging);
    saveCards({ ...cardsState, order });
    setDragging(null);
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

  const linkInvoice = (invoiceId: string) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv || !liveClaim) return;
    const base = effectiveCreateMode ? liveClaim : (getStoredClaims().find((c) => c.id === liveClaim.id) ?? liveClaim);
    let next = applyInvoice(base, inv);
    if (inv.insuranceId && inv.clientId) {
      const pol = getPoliciesForClient(inv.clientId).find((p) => p.id === inv.insuranceId);
      if (pol) {
        const payer = [...INDIA_PAYERS, ...POPULAR_PAYERS].find((x) => x.id === pol.insurerId);
        next = {
          ...next,
          insuranceId: pol.id,
          payer: payer || { id: pol.insurerId, name: pol.insurerName, payerId: pol.insurerId, type: "Private" },
          insuredId: pol.policyNo,
          tpaName: pol.tpaName,
        };
      }
    }
    if (!effectiveCreateMode) {
      saveClaim(next);
      updateInvoice(inv.id, { billingType: "insurance", claimIds: Array.from(new Set([...(inv.claimIds || []), next.id])) });
    }
    setLiveClaim(next);
    toast.success(`Linked ${next.invoiceNumber}`);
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

  useEffect(() => {
    if (!liveClaim) return;
    if (isCreateMode) {
      setFieldValues({
        claim_number: liveClaim.claimNumber,
        service_date: liveClaim.serviceDate || new Date().toISOString().slice(0, 10),
        billed_amount: "",
        claim_type: "Professional (CMS-1500 / 837P)",
        place_of_service: liveClaim.placeOfService || "11 - Office",
        client_name: "",
        patient_dob: "",
        client_phone: "",
        client_email: "",
        payer_name: "",
        policy_number: "",
        group_number: "",
        diagnosis_codes: "",
        procedure_codes: "",
        provider_npi: "",
        prior_auth_number: "",
        allowed_amount: "",
        paid_amount: "",
      });
      return;
    }

    const initialValues: Record<string, any> = {
      claim_number: liveClaim.claimNumber || "",
      service_date: liveClaim.serviceDate || "",
      billed_amount: liveClaim.totalCharge ? liveClaim.totalCharge : "",
      claim_type: liveClaim.submissionMethod === "clearinghouse" ? "Professional (837P)" : "CMS-1500 Paper",
      place_of_service: liveClaim.placeOfService || "11 - Office",
      client_name: liveClaim.patientName || "",
      patient_dob: liveClaim.patientDob || "",
      client_phone: liveClaim.patientPhone || "",
      client_email: liveClaim.patientId ? `${liveClaim.patientId.toLowerCase()}@example.com` : "",
      payer_name: liveClaim.payer?.name || "",
      policy_number: liveClaim.insuredId || "",
      group_number: liveClaim.groupNumber || "",
      diagnosis_codes: (liveClaim.diagnosisCodes || []).map((d) => d.code).join(", "),
      procedure_codes: (liveClaim.lines || []).map((l) => l.cptCode).join(", "),
      provider_npi: liveClaim.billingProviderNpi || "",
      prior_auth_number: "",
      allowed_amount: liveClaim.totalCharge > 0 ? (liveClaim.totalCharge * 0.85).toFixed(2) : "",
      paid_amount: liveClaim.amountPaid || "",
    };

    try {
      const customSaved = localStorage.getItem(`mantra_claim_fieldvalues_${liveClaim.id}`);
      if (customSaved) {
        Object.assign(initialValues, JSON.parse(customSaved));
      }
    } catch { }

    setFieldValues(initialValues);
  }, [liveClaim, isCreateMode]);

  const handleFieldValueChange = (key: string, value: any) => {
    setFieldValues((prev) => {
      const next = { ...prev, [key]: value };
      if (!isCreateMode && liveClaim?.id) {
        try {
          localStorage.setItem(`mantra_claim_fieldvalues_${liveClaim.id}`, JSON.stringify(next));
        } catch { }
      }
      return next;
    });

    if (key === "client_name") {
      setLiveClaim((prev) => (prev ? { ...prev, patientName: value } : prev));
    } else if (key === "billed_amount") {
      const num = parseFloat(value) || 0;
      setLiveClaim((prev) => (prev ? { ...prev, totalCharge: num } : prev));
    }
  };

  // Stage Progression Execution
  const executeStageSelect = (targetStage: Stage) => {
    if (!liveClaim) return;

    try {
      const updated = moveClaimToStage(liveClaim.id, targetStage.id, targetStage.name, targetStage.systemCategory);
      if (updated) {
        setLiveClaim(updated);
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

    const allClaimFields = getAllFields("claim");
    const mergedValues = claimFieldValues(liveClaim, fieldValues);
    const missing = getMissingRequiredProcessFields({
      module: "claim",
      currentStageName: targetStage.fullName || targetStage.name,
      allFields: allClaimFields,
      fieldValues: mergedValues,
    });

    if (missing.length > 0) {
      setRequiredFieldsModalState({
        isOpen: true,
        targetStage,
        missingFields: missing,
      });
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

    const allClmFields = getAllFields("claim");
    const targetStage = mode === "draft" ? claimStages[0] : (claimStages[1] || claimStages[0]);
    const missing = getMissingRequiredProcessFields({
      module: "claim",
      currentStageName: targetStage?.name || "Draft",
      allFields: allClmFields,
      fieldValues: {
        ...fieldValues,
        client_name: liveClaim.patientName,
        payer_name: liveClaim.payer?.name,
        policy_number: liveClaim.insuredId,
        billed_amount: liveClaim.totalCharge,
      },
    });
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
    const clientName = (fieldValues.client_name || "").trim();
    const billedAmt =
      fieldValues.billed_amount !== undefined && fieldValues.billed_amount !== ""
        ? parseFloat(fieldValues.billed_amount) || 0
        : liveClaim.totalCharge;

    const updated: Claim = {
      ...liveClaim,
      patientName: clientName || liveClaim.patientName,
      patientPhone: fieldValues.client_phone ?? liveClaim.patientPhone,
      patientDob: fieldValues.patient_dob ?? liveClaim.patientDob,
      insuredId: fieldValues.policy_number ?? liveClaim.insuredId,
      groupNumber: fieldValues.group_number ?? liveClaim.groupNumber,
      payer: {
        ...liveClaim.payer,
        name: fieldValues.payer_name || liveClaim.payer?.name,
      },
      serviceDate: fieldValues.service_date || liveClaim.serviceDate,
      placeOfService: fieldValues.place_of_service || liveClaim.placeOfService,
      totalCharge: billedAmt,
      billingProviderNpi: fieldValues.provider_npi || liveClaim.billingProviderNpi,
      updatedAt: new Date().toISOString(),
    };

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
  const cardsCtx: CardsCtx = {
    claim: liveClaim, payments, readOnly: effectiveCreateMode ? false : mantraManaged, patch: patchClaim,
    canCheckEligibility: !effectiveCreateMode && selfManaged && claimAccess.canSpendCredits && isActionEnabled("eligibility") && credits >= 5 && !stepBusy,
    onCheckEligibility: () => runStep("eligibility"),
    moveToCategory, stageCategory: stageCat, stageIsLost,
  };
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
  const docCount = liveClaim.claimDocuments?.length || 0;
  const visible = visibleCards(liveClaim, stageIsLost);
  const wide: CardId[] = ["coding", "preauth", "queries"];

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
            <span
              className="inline-flex h-7 items-center rounded-full border border-line bg-surface-subtle px-2.5 text-[11px] font-semibold text-fg-tertiary"
              data-testid="claim-readiness-chip"
            >
              {readiness.done}/{readiness.total} details
            </span>
            <LinkChip
              label="Invoice" value={liveClaim.invoiceNumber || liveClaim.invoiceId} addLabel="Link invoice" disabled={!effectiveCreateMode && mantraManaged}
              options={clientInvoices.map((i) => ({ value: i.id, label: `${i.invoiceNumber || i.id} · ${claimMoney(liveClaim, i.total)}` }))}
              onPick={linkInvoice}
            />
            <LinkChip
              label="Appointment" value={liveClaim.appointmentTitle || liveClaim.appointmentId} addLabel="Link appointment" disabled={!effectiveCreateMode && mantraManaged}
              options={clientAppointments.map((a) => ({ value: String(a.id), label: `${a.title || a.serviceName || "Visit"} · ${a.date}` }))}
              onPick={linkAppointment}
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

          {/* Manage Fields & Custom Sections Dropdown */}
          {activeTab === "overview" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-7 px-2.5 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-tertiary text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <Settings className="w-3 h-3 text-fg-muted" />
                  <span>Configure Sections</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-surface border border-line shadow-lg rounded-xl py-1">
                <DropdownMenuItem
                  onClick={() => {
                    setFieldManagerMode("select");
                    setFieldManagerOpen(true);
                  }}
                  className="text-xs px-3 py-2 cursor-pointer text-fg-secondary hover:bg-surface-subtle flex items-center gap-2"
                >
                  <Plus className="w-3.5 h-3.5 text-primary-fg-600" />
                  <span>Add Registered Fields</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setFieldManagerMode("create");
                    setFieldManagerOpen(true);
                  }}
                  className="text-xs px-3 py-2 cursor-pointer text-fg-secondary hover:bg-surface-subtle flex items-center gap-2"
                >
                  <Plus className="w-3.5 h-3.5 text-success-fg-600" />
                  <span>Create Custom Field</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1 border-line-subtle" />
                <DropdownMenuItem
                  onClick={() => {
                    setEditingSection(null);
                    setSectionDrawerOpen(true);
                  }}
                  className="text-xs px-3 py-2 cursor-pointer text-fg-secondary hover:bg-surface-subtle flex items-center gap-2"
                >
                  <Layers className="w-3.5 h-3.5 text-accent-purple-fg-600" />
                  <span>Add New Section</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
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
                  {effectiveCreateMode && (
                    <ClaimCard id="start-from" title="Start from">
                      <Grid>
                        <SelectField
                          label="Client"
                          value={liveClaim.patientId}
                          placeholder="Choose client"
                          options={clients.map((c) => ({
                            value: c.id,
                            label: `${c.name}${c.phone ? ` · ${c.phone}` : ""}`,
                          }))}
                          onCommit={(cid) => {
                            const c = clients.find((x) => String(x.id) === String(cid));
                            if (!c) return;
                            const pols = getPoliciesForClient(c.id);
                            const pol = pols[0];
                            const payer = pol ? [...INDIA_PAYERS, ...POPULAR_PAYERS].find((x) => x.id === pol.insurerId) : undefined;
                            patchClaim({
                              patientId: c.id,
                              patientName: c.name,
                              patientPhone: c.phone || "",
                              patientEmail: c.email || "",
                              ...(pol
                                ? {
                                    insuranceId: pol.id,
                                    payer: payer || { id: pol.insurerId, name: pol.insurerName, payerId: pol.insurerId, type: "Private" },
                                    insuredId: pol.policyNo,
                                    tpaName: pol.tpaName,
                                  }
                                : {}),
                            });
                          }}
                        />
                        <SelectField
                          label="Appointment"
                          value={liveClaim.appointmentId}
                          placeholder="Optional"
                          options={clientAppointments.map((a) => ({
                            value: String(a.id),
                            label: `${a.title || a.serviceName || "Visit"} · ${a.date}`,
                          }))}
                          onCommit={linkAppointment}
                        />
                        <SelectField
                          label="Invoice"
                          value={liveClaim.invoiceId}
                          placeholder="Optional"
                          options={clientInvoices.map((i) => ({
                            value: i.id,
                            label: `${i.invoiceNumber || i.id} · ${claimMoney(liveClaim, i.total)}`,
                          }))}
                          onCommit={linkInvoice}
                        />
                        <SegToggle<"IN" | "US"> label="Region" value={liveClaim.region as "IN" | "US"} testId="region-toggle"
                          options={[{ value: "IN", label: "India · ₹" }, { value: "US", label: "US · $" }]}
                          onPick={(r) => {
                            const nextPayer = (r === "IN" ? INDIA_PAYERS : POPULAR_PAYERS)[0];
                            patchClaim({
                              region: r,
                              claimType: r === "IN" ? (liveClaim.claimType || "Cashless") : undefined,
                              payer: { id: nextPayer.id, name: nextPayer.name, payerId: nextPayer.payerId, type: nextPayer.type },
                            });
                            setPickedInsurance(false);
                          }} />
                        <SegToggle<"mantra" | "self"> label="Handled by" testId="handled-by" value={mantraManaged ? "mantra" : "self"}
                          options={[{ value: "mantra", label: "Mantra" }, { value: "self", label: "You" }]}
                          onPick={(hb) => {
                            const wf = defaultWorkflowFor(liveClaim.region === "IN" ? liveClaim.claimType : undefined, getClaimWorkflows(), hb);
                            if (wf) patchClaim({ workflowId: wf.id });
                          }} />
                      </Grid>
                    </ClaimCard>
                  )}
                  {!effectiveCreateMode && (mantraManaged || liveClaim.raisedAt) && <ClaimTeamPanel claim={liveClaim} stages={claimStages} />}
                  {!effectiveCreateMode && <NextStepCard claim={liveClaim} payments={payments} stage={currentClaimStage} mantra={mantraManaged} />}
                  <MoneyStrip claim={liveClaim} payments={payments} />
                  <div className={`grid gap-5 ${isActivityCollapsed ? "grid-cols-2" : "grid-cols-1"}`}>
                    {cardsState.order.filter((id) => visible.includes(id)).map((id) => (
                      <div key={id} className={wide.includes(id) ? "col-span-full" : ""}>
                        <ClaimCard
                          id={id}
                          title={CARD_TITLES[id]}
                          collapsed={id === "preauth" ? !preauthOpen : cardsState.collapsed[id] === true}
                          right={id === "preauth" ? <span className="text-xs font-semibold tabular-nums text-fg-muted" data-testid="preauth-count">{preauthCount(liveClaim).join("/")}</span> : undefined}
                          onToggle={() => (id === "preauth" ? setPreauthOverride(!preauthOpen) : saveCards({ ...cardsState, collapsed: { ...cardsState.collapsed, [id]: !cardsState.collapsed[id] } }))}
                          drag={{ onStart: () => setDragging(id), onOver: () => {}, onDrop: () => dropOn(id) }}
                        >
                          <CardBody id={id} ctx={cardsCtx} />
                        </ClaimCard>
                      </div>
                    ))}
                  </div>
                  {claimSections.some((s) => s.fieldKeys.length > 0) && (
                  <DraggableOverviewSections
                    mode="claim"
                    customFieldsModule="claim"
                    pipelineStages={claimStages.map((s) => s.name)}
                    sections={claimSections}
                    onSectionsChange={handleSectionsChange}
                    fieldValues={fieldValues}
                    onFieldValueChange={handleFieldValueChange}
                    client={{
                      id: effectiveClientId,
                      name: liveClaim.patientName || "",
                      phone: liveClaim.patientPhone || "",
                      email: fieldValues.client_email || "",
                    }}
                    columns={isActivityCollapsed ? 2 : 1}
                  />
                  )}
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
                <>
                  <ClaimDocumentsTab claim={liveClaim} readOnly={mantraManaged} />
                </>
              )}
            </div>
          )}

        </div>

        {!effectiveCreateMode && (
          <ClaimFooter
            claim={liveClaim} mantra={!selfManaged} credits={credits} action={footerAction} busy={stepBusy}
            canExport={claimAccess.canExport} onRun={(id) => runStep(id)} onDownload={downloadForm} onMail={mailForm}
          />
        )}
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

        {/* ── Field Management Modals (Shared Architecture) ── */}
        {fieldManagerOpen && fieldManagerMode === "select" && (
          <SelectFieldsModal
            initiallySelected={claimSections.flatMap((s) => s.fieldKeys)}
            onlyModules={["claim"]}
            onClose={() => setFieldManagerOpen(false)}
            onApply={(selectedKeys) => {
              setClaimSections((prev) => {
                const updated = withExtraSection(prev);
                let targetSec = updated[0];
                if (targetSec) {
                  const existing = new Set(targetSec.fieldKeys);
                  selectedKeys.forEach((k) => existing.add(k));
                  targetSec.fieldKeys = Array.from(existing);
                }
                handleSectionsChange(updated);
                return updated;
              });
              setFieldManagerOpen(false);
              toast.success("Fields added to claim overview");
            }}
          />
        )}

        {fieldManagerOpen && fieldManagerMode === "create" && (
          <CreateFieldModal
            lockModule="claim"
            isAdmin={false}
            onClose={() => setFieldManagerOpen(false)}
            onCreated={(newField) => {
              setClaimSections((prev) => {
                const updated = withExtraSection(prev);
                let targetSec = updated[0];
                if (targetSec) {
                  targetSec.fieldKeys = Array.from(new Set([...(targetSec.fieldKeys || []), newField.key]));
                }
                handleSectionsChange(updated);
                return updated;
              });
              setFieldManagerOpen(false);
              toast.success(`Custom field "${newField.label}" added to claim overview`);
            }}
          />
        )}

        {sectionDrawerOpen && (
          <AdminSectionDrawer
            section={editingSection}
            initialModule="claim"
            onClose={() => {
              setSectionDrawerOpen(false);
              setEditingSection(null);
            }}
            onSaved={(savedSection) => {
              if (editingSection) {
                (updateCustomSection as any)("claim", savedSection.id, savedSection);
                setClaimSections((prev) =>
                  prev.map((s) => (s.id === savedSection.id ? { ...s, title: savedSection.title } : s))
                );
                toast.success("Section updated successfully");
              } else {
                (addCustomSection as any)("claim", savedSection);
                setClaimSections((prev) => [
                  ...prev,
                  {
                    id: savedSection.id,
                    title: savedSection.title,
                    description: savedSection.description,
                    iconName: savedSection.iconName as any,
                    source: "custom",
                    module: "claim",
                    fieldKeys: [],
                  },
                ]);
                toast.success("New section added to claim overview");
              }
              setSectionDrawerOpen(false);
              setEditingSection(null);
            }}
          />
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
          allFields={getAllFields("claim")}
          initialValues={fieldValues}
          onConfirm={(filledValues) => {
            if (!liveClaim) return;
            // Files and amounts go onto the claim itself; only plain values stay in the free-form field values
            commitFieldValues(liveClaim.id, filledValues);
            const plain = Object.fromEntries(Object.entries(filledValues).filter(([, v]) => v === null || typeof v !== "object"));
            const updated = { ...fieldValues, ...plain };
            setFieldValues(updated);
            try {
              localStorage.setItem(`mantra_claim_fieldvalues_${liveClaim.id}`, JSON.stringify(updated));
            } catch { }
            if (requiredFieldsModalState.targetStage) {
              executeStageSelect(requiredFieldsModalState.targetStage);
            }
            setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }));
          }}
        />
      </div>
    </div>
  );
}

/** `Invoice: INV-1042` when linked, `+ Link invoice` when not. Picking from the list links it. */
function LinkChip({ label, value, addLabel, options, onPick, disabled }: {
  label: string; value?: string; addLabel: string; options: Array<{ value: string; label: string }>; onPick: (v: string) => void; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const linked = !!value;
  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
                data-testid={`link-${label.toLowerCase()}`}
        className={`inline-flex h-7 items-center rounded-full border px-3 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
          linked ? "border-line bg-surface text-fg-secondary hover:bg-surface-subtle" : "border-primary-200 bg-primary-50 text-primary-fg-700 hover:bg-primary-100 hover:border-primary-300"
        }`}
      >
        {linked ? `${label}: ${value}` : `+ ${addLabel}`}
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-30 w-64 rounded-xl border border-line bg-surface py-1 shadow-lg">
          {options.length === 0 ? (
            <p className="px-3 py-2 text-xs text-fg-subtle">None for this client</p>
          ) : options.map((o) => (
            <button key={o.value} type="button" onClick={() => { onPick(o.value); setOpen(false); }} className="block w-full truncate px-3 py-2 text-left text-xs text-fg-secondary hover:bg-surface-subtle cursor-pointer">
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
