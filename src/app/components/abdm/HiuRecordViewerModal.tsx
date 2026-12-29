import React from "react";
import { FileText, Shield } from "lucide-react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Badge } from "../ui/badge";
import type { HiuExternalRecord } from "../../../lib/abdm/m3Hiu";

export interface HiuRecordViewerModalProps {
  record: HiuExternalRecord | null;
  onClose: () => void;
}

export default function HiuRecordViewerModal({
  record,
  onClose,
}: HiuRecordViewerModalProps) {
  if (!record) return null;
  const isInvoice = record.category === "Invoice";

  return (
    <Modal
      isOpen={Boolean(record)}
      onClose={onClose}
      maxWidth="lg"
      title={record.title}
      footer={
        <div className="flex items-center justify-between w-full gap-3">
          <span className="text-[11px] text-fg-muted inline-flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            <span>Read-only external ABHA record · View only (no copy or download)</span>
          </span>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4 max-h-[68vh] overflow-y-auto pr-1 select-none">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line-subtle text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="text-[11px]">
              {record.category}
            </Badge>
            <span className="text-fg-secondary font-medium">{record.facilityName}</span>
          </div>
          <span className="text-fg-muted">
            {record.author} · {record.recordDate} · Access until {record.accessUntil}
          </span>
        </div>

        {/* Structured layout tailored for each of the 8 ABDM record types */}
        <div className="border border-line rounded-xl bg-surface-subtle/30 p-3.5 space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
            {record.category} Details
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {Object.entries(record.structuredFields).map(([k, v]) => (
              <div key={k} className="border border-line rounded-lg p-2.5 bg-surface">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-fg-muted">
                  {k.replace(/([A-Z])/g, " $1").trim()}
                </span>
                <span className="text-xs font-semibold text-fg">{v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Attachments (shown for all types except Invoice, which is structured only) */}
        {!isInvoice && record.attachments && record.attachments.length > 0 && (
          <div className="border border-line rounded-xl p-3.5 bg-surface space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
              Attached Document (Read-only preview)
            </p>
            {record.attachments.map((att) => (
              <div
                key={att.name}
                className="border border-dashed border-line rounded-lg p-4 bg-surface-subtle/40 flex items-center gap-3"
              >
                <FileText className="w-5 h-5 text-primary-fg-700 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-fg truncate">{att.name}</p>
                  <p className="text-[11px] text-fg-muted">
                    {att.type.toUpperCase()} · Rendered in read-only ABHA viewer ({record.sizeLabel})
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
