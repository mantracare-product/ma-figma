import React, { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import {
  QrCode,
  X,
  Plus,
  Trash2,
  Download,
  Copy,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { InfoTooltip } from "../help/InfoTooltip";
import BookingSelect from "../appointments/booking/BookingSelect";
import {
  ClientPortalQRCode,
  QRWorkflowMapping,
  getQRMappings,
  getQRTaskTemplateIds,
  withLegacyFields,
  validateQRForm,
} from "../../../lib/clientPortalSettingsStore";

interface QRDetailDrawerProps {
  isOpen: boolean;
  mode: "create" | "edit";
  qr: ClientPortalQRCode | null;
  orgId: string;
  clientWorkflows: any[];
  taskTemplates: any[];
  onClose: () => void;
  onSave: (
    payload: Omit<ClientPortalQRCode, "id" | "createdAt">,
    editingId: string | null
  ) => void;
}

const slugify = (val: string) =>
  val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export default function QRDetailDrawer({
  isOpen,
  mode,
  qr,
  orgId,
  clientWorkflows,
  taskTemplates,
  onClose,
  onSave,
}: QRDetailDrawerProps) {
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  // 4 settings:
  // Basic: 1. QR name, 2. Default login (phone | email)
  // Advanced: 3. Auto-assign process (mappings), 4. Auto-assign task (taskIds)
  const [name, setName] = useState("");
  const [defaultLoginMethod, setDefaultLoginMethod] = useState<"phone" | "email">("phone");
  const [mappings, setMappings] = useState<QRWorkflowMapping[]>([]);
  const [taskIds, setTaskIds] = useState<string[]>([]);

  const [advOpen, setAdvOpen] = useState(true);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; workflows?: string }>({});

  const attemptClose = () => {
    if (isDirty) {
      const ok = window.confirm("You have unsaved changes. Discard and close?");
      if (!ok) return;
    }
    onClose();
  };

  // Focus trap + Esc handling + return focus on close
  useEffect(() => {
    if (!isOpen) return;
    openerRef.current = document.activeElement as HTMLElement | null;

    const focusFirst = () => {
      const el = drawerRef.current;
      if (!el) return;
      const firstInput = el.querySelector<HTMLElement>(
        'input:not([disabled]), select:not([disabled]), button:not([disabled])'
      );
      firstInput?.focus();
    };
    const timer = setTimeout(focusFirst, 20);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        attemptClose();
        return;
      }
      if (e.key === "Tab" && drawerRef.current) {
        const focusables = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      openerRef.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Initialize form state when opened
  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setIsDirty(false);
    setAdvOpen(true);

    if (mode === "edit" && qr) {
      setName(qr.name || "");
      setDefaultLoginMethod(qr.defaultLoginMethod === "email" ? "email" : "phone");
      setMappings(getQRMappings(qr));
      setTaskIds(getQRTaskTemplateIds(qr));
    } else {
      const firstWf = clientWorkflows[0];
      const initStage = firstWf?.stages?.find((s: any) => s.isInitial) || firstWf?.stages?.[0];
      setName("");
      setDefaultLoginMethod("phone");
      setMappings(
        firstWf
          ? [
              {
                pipelineId: firstWf.id,
                pipelineName: firstWf.name,
                stageId: initStage?.id,
                stageName: initStage?.name,
                taskTemplateIds: [],
              },
            ]
          : []
      );
      setTaskIds([]);
    }
  }, [isOpen, mode, qr, clientWorkflows]);

  const qrUrl = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const qrId = qr?.id || "preview";
    const pipeline = mappings[0]?.pipelineId || "";
    const params = new URLSearchParams({ qr: qrId, org: orgId, pipeline });
    return `${origin}/patient/register?${params.toString()}`;
  }, [qr?.id, orgId, mappings]);

  const qrPath = useMemo(() => {
    const qrId = qr?.id || "preview";
    const pipeline = mappings[0]?.pipelineId || "";
    const params = new URLSearchParams({ qr: qrId, org: orgId, pipeline });
    return `/patient/register?${params.toString()}`;
  }, [qr?.id, orgId, mappings]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(qrUrl, {
      width: 192,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setPreviewDataUrl(url);
      })
      .catch(() => {
        if (active) setPreviewDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [isOpen, qrUrl]);

  useEffect(() => {
    if (!downloadMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [downloadMenuOpen]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadPng = async () => {
    setDownloadMenuOpen(false);
    try {
      const dataUrl = await QRCode.toDataURL(qrUrl, {
        width: 600,
        margin: 2,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `${slugify(name || "contact-portal")}-qr.png`;
      link.click();
    } catch {
      // ignore
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadMenuOpen(false);
    try {
      const dataUrl = await QRCode.toDataURL(qrUrl, {
        width: 600,
        margin: 2,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text(name.trim() || "Contact Portal QR", 105, 40, { align: "center" });
      doc.addImage(dataUrl, "PNG", 55, 55, 100, 100);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text("Scan this QR code to check in and complete registration.", 105, 168, {
        align: "center",
      });
      doc.save(`${slugify(name || "contact-portal")}-qr.pdf`);
    } catch {
      // ignore
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateQRForm({ name, workflowCount: mappings.length });
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.workflows) return;

    const payload = withLegacyFields({
      ...(mode === "edit" && qr ? qr : {}),
      name: name.trim(),
      defaultLoginMethod,
      workflows: mappings.map((m) => ({ ...m, taskTemplateIds: [] })),
      taskTemplateIds: Array.from(new Set(taskIds.filter(Boolean))),
      isActive: qr?.isActive ?? true,
      scanCount: qr?.scanCount ?? 0,
    });

    onSave(payload, mode === "edit" && qr ? qr.id : null);
  };

  const availableWfs = clientWorkflows.filter(
    (wf) => !mappings.some((m) => m.pipelineId === wf.id)
  );
  const availableTpls = taskTemplates.filter((t) => !taskIds.includes(t.id));

  const handleAddWorkflowRow = () => {
    const nextWf = availableWfs[0];
    if (!nextWf) return;
    const initSt = nextWf.stages?.find((s: any) => s.isInitial) || nextWf.stages?.[0];
    setMappings((prev) => [
      ...prev,
      {
        pipelineId: nextWf.id,
        pipelineName: nextWf.name,
        stageId: initSt?.id,
        stageName: initSt?.name,
        taskTemplateIds: [],
      },
    ]);
    setErrors((prev) => ({ ...prev, workflows: undefined }));
    setIsDirty(true);
  };

  const handleAddTaskRow = () => {
    const nextTpl = availableTpls[0];
    if (!nextTpl) return;
    setTaskIds((prev) => [...prev, nextTpl.id]);
    setIsDirty(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div className="fixed inset-0" onClick={attemptClose} aria-hidden="true" />

      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={mode === "create" ? "Create QR code" : qr?.name || "Edit QR code"}
        className="relative z-10 w-full sm:w-[580px] h-full bg-[var(--background)] border-l border-[var(--border)] shadow-2xl flex flex-col"
        style={{ fontFamily: "DM Sans, sans-serif" }}
      >
        {/* Outside-Left Close Capsule (matches other drawers) */}
        <div className="absolute top-4 -left-10 z-50 hidden sm:flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={attemptClose}
            className="w-10 h-10 rounded-l-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] shadow-lg flex items-center justify-center transition-colors cursor-pointer"
            title="Close (Esc)"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Header */}
        <div className="bg-[var(--card)] border-b border-[var(--border)] px-6 py-5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-xl border border-[var(--border)] bg-white p-1.5 flex items-center justify-center shrink-0">
              {previewDataUrl ? (
                <img src={previewDataUrl} alt="QR preview" className="w-full h-full object-contain" />
              ) : (
                <QrCode className="w-7 h-7 text-[var(--muted-foreground)]" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                className="text-[20px] font-semibold text-[var(--foreground)] truncate"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {mode === "create" ? "Create QR code" : name || qr?.name || "QR code"}
              </h2>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                {mode === "create"
                  ? "Configure login default and auto-assignments"
                  : `Created ${qr?.createdAt || "—"} · ${qr?.scanCount ?? 0} scans`}
              </p>
            </div>
          </div>

          {/* Mobile-only close fallback */}
          <button
            type="button"
            onClick={attemptClose}
            aria-label="Close drawer"
            className="sm:hidden w-9 h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form id="qr-detail-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Section 1: BASIC */}
          <section className="bg-[var(--card)] rounded-[20px] border border-[var(--border)] p-6 space-y-5">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted-foreground)]">
              Basic
            </h3>

            {/* 1. QR name */}
            <div>
              <label htmlFor="qr-drawer-name" className="flex items-center gap-1.5 text-xs font-semibold text-[var(--foreground)] mb-1.5">
                <span>QR name <span className="text-[var(--danger-fg)]">*</span></span>
                <InfoTooltip text="A label to identify where this QR code is placed (e.g. Main Reception Desk)." />
              </label>
              <input
                id="qr-drawer-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setIsDirty(true);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="e.g. Main Reception Desk"
                className={`w-full h-10 px-3.5 rounded-[10px] border bg-[var(--card)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]/30 ${
                  errors.name ? "border-[var(--danger-fg)]" : "border-[var(--border)] focus:border-[var(--primary)]"
                }`}
              />
              {errors.name && <p className="text-xs text-[var(--danger-fg)] mt-1">{errors.name}</p>}
            </div>

            {/* 2. Default login (via Phone or Email) */}
            <div>
              <label htmlFor="qr-drawer-login" className="flex items-center gap-1.5 text-xs font-semibold text-[var(--foreground)] mb-1.5">
                <span>Default login</span>
                <InfoTooltip text="Choose whether contacts sign in using their phone number or email address by default after scanning." />
              </label>
              <BookingSelect
                id="qr-drawer-login"
                label="Default login"
                value={defaultLoginMethod}
                onChange={(val) => {
                  setDefaultLoginMethod(val as "phone" | "email");
                  setIsDirty(true);
                }}
                options={[
                  { value: "phone", label: "Via Phone" },
                  { value: "email", label: "Via Email" },
                ]}
              />
            </div>
          </section>

          {/* Section 2: ADVANCED SETTINGS */}
          <section className="bg-[var(--card)] rounded-[20px] border border-[var(--border)] overflow-hidden">
            <button
              type="button"
              aria-expanded={advOpen}
              onClick={() => setAdvOpen((v) => !v)}
              className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[var(--hover)] cursor-pointer"
            >
              <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted-foreground)]">
                Advanced Settings
              </span>
              {advOpen ? (
                <ChevronUp className="w-4 h-4 text-[var(--muted-foreground)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--muted-foreground)]" />
              )}
            </button>

            {advOpen && (
              <div className="px-6 pb-6 pt-4 border-t border-[var(--border)] space-y-4">
                {/* Sub-section: AUTO-ASSIGN PROCESS */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-3">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted-foreground)]">
                      Auto-assign process <span className="text-[var(--danger-fg)]">*</span>
                    </h4>
                    <InfoTooltip text="Automatically enroll contacts who scan this QR code into the selected workflows and starting stages." />
                  </div>

                  {mappings.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--card)] py-4 px-3 text-center text-xs text-[var(--muted-foreground)]">
                      No workflow selected. Click + Add workflow below.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {mappings.map((m, i) => {
                        const wf = clientWorkflows.find((p) => p.id === m.pipelineId);
                        const stages = wf?.stages || [];
                        const usedIds = mappings.map((row) => row.pipelineId);
                        return (
                          <div
                            key={`${m.pipelineId}-${i}`}
                            className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-2.5 flex items-center gap-2"
                          >
                            <div className="flex-1 min-w-0">
                              <BookingSelect
                                id={`qr-wf-process-${i}`}
                                label="Process"
                                value={m.pipelineId}
                                searchable
                                onChange={(val) => {
                                  const nextWf = clientWorkflows.find((p) => p.id === val);
                                  if (!nextWf) return;
                                  const initSt =
                                    nextWf.stages?.find((s: any) => s.isInitial) || nextWf.stages?.[0];
                                  setMappings((prev) =>
                                    prev.map((row, idx) =>
                                      idx === i
                                        ? {
                                            pipelineId: nextWf.id,
                                            pipelineName: nextWf.name,
                                            stageId: initSt?.id,
                                            stageName: initSt?.name,
                                            taskTemplateIds: [],
                                          }
                                        : row
                                    )
                                  );
                                  setIsDirty(true);
                                }}
                                options={clientWorkflows.map((p) => ({
                                  value: p.id,
                                  label: p.name,
                                  disabled: usedIds.includes(p.id) && p.id !== m.pipelineId,
                                }))}
                              />
                            </div>

                            <div className="flex-1 min-w-0">
                              <BookingSelect
                                id={`qr-wf-stage-${i}`}
                                label="Stage"
                                value={m.stageId || ""}
                                disabled={stages.length === 0}
                                disabledHint="Default stage"
                                onChange={(val) => {
                                  const st = stages.find((s: any) => s.id === val);
                                  setMappings((prev) =>
                                    prev.map((row, idx) =>
                                      idx === i ? { ...row, stageId: st?.id, stageName: st?.name } : row
                                    )
                                  );
                                  setIsDirty(true);
                                }}
                                options={stages.map((s: any) => ({
                                  value: s.id,
                                  label: s.name,
                                }))}
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setMappings((prev) => prev.filter((_, idx) => idx !== i));
                                setIsDirty(true);
                              }}
                              aria-label={`Remove workflow ${m.pipelineName}`}
                              className="w-8 h-8 rounded-lg hover:bg-[var(--danger-bg)] text-[var(--muted-foreground)] hover:text-[var(--danger-fg)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {errors.workflows && <p className="text-xs text-[var(--danger-fg)]">{errors.workflows}</p>}

                  {availableWfs.length > 0 && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleAddWorkflowRow}
                        className="text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add workflow</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Sub-section: AUTO-ASSIGN TASK */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-3">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted-foreground)]">
                      Auto-assign task
                    </h4>
                    <InfoTooltip text="Automatically create and assign these task templates for contacts when they register via this QR code." />
                  </div>

                  {taskTemplates.length === 0 ? (
                    <p className="m-0 py-3 text-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--card)] text-xs text-[var(--muted-foreground)]">
                      No task templates yet.
                    </p>
                  ) : taskIds.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--card)] py-4 px-3 text-center text-xs text-[var(--muted-foreground)]">
                      No task templates attached. Click + Add template below.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {taskIds.map((tid, i) => (
                        <div
                          key={`${tid}-${i}`}
                          className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-2.5 flex items-center gap-2"
                        >
                          <div className="flex-1 min-w-0">
                            <BookingSelect
                              id={`qr-task-tpl-${i}`}
                              label="Task template"
                              value={tid}
                              searchable
                              onChange={(nextId) => {
                                setTaskIds((prev) => prev.map((id, idx) => (idx === i ? nextId : id)));
                                setIsDirty(true);
                              }}
                              options={taskTemplates.map((t) => ({
                                value: t.id,
                                label: t.title,
                                disabled: taskIds.includes(t.id) && t.id !== tid,
                              }))}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setTaskIds((prev) => prev.filter((_, idx) => idx !== i));
                              setIsDirty(true);
                            }}
                            aria-label="Remove task template"
                            className="w-8 h-8 rounded-lg hover:bg-[var(--danger-bg)] text-[var(--muted-foreground)] hover:text-[var(--danger-fg)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {availableTpls.length > 0 && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleAddTaskRow}
                        className="text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add template</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </form>

        {/* Sticky Footer */}
        <div className="bg-[var(--card)] border-t border-[var(--border)] px-6 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <div ref={downloadMenuRef} className="relative">
              <button
                type="button"
                aria-expanded={downloadMenuOpen}
                aria-haspopup="menu"
                onClick={() => setDownloadMenuOpen((v) => !v)}
                className="h-9 px-3.5 rounded-[10px] border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--hover)] text-xs font-semibold text-[var(--foreground)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
                <ChevronUp className={`w-3.5 h-3.5 text-[var(--muted-foreground)] transition-transform ${downloadMenuOpen ? "" : "rotate-180"}`} />
              </button>

              {downloadMenuOpen && (
                <div
                  role="menu"
                  className="absolute bottom-full left-0 mb-2 w-40 rounded-xl border border-[var(--border)] bg-[var(--popover)] text-[var(--popover-foreground)] shadow-xl p-1.5 z-30"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadPng}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--hover)] flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                    <span>PNG Image</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadPdf}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--hover)] flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                    <span>PDF Document</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="h-9 px-3.5 rounded-[10px] border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--hover)] text-xs font-semibold text-[var(--foreground)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? "Copied" : "Copy link"}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={attemptClose}
              className="h-10 px-4 rounded-[10px] border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--hover)] text-xs font-semibold text-[var(--foreground)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="qr-detail-form"
              className="h-10 px-5 rounded-[10px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-xs font-semibold text-[var(--primary-foreground)] cursor-pointer"
            >
              {mode === "create" ? "Create QR" : "Save changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
