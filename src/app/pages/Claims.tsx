import { regionOf } from "../../lib/regionMoney";
import { fmtDate } from "../../lib/dateFmt";
import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router";
import {
  Shield,
  Plus,
  Search,
  Send,
  FileCheck,
  Pencil,
  Eye,
  Settings as SettingsIcon,
  Download,
  ChevronDown,
  Check,
  Coins,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import Button from "../components/ui/Button";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import ClaimsPayersTab, { usePayerRows, type PayerRow } from "../components/claims/ClaimsPayersTab";
import PayerDrawer from "../components/claims/PayerDrawer";
import PaymentGateModal from "../components/payments/PaymentGateModal";
import { checkPaymentStageGate, capturePaymentStageSnapshot, type PaymentGateCheckResult } from "../../lib/paymentGate";
import EligibilityDrawer from "../components/eligibility/EligibilityDrawer";
import { ORG_PAYERS_EVENT } from "../../lib/orgPayersStore";
import { Tooltip } from "../components/ui/Tooltip";
import { DataExportModal } from "../components/common/DataExportModal";
import WorkflowGearDropdown from "../components/workflow/WorkflowGearDropdown";
import { TableComponent, TableColumn, TableRowAction } from "../components/ui/TableComponent";
import TableActivityCell from "../components/activity/TableActivityCell";
import {
  Claim,
  ClaimStatus,
  getStoredClaims,
  CLAIMS_CHANGED_EVENT,
  saveClaim,
  claimMoney,
} from "../../lib/claimsStore";
import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses, PROCESS_STORE_EVENT, Stage, type Process } from "../../lib/useProcessStore";
import { needsYou } from "../../lib/claimRaise";
import { statusForStage } from "../../lib/claimStatus";
import { claimFieldValues, commitFieldValues } from "../../lib/claimStageRules";
import { getClaimWorkflows, isMantraWorkflow, workflowOfClaim, migrateLegacyRaisedClaims, WF_CASHLESS_SELF } from "../../lib/claimWorkflows";
import { getAllClaimPayments } from "../../lib/claimPayments";
import { claimAmounts } from "../../lib/claimAmounts";
import { nextStep } from "../../lib/claimNextStep";
import MetricCapsuleRow from "../components/ui/MetricCapsuleRow";
import { ClinicSettingsDrawer, InsurerDirectoryDrawer } from "../components/claims/ClaimSettingsDrawers";
import { SegmentedStageBar } from "../components/common/SegmentedStageBar";
import CreateClaimDrawer from "../components/claims/CreateClaimDrawer";
import ClaimSubmissionModal from "../components/claims/ClaimSubmissionModal";
import ClaimStatusModal from "../components/claims/ClaimStatusModal";
import CMS1500Modal from "../components/claims/CMS1500Modal";
import ClaimProgressBar from "../components/claims/ClaimProgressBar";
import ClaimDetailDrawer from "../components/claims/ClaimDetailDrawer";
import { InfoTooltip } from "../components/help/InfoTooltip";
import RequiredFieldsModal from "../components/deals/RequiredFieldsModal";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../lib/processFieldValidation";
import { useFieldRegistry } from "../context/FieldRegistryContext";

const ALL_WORKFLOWS = "__all_workflows__";

export default function Claims() {
  const navigate = useNavigate();
  const [allClaims, setClaims] = useState<Claim[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatusTab, setSelectedStatusTab] = useState<string>("all");
  const [selectedPayerFilter, setSelectedPayerFilter] = useState<string>("all");
  const [selectedClaimIds, setSelectedClaimIds] = useState<string[]>([]);
  const [storeTick, setStoreTick] = useState(0);

  const { getAllFields } = useFieldRegistry();
  const [requiredFieldsModalState, setRequiredFieldsModalState] = useState<{
    isOpen: boolean;
    claim: Claim | null;
    targetStage: Stage | null;
    missingFields: MissingRequiredField[];
    initialValues: Record<string, any>;
  }>({
    isOpen: false,
    claim: null,
    targetStage: null,
    missingFields: [],
    initialValues: {},
  });

  // Workflow integration: retrieve configured insurance & claims process
  useEffect(() => {
    const handleStoreChange = () => setStoreTick((t) => t + 1);
    window.addEventListener(PROCESS_STORE_EVENT, handleStoreChange);
    window.addEventListener("storage", handleStoreChange);
    return () => {
      window.removeEventListener(PROCESS_STORE_EVENT, handleStoreChange);
      window.removeEventListener("storage", handleStoreChange);
    };
  }, []);

  const location = useLocation();

  const isProcessFixed = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return Boolean(params.get("process") || params.get("processName") || params.get("processId"));
  }, [location.search]);

  // Deep links: ?new=1[&appointmentId=..&clientId=..] opens Create Claim; ?claim=<id> opens that claim
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("new")) {
      setCreateSeed({
        appointmentId: params.get("appointmentId") || undefined,
        clientId: params.get("clientId") || undefined,
        invoiceId: params.get("invoiceId") || undefined,
      });
      setIsCreateOpen(true);
      navigate("/claims", { replace: true });
    }
    const claimId = params.get("claim");
    if (claimId) {
      const found = getStoredClaims().find((c) => c.id === claimId);
      if (found) {
        setSelectedClaimForDetail(found);
        setIsCreateMode(false);
        setIsDetailDrawerOpen(true);
      }
      navigate("/claims", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  // The clinic's own workflows (self-managed) plus Mantra's system workflows (Mantra-managed)
  const insuranceProcesses = useMemo(() => getClaimWorkflows(), [storeTick]);
  const [showWorkflowMenu, setShowWorkflowMenu] = useState(false);
  const [showClinic, setShowClinic] = useState(false);
  const [showDirectory, setShowDirectory] = useState(false);

  const workflowPrefKey = useMemo(() => {
    try {
      const uid = localStorage.getItem("user_id") || localStorage.getItem("user_email") || "default";
      return `mantra_claims_workflow_${uid}`;
    } catch {
      return "mantra_claims_workflow_default";
    }
  }, []);

  const [selectedProcessFilter, setSelectedProcessFilter] = useState<string>(() => {
    try {
      const uid = localStorage.getItem("user_id") || localStorage.getItem("user_email") || "default";
      return localStorage.getItem(`mantra_claims_workflow_${uid}`) || "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const procId = params.get("processId");
    const procName = params.get("process") || params.get("processName");
    if (procId && insuranceProcesses.some((p) => p.id === procId)) {
      setSelectedProcessFilter(procId);
    } else if (procName) {
      const found = insuranceProcesses.find(
        (p) => p.name.trim().toLowerCase() === procName.trim().toLowerCase()
      );
      if (found) setSelectedProcessFilter(found.id);
    } else if (!procId && !procName && insuranceProcesses.length > 0) {
      // Remember last choice per user; otherwise India opens on Cashless (You manage), US on legacy default
      let savedChoice = "";
      try { savedChoice = localStorage.getItem(workflowPrefKey) || ""; } catch {}
      const preferred = regionOf() === "IN"
        ? insuranceProcesses.find((p) => p.id === WF_CASHLESS_SELF)
        : insuranceProcesses.find((p) => p.mode === "self" && p.source !== "system");
      setSelectedProcessFilter((cur) => {
        if (cur === ALL_WORKFLOWS || (cur && insuranceProcesses.some((p) => p.id === cur))) return cur;
        if (savedChoice === ALL_WORKFLOWS || (savedChoice && insuranceProcesses.some((p) => p.id === savedChoice))) return savedChoice;
        return (preferred || insuranceProcesses[0]).id;
      });
    }
  }, [location.search, insuranceProcesses, workflowPrefKey]);

  /** "All workflows" in the workflow filter: every claim, each shown with its own workflow's stages. */
  const isAllWorkflows = selectedProcessFilter === ALL_WORKFLOWS;
  const insuranceProcess = useMemo(() => {
    if (selectedProcessFilter && !isAllWorkflows) {
      const found = insuranceProcesses.find((p) => p.id === selectedProcessFilter);
      if (found) return found;
    }
    return insuranceProcesses[0] || DEFAULT_ENTITY_PROCESSES.insurance;
  }, [insuranceProcesses, selectedProcessFilter]);

  const mantraManaged = !isAllWorkflows && isMantraWorkflow(insuranceProcess);
  /** The workflow a claim follows (the selected one, unless the filter is All workflows). */
  const wfOf = (c: Claim): Process => (isAllWorkflows ? workflowOfClaim(c, insuranceProcesses) : insuranceProcess);
  // Each workflow shows only the claims that follow it
  const claims = useMemo(
    () => (isAllWorkflows ? allClaims : allClaims.filter((c) => workflowOfClaim(c, insuranceProcesses).id === insuranceProcess.id)),
    [allClaims, insuranceProcesses, insuranceProcess.id, isAllWorkflows],
  );

  // Modals state
  const [isCreateMode, setIsCreateMode] = useState(false);
  const [activeSubmissionClaim, setActiveSubmissionClaim] = useState<Claim | null>(null);
  const [activeStatusClaim, setActiveStatusClaim] = useState<Claim | null>(null);
  const [activeCMS1500Claim, setActiveCMS1500Claim] = useState<Claim | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedClaimForDetail, setSelectedClaimForDetail] = useState<Claim | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"overview" | "payments" | "documents">("overview");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [pageTab, setPageTab] = useState<"claims" | "payers">("claims");
  const [payerSearch, setPayerSearch] = useState("");
  const [payerDrawer, setPayerDrawer] = useState<{ open: boolean; payer: PayerRow | null }>({ open: false, payer: null });
  const [elgDrawer, setElgDrawer] = useState<{
    clientId?: string;
    clientInsuranceId?: string;
    claimId?: string;
    serviceDate?: string;
    providerId?: string;
  } | null>(null);
  const [payerTick, setPayerTick] = useState(0);
  useEffect(() => {
    const on = () => setPayerTick((t) => t + 1);
    window.addEventListener(ORG_PAYERS_EVENT, on);
    return () => window.removeEventListener(ORG_PAYERS_EVENT, on);
  }, []);
  const payerRows = usePayerRows(storeTick + payerTick);
  const [createSeed, setCreateSeed] = useState<{ appointmentId?: string; clientId?: string; invoiceId?: string }>({});

  // Load claims
  const refreshClaims = () => {
    setClaims(getStoredClaims());
  };

  useEffect(() => {
    migrateLegacyRaisedClaims();
    refreshClaims();
    const handleClaimsChanged = () => refreshClaims();
    window.addEventListener(CLAIMS_CHANGED_EVENT, handleClaimsChanged);
    return () => window.removeEventListener(CLAIMS_CHANGED_EVENT, handleClaimsChanged);
  }, []);

  const handleEditClaim = (claim: Claim) => {
    setDrawerTab("overview");
    setSelectedClaimForDetail(claim);
    setIsCreateMode(false);
    setIsDetailDrawerOpen(true);
  };

  const handleStatusChange = (claimId: string, newStatus: ClaimStatus) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    const updated: Claim = {
      ...target,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };
    saveClaim(updated);
    refreshClaims();
  };

  const [claimGateState, setClaimGateState] = useState<{
    isOpen: boolean;
    check: PaymentGateCheckResult | null;
    target?: Claim;
    stageId?: string;
    stageName?: string;
    extraValues?: Record<string, any>;
  }>({ isOpen: false, check: null });

  const executeStageChange = (target: Claim, stageId: string, stageName?: string, extraValues?: Record<string, any>) => {
    const gateBase = getStoredClaims().find((c) => c.id === target.id) ?? target;
    const gateStageObj = wfOf(gateBase).stages.find((s) => s.id === stageId);
    const gateStageName = stageName || gateStageObj?.name || stageId;
    const gate = checkPaymentStageGate({
      recordType: "claim",
      recordId: gateBase.id,
      processId: gateBase.workflowId,
      fromStageId: gateBase.currentStageId,
      toStageId: stageId,
      targetStageCategory: (gateStageObj as any)?.stageCategory,
      targetStageName: gateStageName,
    });
    if (!gate.allowed) {
      setClaimGateState({ isOpen: true, check: gate, target: gateBase, stageId, stageName: gateStageName, extraValues });
      return;
    }
    if ((gateStageObj as any)?.stageCategory === "payment") {
      capturePaymentStageSnapshot("claim", gateBase.id, stageId);
    }
    if (extraValues && Object.keys(extraValues).length > 0) {
      // Files and amounts go onto the claim itself; only plain values are kept as free-form field values
      commitFieldValues(target.id, extraValues);
      try {
        const storedKey = `mantra_claim_fieldvalues_${target.id}`;
        const raw = localStorage.getItem(storedKey);
        const existing = raw ? JSON.parse(raw) : {};
        const plain = Object.fromEntries(Object.entries(extraValues).filter(([, v]) => v === null || typeof v !== "object"));
        localStorage.setItem(storedKey, JSON.stringify({ ...existing, ...plain }));
      } catch {}
    }
    const base = getStoredClaims().find((c) => c.id === target.id) ?? target;

    const stageObj = wfOf(base).stages.find((s) => s.id === stageId);
    const name = stageName || stageObj?.name || stageId;
    const newStatus = statusForStage(stageObj, base.status, name);

    const updated: Claim = {
      ...base,
      currentStageId: stageId,
      statusLabel: name,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };
    saveClaim(updated);
    refreshClaims();
    toast.success(`Claim moved to ${name} ✓`);
  };

  const handleStageChange = (claimId: string, stageId: string, stageName?: string) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    if (isMantraWorkflow(wfOf(target))) {
      toast.info("Mantra moves this claim.");
      return;
    }
    const stageObj = wfOf(target).stages.find((s) => s.id === stageId);
    const name = stageName || stageObj?.name || stageId;

    let storedFields: Record<string, any> = {};
    try {
      const raw = localStorage.getItem(`mantra_claim_fieldvalues_${target.id}`);
      if (raw) storedFields = JSON.parse(raw);
    } catch {}

    const mergedValues = claimFieldValues(target, storedFields);

    const missing = getMissingRequiredProcessFields({
      module: "claim",
      currentStageName: stageObj?.fullName || name,
      allFields: getAllFields("claim"),
      fieldValues: mergedValues,
    });

    if (missing.length > 0) {
      setRequiredFieldsModalState({
        isOpen: true,
        claim: target,
        targetStage: stageObj || ({ id: stageId, name } as Stage),
        missingFields: missing,
        initialValues: mergedValues,
      });
      return;
    }

    executeStageChange(target, stageId, name);
  };

  // The stage of this workflow a claim is in
  const stageOf = (claim: Claim): Stage | undefined => {
    const stages = wfOf(claim).stages;
    const key = (claim.currentStageId || "").trim().toLowerCase();
    if (key) {
      const hit = stages.find(
        (s) => s.id.toLowerCase() === key || s.name.toLowerCase() === key || (claim.statusLabel && s.name.toLowerCase() === claim.statusLabel.toLowerCase()),
      );
      if (hit) return hit;
    }
    return stages.find((s) => s.systemCategory === claim.status || s.name.toLowerCase() === (claim.status || "").toLowerCase()) || stages[0];
  };

  // Clicking a metric capsule filters the list to what it counts
  const [metricFilter, setMetricFilter] = useState<null | "open" | "query" | "unpaid" | "received">(null);
  const metricMatch = (claim: Claim): boolean => {
    if (!metricFilter) return true;
    const st = stageOf(claim);
    const closed = st?.stageCategory === "success" || st?.stageCategory === "lost";
    const pays = getAllClaimPayments().filter((p) => p.claimId === claim.id);
    if (metricFilter === "open") return !closed;
    if (metricFilter === "query") return st?.systemCategory === "in_review" || st?.systemCategory === "final_query";
    if (metricFilter === "unpaid") return !closed && claimAmounts(claim, pays).balance > 0;
    const month = new Date().toISOString().slice(0, 7);
    return pays.some((p) => (p.paymentDate || "").startsWith(month));
  };

  // Filtered claims
  const filteredClaims = useMemo(() => {
    return claims.filter((claim) => {
      if (!metricMatch(claim)) return false;
      // Tab filter
      if (selectedStatusTab === "needs_you" && !needsYou(claim)) return false;
      if (selectedStatusTab.startsWith("cat:") && (stageOf(claim)?.stageCategory || "in_progress") !== selectedStatusTab.slice(4)) return false;
      if (selectedStatusTab.startsWith("stage:") && stageOf(claim)?.id !== selectedStatusTab.slice(6)) return false;

      // Payer filter
      if (selectedPayerFilter !== "all" && claim.payer.name !== selectedPayerFilter) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesNumber = claim.claimNumber.toLowerCase().includes(q);
        const matchesPatient = claim.patientName.toLowerCase().includes(q);
        const matchesPayer = claim.payer.name.toLowerCase().includes(q) || claim.payer.payerId.toLowerCase().includes(q);
        const matchesICD = claim.diagnosisCodes.some(
          (d) => d.code.toLowerCase().includes(q) || d.description.toLowerCase().includes(q)
        );
        const matchesCPT = claim.lines.some(
          (l) => l.cptCode.toLowerCase().includes(q) || l.description.toLowerCase().includes(q)
        );
        if (!matchesNumber && !matchesPatient && !matchesPayer && !matchesICD && !matchesCPT) {
          return false;
        }
      }

      return true;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claims, selectedStatusTab, selectedPayerFilter, searchQuery, insuranceProcess, metricFilter, storeTick]);

  // Tab counts come from the selected workflow's own stages
  const catCount = (cat: string) => claims.filter((c) => (stageOf(c)?.stageCategory || "in_progress") === cat).length;
  const statusOptions = [
    { label: `All claims (${claims.length})`, value: "all" },
    { label: `Needs you (${claims.filter(needsYou).length})`, value: "needs_you" },
    // Stages belong to one workflow, so the stage filter is only offered when one workflow is selected
    ...(isAllWorkflows ? [] : insuranceProcess.stages.map((st) => ({
      label: `${st.name} (${claims.filter((c) => stageOf(c)?.id === st.id).length})`,
      value: `stage:${st.id}`,
    }))),
  ];

  // Metric capsules, for the claims in the selected workflow
  const metrics = useMemo(() => {
    const byClaim = new Map<string, ReturnType<typeof getAllClaimPayments>>();
    for (const p of getAllClaimPayments()) byClaim.set(p.claimId!, [...(byClaim.get(p.claimId!) || []), p]);
    const month = new Date().toISOString().slice(0, 7);
    let open = 0, inQuery = 0, approvedUnpaid = 0, receivedMonth = 0;
    for (const c of claims) {
      const st = stageOf(c);
      const pays = byClaim.get(c.id) || [];
      const a = claimAmounts(c, pays);
      const closed = st?.stageCategory === "success" || st?.stageCategory === "lost";
      if (!closed) open++;
      if (st?.systemCategory === "in_review" || st?.systemCategory === "final_query") inQuery++;
      if (!closed) approvedUnpaid += a.balance;
      receivedMonth += pays.filter((p) => (p.paymentDate || "").startsWith(month)).reduce((n, p) => n + p.amount, 0);
    }
    const m = (n: number) => claimMoney({ region: claims[0]?.region ?? "IN" }, n);
    return [
      { id: "open", label: "Open", value: open },
      { id: "query", label: "In query", value: inQuery },
      { id: "unpaid", label: "Approved, unpaid", value: m(approvedUnpaid) },
      { id: "received", label: "Received this month", value: m(receivedMonth) },
    ].map((it) => ({
      ...it,
      isActive: metricFilter === it.id,
      onClick: () => { setMetricFilter((cur) => (cur === it.id ? null : (it.id as typeof metricFilter))); setCurrentPage(1); },
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claims, storeTick, allClaims, metricFilter]);

  // Unique payers for filter dropdown
  const uniquePayers = useMemo(() => {
    const set = new Set<string>();
    claims.forEach((c) => set.add(c.payer.name));
    return Array.from(set);
  }, [claims]);

  const getStatusBadge = (status: ClaimStatus) => {
    switch (status) {
      case "Paid":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-success-50 text-success-fg-700 border border-success-200/80 whitespace-nowrap">Paid</span>;
      case "Accepted":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary-50 text-primary-fg-700 border border-primary-200/80 whitespace-nowrap">Accepted</span>;
      case "Submitted":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent-indigo-50 text-accent-indigo-fg-700 border border-accent-indigo-200/80 whitespace-nowrap">Submitted (837P)</span>;
      case "Ready to Submit":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-warning-50 text-warning-fg-700 border border-warning-200/80 whitespace-nowrap">Ready to Submit</span>;
      case "Under Review":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent-purple-50 text-accent-purple-fg-700 border border-accent-purple-200/80 whitespace-nowrap">Under Review</span>;
      case "Draft":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-muted text-fg-secondary border border-line whitespace-nowrap">Draft</span>;
      case "Rejected":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-danger-50 text-danger-fg-700 border border-danger-200 whitespace-nowrap">Rejected</span>;
      case "Cancelled":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-muted text-fg-tertiary border border-line whitespace-nowrap">Cancelled</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-muted text-fg-secondary whitespace-nowrap">{status}</span>;
    }
  };

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const totalPages = Math.max(1, Math.ceil(filteredClaims.length / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, filteredClaims.length);
  const paginatedClaims = filteredClaims.slice(startIndex, endIndex);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7 max-md:flex max-md:flex-col max-md:gap-3 max-md:space-y-0">
        {/* Top Header */}
        <PageHeader
          title={isProcessFixed && insuranceProcess.name ? insuranceProcess.name : "Insurance & Claims"}
        />


        {/* Filter and Search Bar powered by PageTopBar */}
        <PageTopBar
          className="max-md:-order-1"
          isBottomPanelAttached={false}
          modes={[
            { id: "claims", label: "All claims", badge: getStoredClaims().length },
            { id: "payers", label: "All payers", badge: payerRows.length },
          ]}
          activeMode={pageTab}
          onModeChange={(m) => setPageTab(m as "claims" | "payers")}
          searchQuery={pageTab === "payers" ? payerSearch : searchQuery}
          onSearchChange={(v) => {
            if (pageTab === "payers") { setPayerSearch(v); return; }
            setSearchQuery(v);
            setCurrentPage(1);
          }}
          searchPlaceholder={pageTab === "payers" ? "Search payers" : "Search"}
          secondaryActions={
            <div className="flex items-center gap-2">
              {pageTab !== "payers" && (
                <select
                  value={selectedPayerFilter}
                  onChange={(e) => {
                    setSelectedPayerFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-[36px] text-xs px-3 bg-surface border border-border rounded-xl font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <option value="all">All Payers</option>
                  {uniquePayers.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => setElgDrawer({})}
                data-testid="verify-eligibility-claims-page"
                className="inline-flex h-[36px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle cursor-pointer shadow-2xs shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verify eligibility</span>
              </button>
            </div>
          }
          leftElement={pageTab === "payers" ? undefined :
            <div className="relative shrink-0">
              {isProcessFixed ? (
                <div
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-subtle border border-line-alt rounded-lg text-xs font-semibold text-fg-soft-alt2 select-none cursor-default"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                  title={`Fixed workflow: ${insuranceProcess.name}`}
                >
                  <span className="truncate max-w-[220px]">{insuranceProcess.name}</span>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setShowWorkflowMenu((v) => !v)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-subtle hover:bg-surface-muted-alt border border-line-alt rounded-lg text-xs font-medium text-fg-secondary-alt transition-colors cursor-pointer"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                    title="Select claim workflow"
                    data-testid="claim-workflow-select"
                  >
                    <span className="truncate max-w-[220px] font-semibold text-fg-soft-alt2">{isAllWorkflows ? "All workflows" : insuranceProcess.name}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt shrink-0" />
                  </button>
                  {showWorkflowMenu && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowWorkflowMenu(false)} />
                      <div className="absolute top-full left-0 mt-1.5 w-96 bg-surface border border-line-alt rounded-xl shadow-xl z-50 py-1.5 overflow-hidden" data-testid="workflow-dropdown-menu">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProcessFilter(ALL_WORKFLOWS);
                            try { localStorage.setItem(workflowPrefKey, ALL_WORKFLOWS); } catch {}
                            setSelectedStatusTab("all");
                            setCurrentPage(1);
                            setShowWorkflowMenu(false);
                          }}
                          data-testid="workflow-all"
                          className={`w-full text-left px-3.5 py-2.5 text-xs transition-colors flex items-center justify-between gap-3 cursor-pointer ${isAllWorkflows ? "bg-primary-50/80 text-primary-fg-600 font-semibold" : "text-fg-secondary-alt hover:bg-surface-subtle"}`}
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          <span className="leading-snug">All workflows</span>
                          <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-fg-tertiary">{allClaims.length}</span>
                          {isAllWorkflows && <Check className="w-3.5 h-3.5 text-primary-fg-600 shrink-0" />}
                        </button>
                        {insuranceProcesses.map((proc) => {
                          const active = !isAllWorkflows && proc.id === insuranceProcess.id;
                          const mantra = isMantraWorkflow(proc);
                          return (
                            <button
                              key={proc.id}
                              type="button"
                              onClick={() => {
                                setSelectedProcessFilter(proc.id);
                                try { localStorage.setItem(workflowPrefKey, proc.id); } catch {}
                                setSelectedStatusTab("all");
                                setCurrentPage(1);
                                setShowWorkflowMenu(false);
                              }}
                              className={`w-full text-left px-3.5 py-2.5 text-xs transition-colors flex items-center justify-between gap-3 cursor-pointer ${active ? "bg-primary-50/80 text-primary-fg-600 font-semibold" : "text-fg-secondary-alt hover:bg-surface-subtle"}`}
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <span className="leading-snug">{proc.name}</span>
                              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${mantra ? "bg-accent-violet-50 text-accent-violet-fg-700" : "bg-surface-muted text-fg-tertiary"}`}>
                                {mantra ? "Mantra managed" : "You manage"}
                              </span>
                              {active && <Check className="w-3.5 h-3.5 text-primary-fg-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          }
          primaryAction={pageTab === "payers" ? {
            label: "Add Payer",
            icon: <Plus className="w-4 h-4" />,
            onClick: () => setPayerDrawer({ open: true, payer: null }),
          } : {
            label: "New claim",
            icon: <Plus className="w-4 h-4" />,
            onClick: () => {
              setCreateSeed({});
              setIsCreateOpen(true);
            },
          }}
          afterPrimaryAction={
            pageTab !== "payers" ? (
              <div className="flex items-center gap-2">
                <Tooltip text="Export Claims">
                  <button
                    type="button"
                    onClick={() => setShowExportModal(true)}
                    className="p-2 h-[36px] w-[36px] flex items-center justify-center rounded-lg text-fg-muted-alt hover:text-fg-alt hover:bg-surface-muted-alt border border-border bg-surface transition-colors shrink-0 cursor-pointer shadow-2xs"
                    aria-label="Export Claims"
                    title="Export Claims"
                  >
                    <Download className="w-4 h-4 text-fg-tertiary" />
                  </button>
                </Tooltip>
                {!isAllWorkflows && <WorkflowGearDropdown
                  entityType="insurance"
                  processId={insuranceProcess.id}
                  processName={insuranceProcess.name}
                  readOnly={insuranceProcess.source === "system"}
                  buttonClassName="p-2 h-[36px] w-[36px] flex items-center justify-center rounded-lg text-fg-muted-alt hover:text-fg-alt hover:bg-surface-muted-alt border border-border bg-surface transition-colors shrink-0 cursor-pointer shadow-2xs"
                />}
              </div>
            ) : undefined
          }
        />

        {pageTab === "payers" && (
          <>
            <ClaimsPayersTab rows={payerRows} search={payerSearch} onOpen={(p) => setPayerDrawer({ open: true, payer: p })} />
            <PayerDrawer
              isOpen={payerDrawer.open}
              payer={payerDrawer.payer}
              patients={payerDrawer.payer?.patients}
              claims={payerDrawer.payer?.claims}
              onClose={() => setPayerDrawer({ open: false, payer: null })}
            />
          </>
        )}

        {pageTab === "claims" && <MetricCapsuleRow items={metrics} />}

        {showClinic && <ClinicSettingsDrawer onClose={() => setShowClinic(false)} />}
        {showDirectory && <InsurerDirectoryDrawer onClose={() => setShowDirectory(false)} />}

        {/* Unified DataExportModal */}
        <DataExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          title="Export Claims"
          subtitle="Export 837P and CMS-1500 insurance claims with payer, diagnosis, and billing details"
          data={claims}
          filenamePrefix="insurance_claims"
          dateFieldKey="serviceDate"
          dateLabel="Service Date"
          statusFieldKey="status"
          statusLabel="Claim Status"
          statusOptions={[
            { label: "Ready to Submit", value: "ready" },
            { label: "Submitted", value: "submitted" },
            { label: "Paid", value: "paid" },
            { label: "Draft", value: "draft" },
          ]}
          allFields={[
            { key: "claimNumber", label: "Claim #", getValue: (c) => c.claimNumber },
            { key: "patientName", label: "Client / Patient", getValue: (c) => c.patientName },
            { key: "insurancePayer", label: "Insurance Payer", getValue: (c) => c.payer?.name || "" },
            { key: "policyNumber", label: "Policy #", getValue: (c) => c.insuredId || "" },
            { key: "serviceDate", label: "Service Date", getValue: (c) => fmtDate(c.serviceDate) },
            { key: "totalAmount", label: "Total Billed", getValue: (c) => claimMoney(c, c.totalCharge) },
            { key: "status", label: "Status", getValue: (c) => c.status },
            { key: "cptCodes", label: "CPT Codes", getValue: (c) => (c.lines || []).map((x) => x.cptCode).join("; ") },
            { key: "icd10Codes", label: "ICD-10 Diagnoses", getValue: (c) => (c.diagnosisCodes || []).map((x) => x.code).join("; ") },
          ]}
        />

        {/* Claims Table View Connected with TableComponent */}
        {pageTab === "claims" && (() => {
          const payByClaim = new Map<string, ReturnType<typeof getAllClaimPayments>>();
          for (const p of getAllClaimPayments()) payByClaim.set(p.claimId!, [...(payByClaim.get(p.claimId!) || []), p]);
          const amounts = (c: Claim) => claimAmounts(c, payByClaim.get(c.id) || []);
          // Below 1360px wide the two money columns that are empty most of the time start hidden (column menu brings them back)
          const narrow = typeof window !== "undefined" && window.innerWidth < 1360;
          const num = "font-mono tabular-nums text-[11px] text-fg-soft";
          const dash = <span className="text-fg-faint">—</span>;
          const age = (c: Claim) => Math.max(0, Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 86400000));
          const claimColumns: TableColumn<Claim>[] = [
            {
              id: "claimNumber", header: "Claim ID", align: "left", width: 104,
              render: (claim) => (
                <button type="button" onClick={() => { setDrawerTab("overview"); setSelectedClaimForDetail(claim); setIsDetailDrawerOpen(true); }}
                  className="font-mono font-bold text-brand-fg hover:underline text-[11px] tracking-tighter cursor-pointer text-left transition-colors">
                  {claim.claimNumber}
                </button>
              ),
            },
            {
              id: "patientName", header: "Patient", align: "left", maxWidth: 140,
              render: (claim) => (
                <button type="button" onClick={() => handleEditClaim(claim)} title={claim.patientName}
                  className="max-w-[110px] truncate font-semibold text-brand-fg hover:underline text-xs cursor-pointer text-left" style={{ fontFamily: "Outfit, sans-serif" }}>
                  {claim.patientName}
                </button>
              ),
            },
            {
              id: "payer", header: "Insurer", align: "left",
              render: (claim) => <span className="whitespace-nowrap text-xs font-medium text-fg-secondary" title={claim.payer.name}>{claim.payer.name}</span>,
            },
            { id: "tpa", header: "TPA", align: "left", maxWidth: 110, defaultVisible: false, render: (claim) => (claim.tpaName ? <span className="inline-block max-w-[100px] truncate text-xs text-fg-secondary">{claim.tpaName}</span> : dash) },
            {
              id: "stage", header: "Stage", align: "left",
              render: (claim) => {
                const st = stageOf(claim);
                return (
                  <div onClick={(e) => e.stopPropagation()}>
                    <SegmentedStageBar
                      stages={wfOf(claim).stages}
                      currentStageName={st?.name}
                      currentStageId={st?.id}
                      interactive={!isMantraWorkflow(wfOf(claim))}
                      onStageSelect={(s) => handleStageChange(claim.id, s.id, s.name)}
                    />
                  </div>
                );
              },
            },
            { id: "age", header: "Age", align: "right", defaultVisible: false, render: (claim) => <span className={num} title="Days since created">{age(claim)}d</span> },
            {
              id: "invoice", header: "Invoice", align: "left", defaultVisible: false,
              render: (claim) => (claim.invoiceNumber || claim.invoiceId ? <span className="block max-w-[76px] truncate font-mono text-xs text-fg-secondary" title={claim.invoiceNumber || claim.invoiceId}>{claim.invoiceNumber || claim.invoiceId}</span> : dash),
            },
            { id: "serviceDate", header: "Service date", align: "left", defaultVisible: false, render: (claim) => <span className="font-mono text-xs text-fg-tertiary">{fmtDate(claim.serviceDate)}</span> },
            { id: "claimType", header: "Claim type", align: "left", defaultVisible: false, render: (claim) => <span className="text-xs text-fg-secondary">{claim.claimType || "—"}</span> },
            { id: "created", header: "Created", align: "left", defaultVisible: false, render: (claim) => <span className="font-mono text-xs text-fg-tertiary">{fmtDate(claim.createdAt)}</span> },
            {
              id: "lastActivity",
              header: "Last Activity",
              align: "left",
              render: (claim) => (
                <TableActivityCell
                  clientId={claim.clientId || claim.patientId || ""}
                  claimId={claim.id}
                  appointmentId={claim.appointmentId ? String(claim.appointmentId) : undefined}
                  defaultAssignee={isMantraWorkflow(workflowOfClaim(claim, insuranceProcesses)) ? "Mantra" : claim.renderingProviderName}
                  onOpenActivity={() => {
                    setDrawerTab("overview");
                    setSelectedClaimForDetail(claim);
                    setIsDetailDrawerOpen(true);
                  }}
                />
              ),
            },
            {
              id: "responsible",
              header: "Responsible",
              align: "left",
              render: (claim) => {
                const label = isMantraWorkflow(workflowOfClaim(claim, insuranceProcesses))
                  ? "Mantra"
                  : claim.renderingProviderName || (claim as any).renderingProvider || (claim as any).responsible || claim.billingProviderName || "—";
                return <span className="whitespace-nowrap text-xs text-fg-secondary">{label}</span>;
              },
            },
          ];

          const claimRowActions: TableRowAction<Claim>[] = [
            {
              label: "Edit Claim",
              icon: <Pencil className="w-3.5 h-3.5" />,
              onClick: (claim) => handleEditClaim(claim),
            },
            {
              label: "Verify eligibility",
              icon: <ShieldCheck className="w-3.5 h-3.5" />,
              onClick: (claim) =>
                setElgDrawer({
                  clientId: claim.clientId || claim.patientId,
                  clientInsuranceId: claim.insuranceId,
                  claimId: claim.id,
                  serviceDate: claim.serviceDate,
                  providerId: (claim as any).providerId,
                }),
            },
            // Already-sent claims keep their transmission status; unsent ones go straight to the form below
            {
              label: "View Status",
              icon: <Send className="w-3.5 h-3.5" />,
              onClick: (claim: Claim) => setActiveStatusClaim(claim),
              hidden: (claim: Claim) => isMantraWorkflow(wfOf(claim)) || ["Ready to Submit", "Draft"].includes(claim.status),
            },
            {
              label: "View CMS-1500 Form",
              icon: <Eye className="w-3.5 h-3.5" />,
              onClick: (claim) => setActiveCMS1500Claim(claim),
              hidden: (claim: Claim) => claim.region === "IN",
            },
          ];

          return (
            <TableComponent
              data={filteredClaims}
              columns={claimColumns}
              getRowId={(claim) => claim.id}
              rowActions={claimRowActions}
              selectedIds={new Set(selectedClaimIds)}
              onSelectionChange={(ids) => setSelectedClaimIds(Array.from(ids) as string[])}
              defaultRowsPerPage={20}
              emptyMessage="No insurance claims found matching your filters."
            />
          );
        })()}


        {/* Claim Submission Modal (Electronic 837P or Manual CMS-1500) */}
        <ClaimSubmissionModal
          claim={activeSubmissionClaim}
          isOpen={!!activeSubmissionClaim}
          onClose={() => setActiveSubmissionClaim(null)}
          onOpenCMS1500={(c) => setActiveCMS1500Claim(c)}
          onSubmissionSuccess={() => refreshClaims()}
        />

        {/* Clearinghouse Transmission Status Modal */}
        <ClaimStatusModal
          claim={activeStatusClaim}
          isOpen={!!activeStatusClaim}
          onClose={() => setActiveStatusClaim(null)}
          onOpenCMS1500={(c) => setActiveCMS1500Claim(c)}
        />

        {/* CMS-1500 Form Modal */}
        <CMS1500Modal
          claim={activeCMS1500Claim}
          isOpen={!!activeCMS1500Claim}
          onClose={() => setActiveCMS1500Claim(null)}
        />

        {/* Create Claim: the one place claim details are filled and raised to the claims team */}
        <CreateClaimDrawer
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          initialAppointmentId={createSeed.appointmentId}
          initialClientId={createSeed.clientId}
          initialInvoiceId={createSeed.invoiceId}
          initialWorkflowId={isAllWorkflows ? undefined : insuranceProcess.id}
          onClaimCreated={(c, autoOpenSubmit) => {
            refreshClaims();
            // Follow the claim into its workflow so it is visible
            const wf = workflowOfClaim(c, insuranceProcesses);
            if (!isAllWorkflows && wf.id !== insuranceProcess.id) setSelectedProcessFilter(wf.id);
            if (autoOpenSubmit) {
              // "Submit it yourself" goes straight to the CMS-1500 form (preview only, nothing is marked submitted)
              setActiveCMS1500Claim(c);
            }
          }}
        />

        {/* Claim Detail Drawer (Standard Architecture: Draggable Sections + Activity Feed + Documents) */}
        <ClaimDetailDrawer
          isOpen={isDetailDrawerOpen}
          isCreateMode={isCreateMode}
          onClose={() => {
            setIsDetailDrawerOpen(false);
            setIsCreateMode(false);
            setSelectedClaimForDetail(null);
          }}
          claim={selectedClaimForDetail}
          initialTab={drawerTab}
          onClaimCreated={() => {
            refreshClaims();
          }}
          onEditClaim={(c) => {
            setSelectedClaimForDetail(c);
            setIsCreateMode(false);
            setIsDetailDrawerOpen(true);
          }}
          onOpenCMS1500={(c) => setActiveCMS1500Claim(c)}
        />

        {/* Required Fields Modal when stage changes */}
        <RequiredFieldsModal
          isOpen={requiredFieldsModalState.isOpen}
          onClose={() => setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }))}
          clientName={requiredFieldsModalState.claim?.patientName || "Claim"}
          clientId={requiredFieldsModalState.claim?.patientId || ""}
          processName="Insurance Process"
          targetStageName={requiredFieldsModalState.targetStage?.name || ""}
          missingFields={requiredFieldsModalState.missingFields}
          allFields={getAllFields("claim")}
          initialValues={requiredFieldsModalState.initialValues}
          onConfirm={(filledValues) => {
            if (requiredFieldsModalState.claim && requiredFieldsModalState.targetStage) {
              executeStageChange(
                requiredFieldsModalState.claim,
                requiredFieldsModalState.targetStage.id,
                requiredFieldsModalState.targetStage.name,
                filledValues
              );
            }
            setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }));
          }}
        />
        <EligibilityDrawer
          isOpen={!!elgDrawer}
          clientId={elgDrawer?.clientId}
          clientInsuranceId={elgDrawer?.clientInsuranceId}
          claimId={elgDrawer?.claimId}
          serviceDate={elgDrawer?.serviceDate}
          providerId={elgDrawer?.providerId}
          onClose={() => setElgDrawer(null)}
          onSaved={() => refreshClaims()}
        />
        <PaymentGateModal
          isOpen={claimGateState.isOpen}
          check={claimGateState.check}
          recordType="claim"
          recordId={claimGateState.target?.id || ""}
          onClose={() => setClaimGateState({ isOpen: false, check: null })}
          onResolved={() => {
            const { target, stageId, stageName, extraValues } = claimGateState;
            setClaimGateState({ isOpen: false, check: null });
            if (target && stageId) {
              executeStageChange(target, stageId, stageName, extraValues);
            }
          }}
        />
      </div>
    </div>
  );
}
