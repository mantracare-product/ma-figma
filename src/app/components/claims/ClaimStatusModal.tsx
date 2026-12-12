import React from "react";
import {
  X,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Clock,
  Building2,
  Calendar,
  User,
  Hash,
  ArrowUpRight,
} from "lucide-react";
import { Claim } from "../../../lib/claimsStore";
import Button from "../ui/Button";

interface ClaimStatusModalProps {
  claim: Claim | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenCMS1500: (claim: Claim) => void;
}

export default function ClaimStatusModal({
  claim,
  isOpen,
  onClose,
  onOpenCMS1500,
}: ClaimStatusModalProps) {
  if (!isOpen || !claim) return null;

  const isPaid = claim.status === "Paid";
  const isAccepted = claim.status === "Accepted";
  const isUnderReview = claim.status === "Under Review";
  const isRejected = claim.status === "Rejected";

  const trackingNumber =
    claim.clearinghouseTrackingId ||
    `MTR-837P-${claim.id.replace(/[^0-9]/g, "").slice(0, 6) || "992811"}-OK`;
  const batchId = claim.clearinghouseBatchId || "BATCH-20260824-02";
  const ediControl = claim.ediControlNumber || "000049219";

  const getStatusColor = () => {
    if (isPaid) return "bg-success-50 text-success-fg-700 border-success-200";
    if (isAccepted) return "bg-primary-50 text-primary-fg-700 border-primary-200";
    if (isUnderReview) return "bg-accent-purple-50 text-accent-purple-fg-700 border-accent-purple-200";
    if (isRejected) return "bg-danger-50 text-danger-fg-700 border-danger-200";
    return "bg-accent-indigo-50 text-accent-indigo-fg-700 border-accent-indigo-200";
  };

  return (
    <div className="fixed inset-0 z-[1000] overflow-y-auto bg-emphasis/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-surface rounded-2xl shadow-2xl border border-line overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-surface-subtle border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              isPaid
                ? "bg-success-50 text-success-fg-600 border-success-200"
                : isRejected
                ? "bg-danger-50 text-danger-fg-600 border-danger-200"
                : "bg-accent-indigo-50 text-accent-indigo-fg-600 border-accent-indigo-200"
            }`}>
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Clearinghouse Status &bull; {claim.claimNumber}
                </h3>
                <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${getStatusColor()}`}>
                  {claim.status}
                </span>
              </div>
              <p className="text-xs text-fg-muted">
                Patient: <span className="font-semibold text-fg-secondary">{claim.patientName}</span> &bull; Payer:{" "}
                <span className="font-semibold text-fg-secondary">{claim.payer.name}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-fg-subtle hover:text-fg-tertiary rounded-lg hover:bg-surface-strong/60 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          {/* Status Hero Banner */}
          <div className={`p-4 rounded-xl border flex items-start gap-3.5 ${
            isPaid
              ? "bg-success-50/70 border-success-200"
              : isRejected
              ? "bg-danger-50/70 border-danger-200"
              : isAccepted
              ? "bg-primary-50/70 border-primary-200"
              : "bg-accent-indigo-50/70 border-accent-indigo-200"
          }`}>
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              isPaid
                ? "bg-success-100 text-success-fg-600"
                : isRejected
                ? "bg-danger-100 text-danger-fg-600"
                : isAccepted
                ? "bg-primary-100 text-primary-fg-600"
                : "bg-accent-indigo-100 text-accent-indigo-fg-600"
            }`}>
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                {isPaid
                  ? `Claim Settled & Paid in Full ($${(claim.amountPaid || claim.totalCharge).toFixed(2)})`
                  : isAccepted
                  ? "Electronic Claim Accepted by Payer"
                  : isUnderReview
                  ? "Claim In Adjudication / Under Review"
                  : isRejected
                  ? "Claim Rejected by Clearinghouse Gateway"
                  : "Electronic Claim Successfully Transmitted"}
              </h4>
              <p className="text-xs text-fg-tertiary mt-1">
                {isPaid
                  ? `Payment remitted via ERA 835 transaction to MantraCare Health Center LLC.`
                  : isRejected
                  ? (claim.rejectionReason || "Validation check failed: Missing active policy subscriber group alignment.")
                  : `Transmitted via ANSI ASC X12 EDI 837P to ${claim.payer.name} (Payer ID: ${claim.payer.payerId}).`}
              </p>
            </div>
          </div>

          {/* Clearinghouse Transmission Metadata */}
          <div className="bg-surface-subtle border border-line rounded-xl p-4">
            <h5 className="text-[11px] font-bold text-fg-subtle uppercase tracking-wider mb-3">
              Clearinghouse Gateway Details
            </h5>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Tracking #</span>
                <p className="font-mono font-bold text-fg-soft text-xs mt-0.5">
                  {trackingNumber}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Batch Identifier</span>
                <p className="font-mono font-semibold text-fg-soft text-xs mt-0.5">
                  {batchId}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">EDI Control #</span>
                <p className="font-mono font-semibold text-fg-soft text-xs mt-0.5">
                  {ediControl}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Gateway Ack</span>
                <p className="font-semibold text-success-fg-600 flex items-center gap-1 mt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> 999 Ack Accepted
                </p>
              </div>
            </div>
          </div>

          {/* Financial & Service Summary */}
          <div className="border border-line rounded-xl p-3.5 bg-surface grid grid-cols-3 gap-3 text-center">
            <div>
              <span className="text-[10px] text-fg-subtle uppercase font-bold block">Service Date</span>
              <span className="text-xs font-mono font-semibold text-fg-secondary mt-0.5 block">{claim.serviceDate}</span>
            </div>
            <div>
              <span className="text-[10px] text-fg-subtle uppercase font-bold block">Total Billed</span>
              <span className="text-xs font-mono font-bold text-fg mt-0.5 block">${claim.totalCharge.toFixed(2)}</span>
            </div>
            <div>
              <span className="text-[10px] text-fg-subtle uppercase font-bold block">Amount Paid</span>
              <span className={`text-xs font-mono font-bold mt-0.5 block ${isPaid ? "text-success-fg-600" : "text-fg-muted"}`}>
                ${(claim.amountPaid || 0).toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-surface-subtle border-t border-line flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onClose();
              onOpenCMS1500(claim);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-fg-secondary hover:text-danger-fg-600 hover:border-danger-200 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-danger-fg-600" />
            View CMS-1500 Form
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={onClose}
            className="text-xs bg-emphasis hover:bg-emphasis-soft text-fg-on-emphasis cursor-pointer"
          >
            Close Status
          </Button>
        </div>
      </div>
    </div>
  );
}
