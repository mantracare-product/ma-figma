import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  FileText, FileSpreadsheet, FileImage, Plus, Search, Eye, EyeOff, Download,
  Trash2, MoreVertical, ChevronDown, ChevronRight, Upload, PlusCircle, Sparkles,
  Folder, Tag, Info, User, Layers, Edit, Star, Share2
} from "lucide-react";
import { toast } from "sonner";
import { generateClientPdf } from "../../../lib/pdfGenerator";
import {
  StoredClientDocument,
  getStoredClientDocuments,
  saveClientDocument,
  deleteClientDocument,
  CLIENT_DOCUMENTS_EVENT,
} from "../../../lib/clientDocumentsStore";
import {
  DocumentTemplate,
  getStoredDocumentTemplates,
  deleteDocumentTemplate,
  DOCUMENT_TEMPLATES_EVENT,
  getStoredTemplateCategories,
  DOCUMENT_CATEGORIES_EVENT,
  getDefaultDocumentTemplateId,
  setDefaultDocumentTemplate,
  TemplateEntity,
} from "../../../lib/documentTemplatesStore";
import GenerateDocumentDrawer from "./GenerateDocumentDrawer";
import DocumentPreviewDrawer from "./DocumentPreviewDrawer";
import AddDocumentTemplateDrawer from "./AddDocumentTemplateDrawer";
import ShareDocumentDrawer from "./ShareDocumentDrawer";
import { TableComponent, TableColumn } from "../ui/TableComponent";
import { invoiceService, findInvoiceDocumentAutomation, generateInvoiceDocument } from "../../../lib/invoiceService";

export interface DocumentsTabProps {
  client: {
    id: string;
    name: string;
    email: string;
    phone: string;
    companyName?: string;
    jobPosition?: string;
    location?: string;
    responsible?: string;
    status?: string;
  };
  processName?: string;
  title?: string;
  entityType?: "client" | "process" | "appointment" | "invoice" | "claim";
  entityId?: string;
  invoiceData?: any;
  claimData?: any;
  hideClientDefaultDocs?: boolean;
}

function TabFieldTooltip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex items-center ml-1 align-middle">
      <Info className="w-3.5 h-3.5 text-fg-faint hover:text-fg-on-emphasis cursor-pointer" />
      <span className="absolute left-1/2 -translate-x-1/2 top-full mt-2 hidden group-hover:block w-48 p-2 bg-emphasis text-fg-on-emphasis text-[10px] font-normal rounded-lg shadow-2xl z-[99999] pointer-events-none text-center font-outfit leading-tight whitespace-normal border border-emphasis-muted">
        {text}
      </span>
    </span>
  );
}

export default function DocumentsTab({
  client,
  processName,
  title,
  entityType,
  entityId,
  invoiceData,
  claimData,
  hideClientDefaultDocs,
}: DocumentsTabProps) {
  const [documents, setDocuments] = useState<StoredClientDocument[]>([]);
  const [docSearchQuery, setDocSearchQuery] = useState("");
  const [selectedDocStatus, setSelectedDocStatus] = useState<string>("All");
  const [previewDoc, setPreviewDoc] = useState<StoredClientDocument | null>(null);
  const [shareDoc, setShareDoc] = useState<StoredClientDocument | null>(null);
  const [showGenerateDocDrawer, setShowGenerateDocDrawer] = useState(false);
  const [activeMenuDoc, setActiveMenuDoc] = useState<StoredClientDocument | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);
  const [selectedDocIds, setSelectedDocIds] = useState<Set<any>>(new Set());

  // Upload & Template Dropdown State
  const [showActionDropdown, setShowActionDropdown] = useState(false);
  const [availableTemplates, setAvailableTemplates] = useState<DocumentTemplate[]>(getStoredDocumentTemplates);
  const [categories, setCategories] = useState<string[]>(getStoredTemplateCategories);
  const [templateSearchQuery, setTemplateSearchQuery] = useState("");
  const [expandedCategory, setExpandedCategory] = useState<string | null>("Prescription");
  const [templateToEdit, setTemplateToEdit] = useState<DocumentTemplate | null>(null);
  const [drawerInitialTemplate, setDrawerInitialTemplate] = useState<DocumentTemplate | null>(null);
  const [showAddTemplateDrawer, setShowAddTemplateDrawer] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on outside click or scroll
  useEffect(() => {
    if (!activeMenuDoc) return;
    const handler = () => {
      setActiveMenuDoc(null);
      setMenuPos(null);
    };
    window.addEventListener("click", handler);
    window.addEventListener("scroll", handler, true);
    return () => {
      window.removeEventListener("click", handler);
      window.removeEventListener("scroll", handler, true);
    };
  }, [activeMenuDoc]);

  const handleOpenDocMenu = (e: React.MouseEvent<HTMLButtonElement>, doc: StoredClientDocument) => {
    e.stopPropagation();
    if (activeMenuDoc?.id === doc.id) {
      setActiveMenuDoc(null);
      setMenuPos(null);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      setActiveMenuDoc(doc);
      setMenuPos({
        top: rect.bottom + 4,
        right: Math.max(16, window.innerWidth - rect.right),
      });
    }
  };

  const [defaultTemplateId, setDefaultTemplateId] = useState<string>(() =>
    getDefaultDocumentTemplateId((entityType || "invoice") as TemplateEntity)
  );

  // Sync templates and categories list
  useEffect(() => {
    const refreshTemplates = () => {
      setAvailableTemplates(getStoredDocumentTemplates());
      setDefaultTemplateId(getDefaultDocumentTemplateId((entityType || "invoice") as TemplateEntity));
    };
    const refreshCategories = () => setCategories(getStoredTemplateCategories());
    refreshTemplates();
    refreshCategories();
    window.addEventListener(DOCUMENT_TEMPLATES_EVENT, refreshTemplates);
    window.addEventListener(DOCUMENT_CATEGORIES_EVENT, refreshCategories);
    return () => {
      window.removeEventListener(DOCUMENT_TEMPLATES_EVENT, refreshTemplates);
      window.removeEventListener(DOCUMENT_CATEGORIES_EVENT, refreshCategories);
    };
  }, [entityType]);

  // Sync documents list from store and default initial documents
  useEffect(() => {
    if (!client?.id) return;

    const refreshDocs = () => {
      // 1. If scoped to an invoice, ONLY show documents for this invoice (NO client-level KYC/intake docs)
      if (entityType === "invoice" && entityId) {
        const cleanEntityId = String(entityId).replace(/^#/, "").trim().toLowerCase();
        const cleanInvDataId = invoiceData?.id ? String(invoiceData.id).replace(/^#/, "").trim().toLowerCase() : "";
        const invClientName = (invoiceData?.clientName || client?.name || "").trim().toLowerCase();
        const allStored = getStoredClientDocuments();

        const invoiceDocs = allStored.filter((d) => {
          const dInvId = (d.invoiceId || "").replace(/^#/, "").trim().toLowerCase();
          const dEntId = (d.entityId || "").replace(/^#/, "").trim().toLowerCase();
          const dNotes = (d.notes || "").toLowerCase();
          const dName = (d.name || "").toLowerCase();

          // 1. Direct Invoice ID match (normalized without #)
          if (cleanEntityId && (dInvId === cleanEntityId || (d.entityType === "invoice" && dEntId === cleanEntityId))) {
            return true;
          }
          if (cleanInvDataId && (dInvId === cleanInvDataId || (d.entityType === "invoice" && dEntId === cleanInvDataId))) {
            return true;
          }
          if (cleanEntityId && dNotes.includes(cleanEntityId)) {
            return true;
          }

          // 2. Appointment link match
          if (invoiceData?.appointmentId) {
            const cleanAppt = String(invoiceData.appointmentId).trim();
            if (d.appointmentId === cleanAppt || dNotes.includes(cleanAppt)) {
              return true;
            }
          }

          // 3. Client ID or Client Name match with Invoice/Billing Category
          const isInvoiceCategory = d.category === "Invoices" || d.category === "Billing" || dNotes.includes("invoice") || dName.includes("invoice");
          if (isInvoiceCategory) {
            if (client.id && d.clientId === client.id) {
              return true;
            }
            if (invClientName && (dName.includes(invClientName) || dNotes.includes(invClientName))) {
              return true;
            }
          }

          return false;
        });

        if (invoiceDocs.length === 0) {
          const invObj = invoiceData || (cleanEntityId ? invoiceService.getInvoiceById(cleanEntityId) : null);
          if (invObj) {
            try {
              const docRule = findInvoiceDocumentAutomation(invObj.processId);
              const autoDoc = generateInvoiceDocument(invObj, docRule?.params);
              if (autoDoc) {
                setDocuments([autoDoc]);
                return;
              }
            } catch (err) {
              console.warn("[DocumentsTab] Auto-heal document generation error:", err);
            }
          }
        }

        setDocuments(invoiceDocs);
        return;
      }

      // 2. If hideClientDefaultDocs is requested, only show actual saved docs
      if (hideClientDefaultDocs) {
        const stored = getStoredClientDocuments(client.id);
        setDocuments(stored);
        return;
      }

      // 3. Otherwise standard client documents
      const cName = client.name || "Client";
      const initialDocs: StoredClientDocument[] = [
        {
          id: `seed-rx-${client.id}`,
          clientId: client.id,
          name: "Outpatient_Prescription_Medication_Schedule.pdf",
          category: "Prescription",
          valueBy: "Provider Order",
          fileType: "pdf",
          fileSize: "420 KB",
          uploadedDate: "2026-10-10 14:30",
          uploadedBy: client.responsible || "Dr. Rajesh Patel",
          status: "Verified",
          notes: "Prescribed Amoxicillin & Ibuprofen for 7 days post-consultation.",
          showToPatient: true,
        },
        {
          id: `seed-summary-${client.id}`,
          clientId: client.id,
          name: "Clinical_Consultation_Summary_and_Vitals.pdf",
          category: "Clinical Summary",
          valueBy: "Consultation Record",
          fileType: "pdf",
          fileSize: "850 KB",
          uploadedDate: "2026-10-10 14:00",
          uploadedBy: client.responsible || "Dr. Rajesh Patel",
          status: "Verified",
          notes: "Comprehensive routine assessment with normal BP and heart rate.",
          showToPatient: true,
        },
        {
          id: `seed-ins-${client.id}`,
          clientId: client.id,
          name: "Insurance_Verification_and_Benefits_Assignment.pdf",
          category: "Consent forms",
          valueBy: "Payer Verification",
          fileType: "pdf",
          fileSize: "520 KB",
          uploadedDate: "2026-09-15 10:15",
          uploadedBy: "Mantra Billing Desk",
          status: "Verified",
          notes: "Payer coverage active under Blue Cross PPO with zero deductible copay.",
          showToPatient: true,
        },
        {
          id: `doc-1-${client.id}`,
          clientId: client.id,
          name: `${cName.replace(/\s+/g, "_")}_KYC_Identity.pdf`,
          category: "General",
          valueBy: "WebForm Response #wf-2",
          fileType: "pdf",
          fileSize: "2.4 MB",
          uploadedDate: "2024-05-24 11:30",
          uploadedBy: cName,
          status: "Verified",
          notes: "Government photo ID & address verification matched.",
          showToPatient: true,
        },
        {
          id: `doc-2-${client.id}`,
          clientId: client.id,
          name: `Signed_Agreement_${(processName || "Service").replace(/\s+/g, "_")}.pdf`,
          category: "Consent forms",
          valueBy: "Client Profile Data",
          fileType: "pdf",
          fileSize: "1.8 MB",
          uploadedDate: "2024-05-23 16:45",
          uploadedBy: client.responsible || "John Smith",
          status: "Verified",
          notes: "Standard terms and conditions e-signed.",
          showToPatient: true,
        },
        {
          id: `doc-3-${client.id}`,
          clientId: client.id,
          name: "Financial_Income_Statement.xlsx",
          category: "General",
          valueBy: "Manual File Upload",
          fileType: "sheet",
          fileSize: "840 KB",
          uploadedDate: "2024-05-25 09:15",
          uploadedBy: cName,
          status: "Pending Review",
          notes: "Submitted for financial clearance step.",
          showToPatient: false,
        },
        {
          id: `doc-4-${client.id}`,
          clientId: client.id,
          name: "Client_Intake_Medical_Form.docx",
          category: "Patient Intake form",
          valueBy: "WebForm Response #wf-1",
          fileType: "doc",
          fileSize: "512 KB",
          uploadedDate: "2024-05-22 14:00",
          uploadedBy: "System",
          status: "Verified",
          notes: "Generated from WebForm response submission.",
          showToPatient: true,
        },
      ];

      const stored = getStoredClientDocuments(client.id);
      const storedIds = new Set(stored.map((d) => d.id));
      const remainingInitial = initialDocs.filter((d) => !storedIds.has(d.id));

      setDocuments([...stored, ...remainingInitial]);
    };

    refreshDocs();
    window.addEventListener(CLIENT_DOCUMENTS_EVENT, refreshDocs);
    window.addEventListener("storage", refreshDocs);
    return () => {
      window.removeEventListener(CLIENT_DOCUMENTS_EVENT, refreshDocs);
      window.removeEventListener("storage", refreshDocs);
    };
  }, [client?.id, client?.name, client?.responsible, processName, entityType, entityId, hideClientDefaultDocs, invoiceData?.id, invoiceData?.appointmentId]);

  const handleToggleDocStatus = (docId: string) => {
    setDocuments((prev) =>
      prev.map((d) => {
        if (d.id === docId) {
          const nextStatus: StoredClientDocument["status"] =
            d.status === "Pending Review"
              ? "Verified"
              : d.status === "Verified"
                ? "Rejected"
                : "Pending Review";
          toast.info(`Status updated to "${nextStatus}"`);
          return { ...d, status: nextStatus };
        }
        return d;
      })
    );
  };

  const handleToggleShowToPatient = (doc: StoredClientDocument) => {
    const isShown = doc.showToPatient ?? true;
    const nextVal = !isShown;
    const updatedDoc: StoredClientDocument = {
      ...doc,
      showToPatient: nextVal,
    };
    saveClientDocument(updatedDoc);
    setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updatedDoc : d)));
    toast.success(
      nextVal
        ? `"${doc.name}" is now visible to the patient.`
        : `"${doc.name}" is now hidden from the patient.`
    );
  };

  const handleDeleteDoc = (docId: string, docName: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    deleteClientDocument(docId);
    if (previewDoc?.id === docId) setPreviewDoc(null);
    toast.success(`Document "${docName}" removed`);
  };

  const handleDownloadDoc = (doc: StoredClientDocument) => {
    const downloadUrl = doc.pdfBlobUrl || doc.pdfBase64;
    if (downloadUrl) {
      const link = window.document.createElement("a");
      link.href = downloadUrl;
      link.download = doc.name;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      toast.success(`Downloaded "${doc.name}"!`);
    } else {
      const textBlob = new Blob([doc.generatedContent || doc.name], {
        type: "text/plain",
      });
      const url = URL.createObjectURL(textBlob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = doc.name;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      toast.success(`Downloaded "${doc.name}"!`);
    }
  };

  const handleDownloadTemplate = async (tpl: DocumentTemplate) => {
    try {
      const content = tpl.templateText || tpl.name;
      const pdfResult = await generateClientPdf(tpl, content, {
        id: client?.id || "client",
        name: client?.name || "Client",
        email: client?.email || "",
        phone: client?.phone || "",
        companyName: client?.companyName,
        jobPosition: client?.jobPosition,
        location: client?.location,
        responsible: client?.responsible,
        status: client?.status,
      });
      const link = window.document.createElement("a");
      link.href = pdfResult.dataUrl;
      link.download = `${tpl.name.replace(/[^a-z0-9]+/gi, "_")}.pdf`;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      toast.success(`Downloaded "${tpl.name}.pdf"`);
    } catch {
      const blob = new Blob([tpl.templateText || tpl.name], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = `${tpl.name.replace(/[^a-z0-9]+/gi, "_")}.txt`;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      toast.success(`Downloaded "${tpl.name}"`);
    }
  };

  // Generate document for client from an available template
  const handleGenerateFromTemplate = (template: DocumentTemplate) => {
    const dateStr = new Date().toISOString().replace("T", " ").substring(0, 16);
    let generatedText = template.templateText || "";

    // If invoice data is provided, replace invoice-specific placeholders
    if (invoiceData) {
      const itemsList = (invoiceData.lineItems || [])
        .map(
          (li: any, i: number) =>
            `${i + 1}. ${li.description || li.product_name || "Item"} - Qty: ${li.quantity || 1} x $${Number(
              li.unit_price || li.rate || 0
            ).toFixed(2)} = $${Number(
              li.total || (li.quantity || 1) * (li.unit_price || li.rate || 0)
            ).toFixed(2)}`
        )
        .join("\n") || "1. Consultation / Service - $80.00";

      generatedText = generatedText
        .replace(/\{invoice_number\}/g, invoiceData.id || "")
        .replace(/\{due_date\}/g, invoiceData.dueDate || "")
        .replace(/\{subtotal\}/g, `$${Number(invoiceData.subtotal ?? (invoiceData.total ? invoiceData.total * 0.9 : 0)).toFixed(2)}`)
        .replace(/\{tax_amount\}/g, `$${Number(invoiceData.tax ?? (invoiceData.total ? invoiceData.total * 0.1 : 0)).toFixed(2)}`)
        .replace(/\{total_amount\}/g, `$${Number(invoiceData.total ?? 0).toFixed(2)}`)
        .replace(/\{payment_status\}/g, String(invoiceData.status || "DRAFT").toUpperCase())
        .replace(/\{line_items_summary\}/g, itemsList)
        .replace(/\{items\}/g, itemsList);
    }

    generatedText = generatedText
      .replace(/\{client_name\}/g, client.name || "Client")
      .replace(/\{email\}/g, client.email || "")
      .replace(/\{phone\}/g, client.phone || "")
      .replace(/\{company_name\}/g, client.companyName || "")
      .replace(/\{job_position\}/g, client.jobPosition || "")
      .replace(/\{location\}/g, client.location || "")
      .replace(/\{responsible\}/g, client.responsible || "Admin")
      .replace(/\{current_date\}/g, dateStr);

    const docName =
      entityType === "invoice" && entityId
        ? `${entityId}_${template.name.replace(/\s+/g, "_")}.pdf`
        : `${(client.name || "Client").replace(/\s+/g, "_")}_${template.name.replace(/\s+/g, "_")}.pdf`;

    const newDoc: StoredClientDocument = {
      id: `doc-gen-${Date.now()}`,
      clientId: client.id,
      invoiceId: entityType === "invoice" ? entityId : undefined,
      entityId,
      entityType,
      name: docName,
      category: template.category || (entityType === "invoice" ? "Invoices" : "General"),
      valueBy: entityType === "invoice" ? "Invoice Record Data" : "Client Profile Data",
      fileType: "pdf",
      fileSize: "1.6 MB",
      uploadedDate: dateStr,
      uploadedBy: client.responsible || "System Admin",
      status: "Verified",
      notes: `Generated using template: ${template.name}`,
      templateId: template.id,
      generatedContent: generatedText,
      showToPatient: true,
    };
    saveClientDocument(newDoc);
    toast.success(`Generated "${template.name}"!`);
  };

  // Upload custom document file
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase();
    let fileType: StoredClientDocument["fileType"] = "pdf";
    if (ext === "doc" || ext === "docx") fileType = "doc";
    else if (ext === "xls" || ext === "xlsx") fileType = "sheet";
    else if (ext === "jpg" || ext === "jpeg" || ext === "png") fileType = "image";

    const newDoc: StoredClientDocument = {
      id: `doc-upload-${Date.now()}`,
      clientId: client.id,
      invoiceId: entityType === "invoice" ? entityId : undefined,
      entityId,
      entityType,
      name: file.name,
      category: entityType === "invoice" ? "Invoices" : "General",
      valueBy: "Manual File Upload",
      fileType,
      fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      uploadedDate: new Date().toISOString().replace("T", " ").substring(0, 16),
      uploadedBy: client.responsible || "Admin User",
      status: "Verified",
      notes: `Uploaded file (${file.name})`,
      showToPatient: true,
    };
    saveClientDocument(newDoc);
    toast.success(`Uploaded "${file.name}"!`);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const toggleCategoryExpand = (cat: string) => {
    setExpandedCategory((prev) => (prev === cat ? null : cat));
  };

  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch =
      doc.name.toLowerCase().includes(docSearchQuery.toLowerCase()) ||
      (doc.category && doc.category.toLowerCase().includes(docSearchQuery.toLowerCase())) ||
      (doc.valueBy && doc.valueBy.toLowerCase().includes(docSearchQuery.toLowerCase())) ||
      (doc.notes && doc.notes.toLowerCase().includes(docSearchQuery.toLowerCase()));
    const matchesStatus = selectedDocStatus === "All" || doc.status === selectedDocStatus;
    return matchesSearch && matchesStatus;
  });

  // Filter available templates based on entityType scope:
  // - in client documents: do not show invoice templates or process document templates
  // - in invoice documents: do not show client templates or process templates (only invoices)
  // - in process documents: only show process document templates
  const scopedTemplates = useMemo(() => {
    const effectiveType = entityType || "client";

    if (effectiveType === "invoice") {
      return availableTemplates.filter((t) => {
        const cat = (t.category || "").toLowerCase();
        return cat === "invoices" || cat === "invoice" || t.entities?.includes("invoice");
      });
    }

    if (effectiveType === "claim") {
      return availableTemplates.filter((t) => t.entities?.includes("claim"));
    }

    if (effectiveType === "process") {
      return availableTemplates.filter((t) => {
        const cat = (t.category || "").toLowerCase();
        if (cat === "invoices" || cat === "invoice") return false;
        return t.entities?.includes("process") ?? false;
      });
    }

    if (effectiveType === "client") {
      return availableTemplates.filter((t) => {
        const cat = (t.category || "").toLowerCase();
        if (cat === "invoices" || cat === "invoice") return false;
        // If entities are configured, must include "client" and not be process-only
        if (t.entities && t.entities.length > 0) {
          return t.entities.includes("client");
        }
        return true;
      });
    }

    if (effectiveType === "appointment") {
      return availableTemplates.filter((t) => {
        const cat = (t.category || "").toLowerCase();
        if (cat === "invoices" || cat === "invoice") return false;
        return t.entities?.includes("appointment") ?? true;
      });
    }

    return availableTemplates;
  }, [availableTemplates, entityType]);

  // Group templates by categories derived exclusively from scoped templates
  const legacyToExclude = new Set(["identification", "contract", "financial"]);
  const allCategoryNames = useMemo(() => {
    return Array.from(
      new Set(scopedTemplates.map((t) => t.category || "General"))
    ).filter((cat) => Boolean(cat) && !legacyToExclude.has(cat.toLowerCase()));
  }, [scopedTemplates]);

  const filteredCategoriesList = allCategoryNames.filter((catName) => {
    if (!templateSearchQuery.trim()) return true;
    const q = templateSearchQuery.toLowerCase();
    const catMatches = catName.toLowerCase().includes(q);
    const templatesInCat = scopedTemplates.filter((t) => (t.category || "General").toLowerCase() === catName.toLowerCase());
    const templateMatches = templatesInCat.some((t) => t.name.toLowerCase().includes(q));
    return catMatches || templateMatches;
  });

  return (
    <div className="space-y-4">
      {/* Hidden file input for Upload Document */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        className="hidden"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
      />

      {/* Top Header Controls Bar */}
      <div className="flex items-center justify-between p-4 border border-line-alt rounded-xl bg-surface shadow-xs gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <h3 className="font-bold text-sm text-fg-soft-alt2 whitespace-nowrap" style={{ fontFamily: "DM Sans, sans-serif" }}>
            {title || (entityType === "invoice" ? "Invoice Documents" : processName ? `${processName} Documents` : "Client Documents")}
          </h3>
          <span
            className="text-xs text-fg-muted-alt font-medium px-2 py-0.5 bg-surface-muted-alt rounded-full whitespace-nowrap shrink-0"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {documents.length} files
          </span>
        </div>

        {/* Filter & Action Controls */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative min-w-0">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-fg-subtle-alt" />
            <input
              type="text"
              placeholder="Search documents..."
              value={docSearchQuery}
              onChange={(e) => setDocSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 border border-line-alt rounded-lg text-xs focus:outline-none focus:border-primary-500 w-44 sm:w-52"
              style={{ fontFamily: "Outfit, sans-serif" }}
            />
          </div>

          {/* Upload / Generate Document Dropdown */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowActionDropdown((v) => !v)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis font-medium text-xs rounded-lg transition-colors shadow-xs cursor-pointer whitespace-nowrap shrink-0"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Upload / Generate Document</span>
              <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${showActionDropdown ? "rotate-180" : ""}`} />
            </button>

            {/* Dropdown Popover */}
            {showActionDropdown && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowActionDropdown(false)} />
                <div
                  className="absolute right-0 top-full mt-1.5 w-80 bg-surface border border-line rounded-xl shadow-2xl z-50 overflow-hidden text-left animate-in fade-in-50 zoom-in-95 duration-100"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {/* Available Templates Header & Search */}
                  <div className="p-2.5 bg-surface-subtle border-b border-line-subtle space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-fg-muted uppercase tracking-wider">
                        TEMPLATES BY CATEGORY ({filteredCategoriesList.length})
                      </span>
                    </div>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-fg-subtle" />
                      <input
                        type="text"
                        placeholder="Search category or template..."
                        value={templateSearchQuery}
                        onChange={(e) => setTemplateSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-3 py-1 bg-surface border border-line rounded-lg text-xs focus:outline-none focus:border-line-max"
                      />
                    </div>
                  </div>

                    {/* Grouped Category Dropdown Accordions (Only one open at a time) */}
                    <div className="max-h-64 overflow-y-auto">
                      {filteredCategoriesList.map((catName) => {
                        const templatesInCat = scopedTemplates.filter(
                          (t) => (t.category || "General").toLowerCase() === catName.toLowerCase()
                        );
                        const isExpanded = expandedCategory === catName;

                        return (
                          <div key={catName}>
                            {/* Category Header — clearly a section label */}
                            <button
                              type="button"
                              onClick={() => toggleCategoryExpand(catName)}
                              className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors cursor-pointer ${
                                isExpanded
                                  ? "bg-surface-muted border-l-2 border-neutral-solid-strong"
                                  : "hover:bg-surface-subtle border-l-2 border-transparent"
                              }`}
                            >
                              <span className={`text-[11px] font-bold uppercase tracking-wide ${
                                isExpanded ? "text-fg-soft" : "text-fg-muted"
                              }`}>
                                {catName}
                              </span>
                              <ChevronDown
                                className={`w-3 h-3 text-fg-subtle transition-transform duration-150 shrink-0 ${
                                  isExpanded ? "rotate-180 text-fg-tertiary" : ""
                                }`}
                              />
                            </button>

                            {/* Templates List — visually subordinate to category */}
                            {isExpanded && (
                              <div className="bg-surface border-l-2 border-line ml-0 animate-in fade-in-50 duration-100">
                                {templatesInCat.length === 0 ? (
                                  <div className="py-2 px-4 flex items-center gap-2">
                                    <p className="text-[11px] text-fg-subtle italic">No templates in this category.</p>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setShowActionDropdown(false);
                                        setTemplateToEdit(null);
                                        setShowAddTemplateDrawer(true);
                                      }}
                                      className="text-[11px] text-primary-fg-600 font-semibold hover:underline cursor-pointer"
                                    >
                                      + Add
                                    </button>
                                  </div>
                                ) : (
                                  templatesInCat.map((tpl) => (
                                    <div
                                      key={tpl.id}
                                      className="w-full px-3.5 py-1.5 hover:bg-surface-subtle transition-colors flex items-center justify-between group border-b border-line-faint last:border-b-0"
                                    >
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setShowActionDropdown(false);
                                            setDrawerInitialTemplate(tpl);
                                            setShowGenerateDocDrawer(true);
                                          }}
                                          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                                        >
                                          <span
                                            className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                                              defaultTemplateId === tpl.id
                                                ? "bg-primary-500"
                                                : "bg-surface-stronger group-hover:bg-primary-500"
                                            }`}
                                          />
                                          <p className="text-xs text-fg-secondary truncate group-hover:text-primary-fg-700 font-medium">
                                            {tpl.name}
                                          </p>
                                          {defaultTemplateId === tpl.id && (
                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-primary-50 text-primary-fg-700 shrink-0">
                                              Default
                                            </span>
                                          )}
                                        </button>
                                        <div className="flex items-center gap-0.5 shrink-0 ml-2">
                                          <button
                                            type="button"
                                            title={defaultTemplateId === tpl.id ? "Default Template" : "Set as Default"}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const targetEntity = (entityType || "invoice") as TemplateEntity;
                                              setDefaultDocumentTemplate(targetEntity, tpl.id);
                                              setDefaultTemplateId(tpl.id);
                                              toast.success(`"${tpl.name}" set as default template`);
                                            }}
                                            className={`p-1 rounded hover:bg-surface-strong transition-colors cursor-pointer ${
                                              defaultTemplateId === tpl.id
                                                ? "text-amber-500"
                                                : "text-fg-subtle hover:text-amber-500"
                                            }`}
                                          >
                                            <Star className={`w-3 h-3 ${defaultTemplateId === tpl.id ? "fill-current" : ""}`} />
                                          </button>
                                          <button
                                            type="button"
                                            title="Download Template"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleDownloadTemplate(tpl);
                                            }}
                                            className="p-1 rounded hover:bg-surface-strong text-fg-subtle hover:text-fg-secondary transition-colors cursor-pointer"
                                          >
                                            <Download className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            title="Edit Template"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setShowActionDropdown(false);
                                            setTemplateToEdit(tpl);
                                            setShowAddTemplateDrawer(true);
                                          }}
                                          className="p-1 rounded hover:bg-surface-strong text-fg-subtle hover:text-fg-secondary transition-colors cursor-pointer"
                                        >
                                          <Edit className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          title="Delete Template"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            deleteDocumentTemplate(tpl.id);
                                            setAvailableTemplates(getStoredDocumentTemplates());
                                            toast.success(`Template "${tpl.name}" deleted`);
                                          }}
                                          className="p-1 rounded hover:bg-accent-rose-100 text-fg-subtle hover:text-accent-rose-fg-600 transition-colors cursor-pointer"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                    {filteredCategoriesList.length === 0 && (
                      <p className="text-center text-xs text-fg-subtle py-3">No matching categories found.</p>
                    )}
                  </div>

                  {/* Action Options (Text Only, Brand Slate Palette) */}
                  <div className="p-1.5 border-t border-line-subtle bg-surface-subtle/70 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionDropdown(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full py-1.5 px-3 text-left text-xs font-semibold text-fg-secondary hover:text-fg-max hover:bg-surface-strong/60 rounded-lg transition-colors cursor-pointer block border border-line/80 bg-surface"
                    >
                      + Upload Document
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionDropdown(false);
                        setTemplateToEdit(null);
                        setShowAddTemplateDrawer(true);
                      }}
                      className="w-full py-1.5 px-3 text-left text-xs font-semibold text-fg-secondary hover:text-fg-max hover:bg-surface-strong/60 rounded-lg transition-colors cursor-pointer block border border-line/80 bg-surface"
                    >
                      + Create New Template
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Available Documents Table */}
      <TableComponent
        columns={[
          {
            id: "name",
            key: "name",
            header: "Document Name",
            accessorKey: "name",
            render: (doc) => (
              <button
                onClick={() => setPreviewDoc(doc)}
                className="text-left font-medium text-sm text-fg-alt hover:text-primary-fg-600 transition-colors truncate cursor-pointer w-full block"
                style={{ fontFamily: "DM Sans, sans-serif" }}
                title={doc.name}
              >
                {doc.name}
              </button>
            ),
          },
          {
            id: "category",
            key: "category",
            header: "Category",
            accessorKey: "category",
            render: (doc) => (
              <span className="text-xs truncate text-fg-soft font-medium" style={{ fontFamily: "DM Sans, sans-serif" }}>
                {doc.category || "General"}
              </span>
            ),
          },
          {
            id: "valueBy",
            key: "valueBy",
            header: "Value By",
            render: (doc) => (
              <span className="text-xs truncate text-fg-secondary font-medium" style={{ fontFamily: "DM Sans, sans-serif" }}>
                {doc.valueBy || (doc.templateId ? "Client Profile Data" : doc.uploadedBy.includes("WebForm") ? "WebForm Submission" : "Manual Upload")}
              </span>
            ),
          },
          {
            id: "uploadedBy",
            key: "uploadedBy",
            header: "Uploaded By",
            accessorKey: "uploadedBy",
            render: (doc) => (
              <span className="text-xs truncate" style={{ fontFamily: "DM Sans, sans-serif", color: "var(--fg-secondary-alt3)" }}>
                {doc.uploadedBy}
              </span>
            ),
          },
          {
            id: "uploadedDate",
            key: "uploadedDate",
            header: "Date",
            accessorKey: "uploadedDate",
            render: (doc) => (
              <span className="text-xs text-fg-muted-alt whitespace-nowrap" style={{ fontFamily: "Outfit, sans-serif" }}>
                {doc.uploadedDate}
              </span>
            ),
          },
          {
            id: "abha",
            key: "abha",
            header: "ABHA",
            render: (doc) => {
              if (doc.abdmEligible && doc.abdmRecordType) {
                return (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-success-50 text-success-fg-700 border border-success-200 whitespace-nowrap">
                    Eligible · {doc.abdmRecordType}
                  </span>
                );
              }
              if (doc.abdmEligible === false && doc.abdmIneligibleReason) {
                const reasonLabel =
                  doc.abdmIneligibleReason === "no_appointment"
                    ? "No appointment"
                    : doc.abdmIneligibleReason === "workflow_not_selected"
                    ? "Workflow not selected"
                    : "Template not mapped";
                return (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-subtle text-fg-muted border border-line whitespace-nowrap">
                    Not eligible · {reasonLabel}
                  </span>
                );
              }
              return <span className="text-xs text-fg-muted">—</span>;
            },
          },
          {
            id: "showToPatient",
            key: "showToPatient",
            header: "Show to Patient",
            accessorKey: "showToPatient",
            render: (doc) => {
              const isShown = doc.showToPatient ?? true;
              return (
                <div
                  className="flex items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleShowToPatient(doc)}
                    className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isShown ? "bg-success-500" : "bg-surface-stronger"
                    }`}
                    title={
                      isShown
                        ? "Visible to patient in portal (click to hide)"
                        : "Hidden from patient (click to make visible)"
                    }
                    aria-label={isShown ? "Hide from patient" : "Show to patient"}
                  >
                    <span
                      className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-surface shadow ring-0 transition duration-200 ease-in-out ${
                        isShown ? "translate-x-3" : "translate-x-0"
                      }`}
                    />
                  </button>
                  <span
                    className={`text-[11px] font-medium ${
                      isShown ? "text-success-fg-700 font-semibold" : "text-fg-subtle"
                    }`}
                  >
                    {isShown ? "Visible" : "Hidden"}
                  </span>
                </div>
              );
            },
          },
          {
            id: "fileSize",
            key: "fileSize",
            header: "Size",
            accessorKey: "fileSize",
            render: (doc) => (
              <span className="text-xs text-fg-muted-alt whitespace-nowrap" style={{ fontFamily: "Outfit, sans-serif" }}>
                {doc.fileSize}
              </span>
            ),
          },
        ]}
        data={filteredDocuments}
        getRowId={(doc) => doc.id}
        enableSelection={true}
        selectedIds={selectedDocIds}
        onSelectionChange={setSelectedDocIds}
        enableColumnCustomization={true}
        tableId="client-profile-documents"
        emptyMessage={
          entityType === "invoice"
            ? "No documents attached to this invoice yet. Upload or generate a document to get started."
            : "No documents found for this client."
        }
        rowActions={(doc) => [
          {
            label: "Preview",
            icon: <Eye className="w-3.5 h-3.5 text-fg-muted" />,
            onClick: (d) => setPreviewDoc(d),
          },
          {
            label: (doc.showToPatient ?? true) ? "Hide from Patient" : "Show to Patient",
            icon: (doc.showToPatient ?? true) ? (
              <EyeOff className="w-3.5 h-3.5 text-warning-fg-600" />
            ) : (
              <Eye className="w-3.5 h-3.5 text-success-fg-600" />
            ),
            onClick: (d) => handleToggleShowToPatient(d),
          },
          {
            label: "Download",
            icon: <Download className="w-3.5 h-3.5 text-fg-muted" />,
            onClick: (d) => handleDownloadDoc(d),
          },
          {
            label: "Share Document",
            icon: <Share2 className="w-3.5 h-3.5 text-fg-muted" />,
            onClick: (d) => setShareDoc(d),
          },
          ...(doc.templateId && entityType
            ? [
                {
                  label:
                    defaultTemplateId === doc.templateId
                      ? "Default Template"
                      : "Set Template as Default",
                  icon: (
                    <Star
                      className={`w-3.5 h-3.5 ${
                        defaultTemplateId === doc.templateId
                          ? "fill-amber-400 text-amber-500"
                          : "text-fg-muted"
                      }`}
                    />
                  ),
                  onClick: (d: StoredClientDocument) => {
                    if (d.templateId && entityType) {
                      setDefaultDocumentTemplate(entityType as TemplateEntity, d.templateId);
                      setDefaultTemplateId(d.templateId);
                      toast.success(`Template set as default`);
                    }
                  },
                },
              ]
            : []),
          {
            label: "Delete",
            icon: <Trash2 className="w-3.5 h-3.5 text-accent-rose-fg-500" />,
            onClick: (d) => handleDeleteDoc(d.id, d.name),
            isDanger: true,
          },
        ]}
        pagination={true}
        defaultRowsPerPage={10}
      />

      {/* Document Preview Drawer (Opens same template view in non-editable read-only form) */}
      {previewDoc && (
        <GenerateDocumentDrawer
          isOpen={Boolean(previewDoc)}
          onClose={() => setPreviewDoc(null)}
          client={client}
          previewDoc={previewDoc}
          isReadOnly={true}
          entityType={entityType}
          entityId={entityId}
          invoiceData={invoiceData}
          claimData={claimData}
          onToggleStatus={handleToggleDocStatus}
        />
      )}

      {/* Full Document Generator Drawer */}
      {showGenerateDocDrawer && (
        <GenerateDocumentDrawer
          isOpen={showGenerateDocDrawer}
          onClose={() => {
            setShowGenerateDocDrawer(false);
            setDrawerInitialTemplate(null);
          }}
          client={client}
          initialTemplate={drawerInitialTemplate}
          entityType={entityType}
          entityId={entityId}
          invoiceData={invoiceData}
          claimData={claimData}
          onDocumentGenerated={(doc) => {
            const docWithFlag = { ...doc, showToPatient: doc.showToPatient ?? true };
            saveClientDocument(docWithFlag);
            setDocuments((prev) => [docWithFlag, ...prev.filter((d) => d.id !== doc.id)]);
          }}
        />
      )}

      {/* Create / Edit Template Drawer */}
      {showAddTemplateDrawer && (
        <AddDocumentTemplateDrawer
          isOpen={showAddTemplateDrawer}
          initialTemplate={templateToEdit}
          onClose={() => {
            setShowAddTemplateDrawer(false);
            setTemplateToEdit(null);
          }}
          onTemplateCreated={(newTpl) => {
            setAvailableTemplates(getStoredDocumentTemplates());
            setTemplateToEdit(null);
            toast.success(
              templateToEdit
                ? `Template "${newTpl.name}" updated successfully!`
                : `Template "${newTpl.name}" created and added to templates!`
            );
          }}
        />
      )}
      {/* Share Document Drawer (PDF / Word only, client pre-selected) */}
      {shareDoc && (
        <ShareDocumentDrawer
          isOpen={Boolean(shareDoc)}
          onClose={() => setShareDoc(null)}
          documentTitle={shareDoc.name}
          client={client}
          hideLinkOption={true}
        />
      )}
    </div>
  );
}

