import React, { useState } from "react";
import { CreditCard, User, Calendar, FileText, Hash, Building2 } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import DocumentsTab from "../profile/DocumentsTab";
import { fmtMoney } from "../../../lib/regionMoney";

export interface PaymentDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  payment: any | null;
  onViewInvoice?: (invoiceId: string) => void;
}

function DetailRow({
  icon,
  label,
  value,
  highlight,
}: {
  icon?: React.ReactNode;
  label: string;
  value: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-line-subtle last:border-b-0">
      <div className="flex items-center gap-2 text-xs text-fg-muted shrink-0">
        {icon}
        <span>{label}</span>
      </div>
      <div
        className={`text-right text-xs font-semibold break-words ${
          highlight ? "text-fg text-sm" : "text-fg-secondary"
        }`}
      >
        {value || "-"}
      </div>
    </div>
  );
}

export default function PaymentDetailDrawer({
  isOpen,
  onClose,
  payment,
  onViewInvoice,
}: PaymentDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "documents">("overview");

  if (!payment) return null;

  const isLinkedInvoice =
    payment.invoiceId &&
    payment.invoiceId !== "UNLINKED" &&
    !String(payment.invoiceId).startsWith("DEP-");

  const isRefund = String(payment.paymentType || "").toLowerCase() === "refund";

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-[760px]"
      title={`${payment.clientName || "Client"} · ${payment.shortId || payment.id}`}
      subtitle={`${fmtMoney(Number(payment.amount) || 0)} · ${payment.date || "-"}`}
      icon={<CreditCard className="w-4 h-4" />}
      tabs={
        <div className="flex items-center gap-6 -mb-2.5">
          {(
            [
              { id: "overview", label: "Overview" },
              { id: "documents", label: "Documents" },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2.5 text-[13px] transition-colors relative cursor-pointer focus:outline-none focus-visible:outline-none ${
                  isSelected ? "text-brand-fg font-semibold" : "text-fg-subtle hover:text-fg-secondary font-medium"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {tab.label}
                {isSelected && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />}
              </button>
            );
          })}
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          {isLinkedInvoice && onViewInvoice && (
            <button
              type="button"
              onClick={() => onViewInvoice(payment.invoiceId)}
              className="h-9 px-4 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
            >
              Open Invoice
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl bg-emphasis-soft hover:bg-emphasis text-white text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >

      {/* TAB 1: SYSTEM PAYMENT OVERVIEW (No Activity, No Custom Fields/Layout) */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* Amount & Status Summary Card */}
          <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                {isRefund ? "Refund Amount" : "Amount Paid"}
              </p>
              <p
                className={`text-2xl font-bold mt-1 tabular-nums ${
                  isRefund ? "text-amber-700" : "text-fg"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {fmtMoney(Number(payment.amount) || 0)}
              </p>
            </div>
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                isRefund
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
              }`}
            >
              {isRefund ? "Refund" : "Recorded"}
            </span>
          </div>

          {/* Transaction Details Section */}
          <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
            <h4
              className="text-xs font-bold uppercase tracking-wider text-fg-secondary mb-2"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Transaction Details
            </h4>
            <div>
              <DetailRow
                icon={<Hash className="w-3.5 h-3.5 text-fg-subtle" />}
                label="Payment ID"
                value={<span className="font-mono">{payment.shortId || payment.id}</span>}
              />
              <DetailRow
                icon={<User className="w-3.5 h-3.5 text-fg-subtle" />}
                label="Client"
                value={payment.clientName || "-"}
              />
              <DetailRow
                icon={<FileText className="w-3.5 h-3.5 text-fg-subtle" />}
                label="Entity"
                value={
                  <span className="font-mono">
                    {payment.invoiceLabel || payment.invoiceId || "Unlinked"}
                  </span>
                }
              />
              <DetailRow
                icon={<Calendar className="w-3.5 h-3.5 text-fg-subtle" />}
                label="Payment Date"
                value={payment.date || "-"}
              />
              <DetailRow
                icon={<CreditCard className="w-3.5 h-3.5 text-fg-subtle" />}
                label="Payment Method"
                value={payment.method || "-"}
              />
              <DetailRow
                icon={<FileText className="w-3.5 h-3.5 text-fg-subtle" />}
                label="Payment Type"
                value={payment.paymentType || "Self-Pay"}
              />
              {payment.insuranceProvider && (
                <DetailRow
                  icon={<Building2 className="w-3.5 h-3.5 text-fg-subtle" />}
                  label="Insurance Provider"
                  value={payment.insuranceProvider}
                />
              )}
              <DetailRow
                icon={<Hash className="w-3.5 h-3.5 text-fg-subtle" />}
                label="Reference / TXN ID"
                value={<span className="font-mono">{payment.referenceLabel || payment.reference || "-"}</span>}
              />
            </div>
          </div>

          {/* Notes Section (if present) */}
          {payment.note && (
            <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs space-y-1.5">
              <h4
                className="text-xs font-bold uppercase tracking-wider text-fg-secondary"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Notes
              </h4>
              <p className="text-xs text-fg-secondary leading-relaxed whitespace-pre-wrap">
                {payment.note}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DOCUMENTS (Exact same DocumentsTab component as Invoices, with built-in horizontal scroller) */}
      {activeTab === "documents" && (
        <div className="min-w-0 overflow-x-auto">
          <DocumentsTab
            client={{
              id: payment.clientId || payment.id,
              name: payment.clientName || "Client",
              email: payment.clientEmail || "",
              phone: payment.clientPhone || "",
            }}
            processName="Payments"
            title="Payment Documents"
            entityType="invoice"
            entityId={payment.shortId || payment.id}
            hideClientDefaultDocs={true}
          />
        </div>
      )}
    </DrawerShell>
  );
}
