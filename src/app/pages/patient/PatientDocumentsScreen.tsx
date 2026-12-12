import React, { useState, useEffect, useMemo, useRef } from "react";
import { useOutletContext } from "react-router";
import {
  FileText,
  Download,
  Eye,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Check,
  Pill,
  Upload,
  Plus,
  X,
  AlertCircle,
  FileSpreadsheet,
  FileImage,
  Filter,
  FileCheck,
  Search,
  ExternalLink,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import type { Client } from "../../../lib/clientsStore";
import {
  StoredClientDocument,
  getStoredClientDocuments,
  saveClientDocument,
  deleteClientDocument,
  CLIENT_DOCUMENTS_EVENT,
} from "../../../lib/clientDocumentsStore";

interface OutletContextType {
  activeClient?: Client;
}

export default function PatientDocumentsScreen() {
  const context = useOutletContext<OutletContextType>();
  const activeClient = context?.activeClient;

  const [searchQuery, setSearchQuery] = useState("");
  const [storeTick, setStoreTick] = useState(0);

  // Upload modal state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadCategory, setUploadCategory] = useState("Photo ID / Identification");
  const [documentTitle, setDocumentTitle] = useState("");
  const [documentNotes, setDocumentNotes] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [isSubmittingUpload, setIsSubmittingUpload] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Document preview modal state
  const [previewDoc, setPreviewDoc] = useState<StoredClientDocument | null>(null);

  // Reactive listener to document store
  useEffect(() => {
    const handleSync = () => setStoreTick((t) => t + 1);
    window.addEventListener(CLIENT_DOCUMENTS_EVENT, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener(CLIENT_DOCUMENTS_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  // Default seed documents if none exist yet for this client
  const defaultDocs = useMemo<StoredClientDocument[]>(() => {
    if (!activeClient) return [];
    const clientName = activeClient.name || "Patient";
    const doctorName = activeClient.responsible || "Dr. Rajesh Patel";

    return [
      {
        id: `seed-rx-${activeClient.id}`,
        clientId: activeClient.id,
        name: "Outpatient_Prescription_Medication_Schedule.pdf",
        category: "Prescription",
        fileType: "pdf",
        fileSize: "420 KB",
        uploadedDate: "2026-10-10 14:30",
        uploadedBy: doctorName,
        status: "Verified",
        notes: "Prescribed Amoxicillin & Ibuprofen for 7 days post-consultation.",
        showToPatient: true,
      },
      {
        id: `seed-summary-${activeClient.id}`,
        clientId: activeClient.id,
        name: "Clinical_Consultation_Summary_and_Vitals.pdf",
        category: "Clinical Summary",
        fileType: "pdf",
        fileSize: "850 KB",
        uploadedDate: "2026-10-10 14:00",
        uploadedBy: doctorName,
        status: "Verified",
        notes: "Comprehensive routine assessment with normal BP and heart rate.",
        showToPatient: true,
      },
      {
        id: `seed-ins-${activeClient.id}`,
        clientId: activeClient.id,
        name: "Insurance_Verification_and_Benefits_Assignment.pdf",
        category: "Consent forms",
        fileType: "pdf",
        fileSize: "520 KB",
        uploadedDate: "2026-09-15 10:15",
        uploadedBy: "Mantra Billing Desk",
        status: "Verified",
        notes: "Payer coverage active under Blue Cross PPO with zero deductible copay.",
        showToPatient: true,
      },
    ];
  }, [activeClient]);

  // Load client documents (respecting showToPatient flag)
  const allDocuments: StoredClientDocument[] = useMemo(() => {
    if (!activeClient?.id) return [];
    const stored = getStoredClientDocuments(activeClient.id);

    // If store already has docs for this client, merge with seed if seed not yet in store
    const map = new Map<string, StoredClientDocument>();
    defaultDocs.forEach((d) => map.set(d.id, d));
    stored.forEach((d) => map.set(d.id, d));

    return Array.from(map.values())
      .filter((doc) => doc.showToPatient !== false)
      .sort(
        (a, b) => new Date(b.uploadedDate).getTime() - new Date(a.uploadedDate).getTime()
      );
  }, [activeClient?.id, defaultDocs, storeTick]);

  // Filtered documents by search query (unified list, no clinic vs uploads bifurcation)
  const filteredDocuments = useMemo(() => {
    return allDocuments.filter((doc) => {
      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = doc.name.toLowerCase().includes(q);
        const matchCat = doc.category.toLowerCase().includes(q);
        const matchBy = doc.uploadedBy.toLowerCase().includes(q);
        return matchName || matchCat || matchBy;
      }

      return true;
    });
  }, [allDocuments, searchQuery]);

  // Handle file picker selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size exceeds 10MB limit. Please choose a smaller file.");
      return;
    }

    setSelectedFile(file);
    if (!documentTitle) {
      // Auto-populate document title from file name
      setDocumentTitle(file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "));
    }

    // Read base64 preview
    const reader = new FileReader();
    reader.onload = () => {
      setFileBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClient) return;

    if (!selectedFile && !documentTitle.trim()) {
      toast.error("Please provide a file or title for the document");
      return;
    }

    setIsSubmittingUpload(true);

    try {
      const fileName =
        selectedFile?.name ||
        `${documentTitle.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.pdf`;

      const ext = fileName.split(".").pop()?.toLowerCase() || "";
      const fileType: "pdf" | "image" | "doc" | "sheet" =
        ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "webp"
          ? "image"
          : ext === "xlsx" || ext === "csv"
          ? "sheet"
          : ext === "docx" || ext === "doc"
          ? "doc"
          : "pdf";

      const formattedFileSize = selectedFile
        ? selectedFile.size > 1024 * 1024
          ? `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.round(selectedFile.size / 1024)} KB`
        : "1.2 MB";

      const now = new Date();
      const uploadedDateStr = `${now.toISOString().split("T")[0]} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      const newDoc: StoredClientDocument = {
        id: `doc-pt-${Date.now()}`,
        clientId: activeClient.id,
        name: fileName,
        category: uploadCategory,
        fileType,
        fileSize: formattedFileSize,
        uploadedDate: uploadedDateStr,
        uploadedBy: activeClient.name || "Patient",
        status: "Pending Review",
        notes: documentNotes.trim() || `Patient self-uploaded ${uploadCategory} for review.`,
        pdfBase64: fileBase64 || undefined,
        showToPatient: true,
      };

      saveClientDocument(newDoc);
      setStoreTick((t) => t + 1);

      toast.success(
        "Document uploaded successfully! It is now pending clinic verification."
      );

      // Reset state and close modal
      setIsUploadModalOpen(false);
      setSelectedFile(null);
      setFileBase64(null);
      setDocumentTitle("");
      setDocumentNotes("");
    } catch (err) {
      console.error("Upload failed:", err);
      toast.error("Failed to upload document. Please try again.");
    } finally {
      setIsSubmittingUpload(false);
    }
  };

  const getDocIcon = (cat: string, fType: string) => {
    if (cat === "Prescription") {
      return <Pill className="w-5 h-5 text-accent-indigo-fg-600" />;
    }
    if (fType === "image") {
      return <FileImage className="w-5 h-5 text-accent-purple-fg-600" />;
    }
    if (fType === "sheet") {
      return <FileSpreadsheet className="w-5 h-5 text-success-fg-600" />;
    }
    return <FileText className="w-5 h-5 text-primary-fg-600" />;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12 animate-in fade-in duration-200">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">
            Documents &amp; Records
          </h1>
          <p className="text-xs text-fg-muted font-medium mt-0.5">
            Access medical records, prescriptions, and upload insurance cards or photo IDs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="py-2.5 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold transition-all shadow-sm shadow-primary-500/25 flex items-center gap-2 cursor-pointer active:scale-95"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Document</span>
          </button>
        </div>
      </div>

      {/* ── Search & Filter Toolbar (Unified View) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-3 rounded-2xl border border-line/80 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-fg-secondary bg-surface-muted px-3 py-1.5 rounded-xl border border-line/70 inline-flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-primary-fg-600" />
            <span>{allDocuments.length} {allDocuments.length === 1 ? "Document" : "Documents"} Available</span>
          </span>
        </div>

        {/* Search Input */}
        <div className="relative flex-1 sm:max-w-xs w-full">
          <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search records, prescriptions, forms..."
            className="w-full pl-9 pr-8 py-1.5 rounded-xl border border-line bg-surface-subtle/50 hover:bg-surface focus:bg-surface text-xs text-fg-soft placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg-tertiary cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ── Document List ── */}
      <div className="space-y-3">
        {filteredDocuments.length === 0 ? (
          <div className="text-center py-16 bg-surface rounded-3xl border border-line/80 p-8 shadow-xs space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-surface-muted text-fg-subtle flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-fg-soft">No Documents Found</h3>
            <p className="text-xs text-fg-muted max-w-sm mx-auto">
              {searchQuery
                ? `No documents matching "${searchQuery}". Try a different search term.`
                : "No medical documents or records currently on file."}
            </p>
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 text-fg-on-emphasis text-xs font-bold hover:bg-primary-700 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Document</span>
            </button>
          </div>
        ) : (
          filteredDocuments.map((doc) => {
            const isPending = doc.status === "Pending Review";
            const isVerified = doc.status === "Verified";

            return (
              <div
                key={doc.id}
                className="bg-surface rounded-3xl border border-line/90 p-4 sm:p-5 hover:border-line-strong transition-all shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                      doc.category === "Prescription"
                        ? "bg-accent-indigo-50 border-accent-indigo-100"
                        : isPending
                        ? "bg-warning-50 border-warning-100"
                        : "bg-primary-50 border-primary-100"
                    }`}
                  >
                    {getDocIcon(doc.category, doc.fileType)}
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-surface-muted text-fg-secondary uppercase tracking-wider">
                        {doc.category}
                      </span>

                      {/* Status Pill */}
                      {isPending ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-warning-50 text-warning-fg-700 border border-warning-200">
                          <Clock className="w-3 h-3 text-warning-fg-500" />
                          <span>Pending Clinic Review</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-success-50 text-success-fg-700 border border-success-200">
                          <CheckCircle2 className="w-3 h-3 text-success-fg-500" />
                          <span>Verified</span>
                        </span>
                      )}

                      <span className="text-xs text-fg-subtle font-mono">
                        {doc.fileSize}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-fg truncate">
                      {doc.name}
                    </h3>

                    <p className="text-xs text-fg-muted font-medium">
                      Uploaded by {doc.uploadedBy} • {doc.uploadedDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="px-3.5 py-1.5 rounded-xl bg-surface-muted hover:bg-surface-strong text-fg-secondary text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 active:scale-95"
                  >
                    <Eye className="w-3.5 h-3.5 text-fg-muted" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toast.success(`Downloading ${doc.name}...`);
                    }}
                    className="p-1.5 rounded-xl bg-surface-muted hover:bg-surface-strong text-fg-tertiary hover:text-fg transition-colors cursor-pointer"
                    title="Download document"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* ── UPLOAD DOCUMENT MODAL ─────────────────────────────────── */}
      {/* ─────────────────────────────────────────────────────────── */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emphasis/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-surface rounded-3xl border border-line shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 border-b border-line-subtle flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-primary-50 text-primary-fg-600 border border-primary-100 flex items-center justify-center shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-fg">Upload Document</h3>
                  <p className="text-xs text-fg-subtle font-medium">
                    Upload medical documents, photo IDs, or insurance cards
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="p-1.5 rounded-xl text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleUploadSubmit} className="p-6 overflow-y-auto space-y-4">
              {/* Category Picker */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-fg-soft">
                  Document Category <span className="text-danger-fg-500">*</span>
                </label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="w-full rounded-2xl border border-line px-3.5 py-2.5 text-xs sm:text-sm text-fg bg-surface-subtle/40 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                >
                  <option value="Photo ID / Identification">Photo ID / Driver's License</option>
                  <option value="Insurance Card">Insurance Card (Front &amp; Back)</option>
                  <option value="Medical History & Prior Records">Medical History &amp; Prior Records</option>
                  <option value="Lab & Diagnostics">Lab &amp; Diagnostic Reports</option>
                  <option value="Prescription">Prescription / Medication List</option>
                  <option value="Other">Other Document</option>
                </select>
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-fg-soft">
                  Document Name / Title <span className="text-danger-fg-500">*</span>
                </label>
                <input
                  type="text"
                  value={documentTitle}
                  onChange={(e) => setDocumentTitle(e.target.value)}
                  placeholder="e.g. Driver's License or BlueCross Card"
                  className="w-full rounded-2xl border border-line px-3.5 py-2.5 text-xs sm:text-sm text-fg bg-surface-subtle/40 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                  required
                />
              </div>

              {/* File Dropzone */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-fg-soft">
                  Select File (PDF, Image, PNG, JPG) <span className="text-danger-fg-500">*</span>
                </label>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*,application/pdf,.doc,.docx"
                  className="hidden"
                />

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-line hover:border-primary-400 rounded-2xl p-5 text-center bg-surface-subtle/60 hover:bg-primary-50/20 cursor-pointer transition-all space-y-2"
                >
                  {selectedFile ? (
                    <div className="space-y-1">
                      <div className="w-10 h-10 rounded-2xl bg-primary-50 text-primary-fg-600 flex items-center justify-center mx-auto border border-primary-100">
                        <FileCheck className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-bold text-fg-soft truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-fg-subtle font-mono">
                        {selectedFile.size > 1024 * 1024
                          ? `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB`
                          : `${Math.round(selectedFile.size / 1024)} KB`}
                      </p>
                      <span className="text-[11px] font-bold text-primary-fg-600 inline-block mt-1">
                        Click to choose a different file
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="w-10 h-10 rounded-2xl bg-surface-muted text-fg-subtle flex items-center justify-center mx-auto">
                        <Upload className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-bold text-fg-secondary">
                        Click to browse or drag file here
                      </p>
                      <p className="text-[11px] text-fg-subtle">
                        Supports PDF, PNG, JPG, DOCX (Max 10MB)
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-fg-soft">
                  Notes for Clinical Team (Optional)
                </label>
                <textarea
                  rows={2}
                  value={documentNotes}
                  onChange={(e) => setDocumentNotes(e.target.value)}
                  placeholder="e.g. Scanned copy of my updated insurance card for upcoming appointment"
                  className="w-full rounded-2xl border border-line px-3.5 py-2.5 text-xs sm:text-sm text-fg bg-surface-subtle/40 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                />
              </div>

              {/* Notice */}
              <div className="p-3 rounded-2xl bg-warning-50/70 border border-warning-200 text-warning-fg-800 text-xs flex items-start gap-2">
                <Info className="w-4 h-4 text-warning-fg-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Uploaded files will be marked <strong>"Pending Review"</strong> until verified by your clinical team.
                </p>
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-line-subtle flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-fg-tertiary hover:text-fg-soft cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingUpload || (!selectedFile && !documentTitle.trim())}
                  className="py-2.5 px-5 rounded-xl bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold transition-all shadow-sm shadow-primary-500/25 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingUpload ? "Uploading..." : "Save & Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────── */}
      {/* ── DOCUMENT PREVIEW MODAL ───────────────────────────────── */}
      {/* ─────────────────────────────────────────────────────────── */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emphasis/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-surface rounded-3xl border border-line shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-5 border-b border-line-subtle flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-primary-50 text-primary-fg-600 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-fg truncate">
                    {previewDoc.name}
                  </h3>
                  <p className="text-xs text-fg-subtle font-mono">
                    ID: {previewDoc.id} • {previewDoc.fileSize}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-xl text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto space-y-4">
              {/* Document Status Banner */}
              <div
                className={`p-4 rounded-2xl border flex items-center justify-between ${
                  previewDoc.status === "Pending Review"
                    ? "bg-warning-50/60 border-warning-200 text-warning-fg-900"
                    : "bg-success-50/60 border-success-200 text-success-fg-900"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {previewDoc.status === "Pending Review" ? (
                    <Clock className="w-5 h-5 text-warning-fg-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-success-fg-600 shrink-0" />
                  )}
                  <div>
                    <span className="text-xs font-bold block">
                      {previewDoc.status === "Pending Review"
                        ? "Pending Clinical Review"
                        : "Verified Medical Record"}
                    </span>
                    <span className="text-[11px] opacity-80">
                      {previewDoc.status === "Pending Review"
                        ? "Clinic staff will review and approve this document shortly."
                        : "Approved and securely linked to your medical chart."}
                    </span>
                  </div>
                </div>
              </div>

              {/* Document Meta Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-surface-subtle border border-line/70 space-y-0.5">
                  <span className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider">
                    Category
                  </span>
                  <p className="font-semibold text-fg-soft">{previewDoc.category}</p>
                </div>

                <div className="p-3 rounded-2xl bg-surface-subtle border border-line/70 space-y-0.5">
                  <span className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider">
                    Upload Date
                  </span>
                  <p className="font-semibold text-fg-soft">{previewDoc.uploadedDate}</p>
                </div>

                <div className="p-3 rounded-2xl bg-surface-subtle border border-line/70 space-y-0.5 col-span-2">
                  <span className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider">
                    Uploaded By / Provider
                  </span>
                  <p className="font-semibold text-fg-soft">{previewDoc.uploadedBy}</p>
                </div>

                {previewDoc.notes && (
                  <div className="p-3 rounded-2xl bg-surface-subtle border border-line/70 space-y-0.5 col-span-2">
                    <span className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider">
                      Clinical Notes
                    </span>
                    <p className="font-medium text-fg-secondary leading-relaxed">
                      {previewDoc.notes}
                    </p>
                  </div>
                )}
              </div>

              {/* Simulated Document Viewer Canvas */}
              {previewDoc.pdfBase64 && previewDoc.fileType === "image" ? (
                <div className="border border-line rounded-2xl p-2 bg-surface-subtle flex items-center justify-center max-h-60 overflow-hidden">
                  <img
                    src={previewDoc.pdfBase64}
                    alt={previewDoc.name}
                    className="max-h-56 object-contain rounded-lg"
                  />
                </div>
              ) : (
                <div className="border border-dashed border-line rounded-2xl p-6 bg-surface-subtle/50 text-center space-y-2">
                  <FileText className="w-8 h-8 text-fg-subtle mx-auto" />
                  <p className="text-xs font-bold text-fg-secondary">Standard Clinical PDF Document</p>
                  <p className="text-[11px] text-fg-subtle">
                    256-bit encrypted transmission • HIPAA compliant storage
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-line-subtle flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-fg-tertiary hover:text-fg-soft cursor-pointer"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  toast.success(`Downloading ${previewDoc.name}...`);
                }}
                className="py-2 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Document</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
