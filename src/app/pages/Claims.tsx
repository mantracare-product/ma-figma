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
} from "lucide-react";
import { toast } from "sonner";
import Button from "../components/ui/Button";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import { Tooltip } from "../components/ui/Tooltip";
import { DataExportModal } from "../components/common/DataExportModal";
import WorkflowGearDropdown from "../components/workflow/WorkflowGearDropdown";
import { TableComponent, TableColumn, TableRowAction } from "../components/ui/TableComponent";
import {
  Claim,
  ClaimStatus,
  getStoredClaims,
  CLAIMS_CHANGED_EVENT,
  saveClaim,
  claimMoney,
} from "../../lib/claimsStore";
import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses, PROCESS_STORE_EVENT, Stage } from "../../lib/useProcessStore";
import { needsYou } from "../../lib/claimRaise";
import { getClaimWorkflows, isMantraWorkflow, workflowOfClaim, migrateLegacyRaisedClaims } from "../../lib/claimWorkflows";
import { getCredits, CREDITS_CHANGED_EVENT } from "../../lib/claimCredits";
import CreateClaimDrawer from "../components/claims/CreateClaimDrawer";
import ClaimCreditsDrawer from "../components/claims/ClaimCreditsDrawer";
import ClaimSubmissionModal from "../components/claims/ClaimSubmissionModal";
import ClaimStatusModal from "../components/claims/ClaimStatusModal";
import CMS1500Modal from "../components/claims/CMS1500Modal";
import ClaimProgressBar from "../components/claims/ClaimProgressBar";
import ClaimDetailDrawer from "../components/claims/ClaimDetailDrawer";
import { InfoTooltip } from "../components/help/InfoTooltip";
import RequiredFieldsModal from "../components/deals/RequiredFieldsModal";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../lib/processFieldValidation";
import { useFieldRegistry } from "../context/FieldRegistryContext";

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
  const [showCredits, setShowCredits] = useState(false);
  const [credits, setCredits] = useState(getCredits());
  useEffect(() => {
    const sync = () => setCredits(getCredits());
    window.addEventListener(CREDITS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CREDITS_CHANGED_EVENT, sync);
  }, []);

  const [selectedProcessFilter, setSelectedProcessFilter] = useState<string>("");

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
      // Keep the user's pick; only fall back to the first workflow when nothing valid is selected
      setSelectedProcessFilter((cur) => (cur && insuranceProcesses.some((p) => p.id === cur) ? cur : insuranceProcesses[0].id));
    }
  }, [location.search, insuranceProcesses]);

  const insuranceProcess = useMemo(() => {
    if (selectedProcessFilter) {
      const found = insuranceProcesses.find((p) => p.id === selectedProcessFilter);
      if (found) return found;
    }
    return insuranceProcesses[0] || DEFAULT_ENTITY_PROCESSES.insurance;
  }, [insuranceProcesses, selectedProcessFilter]);

  const mantraManaged = isMantraWorkflow(insuranceProcess);
  // Each workflow shows only the claims that follow it
  const claims = useMemo(
    () => allClaims.filter((c) => workflowOfClaim(c, insuranceProcesses).id === insuranceProcess.id),
    [allClaims, insuranceProcesses, insuranceProcess.id],
  );

  // Modals state
  const [isCreateMode, setIsCreateMode] = useState(false);
  const [activeSubmissionClaim, setActiveSubmissionClaim] = useState<Claim | null>(null);
  const [activeStatusClaim, setActiveStatusClaim] = useState<Claim | null>(null);
  const [activeCMS1500Claim, setActiveCMS1500Claim] = useState<Claim | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedClaimForDetail, setSelectedClaimForDetail] = useState<Claim | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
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

  const executeStageChange = (target: Claim, stageId: string, stageName?: string, extraValues?: Record<string, any>) => {
    if (extraValues && Object.keys(extraValues).length > 0) {
      try {
        const storedKey = `mantra_claim_fieldvalues_${target.id}`;
        const raw = localStorage.getItem(storedKey);
        const existing = raw ? JSON.parse(raw) : {};
        localStorage.setItem(storedKey, JSON.stringify({ ...existing, ...extraValues }));
      } catch {}
    }

    const stageObj = insuranceProcess.stages.find((s) => s.id === stageId);
    const name = stageName || stageObj?.name || stageId;

    let newStatus: ClaimStatus = target.status;
    const lower = name.toLowerCase();
    const BY_CATEGORY: Record<string, ClaimStatus> = {
      draft: "Draft", verified_coverage: "Accepted", preauth: "Ready to Submit", ready: "Ready to Submit",
      submitted: "Submitted", in_review: "Under Review", paid: "Paid", denied: "Rejected", failed: "Rejected",
    };
    const byCat = stageObj?.systemCategory ? BY_CATEGORY[stageObj.systemCategory] : undefined;
    if (byCat) newStatus = byCat;
    else if (lower.includes("paid")) newStatus = "Paid";
    else if (lower.includes("accept") || lower.includes("verified")) newStatus = "Accepted";
    else if (lower.includes("submit")) newStatus = "Submitted";
    else if (lower.includes("review")) newStatus = "Under Review";
    else if (lower.includes("ready") || lower.includes("pending")) newStatus = "Ready to Submit";
    else if (lower.includes("reject") || lower.includes("fail") || lower.includes("denied")) newStatus = "Rejected";
    else if (lower.includes("draft")) newStatus = "Draft";

    const updated: Claim = {
      ...target,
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
    if (mantraManaged) {
      toast.info("Mantra moves this claim.");
      return;
    }
    const stageObj = insuranceProcess.stages.find((s) => s.id === stageId);
    const name = stageName || stageObj?.name || stageId;

    let storedFields: Record<string, any> = {};
    try {
      const raw = localStorage.getItem(`mantra_claim_fieldvalues_${target.id}`);
      if (raw) storedFields = JSON.parse(raw);
    } catch {}

    const mergedValues = {
      ...storedFields,
      client_name: target.patientName,
      patient_name: target.patientName,
      claim_number: target.claimNumber,
      service_date: target.serviceDate,
      billed_amount: target.totalCharge,
      patient_phone: target.patientPhone,
      patient_dob: target.patientDob,
      policy_number: target.insuredId,
      group_number: target.groupNumber,
      payer_name: target.payer?.name,
    };

    const missing = getMissingRequiredProcessFields({
      module: "claim",
      currentStageName: name,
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
    const stages = insuranceProcess.stages;
    const key = (claim.currentStageId || "").trim().toLowerCase();
    if (key) {
      const hit = stages.find(
        (s) => s.id.toLowerCase() === key || s.name.toLowerCase() === key || (claim.statusLabel && s.name.toLowerCase() === claim.statusLabel.toLowerCase()),
      );
      if (hit) return hit;
    }
    return stages.find((s) => s.systemCategory === claim.status || s.name.toLowerCase() === (claim.status || "").toLowerCase()) || stages[0];
  };

  // Filtered claims
  const filteredClaims = useMemo(() => {
    return claims.filter((claim) => {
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
  }, [claims, selectedStatusTab, selectedPayerFilter, searchQuery, insuranceProcess]);

  // Tab counts come from the selected workflow's own stages
  const catCount = (cat: string) => claims.filter((c) => (stageOf(c)?.stageCategory || "in_progress") === cat).length;
  const statusOptions = [
    { label: `All claims (${claims.length})`, value: "all" },
    { label: `Needs you (${claims.filter(needsYou).length})`, value: "needs_you" },
    ...insuranceProcess.stages.map((st) => ({
      label: `${st.name} (${claims.filter((c) => stageOf(c)?.id === st.id).length})`,
      value: `stage:${st.id}`,
    })),
  ];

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
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 w-full space-y-7">
        {/* Top Header */}
        <PageHeader
          title={isProcessFixed && insuranceProcess.name ? insuranceProcess.name : "Insurance & Claims"}
          subtitle={isProcessFixed && insuranceProcess.name ? `Manage ${insuranceProcess.name} lifecycle` : "Track every claim from visit to payment."}
        />

        {/* Filter and Search Bar powered by PageTopBar */}
        <PageTopBar
          isBottomPanelAttached={true}
          searchQuery={searchQuery}
          onSearchChange={(v) => {
            setSearchQuery(v);
            setCurrentPage(1);
          }}
          searchPlaceholder="Search by Claim #, Patient Name, Insurance Payer, ICD-10 or CPT code..."
          filterPresets={[
            {
              id: "all",
              label: "All claims",
              count: claims.length,
              isActive: selectedStatusTab === "all",
              onClick: () => {
                setSelectedStatusTab("all");
                setCurrentPage(1);
              },
            },
            {
              id: "needs_you",
              label: "Needs you",
              count: claims.filter(needsYou).length,
              isActive: selectedStatusTab === "needs_you",
              onClick: () => {
                setSelectedStatusTab("needs_you");
                setCurrentPage(1);
              },
            },
            {
              id: "cat:in_progress",
              label: "In progress",
              count: catCount("in_progress"),
              isActive: selectedStatusTab === "cat:in_progress",
              onClick: () => {
                setSelectedStatusTab("cat:in_progress");
                setCurrentPage(1);
              },
            },
            {
              id: "cat:success",
              label: "Completed",
              count: catCount("success"),
              isActive: selectedStatusTab === "cat:success",
              onClick: () => {
                setSelectedStatusTab("cat:success");
                setCurrentPage(1);
              },
            },
            {
              id: "cat:lost",
              label: "Rejected",
              count: catCount("lost"),
              isActive: selectedStatusTab === "cat:lost",
              onClick: () => {
                setSelectedStatusTab("cat:lost");
                setCurrentPage(1);
              },
            },
          ]}
          filterFields={[
            {
              id: "query",
              label: "Patient Name / Claim #",
              type: "text",
              placeholder: "Filter by patient or ID...",
              value: searchQuery,
              onChange: (val) => {
                setSearchQuery(val || "");
                setCurrentPage(1);
              },
            },
            {
              id: "status",
              label: "Claim Status",
              type: "select",
              value: selectedStatusTab,
              onChange: (val) => {
                setSelectedStatusTab(val || "all");
                setCurrentPage(1);
              },
              options: statusOptions,
            },
            {
              id: "payer",
              label: "Insurance Payer",
              type: "select",
              value: selectedPayerFilter,
              onChange: (val) => {
                setSelectedPayerFilter(val || "all");
                setCurrentPage(1);
              },
              options: [
                { label: "All Payers", value: "all" },
                ...uniquePayers.map((p) => ({ label: p, value: p })),
              ],
            },
          ]}
          secondaryActions={
            <div className="flex items-center gap-2">
              <select
                value={selectedStatusTab}
                onChange={(e) => {
                  setSelectedStatusTab(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-[36px] text-xs px-3 bg-surface border border-border rounded-xl font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>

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
            </div>
          }
          leftElement={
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
                    <span className="truncate max-w-[220px] font-semibold text-fg-soft-alt2">{insuranceProcess.name}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt shrink-0" />
                  </button>
                  {showWorkflowMenu && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowWorkflowMenu(false)} />
                      <div className="absolute top-full left-0 mt-1.5 w-80 bg-surface border border-line-alt rounded-xl shadow-xl z-50 py-1.5 overflow-hidden">
                        {insuranceProcesses.map((proc) => {
                          const active = proc.id === insuranceProcess.id;
                          const mantra = isMantraWorkflow(proc);
                          return (
                            <button
                              key={proc.id}
                              type="button"
                              onClick={() => {
                                setSelectedProcessFilter(proc.id);
                                setSelectedStatusTab("all");
                                setCurrentPage(1);
                                setShowWorkflowMenu(false);
                              }}
                              className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between gap-3 cursor-pointer ${active ? "bg-primary-50/80 text-primary-fg-600 font-semibold" : "text-fg-secondary-alt hover:bg-surface-subtle"}`}
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <span className="truncate">{proc.name}</span>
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
          primaryAction={{
            label: "Create Claim",
            icon: <Plus className="w-4 h-4" />,
            onClick: () => {
              setCreateSeed({});
              setIsCreateOpen(true);
            },
          }}
          afterPrimaryAction={
            <div className="flex items-center gap-2">
              {!mantraManaged && (
                <Tooltip text="Credits pay for one-click steps like eligibility checks and claim submission">
                  <button
                    type="button"
                    onClick={() => setShowCredits(true)}
                    className="h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-fg-secondary shadow-2xs hover:bg-surface-subtle cursor-pointer"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                    data-testid="credits-chip"
                  >
                    <Coins className="w-3.5 h-3.5 text-warning-fg-500" /> {credits} credits
                  </button>
                </Tooltip>
              )}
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
              <WorkflowGearDropdown
                entityType="insurance"
                processId={insuranceProcess.id}
                processName={insuranceProcess.name}
                readOnly={insuranceProcess.source === "system"}
                buttonClassName="p-2 h-[36px] w-[36px] flex items-center justify-center rounded-lg text-fg-muted-alt hover:text-fg-alt hover:bg-surface-muted-alt border border-border bg-surface transition-colors shrink-0 cursor-pointer shadow-2xs"
              />
            </div>
          }
        />

        <ClaimCreditsDrawer isOpen={showCredits} onClose={() => setShowCredits(false)} />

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
            { key: "serviceDate", label: "Service Date", getValue: (c) => c.serviceDate },
            { key: "totalAmount", label: "Total Billed", getValue: (c) => claimMoney(c, c.totalCharge) },
            { key: "status", label: "Status", getValue: (c) => c.status },
            { key: "cptCodes", label: "CPT Codes", getValue: (c) => (c.lines || []).map((x) => x.cptCode).join("; ") },
            { key: "icd10Codes", label: "ICD-10 Diagnoses", getValue: (c) => (c.diagnosisCodes || []).map((x) => x.code).join("; ") },
          ]}
        />

        {/* Claims Table View Connected with TableComponent */}
        {(() => {
          const claimColumns: TableColumn<Claim>[] = [
            {
              id: "claimNumber",
              header: "Claim ID",
              align: "left",
              render: (claim) => (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClaimForDetail(claim);
                    setIsDetailDrawerOpen(true);
                  }}
                  className="font-mono font-bold text-brand-fg hover:underline text-xs cursor-pointer text-left transition-colors"
                  title="Click to view claim details, custom fields & activity"
                >
                  {claim.claimNumber}
                </button>
              ),
            },
            {
              id: "title",
              header: "Title",
              align: "left",
              render: (claim) => {
                const clientName = claim.patientName || "Client";
                const dateStr = claim.serviceDate || (claim.createdAt ? claim.createdAt.slice(0, 10) : "2026-10-15");
                const titleStr = `${clientName}_Claim_${dateStr}`;
                return (
                  <span
                    className="font-medium text-xs text-fg-soft truncate max-w-[220px] inline-block"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                    title={titleStr}
                  >
                    {titleStr}
                  </span>
                );
              },
            },
            {
              id: "stage",
              header: "Stages",
              align: "center",
              render: (claim) => {
                const stages = insuranceProcess.stages;
                const stageKey = (claim.currentStageId || "").trim();
                const matchedStage = stageKey
                  ? stages.find(
                      (s) =>
                        s.id.toLowerCase() === stageKey.toLowerCase() ||
                        s.name.toLowerCase() === stageKey.toLowerCase() ||
                        (claim.statusLabel && s.name.toLowerCase() === claim.statusLabel.toLowerCase())
                    )
                  : (stages.find((s) => s.systemCategory === claim.status || s.name.toLowerCase() === (claim.status || "").toLowerCase()) || stages[0]);

                return (
                  <div className="flex items-center justify-center">
                    <ClaimProgressBar
                      status={claim.status}
                      currentStageId={claim.currentStageId || matchedStage?.id}
                      stages={insuranceProcess.stages}
                      onStatusChange={(stageId, stageName) => handleStageChange(claim.id, stageId, stageName)}
                      interactive={!mantraManaged}
                      claimId={claim.id}
                    />
                  </div>
                );
              },
            },
            {
              id: "patientName",
              header: "Client",
              align: "left",
              render: (claim) => (
                <button
                  type="button"
                  onClick={() => handleEditClaim(claim)}
                  className="font-semibold text-brand-fg hover:underline text-xs cursor-pointer text-left"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {claim.patientName}
                </button>
              ),
            },
            {
              id: "payer",
              header: "Insurance Payer",
              align: "left",
              render: (claim) => (
                <span className="font-medium text-fg-secondary text-xs truncate max-w-[180px] inline-block" title={claim.payer.name} style={{ fontFamily: "Outfit, sans-serif" }}>
                  {claim.payer.name}
                </span>
              ),
            },
            {
              id: "serviceDate",
              header: "Service Date",
              align: "left",
              render: (claim) => (
                <span className="text-fg-tertiary font-medium text-xs font-mono">
                  {claim.serviceDate}
                </span>
              ),
            },
            {
              id: "totalCharge",
              header: "Billed Amount",
              align: "right",
              render: (claim) => (
                <span className="font-mono font-bold text-fg text-xs">
                  {claimMoney(claim, claim.totalCharge)}
                </span>
              ),
            },
          ];

          const claimRowActions: TableRowAction<Claim>[] = [
            {
              label: "Edit Claim",
              icon: <Pencil className="w-3.5 h-3.5" />,
              onClick: (claim) => handleEditClaim(claim),
            },
            // Already-sent claims keep their transmission status; unsent ones go straight to the form below
            ...(mantraManaged ? [] : [{
              label: "View Status",
              icon: <Send className="w-3.5 h-3.5" />,
              onClick: (claim: Claim) => setActiveStatusClaim(claim),
              hidden: (claim: Claim) => ["Ready to Submit", "Draft"].includes(claim.status),
            }]),
            {
              label: "View CMS-1500 Form",
              icon: <Eye className="w-3.5 h-3.5" />,
              onClick: (claim) => setActiveCMS1500Claim(claim),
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
          initialWorkflowId={insuranceProcess.id}
          onClaimCreated={(c, autoOpenSubmit) => {
            refreshClaims();
            // Follow the claim into its workflow so it is visible
            const wf = workflowOfClaim(c, insuranceProcesses);
            if (wf.id !== insuranceProcess.id) setSelectedProcessFilter(wf.id);
            if (autoOpenSubmit) {
              // "Submit it yourself" goes straight to the CMS-1500 form (preview only, nothing is marked submitted)
              setActiveCMS1500Claim(c);
            } else {
              // Show the new claim in its pipeline stage via the detail drawer
              setSelectedClaimForDetail(c);
              setIsCreateMode(false);
              setIsDetailDrawerOpen(true);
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
      </div>
    </div>
  );
}
