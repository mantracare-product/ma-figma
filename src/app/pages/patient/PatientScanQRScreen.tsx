import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import {
  Camera,
  CheckCircle2,
  CheckSquare,
  FlaskConical,
  GitBranch,
  QrCode,
  ScanLine,
  StopCircle,
  AlertCircle,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useClients, saveStoredClients, type Client } from "../../../lib/clientsStore";
import {
  useClientPortalSettings,
  findClientPortalQRCode,
  getQRMappings,
  getQRTaskTemplateIds,
  type ClientPortalQRCode,
} from "../../../lib/clientPortalSettingsStore";
import { enrollContactFromQR } from "../../../lib/qrEnrollment";
import { addProcessCallLog } from "../../../lib/processLogsStore";
import { useTaskTemplates } from "../../../lib/taskTemplatesStore";
import { useOrganization } from "../../context/OrganizationContext";

interface ScanResultSummary {
  qrName: string;
  workflows: Array<{ name: string; stage?: string }>;
  tasksCreatedCount: number;
  alreadyEnrolled: boolean;
}

function extractQrParams(rawInput: string): { qrId: string; orgId?: string } | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed, window.location.origin);
    const qrParam = parsed.searchParams.get("qr");
    const orgParam = parsed.searchParams.get("org") || undefined;
    if (qrParam) return { qrId: qrParam, orgId: orgParam };
  } catch {
    // Not a URL; treat as raw QR ID
  }
  return { qrId: trimmed };
}

export default function PatientScanQRScreen() {
  const { activeClient } = useOutletContext<{ activeClient?: Client }>() || {};
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { activeOrganization } = useOrganization();
  const effectiveOrgId = activeClient?.orgId || activeOrganization?.id || "default";
  const { settings } = useClientPortalSettings(effectiveOrgId);
  const { clients, setClients } = useClients();
  const { templates: taskTemplates } = useTaskTemplates();

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResultSummary | null>(null);
  const [showDevModal, setShowDevModal] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const applyQRCode = (qr: ClientPortalQRCode) => {
    if (!activeClient) {
      toast.error("No active patient profile found");
      return;
    }

    const mappings = getQRMappings(qr);
    const enr = enrollContactFromQR(activeClient, qr);

    // Merge workflows & processStages onto the existing contact without removing prior enrollments
    const existingProcesses = Array.isArray(activeClient.processes) ? activeClient.processes : [];
    const mergedProcesses = Array.from(new Set([...existingProcesses, ...(enr.clientPatch.processes || [])]));

    const existingStages: any[] = Array.isArray((activeClient as any).processStages)
      ? (activeClient as any).processStages
      : [];
    const stageMap = new Map<string, any>();
    existingStages.forEach((ps) => {
      if (ps?.processId) stageMap.set(ps.processId, ps);
    });
    const newlyAddedWorkflows: Array<{ name: string; stage?: string }> = [];
    (enr.clientPatch.processStages || []).forEach((ps: any) => {
      if (ps?.processId && !stageMap.has(ps.processId)) {
        stageMap.set(ps.processId, ps);
        newlyAddedWorkflows.push({ name: ps.processName, stage: ps.stageName });
      }
    });

    const mergedProcessStages = Array.from(stageMap.values());
    const updatedClient: Client = {
      ...activeClient,
      processes: mergedProcesses,
      stage: activeClient.stage || enr.clientPatch.stage,
      ...(mergedProcessStages.length > 0 ? { processStages: mergedProcessStages } : {}),
    } as Client;

    const nextClients = clients.map((c) => (c.id === activeClient.id ? updatedClient : c));
    saveStoredClients(nextClients);
    setClients(nextClients);

    window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: activeClient.id }));

    try {
      newlyAddedWorkflows.forEach((wf) => {
        addProcessCallLog({
          clientId: activeClient.id,
          clientName: activeClient.name,
          processName: wf.name,
          stageName: wf.stage || "",
        });
      });
    } catch {}

    stopCamera();
    setShowDevModal(false);
    const alreadyEnrolled = newlyAddedWorkflows.length === 0 && enr.tasksCreated.length === 0;

    if (alreadyEnrolled) {
      toast.info(`Already enrolled in "${qr.name}"`);
    } else {
      toast.success(
        `Enrolled in ${mappings.length} workflow${mappings.length === 1 ? "" : "s"}${
          enr.tasksCreated.length > 0
            ? ` and assigned ${enr.tasksCreated.length} task${enr.tasksCreated.length === 1 ? "" : "s"}`
            : ""
        }`
      );
    }

    // Redirect to Today after scanning QR
    navigate(`/patient/${encodeURIComponent(activeClient.id)}`);
  };

  const handleRawScanValue = (raw: string) => {
    const extracted = extractQrParams(raw);
    if (!extracted) {
      toast.error("Invalid QR code");
      return;
    }
    const found = findClientPortalQRCode(extracted.qrId, extracted.orgId || effectiveOrgId);
    if (!found) {
      toast.error("QR code not recognized for this clinic");
      return;
    }
    applyQRCode(found.qr);
  };

  // Auto-apply if navigated with ?qr=...
  useEffect(() => {
    const qrParam = params.get("qr");
    const orgParam = params.get("org") || undefined;
    if (!qrParam || !activeClient) return;
    const found = findClientPortalQRCode(qrParam, orgParam || effectiveOrgId);
    if (found) {
      applyQRCode(found.qr);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, activeClient?.id]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });

      const BarcodeDetectorCtor = (window as any).BarcodeDetector;
      if (BarcodeDetectorCtor) {
        const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
        scanTimerRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes && codes.length > 0 && codes[0].rawValue) {
              handleRawScanValue(codes[0].rawValue);
            }
          } catch {
            // ignore frame detection errors
          }
        }, 450);
      }
    } catch {
      setCameraError("Unable to access camera. Please allow camera permissions in your browser.");
      stopCamera();
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-5 pb-12">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="m-0 text-base sm:text-lg font-bold text-fg">Scan QR Code</h1>
          <p className="m-0 text-xs text-fg-muted mt-0.5">
            Scan a clinic QR code to join care workflows and receive assigned tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowDevModal(true)}
          title="Test QR scanning flow (Dev)"
          className="h-8 px-2.5 rounded-xl border border-warning-200 bg-warning-50 hover:bg-warning-100 text-warning-fg-800 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          <FlaskConical className="w-3.5 h-3.5 text-warning-fg-600" />
          <span>Test Dev</span>
        </button>
      </div>

      {/* Enrollment Summary Card (after scanning) */}
      {result && (
        <div className="rounded-2xl border border-line bg-surface p-5 space-y-4 shadow-2xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-success-50 text-success-fg-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="m-0 text-sm font-bold text-fg">
                {result.alreadyEnrolled ? `Already enrolled via ${result.qrName}` : `Enrolled via ${result.qrName}`}
              </h2>
              <p className="m-0 text-xs text-fg-muted mt-0.5">
                {result.alreadyEnrolled
                  ? "All workflows and tasks from this QR code are already active on your profile."
                  : `Added to ${result.workflows.length} workflow${result.workflows.length === 1 ? "" : "s"} with ${result.tasksCreatedCount} new task${result.tasksCreatedCount === 1 ? "" : "s"} assigned.`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {result.workflows.map((wf, idx) => (
              <div key={idx} className="rounded-xl border border-line-subtle bg-surface-subtle/50 px-3 py-2 flex items-center gap-2">
                <GitBranch className="w-3.5 h-3.5 text-brand-fg shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-fg truncate">{wf.name}</div>
                  {wf.stage && <div className="text-[11px] text-fg-muted truncate">Stage: {wf.stage}</div>}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setResult(null)}
              className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
            >
              Scan Another
            </button>
            <button
              type="button"
              onClick={() => navigate("/patient/tasks")}
              className="h-8 px-3.5 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>View Tasks</span>
            </button>
          </div>
        </div>
      )}

      {/* Premium App QR Scanner Card */}
      <div className="rounded-3xl border border-line bg-surface overflow-hidden shadow-sm">
        {!cameraActive ? (
          <div className="p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
            {/* Premium Scanner Viewfinder Preview */}
            <div className="relative w-52 h-52 rounded-3xl bg-slate-950/95 border border-line-strong/40 flex items-center justify-center overflow-hidden shadow-inner">
              {/* Subtle radial glow */}
              <div className="absolute inset-0 bg-gradient-to-b from-primary-500/10 via-transparent to-primary-500/10" />
              {/* Corner brackets */}
              <span className="absolute top-4 left-4 w-7 h-7 border-t-[3px] border-l-[3px] border-white/85 rounded-tl-xl" />
              <span className="absolute top-4 right-4 w-7 h-7 border-t-[3px] border-r-[3px] border-white/85 rounded-tr-xl" />
              <span className="absolute bottom-4 left-4 w-7 h-7 border-b-[3px] border-l-[3px] border-white/85 rounded-bl-xl" />
              <span className="absolute bottom-4 right-4 w-7 h-7 border-b-[3px] border-r-[3px] border-white/85 rounded-br-xl" />
              {/* Animated laser line */}
              <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-transparent via-primary-400 to-transparent shadow-[0_0_12px_2px_rgba(99,102,241,0.75)] animate-pulse" />
              <QrCode className="w-16 h-16 text-white/25" />
            </div>

            <div className="space-y-1 max-w-xs">
              <h2 className="m-0 text-sm font-bold text-fg">Point Camera at Clinic QR</h2>
              <p className="m-0 text-xs text-fg-muted leading-relaxed">
                Instantly enroll in new care workflows and unlock your assigned tasks.
              </p>
            </div>

            <button
              type="button"
              onClick={startCamera}
              className="h-11 px-6 rounded-full bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-md transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Camera className="w-4 h-4" />
              <span>Start QR Scanner</span>
            </button>
          </div>
        ) : (
          <div className="relative bg-black">
            <div className="relative aspect-square max-h-[380px] w-full mx-auto flex items-center justify-center overflow-hidden">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              {/* Darkened outer vignette with centered scan window */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="relative w-56 h-56 sm:w-64 sm:h-64 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] rounded-2xl">
                  <span className="absolute -top-0.5 -left-0.5 w-8 h-8 border-t-[3px] border-l-[3px] border-white rounded-tl-2xl" />
                  <span className="absolute -top-0.5 -right-0.5 w-8 h-8 border-t-[3px] border-r-[3px] border-white rounded-tr-2xl" />
                  <span className="absolute -bottom-0.5 -left-0.5 w-8 h-8 border-b-[3px] border-l-[3px] border-white rounded-bl-2xl" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-8 h-8 border-b-[3px] border-r-[3px] border-white rounded-br-2xl" />
                  <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-transparent via-primary-400 to-transparent shadow-[0_0_14px_3px_rgba(99,102,241,0.85)] animate-pulse" />
                </div>
              </div>
              {/* Top status pill */}
              <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-semibold flex items-center gap-1.5">
                <ScanLine className="w-3.5 h-3.5 text-primary-300 animate-pulse" />
                <span>Scanning for QR code...</span>
              </div>
            </div>

            <div className="p-4 bg-surface border-t border-line flex items-center justify-center">
              <button
                type="button"
                onClick={stopCamera}
                className="h-9 px-5 rounded-full border border-line bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-fg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <StopCircle className="w-4 h-4" />
                <span>Stop Camera</span>
              </button>
            </div>
          </div>
        )}

        {cameraError && (
          <div className="mx-5 mb-5 rounded-xl border border-warning-200 bg-warning-50 px-3.5 py-2.5 flex items-center gap-2 text-xs text-warning-fg-700 text-left">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{cameraError}</span>
          </div>
        )}
      </div>

      {/* Dev / Test Modal: Available QRs & What Happens on Scanning */}
      {showDevModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim/60 backdrop-blur-xs"
          onClick={() => setShowDevModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-line-subtle bg-surface-subtle/70 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-warning-50 border border-warning-200 text-warning-fg-600 flex items-center justify-center">
                  <FlaskConical className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="m-0 text-sm font-bold text-fg">Test Dev: Available QR Codes & Flows</h2>
                  <p className="m-0 text-[11px] text-fg-muted">
                    Preview what happens when scanning each QR code and simulate a scan on the active patient.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDevModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-surface-muted text-fg-muted flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              {settings.qrCodes.length === 0 ? (
                <div className="py-10 text-center text-xs text-fg-muted">
                  No QR codes configured yet. Create one in Organization &gt; Client Portal &gt; Registration QR Codes.
                </div>
              ) : (
                settings.qrCodes.map((qr) => {
                  const mappings = getQRMappings(qr);
                  const tplIds = getQRTaskTemplateIds(qr);
                  const tplNames = tplIds.map(
                    (id) => taskTemplates.find((t) => t.id === id)?.title || id
                  );
                  return (
                    <div
                      key={qr.id}
                      className="rounded-xl border border-line bg-surface-subtle/40 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-surface border border-line flex items-center justify-center text-brand-fg shrink-0">
                            <QrCode className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-fg truncate">{qr.name}</div>
                            <div className="text-[11px] text-fg-muted">
                              On scan: enrolls into {mappings.length} workflow{mappings.length === 1 ? "" : "s"} &amp; assigns {tplNames.length} task{tplNames.length === 1 ? "" : "s"}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => applyQRCode(qr)}
                          className="h-8 px-3.5 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                        >
                          Simulate Scan
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-line-subtle">
                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                            Workflows Enrolled
                          </div>
                          {mappings.map((m) => (
                            <div key={m.pipelineId} className="text-xs text-fg-secondary flex items-center gap-1.5">
                              <GitBranch className="w-3 h-3 text-brand-fg shrink-0" />
                              <span className="truncate">
                                {m.pipelineName}
                                {m.stageName ? ` → ${m.stageName}` : ""}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                            Tasks Assigned
                          </div>
                          {tplNames.length === 0 ? (
                            <div className="text-[11px] text-fg-muted italic">No tasks attached</div>
                          ) : (
                            tplNames.map((name, i) => (
                              <div key={i} className="text-xs text-fg-secondary flex items-center gap-1.5">
                                <CheckSquare className="w-3 h-3 text-brand-fg shrink-0" />
                                <span className="truncate">{name}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
