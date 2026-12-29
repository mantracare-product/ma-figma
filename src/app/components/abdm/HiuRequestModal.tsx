import React, { useEffect, useState } from "react";
import { AlertCircle, Check, ChevronDown, ShieldCheck } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { Button } from "../ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  ABDM_RECORD_TYPES,
  type AbdmRecordType,
} from "../../../lib/abdm/recordTypesMapping";
import {
  HIU_PURPOSES,
  createHiuConsentRequest,
  getM3NowMs,
  validateHiuRequestForm,
  type HiuConsentRequest,
  type HiuPurpose,
} from "../../../lib/abdm/m3Hiu";

export interface HiuRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  patientId: string;
  patientName: string;
  abhaNumber: string;
  abhaAddress: string;
  requesterName: string;
  requesterRegNo: string;
  prefillFrom?: HiuConsentRequest | null;
  onCreated?: (req: HiuConsentRequest) => void;
}

const addDays = (baseMs: number, days: number) =>
  new Date(baseMs + days * 86_400_000).toISOString().slice(0, 10);

export default function HiuRequestModal({
  isOpen,
  onClose,
  orgId,
  patientId,
  patientName,
  abhaNumber,
  abhaAddress,
  requesterName,
  requesterRegNo,
  prefillFrom,
  onCreated,
}: HiuRequestModalProps) {
  const [purpose, setPurpose] = useState<HiuPurpose>("Care Management");
  const [recordTypes, setRecordTypes] = useState<AbdmRecordType[]>([...ABDM_RECORD_TYPES]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [answerBy, setAnswerBy] = useState("");
  const [accessEnds, setAccessEnds] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simSendFailure, setSimSendFailure] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const nowMs = getM3NowMs();
    const today = new Date(nowMs).toISOString().slice(0, 10);
    setPurpose(prefillFrom?.purpose ?? "Care Management");
    setRecordTypes(prefillFrom?.recordTypes?.length ? [...prefillFrom.recordTypes] : [...ABDM_RECORD_TYPES]);
    setFromDate(prefillFrom?.fromDate ?? addDays(nowMs, -30));
    setToDate(prefillFrom?.toDate && prefillFrom.toDate <= today ? prefillFrom.toDate : today);
    setAnswerBy(addDays(nowMs, 2));
    setAccessEnds(addDays(nowMs, 14));
    setSubmitting(false);
    setError(null);
    setSimSendFailure(false);
  }, [isOpen, prefillFrom]);

  const allSelected = recordTypes.length === ABDM_RECORD_TYPES.length;

  const toggleType = (rt: AbdmRecordType) => {
    setRecordTypes((prev) =>
      prev.includes(rt) ? prev.filter((x) => x !== rt) : [...prev, rt]
    );
  };

  const handleSend = () => {
    if (submitting) return;
    setError(null);
    const valErr = validateHiuRequestForm({
      recordTypes,
      fromDate,
      toDate,
      answerBy,
      accessEnds,
    });
    if (valErr) {
      setError(valErr);
      return;
    }

    setSubmitting(true);
    try {
      const created = createHiuConsentRequest({
        orgId,
        patientId,
        patientName,
        abhaNumber,
        abhaAddress,
        purpose,
        recordTypes,
        fromDate,
        toDate,
        answerBy,
        accessEnds,
        requesterName,
        requesterRegNo,
        simulateSendFailure: simSendFailure,
      });
      onCreated?.(created);
      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to send ABDM consent request.");
      setSubmitting(false);
    }
  };

  const recordTypesSummary =
    recordTypes.length === 0
      ? "Select record types..."
      : recordTypes.length === ABDM_RECORD_TYPES.length
      ? `All ${ABDM_RECORD_TYPES.length} record types selected`
      : recordTypes.length <= 2
      ? recordTypes.join(", ")
      : `${recordTypes.slice(0, 2).join(", ")} +${recordTypes.length - 2} more`;

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Request documents from ABHA"
      subtitle="Send an ABDM HIU consent request to the patient's ABHA app"
      icon={<ShieldCheck className="w-5 h-5 text-fg-secondary" />}
      width="max-w-xl"
      zIndex={700}
      bodyClassName="flex-1 overflow-y-auto p-5 space-y-4 bg-surface-subtle/50"
      footer={
        <div className="flex items-center justify-between w-full gap-3">
          {import.meta.env.DEV ? (
            <label className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted cursor-pointer">
              <input
                type="checkbox"
                checked={simSendFailure}
                onChange={(e) => setSimSendFailure(e.target.checked)}
              />
              <span>Simulate send error (&lt;/dev&gt;)</span>
            </label>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={submitting}
              onClick={handleSend}
            >
              {submitting ? "Sending..." : "Send request"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-xs text-danger-fg-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Section 1: Patient & Purpose */}
        <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary">
            Patient &amp; Purpose
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg-secondary">
                Patient ABHA address
              </label>
              <input
                type="text"
                readOnly
                value={abhaAddress}
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface-subtle text-xs font-mono text-fg-muted cursor-not-allowed"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg-secondary">
                Purpose
              </label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate">{purpose}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  className="w-72 p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[10010]"
                >
                  {HIU_PURPOSES.map((p) => (
                    <DropdownMenuItem
                      key={p}
                      onClick={() => setPurpose(p)}
                      className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                        purpose === p
                          ? "bg-primary-50 text-primary-fg-700 font-semibold"
                          : "text-fg-secondary hover:bg-surface-subtle"
                      }`}
                    >
                      <span>{p}</span>
                      {purpose === p && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>

        {/* Section 2: Record Scope & Dates */}
        <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary">
            Record Scope &amp; Dates
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg-secondary">
              Record types ({recordTypes.length}/{ABDM_RECORD_TYPES.length})
            </label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="w-full h-9 px-3 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-fg flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">{recordTypesSummary}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-80 p-1.5 bg-surface border border-line rounded-xl shadow-xl z-[10010]"
              >
                <DropdownMenuItem
                  onSelect={(e) => {
                    e.preventDefault();
                    setRecordTypes(allSelected ? [] : [...ABDM_RECORD_TYPES]);
                  }}
                  className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-primary-fg-700 rounded-lg cursor-pointer border-b border-line-subtle mb-1"
                >
                  <span>{allSelected ? "Clear all" : "Select all"}</span>
                  {allSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </DropdownMenuItem>
                {ABDM_RECORD_TYPES.map((rt) => {
                  const checked = recordTypes.includes(rt);
                  return (
                    <DropdownMenuItem
                      key={rt}
                      onSelect={(e) => {
                        e.preventDefault();
                        toggleType(rt);
                      }}
                      className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer ${
                        checked
                          ? "bg-primary-50/70 text-primary-fg-700 font-semibold"
                          : "text-fg-secondary hover:bg-surface-subtle"
                      }`}
                    >
                      <span>{rt}</span>
                      {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg-secondary">
                Records from
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg focus:outline-none focus:border-primary"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg-secondary">
                Records to
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg focus:outline-none focus:border-primary"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg-secondary">
                Patient must answer by
              </label>
              <input
                type="date"
                value={answerBy}
                onChange={(e) => setAnswerBy(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg focus:outline-none focus:border-primary"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg-secondary">
                Access ends
              </label>
              <input
                type="date"
                value={accessEnds}
                onChange={(e) => setAccessEnds(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface text-xs text-fg focus:outline-none focus:border-primary"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Requester Details */}
        <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary">
            Requester Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg-secondary">
                Requester name
              </label>
              <input
                type="text"
                readOnly
                value={requesterName}
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface-subtle text-xs text-fg-muted cursor-not-allowed"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg-secondary">
                Registration number
              </label>
              <input
                type="text"
                readOnly
                value={requesterRegNo}
                className="w-full h-9 px-3 rounded-lg border border-line bg-surface-subtle text-xs font-mono text-fg-muted cursor-not-allowed"
              />
            </div>
          </div>
        </div>
      </div>
    </DrawerShell>
  );
}
