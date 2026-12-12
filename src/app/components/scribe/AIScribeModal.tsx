import { useState, useEffect, useRef } from "react";
import {
  Mic,
  Square,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  FileText,
  Pill,
  Stethoscope,
  X,
  Printer,
  Download,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  ScribeSession,
  PRESET_SCENARIOS,
  saveScribeSession,
  issuePrescriptionDocument,
} from "../../../lib/scribeSessionStore";

interface AIScribeModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId?: string;
  clientName?: string;
  patientAge?: number;
  patientGender?: string;
  appointmentId?: string;
  invoiceId?: string;
  processId?: string;
  processName?: string;
  onViewTranscript?: (session: ScribeSession) => void;
  onSessionSaved?: (session: ScribeSession) => void;
}

export default function AIScribeModal({
  isOpen,
  onClose,
  clientId = "1",
  clientName = "Rajesh Kumar",
  patientAge = 54,
  patientGender = "Male",
  appointmentId,
  invoiceId,
  processId,
  processName,
  onViewTranscript,
  onSessionSaved,
}: AIScribeModalProps) {
  const [workflowState, setWorkflowState] = useState<"idle" | "recording" | "processing" | "review" | "prescribed">("idle");
  const [recordingTime, setRecordingTime] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [activeSession, setActiveSession] = useState<ScribeSession | null>(null);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (workflowState === "recording" && !isPaused) {
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [workflowState, isPaused]);

  if (!isOpen) return null;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handleStart = () => {
    setRecordingTime(0);
    setIsPaused(false);
    setWorkflowState("recording");
  };

  const handleFinish = () => {
    clearInterval(timerRef.current);

    const scenario = PRESET_SCENARIOS[0];
    const newSession: ScribeSession = {
      id: `scribe-${Date.now()}`,
      clientId: clientId,
      clientName: clientName,
      patientAge: patientAge,
      patientGender: patientGender,
      appointmentId: appointmentId,
      invoiceId: invoiceId,
      processId: processId,
      processName: processName,
      doctorId: "doc-1",
      doctorName: "Dr. Priya Sharma",
      sessionDate: new Date().toISOString(),
      durationSeconds: recordingTime || 68,
      transcript: {
        fullText: scenario.transcriptText,
        utterances: scenario.utterances,
      },
      extractedData: JSON.parse(JSON.stringify(scenario.extractedData)),
      status: "completed",
      createdAt: Date.now(),
    };

    saveScribeSession(newSession);
    issuePrescriptionDocument(newSession);
    toast.success(`AI Scribe consultation recorded for ${clientName}!`);

    if (onSessionSaved) {
      onSessionSaved(newSession);
    }
    if (onViewTranscript) {
      onViewTranscript(newSession);
    }
    onClose();
  };

  const handleApprove = () => {
    if (!activeSession) return;
    saveScribeSession(activeSession);
    issuePrescriptionDocument(activeSession);
    setWorkflowState("prescribed");
    toast.success("Prescription generated & attached to patient documents!");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/50 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-3xl rounded-2xl bg-surface/95 backdrop-blur-md p-6 shadow-2xl border border-line text-fg-display max-h-[90vh] flex flex-col justify-between overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-navy to-brand-navy-2 text-fg-on-emphasis shadow-xs">
              <Stethoscope className="h-5 w-5 text-primary-fg-400-alt" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-fg-display">
                Ambient AI Scribe • Dr. Priya Sharma
              </h2>
              <p className="text-xs text-fg-muted-alt2">
                Patient: <strong className="text-fg-display">{clientName}</strong> ({patientAge}y / {patientGender})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-fg-subtle hover:bg-surface-muted hover:text-fg-tertiary transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="my-6">
          {workflowState === "idle" && (
            <div className="flex flex-col items-center justify-center text-center py-6">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary-50 border border-primary-200">
                <Mic className="h-9 w-9 text-brand-fg" />
              </div>
              <h3 className="font-display text-base font-bold text-fg-display">
                Start Ambient Consultation for {clientName}
              </h3>
              <p className="max-w-md text-xs text-fg-muted-alt2 mt-1">
                Audio will be captured and processed in real time. Speak naturally with the patient.
              </p>
              <button
                onClick={handleStart}
                className="mt-6 flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-navy to-brand-navy-2 px-7 py-2.5 text-xs font-semibold text-fg-on-emphasis shadow-md hover:scale-[1.02] transition-all"
              >
                <Mic className="h-4 w-4 text-primary-fg-400-alt" />
                Start Recording
              </button>
            </div>
          )}

          {workflowState === "recording" && (
            <div className="flex flex-col items-center justify-center text-center py-6">
              <div className="relative mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-danger-50 border border-danger-200">
                <span className="absolute h-full w-full rounded-full bg-danger-400 opacity-30 animate-ping"></span>
                <Mic className="h-8 w-8 text-danger-fg-600 animate-pulse" />
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="h-2 w-2 rounded-full bg-danger-500 animate-pulse"></span>
                <span className="font-mono text-xl font-bold text-fg-display tabular-nums">
                  {formatTime(recordingTime)}
                </span>
              </div>
              <p className="text-xs text-fg-muted-alt2 mb-6">Listening to consultation audio...</p>

              {/* Waveform */}
              <div className="flex items-center justify-center gap-1.5 h-10 w-full max-w-sm px-6 bg-surface-subtle rounded-xl border border-line mb-6">
                {[40, 70, 30, 85, 95, 45, 75, 90, 60, 30, 70, 85].map((h, i) => (
                  <div
                    key={i}
                    className="w-1 bg-brand rounded-full transition-all duration-150 animate-pulse"
                    style={{ height: isPaused ? "6px" : `${h}%` }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsPaused(!isPaused)}
                  className="rounded-full bg-surface px-4 py-2 text-xs font-semibold text-fg-body border border-line hover:bg-surface-subtle"
                >
                  {isPaused ? <Play className="h-3.5 w-3.5 inline mr-1 text-success-fg-600" /> : <Pause className="h-3.5 w-3.5 inline mr-1 text-warning-fg-600" />}
                  {isPaused ? "Resume" : "Pause"}
                </button>
                <button
                  onClick={handleFinish}
                  className="rounded-full bg-gradient-to-r from-brand to-primary-600-alt px-6 py-2 text-xs font-semibold text-fg-on-emphasis shadow-md hover:opacity-95"
                >
                  <Square className="h-3.5 w-3.5 fill-fg-on-emphasis inline mr-1" />
                  Finish & Extract
                </button>
              </div>
            </div>
          )}

          {workflowState === "processing" && (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="h-12 w-12 rounded-full border-3 border-primary-200 border-t-brand animate-spin mb-3"></div>
              <h3 className="font-display text-sm font-bold text-fg-display">Extracting Clinical Entities...</h3>
              <p className="text-xs text-fg-muted-alt2 mt-1">Deepgram STT & LLM Entity Extractor in progress</p>
            </div>
          )}

          {workflowState === "review" && activeSession && (
            <div className="space-y-4">
              <div className="rounded-xl bg-surface-subtle p-3.5 border border-line">
                <div className="text-[10px] font-bold text-fg-muted-alt2 uppercase tracking-wider mb-0.5">Diagnosis</div>
                <div className="font-display text-sm font-bold text-fg-display flex items-center justify-between">
                  <span>{activeSession.extractedData.diagnosis}</span>
                  <span className="rounded-full bg-success-50 px-2 py-0.5 text-[10px] font-semibold text-success-fg-700">98% Verified</span>
                </div>
              </div>

              <div className="rounded-xl bg-surface border border-line p-3.5 shadow-2xs">
                <div className="text-[10px] font-bold text-fg-muted-alt2 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Pill className="h-3.5 w-3.5 text-brand-fg" /> Prescribed Medications
                </div>
                <div className="space-y-2">
                  {activeSession.extractedData.medications.map((m, i) => (
                    <div key={m.id} className="flex items-center justify-between rounded-lg bg-surface-subtle p-2 text-xs">
                      <div>
                        <strong>{i + 1}. {m.drugName}</strong>
                        <div className="text-[10px] text-fg-muted-alt2">{m.instructions}</div>
                      </div>
                      <span className="font-mono text-[11px] text-brand-fg bg-primary-50 px-2 py-0.5 rounded">
                        {m.dosage} • {m.frequency}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {workflowState === "prescribed" && (
            <div className="text-center py-6">
              <CheckCircle2 className="h-12 w-12 text-success-fg-500-alt mx-auto mb-3" />
              <h3 className="font-display text-base font-bold text-fg-display">Prescription Successfully Saved</h3>
              <p className="text-xs text-fg-muted-alt2 mt-1">
                Document added to {clientName}'s Medical Documents tab and synced to CRM.
              </p>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-line pt-4">
          <button
            onClick={onClose}
            className="rounded-full px-4 py-1.5 text-xs text-fg-muted-alt2 hover:bg-surface-muted"
          >
            Close
          </button>

          {workflowState === "review" && (
            <button
              onClick={handleApprove}
              className="rounded-full bg-gradient-to-r from-brand to-primary-600-alt px-6 py-2 text-xs font-semibold text-fg-on-emphasis shadow-md hover:opacity-95"
            >
              Approve & Issue Prescription
            </button>
          )}

          {workflowState === "prescribed" && (
            <button
              onClick={onClose}
              className="rounded-full bg-brand-navy px-6 py-2 text-xs font-semibold text-fg-on-emphasis shadow-md hover:opacity-95"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
