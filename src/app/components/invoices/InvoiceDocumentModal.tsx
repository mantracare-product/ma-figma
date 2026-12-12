import React from "react";
import { Modal } from "../ui/Modal";
import { ClientInvoice, InvoiceStatus } from "../../types/invoiceTypes";
import { useInvoices } from "../../context/InvoiceContext";
import { toast } from "sonner";
import {
  Printer,
  Send,
  FileText,
} from "lucide-react";

interface InvoiceDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: ClientInvoice | null;
}

export default function InvoiceDocumentModal({
  isOpen,
  onClose,
  invoice,
}: InvoiceDocumentModalProps) {
  const { sendInvoice } = useInvoices();

  if (!invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  const getStatusBadge = (status: InvoiceStatus) => {
    switch (status) {
      case "paid":
        return (
          <span className="px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-success-100 text-success-fg-800 border border-success-300">
            PAID
          </span>
        );
      case "partial":
        return (
          <span className="px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-warning-100 text-warning-fg-800 border border-warning-300">
            PARTIAL
          </span>
        );
      case "sent":
        return (
          <span className="px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-primary-100 text-primary-fg-800 border border-primary-300">
            SENT
          </span>
        );
      case "viewed":
        return (
          <span className="px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-accent-purple-100 text-accent-purple-fg-800 border border-accent-purple-300">
            VIEWED
          </span>
        );
      case "overdue":
        return (
          <span className="px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-accent-rose-100 text-accent-rose-fg-800 border border-accent-rose-300">
            OVERDUE
          </span>
        );
      case "void":
        return (
          <span className="px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-surface-strong-alt text-fg-secondary-alt border border-line-stronger-alt">
            VOID
          </span>
        );
      default:
        return (
          <span className="px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-warning-100 text-warning-fg-800 border border-warning-300">
            DRAFT
          </span>
        );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-primary-fg-600" />
          <h3 className="text-lg font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
            Invoice Document View
          </h3>
        </div>
      }
      footer={
        <div className="flex items-center justify-between w-full print:hidden">
          <div className="text-xs text-fg-muted font-medium">
            Client-Facing Official Printable Document
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-emphasis hover:bg-emphasis-soft text-fg-on-emphasis rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <Printer className="w-4 h-4" /> Print / Download PDF
            </button>
            <button
              onClick={() => {
                sendInvoice(invoice.id, "whatsapp");
                toast.success(`Invoice ${invoice.id} sent via WhatsApp`);
              }}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <Send className="w-4 h-4" /> Send Invoice
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 border border-line text-fg-secondary hover:bg-surface-subtle rounded-xl text-xs font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      }
    >
      {/* Printable Sheet Card */}
      <div className="bg-surface p-8 border border-line rounded-2xl shadow-sm space-y-8 print:p-0 print:border-none print:shadow-none max-h-[78vh] overflow-y-auto">
        {/* Business Letterhead & Header */}
        <div className="flex items-start justify-between border-b border-line pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl text-fg-on-emphasis bg-primary-600 flex items-center justify-center font-bold text-base shadow-sm">
                M
              </div>
              <span className="text-xl font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                MantraAssist RCM
              </span>
            </div>
            <p className="text-xs text-fg-subtle">123 Health Tech Ave, Suite 400, New York, NY 10001</p>
            <p className="text-xs text-fg-subtle">Phone: +1 (800) 555-0199 · Email: billing@mantraassist.com</p>
          </div>

          <div className="text-right space-y-2">
            <h2
              className="text-2xl font-bold tracking-tight uppercase text-primary-fg-600"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Official Invoice
            </h2>
            <div className="text-sm font-bold text-fg">{invoice.id}</div>
            <div>{getStatusBadge(invoice.status)}</div>
          </div>
        </div>

        {/* Bill To & Invoice Info Grid */}
        <div className="grid grid-cols-2 gap-8 text-xs">
          <div className="p-4 bg-surface-subtle border border-line rounded-xl space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle block mb-1">
              Billed To
            </span>
            <p className="text-sm font-bold text-fg">{invoice.clientName}</p>
            {invoice.clientEmail && <p className="text-fg-tertiary">{invoice.clientEmail}</p>}
            {invoice.clientPhone && <p className="text-fg-tertiary">{invoice.clientPhone}</p>}
          </div>

          <div className="p-4 bg-surface-subtle border border-line rounded-xl space-y-2">
            <div className="flex justify-between">
              <span className="text-fg-muted">Invoice Date:</span>
              <span className="font-semibold text-fg-soft">{invoice.createdAt.split("T")[0]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">Due Date:</span>
              <span className="font-semibold text-fg-soft">{invoice.dueDate}</span>
            </div>
            {invoice.paymentMode && (
              <div className="flex justify-between">
                <span className="text-fg-muted">Payment Mode:</span>
                <span className="font-semibold text-fg">{invoice.paymentMode}</span>
              </div>
            )}
            {invoice.appointmentTitle && (
              <div className="flex justify-between border-t border-line pt-1.5">
                <span className="text-fg-muted">Service:</span>
                <span className="font-semibold text-fg-soft">{invoice.appointmentTitle}</span>
              </div>
            )}
          </div>
        </div>

        {/* Itemized Table */}
        <div className="border border-line rounded-xl overflow-hidden text-xs">
          <table className="w-full text-left border-collapse">
            <thead className="bg-table-header-strong text-table-header-fg font-bold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-center">Qty</th>
                <th className="py-3 px-4 text-right">Unit Price</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle text-fg-soft font-medium">
              {invoice.lineItems.map((item) => (
                <tr key={item.id}>
                  <td className="py-3.5 px-4 font-semibold text-fg">{item.description}</td>
                  <td className="py-3.5 px-4 text-center">{item.quantity}</td>
                  <td className="py-3.5 px-4 text-right">${item.unitPrice.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-bold">${(item.quantity * item.unitPrice).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Financial Footer & Totals Summary */}
        <div className="flex justify-end pt-2">
          <div className="w-72 space-y-2 text-xs text-fg-secondary bg-surface-subtle p-4 border border-line rounded-xl">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-semibold text-fg">${invoice.subtotal.toFixed(2)}</span>
            </div>
            {invoice.discountAmount > 0 && (
              <div className="flex justify-between text-success-fg-600 font-medium">
                <span>Discount</span>
                <span>-${invoice.discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Sales Tax</span>
              <span>${invoice.taxAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-line-strong text-base font-bold text-fg">
              <span>Total Amount</span>
              <span className="text-primary-fg-600">${invoice.total.toFixed(2)}</span>
            </div>
            {invoice.amountPaid > 0 && (
              <div className="flex justify-between text-success-fg-600 font-bold border-t border-line pt-1">
                <span>Amount Paid</span>
                <span>-${invoice.amountPaid.toFixed(2)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Payment Terms & Instructions Footer */}
        <div className="border-t border-line pt-6 text-[11px] text-fg-subtle space-y-1 text-center italic">
          <p className="font-semibold text-fg-tertiary not-italic">Payment Terms & Instructions</p>
          <p>Payment is due within 14 days of invoice issue date. Thank you for your business.</p>
        </div>
      </div>
    </Modal>
  );
}
