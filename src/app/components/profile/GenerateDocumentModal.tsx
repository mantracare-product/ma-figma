import React, { useState, useEffect } from "react";
import { X, Search, Plus, FileText, CheckCircle2, Download, Eye, Sparkles, ArrowRight, ShieldCheck, Printer } from "lucide-react";
import { toast } from "sonner";
import {
  DocumentTemplate,
  getStoredDocumentTemplates,
  DOCUMENT_TEMPLATES_EVENT,
} from "../../../lib/documentTemplatesStore";
import {
  StoredClientDocument,
  saveClientDocument,
} from "../../../lib/clientDocumentsStore";
import AddDocumentTemplateDrawer from "./AddDocumentTemplateDrawer";

interface GenerateDocumentModalProps {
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
  onDocumentGenerated?: (doc: StoredClientDocument) => void;
}

export default function GenerateDocumentModal({
  isOpen,
  onClose,
  client,
  onDocumentGenerated,
}: GenerateDocumentModalProps) {
  const [templates, setTemplates] = useState<DocumentTemplate[]>(getStoredDocumentTemplates);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null);

  // Add template drawer state
  const [showAddTemplateDrawer, setShowAddTemplateDrawer] = useState(false);

  // Listen to template store updates
  useEffect(() => {
    const handleUpdate = () => setTemplates(getStoredDocumentTemplates());
    window.addEventListener(DOCUMENT_TEMPLATES_EVENT, handleUpdate);
    return () => window.removeEventListener(DOCUMENT_TEMPLATES_EVENT, handleUpdate);
  }, []);

  if (!isOpen) return null;

  const filteredTemplates = templates.filter((tpl) => {
    const cat = tpl.category || "General";
    const matchesSearch =
      tpl.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cat.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "All" || cat === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Helper to replace template variables with real client data
  const generateMergedText = (tpl: DocumentTemplate): string => {
    let result = tpl.templateText || "";
    const nowStr = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

    const clientValues: Record<string, string> = {
      name: client.name || "Sarah Johnson",
      client_name: client.name || "Sarah Johnson",
      patient_name: client.name || "Sarah Johnson",
      email: client.email || "sarah.j@email.com",
      phone: client.phone || "5551234567",
      companyName: client.companyName || "TechCorp Inc.",
      company_name: client.companyName || "TechCorp Inc.",
      jobPosition: client.jobPosition || "Client Representative",
      job_position: client.jobPosition || "Client Representative",
      location: client.location || "New York, NY",
      address: client.location || "New York, NY",
      responsible: client.responsible || "John Smith",
      status: client.status || "Active",
      date: nowStr,
      current_date: nowStr,
      age: (client as any).age || "32",
      gender: (client as any).gender || "Female",
      id: client.id || "CL-001",
      document_number: `VCH-${new Date().getFullYear()}-${String(client.id || "001").replace(/[^0-9]/g, "").padStart(3, "0") || "001"}`,
    };

    if (tpl.fieldMappings) {
      tpl.fieldMappings.forEach((m) => {
        const val = clientValues[m.mappedFieldKey] || (client as any)[m.mappedFieldKey] || "";
        const escaped = m.templateField.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        result = result.replace(new RegExp(`\\{\\{\\s*${escaped}\\s*\\}\\}`, "gi"), val);
        result = result.replace(new RegExp(`\\{\\s*${escaped}\\s*\\}`, "gi"), val);
        result = result.replace(new RegExp(`\\[\\s*${escaped}\\s*\\]`, "gi"), val);
        result = result.replace(new RegExp(`«\\s*${escaped}\\s*»`, "gi"), val);
      });
    }

    Object.keys(clientValues).forEach((k) => {
      const val = clientValues[k];
      const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      result = result.replace(new RegExp(`\\{\\{\\s*${escaped}\\s*\\}\\}`, "gi"), val);
      result = result.replace(new RegExp(`\\{\\s*${escaped}\\s*\\}`, "gi"), val);
      result = result.replace(new RegExp(`\\[\\s*${escaped}\\s*\\]`, "gi"), val);
      result = result.replace(new RegExp(`«\\s*${escaped}\\s*»`, "gi"), val);
    });

    return result;
  };

  const handleSaveGeneratedDocument = () => {
    if (!selectedTemplate) return;

    const mergedContent = generateMergedText(selectedTemplate);
    const docName = `${client.name.replace(/\s+/g, "_")}_${selectedTemplate.name.replace(/\s+/g, "_")}.pdf`;

    const newDoc: StoredClientDocument = {
      id: `doc-${Date.now()}`,
      clientId: client.id,
      name: docName,
      category: selectedTemplate.category as StoredClientDocument["category"],
      fileType: "pdf",
      fileSize: `${(Math.random() * 1.5 + 0.8).toFixed(1)} MB`,
      uploadedDate: new Date().toISOString().replace("T", " ").substring(0, 16),
      uploadedBy: client.responsible || "Admin User",
      status: "Verified",
      notes: `Generated from template: "${selectedTemplate.name}"`,
      templateId: selectedTemplate.id,
      generatedContent: mergedContent,
    };

    saveClientDocument(newDoc);
    toast.success(`Generated document "${docName}" saved to ${client.name}'s profile!`);
    if (onDocumentGenerated) onDocumentGenerated(newDoc);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[650] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-scrim/50 backdrop-blur-xs"
        onClick={onClose}
      />

      {/* Modal Box */}
      <div
        className="relative bg-surface rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden z-[660] flex flex-col max-h-[90vh]"
        style={{ fontFamily: "DM Sans, sans-serif" }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line-alt bg-surface-subtle flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-fg-700 flex items-center justify-center font-bold">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                Generate Document from Template
              </h2>
              <p className="text-xs text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                Client: <strong className="text-fg-soft-alt2">{client.name}</strong> • Select a template to extract and populate PDF fields
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-surface-strong-alt flex items-center justify-center text-fg-muted-alt transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 min-h-0">
          {!selectedTemplate ? (
            /* STEP 1: Select Template Grid */
            <div className="space-y-5">
              {/* Search & Filter Bar */}
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-fg-subtle-alt" />
                  <input
                    type="text"
                    placeholder="Search templates by name or category..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-line-alt rounded-xl text-xs focus:outline-none focus:border-primary-500"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  />
                </div>

                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-3 py-2 border border-line-alt rounded-xl text-xs bg-surface text-fg-secondary-alt focus:outline-none focus:border-primary-500"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <option value="All">All Categories</option>
                  <option value="Identification">Identification</option>
                  <option value="Contract">Contract</option>
                  <option value="Financial">Financial</option>
                  <option value="Medical / Intake">Medical / Intake</option>
                  <option value="General">General</option>
                </select>

                <button
                  type="button"
                  onClick={() => setShowAddTemplateDrawer(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis font-medium text-xs rounded-xl transition-colors shadow-xs cursor-pointer"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Template</span>
                </button>
              </div>

              {/* Available Templates Grid */}
              <div className="grid grid-cols-2 gap-4">
                {filteredTemplates.length === 0 ? (
                  <div className="col-span-2 text-center py-12 text-fg-subtle-alt italic text-sm">
                    No matching document templates found. Click "+ Add Template" to upload one.
                  </div>
                ) : (
                  filteredTemplates.map((tpl) => (
                    <div
                      key={tpl.id}
                      onClick={() => setSelectedTemplate(tpl)}
                      className="p-4 border border-line-alt hover:border-primary-500 rounded-xl bg-surface hover:bg-primary-50/20 transition-all cursor-pointer shadow-xs flex flex-col justify-between group"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span
                            className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-primary-50 text-primary-fg-700"
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            {tpl.category}
                          </span>
                          <span className="text-[11px] text-fg-subtle-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                            {tpl.extractedFields.length} {"{fields}"}
                          </span>
                        </div>
                        <h4 className="font-bold text-sm text-fg-alt group-hover:text-primary-fg-600 transition-colors mb-1">
                          {tpl.name}
                        </h4>
                        <p className="text-xs text-fg-muted-alt line-clamp-2" style={{ fontFamily: "Outfit, sans-serif" }}>
                          {tpl.fileName || "template.docx"}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-3 mt-3 border-t border-line-subtle-alt text-xs">
                        <span className="text-fg-subtle-alt text-[11px]" style={{ fontFamily: "Outfit, sans-serif" }}>
                          Created {tpl.createdAt}
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-primary-fg-600 group-hover:translate-x-0.5 transition-transform">
                          Select Template <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            /* STEP 2: Generated PDF Preview Canvas */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedTemplate(null)}
                  className="text-xs font-semibold text-primary-fg-600 hover:underline flex items-center gap-1"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  ← Choose a different template
                </button>

                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 bg-success-50 text-success-fg-700 font-semibold rounded-lg flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified Field Merge
                  </span>
                  <span className="text-fg-subtle-alt">|</span>
                  <span className="text-fg-tertiary-alt font-medium">{selectedTemplate.name}</span>
                </div>
              </div>

              {/* Styled Document Sheet */}
              <div className="border border-line-alt rounded-2xl bg-surface shadow-md p-8 max-w-3xl mx-auto">
                {/* Document Body as-is */}
                <div className="overflow-x-auto max-w-full">
                  {/<[a-z][\s\S]*>/i.test(generateMergedText(selectedTemplate)) ? (
                    <div
                      className="prose prose-slate max-w-full text-fg leading-relaxed font-sans break-words [&_*]:max-w-full [&_table]:w-full [&_table]:table-auto [&_td]:break-all [&_th]:break-words [&_pre]:overflow-x-auto [&_code]:break-all"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                      dangerouslySetInnerHTML={{ __html: generateMergedText(selectedTemplate) }}
                    />
                  ) : (
                    <pre
                      className="whitespace-pre-wrap text-sm text-fg-soft-alt2 leading-relaxed font-sans break-words overflow-x-auto max-w-full"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {generateMergedText(selectedTemplate)}
                    </pre>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {selectedTemplate && (
          <div className="flex items-center justify-between p-4 border-t border-line-alt bg-surface-subtle flex-shrink-0">
            <button
              type="button"
              onClick={() => setSelectedTemplate(null)}
              className="px-4 py-2 border border-line-alt rounded-xl text-xs font-medium text-fg-tertiary-alt hover:bg-surface-muted-alt transition-colors"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Back to Templates
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toast.info(`Printing preview PDF for ${client.name}...`)}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-line-strong-alt bg-surface hover:bg-surface-subtle text-fg-secondary-alt text-xs font-medium rounded-xl transition-colors cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print PDF</span>
              </button>

              <button
                type="button"
                onClick={handleSaveGeneratedDocument}
                className="flex items-center gap-1.5 px-4 py-2 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis text-xs font-semibold rounded-xl transition-colors shadow-xs cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Save to Client Documents</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Document Template Drawer */}
      {showAddTemplateDrawer && (
        <AddDocumentTemplateDrawer
          isOpen={showAddTemplateDrawer}
          onClose={() => setShowAddTemplateDrawer(false)}
          onTemplateCreated={(newTpl) => {
            setSelectedTemplate(newTpl);
          }}
        />
      )}
    </div>
  );
}
