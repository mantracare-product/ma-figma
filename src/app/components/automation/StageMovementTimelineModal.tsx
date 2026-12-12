import React from "react";
import { Modal } from "../ui/Modal";
import { StageMove, undoStageMove } from "../../../lib/useAutomationStore";
import { appointmentService } from "../../../lib/appointmentService";
import { invoiceService } from "../../../lib/invoiceService";
import { History, Undo2, ArrowRight, Zap, User, Clock, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface StageMovementTimelineModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityType: "appointment" | "invoice";
  moves: StageMove[];
  title?: string;
}

export default function StageMovementTimelineModal({
  isOpen,
  onClose,
  entityType,
  moves,
  title,
}: StageMovementTimelineModalProps) {
  const entityMoves = moves.filter((m) => m.recordType === entityType);

  const handleUndo = (move: StageMove) => {
    const success = undoStageMove(move.id);
    if (!success) {
      toast.error("Could not undo this move");
      return;
    }

    // Rollback record stage if fromStageId is available
    if (move.fromStageId) {
      try {
        if (entityType === "appointment") {
          appointmentService.moveToStage(move.recordId, move.fromStageId, {
            type: "manual",
            ruleName: `Undo stage move to ${move.toStageName}`,
          });
        } else if (entityType === "invoice") {
          invoiceService.moveToStage(move.recordId, move.fromStageId, {
            type: "manual",
            ruleName: `Undo stage move to ${move.toStageName}`,
          });
        }
      } catch (err) {
        console.warn("Rollback stage adjustment error:", err);
      }
    }

    toast.success(`Stage move undone successfully!`);
  };

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-primary-fg-600" />
          <span style={{ fontFamily: "DM Sans, sans-serif" }}>
            {title || `${entityType === "appointment" ? "Appointment" : "Invoice"} Stage History`}
          </span>
        </div>
      }
      maxWidth="lg"
    >
      <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
        <p className="text-xs text-fg-muted-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
          Audit trail showing stage transitions, automation rules that triggered them, and 1-click Undo.
        </p>

        {entityMoves.length === 0 ? (
          <div className="py-12 text-center text-fg-subtle-alt text-sm">
            No stage movements recorded for {entityType}s yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {entityMoves.map((m) => {
              const causeText = m.cause?.ruleName || m.cause?.eventName || m.cause?.type || "Rule";
              const isRule = m.cause?.type === "rule";
              const isManual = m.cause?.type === "manual";

              return (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-xl border transition-all flex items-start justify-between gap-4 ${
                    m.reverted
                      ? "bg-surface-subtle/70 border-line-alt opacity-60"
                      : "bg-surface border-line-alt hover:border-primary-200 shadow-xs"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        m.reverted
                          ? "bg-surface-muted-alt text-fg-subtle-alt"
                          : isRule
                          ? "bg-accent-purple-50 text-accent-purple-fg-600 border border-accent-purple-200/60"
                          : "bg-primary-50 text-primary-fg-600 border border-primary-200/60"
                      }`}
                    >
                      {isRule ? <Zap className="w-4 h-4" /> : <User className="w-4 h-4" />}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          Record #{m.recordId}
                        </span>
                        <ArrowRight className="w-3 h-3 text-fg-subtle-alt" />
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary-50 text-primary-fg-700 border border-primary-200/60">
                          {m.toStageName || m.toStageId}
                        </span>
                        {m.reverted && (
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-semibold bg-surface-strong-alt text-fg-secondary-alt">
                            Undone
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-fg-tertiary-alt mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Moved to <strong className="text-fg-alt">{m.toStageName || m.toStageId}</strong> because{" "}
                        <span className="text-primary-fg-700 font-medium">{causeText}</span>
                      </p>

                      <div className="flex items-center gap-1.5 text-[11px] text-fg-subtle-alt mt-1">
                        <Clock className="w-3 h-3" />
                        <span>{formatTimestamp(m.at)}</span>
                      </div>
                    </div>
                  </div>

                  {!m.reverted && (
                    <button
                      type="button"
                      onClick={() => handleUndo(m)}
                      className="px-2.5 py-1.5 rounded-lg border border-line-alt text-fg-secondary-alt hover:bg-surface-subtle text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      title="Undo stage move and rollback record"
                    >
                      <Undo2 className="w-3.5 h-3.5 text-fg-muted-alt" />
                      <span>Undo</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
