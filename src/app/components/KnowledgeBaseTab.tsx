import React, { useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Edit,
  FileText,
  Link as LinkIcon,
  Type,
  Info,
  Upload,
  Database,
  AlertCircle,
  Play,
} from "lucide-react";
import { Tooltip } from "./ui/Tooltip";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Modal } from "./ui/Modal";
import { toast } from "sonner";

export type KnowledgeSourceType = "text" | "document" | "url";

export interface KnowledgeTextSource {
  id: string;
  type: "text";
  title: string;
  content: string;
}

export interface KnowledgeDocumentSource {
  id: string;
  type: "document";
  fileName: string;
  fileSizeLabel: string;
  fileUrl?: string;
}

export interface KnowledgeUrlSource {
  id: string;
  type: "url";
  url: string;
  label?: string;
  scopeNote: "single-page-only";
  status?: "pending" | "indexed" | "failed";
}

export type KnowledgeSource =
  | KnowledgeTextSource
  | KnowledgeDocumentSource
  | KnowledgeUrlSource;

export interface KnowledgeBase {
  id: string;
  name: string;
  description?: string;
  sources: KnowledgeSource[];
  createdAt: string;
}

interface KnowledgeBaseTabProps {
  processName?: string;
  stageName?: string;
  knowledgeBases: KnowledgeBase[];
  onKnowledgeBasesChange: (knowledgeBases: KnowledgeBase[]) => void;
}

const genId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const SOURCE_TYPE_META: Record<
  KnowledgeSourceType,
  { label: string; icon: React.ReactNode; tooltip: string }
> = {
  text: {
    label: "Text",
    icon: <Type className="w-4 h-4 text-fg-on-emphasis" />,
    tooltip: "Type or paste raw text for the AI to use as-is.",
  },
  document: {
    label: "Document",
    icon: <FileText className="w-4 h-4 text-fg-on-emphasis" />,
    tooltip: "Upload a PDF, DOCX, TXT, or CSV file for the AI to reference.",
  },
  url: {
    label: "URL",
    icon: <LinkIcon className="w-4 h-4 text-fg-on-emphasis" />,
    tooltip: "AI reads only this exact page — it won't crawl other pages.",
  },
};

const KnowledgeBaseCard: React.FC<{
  kb: KnowledgeBase;
  onEdit: () => void;
  onDelete: () => void;
}> = ({ kb, onEdit, onDelete }) => {
  const textCount = kb.sources.filter((s) => s.type === "text").length;
  const docCount = kb.sources.filter((s) => s.type === "document").length;
  const urlCount = kb.sources.filter((s) => s.type === "url").length;

  return (
    <div className="rounded-xl border border-line-alt bg-surface p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: "var(--primary-50)" }}
          >
            <Database className="w-5 h-5" style={{ color: "var(--primary-fg-600-alt)" }} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-sm font-bold truncate"
                style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}
              >
                {kb.name}
              </span>
              <span
                className="text-[11px] px-2 py-0.5 rounded-full bg-surface-muted-alt text-fg-muted-alt font-mono"
                title="Knowledge Base ID"
              >
                {kb.id}
              </span>
            </div>
            {kb.description && (
              <p
                className="text-xs mt-0.5 truncate max-w-md"
                style={{ color: "var(--fg-muted-alt2)", fontFamily: "Outfit, sans-serif" }}
              >
                {kb.description}
              </p>
            )}
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              {textCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-fg-muted-alt">
                  <Type className="w-3.5 h-3.5" /> {textCount} text
                </span>
              )}
              {docCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-fg-muted-alt">
                  <FileText className="w-3.5 h-3.5" /> {docCount} document
                  {docCount > 1 ? "s" : ""}
                </span>
              )}
              {urlCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-fg-muted-alt">
                  <LinkIcon className="w-3.5 h-3.5" /> {urlCount} URL
                  {urlCount > 1 ? "s" : ""}
                </span>
              )}
              {kb.sources.length === 0 && (
                <span className="text-xs italic text-fg-subtle-alt">
                  No material added yet
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <Tooltip text="Edit">
            <button
              onClick={onEdit}
              className="p-1.5 rounded hover:bg-surface-muted-alt transition-colors"
            >
              <Edit className="w-4 h-4 text-fg-muted-alt" />
            </button>
          </Tooltip>
          <Tooltip text="Delete">
            <button
              onClick={onDelete}
              className="p-1.5 rounded hover:bg-danger-50 transition-colors"
            >
              <Trash2 className="w-4 h-4 text-danger-fg-500" />
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  );
};

/**
 * Create/edit modal.
 */
const KnowledgeBaseEditor: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  initialKb: KnowledgeBase | null;
  knowledgeBases: KnowledgeBase[];
  onSave: (kb: KnowledgeBase) => void;
}> = ({ isOpen, onClose, initialKb, knowledgeBases, onSave }) => {
  const isEditing = !!initialKb;
  const [kbId, setKbId] = useState<string>(initialKb?.id ?? "");
  const [kbName, setKbName] = useState(initialKb?.name ?? "");
  const [kbDescription, setKbDescription] = useState(initialKb?.description ?? "");
  
  const [addSourceType, setAddSourceType] = useState<KnowledgeSourceType>(() => {
    return initialKb?.sources?.[0]?.type ?? "text";
  });

  const [textContent, setTextContent] = useState(() => {
    return initialKb?.sources?.[0]?.type === "text"
      ? (initialKb.sources[0] as KnowledgeTextSource).content
      : "";
  });

  const [urlValue, setUrlValue] = useState(() => {
    return initialKb?.sources?.[0]?.type === "url"
      ? (initialKb.sources[0] as KnowledgeUrlSource).url
      : "";
  });

  const [documentSource, setDocumentSource] = useState<KnowledgeDocumentSource | null>(() => {
    return initialKb?.sources?.[0]?.type === "document"
      ? (initialKb.sources[0] as KnowledgeDocumentSource)
      : null;
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (files.length > 1) {
      toast.error("Only one document can be attached — please select a single file");
    }
    const file = files[0];
    const newSource: KnowledgeDocumentSource = {
      id: genId("src"),
      type: "document",
      fileName: file.name,
      fileSizeLabel: formatBytes(file.size),
    };
    setDocumentSource(newSource);
  };

  const handleSaveKb = () => {
    if (!kbName.trim()) {
      toast.error("Please give this Knowledge Base a name");
      return;
    }
    const trimmedId = kbId.trim();
    let finalId = trimmedId;
    if (finalId) {
      finalId = finalId
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_-]/g, "");
    }
    if (!finalId) {
      finalId = genId("kb");
    }

    const isDuplicate = knowledgeBases.some(
      (kb) => kb.id === finalId && kb.id !== initialKb?.id
    );
    if (isDuplicate) {
      toast.error("This Knowledge Base ID is already in use");
      return;
    }

    let finalSource: KnowledgeSource;
    if (addSourceType === "text") {
      if (!textContent.trim()) {
        toast.error("Please add content for the text source");
        return;
      }
      const content = textContent.trim();
      const derivedTitle = content.slice(0, 40) + (content.length > 40 ? "..." : "");
      finalSource = {
        id: initialKb?.sources?.[0]?.id ?? genId("src"),
        type: "text",
        title: derivedTitle,
        content: content,
      };
    } else if (addSourceType === "url") {
      const trimmedUrl = urlValue.trim();
      if (!trimmedUrl) {
        toast.error("Please enter a URL");
        return;
      }
      let normalized = trimmedUrl;
      if (!/^https?:\/\//i.test(normalized)) {
        normalized = `https://${normalized}`;
      }
      try {
        new URL(normalized);
      } catch {
        toast.error("Please enter a valid URL");
        return;
      }
      finalSource = {
        id: initialKb?.sources?.[0]?.id ?? genId("src"),
        type: "url",
        url: normalized,
        scopeNote: "single-page-only",
        status: "pending",
      };
    } else if (addSourceType === "document") {
      if (!documentSource) {
        toast.error("Please upload a document");
        return;
      }
      finalSource = documentSource;
    } else {
      toast.error("Please select a material type and configure a source");
      return;
    }

    const hadExisting = initialKb?.sources && initialKb.sources.length > 0;
    const isChangingTypeOrContent = !hadExisting || 
      initialKb?.sources?.[0]?.type !== finalSource.type ||
      (finalSource.type === "text" && (initialKb?.sources?.[0] as KnowledgeTextSource).content !== textContent.trim()) ||
      (finalSource.type === "url" && (initialKb?.sources?.[0] as KnowledgeUrlSource).url !== finalSource.url) ||
      (finalSource.type === "document" && (initialKb?.sources?.[0] as KnowledgeDocumentSource).fileName !== finalSource.fileName);

    const kb: KnowledgeBase = {
      id: finalId,
      name: kbName.trim(),
      description: kbDescription.trim() || undefined,
      sources: [finalSource],
      createdAt: initialKb?.createdAt ?? new Date().toISOString(),
    };

    onSave(kb);
    if (isEditing && isChangingTypeOrContent) {
      toast.success("Replaced existing material with new content");
    } else {
      toast.success(isEditing ? "Knowledge Base updated" : "Knowledge Base created");
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Knowledge Base" : "Create Knowledge Base"}
      maxWidth="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSaveKb}>
            {isEditing ? "Save Changes" : "Create Knowledge Base"}
          </Button>
        </>
      }
    >
      <div className="space-y-5 max-h-[65vh] overflow-y-auto pr-1">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <label
                className="text-sm font-medium"
                style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}
              >
                Knowledge Base Name
              </label>
            </div>
            <Input
              value={kbName}
              onChange={(e) => setKbName(e.target.value)}
              placeholder="e.g. Insurance Policy FAQs"
            />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-2">
              <label
                className="text-sm font-medium"
                style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}
              >
                Knowledge Base ID
              </label>
            </div>
            <Input
              value={kbId}
              onChange={(e) => setKbId(e.target.value)}
              placeholder="e.g. kb_insurance_faqs"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2 mb-2">
            <label
              className="text-sm font-medium"
              style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}
            >
              Description (optional)
            </label>
          </div>
          <textarea
            value={kbDescription}
            onChange={(e) => setKbDescription(e.target.value)}
            placeholder="What kind of information does this knowledge base cover?"
            className="w-full px-4 py-2.5 bg-input-background border border-input rounded-lg resize-none text-sm"
            style={{ fontFamily: "Outfit, sans-serif", minHeight: "70px" }}
          />
        </div>

        <div className="rounded-xl border border-line-alt overflow-hidden">
          <div className="px-4 py-3 bg-surface-subtle border-b border-line-alt">
            <span
              className="text-sm font-semibold"
              style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}
            >
              Add Material
            </span>
          </div>
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(SOURCE_TYPE_META) as KnowledgeSourceType[]).map((type) => {
                const meta = SOURCE_TYPE_META[type];
                const active = addSourceType === type;
                return (
                  <Tooltip key={type} text={meta.tooltip} placement="top">
                    <button
                      type="button"
                      onClick={() => setAddSourceType(type)}
                      className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${active
                          ? "border-primary-600 bg-primary-50 text-primary-fg-700"
                          : "border-line-alt bg-surface text-fg-tertiary-alt hover:border-primary-300"
                        }`}
                      style={{ fontFamily: "DM Sans, sans-serif" }}
                    >
                      <div
                        className="w-6 h-6 rounded flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: active ? "#2563EB" : "#94A3B8" }}
                      >
                        {meta.icon}
                      </div>
                      {meta.label}
                    </button>
                  </Tooltip>
                );
              })}
            </div>

            {addSourceType === "text" && (
              <div className="space-y-3 pt-2">
                <div>
                  <textarea
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    placeholder="Paste or type the reference text here..."
                    className="w-full px-3 py-2.5 bg-surface border border-line-alt rounded-lg resize-none text-sm"
                    style={{ fontFamily: "Outfit, sans-serif", minHeight: "90px" }}
                  />
                </div>
              </div>
            )}

            {addSourceType === "document" && (
              <div className="pt-2">
                <label className="text-xs font-semibold text-fg-tertiary-alt mb-2 block">
                  Upload document
                </label>
                {documentSource ? (
                  <div className="flex items-center justify-between p-3 rounded-lg border border-line-alt bg-surface">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-8 h-8 rounded-md flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: "var(--primary-600-alt)" }}
                      >
                        <FileText className="w-4 h-4 text-fg-on-emphasis" />
                      </div>
                      <div className="min-w-0">
                        <p
                          className="text-sm font-semibold truncate"
                          style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}
                        >
                          {documentSource.fileName}
                        </p>
                        <p className="text-xs text-fg-muted-alt">{documentSource.fileSizeLabel}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDocumentSource(null)}
                      className="p-1.5 rounded hover:bg-danger-50 text-danger-fg-500 transition-colors flex-shrink-0"
                      title="Remove document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple={false}
                      accept=".pdf,.doc,.docx,.txt,.csv"
                      onChange={(e) => handleFilesSelected(e.target.files)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className="border-2 border-dashed border-primary-300 rounded-lg bg-primary-50 p-6 text-center">
                      <Upload className="w-7 h-7 text-primary-fg-600 mx-auto mb-2" />
                      <p className="text-sm text-fg-secondary-alt">
                        Click or drag files here to upload
                      </p>
                      <p className="text-xs text-fg-subtle-alt mt-1">
                        PDF, DOCX, TXT, or CSV
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {addSourceType === "url" && (
              <div className="space-y-3 pt-2">
                <Input
                  value={urlValue}
                  onChange={(e) => setUrlValue(e.target.value)}
                  placeholder="https://example.com/faq"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};

const KnowledgeBaseHowItWorksModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => (
  <Modal isOpen={isOpen} onClose={onClose} title="How Knowledge Base Works">
    <div className="space-y-4">
      <div className="aspect-video bg-muted rounded-xl flex items-center justify-center">
        <div className="text-center">
          <Play className="w-16 h-16 mx-auto mb-3" style={{ color: "var(--fg-muted-alt2)" }} />
          <p style={{ color: "var(--fg-muted-alt2)", fontFamily: "Outfit, sans-serif" }}>
            Video tutorial placeholder
          </p>
          <p className="text-sm mt-1" style={{ color: "var(--fg-muted-alt2)", fontFamily: "Outfit, sans-serif" }}>
            Embedded video would appear here
          </p>
        </div>
      </div>
      <div className="space-y-2">
        <h4 className="font-semibold" style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}>
          Helping the AI answer caller questions
        </h4>
        <p className="text-sm" style={{ color: "var(--fg-muted-alt2)", fontFamily: "Outfit, sans-serif" }}>
          Anything you attach here — text, documents, or a page URL — becomes
          reference material the AI can pull from only while it's active in
          this stage. Instead of guessing or giving a generic answer, the AI
          checks this material first, so callers get accurate, stage-specific
          responses.
        </p>
      </div>
    </div>
  </Modal>
);

const KnowledgeBaseTab: React.FC<KnowledgeBaseTabProps> = ({
  knowledgeBases,
  onKnowledgeBasesChange,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingKb, setEditingKb] = useState<KnowledgeBase | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [kbToDelete, setKbToDelete] = useState<KnowledgeBase | null>(null);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const openCreate = () => {
    setEditingKb(null);
    setEditorOpen(true);
  };

  const openEdit = (kb: KnowledgeBase) => {
    setEditingKb(kb);
    setEditorOpen(true);
  };

  const handleSaveKb = (kb: KnowledgeBase) => {
    const exists = knowledgeBases.some((k) => k.id === kb.id);
    if (exists) {
      onKnowledgeBasesChange(knowledgeBases.map((k) => (k.id === kb.id ? kb : k)));
    } else {
      onKnowledgeBasesChange([...knowledgeBases, kb]);
    }
  };

  const confirmDelete = (kb: KnowledgeBase) => {
    setKbToDelete(kb);
    setShowDeleteConfirm(true);
  };

  const handleDelete = () => {
    if (!kbToDelete) return;
    onKnowledgeBasesChange(knowledgeBases.filter((k) => k.id !== kbToDelete.id));
    setShowDeleteConfirm(false);
    setKbToDelete(null);
    toast.success("Knowledge Base deleted");
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-line-alt bg-gradient-to-br from-surface-subtle to-surface p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: "var(--primary-50)" }}
            >
              <Database className="w-5 h-5" style={{ color: "var(--primary-fg-600-alt)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="text-lg font-bold"
                  style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}
                >
                  Knowledge Base
                </h3>
                <button
                  onClick={() => setShowHowItWorks(true)}
                  className="text-sm font-semibold text-primary-fg-600 hover:text-primary-fg-700 hover:underline underline-offset-2 transition-colors flex-shrink-0"
                  style={{ fontFamily: "DM Sans, sans-serif" }}
                >
                  How it works
                </button>
              </div>
              <p
                className="text-xs text-fg-muted-alt mt-1"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Give the AI reference material to use only in this stage.
              </p>
            </div>
          </div>
          <Tooltip text="Create a new Knowledge Base">
            <button
              onClick={openCreate}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-primary-600 hover:bg-primary-700 transition-all shadow-md hover:shadow-lg flex-shrink-0"
            >
              <Plus className="w-5 h-5 text-fg-on-emphasis" />
            </button>
          </Tooltip>
        </div>
      </div>

      {knowledgeBases.length === 0 ? (
        <div className="text-center py-14 border-2 border-dashed border-line-alt rounded-2xl">
          <div className="w-14 h-14 rounded-full bg-surface-muted-alt flex items-center justify-center mx-auto mb-4">
            <Database className="w-7 h-7 text-fg-subtle-alt" />
          </div>
          <h4
            className="text-base font-semibold mb-1"
            style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}
          >
            No Knowledge Bases yet
          </h4>
          <p
            className="text-sm max-w-sm mx-auto mb-4"
            style={{ color: "var(--fg-muted-alt2)", fontFamily: "Outfit, sans-serif" }}
          >
            Create one to give the AI reference material for this stage.
          </p>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis rounded-lg text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Knowledge Base
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {knowledgeBases.map((kb) => (
            <KnowledgeBaseCard
              key={kb.id}
              kb={kb}
              onEdit={() => openEdit(kb)}
              onDelete={() => confirmDelete(kb)}
            />
          ))}
        </div>
      )}

      <KnowledgeBaseEditor
        key={editorOpen ? (editingKb?.id ?? "new") : "closed"}
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        initialKb={editingKb}
        knowledgeBases={knowledgeBases}
        onSave={handleSaveKb}
      />

      <KnowledgeBaseHowItWorksModal
        isOpen={showHowItWorks}
        onClose={() => setShowHowItWorks(false)}
      />

      <Modal
        isOpen={showDeleteConfirm}
        onClose={() => {
          setShowDeleteConfirm(false);
          setKbToDelete(null);
        }}
        title="Delete Knowledge Base"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteConfirm(false);
                setKbToDelete(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-center">
            <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-destructive" />
            </div>
          </div>
          <div className="text-center space-y-2">
            <p className="text-base" style={{ color: "var(--fg-max-alt)", fontFamily: "DM Sans, sans-serif" }}>
              Are you sure you want to delete this Knowledge Base?
            </p>
            <div className="bg-destructive/5 border border-destructive/20 rounded-xl p-4">
              <p className="font-semibold text-destructive" style={{ fontFamily: "DM Sans, sans-serif" }}>
                {kbToDelete?.name}
              </p>
            </div>
          </div>
          <p className="text-sm text-center" style={{ color: "var(--fg-muted-alt2)", fontFamily: "Outfit, sans-serif" }}>
            This will permanently remove all attached material, and the AI
            will no longer have access to it for this stage.
          </p>
        </div>
      </Modal>
    </div>
  );
};

export default KnowledgeBaseTab;