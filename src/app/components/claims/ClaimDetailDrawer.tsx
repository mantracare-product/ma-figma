import React, { useState, useEffect, useMemo } from "react";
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
import DocumentsTab from "../profile/DocumentsTab";
import { ClaimSentDocs } from "./ClaimDocSlots";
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
import RequiredFieldsModal from "../deals/RequiredFieldsModal";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../../lib/processFieldValidation";
import { withRaisedStage } from "../../../lib/claimRaise";
import ClaimTeamPanel from "./ClaimTeamPanel";
import ClaimCodingCard from "./ClaimCodingCard";
import ClaimSelfPanel from "./ClaimSelfPanel";
import { workflowOfClaim, isMantraWorkflow } from "../../../lib/claimWorkflows";


export interface ClaimDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  claim: Claim | null;
  isCreateMode?: boolean;
  onEditClaim?: (claim: Claim) => void;
  onOpenCMS1500?: (claim: Claim) => void;
  onClaimCreated?: (createdClaim: Claim) => void;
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

const createEmptyClaim = (): Claim => {
  return {
    id: `clm-${Date.now()}`,
    claimNumber: generateClaimNumber(),
    patientId: "",
    patientName: "",
    patientDob: "",
    patientGender: "Female",
    patientAddress: "",
    patientPhone: "",
    insuredId: "",
    groupNumber: "",
    payer: {
      id: "payer-1",
      name: "",
      payerId: "",
      type: "Commercial",
    },
    serviceDate: new Date().toISOString().slice(0, 10),
    placeOfService: "11 - Office",
    submissionMethod: "clearinghouse",
    status: "Draft",
    statusLabel: "Draft & Intake",
    totalCharge: 0,
    amountPaid: 0,
    lines: [],
    diagnosisCodes: [],
    renderingProviderName: "",
    renderingProviderNpi: "",
    billingProviderName: "",
    billingProviderNpi: "",
    billingProviderTaxId: "XX-XXX4912",
    billingProviderAddress: "100 Medical Center Way, Suite 400, Chicago, IL 60601",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

export default function ClaimDetailDrawer({
  isOpen,
  onClose,
  claim,
  isCreateMode = false,
  onEditClaim,
  onOpenCMS1500,
  onClaimCreated,
}: ClaimDetailDrawerProps) {
  const navigate = useNavigate();
  const { activeOrganization } = useOrganization();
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
  const [activeTab, setActiveTab] = useState<"overview" | "documents">("overview");
  const [copiedId, setCopiedId] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);

  // Field Management Modals
  const [fieldManagerOpen, setFieldManagerOpen] = useState(false);
  const [fieldManagerMode, setFieldManagerMode] = useState<"select" | "create">("select");
  const [sectionDrawerOpen, setSectionDrawerOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionDefinition | null>(null);

  // Live Claim state
  const [liveClaim, setLiveClaim] = useState<Claim | null>(() => {
    if (claim) return claim;
    if (isCreateMode) return createEmptyClaim();
    return null;
  });

  useEffect(() => {
    if (claim) {
      setLiveClaim(claim);
    } else if (isOpen && isCreateMode) {
      setLiveClaim(createEmptyClaim());
    } else {
      setLiveClaim(null);
    }
  }, [claim, isOpen, isCreateMode]);

  // Sync when claim is modified elsewhere
  useEffect(() => {
    const handleClaimsChange = () => {
      if (!claim?.id) return;
      const all = getStoredClaims();
      const found = all.find((c) => c.id === claim.id);
      if (found) setLiveClaim(found);
    };
    window.addEventListener(CLAIMS_CHANGED_EVENT, handleClaimsChange);
    window.addEventListener("storage", handleClaimsChange);
    return () => {
      window.removeEventListener(CLAIMS_CHANGED_EVENT, handleClaimsChange);
      window.removeEventListener("storage", handleClaimsChange);
    };
  }, [claim?.id]);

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
    return `mantra_claim_sections_${activeOrganization?.id || "default"}`;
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
    return DEFAULT_CLAIM_SECTIONS;
  });

  // Re-sync registered sections
  useEffect(() => {
    try {
      const registeredSecs = getSectionsForOrg("claim", activeOrganization);
      if (registeredSecs && registeredSecs.length > 0) {
        setClaimSections((prev) => {
          const merged = prev.filter((s) => s.id !== "sec-clm-custom");
          registeredSecs.forEach((rs) => {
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
      const updated = moveClaimToStage(liveClaim.id, targetStage.id, targetStage.name);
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
    const mergedValues = {
      ...fieldValues,
      client_name: liveClaim.patientName,
      patient_name: liveClaim.patientName,
      claim_number: liveClaim.claimNumber,
      service_date: liveClaim.serviceDate,
      billed_amount: liveClaim.totalCharge,
      patient_phone: liveClaim.patientPhone,
      patient_dob: liveClaim.patientDob,
      policy_number: liveClaim.insuredId,
      group_number: liveClaim.groupNumber,
      payer_name: liveClaim.payer?.name,
    };
    const missing = getMissingRequiredProcessFields({
      module: "claim",
      currentStageName: targetStage.name,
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
      if (isCreateMode) {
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
            secondary: `Payer: ${liveClaim.payer?.name} · Total Billed: $${(liveClaim.totalCharge || 0).toFixed(2)}`,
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
  }, [liveClaim?.id, liveClaim?.status, liveClaim?.currentStageId, effectiveClientId, insuranceProcess.name, currentClaimStage?.name, isCreateMode]);

  if (!isOpen || !liveClaim) return null;

  const handleCopyClaimId = () => {
    navigator.clipboard?.writeText(liveClaim.claimNumber);
    setCopiedId(true);
    toast.success("Claim ID copied to clipboard");
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleSaveClaim = (initialStatus: ClaimStatus = "Draft") => {
    if (!liveClaim) return;
    const clientName = (fieldValues.client_name || "").trim();

    // Parse diagnosis codes
    const diagString = fieldValues.diagnosis_codes || "";
    const diagCodes: ClaimDiagnosisCode[] = diagString
      ? diagString.split(",").map((c: string, idx: number) => ({
        pointer: (["A", "B", "C", "D"][idx] || "A") as any,
        code: c.trim(),
        description: `ICD-10 Code ${c.trim()}`,
      }))
      : [];

    // Parse procedure codes
    const procString = fieldValues.procedure_codes || "";
    const billedAmt = parseFloat(fieldValues.billed_amount) || 0;
    const procList = procString ? procString.split(",") : [];
    const serviceLines: ClaimServiceLine[] = procList.length > 0
      ? procList.map((p: string, idx: number) => ({
        id: `line-${Date.now()}-${idx}`,
        serviceDate: fieldValues.service_date || liveClaim.serviceDate,
        cptCode: p.trim(),
        description: `CPT Procedure ${p.trim()}`,
        diagnosisPointer: "A",
        chargeAmount: billedAmt / procList.length,
        units: 1,
      }))
      : [];

    const newClaim: Claim = {
      ...liveClaim,
      id: liveClaim.id || `clm-${Date.now()}`,
      claimNumber: liveClaim.claimNumber || generateClaimNumber(),
      patientName: clientName || "Unnamed Client",
      patientPhone: fieldValues.client_phone || "",
      patientDob: fieldValues.patient_dob || "",
      patientAddress: "",
      insuredId: fieldValues.policy_number || "",
      groupNumber: fieldValues.group_number || "",
      payer: {
        id: "payer-1",
        name: fieldValues.payer_name || "Self-Pay / Commercial",
        payerId: "PAY-001",
        type: "Commercial",
      },
      serviceDate: fieldValues.service_date || new Date().toISOString().slice(0, 10),
      placeOfService: fieldValues.place_of_service || "11 - Office",
      totalCharge: billedAmt,
      amountPaid: parseFloat(fieldValues.paid_amount) || 0,
      lines: serviceLines,
      diagnosisCodes: diagCodes,
      billingProviderNpi: fieldValues.provider_npi || "",
      status: initialStatus,
      statusLabel: initialStatus === "Draft" ? "Draft & Intake" : initialStatus,
      currentStageId: initialStatus === "Draft" ? claimStages[0]?.id : claimStages[1]?.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveClaim(newClaim);

    appendActivity({
      clientId: newClaim.patientId || newClaim.id,
      claimId: newClaim.id,
      processId: insuranceProcess.id,
      processName: insuranceProcess.name,
      type: "status_change" as any,
      refId: newClaim.id,
      status: "completed",
      createdBy: "user",
      timestamp: new Date().toISOString(),
      details: {
        primary: `Claim ${newClaim.claimNumber} created for ${newClaim.patientName}`,
        secondary: `Status: ${newClaim.status} · Billed: $${newClaim.totalCharge.toFixed(2)}`,
      },
    });

    toast.success(`Claim ${newClaim.claimNumber} created successfully! ✓`);
    if (onClaimCreated) {
      onClaimCreated(newClaim);
    }
    onClose();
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

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end bg-scrim/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full bg-surface h-full shadow-2xl flex flex-col border-l border-line/80 overflow-visible animate-in slide-in-from-right duration-300 relative"
        style={{
          width: "86vw",
          minWidth: "900px",
          maxWidth: "1500px",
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
        <div className="flex-shrink-0 bg-surface-subtle-alt px-7 pt-5 pb-3 flex items-center justify-between">
          <div className="min-w-0">
            <h1
              className="text-[17px] font-bold text-fg tracking-tight truncate leading-snug"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {(liveClaim as any).title || (isCreateMode ? "New Insurance Claim" : `${liveClaim.patientName || "Client"}_Claim_${liveClaim.serviceDate || (liveClaim.createdAt ? liveClaim.createdAt.slice(0, 10) : "2026-10-15")}`)}
            </h1>
            <p className="text-xs text-fg-subtle mt-0.5 truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
              #{liveClaim.claimNumber.replace(/^#/, "")} · Insurance &amp; Claims
            </p>
          </div>
          {!isCreateMode && liveClaim.region !== "IN" && claimAccess.canExport && (
            <button
              type="button"
              onClick={() => exportCms1500Pdf(liveClaim)}
              title="Download the CMS-1500 form as a PDF"
              data-testid="export-cms1500"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" /> CMS-1500
            </button>
          )}
          {!isCreateMode && liveClaim.region === "IN" && claimAccess.canExport && (
            <button
              type="button"
              onClick={() => exportIndiaClaimPdf(liveClaim)}
              title="Download a claim summary PDF for the insurer or TPA"
              data-testid="export-india-claim"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" /> Claim form
            </button>
          )}
        </div>

        {/* ── Stage Progression Ribbon (Interactive Chevron) ── */}
        <div className="flex-shrink-0 bg-surface-subtle-alt px-7 py-2">
          <ChevronStageRibbon
            stages={claimStages}
            activeStageId={currentClaimStage.id}
            activeStageName={currentClaimStage.name}
            onStageClick={(stg) => {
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
              onClick={() => setActiveTab("documents")}
              className={`py-3 text-[13px] relative transition-colors cursor-pointer ${activeTab === "documents"
                  ? "text-brand-fg font-semibold"
                  : "text-fg-subtle hover:text-fg-secondary font-medium"
                }`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Documents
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
        <div className="flex-1 overflow-y-auto bg-surface-subtle/50">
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
                  {!isCreateMode && liveClaim && (mantraManaged || liveClaim.raisedAt) && <ClaimTeamPanel claim={liveClaim} stages={claimStages} />}
                  {!isCreateMode && liveClaim && !mantraManaged && !liveClaim.raisedAt && <ClaimSelfPanel claim={liveClaim} stages={claimStages} currentStage={currentClaimStage} />}
                  {!isCreateMode && liveClaim && <ClaimCodingCard claim={liveClaim} readOnly={mantraManaged} onSaved={setLiveClaim} />}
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
                >
                  <div className="w-full min-w-[360px] bg-surface rounded-xl border border-line p-5 shadow-xs">
                    <ActivityTab
                      activity={activities}
                      clientId={effectiveClientId}
                      clientName={liveClaim.patientName || "Client"}
                      clientPhone={liveClaim.patientPhone}
                      claimId={liveClaim.id}
                      processId={insuranceProcess.id}
                      processName="Insurance and Claims"
                      onCloseParentDrawer={onClose}
                      emptyMessage={isCreateMode ? "No activity logs yet for this new claim. Save the claim to start tracking workflow history." : "No activity logs yet for this claim"}
                    />
                  </div>
                </ActivitySidebarShell>
              </div>
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────
              TAB 2: DOCUMENTS (Templates, CMS-1500, EOB, Scoped Tab)
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "documents" && (
            <div className="p-6 space-y-6">
              <ClaimSentDocs claim={liveClaim} />
              <DocumentsTab
                client={{
                  id: effectiveClientId,
                  name: liveClaim.patientName || "Patient",
                  email: "patient@example.com",
                  phone: liveClaim.patientPhone || "",
                }}
                processName="Insurance and Claims"
                title="Claim Documents & EDI"
                entityType="claim"
                entityId={liveClaim.id}
                claimData={liveClaim}
                hideClientDefaultDocs={true}
              />
            </div>
          )}

        </div>

        {isCreateMode && (
          <div className="flex-shrink-0 bg-surface border-t border-line px-7 py-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => handleSaveClaim("Draft")}
              className="h-9 px-4 rounded-lg border border-line hover:bg-surface-subtle text-fg-secondary text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={() => handleSaveClaim("Ready to Submit")}
              className="h-9 px-4 rounded-lg bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Claim</span>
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
                const updated = [...prev];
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
                const updated = [...prev];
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
            const updated = { ...fieldValues, ...filledValues };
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
