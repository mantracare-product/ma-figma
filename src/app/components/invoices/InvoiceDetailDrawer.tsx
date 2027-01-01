import { getStoredClaims, claimMoney } from "../../../lib/claimsStore";
import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  FileText,
  User,
  Calendar,
  Send,
  CreditCard,
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  Mail,
  MessageSquare,
  Upload,
  Plus,
  Printer,
  ChevronDown,
  FileCheck,
  Download,
  Eye,
  Wallet,
  Receipt,
  Sparkles,
  X,
  Link as LinkIcon,
  Shield,
  Layers,
  Settings,
  Search,
  Trash2,
  Mic,
  PanelRightClose,
  PanelRightOpen,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { toast } from "sonner";
import NewConsultationDrawer from "../scribe/NewConsultationDrawer";
import { ClientInvoice, InvoiceStatus, InvoicePaymentRecord, InvoiceLineItem } from "../../types/invoiceTypes";
import { useInvoices } from "../../context/InvoiceContext";
import { ChevronStageRibbon } from "../common/ChevronStageRibbon";
import PremiumSelect from "../ui/PremiumSelect";
import DraggableOverviewSections, { OverviewSection } from "../profile/DraggableOverviewSections";
import ActivityTab, { ActivityLogEntry } from "../activity/ActivityTab";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import { appendActivity, getActivity, subscribeToActivity } from "../../../lib/activityEngine";
import { hasInvoiceAutomation } from "../../../lib/invoiceService";
import { computeInvoiceTotals } from "../../../lib/invoiceWhoPays";
import { FieldBindContext } from "../fields/FieldBindContext";
import {
  computeLineTotalsWithCoupon,
  getClientCoupons,
  getCouponStatus,
  validateInvoiceCoupon,
  type Coupon,
} from "../../../lib/couponsStore";
import { useClients } from "../../../lib/clientsStore";
import { getStoredServices } from "../../../lib/servicesStore";
import { MOCK_SERVICES } from "../../../lib/mockServicesData";
import CreateClaimDrawer from "../claims/CreateClaimDrawer";
import { invoiceTitle } from "../../../lib/invoicePreview";
import DocumentsTab from "../profile/DocumentsTab";
import RecordPaymentModal from "./RecordPaymentModal";
import { SegmentedStageBar } from "../common/SegmentedStageBar";
import {
  resolvePaymentStage,
  getPaymentWorkflows,
  setRecordedPaymentStage,
} from "../../../lib/paymentWorkflow";
import ShareFormDrawer from "../webform/ShareFormDrawer";
import SendInvoiceDrawer from "./SendInvoiceDrawer";
import { TableComponent, TableColumn } from "../ui/TableComponent";
import MetricCapsuleRow from "../ui/MetricCapsuleRow";
import PageTopBar from "../layout/PageTopBar";
import InvoicePaymentsTab from "./InvoicePaymentsTab";
import WorkflowGearDropdown from "../workflow/WorkflowGearDropdown";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "../ui/dropdown-menu";
import {
  useFieldRegistry,
  FieldDefinition,
  SectionDefinition,
  SECTION_REGISTRY_EVENT,
  FIELD_REGISTRY_EVENT,
} from "../../context/FieldRegistryContext";
import { useOrganization } from "../../context/OrganizationContext";
import { getStoredProcesses, DEFAULT_ENTITY_PROCESSES, Process, Stage, PROCESS_STORE_EVENT } from "../../../lib/useProcessStore";
import { invoiceService, findInvoiceDocumentAutomation, generateInvoiceDocument } from "../../../lib/invoiceService";
import BookingSelect, { type BookingSelectOption } from "../appointments/booking/BookingSelect";
import { Row, inputCls } from "../appointments/AppointmentDrawer";
import { getInvoiceCategoryBreakdown, SAMPLE_INVOICE_CLAIMS } from "../../../lib/invoiceBalance";
import PaymentRowMenu from "../payments/PaymentRowMenu";
import { SelectFieldsModal, CreateFieldModal } from "../help/FieldManager";
import { AdminSectionDrawer } from "../../pages/admin/components/AdminSectionDrawer";
import { getStoredAdvanceListById } from "../../../lib/advanceListStore";
import { getStoredClientDocuments, CLIENT_DOCUMENTS_EVENT } from "../../../lib/clientDocumentsStore";
import RequiredFieldsModal from "../deals/RequiredFieldsModal";
import { getMissingRequiredProcessFields, MissingRequiredField } from "../../../lib/processFieldValidation";
import { fmtMoney } from "../../../lib/regionMoney";
import { getClientDepositBalance, consumeClientDeposit } from "../../../lib/depositsStore";
import {
  autoGeneratePaymentReceiptDocument,
  autoGenerateInvoiceReceiptDocument,
  buildInvoiceReceiptHtml,
  getReceiptTemplates,
  setDefaultReceiptTemplate,
  openHtmlPreviewWindow,
} from "../../../lib/receiptTemplatesStore";

export interface InvoiceDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: ClientInvoice | null;
  onOpenDocument?: (invoice: ClientInvoice) => void;
  mode?: "create" | "view";
  prefillClientId?: string;
  prefillClientName?: string;
  prefillAppointmentId?: string | number;
  prefillAppointmentTitle?: string;
  onInvoiceCreated?: (invoice: ClientInvoice) => void;
}

const DEFAULT_INVOICE_SECTIONS: OverviewSection[] = [
  {
    id: "sec-inv-details",
    title: "Invoice Summary",
    description: "Client, invoice number, dates, category, and claim link",
    iconName: "file-text",
    source: "system",
    module: "invoice",
    isCustom: true,
    fieldKeys: [],
  },
  {
    id: "sec-inv-items",
    title: "Services & Billing",
    description: "Itemized services, consultation rates, and totals",
    iconName: "table",
    source: "system",
    module: "invoice",
    fieldKeys: [
      "billing",
      "subtotal",
      "tax_amount",
      "payable_amount",
    ],
  },
  {
    id: "sec-inv-share",
    title: "Payment Breakdown",
    description: "Self-pay and insurance coverage split",
    iconName: "credit-card" as any,
    source: "system",
    module: "invoice",
    isCustom: true,
    fieldKeys: [],
  },
  {
    id: "sec-inv-receipt",
    title: "Invoice Receipt",
    description: "Generated invoice receipt document",
    iconName: "file-text" as any,
    source: "system",
    module: "invoice",
    isCustom: true,
    fieldKeys: [],
  },
];

export default function InvoiceDetailDrawer({
  isOpen,
  onClose,
  invoice,
  onOpenDocument,
  mode,
  prefillClientId,
  prefillClientName,
  prefillAppointmentId,
  prefillAppointmentTitle,
  onInvoiceCreated,
}: InvoiceDetailDrawerProps) {
  const navigate = useNavigate();
  const { invoices, createInvoiceFromAppointment, updateInvoice, updateInvoiceStatus, sendInvoice, voidInvoice, getPaymentsByInvoice, getClientCredit, recordPayment } = useInvoices();
  const { clients } = useClients();
  const { activeOrganization } = useOrganization();
  const { getSectionsForOrg, getFieldsForOrg, getAllFields, addCustomSection, updateCustomSection } = useFieldRegistry();

  // Active Tab
  const [activeTab, setActiveTab] = useState<"overview" | "claims" | "documents" | "payments">("overview");
  const [copiedLink, setCopiedLink] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [isShareLinkOpen, setIsShareLinkOpen] = useState(false);
  const [isSendInvoiceOpen, setIsSendInvoiceOpen] = useState(false);
  const [isCreateClaimOpen, setIsCreateClaimOpen] = useState(false);
  const [showScribeModal, setShowScribeModal] = useState(false);
  const [savedInvoiceId, setSavedInvoiceId] = useState<string | null>(null);
  const [draftInvoice, setDraftInvoice] = useState<ClientInvoice | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponDropdownOpen, setCouponDropdownOpen] = useState(false);
  const [requiredFieldsModalState, setRequiredFieldsModalState] = useState<{
    isOpen: boolean;
    targetStage: Stage | null;
    missingFields: MissingRequiredField[];
  }>({
    isOpen: false,
    targetStage: null,
    missingFields: [],
  });

  // Field Management Modals
  const [fieldManagerOpen, setFieldManagerOpen] = useState(false);
  const [fieldManagerMode, setFieldManagerMode] = useState<"select" | "create">("select");
  const [sectionDrawerOpen, setSectionDrawerOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionDefinition | null>(null);
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);

  const isCreateMode = (mode === "create" || !invoice) && !savedInvoiceId;
  const isSaved = !isCreateMode;

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab("overview");
    if (invoice) {
      setSavedInvoiceId(null);
      setDraftInvoice(null);
      return;
    }
    setSavedInvoiceId(null);
    const allServices = [...getStoredServices(), ...MOCK_SERVICES];
    const matchedSvc = prefillAppointmentTitle
      ? allServices.find((s) => s.name.toLowerCase() === String(prefillAppointmentTitle).toLowerCase()) || allServices[0]
      : allServices[0];
    const targetClient =
      prefillClientId || prefillClientName
        ? clients.find((c) => c.id === prefillClientId || (prefillClientName && c.name === prefillClientName))
        : undefined;
    const today = new Date().toISOString().split("T")[0];
    const due = new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0];
    const initialItems = prefillAppointmentTitle
      ? [
          {
            id: "li-draft-1",
            source: "service" as const,
            serviceId: matchedSvc ? String(matchedSvc.id) : undefined,
            code: (matchedSvc as any)?.cptCode || "",
            description: prefillAppointmentTitle,
            quantity: 1,
            unitPrice: Number(matchedSvc?.price ?? 0) || 0,
            taxPercent: Number(matchedSvc?.tax ?? 5),
          },
        ]
      : [];
    const totals = computeInvoiceTotals(initialItems, "amount", 0);
    const autoInvNo = `INV-CL-${String(1055 + Math.floor((Date.now() % 8900))).slice(0, 4)}`;
    setDraftInvoice({
      id: "INV-NEW",
      invoiceNumber: autoInvNo,
      clientId: targetClient?.id || "",
      clientName: targetClient?.name || prefillClientName || "",
      clientEmail: targetClient?.email || "",
      clientPhone: targetClient?.phone || "",
      appointmentId: prefillAppointmentId ? String(prefillAppointmentId) : undefined,
      appointmentTitle: prefillAppointmentTitle,
      status: "draft",
      statusLabel: "Draft",
      currency: "INR",
      billingType: "cash",
      lineItems: initialItems,
      subtotal: totals.subtotal,
      discountType: "amount",
      discountValue: 0,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      amountPaid: 0,
      createdAt: new Date().toISOString(),
      createdBy: "Admin User",
      issueDate: today,
      dueDate: due,
      paymentMode: "Bank Transfer",
    });
  }, [isOpen, invoice?.id, mode, prefillClientId, prefillClientName, prefillAppointmentId, prefillAppointmentTitle]);

  // Live Invoice state from store / context
  const liveInvoice = useMemo(() => {
    const targetId = savedInvoiceId || invoice?.id;
    if (targetId) {
      return invoices.find((i) => i.id === targetId) || invoiceService.getInvoiceById(targetId) || invoice || draftInvoice;
    }
    return draftInvoice;
  }, [invoices, invoice, savedInvoiceId, draftInvoice]);
  const invoiceClaims = isSaved && liveInvoice ? getStoredClaims().filter((c) => c.invoiceId && String(c.invoiceId) === String(liveInvoice.id)) : [];

  // Invoice Process & Stages (always synced live with workflow changes)
  const [processTick, setProcessTick] = useState(0);
  useEffect(() => {
    const sync = () => setProcessTick((t) => t + 1);
    window.addEventListener(PROCESS_STORE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PROCESS_STORE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const invoiceProcess: Process = useMemo(() => {
    const procs = getStoredProcesses();
    const invProcs = procs.filter((p) => p.entityType === "invoice" || p.id === "billing" || p.id === "billing-invoicing");
    if (liveInvoice?.processId) {
      const matched = invProcs.find((p) => p.id === liveInvoice.processId);
      if (matched) return matched;
    }
    const defaultWf = invProcs.find((p) => p.isDefaultWorkflow);
    return defaultWf || invProcs[0] || DEFAULT_ENTITY_PROCESSES.invoice;
  }, [liveInvoice?.processId, processTick, isOpen]);

  const invoiceStages: Stage[] = useMemo(() => {
    return invoiceProcess.stages || DEFAULT_ENTITY_PROCESSES.invoice.stages;
  }, [invoiceProcess]);

  // Current stage matching
  const currentInvoiceStage: Stage | undefined = useMemo(() => {
    if (!liveInvoice) return undefined;
    if (liveInvoice.currentStageId && liveInvoice.currentStageId.trim() !== "") {
      const stageKey = liveInvoice.currentStageId.trim().toLowerCase();
      const match = invoiceStages.find(
        (s) =>
          s.id.toLowerCase() === stageKey ||
          s.name.toLowerCase() === stageKey ||
          (liveInvoice.statusLabel && s.name.toLowerCase() === liveInvoice.statusLabel.toLowerCase())
      );
      if (match) return match;
    }

    if (liveInvoice.statusLabel) {
      const match = invoiceStages.find(
        (s) => s.name.toLowerCase() === liveInvoice.statusLabel!.toLowerCase()
      );
      if (match) return match;
    }

    if (liveInvoice.status) {
      const sysCat = liveInvoice.status === "partial" ? "partially_paid" : liveInvoice.status;
      const match = invoiceStages.find(
        (s) => s.systemCategory === sysCat || s.systemCategory === liveInvoice.status || s.name.toLowerCase() === sysCat
      );
      if (match) return match;
    }

    return invoiceStages[0];
  }, [invoiceStages, liveInvoice?.currentStageId, liveInvoice?.statusLabel, liveInvoice?.status]);

  // Client Identifier for documents and activities
  const effectiveClientId = useMemo(() => {
    if (!liveInvoice) return "CL-0";
    return liveInvoice.clientId || `INV-${liveInvoice.id}`;
  }, [liveInvoice]);

  const availableCredit = useMemo(() => {
    if (!liveInvoice) return 0;
    return getClientCredit(liveInvoice.clientId);
  }, [liveInvoice, getClientCredit]);

  // Dynamic invoice documents count & list
  const [invoiceDocsCount, setInvoiceDocsCount] = useState<number>(0);
  const [invoiceDocs, setInvoiceDocs] = useState<ReturnType<typeof getStoredClientDocuments>>([]);

  useEffect(() => {
    if (!liveInvoice) {
      setInvoiceDocsCount(0);
      setInvoiceDocs([]);
      return;
    }
    const updateCount = () => {
      const allDocs = getStoredClientDocuments();
      const cleanInvId = (liveInvoice.id || "").replace(/^#/, "").trim().toLowerCase();
      const invClientName = (liveInvoice.clientName || "").trim().toLowerCase();

      const matched = allDocs.filter((d) => {
        const dInvId = (d.invoiceId || "").replace(/^#/, "").trim().toLowerCase();
        const dEntId = (d.entityId || "").replace(/^#/, "").trim().toLowerCase();
        const dNotes = (d.notes || "").toLowerCase();
        const dName = (d.name || "").toLowerCase();

        // 1. Direct Invoice ID match
        if (cleanInvId && (dInvId === cleanInvId || (d.entityType === "invoice" && dEntId === cleanInvId) || dNotes.includes(cleanInvId))) {
          return true;
        }

        // 2. Appointment link match
        if (liveInvoice.appointmentId) {
          const cleanAppt = String(liveInvoice.appointmentId).trim();
          if (d.appointmentId === cleanAppt || dNotes.includes(cleanAppt)) {
            return true;
          }
        }

        // 3. Client ID or Client Name match with Invoice/Billing Category
        const isInvoiceCategory = d.category === "Invoices" || d.category === "Billing" || dNotes.includes("invoice") || dName.includes("invoice");
        if (isInvoiceCategory) {
          if (effectiveClientId && d.clientId === effectiveClientId) {
            return true;
          }
          if (invClientName && (dName.includes(invClientName) || dNotes.includes(invClientName))) {
            return true;
          }
        }

        return false;
      });

      if (matched.length === 0 && liveInvoice) {
        try {
          const docRule = findInvoiceDocumentAutomation(liveInvoice.processId);
          const autoDoc = generateInvoiceDocument(liveInvoice, docRule?.params);
          if (autoDoc) {
            setInvoiceDocs([autoDoc]);
            setInvoiceDocsCount(1);
            return;
          }
        } catch (err) {
          console.warn("[InvoiceDetailDrawer] Auto-heal document generation error:", err);
        }
      }

      setInvoiceDocs(matched);
      setInvoiceDocsCount(matched.length);
    };

    updateCount();
    window.addEventListener(CLIENT_DOCUMENTS_EVENT, updateCount);
    window.addEventListener("storage", updateCount);
    return () => {
      window.removeEventListener(CLIENT_DOCUMENTS_EVENT, updateCount);
      window.removeEventListener("storage", updateCount);
    };
  }, [liveInvoice?.id, liveInvoice?.appointmentId, effectiveClientId]);

  // Activity logs subscription
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);
  useEffect(() => {
    if (!liveInvoice) return;
    if (isCreateMode || liveInvoice.id === "INV-NEW") {
      setActivities([]);
      return;
    }

    const candidateIds = [
      liveInvoice.clientId,
      effectiveClientId,
      liveInvoice.id,
      String(liveInvoice.appointmentId || ""),
    ].filter(Boolean) as string[];

    const load = () => {
      let list = getActivity(candidateIds, undefined, {
        appointmentId: liveInvoice.appointmentId ? String(liveInvoice.appointmentId) : undefined,
      });

      const hasInvoiceCreated = list.some(
        (e) => ((e.type as string) === "invoice_created" || e.type === "process_entry") &&
               (e.details?.primary?.includes(liveInvoice.id) || (e as any).refId === liveInvoice.id)
      );

      if (!hasInvoiceCreated) {
        const primaryId = liveInvoice.clientId || effectiveClientId;
        const sourceLabel = liveInvoice.createdBy === "rule"
          ? "Automation / Rule"
          : liveInvoice.appointmentId
          ? `Appointment #${liveInvoice.appointmentId}`
          : "Standalone";
        const baseTime = liveInvoice.createdAt ? new Date(liveInvoice.createdAt).getTime() : Date.now() - 300000;

        appendActivity({
          clientId: primaryId,
          appointmentId: liveInvoice.appointmentId ? String(liveInvoice.appointmentId) : undefined,
          processId: invoiceProcess.id,
          processName: invoiceProcess.name,
          type: "invoice_created" as any,
          refId: liveInvoice.id,
          status: "completed",
          createdBy: liveInvoice.createdBy === "rule" ? "system" : "user",
          sourceStepName: sourceLabel,
          timestamp: new Date(baseTime).toISOString(),
          details: {
            primary: `Invoice ${liveInvoice.id} created for ${liveInvoice.clientName}`,
            secondary: `Source: ${sourceLabel} · Total: ${fmtMoney(liveInvoice.total)} · Due: ${liveInvoice.dueDate || "On Receipt"}`,
          },
        });

        list = getActivity(candidateIds, undefined, {
          appointmentId: liveInvoice.appointmentId ? String(liveInvoice.appointmentId) : undefined,
        });
      }

      setActivities(list as any);
    };

    load();
    const unsub = subscribeToActivity(candidateIds, load, {
      appointmentId: liveInvoice.appointmentId ? String(liveInvoice.appointmentId) : undefined,
    });
    return unsub;
  }, [liveInvoice?.id, liveInvoice?.status, liveInvoice?.currentStageId, effectiveClientId, invoiceProcess.name, currentInvoiceStage?.name]);

  // Overview Sections & Fields State
  const REMOVED_INVOICE_FIELDS = new Set([
    "total_amount",
    "amount_paid",
    "balance_due",
    "client_credit",
    "payment_mode",
  ]);
  const REMOVED_INVOICE_SECTIONS = new Set(["sec-inv-client", "sec-inv-payment-link"]);

  const storageSectionKey = `mantra_inv_sections_layout_v10`;
  const [invoiceSections, setInvoiceSections] = useState<OverviewSection[]>(() => {
    try {
      const raw = localStorage.getItem(storageSectionKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed
            .filter((s: OverviewSection) => !REMOVED_INVOICE_SECTIONS.has(s.id))
            .map((s) => ({
              ...s,
              fieldKeys: (s.fieldKeys || []).filter((k) => !REMOVED_INVOICE_FIELDS.has(k)),
            }));
          return cleaned.length > 0 ? cleaned : DEFAULT_INVOICE_SECTIONS;
        }
      }
    } catch {}
    return DEFAULT_INVOICE_SECTIONS;
  });

  const handleSectionsChange = (newSections: OverviewSection[]) => {
    const cleaned = newSections
      .filter((s) => s.id !== "sec-inv-client")
      .map((s) => ({
        ...s,
        fieldKeys: (s.fieldKeys || []).filter((k) => !REMOVED_INVOICE_FIELDS.has(k)),
      }));
    setInvoiceSections(cleaned);
    try {
      localStorage.setItem(storageSectionKey, JSON.stringify(cleaned));
    } catch {}
  };

  // Ensure any persisted layout in localStorage is sanitized of the 4 removed fields
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageSectionKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed
            .filter((s: OverviewSection) => s.id !== "sec-inv-client")
            .map((s) => ({
              ...s,
              fieldKeys: (s.fieldKeys || []).filter((k) => !REMOVED_INVOICE_FIELDS.has(k)),
            }));
          localStorage.setItem(storageSectionKey, JSON.stringify(cleaned));
          setInvoiceSections(cleaned);
        }
      }
    } catch {}
  }, []);

  // Field values mapping
  const [fieldValues, setFieldValues] = useState<Record<string, any>>({});

  useEffect(() => {
    if (!liveInvoice) return;

    let storedCustom: Record<string, any> = {};
    if (!isCreateMode && liveInvoice.id !== "INV-NEW") {
      try {
        const raw = localStorage.getItem(`mantra_inv_fields_${liveInvoice.id}`);
        if (raw) storedCustom = JSON.parse(raw);
      } catch {}
    }

    const balance = Math.max(0, liveInvoice.total - (liveInvoice.amountPaid || 0));

    let initialTableRows: any[] = [];
    if (Array.isArray(storedCustom.line_items_summary) && storedCustom.line_items_summary.length > 0) {
      initialTableRows = storedCustom.line_items_summary.map((item: any, idx: number) => {
        const pName = item.product_name || item.col_item_name || item.name || item.description || item.primaryValue || "Line Item";
        const qty = item.quantity !== undefined ? Number(item.quantity) : (item.col_quantity !== undefined ? Number(item.col_quantity) : 1);
        const price = item.unit_price !== undefined ? Number(item.unit_price) : (item.col_unit_price !== undefined ? Number(item.col_unit_price) : (item.unitPrice !== undefined ? Number(item.unitPrice) : (item.overrides?.col_unit_price ?? 0)));
        const disc = item.discount !== undefined ? Number(item.discount) : (item.col_discount !== undefined ? Number(item.col_discount) : (item.discountAmount !== undefined ? Number(item.discountAmount) : 0));
        const tax = item.tax_rate !== undefined ? Number(item.tax_rate) : (item.col_tax_rate !== undefined ? Number(item.col_tax_rate) : (item.taxPercent !== undefined ? Number(item.taxPercent) : (item.overrides?.col_tax_rate ?? 5)));
        return {
          id: item.id || `row_${idx + 1}`,
          product_name: pName,
          quantity: qty,
          unit_price: price,
          discount: disc,
          tax_rate: tax,
          col_item_name: pName,
          col_quantity: qty,
          col_unit_price: price,
          col_discount: disc,
          col_tax_rate: tax,
        };
      });
    } else if (liveInvoice.lineItems && liveInvoice.lineItems.length > 0) {
      initialTableRows = liveInvoice.lineItems.map((li, idx) => ({
        id: li.id || `row_${idx + 1}`,
        product_name: li.description,
        quantity: li.quantity || 1,
        unit_price: li.unitPrice || 0,
        discount: Number((li as any).discount ?? (li as any).discountAmount ?? 0),
        tax_rate: li.taxPercent ?? 5,
        col_item_name: li.description,
        col_quantity: li.quantity || 1,
        col_unit_price: li.unitPrice || 0,
        col_discount: Number((li as any).discount ?? (li as any).discountAmount ?? 0),
        col_tax_rate: li.taxPercent ?? 5,
      }));
    } else {
      initialTableRows = [];
    }

    const rawAddDisc = storedCustom.discount_applied !== undefined
      ? parseFloat(String(storedCustom.discount_applied).replace(/[^0-9.-]+/g, "")) || 0
      : Number(liveInvoice.discountAmount ?? (liveInvoice as any).discount ?? 0) || 0;

    let itemsNetSum = 0;
    let calcTax = 0;
    initialTableRows.forEach((row) => {
      const qty = Number(row.quantity) || 0;
      const price = Number(row.unit_price) || 0;
      const itemDisc = Number(row.discount) || 0;
      const taxRate = Number(row.tax_rate) || 0;
      const itemNet = Math.max(0, qty * price - itemDisc);
      itemsNetSum += itemNet;
      calcTax += itemNet * (taxRate / 100);
    });
    const calcSubtotal = Math.round(Math.max(0, itemsNetSum - rawAddDisc) * 100) / 100;
    const calcTaxRounded = Math.round(calcTax * 100) / 100;
    const addDiscRounded = Math.round(rawAddDisc * 100) / 100;

    const sanitizedStored = { ...storedCustom, line_items_summary: initialTableRows };

    setFieldValues({
      invoice_number: liveInvoice.id,
      issue_date: liveInvoice.issueDate || liveInvoice.date || (liveInvoice.createdAt ? liveInvoice.createdAt.slice(0, 10) : new Date().toISOString().split("T")[0]),
      due_date: liveInvoice.dueDate || "",
      payment_mode: liveInvoice.paymentMode || liveInvoice.paymentMethod || "Bank transfer",
      status: liveInvoice.status || "draft",
      stage: currentInvoiceStage?.name || liveInvoice.statusLabel || "Draft",
      total_amount: `${fmtMoney(liveInvoice.total)}`,
      amount_paid: `${fmtMoney((liveInvoice.amountPaid || 0))}`,
      balance_due: `${fmtMoney(balance)}`,
      client_credit: `${fmtMoney(availableCredit)}`,
      client_name: liveInvoice.clientName || "",
      client_email: liveInvoice.clientEmail || "",
      client_phone: liveInvoice.clientPhone || "",
      billing_address: liveInvoice.billingAddress || "123 Health Tech Ave, Suite 400, San Francisco, CA",
      payment_url: `https://pay.mantra-assist.mock/${liveInvoice.id}`,
      ...sanitizedStored,
      line_items_summary: initialTableRows,
      billing: {
        line_items_summary: initialTableRows.map((r: any) => {
          const gross = (Number(r.quantity) || 0) * (Number(r.unit_price) || 0);
          const dAmt = Number(r.discount) || 0;
          const dPct =
            r.discount_percent !== undefined
              ? Number(r.discount_percent) || 0
              : gross > 0
              ? Math.round((dAmt / gross) * 10000) / 100
              : 0;
          return { ...r, discount_percent: dPct };
        }),
        discount_applied: {
          discount_amount: addDiscRounded,
          discount_percent:
            itemsNetSum > 0 ? Math.round((addDiscRounded / itemsNetSum) * 10000) / 100 : 0,
        },
      },
      subtotal: calcSubtotal,
      tax_amount: calcTaxRounded,
      payable_amount: Math.round((calcSubtotal + calcTaxRounded) * 100) / 100,
      discount_applied: addDiscRounded,
    });
  }, [liveInvoice?.id, isOpen, currentInvoiceStage?.name, availableCredit]);

  const prevCouponContextRef = React.useRef<string>("");
  useEffect(() => {
    if (!isOpen || !liveInvoice) {
      prevCouponContextRef.current = "";
      return;
    }
    const sig = JSON.stringify({
      id: liveInvoice.id,
      clientId: effectiveClientId,
      items: (liveInvoice.lineItems || []).map((l) => [l.serviceId, l.quantity, l.unitPrice, l.discountAmount, l.taxPercent]),
    });
    if (!prevCouponContextRef.current) {
      prevCouponContextRef.current = sig;
      return;
    }
    if (prevCouponContextRef.current === sig) return;
    prevCouponContextRef.current = sig;
    if (!liveInvoice.couponCode) return;

    const orgId = activeOrganization?.id || "";
    const items = liveInvoice.lineItems || [];
    const res = validateInvoiceCoupon({
      code: liveInvoice.couponCode,
      organizationId: orgId,
      clientId: effectiveClientId,
      currency: liveInvoice.currency,
      lineItems: items,
      invoices,
      editingInvoiceId: isSaved ? liveInvoice.id : undefined,
    });
    if (!res.valid) {
      const base = computeLineTotalsWithCoupon(items, null);
      const patch = {
        couponCode: undefined,
        couponDiscountAmount: 0,
        subtotal: base.subtotal,
        taxAmount: base.taxAmount,
        total: base.total,
      };
      if (!isSaved) setDraftInvoice((p) => (p ? { ...p, ...patch } : p));
      else updateInvoice(liveInvoice.id, patch);
      toast.info(`Coupon ${liveInvoice.couponCode} removed: ${res.error || "No longer qualifies."}`);
    } else {
      const patch = {
        couponDiscountAmount: res.discountAmount,
        subtotal: res.subtotal,
        taxAmount: res.taxAmount,
        total: res.total,
      };
      if (!isSaved) setDraftInvoice((p) => (p ? { ...p, ...patch } : p));
      else updateInvoice(liveInvoice.id, patch);
    }
  }, [isOpen, liveInvoice?.id, liveInvoice?.lineItems, effectiveClientId]);

  const handleFieldValueChange = (key: string, value: any) => {
    setFieldValues((prev) => {
      const next = { ...prev, [key]: value };
      if (liveInvoice && !isCreateMode && liveInvoice.id !== "INV-NEW") {
        try {
          localStorage.setItem(`mantra_inv_fields_${liveInvoice.id}`, JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    if (liveInvoice) {
      let patch: any = {};
      if (key === "due_date") patch.dueDate = value;
      if (key === "payment_mode") {
        patch.paymentMode = value;
        patch.paymentMethod = value;
      }
      if (key === "client_name") {
        const pickedName =
          typeof value === "object" && value
            ? value.name || value.label || value.primaryValue || ""
            : String(value || "");
        const pickedId =
          typeof value === "object" && value ? String(value.id || "") : "";
        const matchedClient =
          (pickedId && clients.find((c) => String(c.id) === pickedId)) ||
          clients.find(
            (c) =>
              c.name.trim().toLowerCase() === pickedName.trim().toLowerCase() ||
              String(c.id) === pickedName
          );
        patch.clientName = matchedClient?.name || pickedName;
        patch.clientId = matchedClient?.id || pickedId || "";
        if (matchedClient?.email) patch.clientEmail = matchedClient.email;
        if (matchedClient?.phone) patch.clientPhone = matchedClient.phone;
      }
      if (key === "billing_address") patch.billingAddress = value;

      if (key === "billing" && value && typeof value === "object") {
        const prevRows = Array.isArray(fieldValues.billing?.line_items_summary)
          ? fieldValues.billing.line_items_summary
          : Array.isArray(fieldValues.line_items_summary)
          ? fieldValues.line_items_summary
          : [];
        const rawRows = Array.isArray(value.line_items_summary) ? value.line_items_summary : prevRows;

        let itemsNetSum = 0;
        let calcTax = 0;
        const syncedRows = rawRows.map((item: any, idx: number) => {
          const prev = prevRows[idx] || {};
          const qty = Number(item.quantity ?? item.col_quantity ?? 1) || 0;
          const price = Number(item.unit_price ?? item.col_unit_price ?? item.unitPrice ?? item.price ?? 0) || 0;
          const gross = qty * price;
          const prevDiscAmt = Number(prev.discount ?? prev.col_discount ?? 0) || 0;
          const prevDiscPct = Number(prev.discount_percent ?? prev.col_discount_percent ?? 0) || 0;
          const curDiscAmt = Number(item.discount ?? item.col_discount ?? item.discountAmount ?? 0) || 0;
          const curDiscPct = Number(item.discount_percent ?? item.col_discount_percent ?? 0) || 0;

          let finalDiscAmt = curDiscAmt;
          let finalDiscPct = curDiscPct;
          if (curDiscPct !== prevDiscPct && curDiscAmt === prevDiscAmt) {
            finalDiscAmt = Math.round(gross * (Math.max(0, Math.min(100, curDiscPct)) / 100) * 100) / 100;
          } else if (curDiscAmt !== prevDiscAmt) {
            finalDiscPct = gross > 0 ? Math.round((curDiscAmt / gross) * 10000) / 100 : 0;
          } else if (gross > 0 && curDiscPct > 0 && curDiscAmt === 0) {
            finalDiscAmt = Math.round(gross * (curDiscPct / 100) * 100) / 100;
          } else if (gross > 0 && curDiscAmt > 0 && curDiscPct === 0) {
            finalDiscPct = Math.round((curDiscAmt / gross) * 10000) / 100;
          }

          const taxRate = Number(item.tax_rate ?? item.col_tax_rate ?? item.taxRate ?? item.taxPercent ?? 5) || 0;
          const itemNet = Math.max(0, gross - finalDiscAmt);
          itemsNetSum += itemNet;
          calcTax += itemNet * (taxRate / 100);

          return {
            ...item,
            discount: finalDiscAmt,
            col_discount: finalDiscAmt,
            discount_percent: finalDiscPct,
            col_discount_percent: finalDiscPct,
          };
        });

        const prevAddObj =
          fieldValues.billing?.discount_applied && typeof fieldValues.billing.discount_applied === "object"
            ? fieldValues.billing.discount_applied
            : { discount_amount: Number(fieldValues.discount_applied) || 0, discount_percent: 0 };
        const curAddObj =
          value.discount_applied && typeof value.discount_applied === "object"
            ? value.discount_applied
            : { discount_amount: Number(value.discount_applied) || 0, discount_percent: 0 };

        const prevAddAmt = Number(prevAddObj.discount_amount) || 0;
        const prevAddPct = Number(prevAddObj.discount_percent) || 0;
        const curAddAmt = Number(curAddObj.discount_amount) || 0;
        const curAddPct = Number(curAddObj.discount_percent) || 0;

        let finalAddAmt = curAddAmt;
        let finalAddPct = curAddPct;
        if (curAddPct !== prevAddPct && curAddAmt === prevAddAmt) {
          finalAddAmt = Math.round(itemsNetSum * (Math.max(0, Math.min(100, curAddPct)) / 100) * 100) / 100;
        } else if (curAddAmt !== prevAddAmt) {
          finalAddPct = itemsNetSum > 0 ? Math.round((curAddAmt / itemsNetSum) * 10000) / 100 : 0;
        } else if (itemsNetSum > 0 && curAddPct > 0) {
          finalAddAmt = Math.round(itemsNetSum * (curAddPct / 100) * 100) / 100;
        }

        const catalog = getStoredServices();
        const newLineItems: InvoiceLineItem[] = syncedRows.map((item: any, idx: number) => {
          const desc = item.product_name || item.col_item_name || item.name || item.description || item.primaryValue || `Item ${idx + 1}`;
          const matchedSvc = catalog.find(
            (s) =>
              (item.serviceId && String(s.id) === String(item.serviceId)) ||
              (item.service_id && String(s.id) === String(item.service_id)) ||
              s.name.toLowerCase() === String(desc).trim().toLowerCase()
          );
          return {
            id: item.id || `li-${Date.now()}-${idx}`,
            source: "service" as const,
            serviceId: matchedSvc ? String(matchedSvc.id) : (item.serviceId ?? item.service_id),
            description: desc,
            quantity: Number(item.quantity ?? item.col_quantity ?? 1) || 1,
            unitPrice: Number(item.unit_price ?? item.col_unit_price ?? item.unitPrice ?? item.price ?? 0) || 0,
            taxPercent: Number(item.tax_rate ?? item.col_tax_rate ?? item.taxRate ?? item.taxPercent ?? 5) || 0,
            discount: Number(item.discount) || 0,
          };
        }) as InvoiceLineItem[];

        const activeCouponObj = liveInvoice?.couponCode
          ? getClientCoupons(activeOrganization?.id || "").find(
              (c) => c.code.toUpperCase() === liveInvoice.couponCode?.toUpperCase()
            )
          : undefined;
        const couponTotals = activeCouponObj
          ? computeLineTotalsWithCoupon(newLineItems, activeCouponObj)
          : null;
        const couponDisc = couponTotals ? couponTotals.discountAmount : 0;
        const calcSubtotal = Math.round(Math.max(0, itemsNetSum - finalAddAmt - couponDisc) * 100) / 100;
        const calcTaxRounded = couponTotals ? couponTotals.taxAmount : Math.round(calcTax * 100) / 100;
        const calcTotal = Math.round((calcSubtotal + calcTaxRounded) * 100) / 100;
        patch.lineItems = newLineItems;
        patch.subtotal = calcSubtotal;
        patch.taxAmount = calcTaxRounded;
        patch.discountAmount = finalAddAmt;
        if (couponTotals) patch.couponDiscountAmount = couponDisc;
        patch.total = calcTotal;

        setFieldValues((prev) => ({
          ...prev,
          billing: {
            line_items_summary: syncedRows,
            discount_applied: {
              discount_amount: finalAddAmt,
              discount_percent: finalAddPct,
            },
          },
          line_items_summary: syncedRows,
          discount_applied: finalAddAmt,
          subtotal: calcSubtotal,
          tax_amount: calcTaxRounded,
          payable_amount: calcTotal,
          total_amount: `${fmtMoney(calcTotal)}`,
          balance_due: `${fmtMoney(Math.max(0, calcTotal - (liveInvoice.amountPaid || 0)))}`,
        }));
      }

      if (key === "line_items_summary" && Array.isArray(value)) {
        const additionalDiscount = parseFloat(String(fieldValues.discount_applied ?? liveInvoice.discountAmount ?? 0).replace(/[^0-9.-]+/g, "")) || 0;
        let itemsNetSum = 0;
        let calcTax = 0;
        const newLineItems: InvoiceLineItem[] = value.map((item: any, idx: number) => {
          const desc = item.product_name || item.col_item_name || item.name || item.description || item.primaryValue || `Item ${idx + 1}`;
          const qty = Number(item.quantity ?? item.col_quantity ?? 1) || 1;
          const price = Number(item.unit_price ?? item.col_unit_price ?? item.unitPrice ?? item.price ?? item.overrides?.col_unit_price ?? 0);
          const itemDiscount = Number(item.discount ?? item.col_discount ?? item.discountAmount ?? 0) || 0;
          const taxRate = Number(item.tax_rate ?? item.col_tax_rate ?? item.taxRate ?? item.taxPercent ?? item.overrides?.col_tax_rate ?? 5);
          const itemNet = Math.max(0, qty * price - itemDiscount);
          itemsNetSum += itemNet;
          calcTax += itemNet * (taxRate / 100);
          return {
            id: item.id || `li-${Date.now()}-${idx}`,
            source: "service" as const,
            description: desc,
            quantity: qty,
            unitPrice: price,
            taxPercent: taxRate,
            discount: itemDiscount,
          } as InvoiceLineItem;
        });
        const calcSubtotal = Math.round(Math.max(0, itemsNetSum - additionalDiscount) * 100) / 100;
        const calcTaxRounded = Math.round(calcTax * 100) / 100;
        const calcTotal = Math.round((calcSubtotal + calcTaxRounded) * 100) / 100;
        patch.lineItems = newLineItems;
        patch.subtotal = calcSubtotal;
        patch.taxAmount = calcTaxRounded;
        patch.discountAmount = Math.round(additionalDiscount * 100) / 100;
        patch.total = calcTotal;

        setFieldValues((prev) => ({
          ...prev,
          subtotal: calcSubtotal,
          tax_amount: calcTaxRounded,
          payable_amount: calcTotal,
          total_amount: `${fmtMoney(calcTotal)}`,
          balance_due: `${fmtMoney(Math.max(0, calcTotal - (liveInvoice.amountPaid || 0)))}`,
        }));
      }

      if (key === "subtotal") {
        const parsed = Math.round((parseFloat(String(value).replace(/[^0-9.-]+/g, "")) || 0) * 100) / 100;
        patch.subtotal = parsed;
        patch.total = Math.round((parsed + (liveInvoice.taxAmount || 0)) * 100) / 100;
      }
      if (key === "tax_amount") {
        const parsed = Math.round((parseFloat(String(value).replace(/[^0-9.-]+/g, "")) || 0) * 100) / 100;
        patch.taxAmount = parsed;
        patch.total = Math.round(((liveInvoice.subtotal || 0) + parsed) * 100) / 100;
      }
      if (key === "discount_applied") {
        const additionalDiscount = Math.round((parseFloat(String(value).replace(/[^0-9.-]+/g, "")) || 0) * 100) / 100;
        const rows = Array.isArray(fieldValues.line_items_summary) ? fieldValues.line_items_summary : [];
        let itemsNetSum = 0;
        let calcTax = 0;
        rows.forEach((item: any) => {
          const qty = Number(item.quantity ?? item.col_quantity ?? 1) || 1;
          const price = Number(item.unit_price ?? item.col_unit_price ?? item.unitPrice ?? item.price ?? 0);
          const itemDiscount = Number(item.discount ?? item.col_discount ?? item.discountAmount ?? 0) || 0;
          const taxRate = Number(item.tax_rate ?? item.col_tax_rate ?? item.taxRate ?? item.taxPercent ?? 5);
          const itemNet = Math.max(0, qty * price - itemDiscount);
          itemsNetSum += itemNet;
          calcTax += itemNet * (taxRate / 100);
        });
        const calcSubtotal = Math.round(Math.max(0, itemsNetSum - additionalDiscount) * 100) / 100;
        const calcTaxRounded = Math.round(calcTax * 100) / 100;
        const calcTotal = Math.round((calcSubtotal + calcTaxRounded) * 100) / 100;
        patch.discountAmount = additionalDiscount;
        patch.subtotal = calcSubtotal;
        patch.taxAmount = calcTaxRounded;
        patch.total = calcTotal;

        setFieldValues((prev) => ({
          ...prev,
          discount_applied: additionalDiscount,
          subtotal: calcSubtotal,
          tax_amount: calcTaxRounded,
          payable_amount: calcTotal,
          total_amount: `${fmtMoney(calcTotal)}`,
          balance_due: `${fmtMoney(Math.max(0, calcTotal - (liveInvoice.amountPaid || 0)))}`,
        }));
      }

      if (Object.keys(patch).length > 0) {
        if (isCreateMode) {
          setDraftInvoice((prev) => (prev ? { ...prev, ...patch } : prev));
        } else {
          (invoiceService as any).updateInvoice?.(liveInvoice.id, patch);
        }
      }
    }
  };

  const handleFillFromScribe = (scribeData: {
    transcriptPreview?: string;
    diagnosis?: string;
    chiefComplaint?: string;
    extractedData?: any;
    scribeSessionId?: string;
  }) => {
    const ext = scribeData.extractedData || {};
    const notesSummary = [
      scribeData.transcriptPreview ? `Transcript Excerpt: ${scribeData.transcriptPreview}` : "",
      ext.chiefComplaint ? `Chief Complaint: ${ext.chiefComplaint}` : "",
      ext.assessment ? `Diagnosis / Assessment: ${ext.assessment}` : "",
    ].filter(Boolean).join("\n\n");

    const patch: Record<string, any> = {
      notes: notesSummary,
      diagnosis: ext.assessment || scribeData.diagnosis || "",
      chief_complaint: ext.chiefComplaint || scribeData.chiefComplaint || "",
    };

    if (ext.billingCodes && ext.billingCodes.length > 0) {
      const newLineItems = ext.billingCodes.map((bc: any, idx: number) => ({
        id: `bc_${idx + 1}`,
        product_name: `${bc.code} - ${bc.desc}`,
        quantity: 1,
        unit_price: bc.fee || 120,
        tax_rate: 5,
        col_item_name: `${bc.code} - ${bc.desc}`,
        col_quantity: 1,
        col_unit_price: bc.fee || 120,
        col_tax_rate: 5,
      }));
      patch.line_items_summary = newLineItems;
      const sub = ext.billingCodes.reduce((acc: number, c: any) => acc + (c.fee || 120), 0);
      patch.subtotal = `${fmtMoney(sub)}`;
      patch.total_amount = `${fmtMoney((sub * 1.05))}`;
    }

    setFieldValues((prev) => {
      const updated = { ...prev, ...patch };
      if (liveInvoice) {
        try {
          localStorage.setItem(`mantra_inv_fields_${liveInvoice.id}`, JSON.stringify(updated));
        } catch {}
      }
      return updated;
    });

    toast.success("✨ Invoice fields populated with AI Scribe clinical data!");
  };

  // Stage Progression Execution
  const executeStageSelect = (targetStage: Stage) => {
    if (!liveInvoice) return;

    try {
      const moved = invoiceService.moveToStage(liveInvoice.id, targetStage.id, {
        type: "manual",
        ruleName: `Stage changed to ${targetStage.name} from drawer`,
      });

      const primaryId = liveInvoice.clientId || effectiveClientId;
      appendActivity({
        clientId: primaryId,
        appointmentId: liveInvoice.appointmentId ? String(liveInvoice.appointmentId) : undefined,
        processId: invoiceProcess.id,
        processName: invoiceProcess.name,
        type: "stage_update" as any,
        refId: liveInvoice.id,
        fromStage: currentInvoiceStage?.name || "Draft",
        toStage: targetStage.name,
        status: "completed",
        createdBy: "user",
        details: {
          primary: `Invoice stage updated to "${targetStage.name}"`,
          secondary: `Moved from ${currentInvoiceStage?.name || "Draft"}`,
        },
      });

      toast.success(`Invoice moved to "${targetStage.name}"`);
    } catch (e) {
      console.warn("[InvoiceDetailDrawer] Failed to move stage:", e);
    }
  };

  // Stage Progression Handler with Required Fields Validation
  const handleStageSelect = (targetStage: Stage) => {
    if (!liveInvoice || targetStage.id === currentInvoiceStage?.id) return;

    const allInvFields = getAllFields("invoice");
    const mergedValues = {
      ...fieldValues,
      client_name: liveInvoice.clientName,
      email: liveInvoice.clientEmail,
      total_amount: liveInvoice.total,
      notes: liveInvoice.notes,
    };
    const missing = getMissingRequiredProcessFields({
      module: "invoice",
      currentStageName: targetStage.name,
      allFields: allInvFields,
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

  const handleCreateSave = (finalStatus: "draft" | "sent") => {
    if (!liveInvoice) return;
    if (!hasInvoiceAutomation()) {
      toast.error("Cannot create invoice: Please build the automation first in Automation.");
      return;
    }
    if (!liveInvoice.clientId) {
      toast.error("Please select a client");
      return;
    }
    const isRefundCategory = (liveInvoice as any).invoiceCategory === "refund";
    const refundTotalVal = -Math.abs(Number(liveInvoice.total) || Number(fieldValues.payable_amount) || 0);
    if (!isRefundCategory && (!liveInvoice.lineItems || liveInvoice.lineItems.length === 0)) {
      toast.error("Please add at least one line item");
      return;
    }
    if (isRefundCategory && Math.abs(refundTotalVal) <= 0) {
      toast.error("Please enter a refund amount");
      return;
    }

    const allInvFields = getAllFields("invoice");
    const firstLineItem =
      (Array.isArray(fieldValues.billing?.line_items_summary) && fieldValues.billing.line_items_summary[0]) ||
      (Array.isArray(fieldValues.line_items_summary) && fieldValues.line_items_summary[0]) ||
      liveInvoice.lineItems?.[0] ||
      {};
    const rawMissing = getMissingRequiredProcessFields({
      module: "invoice",
      currentStageName: finalStatus === "sent" ? "Sent" : "Draft",
      allFields: allInvFields,
      fieldValues: {
        ...fieldValues,
        product_name:
          fieldValues.product_name ||
          firstLineItem.product_name ||
          firstLineItem.col_item_name ||
          firstLineItem.description ||
          "",
        quantity:
          fieldValues.quantity ??
          firstLineItem.quantity ??
          firstLineItem.col_quantity ??
          1,
        unit_price:
          fieldValues.unit_price ??
          firstLineItem.unit_price ??
          firstLineItem.col_unit_price ??
          firstLineItem.unitPrice ??
          0,
        client_name: liveInvoice.clientName,
        email: liveInvoice.clientEmail,
        total_amount: liveInvoice.total,
        notes: liveInvoice.notes,
      },
    });
    const LINE_ITEM_FIELD_KEYS = new Set(["product_name", "quantity", "unit_price", "line_items_summary", "billing"]);
    const missing = isRefundCategory
      ? rawMissing.filter((m) => !LINE_ITEM_FIELD_KEYS.has(m.key))
      : rawMissing;
    if (missing.length > 0) {
      toast.error(`Missing required fields: ${missing.map((m) => m.label).join(", ")}`);
      return;
    }

    const created = createInvoiceFromAppointment(
      {
        id: liveInvoice.appointmentId,
        clientId: liveInvoice.clientId,
        clientName: liveInvoice.clientName || "Client",
        clientEmail: liveInvoice.clientEmail,
        clientPhone: liveInvoice.clientPhone,
        title: liveInvoice.appointmentTitle,
      },
      liveInvoice.lineItems,
      {
        createdBy: "Admin User",
        discountType: liveInvoice.discountType || "amount",
        discountValue: liveInvoice.discountValue ?? liveInvoice.discountAmount,
        discountAmount: liveInvoice.discountAmount,
        dueDate: liveInvoice.dueDate,
        paymentMode: liveInvoice.paymentMode,
      }
    );

    if (!created || !created.id) {
      toast.error("Failed to create invoice");
      return;
    }

    const customInvNo =
      liveInvoice.invoiceNumber && liveInvoice.invoiceNumber !== "INV-NEW"
        ? liveInvoice.invoiceNumber
        : created.id;

    updateInvoice(created.id, {
      invoiceNumber: customInvNo,
      invoiceCategory: (liveInvoice as any).invoiceCategory || "deposit",
      issueDate: liveInvoice.issueDate,
      dueDate: liveInvoice.dueDate,
      doctorName: liveInvoice.doctorName,
      processId: liveInvoice.processId || created.processId,
      billingType: liveInvoice.billingType || "cash",
      insuranceId: liveInvoice.insuranceId,
      insuranceExpected: isRefundCategory ? 0 : liveInvoice.insuranceExpected,
      patientExpected: isRefundCategory ? refundTotalVal : liveInvoice.patientExpected,
      insuranceExpectedEdited: liveInvoice.insuranceExpectedEdited,
      copayType: liveInvoice.copayType,
      copayValue: liveInvoice.copayValue,
      deductibleRemaining: liveInvoice.deductibleRemaining,
      subtotal: isRefundCategory ? refundTotalVal : liveInvoice.subtotal,
      discountType: liveInvoice.discountType,
      discountValue: liveInvoice.discountValue,
      discountAmount: liveInvoice.discountAmount,
      taxAmount: isRefundCategory ? 0 : liveInvoice.taxAmount,
      total: isRefundCategory ? refundTotalVal : liveInvoice.total,
    });

    if (finalStatus === "sent") {
      updateInvoiceStatus(created.id, "sent");
    }

    try {
      localStorage.setItem(`mantra_inv_fields_${created.id}`, JSON.stringify(fieldValues));
    } catch {}

    setSavedInvoiceId(created.id);
    toast.success(
      finalStatus === "sent"
        ? `Invoice ${created.id} saved and sent!`
        : `Draft invoice ${created.id} saved!`
    );
    onInvoiceCreated?.(created);
  };

  // Settled Payments records for this invoice
  const settledPayments = useMemo(() => {
    if (!liveInvoice) return [];
    const directPayments = getPaymentsByInvoice(liveInvoice.id);
    if (directPayments && directPayments.length > 0) {
      return directPayments.map((p: any) => {
        const allocEntry =
          (Array.isArray(p.allocations) ? p.allocations.find((a: any) => a.invoiceId === liveInvoice.id) : undefined) ||
          (Array.isArray(p.refundAllocations) ? p.refundAllocations.find((a: any) => a.invoiceId === liveInvoice.id) : undefined);
        return {
          ...p,
          amount: allocEntry ? Number(allocEntry.amount) || 0 : p.amount,
          date: p.date || (p.paidAt ? String(p.paidAt).slice(0, 10) : (p.createdAt ? String(p.createdAt).slice(0, 10) : new Date().toISOString().split("T")[0])),
          status: p.status || "settled",
        };
      }) as InvoicePaymentRecord[];
    }

    // If marked paid, create a synthetic settled record so table is complete
    if (liveInvoice.status === "paid" || (liveInvoice.amountPaid && liveInvoice.amountPaid > 0)) {
      return [
        {
          id: `pay-${liveInvoice.id}-1`,
          date: liveInvoice.issueDate || (liveInvoice.createdAt ? liveInvoice.createdAt.slice(0, 10) : new Date().toISOString().split("T")[0]),
          invoiceId: liveInvoice.id,
          clientId: liveInvoice.clientId,
          amount: liveInvoice.amountPaid || liveInvoice.total,
          method: liveInvoice.paymentMethod || "Bank Transfer",
          reference: `REC-${liveInvoice.id.replace(/[^0-9]/g, "").slice(-5) || "92831"}`,
          status: "completed",
        } as InvoicePaymentRecord,
      ];
    }
    return [];
  }, [liveInvoice, getPaymentsByInvoice]);

  const effectiveAmountPaid = useMemo(() => {
    if (!liveInvoice) return 0;
    const settledSum = settledPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    return Math.max(
      liveInvoice.amountPaid || 0,
      settledSum,
      liveInvoice.status === "paid" ? liveInvoice.total || 0 : 0
    );
  }, [liveInvoice, settledPayments]);

  const displayClaims = useMemo(() => {
    if (invoiceClaims.length > 0) return invoiceClaims;
    if (!liveInvoice) return [];
    return [
      {
        id: "mock-claim-1",
        claimNumber: "CLM-1042",
        payer: { id: "mock-payer", name: liveInvoice.billingType === "insurance" ? "Star Health / Primary Insurer" : "Self-Pay (Sample)" },
        statusLabel: "Draft",
        status: "draft",
        totalCharge: liveInvoice.total || 150,
        finalApprovedAmount: liveInvoice.insuranceExpected ?? 0,
        isMock: true,
      },
    ];
  }, [invoiceClaims, liveInvoice]);

  const displayPayments = settledPayments;

  const displayDocsCount = isSaved ? Math.max(1, invoiceDocsCount) : 1;

  if (!isOpen || !liveInvoice) return null;

  const handleCopyLink = () => {
    const url = `https://pay.mantra-assist.mock/${liveInvoice.id}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    toast.success("Shareable payment link copied to clipboard");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSendInvoice = (method: "email" | "sms" | "whatsapp") => {
    sendInvoice(liveInvoice.id, method);
  };

  const handleVoidInvoice = () => {
    voidInvoice(liveInvoice.id);
    toast.success(`Invoice ${liveInvoice.id} voided`);
  };

  const renderInvoiceCustomSection = (section: OverviewSection) => {
    const gridCls = isActivityCollapsed
      ? "grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-2 items-start"
      : "grid grid-cols-1 gap-y-2 items-start";

    if (section.id === "sec-inv-workflow") {
      const invWfs = getStoredProcesses().filter((p) => p.entityType === "invoice");
      const wfOpts: BookingSelectOption[] = invWfs.map((w) => ({
        value: w.id,
        label: w.name,
        meta: `${w.stages.length} stages`,
      }));
      return (
        <div className={gridCls}>
          <Row label="Workflow" required htmlFor="inv-wf-select" fullWidth>
            <BookingSelect
              id="inv-wf-select"
              label="Workflow"
              value={invoiceProcess.id}
              options={wfOpts}
              onChange={(wfId) => {
                const nextWf = invWfs.find((w) => w.id === wfId);
                if (!nextWf) return;
                const firstStage = nextWf.stages[0];
                if (!isSaved) {
                  setDraftInvoice((prev) => ({
                    ...prev,
                    processId: nextWf.id,
                    currentStageId: firstStage?.id,
                    statusLabel: firstStage?.name || prev.statusLabel,
                  }));
                } else {
                  updateInvoice(liveInvoice.id, {
                    processId: nextWf.id,
                    currentStageId: firstStage?.id,
                    statusLabel: firstStage?.name || liveInvoice.statusLabel,
                  } as any);
                }
              }}
            />
          </Row>
        </div>
      );
    }

    if (section.id === "sec-inv-details") {
      const clientOpts: BookingSelectOption[] = clients.map((c: any) => ({
        value: String(c.id),
        label: c.name,
        meta: [c.email, c.phone].filter(Boolean).join(" · ") || undefined,
      }));
      const categoryOpts: BookingSelectOption[] = [
        { value: "deposit", label: "Deposit" },
        { value: "refund", label: "Refund" },
      ];
      const claimOpts: BookingSelectOption[] = SAMPLE_INVOICE_CLAIMS.map((clm) => ({
        value: clm.id,
        label: `${clm.claimNumber} · ${clm.summary}`,
        meta: `${clm.payerName} · Cover ${fmtMoney(clm.insuranceCover)}`,
      }));
      const activeCategory = (liveInvoice as any).invoiceCategory === "refund" ? "refund" : "deposit";
      const activeClaimId = (liveInvoice.claimIds && liveInvoice.claimIds[0]) || "";

      const patchInv = (patch: Partial<ClientInvoice> & Record<string, any>) => {
        if (!isSaved) {
          setDraftInvoice((prev) => ({ ...prev, ...patch }));
        } else {
          updateInvoice(liveInvoice.id, patch);
        }
      };

      const handleClaimSelect = (claimId: string) => {
        if (!claimId || claimId === "none") {
          patchInv({ claimIds: [], billingType: "cash", insuranceExpected: 0, patientExpected: liveInvoice.total });
          return;
        }
        const claim = SAMPLE_INVOICE_CLAIMS.find((c) => c.id === claimId);
        if (!claim) return;
        const claimItems = claim.items.map((it, idx) => ({
          ...it,
          id: `li-clm-${claim.claimNumber}-${idx + 1}`,
        }));
        const totals = computeInvoiceTotals(claimItems, liveInvoice.discountType || "amount", liveInvoice.discountValue || 0);
        const insCover = Math.min(totals.total, claim.insuranceCover);
        const selfPay = Math.max(0, Math.round((totals.total - insCover) * 100) / 100);
        patchInv({
          claimIds: [claim.id],
          billingType: "insurance",
          lineItems: claimItems,
          subtotal: totals.subtotal,
          discountAmount: totals.discountAmount,
          taxAmount: totals.taxAmount,
          total: totals.total,
          insuranceExpected: insCover,
          patientExpected: selfPay,
        });
        const billingRows = claimItems.map((it, i) => ({
          id: it.id || `row-${i + 1}`,
          service_name: it.description,
          quantity: it.quantity,
          unit_price: it.unitPrice,
          tax_percent: it.taxPercent || 0,
          discount_amount: it.discountAmount || 0,
          line_total: Math.round(it.quantity * it.unitPrice * 100) / 100,
        }));
        handleFieldValueChange("billing", {
          line_items_summary: billingRows,
          subtotal: totals.subtotal,
          tax_amount: totals.taxAmount,
          payable_amount: totals.total,
        });
      };

      return (
        <div className={gridCls}>
          <Row label="Client" required htmlFor="inv-client-select">
            <BookingSelect
              id="inv-client-select"
              label="Client"
              value={String(liveInvoice.clientId || "")}
              options={clientOpts}
              searchable
              onChange={(cid) => {
                const c = clients.find((x: any) => String(x.id) === cid);
                patchInv({
                  clientId: cid,
                  clientName: c?.name || "",
                  clientEmail: c?.email || "",
                  clientPhone: c?.phone || "",
                });
              }}
            />
          </Row>

          <Row label="Invoice number" htmlFor="inv-num-input">
            <input
              id="inv-num-input"
              className={`${inputCls} ${isSaved ? "bg-surface-muted" : ""}`}
              readOnly={isSaved}
              value={liveInvoice.invoiceNumber || liveInvoice.id || ""}
              onChange={(e) => patchInv({ invoiceNumber: e.target.value })}
            />
          </Row>

          <Row label="Issue date" htmlFor="inv-issue-date">
            <input
              id="inv-issue-date"
              type="date"
              readOnly
              className={`${inputCls} bg-surface-muted`}
              value={liveInvoice.issueDate || new Date().toISOString().split("T")[0]}
            />
          </Row>

          <Row label="Due date" htmlFor="inv-due-date">
            <input
              id="inv-due-date"
              type="date"
              className={inputCls}
              value={liveInvoice.dueDate || ""}
              onChange={(e) => patchInv({ dueDate: e.target.value })}
            />
          </Row>

          <Row label="Invoice category" htmlFor="inv-category-select">
            <BookingSelect
              id="inv-category-select"
              label="Invoice category"
              value={activeCategory}
              options={categoryOpts}
              onChange={(v) => {
                const cat = v as "deposit" | "refund";
                const curAmt = Math.abs(Number(liveInvoice.total) || Number(fieldValues.payable_amount) || 0);
                const nextTot = cat === "refund" ? -curAmt : curAmt;
                patchInv({ invoiceCategory: cat, total: nextTot, subtotal: nextTot, patientExpected: nextTot });
              }}
            />
          </Row>

          {activeCategory === "refund" && (
            <Row label="Refund amount" required htmlFor="inv-refund-amount">
              <input
                id="inv-refund-amount"
                type="number"
                min="0"
                step="0.01"
                className={`${inputCls} tabular-nums`}
                placeholder="0.00"
                value={Math.abs(Number(liveInvoice.total) || 0) || ""}
                onChange={(e) => {
                  const val = Math.abs(parseFloat(e.target.value) || 0);
                  const neg = val > 0 ? -Math.round(val * 100) / 100 : 0;
                  patchInv({ total: neg, subtotal: neg, patientExpected: neg, insuranceExpected: 0 });
                  setFieldValues((prev) => ({
                    ...prev,
                    subtotal: neg,
                    payable_amount: neg,
                  }));
                }}
              />
            </Row>
          )}

          <Row label="Link with claim" htmlFor="inv-claim-select">
            <BookingSelect
              id="inv-claim-select"
              label="Link with claim"
              value={activeClaimId}
              options={claimOpts}
              placeholder="Select claim"
              onChange={handleClaimSelect}
            />
          </Row>
        </div>
      );
    }

    if (section.id === "sec-inv-share") {
      const payable = Math.max(0, Math.round((Number(liveInvoice.total) || 0) * 100) / 100);
      const insCover = Math.max(0, Math.min(payable, Math.round((Number(liveInvoice.insuranceExpected) || 0) * 100) / 100));
      const selfPay = Math.max(0, Math.round((payable - insCover) * 100) / 100);
      const patchShare = (nextIns: number) => {
        const clampedIns = Math.max(0, Math.min(payable, Math.round(nextIns * 100) / 100));
        const nextSelf = Math.max(0, Math.round((payable - clampedIns) * 100) / 100);
        const update = {
          insuranceExpected: clampedIns,
          patientExpected: nextSelf,
          insuranceExpectedEdited: true,
          billingType: clampedIns > 0 ? ("insurance" as const) : ("cash" as const),
        };
        if (!isSaved) {
          setDraftInvoice((prev) => ({ ...prev, ...update }));
        } else {
          updateInvoice(liveInvoice.id, update);
        }
      };
      return (
        <div className="rounded-xl border border-line bg-surface-subtle/40 p-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">Share</div>
          <div className={gridCls}>
            <Row label="Insurance cover" htmlFor="inv-share-ins">
              <input
                id="inv-share-ins"
                type="number"
                min="0"
                max={payable}
                step="0.01"
                className={`${inputCls} tabular-nums`}
                value={insCover}
                onChange={(e) => patchShare(parseFloat(e.target.value) || 0)}
              />
            </Row>
            <Row
              label={
                <span className="inline-flex items-center gap-1.5">
                  <span>Self pay</span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary-soft text-primary-fg-600 border border-primary-subtle">fx</span>
                </span>
              }
              htmlFor="inv-share-self"
            >
              <input
                id="inv-share-self"
                readOnly
                className={`${inputCls} bg-surface-muted font-semibold tabular-nums`}
                value={fmtMoney(selfPay)}
              />
            </Row>
          </div>
        </div>
      );
    }

    if (section.id === "sec-inv-receipt") {
      const latestDoc = invoiceDocs[0];
      const handleDownloadReceipt = (doc: (typeof invoiceDocs)[number]) => {
        if (!doc.generatedContent) return;
        const isHtml = doc.generatedContent.trim().startsWith("<");
        const blob = new Blob([doc.generatedContent], {
          type: isHtml ? "text/html;charset=utf-8" : "text/plain;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = isHtml
          ? `${doc.name.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "_")}.html`
          : `${doc.name.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "_")}.txt`;
        a.click();
        URL.revokeObjectURL(url);
      };

      return (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
              Document
            </span>
            {liveInvoice && (
              <button
                type="button"
                onClick={() => {
                  const doc = autoGenerateInvoiceReceiptDocument(liveInvoice);
                  setInvoiceDocs((prev) => [doc, ...prev.filter((d) => d.id !== doc.id)]);
                }}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                {latestDoc ? "Regenerate Receipt" : "Generate Receipt"}
              </button>
            )}
          </div>
          {latestDoc ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[#1E293B]">
                    {latestDoc.name}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {latestDoc.uploadedDate || "Generated receipt"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {latestDoc.generatedContent && (
                  <>
                    <button
                      type="button"
                      onClick={() => openHtmlPreviewWindow(latestDoc.generatedContent!, latestDoc.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadReceipt(latestDoc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-3 text-[12px] text-[#64748B]">
              No receipt document generated yet.
            </div>
          )}
        </div>
      );
    }

    return null;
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
            >
              {invoiceTitle(liveInvoice)}
            </h1>
          </div>
          {(() => {
            const invWfs = getStoredProcesses().filter((p) => p.entityType === "invoice");
            if (invWfs.length === 0) return null;
            return (
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">Workflow</span>
                <PremiumSelect
                  size="sm"
                  ariaLabel="Invoice workflow"
                  value={invoiceProcess.id}
                  options={invWfs.map((w) => ({ value: w.id, label: w.name }))}
                  className="!w-auto min-w-[165px]"
                  onChange={(wfId) => {
                    const nextWf = invWfs.find((w) => w.id === wfId);
                    if (!nextWf) return;
                    const firstStage = nextWf.stages[0];
                    if (!isSaved) {
                      setDraftInvoice((prev) => ({
                        ...prev,
                        processId: nextWf.id,
                        currentStageId: firstStage?.id,
                        statusLabel: firstStage?.name || prev.statusLabel,
                      }));
                    } else {
                      updateInvoice(liveInvoice.id, {
                        processId: nextWf.id,
                        currentStageId: firstStage?.id,
                        statusLabel: firstStage?.name || liveInvoice.statusLabel,
                      } as any);
                    }
                  }}
                />
              </div>
            );
          })()}
        </div>

        {/* ── Stage Pipeline Bar (Chevron Stage Ribbon) ── */}
        <div className="flex-shrink-0 px-7 py-2 bg-surface-subtle-alt">
          <ChevronStageRibbon
            stages={invoiceStages.map((s) => ({
              id: s.id,
              name: s.name,
              color: s.color,
              isFinalStage: s.isFinalStage || s.isFinal || s.systemCategory === "paid" || s.systemCategory === "void" || s.systemCategory === "overdue",
              isFinal: s.isFinal || s.isFinalStage,
              systemCategory: s.systemCategory,
              stageCategory: s.stageCategory,
              stagePosition: s.stagePosition,
            }))}
            activeStageId={currentInvoiceStage?.id}
            activeStageName={currentInvoiceStage?.name}
            onStageClick={(stg) => {
              const matched = invoiceStages.find(
                (s) => String(s.id) === String(stg.id) || s.name.toLowerCase() === stg.name.toLowerCase()
              );
              if (matched) handleStageSelect(matched);
            }}
            showAddButton={true}
          />
          {!currentInvoiceStage && (
            <div className="mt-2.5 flex items-center justify-between px-3 py-1.5 bg-warning-50/90 border border-warning-200/90 rounded-lg text-xs font-medium text-warning-fg-800">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse" />
                Stage not marked — please build the automation first
              </span>
              <Link to="/automation" className="text-primary-fg-600 hover:underline font-semibold text-xs ml-2">
                Build automation &rarr;
              </Link>
            </div>
          )}
        </div>

        {/* ── Clean SaaS Tabs Bar ── */}
        <div className="flex-shrink-0 bg-surface-subtle-alt px-7 flex border-b border-line-subtle gap-7">
          {(
            [
              { id: "overview", label: "Overview", icon: <FileText className="w-3.5 h-3.5" /> },
              { id: "claims", label: "Claims", icon: <Shield className="w-3.5 h-3.5" />, count: displayClaims.length },
              { id: "documents", label: "Documents", icon: <FileCheck className="w-3.5 h-3.5" />, count: displayDocsCount },
              { id: "payments", label: "Payments", icon: <Wallet className="w-3.5 h-3.5" />, count: displayPayments.length },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-3 text-[13px] transition-colors flex items-center gap-1.5 relative cursor-pointer ${
                  isSelected
                    ? "text-brand-fg font-semibold"
                    : "text-fg-subtle hover:text-fg-secondary font-medium"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <span>{tab.label}</span>
                {isSaved && typeof (tab as any).count === "number" && (
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected ? "text-brand-fg" : "text-fg-subtle"
                    }`}
                  >
                    ({(tab as any).count})
                  </span>
                )}
                {isSelected && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />}
              </button>
            );
          })}
        </div>

        {/* ── Scrollable Tab Body ── */}
        <div className="flex-1 overflow-y-auto bg-surface-subtle">
          
          {/* ─────────────────────────────────────────────────────────────
              TAB 1: OVERVIEW (Animated Collapsible Activity Shutter)
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "overview" && (
            <div className="p-6">
              <div className="flex flex-col lg:flex-row gap-6 items-start relative">
                {/* LEFT COLUMN: Draggable Sections & Custom Fields */}
                <motion.div
                  layout
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="flex-1 min-w-0 space-y-5 w-full"
                >
                  <FieldBindContext.Provider
                    value={{
                      visibility: {},
                      bind: {},
                      renderBeforeSubField: (subFieldId) => {
                        if (subFieldId !== "discount_applied" || !liveInvoice) return null;
                        const orgId = activeOrganization?.id || "";
                        const items = liveInvoice.lineItems || [];
                        const eligibleActiveCoupons = getClientCoupons(orgId).filter((c) => {
                          if (getCouponStatus(c) !== "active") return false;
                          const res = validateInvoiceCoupon({
                            code: c.code,
                            organizationId: orgId,
                            clientId: effectiveClientId,
                            currency: liveInvoice.currency,
                            lineItems: items,
                            invoices,
                            editingInvoiceId: isSaved ? liveInvoice.id : undefined,
                          });
                          return res.valid;
                        });
                        const q = couponInput.trim().toLowerCase();
                        const filteredCouponOpts = eligibleActiveCoupons.filter(
                          (c) => !q || c.code.toLowerCase().includes(q)
                        );

                        const applyInvoiceCoupon = (rawCode: string) => {
                          const res = validateInvoiceCoupon({
                            code: rawCode,
                            organizationId: orgId,
                            clientId: effectiveClientId,
                            currency: liveInvoice.currency,
                            lineItems: items,
                            invoices,
                            editingInvoiceId: isSaved ? liveInvoice.id : undefined,
                          });
                          if (!res.valid || !res.coupon) {
                            setCouponError(res.error || "Invalid coupon code.");
                            return;
                          }
                          setCouponError("");
                          setCouponInput("");
                          setCouponDropdownOpen(false);
                          const addDisc = Number(liveInvoice.discountAmount || 0);
                          const nextSubtotal = Math.max(0, Math.round((res.subtotal - res.discountAmount - addDisc) * 100) / 100);
                          const nextTotal = Math.max(0, Math.round((nextSubtotal + res.taxAmount) * 100) / 100);
                          const patch = {
                            couponCode: res.coupon.code,
                            couponDiscountAmount: res.discountAmount,
                            subtotal: nextSubtotal,
                            taxAmount: res.taxAmount,
                            total: nextTotal,
                          };
                          if (!isSaved) {
                            setDraftInvoice((prev) => (prev ? { ...prev, ...patch } : prev));
                          } else {
                            updateInvoice(liveInvoice.id, patch);
                          }
                          setFieldValues((prev) => ({
                            ...prev,
                            subtotal: nextSubtotal,
                            tax_amount: res.taxAmount,
                            payable_amount: nextTotal,
                            total_amount: fmtMoney(nextTotal),
                            balance_due: fmtMoney(Math.max(0, nextTotal - (liveInvoice.amountPaid || 0))),
                          }));
                          toast.success(`Coupon ${res.coupon.code} applied`);
                        };

                        const removeInvoiceCoupon = () => {
                          const base = computeLineTotalsWithCoupon(items, null);
                          const addDisc = Number(liveInvoice.discountAmount || 0);
                          const nextSubtotal = Math.max(0, Math.round((base.subtotal - addDisc) * 100) / 100);
                          const nextTotal = Math.max(0, Math.round((nextSubtotal + base.taxAmount) * 100) / 100);
                          const patch = {
                            couponCode: undefined,
                            couponDiscountAmount: 0,
                            subtotal: nextSubtotal,
                            taxAmount: base.taxAmount,
                            total: nextTotal,
                          };
                          if (!isSaved) {
                            setDraftInvoice((prev) => (prev ? { ...prev, ...patch } : prev));
                          } else {
                            updateInvoice(liveInvoice.id, patch);
                          }
                          setFieldValues((prev) => ({
                            ...prev,
                            subtotal: nextSubtotal,
                            tax_amount: base.taxAmount,
                            payable_amount: nextTotal,
                            total_amount: fmtMoney(nextTotal),
                            balance_due: fmtMoney(Math.max(0, nextTotal - (liveInvoice.amountPaid || 0))),
                          }));
                        };

                        return (
                          <div className="space-y-1 col-span-full">
                            <label className="flex items-baseline justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-fg-tertiary">
                              <span>Select Coupon</span>
                            </label>

                            <div className="relative">
                              <div
                                onClick={() => setCouponDropdownOpen((v) => !v)}
                                className="min-h-[38px] w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 cursor-pointer focus-within:border-primary-500"
                              >
                                {liveInvoice.couponCode && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-muted border border-line text-xs font-mono font-semibold text-fg">
                                    <span>{liveInvoice.couponCode}</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        removeInvoiceCoupon();
                                      }}
                                      className="text-fg-muted hover:text-fg cursor-pointer"
                                      aria-label="Remove coupon"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </span>
                                )}
                                <input
                                  type="text"
                                  value={couponInput}
                                  onFocus={() => setCouponDropdownOpen(true)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" && couponInput.trim()) {
                                      e.preventDefault();
                                      applyInvoiceCoupon(couponInput);
                                    }
                                  }}
                                  onChange={(e) => {
                                    setCouponInput(e.target.value.toUpperCase().replace(/\s+/g, ""));
                                    setCouponDropdownOpen(true);
                                    if (couponError) setCouponError("");
                                  }}
                                  placeholder={liveInvoice.couponCode ? "" : "Select coupon..."}
                                  className="flex-1 min-w-[120px] bg-transparent text-xs font-mono uppercase text-fg outline-none placeholder:font-sans placeholder:normal-case placeholder:text-fg-subtle"
                                />
                                <ChevronDown
                                  className={`w-3.5 h-3.5 text-fg-subtle shrink-0 transition-transform ${
                                    couponDropdownOpen ? "rotate-180" : ""
                                  }`}
                                />
                              </div>

                              {couponError && (
                                <p className="mt-1 text-[11px] text-danger-fg-500">{couponError}</p>
                              )}

                              {couponDropdownOpen && (
                                <div className="mt-1 rounded-lg border border-line bg-surface shadow-md max-h-40 overflow-y-auto divide-y divide-line-subtle z-20 relative">
                                  {filteredCouponOpts.length === 0 ? (
                                    <div className="px-3 py-2 text-xs text-fg-muted">
                                      No eligible coupons available
                                    </div>
                                  ) : (
                                    filteredCouponOpts.map((c) => {
                                      const isSelected =
                                        liveInvoice.couponCode?.toUpperCase() === c.code.toUpperCase();
                                      return (
                                        <button
                                          key={c.id}
                                          type="button"
                                          onClick={() => {
                                            if (isSelected) {
                                              removeInvoiceCoupon();
                                              setCouponDropdownOpen(false);
                                            } else {
                                              applyInvoiceCoupon(c.code);
                                            }
                                          }}
                                          className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-surface-subtle text-left cursor-pointer"
                                        >
                                          <div className="flex items-center gap-2">
                                            <span
                                              className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${
                                                isSelected
                                                  ? "bg-primary-600 border-primary-600 text-white"
                                                  : "border-line-strong bg-surface"
                                              }`}
                                            >
                                              {isSelected && <Check className="w-2.5 h-2.5" />}
                                            </span>
                                            <span className="font-mono font-semibold text-fg">{c.code}</span>
                                          </div>
                                          <span className="text-fg-muted">
                                            {c.type === "percent"
                                              ? `${c.value}% off`
                                              : `${c.currency || "USD"} ${c.value} off`}
                                          </span>
                                        </button>
                                      );
                                    })
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      },
                    }}
                  >
                  <DraggableOverviewSections
                    mode="invoice"
                    customFieldsModule="invoice"
                    pipelineStages={invoiceStages.map((s) => s.name)}
                    sections={invoiceSections}
                    onSectionsChange={handleSectionsChange}
                    fieldValues={fieldValues}
                    onFieldValueChange={handleFieldValueChange}
                    renderCustomSection={renderInvoiceCustomSection}
                    client={{
                      id: effectiveClientId,
                      name: liveInvoice.clientName,
                      phone: liveInvoice.clientPhone,
                      email: liveInvoice.clientEmail,
                    }}
                    columns={isActivityCollapsed ? 2 : 1}
                  />
                  </FieldBindContext.Provider>
                </motion.div>

                {/* RIGHT COLUMN: Animated Shutter Activity Section OR Collapsed Trigger Handle */}
                <ActivitySidebarShell
                  isCollapsed={isActivityCollapsed}
                  onCollapsedChange={setIsActivityCollapsed}
                  activities={activities}
                  clientId={effectiveClientId}
                  clientName={liveInvoice.clientName}
                  clientEmail={liveInvoice.clientEmail}
                  clientPhone={liveInvoice.clientPhone}
                  invoiceId={liveInvoice.id}
                  processId={liveInvoice.processId}
                  processName="Billing & Invoicing"
                  exportFilenamePrefix={liveInvoice.clientName || "invoice"}
                  motionKeyPrefix="invoice"
                >
                  <div className="w-full min-w-[360px] bg-surface rounded-xl border border-line p-5 shadow-xs">
                    <ActivityTab
                      activity={activities}
                      clientId={effectiveClientId}
                      clientName={liveInvoice.clientName}
                      clientEmail={liveInvoice.clientEmail}
                      clientPhone={liveInvoice.clientPhone}
                      invoiceId={liveInvoice.id}
                      processId={liveInvoice.processId}
                      processName="Billing & Invoicing"
                      balanceDue={Math.max(0, (liveInvoice.total || 0) - effectiveAmountPaid)}
                      availableDeposit={getClientDepositBalance(effectiveClientId)}
                      onRecordPayment={(pmt) => {
                        const paymentDate = pmt.date || new Date().toISOString().split("T")[0];
                        if (pmt.method === "Deposit") {
                          consumeClientDeposit(effectiveClientId, pmt.amount);
                        }
                        const newPaidTotal = Math.round((effectiveAmountPaid + pmt.amount) * 100) / 100;
                        const isFullPaid = newPaidTotal + 0.009 >= (liveInvoice.total || 0) && (liveInvoice.total || 0) > 0;
                        const targetStatus: InvoiceStatus = isFullPaid ? "paid" : "partial";
                        const targetLabel = isFullPaid ? "Paid" : "Partial payment";
                        const targetStage = isFullPaid
                          ? (invoiceStages.find((s) => /full\s*paid|^paid$|won/i.test(s.name.trim())) || invoiceStages[invoiceStages.length - 1])
                          : (invoiceStages.find((s) => /partial|payment\s*recorded/i.test(s.name)) || invoiceStages[1] || invoiceStages[0]);
                        const shouldAdvanceStage = newPaidTotal > 0;

                        recordPayment([
                          {
                            invoiceId: liveInvoice.id,
                            clientId: effectiveClientId,
                            amount: pmt.amount,
                            method: pmt.method as any,
                            date: paymentDate,
                            paidAt: `${paymentDate}T12:00:00.000Z`,
                            reference: pmt.reference,
                            note: pmt.notes,
                            status: "settled",
                          } as any,
                        ]);
                        autoGeneratePaymentReceiptDocument({
                          id: `pay-${liveInvoice.id}-${Date.now()}`,
                          clientId: effectiveClientId,
                          clientName: liveInvoice.clientName,
                          invoiceId: liveInvoice.id,
                          date: paymentDate,
                          method: pmt.method,
                          reference: pmt.reference,
                          amount: pmt.amount,
                        });

                        if (isCreateMode && draftInvoice) {
                          setDraftInvoice((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  amountPaid: newPaidTotal,
                                  ...(shouldAdvanceStage
                                    ? {
                                        status: targetStatus,
                                        statusLabel: targetLabel,
                                        currentStageId: targetStage?.id || prev.currentStageId,
                                      }
                                    : {}),
                                }
                              : prev
                          );
                        } else {
                          updateInvoice(liveInvoice.id, {
                            amountPaid: newPaidTotal,
                            ...(shouldAdvanceStage
                              ? {
                                  status: targetStatus,
                                  statusLabel: targetLabel,
                                  ...(targetStage?.id ? { currentStageId: targetStage.id } : {}),
                                }
                              : {}),
                          } as any);
                          if (shouldAdvanceStage && targetStage?.id) {
                            invoiceService.moveToStage(liveInvoice.id, targetStage.id, {
                              type: "manual",
                              ruleName: `Moved to ${targetLabel}`,
                            });
                          }
                        }
                        appendActivity({
                          clientId: effectiveClientId,
                          appointmentId: liveInvoice.appointmentId ? String(liveInvoice.appointmentId) : undefined,
                          processId: invoiceProcess.id,
                          processName: invoiceProcess.name,
                          type: "payment_recorded" as any,
                          refId: liveInvoice.id,
                          status: "completed",
                          createdBy: "user",
                          sourceStepName: pmt.method,
                          timestamp: new Date().toISOString(),
                          details: {
                            primary: `Payment of ${fmtMoney(pmt.amount)} recorded via ${pmt.method}`,
                            secondary: [pmt.reference ? `Ref: ${pmt.reference}` : null, pmt.notes || null].filter(Boolean).join(" · ") || `Invoice ${liveInvoice.id}`,
                          },
                        });
                        toast.success(`Payment of ${fmtMoney(pmt.amount)} recorded`);
                      }}
                      onFillWithAi={handleFillFromScribe}
                      onCloseParentDrawer={onClose}
                      emptyMessage="No activity logs yet for this invoice"
                    />
                  </div>
                </ActivitySidebarShell>
              </div>
            </div>
          )}

          {/* ─────────────────────────────────────────────────────────────
              TAB 2: DOCUMENTS (Templates, Invoice Document, Add Template)
             ───────────────────────────────────────────────────────────── */}
          {activeTab === "documents" && (
            <div className="p-6 space-y-5">
              <DocumentsTab
                client={{
                  id: effectiveClientId,
                  name: liveInvoice.clientName || "Client",
                  email: liveInvoice.clientEmail || "",
                  phone: liveInvoice.clientPhone || "",
                }}
                processName="Invoice"
                title="Invoice Documents"
                entityType="invoice"
                entityId={liveInvoice.id}
                invoiceData={liveInvoice}
                hideClientDefaultDocs={true}
              />
            </div>
          )}

          {activeTab === "claims" && (
            <div className="p-6 space-y-3" data-testid="invoice-claims">
              {invoiceClaims.length === 0 && (
                <p className="text-xs font-medium text-fg-muted">
                  Sample claim preview — save the invoice and click &ldquo;Create claim&rdquo; to attach a real claim.
                </p>
              )}
              <div className="overflow-hidden rounded-xl border border-line bg-surface">
                <table className="w-full text-xs">
                  <thead><tr className="bg-emphasis-soft text-left text-[11px] font-semibold uppercase tracking-wide text-fg-on-emphasis">
                    <th className="px-3 py-2">Claim</th><th className="px-3 py-2">Insurer</th><th className="px-3 py-2">Stage</th>
                    <th className="px-3 py-2 text-right">Claimed</th><th className="px-3 py-2 text-right">Approved</th>
                  </tr></thead>
                  <tbody>
                    {displayClaims.map((c: any) => (
                      <tr key={c.id} className="h-8 border-t border-line-subtle">
                        <td className="px-3">
                          {c.isMock ? (
                            <span className="font-mono font-bold text-fg-tertiary">{c.claimNumber}</span>
                          ) : (
                            <button type="button" onClick={() => navigate(`/claims?claim=${c.id}`)} className="font-mono font-bold text-brand-fg hover:underline cursor-pointer">{c.claimNumber}</button>
                          )}
                        </td>
                        <td className="px-3 text-fg-secondary">{c.payer?.name}</td>
                        <td className="px-3 text-fg-secondary">{c.statusLabel || c.status}</td>
                        <td className="px-3 text-right font-mono tabular-nums">{claimMoney(c, c.totalCharge)}</td>
                        <td className="px-3 text-right font-mono tabular-nums">{claimMoney(c, c.finalApprovedAmount ?? c.initialApprovedAmount ?? 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "payments" && (
            <InvoicePaymentsTab
              clientName={liveInvoice.clientName}
              entityRef={liveInvoice.invoiceNumber || liveInvoice.id}
              totalAmount={liveInvoice.total}
              amountPaid={effectiveAmountPaid}
              credit={availableCredit}
              payments={displayPayments}
              canAdd={isSaved && liveInvoice.status !== "paid"}
              onAdd={() => setIsRecordPaymentOpen(true)}
              fmtMoney={fmtMoney}
            />
          )}

        </div>

        <div className="flex flex-shrink-0 items-center justify-end gap-2.5 border-t border-line bg-surface px-7 py-3" data-testid="invoice-footer">
          {!isSaved ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-line px-4 text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleCreateSave("draft")}
                disabled={!hasInvoiceAutomation()}
                data-testid="save-send-invoice"
                className={`h-9 rounded-lg bg-primary-600 px-4 text-xs font-semibold text-fg-on-emphasis shadow-xs ${
                  !hasInvoiceAutomation() ? "opacity-50 cursor-not-allowed" : "hover:bg-primary-700 cursor-pointer"
                }`}
              >
                Save
              </button>
            </>
          ) : (
            <>
              {liveInvoice.status !== "void" && (() => {
                const selfPayBal = getInvoiceCategoryBreakdown(liveInvoice, settledPayments).patientBalance;
                return (
                <>
                  <button
                    type="button"
                    disabled={selfPayBal <= 0}
                    title={selfPayBal <= 0 ? "Payment link can only be generated for remaining self-pay balance" : undefined}
                    onClick={() => setIsShareLinkOpen(true)}
                    className={`h-9 rounded-lg border border-line px-4 text-xs font-semibold shadow-2xs ${
                      selfPayBal <= 0
                        ? "bg-surface-subtle text-fg-subtle opacity-60 cursor-not-allowed"
                        : "text-fg-secondary hover:bg-surface-subtle cursor-pointer"
                    }`}
                  >
                    Generate Payment Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSendInvoiceOpen(true)}
                    data-testid="send-invoice"
                    className="h-9 rounded-lg border border-line px-4 text-xs font-semibold text-fg-secondary shadow-2xs hover:bg-surface-subtle cursor-pointer"
                  >
                    Send Invoice
                  </button>
                  <button
                    type="button"
                    disabled={liveInvoice.billingType !== "insurance"}
                    title={liveInvoice.billingType !== "insurance" ? "Create claim is only available for Insurance invoices" : undefined}
                    onClick={() => setIsCreateClaimOpen(true)}
                    data-testid="create-claim-from-invoice"
                    className={`h-9 rounded-lg border border-line px-4 text-xs font-semibold shadow-2xs ${
                      liveInvoice.billingType !== "insurance"
                        ? "bg-surface-subtle text-fg-subtle opacity-60 cursor-not-allowed"
                        : "text-fg-secondary hover:bg-surface-subtle cursor-pointer"
                    }`}
                  >
                    Create claim
                  </button>
                  {liveInvoice.status !== "paid" && (
                    <button type="button" onClick={() => setIsRecordPaymentOpen(true)} className="h-9 rounded-lg bg-primary-600 px-4 text-xs font-semibold text-fg-on-emphasis shadow-xs hover:bg-primary-700 cursor-pointer">Add payment</button>
                  )}
                </>
              );
              })()}
            </>
          )}
        </div>
      </div>

      {/* ── Sub-Modals ── */}
      {isCreateClaimOpen && (
        <CreateClaimDrawer
          isOpen={isCreateClaimOpen}
          onClose={() => setIsCreateClaimOpen(false)}
          onClaimCreated={() => {}}
          initialInvoiceId={liveInvoice.id}
          initialClientId={liveInvoice.clientId}
          initialAppointmentId={liveInvoice.appointmentId ? String(liveInvoice.appointmentId) : undefined}
        />
      )}
      <ShareFormDrawer
        target={
          isShareLinkOpen
            ? {
                id: 0,
                name: `${liveInvoice.invoiceNumber || liveInvoice.id} · ${fmtMoney(getInvoiceCategoryBreakdown(liveInvoice, settledPayments).patientBalance)} self-pay due`,
                kind: "form",
                status: "live",
              }
            : null
        }
        headerLabel="GENERATE PAYMENT LINK"
        linkLabel="PAYMENT LINK"
        paymentContext={{ invoiceId: liveInvoice.id, invoiceLabel: liveInvoice.invoiceNumber || liveInvoice.id }}
        customUrl={`https://pay.mantra-assist.mock/${liveInvoice.id}`}
        fixedClient={{
          id: effectiveClientId,
          name: liveInvoice.clientName || "Client",
          email: liveInvoice.clientEmail || "",
          phone: liveInvoice.clientPhone || "",
        }}
        paymentAmountConfig={{
          balanceDue: getInvoiceCategoryBreakdown(liveInvoice, settledPayments).patientBalance,
          currencySymbol: fmtMoney(0).startsWith("₹") ? "₹" : "$",
        }}
        onClose={() => setIsShareLinkOpen(false)}
        onSend={({ channel }) => {
          handleSendInvoice((channel === "whatsapp" ? "whatsapp" : channel === "sms" ? "sms" : "email"));
        }}
      />

      <SendInvoiceDrawer
        isOpen={isSendInvoiceOpen}
        onClose={() => setIsSendInvoiceOpen(false)}
        invoice={liveInvoice}
        balanceDue={Math.max(0, Math.round((liveInvoice.total - effectiveAmountPaid) * 100) / 100)}
        paymentAmountConfig={{
          balanceDue: Math.max(0, Math.round((liveInvoice.total - effectiveAmountPaid) * 100) / 100),
          currencySymbol: fmtMoney(0).startsWith("₹") ? "₹" : "$",
        }}
        onSendInvoice={({ channel }) => {
          handleSendInvoice(channel);
        }}
      />

      {/* Record Payment Modal */}
      {isRecordPaymentOpen && (
        <RecordPaymentModal
          isOpen={isRecordPaymentOpen}
          clientId={liveInvoice.clientId}
          clientName={liveInvoice.clientName}
          preSelectedInvoiceId={liveInvoice.id}
          onClose={() => setIsRecordPaymentOpen(false)}
        />
      )}

      {/* Select Predefined Fields Modal */}
      {fieldManagerOpen && fieldManagerMode === "select" && (
        <SelectFieldsModal
          initiallySelected={invoiceSections.flatMap((s) => s.fieldKeys)}
          onlyModules={["invoice"]}
          isAdmin={false}
          onClose={() => setFieldManagerOpen(false)}
          onOpenCreateModal={() => setFieldManagerMode("create")}
          onApply={(selectedKeys) => {
            setInvoiceSections((prev) =>
              prev.map((sec, idx) => {
                if (idx === 0) {
                  const existing = new Set(sec.fieldKeys);
                  selectedKeys.forEach((k) => existing.add(k));
                  return { ...sec, fieldKeys: Array.from(existing) };
                }
                return sec;
              })
            );
            setFieldManagerOpen(false);
            toast.success("Fields added to invoice overview");
          }}
        />
      )}

      {/* Create Custom Field Modal */}
      {fieldManagerOpen && fieldManagerMode === "create" && (
        <CreateFieldModal
          lockModule="invoice"
          isAdmin={false}
          onClose={() => setFieldManagerOpen(false)}
          onCreated={(newField) => {
            setInvoiceSections((prev) =>
              prev.map((sec, idx) => {
                if (idx === 0) {
                  return { ...sec, fieldKeys: [...sec.fieldKeys, newField.key] };
                }
                return sec;
              })
            );
            setFieldManagerOpen(false);
            toast.success(`Custom field "${newField.label}" added to invoice overview`);
          }}
        />
      )}

      {/* Admin Section Drawer */}
      {sectionDrawerOpen && (
        <AdminSectionDrawer
          section={editingSection}
          initialModule="invoice"
          onClose={() => {
            setSectionDrawerOpen(false);
            setEditingSection(null);
          }}
          onSaved={(savedSection) => {
            if (editingSection) {
              (updateCustomSection as any)("invoice", savedSection.id, savedSection);
              setInvoiceSections((prev) =>
                prev.map((s) => (s.id === savedSection.id ? { ...s, title: savedSection.title } : s))
              );
              toast.success("Section updated successfully");
            } else {
              (addCustomSection as any)("invoice", savedSection);
              setInvoiceSections((prev) => [
                ...prev,
                {
                  id: savedSection.id,
                  title: savedSection.title,
                  description: savedSection.description,
                  iconName: savedSection.iconName as any,
                  source: "custom",
                  module: "invoice",
                  fieldKeys: [],
                },
              ]);
              toast.success("New section added to invoice overview");
            }
            setSectionDrawerOpen(false);
            setEditingSection(null);
          }}
        />
      )}

      {/* AI Scribe Consultation Drawer for Invoice */}
      <NewConsultationDrawer
        isOpen={showScribeModal}
        onClose={() => setShowScribeModal(false)}
        initialClientId={liveInvoice?.clientId}
        initialClientName={liveInvoice?.clientName}
        initialEntityType="invoice"
        initialRecordId={liveInvoice?.id}
        zIndex={600}
        onFillWithAi={handleFillFromScribe}
        onSessionCreated={(session, fillWithAi) => {
          setShowScribeModal(false);
          if (fillWithAi) {
            handleFillFromScribe({
              transcriptPreview: session.transcript?.fullText?.slice(0, 300),
              diagnosis: session.extractedData?.diagnosis,
              chiefComplaint: session.extractedData?.chiefComplaint,
              extractedData: session.extractedData,
              scribeSessionId: session.id,
            });
          }
        }}
      />

      {/* Required Fields Modal when stage changes */}
      <RequiredFieldsModal
        isOpen={requiredFieldsModalState.isOpen}
        onClose={() => setRequiredFieldsModalState((prev) => ({ ...prev, isOpen: false }))}
        clientName={liveInvoice?.clientName || "Invoice"}
        clientId={effectiveClientId}
        processName="Invoice Process"
        targetStageName={requiredFieldsModalState.targetStage?.name || ""}
        missingFields={requiredFieldsModalState.missingFields}
        allFields={getAllFields("invoice")}
        initialValues={fieldValues}
        onConfirm={(filledValues) => {
          if (!liveInvoice) return;
          const updated = { ...fieldValues, ...filledValues };
          setFieldValues(updated);
          try {
            localStorage.setItem(`mantra_inv_fields_${liveInvoice.id}`, JSON.stringify(updated));
          } catch {}
          if (requiredFieldsModalState.targetStage) {
            executeStageSelect(requiredFieldsModalState.targetStage);
          }
        }}
      />
    </div>
  );
}
