import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import {
  releaseBlockers,
  releaseNumber,
  type ReleaseBlocker,
} from "../../../lib/platform/store";
import type { PlatformNumber } from "../../../lib/platform/types";

export interface AdminOrgReleaseNumberModalProps {
  number: PlatformNumber | null;
  onClose: () => void;
  onReleased?: (number: PlatformNumber) => void;
  onViewCalls?: () => void;
}

type ReleaseStep = "checking" | "blocked" | "confirm" | "provider_failure" | "success";

export default function AdminOrgReleaseNumberModal({
  number,
  onClose,
  onReleased,
  onViewCalls,
}: AdminOrgReleaseNumberModalProps) {
  const [step, setStep] = useState<ReleaseStep>("checking");
  const [blockers, setBlockers] = useState<ReleaseBlocker[]>([]);
  const [confirmedCheck, setConfirmedCheck] = useState(false);

  useEffect(() => {
    if (!number) return;
    setStep("checking");
    setConfirmedCheck(false);
    const t = window.setTimeout(() => {
      const found = releaseBlockers(number.id);
      setBlockers(found);
      setStep(found.length > 0 ? "blocked" : "confirm");
    }, 150);
    return () => window.clearTimeout(t);
  }, [number]);

  if (!number) return null;

  const handleConfirmRelease = () => {
    if (!confirmedCheck) return;
    const res = releaseNumber(number.id);
    if (!res.ok) {
      setBlockers(res.blockers);
      const hasRel4 = res.blockers.some((b) => b.code === "REL-4");
      setStep(hasRel4 ? "provider_failure" : "blocked");
      return;
    }
    setStep("success");
    toast.success(`Released ${number.number} back to ${number.provider}`);
    onReleased?.(number);
  };

  return (
    <Modal
      isOpen={!!number}
      onClose={onClose}
      title={
        step === "blocked"
          ? `Cannot release ${number.number}`
          : step === "provider_failure"
            ? `Release failed for ${number.number}`
            : step === "success"
              ? `Released ${number.number}`
              : `Release ${number.number}?`
      }
      footer={
        step === "checking" ? (
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        ) : step === "blocked" ? (
          <div className="flex justify-end gap-2">
            {onViewCalls && blockers.some((b) => b.code === "REL-2" || b.code === "REL-3") && (
              <Button
                variant="outline"
                onClick={() => {
                  onClose();
                  onViewCalls();
                }}
              >
                View calls
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              Close
            </Button>
          </div>
        ) : step === "confirm" ? (
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!confirmedCheck}
              onClick={handleConfirmRelease}
            >
              Release number
            </Button>
          </div>
        ) : step === "provider_failure" ? (
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button variant="primary" onClick={handleConfirmRelease}>
              <RotateCw className="w-3.5 h-3.5" />
              Retry
            </Button>
          </div>
        ) : (
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        )
      }
    >
      {step === "checking" && (
        <div className="flex items-center gap-2.5 py-4 text-sm text-fg-secondary">
          <Loader2 className="w-4 h-4 animate-spin text-brand-fg" />
          <span>Checking agents, workflows, and active calls...</span>
        </div>
      )}

      {step === "blocked" && (
        <div className="space-y-3">
          <p className="text-xs text-fg-muted">
            Resolve all blockers below before releasing this number:
          </p>
          <div className="space-y-2">
            {blockers.map((b) => (
              <div
                key={b.code}
                className="rounded-xl border border-danger-200 bg-danger-50 p-3 flex items-start gap-2.5 text-xs text-danger-fg-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-mono font-bold text-[11px]">{b.code}</div>
                  <div>{b.message}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {step === "confirm" && (
        <div className="space-y-4">
          <p className="text-sm text-fg-secondary">
            Release <strong className="font-mono">{number.number}</strong>? It goes back to{" "}
            <strong>{number.provider}</strong>. You cannot undo this.
          </p>
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-line bg-surface-subtle cursor-pointer text-xs text-fg">
            <input
              type="checkbox"
              checked={confirmedCheck}
              onChange={(e) => setConfirmedCheck(e.target.checked)}
              className="mt-0.5 rounded"
            />
            <span>I understand that releasing this number cannot be undone.</span>
          </label>
        </div>
      )}

      {step === "provider_failure" && (
        <div className="space-y-2">
          {blockers.map((b) => (
            <div
              key={b.code}
              className="rounded-xl border border-danger-200 bg-danger-50 p-3 flex items-start gap-2.5 text-xs text-danger-fg-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-mono font-bold text-[11px]">{b.code}</div>
                <div>{b.message}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {step === "success" && (
        <div className="flex items-center gap-2.5 py-2 text-sm text-success-fg-700">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>
            <strong className="font-mono">{number.number}</strong> has been released back to{" "}
            {number.provider}.
          </span>
        </div>
      )}
    </Modal>
  );
}
