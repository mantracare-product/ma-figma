import React from "react";
import { FileText, Download, CheckCircle2, Clock, XCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { StoredClientDocument } from "../../../lib/clientDocumentsStore";
import DrawerShell from "../ui/DrawerShell";

export interface DocumentPreviewDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  document: StoredClientDocument | null;
  clientName: string;
  onToggleStatus?: (docId: string) => void;
}

export default function DocumentPreviewDrawer({
  isOpen,
  onClose,
  document,
  clientName,
  onToggleStatus,
}: DocumentPreviewDrawerProps) {
  if (!isOpen || !document) return null;

  const downloadUrl = document.pdfBlobUrl || document.pdfBase64;

  const handleDownload = () => {
    if (downloadUrl) {
      const link = window.document.createElement("a");
      link.href = downloadUrl;
      link.download = document.name;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      toast.success(`Downloaded "${document.name}"!`);
    } else {
      // Fallback text download
      const textBlob = new Blob([document.generatedContent || document.name], {
        type: "text/plain",
      });
      const url = URL.createObjectURL(textBlob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.name;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      toast.success(`Downloaded "${document.name}"!`);
    }
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={document.name}
      subtitle={`${document.category} • ${document.fileSize}`}
      icon={<FileText className="w-5 h-5 text-primary-fg-600" />}
      width="max-w-2xl"
      zIndex={600}
      footer={
        <div className="flex items-center justify-between w-full">
          {onToggleStatus ? (
            <button
              type="button"
              onClick={() => onToggleStatus(document.id)}
              className="px-3 py-1.5 border border-line-strong-alt rounded-lg text-xs font-semibold text-fg-secondary-alt bg-surface hover:bg-surface-muted-alt transition-colors cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Change Status ({document.status})
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-4 py-2 bg-emphasis-soft-alt hover:bg-emphasis-soft-alt2 text-fg-on-emphasis rounded-xl text-xs font-semibold transition-colors shadow-xs cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download File</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Document Content View (Pure HTML or text document sheet) */}
        <div className="border border-line rounded-2xl bg-surface shadow-md p-8 min-h-[380px] overflow-hidden w-full">
          <div className="overflow-x-auto max-w-full">
            {document.generatedContent ? (
              /<[a-z][\s\S]*>/i.test(document.generatedContent) ? (
                <div
                  className="prose prose-slate max-w-full text-sm text-fg leading-relaxed font-sans break-words [&_*]:max-w-full [&_table]:w-full [&_table]:table-auto [&_td]:break-all [&_th]:break-words [&_pre]:overflow-x-auto [&_code]:break-all"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                  dangerouslySetInnerHTML={{ __html: document.generatedContent }}
                />
              ) : (
                <pre
                  className="whitespace-pre-wrap text-sm text-fg-soft leading-relaxed font-sans break-words overflow-x-auto max-w-full"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {document.generatedContent}
                </pre>
              )
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-12">
                <FileText className="w-12 h-12 text-fg-faint mb-2" />
                <p className="text-xs font-semibold text-fg-secondary" style={{ fontFamily: "DM Sans, sans-serif" }}>
                  Document: {document.name}
                </p>
                <p className="text-[11px] text-fg-subtle mt-1 max-w-xs" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Official client document record for {clientName}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Metadata Details */}
        <div className="grid grid-cols-2 gap-4 p-4 bg-surface-subtle rounded-xl text-xs">
          <div>
            <span className="text-fg-muted-alt block">Uploaded By:</span>
            <span className="font-semibold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
              {document.uploadedBy}
            </span>
          </div>
          <div>
            <span className="text-fg-muted-alt block">Uploaded Date:</span>
            <span className="font-semibold text-fg-alt" style={{ fontFamily: "DM Sans, sans-serif" }}>
              {document.uploadedDate}
            </span>
          </div>
          <div>
            <span className="text-fg-muted-alt block">Status:</span>
            <span
              className="font-semibold inline-flex items-center gap-1 mt-0.5"
              style={{
                color:
                  document.status === "Verified"
                    ? "#047857"
                    : document.status === "Pending Review"
                      ? "#B45309"
                      : "#B91C1C",
                fontFamily: "Outfit, sans-serif",
              }}
            >
              {document.status === "Verified" ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : document.status === "Pending Review" ? (
                <Clock className="w-3.5 h-3.5" />
              ) : (
                <XCircle className="w-3.5 h-3.5" />
              )}
              <span>{document.status}</span>
            </span>
          </div>
          <div>
            <span className="text-fg-muted-alt block">Category:</span>
            <span className="font-semibold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
              {document.category}
            </span>
          </div>
        </div>

        {document.notes && (
          <div className="p-3 bg-primary-50/50 border border-primary-100 rounded-xl text-xs">
            <span className="font-semibold text-primary-fg-900 block mb-0.5">Notes:</span>
            <span className="text-primary-fg-700">{document.notes}</span>
          </div>
        )}
      </div>
    </DrawerShell>
  );
}
