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
import DraggableOverviewSections, { OverviewSection } from "../profile/DraggableOverviewSections";
import ActivityTab, { ActivityLogEntry } from "../activity/ActivityTab";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import { appendActivity, getActivity, subscribeToActivity } from "../../../lib/activityEngine";
import { hasInvoiceAutomation } from "../../../lib/invoiceService";
import { computeInvoiceTotals } from "../../../lib/invoiceWhoPays";
import { useClients } from "../../../lib/clientsStore";
import { getStoredServices } from "../../../lib/servicesStore";
import { MOCK_SERVICES } from "../../../lib/mockServicesData";
import CreateClaimDrawer from "../claims/CreateClaimDrawer";
import { invoiceTitle } from "../../../lib/invoicePreview";
import DocumentsTab from "../profile/DocumentsTab";
import RecordPaymentModal from "./RecordPaymentModal";
import ShareFormDrawer from "../webform/ShareFormDrawer";
import SendInvoiceDrawer from "./SendInvoiceDrawer";
import { TableComponent, TableColumn } from "../ui/TableComponent";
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
import { getStoredProcesses, DEFAULT_ENTITY_PROCESSES, Process, Stage, resolveInstallmentStage, PROCESS_STORE_EVENT } from "../../../lib/useProcessStore";
import { invoiceService, findInvoiceDocumentAutomation, generateInvoiceDocument } from "../../../lib/invoiceService";
import UnlinkedBanner from "../payments/UnlinkedBanner";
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
    title: "Invoice Details",
    description: "Issue date and due date",
    iconName: "file-text",
    source: "system",
    module: "invoice",
    fieldKeys: [
      "client_name",
      "invoice_number",
      "issue_date",
      "due_date",
    ],
  },
  {
    id: "sec-inv-items",
    title: "Product / Line Items",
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
    setDraftInvoice({
      id: "INV-NEW",
      invoiceNumber: "INV-NEW",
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

  // Dynamic invoice documents count
  const [invoiceDocsCount, setInvoiceDocsCount] = useState<number>(0);

  useEffect(() => {
    if (!liveInvoice) {
      setInvoiceDocsCount(0);
      return;
    }
    const updateCount = () => {
      const allDocs = getStoredClientDocuments();
      const cleanInvId = (liveInvoice.id || "").replace(/^#/, "").trim().toLowerCase();
      const invClientName = (liveInvoice.clientName || "").trim().toLowerCase();

      const count = allDocs.filter((d) => {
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
      }).length;

      if (count === 0 && liveInvoice) {
        try {
          const docRule = findInvoiceDocumentAutomation(liveInvoice.processId);
          const autoDoc = generateInvoiceDocument(liveInvoice, docRule?.params);
          if (autoDoc) {
            setInvoiceDocsCount(1);
            return;
          }
        } catch (err) {
          console.warn("[InvoiceDetailDrawer] Auto-heal document generation error:", err);
        }
      }

      setInvoiceDocsCount(count);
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

  const storageSectionKey = `mantra_inv_sections_layout_v8`;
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

        const newLineItems: InvoiceLineItem[] = syncedRows.map((item: any, idx: number) => ({
          id: item.id || `li-${Date.now()}-${idx}`,
          source: "service" as const,
          description: item.product_name || item.col_item_name || item.name || item.description || item.primaryValue || `Item ${idx + 1}`,
          quantity: Number(item.quantity ?? item.col_quantity ?? 1) || 1,
          unitPrice: Number(item.unit_price ?? item.col_unit_price ?? item.unitPrice ?? item.price ?? 0) || 0,
          taxPercent: Number(item.tax_rate ?? item.col_tax_rate ?? item.taxRate ?? item.taxPercent ?? 5) || 0,
          discount: Number(item.discount) || 0,
        })) as InvoiceLineItem[];

        const calcSubtotal = Math.round(Math.max(0, itemsNetSum - finalAddAmt) * 100) / 100;
        const calcTaxRounded = Math.round(calcTax * 100) / 100;
        const calcTotal = Math.round((calcSubtotal + calcTaxRounded) * 100) / 100;
        patch.lineItems = newLineItems;
        patch.subtotal = calcSubtotal;
        patch.taxAmount = calcTaxRounded;
        patch.discountAmount = finalAddAmt;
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
    if (!liveInvoice.lineItems || liveInvoice.lineItems.length === 0) {
      toast.error("Please add at least one line item");
      return;
    }

    const allInvFields = getAllFields("invoice");
    const firstLineItem =
      (Array.isArray(fieldValues.billing?.line_items_summary) && fieldValues.billing.line_items_summary[0]) ||
      (Array.isArray(fieldValues.line_items_summary) && fieldValues.line_items_summary[0]) ||
      liveInvoice.lineItems?.[0] ||
      {};
    const missing = getMissingRequiredProcessFields({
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
      issueDate: liveInvoice.issueDate,
      dueDate: liveInvoice.dueDate,
      doctorName: liveInvoice.doctorName,
      processId: liveInvoice.processId || created.processId,
      billingType: liveInvoice.billingType || "cash",
      insuranceId: liveInvoice.insuranceId,
      insuranceExpected: liveInvoice.insuranceExpected,
      patientExpected: liveInvoice.patientExpected,
      insuranceExpectedEdited: liveInvoice.insuranceExpectedEdited,
      copayType: liveInvoice.copayType,
      copayValue: liveInvoice.copayValue,
      deductibleRemaining: liveInvoice.deductibleRemaining,
      subtotal: liveInvoice.subtotal,
      discountType: liveInvoice.discountType,
      discountValue: liveInvoice.discountValue,
      discountAmount: liveInvoice.discountAmount,
      taxAmount: liveInvoice.taxAmount,
      total: liveInvoice.total,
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
      return directPayments.map((p: any) => ({
        ...p,
        date: p.date || (p.paidAt ? String(p.paidAt).slice(0, 10) : (p.createdAt ? String(p.createdAt).slice(0, 10) : new Date().toISOString().split("T")[0])),
        status: p.status || "settled",
      })) as InvoicePaymentRecord[];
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
        <div className="flex-shrink-0 bg-surface-subtle-alt px-7 pt-5 pb-3 flex items-center justify-between">
          <div className="min-w-0">
            <h1
              className="text-[17px] font-bold text-fg tracking-tight truncate leading-snug"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {invoiceTitle(liveInvoice)}
            </h1>
          </div>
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
                  <DraggableOverviewSections
                    mode="invoice"
                    customFieldsModule="invoice"
                    pipelineStages={invoiceStages.map((s) => s.name)}
                    sections={invoiceSections}
                    onSectionsChange={handleSectionsChange}
                    fieldValues={fieldValues}
                    onFieldValueChange={handleFieldValueChange}
                    client={{
                      id: effectiveClientId,
                      name: liveInvoice.clientName,
                      phone: liveInvoice.clientPhone,
                      email: liveInvoice.clientEmail,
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
                        let targetStatus: InvoiceStatus = isFullPaid ? "paid" : "partial";
                        let targetLabel = isFullPaid ? "Full Paid" : "Payment recorded";
                        let targetStage = isFullPaid
                          ? (invoiceStages.find((s) => /full\s*paid|^paid$|won/i.test(s.name.trim())) || invoiceStages[invoiceStages.length - 1])
                          : (invoiceStages.find((s) => /payment|partial|record/i.test(s.name)) || invoiceStages[1] || invoiceStages[0]);
                        let shouldAdvanceStage = true;

                        if (invoiceProcess?.allowInstallments) {
                          const resolved = resolveInstallmentStage(invoiceProcess, liveInvoice.total || 0, newPaidTotal);
                          if (resolved.isFullPaid) {
                            targetStatus = "paid";
                            targetStage = resolved.stage || targetStage;
                            targetLabel = resolved.label || "Paid";
                          } else if (resolved.reachedCount === 0) {
                            shouldAdvanceStage = false;
                            targetStatus = liveInvoice.status;
                            targetLabel = liveInvoice.statusLabel || "Draft";
                          } else {
                            targetStatus = "partial";
                            targetStage = resolved.stage || targetStage;
                            targetLabel = resolved.label || targetLabel;
                          }
                        }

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
            <div className="p-6 space-y-6">
              {isSaved && <UnlinkedBanner clientId={effectiveClientId} clientName={liveInvoice.clientName} />}
              {/* Metric Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-surface rounded-xl p-4 border border-line shadow-2xs">
                  <p className="text-xs text-fg-muted font-medium">TOTAL AMOUNT</p>
                  <p className="text-xl font-bold text-fg mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {fmtMoney(liveInvoice.total)}
                  </p>
                </div>
                <div className="bg-surface rounded-xl p-4 border border-line shadow-2xs">
                  <p className="text-xs text-success-fg-600 font-medium">AMOUNT PAID</p>
                  <p className="text-xl font-bold text-success-fg-600 mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {fmtMoney(effectiveAmountPaid)}
                  </p>
                </div>
                <div className="bg-surface rounded-xl p-4 border border-line shadow-2xs">
                  <p className="text-xs text-primary-fg-600 font-medium">BALANCE DUE</p>
                  <p className="text-xl font-bold text-primary-fg-600 mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {fmtMoney(Math.max(0, liveInvoice.total - effectiveAmountPaid))}
                  </p>
                </div>
                <div className="bg-surface rounded-xl p-4 border border-line shadow-2xs">
                  <p className="text-xs text-accent-purple-fg-600 font-medium">CLIENT CREDIT</p>
                  <p className="text-xl font-bold text-accent-purple-fg-600 mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {fmtMoney(availableCredit)}
                  </p>
                </div>
              </div>

              {/* Settled Payments Table Section */}
              <div className="bg-surface rounded-xl border border-line overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-line flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Settled &amp; Applied Payments
                    </h3>
                    <p className="text-xs text-fg-muted mt-0.5">
                      Itemized transaction records and attached receipts for {liveInvoice.id}
                    </p>
                  </div>

                  {isSaved && liveInvoice.status !== "paid" && (
                    <button
                      type="button"
                      onClick={() => setIsRecordPaymentOpen(true)}
                      className="px-3.5 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-semibold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add payment
                    </button>
                  )}
                </div>

                <div className="p-3">
                  <TableComponent<InvoicePaymentRecord>
                    data={displayPayments}
                    columns={[
                      {
                        id: "date",
                        header: "Date",
                        render: (row) => (
                          <span className="text-xs font-medium text-fg-secondary">
                            {row.date || "2026-10-10"}
                          </span>
                        ),
                      },
                      {
                        id: "method",
                        header: "Method & Type",
                        render: (row) => (
                          <div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-surface-muted text-fg-secondary">
                              {row.method || "Cash"}
                            </span>
                            <p className="text-[10px] text-fg-subtle mt-0.5">{row.status === "sample" ? "sample_preview" : "settled_pay"}</p>
                          </div>
                        ),
                      },
                      {
                        id: "receipt",
                        header: "Receipt / Ref",
                        render: (row) => (
                          <span className="text-xs font-mono text-fg-tertiary">
                            {row.reference || `REC-${row.id.slice(-5)}`}
                          </span>
                        ),
                      },
                      {
                        id: "status",
                        header: "Status",
                        render: (row) =>
                          row.status === "sample" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-muted text-fg-tertiary border border-line">
                              Sample
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-success-50 text-success-fg-700 border border-success-200">
                              <CheckCircle2 className="w-3 h-3 text-success-fg-600" /> Settled
                            </span>
                          ),
                      },
                      {
                        id: "amount",
                        header: "Amount",
                        align: "right",
                        render: (row) => (
                          <span className="text-xs font-bold text-success-fg-600 font-mono">
                            +{fmtMoney(Number(row.amount || 0))}
                          </span>
                        ),
                      },
                      {
                        id: "menu",
                        header: "",
                        align: "right",
                        render: (row) =>
                          row.status === "sample" ? null : (
                            <PaymentRowMenu paymentId={row.id} amount={Number(row.amount || 0)} />
                          ),
                      },
                    ]}
                    getRowId={(row) => row.id}
                    emptyMessage="No payments recorded yet for this invoice."
                  />
                </div>
              </div>
            </div>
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
              {liveInvoice.status !== "void" && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsShareLinkOpen(true)}
                    className="h-9 rounded-lg border border-line px-4 text-xs font-semibold text-fg-secondary shadow-2xs hover:bg-surface-subtle cursor-pointer"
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
                </>
              )}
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
              {liveInvoice.status !== "paid" && liveInvoice.status !== "void" && (
                <button type="button" onClick={() => setIsRecordPaymentOpen(true)} className="h-9 rounded-lg bg-primary-600 px-4 text-xs font-semibold text-fg-on-emphasis shadow-xs hover:bg-primary-700 cursor-pointer">Add payment</button>
              )}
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
                name: `${liveInvoice.invoiceNumber || liveInvoice.id} · ${fmtMoney(Math.max(0, liveInvoice.total - effectiveAmountPaid))} due`,
                kind: "form",
                status: "live",
              }
            : null
        }
        headerLabel="GENERATE PAYMENT LINK"
        linkLabel="PAYMENT LINK"
        customUrl={`https://pay.mantra-assist.mock/${liveInvoice.id}`}
        fixedClient={{
          id: effectiveClientId,
          name: liveInvoice.clientName || "Client",
          email: liveInvoice.clientEmail || "",
          phone: liveInvoice.clientPhone || "",
        }}
        paymentAmountConfig={(() => {
          const bal = Math.max(0, Math.round((liveInvoice.total - effectiveAmountPaid) * 100) / 100);
          let nextInst: number | undefined;
          let nextInstLabel: string | undefined;
          const availableInstallments: Array<{ id: string; label: string; amount: number }> = [];
          if (invoiceProcess?.allowInstallments && bal > 0) {
            const resolved = resolveInstallmentStage(invoiceProcess, liveInvoice.total || 0, effectiveAmountPaid);
            resolved.thresholds.forEach((threshold, idx) => {
              if (threshold > effectiveAmountPaid + 0.009) {
                const prev = idx === 0 ? 0 : resolved.thresholds[idx - 1];
                const amt = Math.round(Math.max(0, threshold - Math.max(prev, effectiveAmountPaid)) * 100) / 100;
                const instIdx = idx + 1;
                const label =
                  instIdx === 1
                    ? "1st Installment"
                    : instIdx === 2
                    ? "2nd Installment"
                    : instIdx === 3
                    ? "3rd Installment"
                    : `${instIdx}th Installment`;
                if (amt > 0) {
                  availableInstallments.push({ id: `inst-${instIdx}`, label, amount: amt });
                }
                if (nextInst === undefined) {
                  nextInst = Math.round(Math.max(0, threshold - effectiveAmountPaid) * 100) / 100;
                  nextInstLabel = label;
                }
              }
            });
          }
          return {
            balanceDue: bal,
            nextInstallment: nextInst,
            nextInstallmentLabel: nextInstLabel,
            availableInstallments,
            currencySymbol: fmtMoney(0).startsWith("₹") ? "₹" : "$",
          };
        })()}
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
        paymentAmountConfig={(() => {
          const bal = Math.max(0, Math.round((liveInvoice.total - effectiveAmountPaid) * 100) / 100);
          let nextInst: number | undefined;
          let nextInstLabel: string | undefined;
          const availableInstallments: Array<{ id: string; label: string; amount: number }> = [];
          if (invoiceProcess?.allowInstallments && bal > 0) {
            const resolved = resolveInstallmentStage(invoiceProcess, liveInvoice.total || 0, effectiveAmountPaid);
            resolved.thresholds.forEach((threshold, idx) => {
              if (threshold > effectiveAmountPaid + 0.009) {
                const prev = idx === 0 ? 0 : resolved.thresholds[idx - 1];
                const amt = Math.round(Math.max(0, threshold - Math.max(prev, effectiveAmountPaid)) * 100) / 100;
                const instIdx = idx + 1;
                const label =
                  instIdx === 1
                    ? "1st Installment"
                    : instIdx === 2
                    ? "2nd Installment"
                    : instIdx === 3
                    ? "3rd Installment"
                    : `${instIdx}th Installment`;
                if (amt > 0) availableInstallments.push({ id: `inst-${instIdx}`, label, amount: amt });
                if (nextInst === undefined) {
                  nextInst = Math.round(Math.max(0, threshold - effectiveAmountPaid) * 100) / 100;
                  nextInstLabel = label;
                }
              }
            });
          }
          return {
            balanceDue: bal,
            nextInstallment: nextInst,
            nextInstallmentLabel: nextInstLabel,
            availableInstallments,
            currencySymbol: fmtMoney(0).startsWith("₹") ? "₹" : "$",
          };
        })()}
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
