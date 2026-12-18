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
} from "lucide-react";
import { toast } from "sonner";
import {
  useClientPortalSettings,
  ClientPortalFeaturesConfig,
  ClientPortalQRCode,
} from "../../../lib/clientPortalSettingsStore";
import { useProcessStore } from "../../../lib/useProcessStore";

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
  const { settings, updateFeatures, addQRCode, removeQRCode } = useClientPortalSettings(effectiveOrgId);
  const { processes } = useProcessStore();

  const [qrName, setQrName] = useState("");
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>(
    () => processes[0]?.id || "proc-intake"
  );

  useEffect(() => {
    if (processes.length > 0 && !processes.some((p) => p.id === selectedPipelineId)) {
      setSelectedPipelineId(processes[0].id);
    }
  }, [processes, selectedPipelineId]);

  const selectedPipeline = processes.find((p) => p.id === selectedPipelineId) || processes[0];
  const [selectedStageId, setSelectedStageId] = useState<string>("");

  useEffect(() => {
    if (selectedPipeline?.stages?.length) {
      setSelectedStageId(selectedPipeline.stages[0].id);
    } else {
      setSelectedStageId("");
    }
  }, [selectedPipeline?.id]);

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

  const handleCreateQR = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrName.trim()) {
      toast.error("Please enter a QR code name");
      return;
    }
    const pipeline = selectedPipeline || {
      id: "proc-intake",
      name: "Patient Intake",
      stages: [],
    };
    const stage = pipeline.stages?.find((s: any) => s.id === selectedStageId) || pipeline.stages?.[0];
    addQRCode({
      name: qrName.trim(),
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      stageId: stage?.id,
      stageName: stage?.name || "Client Checked In",
    });
    setQrName("");
    toast.success("Registration QR code created");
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

      {/* 2. Registration QR Codes */}
      <div className="bg-surface border border-line rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-fg">Registration QR Codes</h3>
            <p className="text-xs text-fg-muted mt-0.5">
              Create QR codes for patient self-registration. Users registering via a QR code are automatically assigned to its default workflow.
            </p>
          </div>
        </div>

        {/* Create QR Form */}
        <form
          onSubmit={handleCreateQR}
          className="p-4 rounded-xl bg-surface-subtle/80 border border-line grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-4">
            <label className="text-xs font-semibold text-fg-secondary block mb-1">
              QR Name <span className="text-danger-fg-500">*</span>
            </label>
            <input
              type="text"
              value={qrName}
              onChange={(e) => setQrName(e.target.value)}
              placeholder="e.g. Main Reception Desk"
              className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="text-xs font-semibold text-fg-secondary block mb-1">
              Default Workflow
            </label>
            <select
              value={selectedPipelineId}
              onChange={(e) => setSelectedPipelineId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 cursor-pointer"
            >
              {processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-fg-secondary block mb-1">
              Initial Stage
            </label>
            <select
              value={selectedStageId}
              onChange={(e) => setSelectedStageId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-line bg-surface text-xs text-fg focus:outline-none focus:ring-2 focus:ring-primary-500/20 cursor-pointer"
            >
              {(selectedPipeline?.stages || []).map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full h-9 px-3 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create QR</span>
            </button>
          </div>
        </form>

        {/* QR List */}
        {settings.qrCodes.length === 0 ? (
          <div className="py-8 text-center rounded-xl border border-dashed border-line bg-surface-subtle/40">
            <QrCode className="w-8 h-8 text-fg-muted/50 mx-auto mb-2" />
            <p className="text-xs font-semibold text-fg-secondary">No registration QR codes yet</p>
            <p className="text-[11px] text-fg-muted mt-0.5">
              Create your first QR code above and assign a default workflow.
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

                    <p className="text-[11px] font-medium text-fg-secondary truncate">
                      {qr.pipelineName}
                      {qr.stageName ? ` · ${qr.stageName}` : ""}
                    </p>

                    <div className="flex items-center justify-between gap-1.5 pt-1">
                      <div className="flex items-center gap-1.5">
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
