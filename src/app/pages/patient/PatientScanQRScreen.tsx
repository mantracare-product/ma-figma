import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import {
  Camera,
  CheckCircle2,
  CheckSquare,
  GitBranch,
  QrCode,
  ScanLine,
  StopCircle,
  ArrowRight,
  AlertCircle,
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

  const [manualInput, setManualInput] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResultSummary | null>(null);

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

    // Notify PatientPortalLayout & other listeners that client data changed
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
    const alreadyEnrolled = newlyAddedWorkflows.length === 0 && enr.tasksCreated.length === 0;
    setResult({
      qrName: qr.name,
      workflows: mappings.map((m) => ({ name: m.pipelineName, stage: m.stageName })),
      tasksCreatedCount: enr.tasksCreated.length,
      alreadyEnrolled,
    });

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
  };

  const handleRawScanValue = (raw: string) => {
    const extracted = extractQrParams(raw);
    if (!extracted) {
      toast.error("Please enter or scan a valid QR link or code");
      return;
    }
    const found = findClientPortalQRCode(extracted.qrId, extracted.orgId || effectiveOrgId);
    if (!found) {
      toast.error("QR code not found. Check the link or select one below.");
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
      setCameraError("Camera access is not supported in this browser. Paste a QR link or select one below.");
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
      setCameraError("Unable to access camera. Allow camera permissions or paste the QR link below.");
      stopCamera();
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12">
      <div>
        <h1 className="m-0 text-base sm:text-lg font-bold text-fg">Scan QR Code</h1>
        <p className="m-0 text-xs text-fg-muted mt-0.5">
          Scan another clinic QR code to join additional care workflows and receive any assigned tasks on your existing profile.
        </p>
      </div>

      {/* Success / Enrollment Summary Card */}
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

      {/* Camera Scanner Card */}
      <div className="rounded-2xl border border-line bg-surface p-5 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-surface-subtle border border-line flex items-center justify-center text-brand-fg">
              <ScanLine className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-fg">Camera Scanner</div>
              <div className="text-[11px] text-fg-muted">Point your camera at a clinic registration QR code</div>
            </div>
          </div>
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="h-9 px-3.5 rounded-xl bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Start Camera</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="h-9 px-3.5 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary inline-flex items-center gap-1.5 cursor-pointer"
            >
              <StopCircle className="w-3.5 h-3.5" />
              <span>Stop Camera</span>
            </button>
          )}
        </div>

        {cameraActive && (
          <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-h-72 flex items-center justify-center">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <div className="absolute inset-0 pointer-events-none border-2 border-white/40 rounded-xl" />
          </div>
        )}

        {cameraError && (
          <div className="rounded-xl border border-warning-200 bg-warning-50 px-3.5 py-2.5 flex items-center gap-2 text-xs text-warning-fg-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{cameraError}</span>
          </div>
        )}

        {/* Paste QR Link / Code */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRawScanValue(manualInput);
          }}
          className="pt-2 border-t border-line-subtle flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Or paste QR registration link / code..."
            aria-label="QR link or code"
            className="flex-1 h-9 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg placeholder:text-fg-muted"
          />
          <button
            type="submit"
            className="h-9 px-4 rounded-xl border border-line bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-fg inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>Apply QR</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* Available Organization QR Codes (Quick Scan / Enroll) */}
      {settings.qrCodes.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface p-5 space-y-3 shadow-2xs">
          <div>
            <h2 className="m-0 text-xs font-bold text-fg">Available Clinic QR Codes</h2>
            <p className="m-0 text-[11px] text-fg-muted mt-0.5">
              Quickly enroll using any active QR code configured for your clinic.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {settings.qrCodes.map((qr) => {
              const wfCount = getQRMappings(qr).length;
              const taskCount = getQRTaskTemplateIds(qr).length;
              return (
                <div
                  key={qr.id}
                  className="rounded-xl border border-line bg-surface-subtle/40 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-surface border border-line flex items-center justify-center text-brand-fg shrink-0">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-fg truncate">{qr.name}</div>
                      <div className="text-[11px] text-fg-muted">
                        {wfCount} workflow{wfCount === 1 ? "" : "s"} · {taskCount} task{taskCount === 1 ? "" : "s"}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyQRCode(qr)}
                    className="h-8 px-3 rounded-lg bg-emphasis hover:bg-emphasis-soft-alt3 text-fg-on-emphasis text-[11px] font-semibold cursor-pointer shrink-0 transition-colors"
                  >
                    Enroll
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
