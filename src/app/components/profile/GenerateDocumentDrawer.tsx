import { claimPlaceholder } from "../../../lib/claimDocFields";
import React, { useState, useEffect } from "react";
import {
  Search, Plus, FileText, CheckCircle2, ArrowRight, ShieldCheck, Printer,
  Loader2, User, Building, Mail, Phone, MapPin, Download, ChevronDown, Check,
  Sparkles, FileCode, RefreshCw, FileSpreadsheet, Share2, Database, Mic, Info
} from "lucide-react";
import { toast } from "sonner";
import {
  DocumentTemplate,
  getStoredDocumentTemplates,
  DOCUMENT_TEMPLATES_EVENT,
  extractTemplateFields,
} from "../../../lib/documentTemplatesStore";
import {
  StoredClientDocument,
  saveClientDocument,
  getStoredClientDocuments,
} from "../../../lib/clientDocumentsStore";
import {
  linkDocumentToAbha,
  getAbdmLinkSimMode,
  setAbdmLinkSimMode,
  type AbdmLinkSimMode,
} from "../../../lib/abdm/m2Linking";
import { useAbdm } from "../../../lib/abdm/useAbdm";
import { abdm } from "../../../lib/abdm";
import { DEFAULT_ENTITY_PROCESSES } from "../../../lib/useProcessStore";
import { appointmentService } from "../../../lib/appointmentService";
import { loadClientSubmissions, ClientFormSubmission } from "../../../data/submissionsStore";
import { getScribeSessions, ScribeSession } from "../../../lib/scribeSessionStore";
import { generateClientPdf } from "../../../lib/pdfGenerator";
import { generatePopulatedDocx } from "../../../lib/docxProcessor";
import { renderAsync as renderDocxAsync } from "docx-preview";
import AddDocumentTemplateDrawer from "./AddDocumentTemplateDrawer";
import ShareDocumentDrawer from "./ShareDocumentDrawer";
import DrawerShell from "../ui/DrawerShell";
import { fmtMoney } from "../../../lib/regionMoney";

export interface GenerateDocumentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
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
  initialTemplate?: DocumentTemplate | null;
  onDocumentGenerated?: (doc: StoredClientDocument) => void;
  entityType?: "client" | "process" | "appointment" | "invoice" | "claim";
  entityId?: string;
  appointmentId?: string | number;
  invoiceData?: any;
  claimData?: any;
  previewDoc?: StoredClientDocument | null;
  isReadOnly?: boolean;
  isExternalReadOnly?: boolean;
  onToggleStatus?: (docId: string) => void;
}

// Helper to resolve placeholders against client, system, or invoice data
export function resolvePlaceholderValue(
  rawKey: string,
  clientObj: any,
  sourceValues: Record<string, string> = {},
  tpl: DocumentTemplate | null = null,
  invoiceData?: any,
  claimData?: any
): string {
  if (claimData && !(sourceValues[rawKey])) {
    const cv = claimPlaceholder(claimData, rawKey);
    if (cv) return cv;
  }
  if (sourceValues[rawKey] !== undefined && sourceValues[rawKey] !== "") {
    return sourceValues[rawKey];
  }
  const rawKeyLower = rawKey.toLowerCase().trim();
  if (sourceValues[rawKeyLower] !== undefined && sourceValues[rawKeyLower] !== "") {
    return sourceValues[rawKeyLower];
  }

  if (tpl?.fieldMappings) {
    const mapping = tpl.fieldMappings.find(
      (m) =>
        m.templateField.toLowerCase().trim() === rawKeyLower ||
        m.mappedFieldKey.toLowerCase().trim() === rawKeyLower
    );
    if (mapping) {
      const mappedVal = sourceValues[mapping.mappedFieldKey] || (clientObj as any)[mapping.mappedFieldKey];
      if (mappedVal) return String(mappedVal);
    }
  }

  if (clientObj[rawKey] !== undefined && clientObj[rawKey] !== null) {
    return String(clientObj[rawKey]);
  }
  if (clientObj[rawKeyLower] !== undefined && clientObj[rawKeyLower] !== null) {
    return String(clientObj[rawKeyLower]);
  }

  const cleaned = rawKeyLower.replace(/[^a-z0-9]/g, "");
  const todayFormatted = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  if (
    cleaned === "name" ||
    cleaned === "fullname" ||
    cleaned === "clientname" ||
    cleaned === "patientname" ||
    cleaned === "customername" ||
    cleaned === "patient" ||
    cleaned === "client"
  ) {
    return clientObj.name || "Sarah Johnson";
  }

  if (
    cleaned === "id" ||
    cleaned === "clientid" ||
    cleaned === "patientid" ||
    cleaned === "pcompanyid" ||
    cleaned === "companyid" ||
    cleaned === "pid" ||
    cleaned === "regno" ||
    cleaned === "registrationnumber" ||
    cleaned === "recordid"
  ) {
    return clientObj.id || "CL-001";
  }

  if (invoiceData) {
    if (cleaned === "invoicenumber" || cleaned === "invoiceno" || cleaned === "invoiceid") {
      return invoiceData.id || "INV-001";
    }
    if (cleaned === "duedate") {
      return invoiceData.dueDate || todayFormatted;
    }
    if (cleaned === "subtotal") {
      return `${fmtMoney(Number(invoiceData.subtotal ?? (invoiceData.total ? invoiceData.total * 0.9 : 0)))}`;
    }
    if (cleaned === "taxamount" || cleaned === "tax") {
      return `${fmtMoney(Number(invoiceData.tax ?? (invoiceData.total ? invoiceData.total * 0.1 : 0)))}`;
    }
    if (cleaned === "totalamount" || cleaned === "total" || cleaned === "amountpaid") {
      return `${fmtMoney(Number(invoiceData.total ?? 0))}`;
    }
    if (cleaned === "paymentstatus" || cleaned === "status") {
      return String(invoiceData.status || "DRAFT").toUpperCase();
    }
    if (cleaned === "lineitemssummary" || cleaned === "items" || cleaned === "services") {
      return (invoiceData.lineItems || [])
        .map(
          (li: any, i: number) =>
            `${i + 1}. ${li.description || li.product_name || "Item"} - Qty: ${li.quantity || 1} x ${fmtMoney(Number(
              li.unit_price || li.rate || 0
            ))} = ${fmtMoney(Number(
              li.total || (li.quantity || 1) * (li.unit_price || li.rate || 0)
            ))}`
        )
        .join("\n") || "1. Consultation / Service - $80.00";
    }
  }

  if (
    cleaned.includes("voucher") ||
    cleaned.includes("documentnumber") ||
    cleaned.includes("docnumber") ||
    cleaned.includes("invoicenumber") ||
    cleaned.includes("voucherno") ||
    cleaned.includes("docno") ||
    cleaned.includes("invoiceno") ||
    cleaned.includes("receiptno")
  ) {
    if (invoiceData?.id) return invoiceData.id;
    const numericId = String(clientObj.id || "001").replace(/[^0-9]/g, "").padStart(3, "0") || "001";
    return `VCH-${new Date().getFullYear()}-${numericId}`;
  }

  if (cleaned === "age" || cleaned === "patientage" || cleaned === "clientage") {
    return clientObj.age || (clientObj as any).age || "32";
  }

  if (cleaned === "gender" || cleaned === "sex" || cleaned === "patientgender" || cleaned === "clientgender") {
    return clientObj.gender || (clientObj as any).gender || "Female";
  }

  if (
    cleaned.includes("date") ||
    cleaned.includes("bill") ||
    cleaned === "today" ||
    cleaned === "now" ||
    cleaned === "issueddate" ||
    cleaned === "createdat" ||
    cleaned === "submissiondate"
  ) {
    return todayFormatted;
  }

  if (
    cleaned.includes("address") ||
    cleaned.includes("location") ||
    cleaned.includes("city") ||
    cleaned.includes("delivery") ||
    cleaned === "companyrequisitedeliveryaddresstext"
  ) {
    return clientObj.location || clientObj.address || "New York, NY";
  }

  if (cleaned.includes("email") || cleaned === "mail") {
    return clientObj.email || "sarah.j@email.com";
  }

  if (cleaned.includes("phone") || cleaned.includes("mobile") || cleaned.includes("contact") || cleaned.includes("tel")) {
    return clientObj.phone || "5551234567";
  }

  if (cleaned.includes("company") || cleaned.includes("organization") || cleaned.includes("org")) {
    return clientObj.companyName || "TechCorp Inc.";
  }

  if (cleaned.includes("position") || cleaned.includes("title") || cleaned.includes("designation") || cleaned.includes("role")) {
    return clientObj.jobPosition || "Client Representative";
  }

  if (
    cleaned.includes("responsible") ||
    cleaned.includes("doctor") ||
    cleaned.includes("physician") ||
    cleaned.includes("specialist") ||
    cleaned.includes("provider") ||
    cleaned.includes("staff")
  ) {
    return clientObj.responsible || "John Smith";
  }

  if (cleaned.includes("status")) {
    return clientObj.status || "Active";
  }

  if (cleaned.includes("signature") || cleaned.includes("consent")) {
    return clientObj.name || "Sarah Johnson";
  }

  if (cleaned.includes("allerg")) {
    return "None Reported";
  }

  if (
    cleaned.includes("diagno") ||
    cleaned.includes("complaint") ||
    cleaned.includes("medical") ||
    cleaned.includes("history") ||
    cleaned.includes("notes")
  ) {
    return "Regular Consultation";
  }

  if (cleaned.includes("emergency")) {
    return clientObj.phone || "—";
  }

  return "";
}

// Helper to reliably resolve a template for a stored document
export function resolveTemplateForDoc(
  doc: StoredClientDocument | null | undefined,
  allTemplates: DocumentTemplate[]
): DocumentTemplate | null {
  if (!doc) return null;

  // 1. By explicit templateId
  if (doc.templateId) {
    const byId = allTemplates.find((t) => t.id === doc.templateId);
    if (byId) return byId;
  }

  // 2. By notes mentioning template: e.g. Generated from template: "Prescription & Medication Order"
  if (doc.notes) {
    const byNote = allTemplates.find((t) =>
      doc.notes?.toLowerCase().includes(t.name.toLowerCase())
    );
    if (byNote) return byNote;
  }

  // 3. By document name keywords
  const docLower = doc.name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (docLower.includes("prescription") || docLower.includes("medication")) {
    const rx = allTemplates.find((t) => t.id === "tpl-rx-1" || t.name.toLowerCase().includes("prescription"));
    if (rx) return rx;
  }
  if (docLower.includes("kyc") || docLower.includes("identity")) {
    const kyc = allTemplates.find((t) => t.id === "tpl-1" || t.name.toLowerCase().includes("kyc"));
    if (kyc) return kyc;
  }
  if (docLower.includes("agreement") || docLower.includes("contract") || docLower.includes("service")) {
    const agr = allTemplates.find((t) => t.id === "tpl-2" || t.name.toLowerCase().includes("contract"));
    if (agr) return agr;
  }
  if (docLower.includes("intake") || docLower.includes("medicalform")) {
    const intake = allTemplates.find((t) => t.id === "tpl-3" || t.name.toLowerCase().includes("intake"));
    if (intake) return intake;
  }
  if (docLower.includes("invoice") || docLower.includes("billing")) {
    const inv = allTemplates.find((t) => t.id === "tpl-inv-1" || t.name.toLowerCase().includes("invoice"));
    if (inv) return inv;
  }
  if (docLower.includes("session") || docLower.includes("notes")) {
    const sn = allTemplates.find((t) => t.id === "tpl-sn-1" || t.name.toLowerCase().includes("session"));
    if (sn) return sn;
  }

  // 4. Any name match
  for (const t of allTemplates) {
    const cleanTpl = t.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (docLower.includes(cleanTpl) || cleanTpl.includes(docLower)) {
      return t;
    }
  }

  // 5. Fallback synthetic template
  return {
    id: doc.templateId || "tpl-view",
    name: doc.name.replace(/\.[^/.]+$/, "").replace(/_/g, " "),
    category: doc.category || "General",
    fileName: doc.name,
    templateText: doc.generatedContent || doc.name,
    extractedFields: doc.fieldValues
      ? Object.keys(doc.fieldValues)
      : extractTemplateFields(doc.generatedContent || ""),
    fieldMappings: [],
    createdAt: doc.uploadedDate,
    createdBy: doc.uploadedBy,
    rawDocxBase64: doc.rawDocxBase64,
  };
}

// Helper to initialize filled field values for a stored document
export function getInitialFieldValuesForDoc(
  doc: StoredClientDocument,
  tpl: DocumentTemplate | null,
  clientObj: any,
  invoiceData?: any,
  claimData?: any
): Record<string, string> {
  const result: Record<string, string> = {};

  // 1. If doc has stored fieldValues, populate from them
  if (doc.fieldValues && Object.keys(doc.fieldValues).length > 0) {
    Object.assign(result, doc.fieldValues);
  }

  // 2. Parse lines from generatedContent if any
  if (doc.generatedContent) {
    const lines = doc.generatedContent.split("\n");
    for (const line of lines) {
      const colonIdx = line.indexOf(":");
      if (colonIdx > 0 && colonIdx < 40) {
        const rawLabel = line.slice(0, colonIdx).trim().toLowerCase().replace(/[^a-z0-9]/g, "_");
        const val = line.slice(colonIdx + 1).trim();
        if (rawLabel.includes("patient_name") || rawLabel.includes("client_name") || rawLabel === "name") {
          result["client_name"] = val;
          result["name"] = val;
        } else if (rawLabel.includes("age") || rawLabel.includes("birth")) {
          result["age"] = val;
        } else if (
          rawLabel.includes("date_issued") ||
          rawLabel.includes("issued") ||
          (rawLabel.includes("date") && !rawLabel.includes("due") && !rawLabel.includes("follow"))
        ) {
          result["current_date"] = val;
          result["date"] = val;
        } else if (
          rawLabel.includes("physician") ||
          rawLabel.includes("attending") ||
          rawLabel.includes("doctor") ||
          rawLabel.includes("responsible")
        ) {
          result["responsible"] = val;
        } else if (rawLabel.includes("diagnosis")) {
          result["diagnosis"] = val;
        } else if (rawLabel.includes("complaint")) {
          result["chief_complaint"] = val;
        } else if (rawLabel.includes("medication")) {
          result["medications"] = val;
        } else if (rawLabel.includes("advice") || rawLabel.includes("instruction")) {
          result["advice"] = val;
        } else if (rawLabel.includes("follow_up") || rawLabel.includes("followup")) {
          result["follow_up_date"] = val;
        } else if (rawLabel.includes("location") || rawLabel.includes("address")) {
          result["location"] = val;
        } else if (rawLabel.includes("email")) {
          result["email"] = val;
        } else if (rawLabel.includes("phone")) {
          result["phone"] = val;
        } else if (rawLabel.includes("company")) {
          result["company_name"] = val;
        }
      }
    }
  }

  // 3. For any template placeholders still empty, resolve them
  const placeholders = Array.from(
    new Set([
      ...(tpl?.extractedFields || []),
      ...extractTemplateFields(tpl?.templateText || ""),
    ])
  ).filter(Boolean);

  placeholders.forEach((f) => {
    if (result[f] === undefined) {
      result[f] = resolvePlaceholderValue(f, clientObj, result, tpl, invoiceData, claimData);
    }
  });

  return result;
}

export default function GenerateDocumentDrawer({
  isOpen,
  onClose,
  client,
  initialTemplate = null,
  onDocumentGenerated,
  entityType,
  entityId,
  appointmentId,
  invoiceData,
  claimData,
  previewDoc = null,
  isReadOnly = false,
  isExternalReadOnly = false,
  onToggleStatus,
}: GenerateDocumentDrawerProps) {
  const [templates, setTemplates] = useState<DocumentTemplate[]>(getStoredDocumentTemplates);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(() => {
    if (initialTemplate) return initialTemplate;
    if (previewDoc) {
      return resolveTemplateForDoc(previewDoc, getStoredDocumentTemplates());
    }
    return null;
  });

  // Source selection state ("current" | "webform_{id}" | "transcript_{id}")
  const [selectedSourceId, setSelectedSourceId] = useState<string>("current");
  const [selectedSourceType, setSelectedSourceType] = useState<"current" | "webform" | "transcript">("current");
  const [sourceTypeDropdownOpen, setSourceTypeDropdownOpen] = useState(false);
  const [recordDropdownOpen, setRecordDropdownOpen] = useState(false);

  // Loading state when generating document
  const [isGeneratingDoc, setIsGeneratingDoc] = useState(false);
  const [devAbhaSimMode, setDevAbhaSimMode] = useState<AbdmLinkSimMode>(() => getAbdmLinkSimMode());
  const abdmState = useAbdm();
  const [linkedAbhaAddr, setLinkedAbhaAddr] = useState("");
  useEffect(() => {
    if (!abdmState.on || !client?.id) {
      setLinkedAbhaAddr("");
      return;
    }
    abdm.listLinks(abdmState.orgId).then((links) => {
      const found = links.find((l) => String(l.patientId) === String(client.id));
      setLinkedAbhaAddr(found?.preferredAddress || found?.addresses?.[0] || "");
    }).catch(() => { });
  }, [abdmState.on, abdmState.orgId, client?.id]);
  const [isSaving, setIsSaving] = useState(false);

  // Field Values Map (key -> editable value)
  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() => {
    if (previewDoc) {
      const tpl = resolveTemplateForDoc(previewDoc, getStoredDocumentTemplates());
      return getInitialFieldValuesForDoc(previewDoc, tpl, client, invoiceData, claimData);
    }
    return {};
  });

  // Download Dropdown State
  const [downloadDropdownOpen, setDownloadDropdownOpen] = useState(false);
  const [showAddTemplateDrawer, setShowAddTemplateDrawer] = useState(false);
  const [shareDrawerOpen, setShareDrawerOpen] = useState(false);

  // WebForm submissions for dropdown
  const allSubmissions = loadClientSubmissions();
  const clientSubmissions = allSubmissions.filter(
    (s) =>
      s.clientId === client.id ||
      s.fields["Full Name"]?.toLowerCase() === client.name.toLowerCase() ||
      s.fields["Email"]?.toLowerCase() === client.email.toLowerCase()
  );
  const webformSources = clientSubmissions.length > 0 ? clientSubmissions : allSubmissions.slice(0, 4);

  // Scribe sessions for dropdown
  const allScribeSessions = getScribeSessions();
  const clientScribeSessions = allScribeSessions.filter(
    (s) =>
      s.clientName.toLowerCase().includes(client.name.toLowerCase()) ||
      client.name.toLowerCase().includes(s.clientName.toLowerCase().split(" ")[0])
  );
  const transcriptSources = clientScribeSessions.length > 0 ? clientScribeSessions : allScribeSessions.slice(0, 4);

  const docxContainerRef = React.useRef<HTMLDivElement>(null);
  const previewOuterRef = React.useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState<number>(0.65);

  // Dynamically compute preview scaling so A4 Word documents fit 100% inside container without any edge clipping
  useEffect(() => {
    if (!previewOuterRef.current) return;
    const updateScale = () => {
      if (previewOuterRef.current) {
        const containerWidth = previewOuterRef.current.clientWidth;
        if (containerWidth > 0) {
          // Standard A4 width in docx-preview is 816px. Leave 48px padding
          const targetWidth = Math.max(280, containerWidth - 48);
          const calculatedScale = Math.min(1, Math.max(0.4, Number((targetWidth / 816).toFixed(2))));
          setPreviewScale(calculatedScale);
        }
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(previewOuterRef.current);
    window.addEventListener("resize", updateScale);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScale);
    };
  }, [selectedTemplate?.id, isOpen]);

  // Listen to template store updates
  useEffect(() => {
    const handleUpdate = () => setTemplates(getStoredDocumentTemplates());
    window.addEventListener(DOCUMENT_TEMPLATES_EVENT, handleUpdate);
    return () => window.removeEventListener(DOCUMENT_TEMPLATES_EVENT, handleUpdate);
  }, []);

  const [isDocxRendered, setIsDocxRendered] = useState(false);
  const createdDocIdRef = React.useRef<string | null>(previewDoc ? previewDoc.id : null);

  // Render authentic docx with 100% fidelity (backgrounds, logos, colors, tables) via docx-preview
  useEffect(() => {
    let isMounted = true;
    if (isGeneratingDoc) return;

    const renderDocx = async () => {
      if (selectedTemplate?.rawDocxBase64 && docxContainerRef.current) {
        try {
          docxContainerRef.current.innerHTML = "";
          const populatedBlob = await generatePopulatedDocx(
            selectedTemplate.rawDocxBase64,
            fieldValues,
            selectedTemplate.fieldMappings
          );
          if (!isMounted || !docxContainerRef.current) return;
          await renderDocxAsync(populatedBlob, docxContainerRef.current, undefined, {
            className: "docx-doc-viewer",
            inWrapper: true,
            ignoreWidth: false,
            ignoreHeight: false,
            ignoreFonts: false,
            breakPages: true,
            renderHeaders: true,
            renderFooters: true,
            renderFootnotes: true,
            renderEndnotes: true,
          });
          if (isMounted) setIsDocxRendered(true);
        } catch (err) {
          console.error("docx-preview rendering error:", err);
          if (isMounted) setIsDocxRendered(false);
        }
      } else {
        if (isMounted) setIsDocxRendered(false);
      }
    };

    renderDocx();
    return () => {
      isMounted = false;
    };
  }, [selectedTemplate?.id, selectedTemplate?.rawDocxBase64, fieldValues, isGeneratingDoc]);



  // Helper to compute field values for a specific source ID
  const getSourceFieldValues = (sourceId: string, tpl: DocumentTemplate | null): Record<string, string> => {
    const dateStr = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

    const defaultValues: Record<string, string> = {
      client_name: client.name || "Sarah Johnson",
      name: client.name || "Sarah Johnson",
      email: client.email || "sarah.j@email.com",
      phone: client.phone || "5551234567",
      company_name: client.companyName || "TechCorp Inc.",
      companyName: client.companyName || "TechCorp Inc.",
      job_position: client.jobPosition || "Client Representative",
      jobPosition: client.jobPosition || "Client Representative",
      location: client.location || "New York, NY",
      responsible: client.responsible || "John Smith",
      status: client.status || "Active",
      date: dateStr,
      current_date: dateStr,
      consent_signature: client.name || "Sarah Johnson",
      allergies: "None Reported",
      medical_notes: "Regular Consultation",
      emergency_contact: client.phone || "5551234567",
      tax_id: "TAX-998823",
      payment_terms: "Net 30 Days",
      service_name: "Healthcare Consultation",
      price: "$150.00",
      tax_rate: "5%",
      age: (client as any).age || "32",
      gender: (client as any).gender || "Female",
      id: client.id || "CL-001",
      document_number: `VCH-${new Date().getFullYear()}-${String(client.id || "001").replace(/[^0-9]/g, "").padStart(3, "0") || "001"}`,
    };

    if (sourceId.startsWith("webform_")) {
      const subId = sourceId.replace("webform_", "");
      const sub = loadClientSubmissions().find((s) => s.id === subId);
      if (sub) {
        const wfValues: Record<string, string> = {
          ...defaultValues,
          client_name: sub.fields["Full Name"] || sub.fields["Name"] || client.name,
          name: sub.fields["Full Name"] || sub.fields["Name"] || client.name,
          email: sub.fields["Email"] || client.email,
          phone: sub.fields["Phone"] || sub.fields["Phone Number"] || client.phone,
          company_name: sub.fields["Company"] || sub.fields["Company Name"] || client.companyName || "",
          job_position: sub.fields["Job Title"] || sub.fields["Job Position"] || client.jobPosition || "",
          location: sub.fields["Location"] || sub.fields["Address"] || client.location || "",
          medical_notes: sub.fields["Medical History"] || sub.fields["Message"] || "WebForm submission response",
          allergies: sub.fields["Allergies"] || "None Reported",
        };
        Object.entries(sub.fields).forEach(([k, v]) => {
          const snakeKey = k.toLowerCase().replace(/[^a-z0-9]+/g, "_");
          wfValues[snakeKey] = v;
          wfValues[k] = v;
        });
        return wfValues;
      }
    }

    if (sourceId.startsWith("transcript_")) {
      const sessionId = sourceId.replace("transcript_", "");
      const session = getScribeSessions().find((s) => s.id === sessionId);
      if (session) {
        const medSummary = session.extractedData.medications && session.extractedData.medications.length > 0
          ? session.extractedData.medications.map((m) => `${m.name || m.drugName} ${m.dosage} (${m.frequency})`).join("; ")
          : "Take medicines as prescribed";

        return {
          ...defaultValues,
          client_name: session.clientName || client.name,
          name: session.clientName || client.name,
          responsible: session.doctorName || client.responsible || "Dr. Priya Sharma",
          doctor_name: session.doctorName || "Dr. Priya Sharma",
          chief_complaint: session.extractedData.chiefComplaint || "Visual impairment",
          diagnosis: session.extractedData.diagnosis || "Nuclear Cataract",
          icd10_code: session.extractedData.icd10Code || "H25.13",
          medications: medSummary,
          medical_notes: `Diagnosis: ${session.extractedData.diagnosis || "Nuclear Cataract"}. Chief complaint: "${session.extractedData.chiefComplaint || "Visual impairment"}". Prescribed: ${medSummary}.`,
          advice: session.extractedData.advice ? session.extractedData.advice.join(". ") : "Rest eyes and take medication as prescribed.",
          follow_up_date: session.extractedData.followUpDate || "14 days",
          investigations: session.extractedData.investigations ? session.extractedData.investigations.join(", ") : "Visual Acuity",
          vitals: session.extractedData.vitals
            ? `BP: ${session.extractedData.vitals.bloodPressure || '120/80'}, HR: ${session.extractedData.vitals.heartRate || '72 bpm'}`
            : "BP 120/80, HR 72 bpm",
        };
      }
    }

    return defaultValues;
  };

  const getSourceTypeFromId = (id: string): "current" | "webform" | "transcript" => {
    if (id.startsWith("webform_")) return "webform";
    if (id.startsWith("transcript_")) return "transcript";
    return "current";
  };

  // Handler for source record selection
  const handleSourceChange = (newSourceId: string) => {
    setSelectedSourceId(newSourceId);
    setSelectedSourceType(getSourceTypeFromId(newSourceId));
    const rawSourceVals = getSourceFieldValues(newSourceId, selectedTemplate);
    const resolvedVals: Record<string, string> = { ...rawSourceVals };

    const placeholders = Array.from(new Set([
      ...(selectedTemplate?.extractedFields || []),
      ...extractTemplateFields(selectedTemplate?.templateText || ""),
      ...(selectedTemplate?.fieldMappings || []).map((m) => m.templateField),
    ])).filter(Boolean);

    placeholders.forEach((field) => {
      resolvedVals[field] = resolvePlaceholderValue(field, client, rawSourceVals, selectedTemplate, invoiceData, claimData);
    });

    setFieldValues(resolvedVals);

    if (newSourceId === "current") {
      toast.info("Filled document fields from Client Profile Data");
    } else if (newSourceId.startsWith("webform_")) {
      const subId = newSourceId.replace("webform_", "");
      toast.success(`Filled document fields from WebForm Response #${subId}`);
    } else if (newSourceId.startsWith("transcript_")) {
      const sessionId = newSourceId.replace("transcript_", "");
      toast.success(`Filled document fields from AI Scribe Transcript #${sessionId}`);
    }
  };

  // Handler for source type category selection (Step 1)
  const handleSourceTypeChange = (newType: "current" | "webform" | "transcript") => {
    setSelectedSourceType(newType);
    if (newType === "current") {
      handleSourceChange("current");
    } else if (newType === "webform") {
      if (webformSources.length > 0) {
        handleSourceChange(`webform_${webformSources[0].id}`);
      } else {
        handleSourceChange("current");
      }
    } else if (newType === "transcript") {
      if (transcriptSources.length > 0) {
        handleSourceChange(`transcript_${transcriptSources[0].id}`);
      } else {
        handleSourceChange("current");
      }
    }
  };

  // Update selectedTemplate when previewDoc or initialTemplate prop changes
  useEffect(() => {
    if (previewDoc) {
      createdDocIdRef.current = previewDoc.id;
      const matchedTpl = resolveTemplateForDoc(previewDoc, templates);
      setSelectedTemplate(matchedTpl);
      const initialFields = getInitialFieldValuesForDoc(previewDoc, matchedTpl, client, invoiceData, claimData);
      setFieldValues(initialFields);
    } else if (initialTemplate) {
      handleSelectTemplate(initialTemplate);
    }
  }, [previewDoc?.id, initialTemplate?.id]);

  // When a template is selected, initialize filled field values, auto-create entry in table, and simulate loading state
  const handleSelectTemplate = (tpl: DocumentTemplate) => {
    setSelectedTemplate(tpl);
    setIsDocxRendered(false);
    setIsGeneratingDoc(true);

    const rawSourceVals = getSourceFieldValues(selectedSourceId, tpl);
    const resolvedVals: Record<string, string> = { ...rawSourceVals };

    const placeholders = Array.from(new Set([
      ...(tpl?.extractedFields || []),
      ...extractTemplateFields(tpl?.templateText || ""),
      ...(tpl?.fieldMappings || []).map((m) => m.templateField),
    ])).filter(Boolean);

    placeholders.forEach((field) => {
      resolvedVals[field] = resolvePlaceholderValue(field, client, rawSourceVals, tpl, invoiceData, claimData);
    });

    setFieldValues(resolvedVals);

    // AUTO-CREATE ENTRY IN TABLE IMMEDIATELY WHEN TEMPLATE IS CHOSEN & GENERATED
    if (!isReadOnly) {
      const docId = `doc-gen-${Date.now()}`;
      createdDocIdRef.current = docId;
      const dateStr = new Date().toISOString().replace("T", " ").substring(0, 16);
      const baseName =
        entityType === "invoice" && entityId
          ? `${entityId}_${tpl.name.replace(/\s+/g, "_")}`
          : `${client.name.replace(/\s+/g, "_")}_${tpl.name.replace(/\s+/g, "_")}`;

      let initialText = tpl.templateText || "";
      if (tpl.fieldMappings) {
        tpl.fieldMappings.forEach((m) => {
          const v = resolvedVals[m.templateField] ?? resolvedVals[m.mappedFieldKey] ?? "";
          const esc = m.templateField.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          initialText = initialText.replace(new RegExp(`\\{\\{\\s*${esc}\\s*\\}\\}`, "gi"), v);
          initialText = initialText.replace(new RegExp(`\\{\\s*${esc}\\s*\\}`, "gi"), v);
          initialText = initialText.replace(new RegExp(`\\[\\s*${esc}\\s*\\]`, "gi"), v);
          initialText = initialText.replace(new RegExp(`«\\s*${esc}\\s*»`, "gi"), v);
        });
      }
      Object.keys(resolvedVals).forEach((k) => {
        const v = resolvedVals[k] ?? "";
        const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        initialText = initialText.replace(new RegExp(`\\{\\{\\s*${esc}\\s*\\}\\}`, "gi"), v);
        initialText = initialText.replace(new RegExp(`\\{\\s*${esc}\\s*\\}`, "gi"), v);
        initialText = initialText.replace(new RegExp(`\\[\\s*${esc}\\s*\\]`, "gi"), v);
        initialText = initialText.replace(new RegExp(`«\\s*${esc}\\s*»`, "gi"), v);
      });

      const resolvedApptId =
        appointmentId ?? (entityType === "appointment" ? entityId : undefined);
      const appt = resolvedApptId
        ? appointmentService.getAppointmentById(resolvedApptId)
        : undefined;
      const abhaEval = linkDocumentToAbha({
        orgId: abdmState.orgId,
        documentId: docId,
        patientId: String(client.id),
        hasAppointment: Boolean(appt),
        appointmentId: appt ? String(appt.id) : undefined,
        appointmentDate: appt?.date,
        appointmentTime: appt?.time,
        appointmentProcessId: appt ? (appt.processId || DEFAULT_ENTITY_PROCESSES.appointment.id) : undefined,
        appointmentProcessName: (appt as any)?.processName,
        templateKey: `doc:${tpl.id}`,
        patientAbhaAddress: linkedAbhaAddr || (client as any).abhaAddress,
        patientMobile: client.phone,
        simMode: devAbhaSimMode,
      });

      const newDoc: StoredClientDocument = {
        id: docId,
        clientId: client.id,
        invoiceId: entityType === "invoice" ? entityId : undefined,
        appointmentId: appt ? String(appt.id) : undefined,
        entityId,
        entityType,
        name: `${baseName}.pdf`,
        category: tpl.category || (entityType === "invoice" ? "Invoices" : "General"),
        valueBy: entityType === "invoice" ? "Invoice Record Data" : "Client Profile Data",
        fileType: "pdf",
        fileSize: "1.4 MB",
        uploadedDate: dateStr,
        uploadedBy: client.responsible || "System Admin",
        status: "Verified",
        notes: `Generated from template: "${tpl.name}"`,
        templateId: tpl.id,
        generatedContent: initialText,
        fieldValues: resolvedVals,
        rawDocxBase64: tpl.rawDocxBase64,
        abdmEligible: abhaEval.abdmEligible,
        abdmIneligibleReason: abhaEval.abdmIneligibleReason,
        abdmRecordType: abhaEval.abdmRecordType,
        abdmLinkStatus: abhaEval.abdmLinkStatus,
        abdmLinkError: abhaEval.abdmLinkError,
        abdmVisitId: abhaEval.abdmVisitId,
        abdmVisitName: abhaEval.abdmVisitName,
        abdmRecordUpdate: abhaEval.abdmRecordUpdate,
      };

      saveClientDocument(newDoc);
      if (onDocumentGenerated) {
        onDocumentGenerated(newDoc);
      }
      toast.success(`Document entry created in table from "${tpl.name}"!`);
    }

    // Simulate 750ms "Generating document..." loader animation
    setTimeout(() => {
      setIsGeneratingDoc(false);
    }, 750);
  };

  // Compute live rendered text based on current fieldValues
  const getRenderedText = (): string => {
    if (isReadOnly && previewDoc?.generatedContent) {
      if (!previewDoc.fieldValues || Object.keys(previewDoc.fieldValues).length === 0) {
        return previewDoc.generatedContent;
      }
    }
    if (!selectedTemplate) return "";
    let text = selectedTemplate.templateText || "";

    // 1. Replace mapped fields
    if (selectedTemplate.fieldMappings) {
      selectedTemplate.fieldMappings.forEach((m) => {
        const val =
          fieldValues[m.templateField] !== undefined
            ? fieldValues[m.templateField]
            : fieldValues[m.mappedFieldKey] !== undefined
              ? fieldValues[m.mappedFieldKey]
              : "";
        const escaped = m.templateField.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        text = text.replace(new RegExp(`\\{\\{\\s*${escaped}\\s*\\}\\}`, "gi"), val);
        text = text.replace(new RegExp(`\\{\\s*${escaped}\\s*\\}`, "gi"), val);
        text = text.replace(new RegExp(`\\[\\s*${escaped}\\s*\\]`, "gi"), val);
        text = text.replace(new RegExp(`«\\s*${escaped}\\s*»`, "gi"), val);
      });
    }

    // 2. Replace all remaining fieldValues entries
    Object.keys(fieldValues).forEach((key) => {
      const val = fieldValues[key] !== undefined ? fieldValues[key] : "";
      const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      text = text.replace(new RegExp(`\\{\\{\\s*${escaped}\\s*\\}\\}`, "gi"), val);
      text = text.replace(new RegExp(`\\{\\s*${escaped}\\s*\\}`, "gi"), val);
      text = text.replace(new RegExp(`\\[\\s*${escaped}\\s*\\]`, "gi"), val);
      text = text.replace(new RegExp(`«\\s*${escaped}\\s*»`, "gi"), val);
    });

    // 3. Fallback: replace any remaining unfulfilled placeholders
    text = text.replace(/\{\{\s*([a-zA-Z0-9_\- ]+?)\s*\}\}/g, (match, p1) => {
      const trimmed = p1.trim();
      return fieldValues[trimmed] !== undefined ? fieldValues[trimmed] : "";
    });
    text = text.replace(/\{\s*([a-zA-Z0-9_\- ]+?)\s*\}/g, (match, p1) => {
      const trimmed = p1.trim();
      return fieldValues[trimmed] !== undefined ? fieldValues[trimmed] : "";
    });
    text = text.replace(/«\s*([a-zA-Z0-9_\- ]+?)\s*»/g, (match, p1) => {
      const trimmed = p1.trim();
      return fieldValues[trimmed] !== undefined ? fieldValues[trimmed] : "";
    });

    return text;
  };

  if (!isOpen) return null;

  const filteredTemplates = templates
    .filter((tpl) => {
      const effectiveType = entityType || "client";
      const cat = (tpl.category || "").toLowerCase();
      if (effectiveType === "invoice") {
        return cat === "invoices" || cat === "invoice" || tpl.entities?.includes("invoice");
      }
      if (effectiveType === "process") {
        if (cat === "invoices" || cat === "invoice") return false;
        return tpl.entities?.includes("process") ?? false;
      }
      if (effectiveType === "client") {
        if (cat === "invoices" || cat === "invoice") return false;
        if (tpl.entities && tpl.entities.length > 0) {
          return tpl.entities.includes("client");
        }
        return true;
      }
      if (effectiveType === "appointment") {
        if (cat === "invoices" || cat === "invoice") return false;
        return tpl.entities?.includes("appointment") ?? true;
      }
      return true;
    })
    .filter((tpl) =>
      tpl.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

  // Field change handler
  const handleFieldValueChange = (key: string, val: string) => {
    const nextVals = { ...fieldValues, [key]: val };
    setFieldValues(nextVals);

    // Keep the created document entry in store synchronized with live user edits
    if (createdDocIdRef.current && !isReadOnly && selectedTemplate) {
      const allStored = getStoredClientDocuments();
      const existing = allStored.find((d) => d.id === createdDocIdRef.current);
      if (existing) {
        const updated: StoredClientDocument = {
          ...existing,
          fieldValues: nextVals,
        };
        saveClientDocument(updated);
        if (onDocumentGenerated) onDocumentGenerated(updated);
      }
    }
  };

  // Helper to download document as Word (.docx)
  const downloadAsWordDoc = (docName: string, textContent: string) => {
    const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Document</title></head><body>";
    const footer = "</body></html>";
    const bodyContent = /<[a-z][\s\S]*>/i.test(textContent)
      ? textContent
      : `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;white-space:pre-wrap;">${textContent.replace(/\n/g, "<br/>")}</div>`;
    const html = header + bodyContent + footer;

    const blob = new Blob(['\ufeff', html], {
      type: 'application/msword'
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = docName.endsWith(".docx") ? docName : `${docName}.docx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Download PDF or DOCX
  const handleDownloadFormat = async (format: "pdf" | "docx") => {
    if (!selectedTemplate) return;
    setDownloadDropdownOpen(false);

    try {
      setIsSaving(true);
      const renderedText = getRenderedText();
      const baseName = `${client.name.replace(/\s+/g, "_")}_${selectedTemplate.name.replace(/\s+/g, "_")}`;

      const valueBySource =
        selectedSourceId === "current"
          ? "Client Profile Data"
          : selectedSourceId.startsWith("webform_")
            ? `WebForm Response #${selectedSourceId.replace("webform_", "")}`
            : selectedSourceId.startsWith("transcript_")
              ? `AI Scribe Transcript #${selectedSourceId.replace("transcript_", "")}`
              : "Client Profile Data";

      const docId = createdDocIdRef.current || `doc-${Date.now()}`;

      if (format === "pdf") {
        const pdfResult = await generateClientPdf(selectedTemplate, renderedText, client);
        const blobUrl = URL.createObjectURL(pdfResult.blob);

        const resolvedApptId =
          appointmentId ?? (entityType === "appointment" ? entityId : undefined);
        const appt = resolvedApptId
          ? appointmentService.getAppointmentById(resolvedApptId)
          : undefined;
        const abhaEval = linkDocumentToAbha({
          orgId: abdmState.orgId,
          documentId: docId,
          patientId: String(client.id),
          hasAppointment: Boolean(appt),
          appointmentId: appt ? String(appt.id) : undefined,
          appointmentDate: appt?.date,
          appointmentTime: appt?.time,
          appointmentProcessId: appt ? (appt.processId || DEFAULT_ENTITY_PROCESSES.appointment.id) : undefined,
          appointmentProcessName: (appt as any)?.processName,
          templateKey: `doc:${selectedTemplate.id}`,
          patientAbhaAddress: linkedAbhaAddr || (client as any).abhaAddress,
          patientMobile: client.phone,
          simMode: devAbhaSimMode,
        });

        const newDoc: StoredClientDocument = {
          id: docId,
          clientId: client.id,
          invoiceId: entityType === "invoice" ? entityId : undefined,
          appointmentId: appt ? String(appt.id) : undefined,
          entityId,
          entityType,
          name: `${baseName}.pdf`,
          category: selectedTemplate.category || (entityType === "invoice" ? "Invoices" : "General"),
          valueBy: valueBySource,
          fileType: "pdf",
          fileSize: `${(pdfResult.blob.size / (1024 * 1024)).toFixed(2)} MB`,
          uploadedDate: new Date().toISOString().replace("T", " ").substring(0, 16),
          uploadedBy: client.responsible || "Admin User",
          status: "Verified",
          notes: `Generated PDF from template: "${selectedTemplate.name}"`,
          templateId: selectedTemplate.id,
          generatedContent: renderedText,
          fieldValues,
          rawDocxBase64: selectedTemplate.rawDocxBase64,
          pdfBase64: pdfResult.base64,
          pdfBlobUrl: blobUrl,
          abdmEligible: abhaEval.abdmEligible,
          abdmIneligibleReason: abhaEval.abdmIneligibleReason,
          abdmRecordType: abhaEval.abdmRecordType,
          abdmLinkStatus: abhaEval.abdmLinkStatus,
          abdmLinkError: abhaEval.abdmLinkError,
          abdmVisitId: abhaEval.abdmVisitId,
          abdmVisitName: abhaEval.abdmVisitName,
          abdmRecordUpdate: abhaEval.abdmRecordUpdate,
        };

        saveClientDocument(newDoc);

        // Download browser trigger
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = `${baseName}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        toast.success(`Downloaded "${baseName}.pdf" & saved!`);
        if (onDocumentGenerated) onDocumentGenerated(newDoc);
      } else {
        // Download Word DOCX format
        if (selectedTemplate.rawDocxBase64) {
          // Process the authentic uploaded DOCX file and substitute tokens inside Word OpenXML
          const populatedDocxBlob = await generatePopulatedDocx(
            selectedTemplate.rawDocxBase64,
            fieldValues,
            selectedTemplate.fieldMappings
          );
          const blobUrl = URL.createObjectURL(populatedDocxBlob);
          const link = document.createElement("a");
          link.href = blobUrl;
          link.download = `${baseName}.docx`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(blobUrl);
        } else {
          // Fallback for canvas templates created without an uploaded docx
          downloadAsWordDoc(`${baseName}.docx`, renderedText);
        }

        const resolvedApptId =
          appointmentId ?? (entityType === "appointment" ? entityId : undefined);
        const appt = resolvedApptId
          ? appointmentService.getAppointmentById(resolvedApptId)
          : undefined;
        const abhaEval = linkDocumentToAbha({
          orgId: abdmState.orgId,
          documentId: docId,
          patientId: String(client.id),
          hasAppointment: Boolean(appt),
          appointmentId: appt ? String(appt.id) : undefined,
          appointmentDate: appt?.date,
          appointmentTime: appt?.time,
          appointmentProcessId: appt ? (appt.processId || DEFAULT_ENTITY_PROCESSES.appointment.id) : undefined,
          appointmentProcessName: (appt as any)?.processName,
          templateKey: `doc:${selectedTemplate.id}`,
          patientAbhaAddress: linkedAbhaAddr || (client as any).abhaAddress,
          patientMobile: client.phone,
          simMode: devAbhaSimMode,
        });

        const newDoc: StoredClientDocument = {
          id: docId,
          clientId: client.id,
          invoiceId: entityType === "invoice" ? entityId : undefined,
          appointmentId: appt ? String(appt.id) : undefined,
          entityId,
          entityType,
          name: `${baseName}.docx`,
          category: selectedTemplate.category || (entityType === "invoice" ? "Invoices" : "General"),
          valueBy: valueBySource,
          fileType: "doc",
          fileSize: "1.2 MB",
          uploadedDate: new Date().toISOString().replace("T", " ").substring(0, 16),
          uploadedBy: client.responsible || "Admin User",
          status: "Verified",
          notes: `Generated Word doc from template: "${selectedTemplate.name}"`,
          templateId: selectedTemplate.id,
          generatedContent: renderedText,
          fieldValues,
          rawDocxBase64: selectedTemplate.rawDocxBase64,
          abdmEligible: abhaEval.abdmEligible,
          abdmIneligibleReason: abhaEval.abdmIneligibleReason,
          abdmRecordType: abhaEval.abdmRecordType,
          abdmLinkStatus: abhaEval.abdmLinkStatus,
          abdmLinkError: abhaEval.abdmLinkError,
          abdmVisitId: abhaEval.abdmVisitId,
          abdmVisitName: abhaEval.abdmVisitName,
          abdmRecordUpdate: abhaEval.abdmRecordUpdate,
        };

        saveClientDocument(newDoc);
        toast.success(`Downloaded "${baseName}.docx" & saved!`);
        if (onDocumentGenerated) onDocumentGenerated(newDoc);
      }
    } catch (err) {
      console.error("Document download failed:", err);
      toast.error("Failed to generate document file.");
    } finally {
      setIsSaving(false);
    }
  };

  // Print Document with 1:1 layout fidelity (logos, positions, backgrounds, tables)
  const handlePrintDocument = () => {
    if (!selectedTemplate) return;
    try {
      // 1. If docx-preview is rendered, print the authentic Word canvas directly
      const docxContainer = docxContainerRef.current;
      if (docxContainer && isDocxRendered && selectedTemplate.rawDocxBase64 && docxContainer.innerHTML.trim().length > 0) {
        const printWindow = window.open("", "_blank");
        if (printWindow) {
          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>${selectedTemplate.name}</title>
                <style>
                  @page { size: auto; margin: 10mm; }
                  body { margin: 0; background: #fff; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                  .docx-doc-viewer { width: 100% !important; margin: 0 auto !important; }
                  section.docx { box-shadow: none !important; margin: 0 auto !important; border: none !important; }
                </style>
              </head>
              <body>
                ${docxContainer.innerHTML}
              </body>
            </html>
          `);
          printWindow.document.close();
          printWindow.focus();
          setTimeout(() => {
            printWindow.print();
            printWindow.close();
          }, 400);
          toast.info("Opened print dialog for Word document");
          return;
        }
      }

      // 2. High-fidelity print for styled HTML / table templates
      const renderedText = getRenderedText();
      const isHtml = /<[a-z][\s\S]*>/i.test(renderedText);
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>${selectedTemplate.name}</title>
              <style>
                @page { size: A4; margin: 15mm; }
                body { font-family: Calibri, Arial, -apple-system, sans-serif; color: #111; margin: 0; padding: 20px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                table { width: 100%; border-collapse: collapse; margin: 14px 0; }
                th, td { border: 1px solid #000; padding: 6px 10px; font-size: 13px; text-align: left; }
                th { background: #f2f2f2; font-weight: bold; }
                h1 { font-size: 22px; color: #2E75B6; margin-bottom: 8px; font-weight: bold; }
                h2 { font-size: 16px; color: #2E75B6; margin-top: 14px; font-weight: bold; }
                p { font-size: 13px; line-height: 1.5; margin: 6px 0; }
                hr { border: 0; border-top: 1px solid #ccc; margin: 14px 0; }
              </style>
            </head>
            <body>
              ${isHtml ? renderedText : `<div style="white-space:pre-wrap;">${renderedText}</div>`}
            </body>
          </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
          printWindow.print();
          printWindow.close();
        }, 400);
        toast.info("Opened print dialog");
      }
    } catch (err) {
      console.error("Print error:", err);
      toast.error("Failed to prepare printable view.");
    }
  };

  // Extract unique placeholders present in the selected template and populated fieldValues
  const activePlaceholders = selectedTemplate
    ? Array.from(new Set([
      ...(selectedTemplate.extractedFields || []),
      ...extractTemplateFields(selectedTemplate.templateText || ""),
      ...(selectedTemplate.fieldMappings || []).map((m) => m.templateField),
      ...(fieldValues ? Object.keys(fieldValues) : []),
    ])).filter(Boolean)
    : [];

  const getSelectedSourceInfo = () => {
    if (selectedSourceId === "current") {
      return {
        title: "Current Profile Data (Default)",
        subtitle: "Pre-filled with system profile fields",
        badge: "PROFILE DATA",
        icon: <User className="w-3.5 h-3.5 text-fg-secondary" />,
        bgColor: "bg-surface-muted",
      };
    }
    if (selectedSourceId.startsWith("webform_")) {
      const subId = selectedSourceId.replace("webform_", "");
      const sub = loadClientSubmissions().find((s) => s.id === subId);
      return {
        title: `WebForm Response #${subId}`,
        subtitle: sub ? `Form #${sub.formId} • Submitted ${sub.submittedAt}` : "WebForm submission response",
        badge: "WEBFORM RESPONSE",
        icon: <FileText className="w-3.5 h-3.5 text-fg-secondary" />,
        bgColor: "bg-surface-muted",
      };
    }
    if (selectedSourceId.startsWith("transcript_")) {
      const sessionId = selectedSourceId.replace("transcript_", "");
      const session = getScribeSessions().find((s) => s.id === sessionId);
      return {
        title: `Transcript #${sessionId}`,
        subtitle: session ? `${session.extractedData.diagnosis || "Clinical Note"} • ${session.createdAt}` : "AI Scribe extraction",
        badge: "AI TRANSCRIPT",
        icon: <Mic className="w-3.5 h-3.5 text-fg-secondary" />,
        bgColor: "bg-surface-muted",
      };
    }
    return {
      title: "Current Profile Data (Default)",
      subtitle: "Pre-filled with system profile fields",
      badge: "PROFILE DATA",
      icon: <User className="w-3.5 h-3.5 text-fg-secondary" />,
      bgColor: "bg-surface-muted",
    };
  };

  const selectedSourceInfo = getSelectedSourceInfo();

  return (
    <>
      <DrawerShell
        isOpen={isOpen}
        onClose={onClose}
        title="Generate Document from Template"
        subtitle={
          isReadOnly
            ? "Preview generated document, view field values, print or download as PDF / DOCX"
            : selectedTemplate
              ? "Preview generated document, edit field values, print or download as PDF / DOCX"
              : "Select a document template to populate with client data"
        }
        icon={<FileText className="w-5 h-5 text-fg-secondary" />}
        width={selectedTemplate ? "max-w-[94vw] lg:max-w-6xl" : "max-w-3xl"}
        zIndex={650}
        footer={
          selectedTemplate ? (
            <div className="flex items-center justify-between w-full">
              {isReadOnly && onToggleStatus && previewDoc ? (
                <button
                  type="button"
                  onClick={() => onToggleStatus(previewDoc.id)}
                  className="px-3 py-1.5 border border-line-strong rounded-xl text-xs font-bold text-fg-secondary bg-surface hover:bg-surface-muted transition-colors cursor-pointer"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Status: {previewDoc.status} (Click to toggle)
                </button>
              ) : import.meta.env.DEV ? (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-fg-muted">
                    ABHA Sim <span className="font-mono">(&lt;/dev&gt;)</span>:
                  </span>
                  <select
                    aria-label="ABHA simulation mode"
                    value={devAbhaSimMode}
                    onChange={(e) => {
                      const next = e.target.value as AbdmLinkSimMode;
                      setAbdmLinkSimMode(next);
                      setDevAbhaSimMode(next);
                    }}
                    className="h-8 px-2 rounded-lg border border-dashed border-line bg-surface-subtle/50 text-xs font-medium text-fg focus:outline-none"
                  >
                    <option value="success">Link success</option>
                    <option value="failure">Failure</option>
                    <option value="no_confirmation">No confirmation (Waiting)</option>
                  </select>
                </div>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-3">
                {isExternalReadOnly ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Close
                  </button>
                ) : (
                  <>
                    {/* Print Button */}
                    <button
                      type="button"
                      onClick={handlePrintDocument}
                      className="flex items-center gap-1.5 px-3.5 py-2 border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-2xs"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                      disabled={isSaving}
                    >
                      <Printer className="w-4 h-4 text-fg-tertiary" />
                      <span>Print Document</span>
                    </button>

                    {/* Share Button */}
                    <button
                      type="button"
                      onClick={() => setShareDrawerOpen(true)}
                      className="flex items-center gap-1.5 px-3.5 py-2 border border-line bg-surface hover:bg-surface-subtle text-fg-secondary text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-2xs"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                      disabled={isSaving}
                    >
                      <Share2 className="w-4 h-4 text-primary-fg-600" />
                      <span>Share</span>
                    </button>

                    {/* Download Dropdown (Download as PDF or DOCX) */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setDownloadDropdownOpen((v) => !v)}
                        className="flex items-center gap-2 px-4 py-2 bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis text-xs font-bold rounded-xl transition-colors shadow-xs cursor-pointer"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                        disabled={isSaving}
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-fg-on-emphasis-muted" />
                            <span>Generating File...</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-4 h-4 text-fg-on-emphasis-muted" />
                            <span>Download Document</span>
                            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${downloadDropdownOpen ? "rotate-180" : ""}`} />
                          </>
                        )}
                      </button>

                      {/* Download Format Options Popover Dropdown */}
                      {downloadDropdownOpen && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setDownloadDropdownOpen(false)} />
                          <div
                            className="absolute right-0 bottom-full mb-1.5 w-56 bg-surface border border-line rounded-2xl shadow-2xl z-50 overflow-hidden p-1.5 animate-in fade-in-50 zoom-in-95 duration-100"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            <span className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider px-2 py-1 block border-b border-line-subtle mb-1">
                              SELECT DOWNLOAD FORMAT
                            </span>
                            <div className="space-y-0.5">
                              <button
                                type="button"
                                onClick={() => handleDownloadFormat("pdf")}
                                className="w-full text-left px-3 py-2 rounded-xl hover:bg-surface-muted transition-colors flex items-center justify-between group cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5">
                                  <FileText className="w-4 h-4 text-accent-rose-fg-600 shrink-0" />
                                  <div>
                                    <p className="text-xs font-bold text-fg group-hover:text-accent-rose-fg-600">Download as PDF</p>
                                    <p className="text-[10px] text-fg-subtle">Formatted Portable Document (.pdf)</p>
                                  </div>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDownloadFormat("docx")}
                                className="w-full text-left px-3 py-2 rounded-xl hover:bg-surface-muted transition-colors flex items-center justify-between group cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5">
                                  <FileSpreadsheet className="w-4 h-4 text-primary-fg-600 shrink-0" />
                                  <div>
                                    <p className="text-xs font-bold text-fg group-hover:text-primary-fg-600">Download as Word</p>
                                    <p className="text-[10px] text-fg-subtle">Editable Word Document (.docx)</p>
                                  </div>
                                </div>
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : undefined
        }
      >
        <div className="space-y-5">
          {/* Client Info Strip Header */}
          <div className="p-3.5 bg-surface-subtle border border-line rounded-xl flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emphasis text-fg-on-emphasis flex items-center justify-center font-bold">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-fg text-sm truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    {client.name}
                  </span>
                  {client.companyName && (
                    <span className="text-[11px] text-fg-muted font-medium px-2 py-0.5 bg-surface border border-line rounded-md truncate">
                      {client.companyName}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-fg-muted text-[11px] mt-0.5" style={{ fontFamily: "Outfit, sans-serif" }}>
                  <span className="flex items-center gap-1"><Mail className="w-3 h-3 text-fg-subtle" /> {client.email}</span>
                  {client.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3 text-fg-subtle" /> {client.phone}</span>}
                  {client.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-fg-subtle" /> {client.location}</span>}
                </div>
              </div>
            </div>

            <span className="px-2.5 py-1 bg-surface-strong/80 text-fg-soft font-semibold rounded-lg text-[11px] shrink-0" style={{ fontFamily: "Outfit, sans-serif" }}>
              Responsible: {client.responsible || "Staff Member"}
            </span>
          </div>

          {!selectedTemplate ? (
            /* STEP 1: Select Template View */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-fg-subtle" />
                  <input
                    type="text"
                    placeholder="Search templates by name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-line rounded-xl text-xs focus:outline-none focus:border-line-max"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddTemplateDrawer(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis font-medium text-xs rounded-xl transition-colors shadow-xs cursor-pointer shrink-0"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create New Template</span>
                </button>
              </div>

              {/* Templates Table */}
              <div className="border border-line rounded-xl overflow-hidden shadow-xs">
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ backgroundColor: "var(--emphasis-soft-alt)", height: "42px" }} className="text-fg-on-emphasis">
                      <th className="px-3 py-2 text-left font-semibold" style={{ fontFamily: "Outfit, sans-serif" }}>
                        <div className="flex items-center gap-1">
                          <span>Template Name</span>
                          <div className="group relative inline-flex items-center">
                            <Info className="w-3.5 h-3.5 text-fg-faint hover:text-fg-on-emphasis cursor-pointer" />
                            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 hidden group-hover:block w-44 p-2 bg-emphasis text-fg-on-emphasis text-[10px] rounded-lg shadow-2xl z-[99999] pointer-events-none text-center font-outfit font-normal border border-emphasis-muted">
                              Name and title of the document template
                            </div>
                          </div>
                        </div>
                      </th>
                      <th className="px-3 py-2 text-left font-semibold" style={{ fontFamily: "Outfit, sans-serif" }}>
                        <div className="flex items-center gap-1">
                          <span>Category</span>
                          <div className="group relative inline-flex items-center">
                            <Info className="w-3.5 h-3.5 text-fg-faint hover:text-fg-on-emphasis cursor-pointer" />
                            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 hidden group-hover:block w-44 p-2 bg-emphasis text-fg-on-emphasis text-[10px] rounded-lg shadow-2xl z-[99999] pointer-events-none text-center font-outfit font-normal border border-emphasis-muted">
                              Assigned functional template category
                            </div>
                          </div>
                        </div>
                      </th>
                      <th className="px-3 py-2 text-left font-semibold" style={{ fontFamily: "Outfit, sans-serif" }}>
                        <div className="flex items-center gap-1">
                          <span>Fillable Fields</span>
                          <div className="group relative inline-flex items-center">
                            <Info className="w-3.5 h-3.5 text-fg-faint hover:text-fg-on-emphasis cursor-pointer" />
                            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 hidden group-hover:block w-44 p-2 bg-emphasis text-fg-on-emphasis text-[10px] rounded-lg shadow-2xl z-[99999] pointer-events-none text-center font-outfit font-normal border border-emphasis-muted">
                              Total dynamic placeholders populated from client data
                            </div>
                          </div>
                        </div>
                      </th>
                      <th className="px-3 py-2 text-left font-semibold" style={{ fontFamily: "Outfit, sans-serif" }}>
                        <div className="flex items-center gap-1">
                          <span>Created Date</span>
                          <div className="group relative inline-flex items-center">
                            <Info className="w-3.5 h-3.5 text-fg-faint hover:text-fg-on-emphasis cursor-pointer" />
                            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 hidden group-hover:block w-44 p-2 bg-emphasis text-fg-on-emphasis text-[10px] rounded-lg shadow-2xl z-[99999] pointer-events-none text-center font-outfit font-normal border border-emphasis-muted">
                              Date when this template was created
                            </div>
                          </div>
                        </div>
                      </th>
                      <th className="px-3 py-2 text-right font-semibold" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTemplates.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-10 text-fg-subtle italic text-sm">
                          No matching document templates found. Click "Create New Template" to add one.
                        </td>
                      </tr>
                    ) : (
                      filteredTemplates.map((tpl, idx) => (
                        <tr
                          key={tpl.id}
                          onClick={() => handleSelectTemplate(tpl)}
                          className={`cursor-pointer transition-colors hover:bg-surface-muted/60 ${idx % 2 === 0 ? "bg-surface" : "bg-surface-subtle/50"
                            }`}
                        >
                          <td className="px-3 py-3 font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                            {tpl.name}
                          </td>
                          <td className="px-3 py-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-muted text-fg-soft border border-line">
                              {tpl.category || "General"}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-fg-tertiary font-mono">
                            {tpl.extractedFields.length} fillable fields
                          </td>
                          <td className="px-3 py-3 text-fg-muted" style={{ fontFamily: "Outfit, sans-serif" }}>
                            {tpl.createdAt}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectTemplate(tpl);
                              }}
                              className="px-3 py-1.5 bg-emphasis-soft-alt hover:bg-emphasis-soft text-fg-on-emphasis font-bold text-xs rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <span>Select Template</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* STEP 2: SPLIT SCREEN (Left: Live Document Preview | Right: Filled Editable Fields) */
            <div className="grid grid-cols-12 gap-6 items-start">
              {/* LEFT PANEL: Document Preview Canvas */}
              <div className={isReadOnly && (!previewDoc?.templateId || isExternalReadOnly) ? "col-span-12 space-y-3 min-w-0" : "col-span-12 lg:col-span-7 xl:col-span-8 space-y-3 min-w-0"}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                    DOCUMENT PREVIEW
                  </span>
                  <span className="text-[11px] text-fg-subtle font-medium truncate ml-2">
                    Template: <strong className="text-fg-soft">{selectedTemplate.name}</strong>
                  </span>
                </div>

                {/* Loading state OR Document Page Preview */}
                {isGeneratingDoc ? (
                  <div className="flex flex-col items-center justify-center p-12 bg-surface border border-line rounded-2xl shadow-xs min-h-[420px]">
                    <Loader2 className="w-8 h-8 animate-spin text-fg-soft mb-3" />
                    <h4 className="text-sm font-bold text-fg" style={{ fontFamily: "DM Sans, sans-serif" }}>
                      Generating Document...
                    </h4>
                    <p className="text-xs text-fg-muted mt-1 font-outfit">
                      Pre-filling template placeholders with {client.name}'s system data
                    </p>
                  </div>
                ) : (
                  <div
                    ref={previewOuterRef}
                    className="border border-line-strong rounded-2xl bg-surface-strong/80 p-4 sm:p-6 min-h-[560px] animate-in fade-in-50 duration-150 overflow-y-auto overflow-x-hidden max-h-[calc(100vh-230px)] shadow-inner flex flex-col items-center"
                  >
                    {/* Zoom & Canvas Scale Bar */}
                    <div className="w-full flex items-center justify-between mb-3 px-1 text-xs text-fg-muted">
                      <span className="font-semibold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                        A4 Page View
                      </span>
                      <div className="flex items-center gap-1.5 bg-surface border border-line rounded-lg px-2 py-0.5 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => setPreviewScale((s) => Math.max(0.35, Number((s - 0.05).toFixed(2))))}
                          className="px-1.5 py-0.5 hover:bg-surface-muted rounded text-fg-secondary font-bold text-xs cursor-pointer"
                          title="Zoom Out"
                        >
                          -
                        </button>
                        <span className="font-mono text-[11px] font-bold text-fg-soft min-w-[34px] text-center">
                          {Math.round(previewScale * 100)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewScale((s) => Math.min(1.2, Number((s + 0.05).toFixed(2))))}
                          className="px-1.5 py-0.5 hover:bg-surface-muted rounded text-fg-secondary font-bold text-xs cursor-pointer"
                          title="Zoom In"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (previewOuterRef.current) {
                              const targetWidth = Math.max(280, previewOuterRef.current.clientWidth - 48);
                              setPreviewScale(Math.min(1, Math.max(0.4, Number((targetWidth / 816).toFixed(2)))));
                            }
                          }}
                          className="ml-1 text-[10px] text-fg-muted hover:text-fg underline font-medium cursor-pointer"
                        >
                          Fit
                        </button>
                      </div>
                    </div>

                    {/* Scaled Authentic Word Document Canvas Container */}
                    <div
                      className={`w-full flex justify-center overflow-visible ${isDocxRendered && selectedTemplate?.rawDocxBase64 ? "flex" : "hidden"
                        }`}
                      style={{
                        minHeight: `calc(1056px * ${previewScale})`,
                      }}
                    >
                      <div
                        ref={docxContainerRef}
                        className="docx-preview-wrapper transition-transform duration-100 [&_.docx-wrapper]:bg-transparent [&_.docx-wrapper]:p-0 [&_.docx-wrapper]:w-full [&_.docx-wrapper]:flex [&_.docx-wrapper]:justify-center [&_section.docx]:shadow-2xl [&_section.docx]:rounded-xl [&_section.docx]:mx-auto [&_section.docx]:border [&_section.docx]:border-line-strong"
                        style={{
                          width: "816px",
                          minWidth: "816px",
                          maxWidth: "816px",
                          transform: `scale(${previewScale})`,
                          transformOrigin: "top center",
                        }}
                      />
                    </div>

                    {/* Styled A4 Paper Sheet Frame (Always active fallback when docx is not rendered or for HTML/text templates) */}
                    {(!isDocxRendered || !selectedTemplate?.rawDocxBase64) && (
                      <div
                        className="bg-surface border border-line-strong/80 rounded-xl shadow-xl p-8 sm:p-10 pb-16 min-h-[580px] w-full max-w-[620px] text-fg transition-all text-left animate-in fade-in-50 box-border overflow-hidden"
                        style={{
                          fontFamily: "Calibri, Arial, -apple-system, sans-serif",
                          boxShadow: "0 10px 30px -5px rgba(0, 0, 0, 0.12), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
                        }}
                      >
                        {/<[a-z][\s\S]*>/i.test(getRenderedText()) ? (
                          <div
                            className="word-doc-preview text-fg leading-normal break-words text-left w-full overflow-hidden
                              [&_*]:!max-w-full [&_*]:!box-border
                              [&_h1]:text-[22px] [&_h1]:font-bold [&_h1]:text-[#2E75B6] [&_h1]:mb-1.5 [&_h1]:text-left [&_h1]:tracking-tight
                              [&_h2]:text-[17px] [&_h2]:font-bold [&_h2]:text-[#2E75B6] [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-left
                              [&_h3]:text-[14px] [&_h3]:font-bold [&_h3]:text-info-fg-900-alt [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-left
                              [&_p]:mb-2.5 [&_p]:text-[13px] [&_p]:text-fg-soft [&_p]:leading-relaxed
                              [&_p.subtitle]:text-[13px] [&_p.subtitle]:text-fg-tertiary-alt3 [&_p.subtitle]:italic [&_p.subtitle]:mb-4
                              [&_em]:italic [&_em]:text-fg-tertiary-alt3
                              [&_table]:!w-full [&_table]:!border-collapse [&_table]:my-4 [&_table]:!border [&_table]:!border-line-stronger [&_table]:!table-fixed
                              [&_th]:!border [&_th]:!border-line-stronger [&_th]:!bg-surface-subtle [&_th]:!p-2.5 [&_th]:!font-bold [&_th]:!text-[12px] [&_th]:!text-black [&_th]:!text-left [&_th]:!break-words
                              [&_td]:!border [&_td]:!border-line-strong [&_td]:!p-2.5 [&_td]:!text-[13px] [&_td]:!text-fg [&_td]:!align-middle [&_td]:!break-words
                              [&_tr>td:first-child]:!font-bold [&_tr>td:first-child]:!text-fg-soft [&_tr>td:first-child]:!w-[30%]
                              [&_hr]:border-0 [&_hr]:border-t [&_hr]:border-line-strong [&_hr]:my-4
                              [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-2.5
                              [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-2.5
                              [&_img]:!max-w-full [&_img]:!h-auto"
                            dangerouslySetInnerHTML={{ __html: getRenderedText() }}
                          />
                        ) : (
                          <div className="word-doc-preview text-fg space-y-4 text-left">
                            {(() => {
                              const raw = getRenderedText();
                              const lines = raw.split("\n").map((l) => l.trim());
                              const headerLines: string[] = [];
                              const tableRows: { label: string; value: string }[] = [];
                              const footerLines: string[] = [];

                              let state: "header" | "table" | "footer" = "header";

                              for (let i = 0; i < lines.length; i++) {
                                const line = lines[i];
                                if (!line) continue;

                                if (
                                  line.toLowerCase().includes("automatically") ||
                                  line.toLowerCase().includes("generated automatically")
                                ) {
                                  state = "footer";
                                  footerLines.push(line);
                                  continue;
                                }

                                const colonIdx = line.indexOf(":");
                                if (colonIdx > 0 && colonIdx < 40) {
                                  state = "table";
                                  tableRows.push({
                                    label: line.slice(0, colonIdx).trim(),
                                    value: line.slice(colonIdx + 1).trim(),
                                  });
                                } else if (state === "header" && tableRows.length === 0) {
                                  headerLines.push(line);
                                } else if (state === "table" && i + 1 < lines.length && !lines[i + 1].includes(":")) {
                                  tableRows.push({
                                    label: line,
                                    value: lines[i + 1] || "",
                                  });
                                  i++;
                                } else if (state === "footer") {
                                  footerLines.push(line);
                                } else {
                                  tableRows.push({
                                    label: line,
                                    value: "",
                                  });
                                }
                              }

                              return (
                                <div className="space-y-3">
                                  {headerLines.length > 0 && (
                                    <div className="space-y-1 mb-3">
                                      <h1 className="text-[24px] font-bold text-[#2E75B6] tracking-tight leading-tight">
                                        {headerLines[0]}
                                      </h1>
                                      {headerLines.slice(1).map((hl, hIdx) => (
                                        <p key={hIdx} className="text-[13px] italic text-fg-tertiary-alt3 mb-2">
                                          {hl}
                                        </p>
                                      ))}
                                    </div>
                                  )}

                                  {tableRows.length > 0 && (
                                    <table className="w-full border-collapse border border-scrim my-3.5 text-xs">
                                      <tbody>
                                        {tableRows.map((row, rIdx) => (
                                          <tr key={rIdx}>
                                            <td className="border border-scrim p-1.5 px-2.5 font-bold text-black w-[28%] min-w-[110px] text-[13px]">
                                              {row.label}
                                            </td>
                                            <td className="border border-scrim p-1.5 px-2.5 text-fg text-[13px]">
                                              {row.value}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  )}

                                  {footerLines.length > 0 && (
                                    <div className="pt-2">
                                      <hr className="border-0 border-t border-line-strong my-3.5" />
                                      {footerLines.map((fl, fIdx) => (
                                        <p key={fIdx} className="text-[11px] text-[#666666] leading-normal">
                                          {fl}
                                        </p>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* RIGHT PANEL: Extracted Filled Fields Editor (Sticky to top) */}
              {!(isReadOnly && (!previewDoc?.templateId || isExternalReadOnly)) && (
                <div className="col-span-12 lg:col-span-5 xl:col-span-4 space-y-3 min-w-0 sticky top-0 self-start z-10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                      {isReadOnly ? "DOCUMENT RECORD FIELDS" : `FILLED FIELDS & VALUES (${activePlaceholders.length})`}
                    </span>
                    {isReadOnly ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-surface-muted text-fg-tertiary border border-line uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Read-Only View
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSourceChange("current")}
                        className="text-[11px] text-fg-muted hover:text-fg flex items-center gap-1 cursor-pointer font-medium"
                        title="Reset to system profile defaults"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Reset Defaults</span>
                      </button>
                    )}
                  </div>

                  {isReadOnly ? (
                    <div className="p-3 bg-surface-subtle border border-line rounded-2xl flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-fg-tertiary" />
                        <span className="font-semibold text-fg-secondary truncate">Source: {previewDoc?.valueBy || "Document Record Data"}</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-surface-strong text-fg-secondary uppercase shrink-0">
                        {previewDoc?.status || "Verified"}
                      </span>
                    </div>
                  ) : (
                    /* DATA SOURCE SELECTOR (Conditional 2nd Dropdown & Minimal Clean UI with Info Icon) */
                    <div className="p-3 bg-surface-subtle border border-line rounded-2xl space-y-2.5 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Database className="w-3.5 h-3.5 text-fg-secondary" />
                          <span className="text-xs font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                            Auto-Fill From Source
                          </span>
                          <div className="group relative inline-flex items-center">
                            <Info className="w-3.5 h-3.5 text-fg-subtle hover:text-fg-tertiary cursor-pointer" />
                            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 hidden group-hover:block w-48 p-2 bg-emphasis text-fg-on-emphasis text-[10px] rounded-lg shadow-2xl z-[99999] pointer-events-none text-center font-outfit border border-emphasis-muted">
                              Maps and populates template placeholders automatically.
                            </div>
                          </div>
                        </div>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-surface-strong/80 text-fg-soft uppercase tracking-wider"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          {selectedSourceInfo.badge}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {/* STEP 1: Select Source Type Category (Custom Styled Popover) */}
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <label className="text-[10px] font-bold text-fg-muted uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
                              SELECT SOURCE
                            </label>
                            <div className="group relative inline-flex items-center">
                              <Info className="w-3.5 h-3.5 text-fg-subtle hover:text-fg-tertiary cursor-pointer" />
                              <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 hidden group-hover:block w-48 p-2 bg-emphasis text-fg-on-emphasis text-[10px] rounded-lg shadow-2xl z-[99999] pointer-events-none text-center font-outfit border border-emphasis-muted">
                                Choose category of data to pre-fill template placeholders.
                              </div>
                            </div>
                          </div>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => {
                                setSourceTypeDropdownOpen(!sourceTypeDropdownOpen);
                                setRecordDropdownOpen(false);
                              }}
                              className="w-full p-2.5 bg-surface border border-line hover:border-line-stronger rounded-xl flex items-center justify-between gap-2 text-xs font-bold text-fg shadow-2xs hover:shadow-xs transition-all cursor-pointer text-left"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              <span className="truncate">
                                {selectedSourceType === "current" && "Current Profile Data"}
                                {selectedSourceType === "webform" && `WebForm Responses (${webformSources.length})`}
                                {selectedSourceType === "transcript" && `AI Scribe Transcripts (${transcriptSources.length})`}
                              </span>
                              <ChevronDown className={`w-4 h-4 text-fg-subtle transition-transform duration-200 shrink-0 ${sourceTypeDropdownOpen ? "rotate-180 text-fg-secondary" : ""}`} />
                            </button>

                            {sourceTypeDropdownOpen && (
                              <>
                                <div className="fixed inset-0 z-40" onClick={() => setSourceTypeDropdownOpen(false)} />
                                <div
                                  className="absolute left-0 right-0 top-full mt-1 bg-surface border border-line rounded-xl shadow-xl z-50 overflow-hidden p-1 space-y-0.5 animate-in fade-in-50 zoom-in-95 duration-100"
                                  style={{ fontFamily: "Outfit, sans-serif" }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleSourceTypeChange("current");
                                      setSourceTypeDropdownOpen(false);
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${selectedSourceType === "current" ? "bg-surface-muted text-fg font-bold" : "hover:bg-surface-subtle text-fg-secondary"
                                      }`}
                                  >
                                    <span>Current Profile Data</span>
                                    {selectedSourceType === "current" && <Check className="w-3.5 h-3.5 text-fg" />}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleSourceTypeChange("webform");
                                      setSourceTypeDropdownOpen(false);
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${selectedSourceType === "webform" ? "bg-surface-muted text-fg font-bold" : "hover:bg-surface-subtle text-fg-secondary"
                                      }`}
                                  >
                                    <span>WebForm Responses ({webformSources.length})</span>
                                    {selectedSourceType === "webform" && <Check className="w-3.5 h-3.5 text-fg" />}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleSourceTypeChange("transcript");
                                      setSourceTypeDropdownOpen(false);
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${selectedSourceType === "transcript" ? "bg-surface-muted text-fg font-bold" : "hover:bg-surface-subtle text-fg-secondary"
                                      }`}
                                  >
                                    <span>AI Scribe Transcripts ({transcriptSources.length})</span>
                                    {selectedSourceType === "transcript" && <Check className="w-3.5 h-3.5 text-fg" />}
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        {/* STEP 2: Select Specific Record (Custom Styled Popover ONLY for webform and transcript) */}
                        {selectedSourceType !== "current" && (
                          <div className="space-y-1 animate-in fade-in-50 duration-150">
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-fg-muted uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
                                SELECT RECORD
                              </label>
                              <div className="group relative inline-flex items-center">
                                <Info className="w-3.5 h-3.5 text-fg-subtle hover:text-fg-tertiary cursor-pointer" />
                                <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 hidden group-hover:block w-48 p-2 bg-emphasis text-fg-on-emphasis text-[10px] rounded-lg shadow-2xl z-[99999] pointer-events-none text-center font-outfit border border-emphasis-muted">
                                  Select specific response or session record to extract data.
                                </div>
                              </div>
                            </div>

                            <div className="relative">
                              {selectedSourceType === "webform" && (
                                <>
                                  {webformSources.length === 0 ? (
                                    <div className="w-full p-2.5 bg-surface-muted border border-line rounded-xl text-xs text-fg-subtle italic">
                                      No WebForm responses available
                                    </div>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRecordDropdownOpen(!recordDropdownOpen);
                                          setSourceTypeDropdownOpen(false);
                                        }}
                                        className="w-full p-2.5 bg-surface border border-line hover:border-line-stronger rounded-xl flex items-center justify-between gap-2 text-xs font-bold text-fg shadow-2xs hover:shadow-xs transition-all cursor-pointer text-left truncate"
                                        style={{ fontFamily: "Outfit, sans-serif" }}
                                      >
                                        <span className="truncate">
                                          {(() => {
                                            const currentWf = webformSources.find((s) => `webform_${s.id}` === selectedSourceId);
                                            return currentWf ? `WebForm Response #${currentWf.id} (${currentWf.submittedAt})` : "Select WebForm Response";
                                          })()}
                                        </span>
                                        <ChevronDown className={`w-4 h-4 text-fg-subtle transition-transform duration-200 shrink-0 ${recordDropdownOpen ? "rotate-180 text-fg-secondary" : ""}`} />
                                      </button>

                                      {recordDropdownOpen && (
                                        <>
                                          <div className="fixed inset-0 z-40" onClick={() => setRecordDropdownOpen(false)} />
                                          <div
                                            className="absolute left-0 right-0 top-full mt-1 bg-surface border border-line rounded-xl shadow-xl z-50 overflow-hidden p-1 max-h-60 overflow-y-auto space-y-0.5 animate-in fade-in-50 zoom-in-95 duration-100"
                                            style={{ fontFamily: "Outfit, sans-serif" }}
                                          >
                                            {webformSources.map((wf) => {
                                              const isSelected = selectedSourceId === `webform_${wf.id}`;
                                              return (
                                                <button
                                                  key={`wf_${wf.id}`}
                                                  type="button"
                                                  onClick={() => {
                                                    handleSourceChange(`webform_${wf.id}`);
                                                    setRecordDropdownOpen(false);
                                                  }}
                                                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${isSelected ? "bg-surface-muted text-fg font-bold" : "hover:bg-surface-subtle text-fg-secondary"
                                                    }`}
                                                >
                                                  <span className="truncate">WebForm Response #{wf.id} ({wf.submittedAt})</span>
                                                  {isSelected && <Check className="w-3.5 h-3.5 text-fg shrink-0 ml-2" />}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </>
                                      )}
                                    </>
                                  )}
                                </>
                              )}

                              {selectedSourceType === "transcript" && (
                                <>
                                  {transcriptSources.length === 0 ? (
                                    <div className="w-full p-2.5 bg-surface-muted border border-line rounded-xl text-xs text-fg-subtle italic">
                                      No AI Scribe transcripts available
                                    </div>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRecordDropdownOpen(!recordDropdownOpen);
                                          setSourceTypeDropdownOpen(false);
                                        }}
                                        className="w-full p-2.5 bg-surface border border-line hover:border-line-stronger rounded-xl flex items-center justify-between gap-2 text-xs font-bold text-fg shadow-2xs hover:shadow-xs transition-all cursor-pointer text-left truncate"
                                        style={{ fontFamily: "Outfit, sans-serif" }}
                                      >
                                        <span className="truncate">
                                          {(() => {
                                            const currentTr = transcriptSources.find((s) => `transcript_${s.id}` === selectedSourceId);
                                            return currentTr ? `Transcript #${currentTr.id} — ${currentTr.extractedData.diagnosis || "Clinical Note"}` : "Select Transcript";
                                          })()}
                                        </span>
                                        <ChevronDown className={`w-4 h-4 text-fg-subtle transition-transform duration-200 shrink-0 ${recordDropdownOpen ? "rotate-180 text-fg-secondary" : ""}`} />
                                      </button>

                                      {recordDropdownOpen && (
                                        <>
                                          <div className="fixed inset-0 z-40" onClick={() => setRecordDropdownOpen(false)} />
                                          <div
                                            className="absolute left-0 right-0 top-full mt-1 bg-surface border border-line rounded-xl shadow-xl z-50 overflow-hidden p-1 max-h-60 overflow-y-auto space-y-0.5 animate-in fade-in-50 zoom-in-95 duration-100"
                                            style={{ fontFamily: "Outfit, sans-serif" }}
                                          >
                                            {transcriptSources.map((tr) => {
                                              const isSelected = selectedSourceId === `transcript_${tr.id}`;
                                              return (
                                                <button
                                                  key={`tr_${tr.id}`}
                                                  type="button"
                                                  onClick={() => {
                                                    handleSourceChange(`transcript_${tr.id}`);
                                                    setRecordDropdownOpen(false);
                                                  }}
                                                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${isSelected ? "bg-surface-muted text-fg font-bold" : "hover:bg-surface-subtle text-fg-secondary"
                                                    }`}
                                                >
                                                  <span className="truncate">Transcript #{tr.id} — {tr.extractedData.diagnosis || "Clinical Note"}</span>
                                                  {isSelected && <Check className="w-3.5 h-3.5 text-fg shrink-0 ml-2" />}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </>
                                      )}
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="p-4 bg-surface-subtle border border-line rounded-2xl space-y-3 max-h-[calc(100vh-360px)] overflow-y-auto">
                    <p className="text-[11px] text-fg-muted leading-normal" style={{ fontFamily: "Outfit, sans-serif" }}>
                      {isReadOnly
                        ? `The values below were recorded for this document. Displayed in non-editable form:`
                        : `The placeholders below were pre-filled from ${selectedSourceId === "current" ? `${client.name}'s profile data` : selectedSourceId.startsWith("webform_") ? "WebForm submission response" : "AI Scribe transcript extraction"}. You can manually edit any field value:`
                      }
                    </p>

                    {activePlaceholders.length === 0 ? (
                      <div className="p-3 bg-surface border border-line rounded-xl text-xs text-fg-muted italic">
                        No fillable placeholders detected in this template.
                      </div>
                    ) : (
                      activePlaceholders.map((key) => {
                        const displayLabel = key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
                        const val = fieldValues[key] || "";

                        return (
                          <div key={key} className="space-y-1 bg-surface p-2.5 border border-line rounded-xl">
                            <div className="flex items-center justify-between">
                              <label className="block text-[11px] font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
                                {displayLabel}
                              </label>
                              <span className="text-[10px] font-mono font-semibold text-fg-subtle">
                                {"{"}{key}{"}"}
                              </span>
                            </div>
                            <input
                              type="text"
                              value={val}
                              readOnly={isReadOnly}
                              disabled={isReadOnly}
                              onChange={(e) => !isReadOnly && handleFieldValueChange(key, e.target.value)}
                              className={`w-full px-2.5 py-1.5 border rounded-lg text-xs font-medium ${isReadOnly
                                  ? "border-line bg-surface-subtle/70 text-fg-soft cursor-default select-all"
                                  : "border-line bg-surface text-fg focus:outline-none focus:border-line-max"
                                }`}
                              style={{ fontFamily: "DM Sans, sans-serif" }}
                            />
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DrawerShell>

      {showAddTemplateDrawer && (
        <AddDocumentTemplateDrawer
          isOpen={showAddTemplateDrawer}
          onClose={() => setShowAddTemplateDrawer(false)}
          onTemplateCreated={(newTpl) => {
            handleSelectTemplate(newTpl);
          }}
        />
      )}

      {shareDrawerOpen && selectedTemplate && (
        <ShareDocumentDrawer
          isOpen={shareDrawerOpen}
          onClose={() => setShareDrawerOpen(false)}
          documentTitle={selectedTemplate.name}
          client={client}
        />
      )}
    </>
  );
}


