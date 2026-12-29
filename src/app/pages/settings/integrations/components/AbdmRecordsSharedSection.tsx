import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Edit2,
  FileText,
  Plus,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import PageTopBar from "../../../../components/layout/PageTopBar";
import {
  TableComponent,
  type TableColumn,
  type TableRowAction,
} from "../../../../components/ui/TableComponent";
import { Button } from "../../../../components/ui/Button";
import { Badge } from "../../../../components/ui/badge";
import { Modal } from "../../../../components/ui/Modal";
import { InfoTooltip } from "../../../../components/help/InfoTooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../../components/ui/dropdown-menu";
import {
  DOCUMENT_TEMPLATES_EVENT,
  getStoredDocumentTemplates,
  saveDocumentTemplate,
  type DocumentTemplate,
  type TemplateEntity,
} from "../../../../../lib/documentTemplatesStore";
import {
  ABDM_RECORD_MAPPING_EVENT,
  ABDM_RECORD_TYPES,
  findOwnerRecordType,
  getAbdmRecordTypeMapping,
  pruneDeletedTemplates,
  pruneDeletedTemplatesInStorage,
  saveAbdmRecordTypeMapping,
  setTemplateAbdmRecordType,
  type AbdmRecordType,
  type AbdmRecordTypeMapping,
} from "../../../../../lib/abdm/recordTypesMapping";

const ENTITY_OPTIONS: Array<{ id: TemplateEntity; label: string }> = [
  { id: "client", label: "Contact / Client" },
  { id: "process", label: "Process / Workflow" },
  { id: "appointment", label: "Appointment" },
  { id: "invoice", label: "Invoice" },
  { id: "claim", label: "Claim" },
];

interface LinkedTemplateRow {
  templateKey: string;
  template: DocumentTemplate;
  abhaCategory: AbdmRecordType;
}

export interface AbdmRecordsSharedSectionProps {
  orgId: string;
}

export default function AbdmRecordsSharedSection({
  orgId,
}: AbdmRecordsSharedSectionProps) {
  const [templateVersion, setTemplateVersion] = useState(0);

  useEffect(() => {
    const bump = () => setTemplateVersion((v) => v + 1);
    window.addEventListener(DOCUMENT_TEMPLATES_EVENT, bump);
    window.addEventListener(ABDM_RECORD_MAPPING_EVENT, bump);
    return () => {
      window.removeEventListener(DOCUMENT_TEMPLATES_EVENT, bump);
      window.removeEventListener(ABDM_RECORD_MAPPING_EVENT, bump);
    };
  }, []);

  const docTemplates: DocumentTemplate[] = useMemo(() => {
    void templateVersion;
    return getStoredDocumentTemplates();
  }, [templateVersion]);

  const docByKey = useMemo(
    () => new Map(docTemplates.map((d) => [`doc:${d.id}`, d])),
    [docTemplates]
  );

  const validKeys = useMemo(() => new Set(docByKey.keys()), [docByKey]);

  const [draftMapping, setDraftMapping] = useState<AbdmRecordTypeMapping>(() =>
    pruneDeletedTemplatesInStorage(orgId, validKeys)
  );

  // TopBar filter & search state
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Link Template Modal state
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [modalEntity, setModalEntity] = useState<TemplateEntity>("client");
  const [modalTemplateId, setModalTemplateId] = useState<string>("");
  const [modalAbhaCategory, setModalAbhaCategory] = useState<AbdmRecordType>("Prescription");

  // Sync when org changes, templates are deleted, or external drawer updates mapping
  useEffect(() => {
    const prunedSaved = pruneDeletedTemplatesInStorage(orgId, validKeys);
    setDraftMapping(prunedSaved);
  }, [orgId, validKeys, templateVersion]);

  const linkedRows: LinkedTemplateRow[] = useMemo(() => {
    const rows: LinkedTemplateRow[] = [];
    for (const rt of ABDM_RECORD_TYPES) {
      for (const k of draftMapping[rt] ?? []) {
        const tpl = docByKey.get(k);
        if (!tpl) continue;
        rows.push({ templateKey: k, template: tpl, abhaCategory: rt });
      }
    }
    return rows;
  }, [draftMapping, docByKey]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return linkedRows.filter((row) => {
      if (categoryFilter !== "all" && row.abhaCategory !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.template.name.toLowerCase().includes(q) ||
        row.abhaCategory.toLowerCase().includes(q) ||
        (row.template.entities || []).some((e) => e.toLowerCase().includes(q))
      );
    });
  }, [linkedRows, categoryFilter, searchQuery]);

  const entityTemplates = useMemo(() => {
    return docTemplates.filter((tpl) => {
      const ents = tpl.entities && tpl.entities.length > 0 ? tpl.entities : ["client"];
      return ents.includes(modalEntity);
    });
  }, [docTemplates, modalEntity]);

  useEffect(() => {
    if (!linkModalOpen) return;
    if (entityTemplates.length > 0 && !entityTemplates.some((t) => t.id === modalTemplateId)) {
      setModalTemplateId(entityTemplates[0].id);
    } else if (entityTemplates.length === 0) {
      setModalTemplateId("");
    }
  }, [linkModalOpen, entityTemplates, modalTemplateId]);

  const openLinkModal = () => {
    setModalEntity("client");
    setModalAbhaCategory(
      categoryFilter !== "all" ? (categoryFilter as AbdmRecordType) : "Prescription"
    );
    setLinkModalOpen(true);
  };

  const openEditModal = (row: LinkedTemplateRow) => {
    const ents =
      row.template.entities && row.template.entities.length > 0
        ? row.template.entities
        : ["client" as TemplateEntity];
    setModalEntity(ents[0]);
    setModalTemplateId(row.template.id);
    setModalAbhaCategory(row.abhaCategory);
    setLinkModalOpen(true);
  };

  const handleLinkTemplateConfirm = () => {
    if (!modalTemplateId) {
      toast.error("Select a document template first.");
      return;
    }
    const tpl = docTemplates.find((d) => d.id === modalTemplateId);
    if (!tpl) return;

    const next = saveAbdmRecordTypeMapping(
      orgId,
      setTemplateAbdmRecordType(draftMapping, `doc:${tpl.id}`, modalAbhaCategory)
    );
    if (tpl.category !== modalAbhaCategory) {
      saveDocumentTemplate({ ...tpl, category: modalAbhaCategory });
    }
    setDraftMapping(next);
    setLinkModalOpen(false);
    toast.success(`Linked "${tpl.name}" to ${modalAbhaCategory}`);
  };

  const handleUnlink = (templateKey: string) => {
    const next = saveAbdmRecordTypeMapping(
      orgId,
      setTemplateAbdmRecordType(draftMapping, templateKey, null)
    );
    setDraftMapping(next);
    toast.success("Unlinked template from ABHA");
  };

  const columns: TableColumn<LinkedTemplateRow>[] = useMemo(
    () => [
      {
        id: "name",
        header: "Document Template",
        render: (row) => (
          <div className="min-w-0">
            <p className="text-xs font-semibold text-fg truncate">{row.template.name}</p>
            {row.template.category && row.template.category !== row.abhaCategory && (
              <p className="text-[10px] text-fg-muted truncate">
                Current category: {row.template.category}
              </p>
            )}
          </div>
        ),
      },
      {
        id: "entities",
        header: "Entity",
        render: (row) => {
          const ents =
            row.template.entities && row.template.entities.length > 0
              ? row.template.entities
              : ["client"];
          return (
            <div className="flex flex-wrap gap-1">
              {ents.map((e) => (
                <Badge key={e} variant="outline" className="text-[10px] capitalize">
                  {e}
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        id: "abhaCategory",
        header: "ABHA Category",
        render: (row) => (
          <Badge variant="outline" className="text-[11px] font-medium">
            {row.abhaCategory}
          </Badge>
        ),
      },
    ],
    []
  );

  const rowActions: TableRowAction<LinkedTemplateRow>[] = useMemo(
    () => [
      {
        label: "Edit",
        icon: <Edit2 className="w-3.5 h-3.5" />,
        onClick: (row) => openEditModal(row),
      },
      {
        label: "Unlink",
        icon: <Unlink className="w-3.5 h-3.5" />,
        isDanger: true,
        onClick: (row) => handleUnlink(row.templateKey),
      },
    ],
    []
  );

  const modes = useMemo(
    () => [
      { id: "all", label: "All Categories", badge: linkedRows.length },
      ...ABDM_RECORD_TYPES.map((rt) => ({
        id: rt,
        label: rt,
        badge: (draftMapping[rt] ?? []).length || undefined,
      })),
    ],
    [linkedRows.length, draftMapping]
  );

  const selectedModalOwner = modalTemplateId
    ? findOwnerRecordType(draftMapping, `doc:${modalTemplateId}`)
    : undefined;

  return (
    <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-fg-tertiary" />
          <span className="text-xs font-bold uppercase tracking-wider text-fg-tertiary">
            Records shared to ABHA
          </span>
          <InfoTooltip text="Link Document templates to ABHA record categories. Changes apply only to appointments and documents created afterwards." />
        </div>
        <span className="text-[11px] text-fg-muted">
          Changes apply only to appointments and documents created afterwards.
        </span>
      </div>

      {docTemplates.length === 0 ? (
        <div className="border border-dashed border-line rounded-xl p-6 text-center space-y-1 bg-surface-subtle/30">
          <p className="text-xs font-semibold text-fg">No document templates yet</p>
          <p className="text-[11px] text-fg-muted">
            Create a document template first, then link it to an ABHA category here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <PageTopBar
            leftElement={
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="h-9 px-3 rounded-full border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg inline-flex items-center gap-2 cursor-pointer shrink-0"
                  >
                    <span className="truncate max-w-[140px]">
                      {categoryFilter === "all" ? "All Categories" : categoryFilter}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-surface-subtle text-fg-muted border border-line tabular-nums">
                      {categoryFilter === "all"
                        ? linkedRows.length
                        : (draftMapping[categoryFilter as AbdmRecordType] ?? []).length}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  className="w-56 max-h-64 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[700]"
                >
                  {modes.map((m) => {
                    const active = categoryFilter === m.id;
                    return (
                      <DropdownMenuItem
                        key={m.id}
                        onClick={() => setCategoryFilter(m.id)}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                          active
                            ? "bg-primary-50 text-primary-fg-700 font-semibold"
                            : "text-fg-secondary hover:bg-surface-subtle"
                        }`}
                      >
                        <span className="truncate">{m.label}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {m.badge !== undefined && (
                            <span className="text-[10px] text-fg-muted tabular-nums">
                              {m.badge}
                            </span>
                          )}
                          {active && <Check className="w-3.5 h-3.5" />}
                        </div>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            }
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search linked document templates..."
            primaryAction={{
              label: "Link Template",
              icon: <Plus className="w-3.5 h-3.5" />,
              onClick: openLinkModal,
            }}
          />

          <TableComponent
            data={filteredRows}
            columns={columns}
            rowActions={rowActions}
            getRowId={(r) => r.templateKey}
            emptyMessage="No document templates linked to ABHA yet. Click Link Template to add one."
          />
        </div>
      )}

      <Modal
        isOpen={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        maxWidth="md"
        title="Link Template to ABHA"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setLinkModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!modalTemplateId}
              onClick={handleLinkTemplateConfirm}
            >
              Link Template
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg-secondary">
              Entity
            </label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">
                    {ENTITY_OPTIONS.find((o) => o.id === modalEntity)?.label ?? modalEntity}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-72 p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[10010]"
              >
                {ENTITY_OPTIONS.map((opt) => (
                  <DropdownMenuItem
                    key={opt.id}
                    onClick={() => setModalEntity(opt.id)}
                    className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                      modalEntity === opt.id
                        ? "bg-primary-50 text-primary-fg-700 font-semibold"
                        : "text-fg-secondary hover:bg-surface-subtle"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {modalEntity === opt.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg-secondary">
              Document Template
            </label>
            {entityTemplates.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line p-3 text-xs text-fg-muted">
                No document templates available for this entity.
              </div>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate">
                      {entityTemplates.find((t) => t.id === modalTemplateId)?.name ??
                        "Select document template"}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  className="w-80 max-h-60 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[10010]"
                >
                  {entityTemplates.map((tpl) => {
                    const owner = findOwnerRecordType(draftMapping, `doc:${tpl.id}`);
                    const active = modalTemplateId === tpl.id;
                    return (
                      <DropdownMenuItem
                        key={tpl.id}
                        onClick={() => setModalTemplateId(tpl.id)}
                        className={`flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-lg cursor-pointer ${
                          active
                            ? "bg-primary-50 text-primary-fg-700 font-semibold"
                            : "text-fg-secondary hover:bg-surface-subtle"
                        }`}
                      >
                        <span className="truncate">{tpl.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {owner && (
                            <span className="text-[10px] text-fg-muted">{owner}</span>
                          )}
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </div>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {selectedModalOwner && (
              <p className="text-[11px] text-warning-fg-700">
                Currently linked to <span className="font-semibold">{selectedModalOwner}</span> — linking will change its ABHA category.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg-secondary">
              ABHA Category
            </label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">{modalAbhaCategory}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-72 max-h-60 overflow-y-auto p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[10010]"
              >
                {ABDM_RECORD_TYPES.map((rt) => (
                  <DropdownMenuItem
                    key={rt}
                    onClick={() => setModalAbhaCategory(rt)}
                    className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                      modalAbhaCategory === rt
                        ? "bg-primary-50 text-primary-fg-700 font-semibold"
                        : "text-fg-secondary hover:bg-surface-subtle"
                    }`}
                  >
                    <span>{rt}</span>
                    {modalAbhaCategory === rt && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </Modal>
    </div>
  );
}
