import ContactDetailDrawer from "../components/contacts/ContactDetailDrawer";
import { SegmentedStageBar } from "../components/common/SegmentedStageBar";
import { money, currentRegion } from "../../lib/claimsStore";
import UnlinkedPayments, { useUnlinkedPayments } from "../components/invoices/UnlinkedPayments";
import React, { useState, useRef, useEffect, useMemo } from "react";
import PageHeader from "../components/layout/PageHeader";
import PageTopBar from "../components/layout/PageTopBar";
import { DataExportModal } from "../components/common/DataExportModal";
import { TableComponent, TableColumn, TableRowAction } from "../components/ui/TableComponent";
import { CustomSideDrawer } from "../components/ui/drawer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { TableActivityCell } from "../components/activity/TableActivityCell";
import { useInvoices } from "../context/InvoiceContext";
import { ClientInvoice, InvoiceStatus } from "../types/invoiceTypes";
import InvoiceDetailDrawer from "../components/invoices/InvoiceDetailDrawer";
import CreateInvoiceDrawer from "../components/invoices/CreateInvoiceDrawer";
import GenerateDocumentDrawer from "../components/profile/GenerateDocumentDrawer";
import ShareDocumentDrawer from "../components/profile/ShareDocumentDrawer";
import { getDefaultDocumentTemplate } from "../../lib/documentTemplatesStore";
import InvoiceProgressBar from "../components/invoices/InvoiceProgressBar";
import RecordPaymentModal from "../components/invoices/RecordPaymentModal";
import PaymentSettingsDrawer from "../components/invoices/PaymentSettingsDrawer";
import PaymentDetailDrawer from "../components/invoices/PaymentDetailDrawer";
import TestPaymentPopup from "../components/payments/TestPaymentPopup";
import PaymentGateModal from "../components/payments/PaymentGateModal";
import { checkPaymentStageGate, type PaymentGateCheckResult } from "../../lib/paymentGate";
import { StagePill } from "../components/common/StagePill";
import { getInvoiceCategoryBreakdown } from "../../lib/invoiceBalance";
import {
  PAYMENT_ENTITIES_EVENT,
  getPaymentEntities,
  getPaymentWorkflows,
  setPaymentStage,
  stageOfPayment,
  workflowOfPayment,
} from "../../lib/paymentWorkflow";
import ShareFormDrawer from "../components/webform/ShareFormDrawer";
import SendInvoiceDrawer from "../components/invoices/SendInvoiceDrawer";
import { openLinkPayment } from "../components/payments/LinkPaymentDrawer";
import { HowItWorksModal, HowItWorksButton } from "../components/help/HowItWorksModal";
import { InfoTooltip } from "../components/help/InfoTooltip";
import { toast } from "sonner";
import { getClientList } from "../../lib/getClientList";
import {
  Search,
  Settings as SettingsIcon,
  Plus,
  CreditCard,
  Wallet,
  List,
  LayoutGrid,
  MoreVertical,
  Pencil,
  Trash2,
  Eye,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  Link2,
} from "lucide-react";
import { useNavigate, useLocation, Link } from "react-router";
import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses, Process, PROCESS_STORE_EVENT, Stage } from "../../lib/useProcessStore";
import { AUTOMATION_STORE_EVENT } from "../../lib/useAutomationStore";
import WorkflowGearDropdown from "../components/workflow/WorkflowGearDropdown";
import { invoiceService, hasInvoiceAutomation } from "../../lib/invoiceService";
import { useFieldRegistry } from "../context/FieldRegistryContext";
import RequiredFieldsModal from "../components/deals/RequiredFieldsModal";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../lib/processFieldValidation";
import { fmtMoney } from "../../lib/regionMoney";
import { displayInvoicePaymentMode, whoPays } from "../../lib/invoiceWhoPays";
import { getStoredClaims } from "../../lib/claimsStore";
import { getActivePaymentMethods } from "../../lib/paymentSettingsStore";
import MetricCapsuleRow from "../components/ui/MetricCapsuleRow";

export default function Invoices() {
  const navigate = useNavigate();
  const { invoices: contextInvoices, payments: allContextPayments, updateInvoiceStatus, sendInvoice, recordPayment, deleteInvoice, voidInvoice, getPaymentsByInvoice } = useInvoices();
  const { getAllFields } = useFieldRegistry();
  const allClients = getClientList();

  const [requiredFieldsModalState, setRequiredFieldsModalState] = useState<{
    isOpen: boolean;
    invoice: ClientInvoice | null;
    targetStage: Stage | null;
    missingFields: MissingRequiredField[];
    initialValues: Record<string, any>;
  }>({
    isOpen: false,
    invoice: null,
    targetStage: null,
    missingFields: [],
    initialValues: {},
  });

  const [storedProcesses, setStoredProcesses] = useState<Process[]>(getStoredProcesses);
  const [storeTick, setStoreTick] = useState(0);
  const [recordedStageOverrides, setRecordedStageOverrides] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem("ma_recorded_payment_stages_v1") || "{}") || {};
    } catch {
      return {};
    }
  });
  const updateRecordedPaymentStage = (paymentId: string, stageId: string) => {
    setRecordedStageOverrides((prev) => {
      const next = { ...prev, [paymentId]: stageId };
      try {
        localStorage.setItem("ma_recorded_payment_stages_v1", JSON.stringify(next));
        window.dispatchEvent(new CustomEvent("ma_recorded_payment_stages_updated"));
      } catch {}
      return next;
    });
  };
  useEffect(() => {
    const h = () => {
      try {
        setRecordedStageOverrides(JSON.parse(localStorage.getItem("ma_recorded_payment_stages_v1") || "{}") || {});
      } catch {}
    };
    window.addEventListener("ma_recorded_payment_stages_updated", h);
    return () => window.removeEventListener("ma_recorded_payment_stages_updated", h);
  }, []);
  const [liveInvoices, setLiveInvoices] = useState<ClientInvoice[]>(() => invoiceService.getInvoices());
  const [isPaymentSettingsOpen, setIsPaymentSettingsOpen] = useState(false);
  const [selectedPaymentDetail, setSelectedPaymentDetail] = useState<any | null>(null);
  const [paymentStageFilter, setPaymentStageFilter] = useState<string>("all");
  const [invoiceGateState, setInvoiceGateState] = useState<{
    isOpen: boolean;
    check: PaymentGateCheckResult | null;
    inv?: ClientInvoice;
    stage?: any;
  }>({ isOpen: false, check: null });
  const [selectedPaymentWorkflowId, setSelectedPaymentWorkflowId] = useState<string>("");
  // Payments made from a generated payment link (workflow entities)
  const [paymentEntityTick, setPaymentEntityTick] = useState(0);
  const [testPaymentId, setTestPaymentId] = useState<string | null>(null);
  useEffect(() => {
    const h = () => setPaymentEntityTick((t) => t + 1);
    window.addEventListener(PAYMENT_ENTITIES_EVENT, h);
    return () => window.removeEventListener(PAYMENT_ENTITIES_EVENT, h);
  }, []);
  const [shareLinkInvoice, setShareLinkInvoice] = useState<ClientInvoice | null>(null);
  const [sendInvoiceTarget, setSendInvoiceTarget] = useState<ClientInvoice | null>(null);

  useEffect(() => {
    return invoiceService.subscribe((updated) => {
      setLiveInvoices(updated);
    });
  }, []);

  useEffect(() => {
    const handleStoreChange = () => {
      setStoreTick((t) => t + 1);
      setStoredProcesses(getStoredProcesses());
      setLiveInvoices(invoiceService.getInvoices());
    };
    window.addEventListener(AUTOMATION_STORE_EVENT, handleStoreChange);
    window.addEventListener(PROCESS_STORE_EVENT, handleStoreChange);
    window.addEventListener("storage", handleStoreChange);
    window.addEventListener("mantra_invoices_changed", handleStoreChange);
    window.addEventListener("mantra_invoice_changed", handleStoreChange);
    window.addEventListener("mantra_payments_changed", handleStoreChange);
    window.addEventListener("organizationChanged", handleStoreChange);
    window.addEventListener("mantra_organization_changed", handleStoreChange);
    return () => {
      window.removeEventListener(AUTOMATION_STORE_EVENT, handleStoreChange);
      window.removeEventListener(PROCESS_STORE_EVENT, handleStoreChange);
      window.removeEventListener("storage", handleStoreChange);
      window.removeEventListener("mantra_invoices_changed", handleStoreChange);
      window.removeEventListener("mantra_invoice_changed", handleStoreChange);
      window.removeEventListener("mantra_payments_changed", handleStoreChange);
      window.removeEventListener("organizationChanged", handleStoreChange);
      window.removeEventListener("mantra_organization_changed", handleStoreChange);
    };
  }, []);

  const invoices = useMemo(() => {
    return liveInvoices.length > 0 ? liveInvoices : contextInvoices;
  }, [liveInvoices, contextInvoices, storeTick]);

  const getInvoicePaidBreakdown = (inv: ClientInvoice) => {
    const bd = getInvoiceCategoryBreakdown(inv, allContextPayments);
    return {
      ...bd,
      balance: bd.totalBalance,
    };
  };

  // Metrics calculations
  const totalInvoiced = invoices.reduce((sum, i) => sum + i.total, 0);
  const outstandingInvoices = invoices.filter(
    (i) => i.status !== "paid" && i.status !== "void" && getInvoicePaidBreakdown(i).balance > 0
  );
  const outstandingAmount = outstandingInvoices.reduce(
    (sum, i) => sum + getInvoicePaidBreakdown(i).balance,
    0
  );
  const paidThisMonth = invoices
    .filter((i) => i.status === "paid" || (i.amountPaid && i.amountPaid > 0))
    .reduce((sum, i) => sum + (i.amountPaid || (i.status === "paid" ? i.total : 0)), 0);
  const overdueCount = invoices.filter((i) => i.status === "overdue").length;

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [clientFilter, setClientFilter] = useState<string>("all");
  const unlinkedRows = useUnlinkedPayments();
  const [viewMode, setViewMode] = useState<"list" | "payments" | "unlinked">("list");
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<ClientInvoice | null>(null);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [applyPaymentTarget, setApplyPaymentTarget] = useState<any | null>(null);
  const [refundFromPaymentRow, setRefundFromPaymentRow] = useState<any | null>(null);
  const [sharePaymentDocRow, setSharePaymentDocRow] = useState<any | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  
  // Selection state (matching Deals.tsx)
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  
  // Column visibility state (including explicit Amount & Due Date columns)
  const [showColumnToggle, setShowColumnToggle] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    invoiceId: true,
    client: true,
    type: true,
    amount: true,
    balance: true,
    stage: true,
    dueDate: true,
    created: true,
    lastActivity: true,
    responsible: true,
  });

  const getInvoiceActivityText = (inv: ClientInvoice) => {
    switch (inv.status) {
      case "paid":
        return `Payment received (${fmtMoney(inv.total)}) - ${inv.paidAt?.split("T")[0] || "Completed"}`;
      case "viewed":
        return "Viewed by client online";
      case "sent":
        return "Sent via WhatsApp & Email";
      case "overdue":
        return "Payment past due - Overdue notice sent";
      case "void":
        return "Invoice voided";
      default:
        return "Draft created";
    }
  };

  const [selectedInvoice, setSelectedInvoice] = useState<ClientInvoice | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  
  const [editingInvoice, setEditingInvoice] = useState<ClientInvoice | null>(null);
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  
  const [selectedDocumentInvoice, setSelectedDocumentInvoice] = useState<ClientInvoice | null>(null);
  const [isDocumentModalOpen, setIsDocumentModalOpen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  // Kebab menu open state (matching Deals.tsx openRowMenuId / openDealMenuId)
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null);

  // Kanban Scroll Ref (matching Deals.tsx)
  const kanbanScrollRef = useRef<HTMLDivElement>(null);

  // Drag and Drop state for Kanban (matching Deals.tsx)
  const [draggedInvoiceId, setDraggedInvoiceId] = useState<string | null>(null);

  // Pagination state (matching Deals.tsx)
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);


  // Filter invoices
  const filteredInvoices = invoices.filter((inv) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      inv.id.toLowerCase().includes(query) ||
      inv.clientName.toLowerCase().includes(query) ||
      (inv.appointmentTitle && inv.appointmentTitle.toLowerCase().includes(query));

    const matchesStatus = statusFilter === "all" || inv.currentStageId === statusFilter || inv.status === statusFilter;
    const matchesClient = clientFilter === "all" || inv.clientId === clientFilter;

    return matchesSearch && matchesStatus && matchesClient;
  });

  // Pagination calculations
  const totalRecords = filteredInvoices.length;
  const totalPages = Math.ceil(totalRecords / rowsPerPage) || 1;
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, totalRecords);
  const paginatedInvoices = filteredInvoices.slice(startIndex, endIndex);

  // Select all handlers
  const allSelected = paginatedInvoices.length > 0 && paginatedInvoices.every((inv) => selectedRows.has(inv.id));
  const someSelected = paginatedInvoices.some((inv) => selectedRows.has(inv.id)) && !allSelected;

  const handleSelectAll = () => {
    if (allSelected) {
      const next = new Set(selectedRows);
      paginatedInvoices.forEach((inv) => next.delete(inv.id));
      setSelectedRows(next);
    } else {
      const next = new Set(selectedRows);
      paginatedInvoices.forEach((inv) => next.add(inv.id));
      setSelectedRows(next);
    }
  };

  const handleSelectRow = (id: string) => {
    const next = new Set(selectedRows);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedRows(next);
  };

  const [clientDrawerId, setClientDrawerId] = useState<string | null>(null);
  // ?invoice=<id> opens that invoice (used by the "View" action after adding a payment)
  const routeLocation = useLocation();
  useEffect(() => {
    const id = new URLSearchParams(routeLocation.search).get("invoice");
    if (!id) return;
    const inv = contextInvoices.find((i) => i.id === id);
    if (!inv) return;
    setSelectedInvoice(inv);
    setIsDetailDrawerOpen(true);
    navigate("/invoices", { replace: true });
  }, [routeLocation.search, contextInvoices]);

  const handleOpenDetail = (inv: ClientInvoice) => {
    setSelectedInvoice(inv);
    setIsDetailDrawerOpen(true);
  };

  const handleOpenDocument = (inv: ClientInvoice) => {
    setSelectedDocumentInvoice(inv);
    setIsDocumentModalOpen(true);
    setOpenRowMenuId(null);
    setOpenCardMenuId(null);
  };

  const handleCreateInvoice = () => {
    if (!hasInvoiceAutomation()) {
      toast.error("Please build an automation first before creating invoices. Navigate to Automation to configure workflow rules.");
      navigate("/automation");
      return;
    }
    setEditingInvoice(null);
    setIsCreateDrawerOpen(true);
  };

  const handleEditInvoice = (inv: ClientInvoice) => {
    if (inv.status === "paid" || inv.status === "void") {
      toast.error("Paid or Void invoices can't be edited");
      return;
    }
    setEditingInvoice(inv);
    setIsCreateDrawerOpen(true);
    setOpenRowMenuId(null);
    setOpenCardMenuId(null);
  };

  const handleDeleteInvoice = (inv: ClientInvoice) => {
    if (inv.status === "draft") {
      deleteInvoice(inv.id);
      toast.success(`Draft invoice ${inv.id} deleted`);
    } else {
      voidInvoice(inv.id);
      toast.success(`Invoice ${inv.id} voided (audit record preserved)`);
    }
    setOpenRowMenuId(null);
    setOpenCardMenuId(null);
  };

  const location = useLocation();
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>("");

  const invoiceWorkflows = React.useMemo(() => {
    const procs = getStoredProcesses();
    const list = procs.filter(
      (p) => p.entityType === "invoice" || p.id === "billing" || p.id === "billing-invoicing"
    );
    return list.length > 0 ? list : [DEFAULT_ENTITY_PROCESSES.invoice];
  }, [storedProcesses, storeTick]);

  const invoiceProcess = React.useMemo(() => {
    if (selectedWorkflowId) {
      const picked = invoiceWorkflows.find((p) => p.id === selectedWorkflowId);
      if (picked) return picked;
    }
    const procs = getStoredProcesses();
    const params = new URLSearchParams(location.search);
    const procId = params.get("processId");
    const procName = params.get("process") || params.get("processName");
    if (procId) {
      const found = procs.find((p) => p.id === procId);
      if (found) return found;
    }
    if (procName) {
      const found = procs.find((p) => p.name.trim().toLowerCase() === procName.trim().toLowerCase());
      if (found) return found;
    }
    return invoiceWorkflows[0] || DEFAULT_ENTITY_PROCESSES.invoice;
  }, [invoiceWorkflows, selectedWorkflowId, storeTick, location.search]);

  const isProcessFixed = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return Boolean(params.get("process") || params.get("processName") || params.get("processId"));
  }, [location.search]);

  const executeInvoiceMoveToStage = (inv: ClientInvoice, stage: Stage, extraValues?: Record<string, any>) => {
    if (extraValues && Object.keys(extraValues).length > 0) {
      try {
        const storedKey = `mantra_inv_fields_${inv.id}`;
        const raw = localStorage.getItem(storedKey);
        const existing = raw ? JSON.parse(raw) : {};
        localStorage.setItem(storedKey, JSON.stringify({ ...existing, ...extraValues }));
      } catch {}
    }
    const gate = checkPaymentStageGate({
      recordType: "invoice",
      recordId: inv.id,
      processId: inv.processId,
      fromStageId: inv.currentStageId,
      toStageId: stage.id,
      targetStageCategory: stage.stageCategory,
      targetStageName: stage.name,
      isCancel: stage.systemCategory === "void",
    });
    if (!gate.allowed) {
      setInvoiceGateState({ isOpen: true, check: gate, inv, stage });
      return;
    }
    try {
      invoiceService.moveToStage(inv.id, stage.id, { type: "manual", ruleName: `Stage changed to ${stage.name}` });
      toast.success(`Invoice moved to ${stage.name} ✓`);
    } catch (err: any) {
      toast.error(err?.message || "Cannot move invoice to this stage.");
    }
  };

  const handleUpdateInvoiceStatus = (invoiceId: string, newStatusOrStageId: InvoiceStatus | string) => {
    const stage = invoiceProcess.stages.find((s) => s.id === newStatusOrStageId || s.systemCategory === newStatusOrStageId);
    if (stage) {
      const targetInv = liveInvoices.find((i) => i.id === invoiceId) || invoiceService.getInvoiceById(invoiceId);
      if (targetInv) {
        let storedFields: Record<string, any> = {};
        try {
          const raw = localStorage.getItem(`mantra_inv_fields_${targetInv.id}`);
          if (raw) storedFields = JSON.parse(raw);
        } catch {}
        const mergedValues = {
          ...storedFields,
          client_name: targetInv.clientName,
          email: targetInv.clientEmail,
          total_amount: targetInv.total,
          notes: targetInv.notes,
        };
        const missing = getMissingRequiredProcessFields({
          module: "invoice",
          currentStageName: stage.name,
          allFields: getAllFields("invoice"),
          fieldValues: mergedValues,
        });
        if (missing.length > 0) {
          setRequiredFieldsModalState({
            isOpen: true,
            invoice: targetInv,
            targetStage: stage,
            missingFields: missing,
            initialValues: mergedValues,
          });
          return;
        }
        executeInvoiceMoveToStage(targetInv, stage);
      } else {
        invoiceService.moveToStage(invoiceId, stage.id, { type: "manual", ruleName: `Stage changed to ${stage.name}` });
        toast.success(`Invoice moved to ${stage.name} ✓`);
      }
    } else {
      updateInvoiceStatus(invoiceId, newStatusOrStageId as InvoiceStatus);
    }
  };

  const getStatusBadge = (invOrStatus: ClientInvoice | InvoiceStatus) => {
    const isObj = typeof invOrStatus === "object" && invOrStatus !== null;
    const invoice = isObj ? (invOrStatus as ClientInvoice) : undefined;
    const stageId = invoice ? invoice.currentStageId : undefined;
    const statusVal = invoice ? invoice.status : (invOrStatus as InvoiceStatus);
    const stage = invoiceProcess.stages.find((s) => s.id === stageId || s.systemCategory === statusVal);
    const label: string = (invoice && invoice.statusLabel) ? invoice.statusLabel : (stage?.name || (typeof statusVal === "string" ? statusVal : "Draft"));
    const color = stage?.color || "#64748B";

    return (
      <span
        className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
        style={{
          fontFamily: "Outfit, sans-serif",
          backgroundColor: `${color}15`,
          color: color,
          border: `1px solid ${color}35`,
        }}
      >
        {label}
      </span>
    );
  };

  const kanbanColumns = useMemo(() => {
    return invoiceProcess.stages.map((stg) => ({
      id: stg.id,
      category: stg.systemCategory || "draft",
      title: stg.name,
      headerBg: stg.color || "#181e25",
      badgeColor: "bg-surface-muted text-fg-soft",
    }));
  }, [invoiceProcess]);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7 max-md:flex max-md:flex-col max-md:gap-3 max-md:space-y-0">
        <PageHeader
          title={isProcessFixed && invoiceProcess?.name ? invoiceProcess.name : "Invoices"}
          subtitle={isProcessFixed && invoiceProcess?.name ? `Manage ${invoiceProcess.name} billing and payments` : "Manage client billing, view automated call-flow invoices, and collect payments"}
        >
          <div className="flex items-center gap-2">
            <HowItWorksButton onClick={() => setShowHelp(true)} label="How Invoices Works" />
          </div>
        </PageHeader>

        {!hasInvoiceAutomation() && (
          <div className="flex items-center justify-between px-4 py-2.5 bg-warning-50/90 border border-warning-200/90 rounded-xl text-xs font-medium text-warning-fg-800 shadow-2xs">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-warning-500 animate-pulse" />
              Automated Invoicing is locked — please build the automation first in Automation to enable creating invoices and stage workflows.
            </span>
            <Link to="/automation" className="text-primary-fg-600 hover:underline font-semibold text-xs ml-2">
              Build automation &rarr;
            </Link>
          </div>
        )}

        {/* View Mode Toggle & Filter Bar powered by PageTopBar */}
        <PageTopBar
          className="max-md:-order-1"
          isBottomPanelAttached={false}
          modes={[
            { id: "list", label: "All Invoices" },
            { id: "payments", label: "Payments" },
          ]}
          leftElement={
            viewMode === "list" && invoiceWorkflows.length > 0 ? (
              <Select value={invoiceProcess.id} onValueChange={setSelectedWorkflowId}>
                <SelectTrigger
                  aria-label="Invoice workflow"
                  className="h-[34px] px-3 rounded-lg border-border bg-surface text-xs font-semibold text-fg-secondary shadow-2xs w-auto min-w-[140px] max-md:min-w-0"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <SelectValue placeholder="Workflow" />
                </SelectTrigger>
                <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg">
                  {invoiceWorkflows.map((wf) => (
                    <SelectItem key={wf.id} value={wf.id} className="text-xs rounded-lg cursor-pointer">
                      {wf.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : viewMode === "payments" ? (() => {
              const payWfs = getPaymentWorkflows();
              if (payWfs.length === 0) return undefined;
              const activePayWf = payWfs.find((w) => w.id === selectedPaymentWorkflowId) || payWfs[0];
              return (
                <Select
                  value={activePayWf.id}
                  onValueChange={(id) => {
                    setSelectedPaymentWorkflowId(id);
                    setPaymentStageFilter("all");
                  }}
                >
                  <SelectTrigger
                    aria-label="Payment workflow"
                    className="h-[34px] px-3 rounded-lg border-border bg-surface text-xs font-semibold text-fg-secondary shadow-2xs w-auto min-w-[140px] max-md:min-w-0"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <SelectValue placeholder="Workflow" />
                  </SelectTrigger>
                  <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg">
                    {payWfs.map((wf) => (
                      <SelectItem key={wf.id} value={wf.id} className="text-xs rounded-lg cursor-pointer">
                        {wf.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              );
            })() : undefined
          }
          activeMode={viewMode}
          onModeChange={(m) => setViewMode(m as typeof viewMode)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={
            viewMode === "payments"
              ? "Search payments..."
              : "Search invoices..."
          }
          filterPresets={[
            {
              id: "all",
              label: "All Invoices",
              count: invoices.length,
              isActive: statusFilter === "all" && !searchQuery,
              onClick: () => {
                setStatusFilter("all");
                setSearchQuery("");
              },
            },
            {
              id: "paid",
              label: "Paid Invoices",
              count: invoices.filter(i => i.status === "paid").length,
              isActive: statusFilter === "paid",
              onClick: () => setStatusFilter("paid"),
            },
            {
              id: "overdue",
              label: "Overdue Invoices",
              count: invoices.filter(i => i.status === "overdue").length,
              isActive: statusFilter === "overdue",
              onClick: () => setStatusFilter("overdue"),
            },
            {
              id: "draft",
              label: "Draft Invoices",
              count: invoices.filter(i => i.status === "draft").length,
              isActive: statusFilter === "draft",
              onClick: () => setStatusFilter("draft"),
            },
          ]}
          filterFields={[
            {
              id: "query",
              label: "Invoice ID / Client Name",
              type: "text",
              placeholder: "Filter by ID or client...",
              value: searchQuery,
              onChange: (val) => setSearchQuery(val || ""),
            },
          ]}
          secondaryActions={undefined}
          onExport={() => setShowExportModal(true)}
          primaryAction={
            viewMode === "payments"
              ? {
                  label: "Add Payment",
                  icon: <Plus className="w-3.5 h-3.5" />,
                  onClick: () => {
                    setPaymentModalInvoice(null);
                    setIsRecordPaymentOpen(true);
                  },
                }
              : {
                  label: "Create Invoice",
                  icon: <Plus className="w-3.5 h-3.5" />,
                  onClick: handleCreateInvoice,
                }
          }
          afterPrimaryAction={
            <WorkflowGearDropdown
              entityType="invoice"
              processId={invoiceProcess?.id || "process-invoice-default"}
              processName={invoiceProcess?.name || "Invoice Processing"}
              extraItems={[
                {
                  label: "Payment settings",
                  icon: <CreditCard className="w-3.5 h-3.5 text-fg-muted shrink-0" />,
                  onClick: () => setIsPaymentSettingsOpen(true),
                  testId: "payment-settings-menu-item",
                },
              ]}
              buttonClassName="p-2 h-[36px] w-[36px] flex items-center justify-center rounded-lg text-fg-muted-alt hover:text-fg-alt hover:bg-surface-muted-alt border border-border bg-surface transition-colors shrink-0 cursor-pointer shadow-2xs"
            />
          }
        />

        {/* KPI capsules (below the page top bar): Unified MetricCapsuleRow for both Payments and Invoices */}
        {viewMode === "payments" ? (() => {
          const payWorkflows = getPaymentWorkflows();
          const activePayWf = payWorkflows.find((w) => w.id === selectedPaymentWorkflowId) || payWorkflows[0];
          const payStages = activePayWf?.stages || [];
          const payEntities = getPaymentEntities();
          const stageCounts = new Map<string, { count: number; total: number }>();
          payStages.forEach((st) => stageCounts.set(st.id, { count: 0, total: 0 }));

          payEntities.forEach((ent) => {
            const wf = workflowOfPayment(ent, payWorkflows);
            const st = stageOfPayment(ent, payWorkflows) || wf.stages[0];
            if (!st) return;
            const cur = stageCounts.get(st.id) || { count: 0, total: 0 };
            stageCounts.set(st.id, { count: cur.count + 1, total: cur.total + (Number(ent.amount) || 0) });
          });

          allContextPayments.forEach((p: any) => {
            const overrideId = recordedStageOverrides[String(p.id)];
            const st =
              payStages.find((s) => s.id === (overrideId || p.stageId) || s.name.toLowerCase() === String(p.status || "").toLowerCase()) ||
              payStages.find((s) => s.systemCategory === "completed") ||
              payStages[0];
            if (!st) return;
            const cur = stageCounts.get(st.id) || { count: 0, total: 0 };
            stageCounts.set(st.id, { count: cur.count + 1, total: cur.total + (Number(p.amount) || 0) });
          });

          const allPayRecords = [
            ...payEntities.map((e) => ({ amount: Number(e.amountReceived || e.amount) || 0 })),
            ...allContextPayments
              .filter((p: any) => !p.paymentEntityId)
              .map((p: any) => ({ amount: Number(p.amount) || 0 })),
          ];
          const positivePays = allPayRecords.filter((r) => r.amount > 0);
          const negativePays = allPayRecords.filter((r) => r.amount < 0);
          const amountIn = positivePays.reduce((s, r) => s + r.amount, 0);
          const amountOut = negativePays.reduce((s, r) => s + Math.abs(r.amount), 0);

          return (
            <MetricCapsuleRow
              items={[
                {
                  id: "amount-in",
                  dotColor: "#10B981",
                  label: "AMOUNT IN",
                  value: money(currentRegion(), amountIn),
                  valueColor: "#059669",
                },
                {
                  id: "amount-out",
                  dotColor: "#EF4444",
                  label: "AMOUNT OUT",
                  value: money(currentRegion(), amountOut),
                  valueColor: "#E11D48",
                },
                {
                  id: "total-positive",
                  label: "POSITIVE PAYMENTS",
                  value: positivePays.length,
                  subLabel: "txns",
                },
                {
                  id: "total-negative",
                  label: "NEGATIVE PAYMENTS",
                  value: negativePays.length,
                  subLabel: "refunds",
                },
              ]}
            />
          );
        })() : (() => {
          const refundInvoices = invoices.filter(
            (i) => i.invoiceCategory === "refund" || (Number(i.total) || 0) < 0
          );
          const totalRefundAmt = refundInvoices.reduce((n, i) => n + Math.abs(Number(i.total) || 0), 0);
          return (
          <MetricCapsuleRow
            items={[
              {
                id: "total-invoiced",
                label: "TOTAL INVOICED",
                value: money(currentRegion(), totalInvoiced),
                subLabel: `${invoices.length} inv`,
              },
              {
                id: "outstanding",
                label: "OUTSTANDING",
                value: money(currentRegion(), outstandingAmount),
                subLabel: `${outstandingInvoices.length} due`,
              },
              {
                id: "overdue-count",
                label: "OVERDUE COUNT",
                value: overdueCount,
                valueColor: overdueCount > 0 ? "#E11D48" : "#020817",
                subLabel: overdueCount > 0 ? "Needs action" : "All clear",
              },
              {
                id: "refunds-kpi",
                dotColor: "#E11D48",
                label: `REFUNDS (${refundInvoices.length})`,
                value: totalRefundAmt > 0 ? `-${money(currentRegion(), totalRefundAmt)}` : money(currentRegion(), 0),
                valueColor: refundInvoices.length > 0 ? "#E11D48" : "#020817",
              },
            ]}
          />
          );
        })()}

        {/* Unified DataExportModal */}
        <DataExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          title="Export Invoices"
          subtitle="Export your billing and payment records with date range and status filters"
          data={invoices}
          filenamePrefix="invoices"
          dateFieldKey="createdAt"
          dateLabel="Invoice Date"
          statusFieldKey="status"
          statusLabel="Payment Status"
          statusOptions={[
            { label: "Paid", value: "paid" },
            { label: "Overdue", value: "overdue" },
            { label: "Sent", value: "sent" },
            { label: "Draft", value: "draft" },
            { label: "Partial", value: "partial" },
          ]}
          allFields={[
            { key: "invoiceNumber", label: "Invoice Number", getValue: (i) => i.invoiceNumber || i.id },
            { key: "clientName", label: "Client Name", getValue: (i) => i.clientName },
            { key: "clientEmail", label: "Client Email", getValue: (i) => i.clientEmail || "" },
            { key: "status", label: "Status", getValue: (i) => i.status },
            { key: "total", label: "Total Amount", getValue: (i) => money(currentRegion(), i.total) },
            { key: "amountPaid", label: "Amount Paid", getValue: (i) => money(currentRegion(), i.amountPaid || 0) },
            { key: "balance", label: "Balance Due", getValue: (i) => money(currentRegion(), i.total - (i.amountPaid || 0)) },
            { key: "dueDate", label: "Due Date", getValue: (i) => i.dueDate || "" },
            { key: "paymentMode", label: "Payment Mode", getValue: (i) => displayInvoicePaymentMode(i, getPaymentsByInvoice(i.id), currentRegion()) },
            { key: "createdAt", label: "Created Date", getValue: (i) => (i.createdAt ? i.createdAt.split("T")[0] : "") },
            { key: "paidAt", label: "Paid Date", getValue: (i) => (i.paidAt ? i.paidAt.split("T")[0] : "") },
          ]}
        />

        {/* View Mode: List View (Connected seamlessly to Toolbar) */}
        {viewMode === "list" && (() => {
          const invoiceColumns: TableColumn<ClientInvoice>[] = [
              {
                id: "invoiceId",
                header: "Invoice ID",
                align: "left",
                render: (inv) => (
                  <button
                    onClick={() => handleOpenDetail(inv)}
                    className="hover:underline hover:text-primary-fg-600 transition-colors text-left font-mono font-bold text-xs text-fg-secondary"
                  >
                    {inv.invoiceNumber || inv.id}
                  </button>
                ),
              },
              {
                id: "stage",
                header: "Stage",
                align: "left",
                render: (inv) => {
                  const stages = invoiceProcess.stages;
                  const stageKey = (inv.currentStageId || "").trim();
                  const matchedStage = stageKey
                    ? stages.find(
                        (s) =>
                          s.id.toLowerCase() === stageKey.toLowerCase() ||
                          s.name.toLowerCase() === stageKey.toLowerCase() ||
                          (inv.statusLabel && s.name.toLowerCase() === inv.statusLabel.toLowerCase())
                      )
                    : (stages.find((s) => s.systemCategory === inv.status || (inv.statusLabel && s.name.toLowerCase() === inv.statusLabel.toLowerCase())) || stages[0]);

                  if (!matchedStage) {
                    return (
                      <div className="flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-warning-50 text-warning-fg-700 border border-warning-200/80 tracking-tight whitespace-nowrap"
                          title="No stage marked — please build the automation first"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse" />
                          Please build the automation first
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div onClick={(e) => e.stopPropagation()}>
                      <SegmentedStageBar
                        stages={invoiceProcess.stages}
                        currentStageName={matchedStage?.name}
                        currentStageId={matchedStage?.id}
                        onStageSelect={(st) => handleUpdateInvoiceStatus(inv.id, st.id)}
                      />
                    </div>
                  );
                },
              },
              {
                id: "client",
                header: "Client",
                align: "left",
                render: (inv) => (
                  <button
                    type="button"
                    data-testid="invoice-client-link"
                    onClick={(e) => { e.stopPropagation(); if (inv.clientId) setClientDrawerId(String(inv.clientId)); }}
                    className="text-left font-bold hover:underline text-xs text-link-alt3 cursor-pointer"
                    style={{ fontFamily: 'DM Sans, sans-serif' }}
                  >
                    {inv.clientName}
                  </button>
                ),
              },
              {
                id: "amount",
                header: "Amount",
                align: "right",
                render: (inv) => (
                  <span className="font-semibold text-xs text-fg font-mono tabular-nums">
                    {money(currentRegion(), inv.total)}
                  </span>
                ),
              },
              {
                id: "patientAmount",
                header: "Patient Amount",
                align: "right",
                render: (inv) => (
                  <span className="font-semibold text-xs text-fg-secondary font-mono tabular-nums">
                    {money(currentRegion(), getInvoicePaidBreakdown(inv).patientAmount)}
                  </span>
                ),
              },
              {
                id: "patientBalance",
                header: "Patient Balance",
                align: "right",
                render: (inv) => (
                  <span className="font-semibold text-xs text-fg-secondary font-mono tabular-nums">
                    {money(currentRegion(), getInvoicePaidBreakdown(inv).patientBalance)}
                  </span>
                ),
              },
              {
                id: "insuranceAmount",
                header: "Insurance Amount",
                align: "right",
                render: (inv) => (
                  <span className="font-semibold text-xs text-fg-secondary font-mono tabular-nums">
                    {money(currentRegion(), getInvoicePaidBreakdown(inv).insuranceAmount)}
                  </span>
                ),
              },
              {
                id: "insuranceBalance",
                header: "Insurance Balance",
                align: "right",
                render: (inv) => (
                  <span className="font-semibold text-xs text-fg-secondary font-mono tabular-nums">
                    {money(currentRegion(), getInvoicePaidBreakdown(inv).insuranceBalance)}
                  </span>
                ),
              },
              {
                id: "writeOff",
                header: "Write Off",
                align: "right",
                render: (inv) => (
                  <span className="font-semibold text-xs text-fg-secondary font-mono tabular-nums">
                    {money(currentRegion(), getInvoicePaidBreakdown(inv).writeOff)}
                  </span>
                ),
              },
              {
                id: "balance",
                header: "Total Balance",
                align: "right",
                render: (inv) => (
                  <span className="font-semibold text-xs text-fg font-mono tabular-nums">
                    {money(currentRegion(), getInvoicePaidBreakdown(inv).totalBalance)}
                  </span>
                ),
              },
              {
                id: "dueDate",
                header: "Due Date",
                align: "left",
                render: (inv) => (
                  <span
                    className="text-xs font-semibold"
                    style={{ color: inv.status === "overdue" ? "var(--danger-fg-600)" : "var(--fg-tertiary)", fontFamily: "Outfit, sans-serif" }}
                  >
                    {inv.dueDate}
                  </span>
                ),
              },
              {
                id: "created",
                header: "Created",
                align: "left",
                defaultVisible: false,
                render: (inv) => (
                  <span className="text-[11px] text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {inv.createdAt.replace("T", " ").substring(0, 16)}
                  </span>
                ),
              },
              {
                id: "activity",
                header: "Activity",
                align: "left",
                render: (inv) => (
                  <TableActivityCell
                    clientId={inv.clientId}
                    invoiceId={inv.id}
                    defaultAssignee={inv.createdBy === "system" ? "Automated Flow" : inv.createdBy}
                    onOpenActivity={() => handleOpenDetail(inv)}
                  />
                ),
              },
              {
                id: "responsible",
                header: "Responsible",
                align: "left",
                render: (inv) => (
                  <span className="text-xs font-medium text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {inv.createdBy === "system" ? "Automated Flow" : inv.createdBy}
                  </span>
                ),
              },
            ];

            const invoiceRowActions: TableRowAction<ClientInvoice>[] = [
              {
                label: "Add Payment",
                icon: <CreditCard className="w-3.5 h-3.5 text-success-fg-600" />,
                onClick: (inv) => {
                  if (inv.status !== "paid" && inv.status !== "void") {
                    setPaymentModalInvoice(inv);
                    setIsRecordPaymentOpen(true);
                  } else {
                    toast.error("Invoice is already paid or void");
                  }
                },
              },
              {
                label: "Generate Payment Link",
                icon: <Link2 className="w-3.5 h-3.5 text-primary-fg-600" />,
                onClick: (inv) => {
                  if (inv.status !== "void") {
                    setShareLinkInvoice(inv);
                  } else {
                    toast.error("Cannot generate link for a void invoice");
                  }
                },
              },
              {
                label: "Send Invoice",
                icon: <Send className="w-3.5 h-3.5 text-primary-fg-600" />,
                onClick: (inv) => {
                  if (inv.status !== "void") {
                    setSendInvoiceTarget(inv);
                  } else {
                    toast.error("Cannot send a void invoice");
                  }
                },
              },
              {
                label: "View Document",
                icon: <Eye className="w-3.5 h-3.5" />,
                onClick: (inv) => handleOpenDocument(inv),
              },
              {
                label: "Edit",
                icon: <Pencil className="w-3.5 h-3.5" />,
                onClick: (inv) => handleEditInvoice(inv),
              },
              {
                label: "Delete / Void",
                icon: <Trash2 className="w-3.5 h-3.5" />,
                isDanger: true,
                onClick: (inv) => handleDeleteInvoice(inv),
              },
            ];

            return (
              <TableComponent
                data={filteredInvoices}
                columns={invoiceColumns}
                getRowId={(inv) => inv.id}
                rowActions={invoiceRowActions}
                selectedIds={selectedRows}
                onSelectionChange={(ids) => setSelectedRows(new Set(Array.from(ids) as string[]))}
                defaultRowsPerPage={20}
                emptyMessage="No invoices found matching your filters."
              />
            );
          })()}

        {/* View Mode: Payments Table (Clean transactions only, no subtext or icons) */}
        {viewMode === "payments" && (() => {
          const q = searchQuery.trim().toLowerCase();
          const refundedAmountByPaymentId = new Map<string, number>();
          allContextPayments.forEach((p: any) => {
            const amt = Number(p.amount) || 0;
            const isRef = amt < 0 || String(p.paymentType || "").toLowerCase() === "refund";
            if (!isRef) return;
            const absRefund = Math.abs(amt);
            if (Array.isArray(p.refundedPaymentAllocations) && p.refundedPaymentAllocations.length > 0) {
              p.refundedPaymentAllocations.forEach((ra: any) => {
                if (!ra.paymentId) return;
                refundedAmountByPaymentId.set(
                  String(ra.paymentId),
                  Math.round(((refundedAmountByPaymentId.get(String(ra.paymentId)) || 0) + Math.abs(Number(ra.amount) || 0)) * 100) / 100
                );
              });
              return;
            }
            const refStr = String(p.reference || "");
            const mRef = /^REF-(.+)$/i.exec(refStr);
            const targetId = mRef?.[1]?.trim() || (/(pay_\d+)/i.exec(String(p.note || ""))?.[1]?.trim());
            if (targetId) {
              refundedAmountByPaymentId.set(
                targetId,
                Math.round(((refundedAmountByPaymentId.get(targetId) || 0) + absRefund) * 100) / 100
              );
            }
          });

          const recordedPaymentRows = allContextPayments
            .filter((p: any) => !p.paymentEntityId)
            .map((p: any, idx: number) => {
              const matchedInv = invoices.find((inv) => inv.id === p.invoiceId);
              const clientName =
                matchedInv?.clientName ||
                allClients.find((c: any) => c.id === p.clientId)?.name ||
                p.clientId ||
                "-";
              const shortId = /^pay_\d+$/.test(String(p.id)) ? String(p.id) : `pay_${idx + 1}`;
              const amt = Number(p.amount) || 0;
              const isRefundRow = amt < 0 || String(p.paymentType || "").toLowerCase() === "refund";
              const rawAllocs = Array.isArray(p.allocations) ? p.allocations : [];
              const rawRefAllocs = Array.isArray(p.refundAllocations) ? p.refundAllocations : [];
              const combinedAllocs = [...rawAllocs, ...rawRefAllocs];
              const hasAllocations = combinedAllocs.length > 0;
              const isUnlinkedRow =
                !isRefundRow && (!p.invoiceId || p.invoiceId === "UNLINKED" || Boolean(p.isUnlinked));
              const entityTypeLabel = isRefundRow
                ? "Refund"
                : isUnlinkedRow
                ? "Deposit"
                : "Invoice";

              const refundedAmt =
                (refundedAmountByPaymentId.get(String(p.id)) || 0) +
                (shortId !== String(p.id) ? refundedAmountByPaymentId.get(shortId) || 0 : 0);
              const allocatedSum = hasAllocations
                ? combinedAllocs.reduce((s: number, a: any) => s + Math.abs(Number(a.amount) || 0), 0)
                : isUnlinkedRow
                ? 0
                : amt;
              const remainingBalance =
                !isRefundRow && amt > 0
                  ? Math.max(0, Math.round((amt - allocatedSum - refundedAmt) * 100) / 100)
                  : 0;
              const isFullyRefunded = !isRefundRow && amt > 0 && refundedAmt > 0 && remainingBalance <= 0;

              let entityRefId = "-";
              if (entityTypeLabel === "Invoice" || (entityTypeLabel === "Deposit" && hasAllocations)) {
                if (hasAllocations) {
                  entityRefId = combinedAllocs
                    .map((a: any) => {
                      const invMatch = invoices.find((inv) => inv.id === a.invoiceId);
                      return invMatch?.invoiceNumber || a.invoiceNumber || a.invoiceId;
                    })
                    .join(", ");
                } else {
                  entityRefId = matchedInv?.invoiceNumber || p.invoiceId || "-";
                }
              } else if (entityTypeLabel === "Refund") {
                const mRef = /^REF-(.+)$/i.exec(String(p.reference || ""));
                entityRefId =
                  mRef?.[1]?.trim() ||
                  /(pay_\d+)/i.exec(String(p.note || ""))?.[1]?.trim() ||
                  p.reference ||
                  "-";
              }

              return {
                ...p,
                shortId,
                sortTime: Date.parse(p.createdAt || p.paidAt || p.date || "") || 0,
                date:
                  p.date ||
                  (p.paidAt ? String(p.paidAt).slice(0, 10) : "") ||
                  (p.createdAt ? String(p.createdAt).slice(0, 10) : ""),
                clientName,
                entityTypeLabel,
                entityRefId,
                invoiceLabel: isUnlinkedRow
                  ? "Unlinked"
                  : matchedInv?.invoiceNumber || p.invoiceId,
                isUnlinkedRow,
                isRefundRow,
                isFullyRefunded,
                remainingBalance,
                refundedAmt,
                referenceLabel: p.reference || "-",
                statusLabel: p.status || "Settled",
              };
            })
            .filter((p: any) => {
              if (!q) return true;
              return (
                String(p.entityTypeLabel).toLowerCase().includes(q) ||
                String(p.entityRefId).toLowerCase().includes(q) ||
                String(p.clientName).toLowerCase().includes(q) ||
                String(p.method || "").toLowerCase().includes(q) ||
                String(p.referenceLabel).toLowerCase().includes(q)
              );
            });

          const payWorkflows = getPaymentWorkflows();
          const activePayWf = payWorkflows.find((w) => w.id === selectedPaymentWorkflowId) || payWorkflows[0];
          const defaultPayStages = activePayWf?.stages || [];
          const entityRows = getPaymentEntities()
            .map((e) => ({
              id: e.id,
              entityId: e.id,
              shortId: e.id,
              sortTime: Date.parse(e.createdAt || "") || 0,
              date: e.createdAt.slice(0, 10),
              clientId: e.clientId,
              clientName: e.clientName,
              amount: e.amount,
              method: "Payment link",
              paymentType: "Self-Pay",
              invoiceId: e.invoiceId || "UNLINKED",
              invoiceLabel: e.invoiceLabel || "Unlinked",
              entityTypeLabel: "Payment link",
              entityRefId: e.invoiceLabel || "-",
              referenceLabel: e.linkUrl,
              isUnlinkedRow: !e.invoiceId,
              isRefundRow: false,
              isFullyRefunded: false,
              remainingBalance: 0,
              refundedAmt: 0,
              statusLabel: stageOfPayment(e, payWorkflows)?.name || "Created",
            }))
            .filter((r) => !q || [r.shortId, r.clientName, r.entityRefId, r.statusLabel].some((v) => String(v).toLowerCase().includes(q)));
          const paymentRows = [...entityRows, ...recordedPaymentRows]
            .sort((a: any, b: any) => (b.sortTime || 0) - (a.sortTime || 0))
            .filter((row: any) => {
            if (paymentStageFilter === "all") return true;
            if (row.entityId) {
              const ent = getPaymentEntities().find((x) => x.id === row.entityId);
              const st = ent ? stageOfPayment(ent, payWorkflows) : undefined;
              return st?.id === paymentStageFilter;
            }
            const overrideId = recordedStageOverrides[String(row.id)];
            const st =
              defaultPayStages.find((s) => s.id === (overrideId || row.stageId) || s.name.toLowerCase() === String(row.statusLabel || "").toLowerCase()) ||
              defaultPayStages.find((s) => s.systemCategory === "completed") ||
              defaultPayStages[0];
            return st?.id === paymentStageFilter;
          });
          void paymentEntityTick;

          const paymentColumns: TableColumn<any>[] = [
            { id: "paymentId", header: "Payment ID", render: (row) => <span className="text-xs font-medium text-fg font-mono">{row.shortId || row.id || "-"}</span> },
            { id: "date", header: "Date", render: (row) => <span className="text-xs text-fg-secondary">{row.date || "-"}</span> },
            { id: "client", header: "Client", render: (row) => <span className="text-xs text-fg-secondary">{row.clientName}</span> },
            {
              id: "stage",
              header: "Stage",
              render: (row) => {
                if (!row.entityId) {
                  const wfStages = defaultPayStages;
                  const overrideId = recordedStageOverrides[String(row.id)];
                  const matchedStage =
                    wfStages.find((st) => st.id === (overrideId || row.stageId) || st.name.toLowerCase() === String(row.statusLabel || "").toLowerCase()) ||
                    wfStages.find((st) => st.systemCategory === "completed") ||
                    wfStages[0];
                  return (
                    <div onClick={(e) => e.stopPropagation()}>
                      <SegmentedStageBar
                        stages={wfStages}
                        currentStageName={matchedStage?.name}
                        currentStageId={matchedStage?.id}
                        onStageSelect={(st) => updateRecordedPaymentStage(String(row.id), st.id)}
                      />
                    </div>
                  );
                }
                const ent = getPaymentEntities().find((x) => x.id === row.entityId);
                if (!ent) return <span className="text-fg-faint">-</span>;
                const wf = workflowOfPayment(ent, payWorkflows);
                const st = stageOfPayment(ent, payWorkflows);
                return (
                  <div onClick={(e) => e.stopPropagation()}>
                    <SegmentedStageBar
                      stages={wf.stages}
                      currentStageName={st?.name}
                      currentStageId={st?.id}
                      onStageSelect={(next) => setPaymentStage(ent.id, next.id)}
                    />
                  </div>
                );
              },
            },
            { id: "paymentType", header: "Payment Type", render: (row) => <span className="text-xs text-fg-secondary">{row.paymentType || "Self-Pay"}</span> },
            {
              id: "reference",
              header: "Reference",
              render: (row) =>
                row.entityTypeLabel === "Deposit" ? (
                  row.isFullyRefunded ? (
                    <span className="text-xs font-medium text-fg-muted">Refunded</span>
                  ) : row.remainingBalance > 0 ? (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {row.entityRefId && row.entityRefId !== "-" && (
                        <span className="text-xs font-mono text-fg-secondary">{row.entityRefId} ·</span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setApplyPaymentTarget(row);
                        }}
                        className="text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer"
                        title="Link to an invoice"
                      >
                        Link to Invoice
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-mono text-fg-secondary">{row.entityRefId}</span>
                  )
                ) : (
                  <span className="text-xs font-mono text-fg-secondary">{row.entityRefId}</span>
                ),
            },
            {
              id: "linkedRecord",
              header: "Linked Record",
              render: (row) => {
                const parts: string[] = [];
                if (row.appointmentId) parts.push(`Appt #${row.appointmentId}`);
                if (row.processId) parts.push(row.processId);
                if (row.stageId) parts.push(row.stageId);
                if (row.recordId && String(row.recordId) !== String(row.appointmentId)) parts.push(`Rec ${row.recordId}`);
                return parts.length > 0 ? (
                  <span className="text-xs font-mono text-fg-secondary truncate max-w-[180px] inline-block" title={parts.join(" · ")}>
                    {parts.join(" · ")}
                  </span>
                ) : (
                  <span className="text-xs text-fg-muted">—</span>
                );
              },
            },
            {
              id: "amount",
              header: "Amount",
              align: "right",
              render: (row) => {
                const amt = Number(row.amount) || 0;
                const isNeg = amt < 0 || row.isRefundRow;
                const absVal = Math.abs(amt);
                return (
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      isNeg ? "text-rose-600" : "text-fg"
                    }`}
                  >
                    {isNeg ? `-${money(currentRegion(), absVal)}` : money(currentRegion(), absVal)}
                  </span>
                );
              },
            },
            {
              id: "balance",
              header: "Balance",
              align: "right",
              render: (row) =>
                row.entityTypeLabel === "Deposit" || row.remainingBalance > 0 ? (
                  row.remainingBalance > 0 && !row.isFullyRefunded ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setApplyPaymentTarget(row);
                      }}
                      className="text-xs font-semibold tabular-nums text-primary-fg-600 hover:underline cursor-pointer"
                      title="Apply remaining balance to an invoice"
                    >
                      {money(currentRegion(), row.remainingBalance)}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold tabular-nums text-fg">
                      {money(currentRegion(), row.remainingBalance)}
                    </span>
                  )
                ) : (
                  <span className="text-xs text-fg-muted">-</span>
                ),
            },
          ];

          const paymentRowActions: TableRowAction<any>[] = [
            {
              label: "View Details",
              onClick: (row) => setSelectedPaymentDetail(row),
            },
            {
              label: "Test (Dev)",
              disabled: (row) => !row.entityId,
              onClick: (row) => setTestPaymentId(row.entityId),
            },
            {
              label: "Share Document",
              onClick: (row) => setSharePaymentDocRow(row),
            },
            {
              label: "Apply to Invoice",
              disabled: (row) => row.isFullyRefunded || row.isRefundRow || !(row.remainingBalance > 0),
              onClick: (row) => {
                if (row.isFullyRefunded || row.isRefundRow) {
                  toast.error("Refunded payments cannot be applied to an invoice");
                  return;
                }
                if (row.remainingBalance > 0) {
                  setApplyPaymentTarget(row);
                } else {
                  toast.info("Only payments with remaining balance can be applied to an invoice");
                }
              },
            },
            {
              label: "Refund",
              disabled: (row) => row.isFullyRefunded || row.isRefundRow || !(row.remainingBalance > 0),
              onClick: (row) => {
                if (row.isFullyRefunded || row.isRefundRow) {
                  toast.error("This payment cannot be refunded");
                  return;
                }
                if (row.remainingBalance > 0) {
                  setRefundFromPaymentRow(row);
                } else {
                  toast.info("Only payments with remaining balance can be refunded");
                }
              },
            },
            {
              label: "View Invoice",
              onClick: (row) => {
                const matched = invoices.find((inv) => inv.id === row.invoiceId);
                if (matched) {
                  handleOpenDetailDrawer(matched);
                } else {
                  toast.info("This payment is not linked to an invoice yet");
                }
              },
            },
            {
              label: "Copy Reference",
              onClick: (row) => {
                const ref = row.reference || row.shortId || row.id;
                navigator.clipboard?.writeText(String(ref));
                toast.success(`Copied ${ref}`);
              },
            },
          ];

          return (
            <TableComponent
              data={paymentRows}
              columns={paymentColumns}
              rowActions={paymentRowActions}
              onRowClick={(row) => setSelectedPaymentDetail(row)}
              defaultRowsPerPage={20}
              emptyMessage="No payments recorded yet."
            />
          );
        })()}

        {viewMode === "unlinked" && (
          <div className="mb-2 flex items-center gap-3">
            <button type="button" onClick={() => setViewMode("list")} data-testid="unlinked-back" className="text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer">&larr; Invoices</button>
            <span className="text-sm font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>Unlinked payments</span>
          </div>
        )}
        {viewMode === "unlinked" && (
          <UnlinkedPayments invoices={contextInvoices} clientName={(id) => allClients.find((c: any) => c.id === id)?.name || contextInvoices.find((i) => i.clientId === id)?.clientName || id} />
        )}

        {/* View Mode: Kanban Board View (Matching Deals.tsx lines 2565-2715 100%) */}
        {viewMode === "kanban" && (
          <div className="relative group/kanban">
            {/* Scroll Left Semi-circle Button */}
            <button
              type="button"
              onClick={() => {
                if (kanbanScrollRef.current) {
                  kanbanScrollRef.current.scrollBy({ left: -320, behavior: "smooth" });
                }
              }}
              className="absolute left-0 top-1/2 -translate-y-1/2 z-30 w-9 h-20 bg-surface/95 hover:bg-surface shadow-xl border border-line rounded-r-full flex items-center justify-center text-fg-secondary transition-all opacity-80 hover:opacity-100 hover:scale-105"
              title="Scroll Left"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Scroll Right Semi-circle Button */}
            <button
              type="button"
              onClick={() => {
                if (kanbanScrollRef.current) {
                  kanbanScrollRef.current.scrollBy({ left: 320, behavior: "smooth" });
                }
              }}
              className="absolute right-0 top-1/2 -translate-y-1/2 z-30 w-9 h-20 bg-surface/95 hover:bg-surface shadow-xl border border-line rounded-l-full flex items-center justify-center text-fg-secondary transition-all opacity-80 hover:opacity-100 hover:scale-105"
              title="Scroll Right"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Horizontal Scrollable Column Container */}
            <div
              ref={kanbanScrollRef}
              className="flex gap-3 overflow-x-auto pb-4 pt-1 px-1 transition-all"
              style={{
                scrollBehavior: "smooth",
                scrollbarWidth: "thin",
                scrollbarColor: "var(--fg-subtle) var(--line-subtle)",
              }}
            >
              {kanbanColumns.map((col) => {
                const columnInvoices = filteredInvoices.filter((inv) => inv.currentStageId === col.id || inv.status === col.category);
                const columnTotal = columnInvoices.reduce((sum, i) => sum + i.total, 0);

                return (
                  <div
                    key={col.id}
                    className="flex-shrink-0 flex flex-col rounded-lg overflow-hidden"
                    style={{ width: "235px", border: "1px solid transparent" }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.currentTarget.style.borderColor = "var(--link-alt3)";
                      e.currentTarget.style.borderStyle = "dashed";
                    }}
                    onDragLeave={(e) => {
                      e.currentTarget.style.borderColor = "transparent";
                      e.currentTarget.style.borderStyle = "solid";
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.currentTarget.style.borderColor = "transparent";
                      e.currentTarget.style.borderStyle = "solid";
                      if (!draggedInvoiceId) return;

                      const targetInv = invoices.find((i) => i.id === draggedInvoiceId);
                      if (!targetInv) return;

                      if (col.category === "overdue") {
                        toast.error("Overdue status is system-derived from due date and cannot be set manually.");
                        setDraggedInvoiceId(null);
                        return;
                      }

                      if (col.category === "sent") {
                        sendInvoice(targetInv.id, "whatsapp");
                        toast.success(`Invoice ${targetInv.id} sent via WhatsApp`);
                      } else if (col.category === "paid") {
                        const remaining = Math.max(0, targetInv.total - (targetInv.amountPaid || 0));
                        invoiceService.recordPayment(targetInv.id, remaining, "cash", "Settled via Kanban drag-to-Paid");
                        toast.success(`Invoice ${targetInv.id} balance (${fmtMoney(remaining)}) paid`);
                      } else if (col.category === "partially_paid") {
                        setPaymentModalInvoice(targetInv);
                      } else if (col.category === "void") {
                        voidInvoice(targetInv.id);
                        toast.success(`Invoice ${targetInv.id} voided`);
                      } else {
                        const stage = invoiceProcess.stages.find((s) => s.id === col.id);
                        if (stage) {
                          let storedFields: Record<string, any> = {};
                          try {
                            const raw = localStorage.getItem(`mantra_inv_fields_${targetInv.id}`);
                            if (raw) storedFields = JSON.parse(raw);
                          } catch {}
                          const mergedValues = {
                            ...storedFields,
                            client_name: targetInv.clientName,
                            email: targetInv.clientEmail,
                            total_amount: targetInv.total,
                            notes: targetInv.notes,
                          };
                          const missing = getMissingRequiredProcessFields({
                            module: "invoice",
                            currentStageName: stage.name,
                            allFields: getAllFields("invoice"),
                            fieldValues: mergedValues,
                          });
                          if (missing.length > 0) {
                            setRequiredFieldsModalState({
                              isOpen: true,
                              invoice: targetInv,
                              targetStage: stage,
                              missingFields: missing,
                              initialValues: mergedValues,
                            });
                            setDraggedInvoiceId(null);
                            return;
                          }
                          executeInvoiceMoveToStage(targetInv, stage);
                        } else {
                          invoiceService.moveToStage(targetInv.id, col.id, { type: "manual", ruleName: `Kanban drag to ${col.title}` });
                          toast.success(`Invoice moved to ${col.title}`);
                        }
                      }

                      setDraggedInvoiceId(null);
                    }}

                  >
                    {/* Column Header (Matching Deals.tsx line 2566) */}
                    <div className="px-3 py-3" style={{ backgroundColor: col.headerBg }}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-fg-on-emphasis font-bold" style={{ fontSize: "14px", fontFamily: "Outfit, sans-serif" }}>
                          {col.title}
                        </span>
                        <div
                          className="px-2 py-0.5 rounded-full text-xs font-semibold"
                          style={{ backgroundColor: "var(--accent-cyan-500-alt)", color: "var(--fg-on-emphasis)", minWidth: "20px", textAlign: "center" }}
                        >
                          {columnInvoices.length}
                        </div>
                      </div>
                      <div style={{ fontSize: "10px", color: "var(--fg-subtle-alt4)", fontFamily: "Outfit, sans-serif" }}>
                        Subtotal: {money(currentRegion(), columnTotal)}
                      </div>
                    </div>

                    {/* Column Card Container (Matching Deals.tsx line 2584) */}
                    <div
                      className="p-3 flex-1"
                      style={{ maxHeight: "560px", overflowY: "auto", backgroundColor: "var(--surface-subtle)" }}
                    >
                      <div className="space-y-3">
                        {columnInvoices.map((inv) => {
                          const isCardMenuOpen = openCardMenuId === inv.id;
                          const isEditDisabled = inv.status === "paid" || inv.status === "void";

                          return (
                            <div
                              key={inv.id}
                              draggable
                              onDragStart={() => setDraggedInvoiceId(inv.id)}
                              onDragEnd={() => setDraggedInvoiceId(null)}
                              className="bg-surface rounded-lg cursor-move transition-all group hover:shadow-md"
                              style={{
                                boxShadow: draggedInvoiceId === inv.id
                                  ? "0 8px 24px rgba(0,0,0,0.15)"
                                  : "0 1px 4px rgba(0,0,0,0.07)",
                                transform: draggedInvoiceId === inv.id ? "rotate(2deg)" : "none",
                                padding: "12px",
                                border: "1px solid var(--line)",
                              }}
                            >
                              {/* Row 1: Client name + ⋯ menu (Matching Deals.tsx line 2611) */}
                              <div className="flex items-start justify-between mb-2">
                                <span
                                  onClick={() => handleOpenDetail(inv)}
                                  className="font-bold leading-tight flex-1 pr-1 text-left cursor-pointer hover:underline"
                                  style={{ fontSize: "13px", color: "var(--link-alt3)", fontFamily: "Outfit, sans-serif", padding: 0 }}
                                >
                                  {inv.clientName}
                                </span>
                                <div className="relative flex-shrink-0">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenCardMenuId(isCardMenuOpen ? null : inv.id);
                                    }}
                                    className="p-0.5 rounded hover:bg-surface-muted-alt transition-colors opacity-0 group-hover:opacity-100"
                                    style={{ color: "var(--fg-subtle-alt4)" }}
                                  >
                                    <MoreVertical className="w-3.5 h-3.5" />
                                  </button>
                                  {isCardMenuOpen && (
                                    <>
                                      <div className="fixed inset-0 z-40" onClick={() => setOpenCardMenuId(null)} />
                                      <div
                                        className="absolute right-0 bg-surface border border-line-alt rounded-lg shadow-lg z-50 py-1"
                                        style={{ top: "20px", minWidth: "130px" }}
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <button
                                          onClick={() => handleOpenDocument(inv)}
                                          className="w-full text-left px-3 py-1.5 text-xs text-fg-secondary-alt hover:bg-surface-subtle flex items-center gap-2 transition-colors"
                                        >
                                          <Eye className="w-3.5 h-3.5 text-fg-subtle-alt" />
                                          View
                                        </button>
                                        {inv.status !== "paid" && inv.status !== "void" && (
                                           <button
                                             onClick={() => {
                                               setOpenCardMenuId(null);
                                               setPaymentModalInvoice(inv);
                                               setIsRecordPaymentOpen(true);
                                             }}
                                             className="w-full text-left px-3 py-1.5 text-xs text-success-fg-700 font-bold hover:bg-success-50 flex items-center gap-2 transition-colors border-b border-line-subtle-alt"
                                           >
                                             <CreditCard className="w-3.5 h-3.5 text-success-fg-600" />
                                             Add Payment
                                           </button>
                                         )}
                                        {!isEditDisabled && (
                                          <button
                                            onClick={() => handleEditInvoice(inv)}
                                            className="w-full text-left px-3 py-1.5 text-xs text-fg-secondary-alt hover:bg-surface-subtle flex items-center gap-2 transition-colors"
                                          >
                                            <Pencil className="w-3.5 h-3.5 text-fg-subtle-alt" />
                                            Edit
                                          </button>
                                        )}
                                        <button
                                          onClick={() => handleDeleteInvoice(inv)}
                                          className="w-full text-left px-3 py-1.5 text-xs text-danger-fg-500 hover:bg-danger-50 flex items-center gap-2 transition-colors"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          Delete
                                        </button>
                                      </div>
                                    </>
                                  )}
                                </div>
                              </div>

                              {/* Row 2: Amount (Matching Deals.tsx metrics row) */}
                              <div className="flex items-center gap-1.5 mb-1.5">
                                <span style={{ fontSize: "11px", color: "var(--fg-subtle-alt4)", fontFamily: "Outfit, sans-serif" }}>Amount</span>
                                <span style={{ fontSize: "12px", color: "var(--fg)", fontFamily: "Outfit, sans-serif", fontWeight: 700 }}>
                                  {money(currentRegion(), inv.total)}
                                </span>
                              </div>

                              {/* Row 3: Status badge (Matching Deals.tsx line 2671) */}
                              <div className="flex items-center gap-1.5 mb-1.5">
                                <span style={{ fontSize: "11px", color: "var(--fg-subtle-alt4)", fontFamily: "Outfit, sans-serif" }}>Status</span>
                                {getStatusBadge(inv.status)}
                              </div>

                              {/* Row 4: Due date (Matching Deals.tsx line 2690) */}
                              <div className="flex items-center gap-1.5 mb-1.5">
                                <span style={{ fontSize: "11px", color: "var(--fg-subtle-alt4)", fontFamily: "Outfit, sans-serif" }}>Due Date</span>
                                <span style={{ fontSize: "11px", color: inv.status === "overdue" ? "var(--danger-fg-600)" : "var(--fg-soft)", fontFamily: "Outfit, sans-serif", fontWeight: inv.status === "overdue" ? 700 : 400 }}>
                                  {inv.dueDate}
                                </span>
                              </div>

                              {/* Row 5: Stage Progress Bar */}
                              <div className="flex items-center gap-1.5 mb-2 pt-1 border-t border-line-subtle">
                                <span style={{ fontSize: "11px", color: "var(--fg-subtle-alt4)", fontFamily: "Outfit, sans-serif" }}>Stage</span>
                                <InvoiceProgressBar
                                  status={inv.status}
                                  currentStageId={inv.currentStageId}
                                  stages={invoiceProcess.stages}
                                  onStatusChange={(newSt) => handleUpdateInvoiceStatus(inv.id, newSt)}
                                  interactive={true}
                                  logId={inv.id}
                                />
                              </div>

                              {/* Footer: Responsible (Matching Deals.tsx line 2702) */}
                              <div
                                className="flex items-center justify-between pt-2"
                                style={{ borderTop: "1px solid var(--line-subtle)" }}
                              >
                                <span style={{ fontSize: "11px", color: "var(--fg-subtle-alt4)", fontFamily: "Outfit, sans-serif" }}>Responsible</span>
                                <span style={{ fontSize: "11px", color: "var(--fg-muted-alt2)", fontFamily: "Outfit, sans-serif", fontWeight: 500 }}>
                                  {inv.createdBy === "system" ? "Automated Flow" : inv.createdBy}
                                </span>
                              </div>
                            </div>
                          );
                        })}

                        {columnInvoices.length === 0 && (
                          <div className="text-center py-10 border border-dashed border-line rounded-lg text-xs text-fg-subtle">
                            No invoices
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Invoice Quick Glance Detail Drawer */}
      <InvoiceDetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        invoice={
          selectedInvoice
            ? invoices.find((i) => i.id === selectedInvoice.id) || selectedInvoice
            : null
        }
        onOpenDocument={(inv) => {
          setIsDetailDrawerOpen(false);
          handleOpenDocument(inv);
        }}
      />

      {/* Standalone / Editing Invoice Drawer */}
      <CreateInvoiceDrawer
        isOpen={isCreateDrawerOpen}
        onClose={() => setIsCreateDrawerOpen(false)}
        editingInvoice={editingInvoice}
      />

      {/* Official Invoice Document View Drawer (Generate Document from Template) */}
      {isDocumentModalOpen && selectedDocumentInvoice && (
        <GenerateDocumentDrawer
          isOpen={isDocumentModalOpen}
          onClose={() => {
            setIsDocumentModalOpen(false);
            setSelectedDocumentInvoice(null);
          }}
          client={{
            id: selectedDocumentInvoice.clientId || selectedDocumentInvoice.id,
            name: selectedDocumentInvoice.clientName || "Client",
            email: selectedDocumentInvoice.clientEmail || "",
            phone: selectedDocumentInvoice.clientPhone || "",
          }}
          initialTemplate={getDefaultDocumentTemplate("invoice")}
          entityType="invoice"
          entityId={selectedDocumentInvoice.id}
          invoiceData={selectedDocumentInvoice}
          isReadOnly={true}
        />
      )}

      <HowItWorksModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How Invoices Works"
        summary="Invoices matches the exact layout, header structure, stage blocks, card design, and action menus of the Processes page."
        bullets={[
          "Card design matches Processes page: Client name, Amount, Status, Due Date, Stage Bar, and Responsible",
          "All 6 invoice stages (Draft, Sent, Viewed, Paid, Overdue, Void) accessible via progress bar and Kanban columns",
          "Use floating horizontal scroll buttons or slider to navigate across all 6 columns effortlessly",
          "Use the 3-dot kebab menu to View Document, Edit, or Delete/Void invoices",
        ]}
        guideUrl="/guide/invoices"
      />
      {clientDrawerId && <ContactDetailDrawer isOpen clientId={clientDrawerId} onClose={() => setClientDrawerId(null)} />}

      <PaymentSettingsDrawer
        isOpen={isPaymentSettingsOpen}
        onClose={() => setIsPaymentSettingsOpen(false)}
      />

      {testPaymentId && (
        <TestPaymentPopup
          paymentId={testPaymentId}
          sym={fmtMoney(0).startsWith("₹") ? "₹" : "$"}
          onClose={() => setTestPaymentId(null)}
        />
      )}

      <PaymentDetailDrawer
        isOpen={Boolean(selectedPaymentDetail) || Boolean(refundFromPaymentRow)}
        onClose={() => {
          setSelectedPaymentDetail(null);
          setRefundFromPaymentRow(null);
        }}
        payment={selectedPaymentDetail}
        clientId={refundFromPaymentRow?.clientId || undefined}
        preSelectedRefundPaymentId={refundFromPaymentRow?.id || null}
        onViewInvoice={(invId) => {
          const matched = invoices.find((i) => i.id === invId);
          setSelectedPaymentDetail(null);
          setRefundFromPaymentRow(null);
          if (matched) handleOpenDetailDrawer(matched);
        }}
      />

      {sharePaymentDocRow && (
        <ShareDocumentDrawer
          isOpen={Boolean(sharePaymentDocRow)}
          onClose={() => setSharePaymentDocRow(null)}
          documentTitle={`Payment Receipt · ${sharePaymentDocRow.shortId || sharePaymentDocRow.id}`}
          client={{
            id: sharePaymentDocRow.clientId || sharePaymentDocRow.id,
            name: sharePaymentDocRow.clientName || "Client",
            email:
              allClients.find((c: any) => c.id === sharePaymentDocRow.clientId)?.email ||
              sharePaymentDocRow.clientEmail ||
              "",
            phone:
              allClients.find((c: any) => c.id === sharePaymentDocRow.clientId)?.phone ||
              sharePaymentDocRow.clientPhone ||
              "",
          }}
          hideLinkOption={true}
        />
      )}

      <ShareFormDrawer
        target={
          shareLinkInvoice
            ? {
                id: 0,
                name: `${shareLinkInvoice.invoiceNumber || shareLinkInvoice.id} · ${fmtMoney(getInvoicePaidBreakdown(shareLinkInvoice).balance)} due`,
                kind: "form",
                status: "live",
              }
            : null
        }
        headerLabel="GENERATE PAYMENT LINK"
        linkLabel="PAYMENT LINK"
        paymentContext={shareLinkInvoice ? { invoiceId: shareLinkInvoice.id, invoiceLabel: shareLinkInvoice.invoiceNumber || shareLinkInvoice.id } : undefined}
        customUrl={shareLinkInvoice ? `https://pay.mantra-assist.mock/${shareLinkInvoice.id}` : undefined}
        fixedClient={
          shareLinkInvoice
            ? {
                id: shareLinkInvoice.clientId || shareLinkInvoice.id,
                name: shareLinkInvoice.clientName || "Client",
                email: shareLinkInvoice.clientEmail || "",
                phone: shareLinkInvoice.clientPhone || "",
              }
            : undefined
        }
        paymentAmountConfig={
          shareLinkInvoice
            ? {
                balanceDue: getInvoicePaidBreakdown(shareLinkInvoice).balance,
                currencySymbol: fmtMoney(0).startsWith("₹") ? "₹" : "$",
              }
            : undefined
        }
        onClose={() => setShareLinkInvoice(null)}
        onSend={({ channel }) => {
          if (shareLinkInvoice) {
            sendInvoice(
              shareLinkInvoice.id,
              channel === "whatsapp" ? "whatsapp" : channel === "sms" ? "sms" : "email"
            );
          }
        }}
      />

      <SendInvoiceDrawer
        isOpen={Boolean(sendInvoiceTarget)}
        onClose={() => setSendInvoiceTarget(null)}
        invoice={sendInvoiceTarget}
        balanceDue={sendInvoiceTarget ? getInvoicePaidBreakdown(sendInvoiceTarget).balance : 0}
        paymentAmountConfig={
          sendInvoiceTarget
            ? {
                balanceDue: getInvoicePaidBreakdown(sendInvoiceTarget).balance,
                currencySymbol: fmtMoney(0).startsWith("₹") ? "₹" : "$",
              }
            : undefined
        }
        onSendInvoice={({ channel }) => {
          if (sendInvoiceTarget) {
            sendInvoice(sendInvoiceTarget.id, channel);
          }
        }}
      />

      {(isRecordPaymentOpen || Boolean(applyPaymentTarget)) && (
        <RecordPaymentModal
          isOpen={isRecordPaymentOpen || Boolean(applyPaymentTarget)}
          onClose={() => {
            setIsRecordPaymentOpen(false);
            setPaymentModalInvoice(null);
            setApplyPaymentTarget(null);
          }}
          clientId={applyPaymentTarget?.clientId || paymentModalInvoice?.clientId || ""}
          clientName={applyPaymentTarget?.clientName || paymentModalInvoice?.clientName || ""}
          preSelectedInvoiceId={paymentModalInvoice?.id || null}
          existingPayment={applyPaymentTarget}
        />
      )}

      {/* Required Fields Modal when stage changes */}
      <RequiredFieldsModal
        isOpen={requiredFieldsModalState.isOpen}
        onClose={() => setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }))}
        clientName={requiredFieldsModalState.invoice?.clientName || "Invoice"}
        clientId={requiredFieldsModalState.invoice?.clientId || ""}
        processName="Invoice Process"
        targetStageName={requiredFieldsModalState.targetStage?.name || ""}
        missingFields={requiredFieldsModalState.missingFields}
        allFields={getAllFields("invoice")}
        initialValues={requiredFieldsModalState.initialValues}
        onConfirm={(filledValues) => {
          if (requiredFieldsModalState.invoice && requiredFieldsModalState.targetStage) {
            executeInvoiceMoveToStage(
              requiredFieldsModalState.invoice,
              requiredFieldsModalState.targetStage,
              filledValues
            );
          }
          setRequiredFieldsModalState((p) => ({ ...p, isOpen: false }));
        }}
      />

      <PaymentGateModal
        isOpen={invoiceGateState.isOpen}
        check={invoiceGateState.check}
        recordType="invoice"
        recordId={invoiceGateState.inv?.id || ""}
        onClose={() => setInvoiceGateState({ isOpen: false, check: null })}
        onResolved={() => {
          const { inv, stage } = invoiceGateState;
          setInvoiceGateState({ isOpen: false, check: null });
          if (inv && stage) {
            executeInvoiceMoveToStage(inv, stage);
          }
        }}
      />

    </div>
  );
}

