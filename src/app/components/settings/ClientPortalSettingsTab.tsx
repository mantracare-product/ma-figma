import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  QrCode,
  Plus,
  Trash2,
  Copy,
  Download,
  Calendar,
  CheckSquare,
  FileText,
  ClipboardList,
  MessageSquare,
  Receipt,
  Bot,
  ShieldCheck,
  ExternalLink,
  BookOpen,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router";
import {
  useClientPortalSettings,
  ClientPortalFeaturesConfig,
  ClientPortalQRCode,
} from "../../../lib/clientPortalSettingsStore";
import { getBookableChannels } from "../../../lib/appointmentBooking";
import { useVideoMeetings } from "../../../lib/videoMeetingsStore";
import BookingSelect from "../appointments/booking/BookingSelect";
import { useProcessStore } from "../../../lib/useProcessStore";
import { useTaskTemplates } from "../../../lib/taskTemplatesStore";
import { getQRMappings, withLegacyFields, type QRWorkflowMapping } from "../../../lib/clientPortalSettingsStore";

interface ClientPortalSettingsTabProps {
  orgId?: string;
  orgName?: string;
}

const FEATURE_ITEMS: Array<{
  key: keyof ClientPortalFeaturesConfig;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "checkIn",
    label: "Visit Status & Check-In",
    description: "Show live visit progress, queue status, and self check-in steps.",
    icon: ShieldCheck,
  },
  {
    key: "appointments",
    label: "Appointments & Booking",
    description: "Allow patients to browse providers and book appointments online.",
    icon: Calendar,
  },
  {
    key: "tasks",
    label: "Tasks & Checklists",
    description: "Display assigned care tasks, checklists, and onboarding guides.",
    icon: CheckSquare,
  },
  {
    key: "documents",
    label: "Documents",
    description: "Allow patients to view and download visit summaries and records.",
    icon: FileText,
  },
  {
    key: "forms",
    label: "Intake Forms",
    description: "Enable digital intake and consent forms inside the portal.",
    icon: ClipboardList,
  },
  {
    key: "messages",
    label: "Messages",
    description: "Enable direct messaging between patients and care coordinators.",
    icon: MessageSquare,
  },
  {
    key: "billing",
    label: "Billing & Payments",
    description: "Allow patients to view itemized statements and pay bills online.",
    icon: Receipt,
  },
  {
    key: "resources",
    label: "Resources",
    description: "Show guides, videos and files that you mark as visible to clients.",
    icon: BookOpen,
  },
  {
    key: "careBot",
    label: "Care Bot (AI Assistant)",
    description: "Enable the 24/7 AI Care Bot assistant inside the portal.",
    icon: Bot,
  },
];

function QRCodePreview({
  url,
  name,
  onReady,
}: {
  url: string;
  name: string;
  onReady?: (dataUrl: string) => void;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, {
      width: 240,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((res) => {
        if (active) {
          setDataUrl(res);
          onReady?.(res);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [url]);

  return (
    <div className="w-24 h-24 rounded-xl border border-line bg-white p-1.5 flex items-center justify-center shrink-0">
      {dataUrl ? (
        <img src={dataUrl} alt={`QR for ${name}`} className="w-full h-full object-contain" />
      ) : (
        <QrCode className="w-8 h-8 text-fg-muted" />
      )}
    </div>
  );
}

export default function ClientPortalSettingsTab({ orgId, orgName }: ClientPortalSettingsTabProps) {
  const effectiveOrgId = orgId || "default";
  const navigate = useNavigate();
  const { settings, updateFeatures, updateTeleconsultDefaults, addQRCode, updateQRCode, removeQRCode } = useClientPortalSettings(effectiveOrgId);
  const { rev: videoRev } = useVideoMeetings();
  const channels = React.useMemo(() => getBookableChannels(), [videoRev]);
  const selectedChannelId = settings.defaultTeleconsultChannelId || channels[0]?.providerId || "";
  const selectedChannelObj = channels.find((c) => c.providerId === selectedChannelId);
  const selectedAccountId =
    settings.defaultTeleconsultAccountId && selectedChannelObj?.accounts.some((a) => a.id === settings.defaultTeleconsultAccountId)
      ? settings.defaultTeleconsultAccountId
      : selectedChannelObj?.accounts.find((a) => a.isDefault)?.id || selectedChannelObj?.accounts[0]?.id || "";
  const { processes } = useProcessStore();

  const { templates: taskTemplates } = useTaskTemplates();
  const clientWorkflows = processes.filter((p) => !p.entityType || p.entityType === "client");

  const [qrName, setQrName] = useState("");
  const [mappings, setMappings] = useState<QRWorkflowMapping[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [openTplRow, setOpenTplRow] = useState<number | null>(null);

  // Demo data: one QR mapped to two workflows with task templates (once per org, only if the org has no QR yet).
  useEffect(() => {
    const flag = `mantra_qr_seed_v2_${effectiveOrgId}`;
    if (localStorage.getItem(flag) || settings.qrCodes.length > 0 || clientWorkflows.length < 2) return;
    localStorage.setItem(flag, "1");
    const [a, b] = clientWorkflows;
    const init = (w: any) => w.stages?.find((x: any) => x.isInitial) || w.stages?.[0];
    addQRCode(
      withLegacyFields({
        name: "Front Desk (2 workflows)",
        workflows: [
          { pipelineId: a.id, pipelineName: a.name, stageId: init(a)?.id, stageName: init(a)?.name, taskTemplateIds: ["tpl-task-qr-1"] },
          { pipelineId: b.id, pipelineName: b.name, stageId: init(b)?.id, stageName: init(b)?.name, taskTemplateIds: ["tpl-task-qr-2"] },
        ],
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveOrgId, clientWorkflows.length, settings.qrCodes.length]);

  const blankMapping = (used: string[]): QRWorkflowMapping | null => {
    const wf = clientWorkflows.find((p) => !used.includes(p.id));
    if (!wf) return null;
    const st = wf.stages?.find((x: any) => x.isInitial) || wf.stages?.[0];
    return { pipelineId: wf.id, pipelineName: wf.name, stageId: st?.id, stageName: st?.name, taskTemplateIds: [] };
  };

  const startCreate = () => {
    const first = blankMapping([]);
    setEditingId(null);
    setQrName("");
    setMappings(first ? [first] : []);
    setOpenTplRow(null);
    setFormOpen(true);
  };

  const startEdit = (qr: ClientPortalQRCode) => {
    setEditingId(qr.id);
    setQrName(qr.name);
    setMappings(getQRMappings(qr));
    setOpenTplRow(null);
    setFormOpen(true);
  };

  const cancelForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setQrName("");
    setMappings([]);
  };

  const patchMapping = (i: number, patch: Partial<QRWorkflowMapping>) =>
    setMappings((prev) => prev.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));

  const changeWorkflow = (i: number, id: string) => {
    const wf = clientWorkflows.find((p) => p.id === id);
    if (!wf) return;
    const st = wf.stages?.find((x: any) => x.isInitial) || wf.stages?.[0];
    patchMapping(i, { pipelineId: wf.id, pipelineName: wf.name, stageId: st?.id, stageName: st?.name });
  };

  const buildQRUrl = (qr: ClientPortalQRCode) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const params = new URLSearchParams({
      qr: qr.id,
      org: effectiveOrgId,
      pipeline: qr.pipelineId,
    });
    return `${origin}/patient/register?${params.toString()}`;
  };

  const buildQRPath = (qr: ClientPortalQRCode) => {
    const params = new URLSearchParams({
      qr: qr.id,
      org: effectiveOrgId,
      pipeline: qr.pipelineId,
    });
    return `/patient/register?${params.toString()}`;
  };

  const handleSaveQR = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrName.trim()) {
      toast.error("Please enter a QR code name");
      return;
    }
    if (mappings.length === 0) {
      toast.error("Map at least one workflow");
      return;
    }
    const payload = withLegacyFields({ name: qrName.trim(), workflows: mappings });
    if (editingId) {
      updateQRCode(editingId, payload);
      toast.success("QR code updated. New registrations use the updated mapping.");
    } else {
      addQRCode(payload);
      toast.success("Registration QR code created");
    }
    cancelForm();
  };

  return (
    <div className="space-y-6" style={{ fontFamily: "Outfit, sans-serif" }}>
      {/* 1. Client Portal Features */}
      <div className="bg-surface border border-line rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-fg">Client Portal Features</h3>
          <p className="text-xs text-fg-muted mt-0.5">
            Activate or deactivate which Client Portal features are available for{" "}
            <span className="font-semibold text-fg-secondary">{orgName || "this organization"}</span>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FEATURE_ITEMS.map((item) => {
            const Icon = item.icon;
            const enabled = settings.features[item.key];
            return (
              <div
                key={item.key}
                className={`p-3.5 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                  enabled
                    ? "bg-primary-500/10 border-primary-500/30"
                    : "bg-surface-subtle/60 border-line"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      enabled
                        ? "bg-primary-500/15 text-primary-fg-600"
                        : "bg-surface-muted text-fg-muted"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-fg block">{item.label}</span>
                    <span className="text-[11px] text-fg-muted leading-snug block mt-0.5">
                      {item.description}
                    </span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => updateFeatures({ [item.key]: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-surface-muted rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-line after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-brand" />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Default Teleconsulting Account */}
      <div className="bg-surface border border-line rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-fg flex items-center gap-2">
              <Video className="w-4 h-4 text-brand-fg" />
              <span>Default Teleconsulting Account</span>
            </h3>
            <p className="text-xs text-fg-muted mt-0.5">
              Choose which video channel and account will be used automatically for online appointments booked from the Client Portal.
            </p>
          </div>
        </div>

        {channels.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong bg-surface-subtle p-4 flex items-center justify-between gap-3">
            <p className="m-0 text-xs text-fg-muted">No video conferencing channel connected yet.</p>
            <button
              type="button"
              onClick={() => navigate("/settings/integrations?category=video-meetings")}
              className="h-8 px-3.5 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer shrink-0"
            >
              Connect Channel
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-fg-tertiary uppercase tracking-wider block">
                Channel
              </label>
              <BookingSelect
                label="Default teleconsulting channel"
                value={selectedChannelId}
                options={channels.map((c) => ({
                  value: c.providerId,
                  label: c.name,
                  meta: `${c.accounts.length} account${c.accounts.length === 1 ? "" : "s"}`,
                }))}
                onChange={(nextProviderId) => {
                  const ch = channels.find((c) => c.providerId === nextProviderId);
                  const defAcc = ch?.accounts.find((a) => a.isDefault)?.id || ch?.accounts[0]?.id || "";
                  updateTeleconsultDefaults(nextProviderId, defAcc);
                  toast.success("Default teleconsulting channel updated");
                }}
                footerActions={[
                  {
                    label: "Connect another channel",
                    icon: <Plus className="w-3.5 h-3.5" />,
                    onClick: () => navigate("/settings/integrations?category=video-meetings"),
                  },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-fg-tertiary uppercase tracking-wider block">
                Account
              </label>
              <BookingSelect
                label="Default teleconsulting account"
                value={selectedAccountId}
                disabled={!selectedChannelObj}
                disabledHint="Select a channel first"
                options={(selectedChannelObj?.accounts ?? []).map((a) => ({
                  value: a.id,
                  label: a.displayName,
                  meta: a.isDefault ? `${a.email} · Default` : a.email,
                }))}
                onChange={(nextAccountId) => {
                  updateTeleconsultDefaults(selectedChannelId, nextAccountId);
                  toast.success("Default teleconsulting account updated");
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 3. Registration QR Codes */}
      <div className="bg-surface border border-line rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-fg">Registration QR Codes</h3>
            <p className="text-xs text-fg-muted mt-0.5">
              Create QR codes for patient self-registration. A contact registering via a QR code is enrolled in every workflow mapped to it, and each workflow's task templates are created for them.
            </p>
          </div>
        </div>

        {/* Create / Edit QR */}
        {!formOpen ? (
          <button
            type="button"
            onClick={startCreate}
            className="h-9 px-3.5 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create QR</span>
          </button>
        ) : (
          <form onSubmit={handleSaveQR} className="p-4 rounded-xl bg-surface-subtle/80 border border-line space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="m-0 text-xs font-bold text-fg">{editingId ? "Edit QR code" : "New QR code"}</h4>
              {editingId && <span className="text-[11px] text-fg-muted">Changes apply to new registrations only.</span>}
            </div>
            <div className="max-w-sm">
              <label className="text-xs font-semibold text-fg-secondary block mb-1" htmlFor="qr-name">
                QR Name <span className="text-danger-fg-500">*</span>
              </label>
              <input
                id="qr-name"
                type="text"
                value={qrName}
                onChange={(e) => setQrName(e.target.value)}
                placeholder="e.g. Main Reception Desk"
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-fg-secondary">Workflows a new contact joins</div>
              {mappings.map((m, i) => {
                const wf = clientWorkflows.find((p) => p.id === m.pipelineId);
                const used = mappings.map((x) => x.pipelineId);
                const selectedTpls = taskTemplates.filter((t) => m.taskTemplateIds.includes(t.id));
                return (
                  <div key={i} className="rounded-lg border border-line bg-surface p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-4">
                      <label className="text-[11px] font-semibold text-fg-secondary block mb-1">Workflow</label>
                      <select
                        value={m.pipelineId}
                        onChange={(e) => changeWorkflow(i, e.target.value)}
                        aria-label={`Workflow ${i + 1}`}
                        className="w-full h-9 px-2.5 rounded-lg border border-line bg-surface text-xs text-fg cursor-pointer"
                      >
                        {clientWorkflows.map((p) => (
                          <option key={p.id} value={p.id} disabled={used.includes(p.id) && p.id !== m.pipelineId}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-[11px] font-semibold text-fg-secondary block mb-1">Initial stage</label>
                      <select
                        value={m.stageId || ""}
                        onChange={(e) => {
                          const st = (wf?.stages || []).find((x: any) => x.id === e.target.value);
                          patchMapping(i, { stageId: st?.id, stageName: st?.name });
                        }}
                        aria-label={`Initial stage for workflow ${i + 1}`}
                        className="w-full h-9 px-2.5 rounded-lg border border-line bg-surface text-xs text-fg cursor-pointer"
                      >
                        {(wf?.stages || []).map((s: any) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4 relative">
                      <label className="text-[11px] font-semibold text-fg-secondary block mb-1">Task templates</label>
                      <button
                        type="button"
                        aria-expanded={openTplRow === i}
                        onClick={() => setOpenTplRow(openTplRow === i ? null : i)}
                        className="w-full h-9 px-2.5 rounded-lg border border-line bg-surface text-xs text-fg text-left truncate cursor-pointer"
                      >
                        {selectedTpls.length === 0 ? "None attached" : `${selectedTpls.length} attached`}
                      </button>
                      {openTplRow === i && (
                        <div className="absolute z-20 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-lg border border-line bg-surface shadow-lg p-1.5">
                          {taskTemplates.length === 0 && <p className="m-0 p-2 text-[11px] text-fg-muted">No task templates yet. Create one in Tasks.</p>}
                          {taskTemplates.map((t) => (
                            <label key={t.id} className="flex items-start gap-2 px-2 py-1.5 rounded-md hover:bg-surface-subtle cursor-pointer text-xs text-fg">
                              <input
                                type="checkbox"
                                className="mt-0.5"
                                checked={m.taskTemplateIds.includes(t.id)}
                                onChange={(e) =>
                                  patchMapping(i, {
                                    taskTemplateIds: e.target.checked ? [...m.taskTemplateIds, t.id] : m.taskTemplateIds.filter((x) => x !== t.id),
                                  })
                                }
                              />
                              <span>{t.title}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="sm:col-span-1 flex sm:justify-end">
                      <button
                        type="button"
                        onClick={() => setMappings((prev) => prev.filter((_, idx) => idx !== i))}
                        disabled={mappings.length === 1}
                        aria-label={`Remove workflow ${i + 1}`}
                        title={mappings.length === 1 ? "At least one workflow is required" : "Remove workflow"}
                        className="h-9 w-9 rounded-lg text-fg-muted hover:text-danger-fg-600 hover:bg-danger-bg-50 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {mappings.length < clientWorkflows.length && (
                <button
                  type="button"
                  onClick={() => {
                    const next = blankMapping(mappings.map((m) => m.pipelineId));
                    if (next) setMappings((prev) => [...prev, next]);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add workflow
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button type="submit" className="h-9 px-4 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-bold cursor-pointer">
                {editingId ? "Save changes" : "Create QR"}
              </button>
              <button type="button" onClick={cancelForm} className="h-9 px-4 rounded-lg border border-line bg-surface text-xs font-semibold text-fg-secondary cursor-pointer">
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* QR List */}
        {settings.qrCodes.length === 0 ? (
          <div className="py-8 text-center rounded-xl border border-dashed border-line bg-surface-subtle/40">
            <QrCode className="w-8 h-8 text-fg-muted/50 mx-auto mb-2" />
            <p className="text-xs font-semibold text-fg-secondary">No registration QR codes yet</p>
            <p className="text-[11px] text-fg-muted mt-0.5">
              Create your first QR code and map it to one or more workflows.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 w-full">
            {settings.qrCodes.map((qr) => {
              const fullUrl = buildQRUrl(qr);
              const regPath = buildQRPath(qr);
              const handleDownloadQR = async () => {
                try {
                  const dataUrl = await QRCode.toDataURL(fullUrl, {
                    width: 480,
                    margin: 2,
                    color: { dark: "#0f172a", light: "#ffffff" },
                  });
                  const link = document.createElement("a");
                  link.href = dataUrl;
                  link.download = `${qr.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qr.png`;
                  link.click();
                } catch {}
              };
              return (
                <div
                  key={qr.id}
                  className="w-full min-w-0 rounded-xl border border-line bg-surface p-3.5 flex items-center gap-3.5 shadow-2xs hover:shadow-sm transition-shadow"
                >
                  <QRCodePreview url={fullUrl} name={qr.name} />

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-fg truncate leading-snug">
                          {qr.name}
                        </h4>
                        <span className="text-[10px] text-fg-muted block">
                          Created {qr.createdAt}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          removeQRCode(qr.id);
                          toast.success("QR code removed");
                        }}
                        className="p-1 rounded-md text-fg-muted hover:text-danger-fg-600 hover:bg-danger-bg-50 transition-colors cursor-pointer shrink-0"
                        title="Delete QR"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-0.5">
                      {getQRMappings(qr).map((m) => (
                        <p key={m.pipelineId} className="m-0 text-[11px] font-medium text-fg-secondary truncate" title={`${m.pipelineName}${m.stageName ? " · " + m.stageName : ""}`}>
                          {m.pipelineName}
                          {m.stageName ? ` · ${m.stageName}` : ""}
                          {m.taskTemplateIds.length > 0 && <span className="text-fg-muted"> · {m.taskTemplateIds.length} task{m.taskTemplateIds.length === 1 ? "" : "s"}</span>}
                        </p>
                      ))}
                      <p className="m-0 text-[10px] text-fg-muted">
                        {getQRMappings(qr).length} workflow{getQRMappings(qr).length === 1 ? "" : "s"} · {getQRMappings(qr).reduce((n, m) => n + m.taskTemplateIds.length, 0)} task template{getQRMappings(qr).reduce((n, m) => n + m.taskTemplateIds.length, 0) === 1 ? "" : "s"}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(qr)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-line bg-surface hover:bg-surface-subtle text-[11px] font-semibold text-fg-secondary cursor-pointer transition-colors"
                        >
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadQR}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-line bg-surface hover:bg-surface-subtle text-[11px] font-semibold text-fg-secondary cursor-pointer transition-colors"
                        >
                          <Download className="w-3 h-3 text-fg-muted" />
                          <span>Download</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(fullUrl);
                            toast.success("Registration link copied");
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-line bg-surface hover:bg-surface-subtle text-[11px] font-semibold text-fg-secondary cursor-pointer transition-colors"
                        >
                          <Copy className="w-3 h-3 text-fg-muted" />
                          <span>Copy</span>
                        </button>
                      </div>

                      <a
                        href={regPath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-line bg-surface-subtle hover:bg-surface-muted text-[10px] font-mono text-fg-muted hover:text-fg transition-colors shrink-0"
                        title="Developer test shortcut: open QR registration route"
                      >
                        <span>dev</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
