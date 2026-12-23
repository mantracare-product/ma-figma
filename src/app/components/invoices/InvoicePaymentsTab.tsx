import { useState } from "react";
import { Plus, CreditCard } from "lucide-react";
import { SegmentedStageBar } from "../common/SegmentedStageBar";
import { resolvePaymentStage, getPaymentWorkflows, setRecordedPaymentStage } from "../../../lib/paymentWorkflow";
import { TableComponent } from "../ui/TableComponent";
import MetricCapsuleRow from "../ui/MetricCapsuleRow";
import PageTopBar from "../layout/PageTopBar";
import PaymentSettingsDrawer from "./PaymentSettingsDrawer";
import PaymentRowMenu from "../payments/PaymentRowMenu";
import WorkflowGearDropdown from "../workflow/WorkflowGearDropdown";

export interface InvoicePaymentsTabProps {
  clientName?: string;
  /** Shown in the Reference column when a payment has none (an invoice number, a claim number). */
  entityRef?: string;
  totalAmount: number;
  amountPaid: number;
  credit: number;
  payments: any[];
  canAdd: boolean;
  onAdd: () => void;
  fmtMoney: (n: number) => string;
  emptyMessage?: string;
}

/**
 * Payments tab: four counters, a search/filter bar and the payments table.
 * Shared by the invoice drawer and the claim drawer so a payment looks and behaves the same in both.
 */
export default function InvoicePaymentsTab({
  clientName, entityRef, totalAmount, amountPaid, credit, payments, canAdd, onAdd, fmtMoney,
  emptyMessage = "No payments recorded yet for this invoice.",
}: InvoicePaymentsTabProps) {
  const [paymentSearch, setPaymentSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<"all" | "settled" | "sample">("all");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [, setTick] = useState(0);
  return (
    <>
      <div className="p-6 space-y-6">
        {/* KPI Capsule Row */}
        <MetricCapsuleRow
          dataTestId="invoice-payments-kpi"
          items={[
            {
              id: "total-amount",
              label: "TOTAL AMOUNT",
              value: fmtMoney(totalAmount),
              valueColor: "var(--fg-max-alt)",
            },
            {
              id: "amount-paid",
              label: "AMOUNT PAID",
              value: fmtMoney(amountPaid),
              valueColor: "var(--success-fg-600, #059669)",
            },
            {
              id: "balance-due",
              label: "BALANCE DUE",
              value: fmtMoney(Math.max(0, totalAmount - amountPaid)),
              valueColor: Math.max(0, totalAmount - amountPaid) > 0 ? "#D97706" : "var(--fg-muted)",
            },
            {
              id: "client-credit",
              label: "CLIENT CREDIT",
              value: fmtMoney(credit),
              valueColor: "var(--accent-purple-fg-600, #7C3AED)",
            },
          ]}
        />

        {/* Payments TopBar + Table wrapped in card container */}
        <div className="bg-surface rounded-2xl border border-line p-4 space-y-4 shadow-xs">
          <PageTopBar
            isBottomPanelAttached={false}
            searchQuery={paymentSearch}
            onSearchChange={setPaymentSearch}
            searchPlaceholder="Search payments..."
            filterPresets={[
              {
                id: "all",
                label: "All",
                count: payments.length,
                isActive: paymentFilter === "all" && !paymentSearch,
                onClick: () => {
                  setPaymentFilter("all");
                  setPaymentSearch("");
                },
              },
              {
                id: "settled",
                label: "Settled",
                count: payments.filter((p) => p.status !== "sample").length,
                isActive: paymentFilter === "settled",
                onClick: () => setPaymentFilter("settled"),
              },
              {
                id: "sample",
                label: "Sample",
                count: payments.filter((p) => p.status === "sample").length,
                isActive: paymentFilter === "sample",
                onClick: () => setPaymentFilter("sample"),
              },
            ]}
            primaryAction={
              canAdd
                ? {
                    label: "Add Payment",
                    icon: <Plus className="w-3.5 h-3.5" />,
                    onClick: () => onAdd(),
                  }
                : undefined
            }
            afterPrimaryAction={
              <WorkflowGearDropdown
                entityType="payment"
                processId="process-payment-default"
                processName="Payments"
                extraItems={[
                  {
                    label: "Payment settings",
                    icon: <CreditCard className="w-3.5 h-3.5 text-fg-muted shrink-0" />,
                    onClick: () => setSettingsOpen(true),
                    testId: "drawer-payment-settings-menu-item",
                  },
                ]}
                buttonClassName="p-2 h-[36px] w-[36px] flex items-center justify-center rounded-lg text-fg-muted-alt hover:text-fg-alt hover:bg-surface-muted-alt border border-border bg-surface transition-colors shrink-0 cursor-pointer shadow-2xs"
              />
            }
          />

          {/* Payments Table (matches main Payments table) */}
          <div className="overflow-hidden">
            <TableComponent<any>
              data={payments
                .map((p: any, idx: number) => {
                  const isRefundRow = Number(p.amount) < 0 || String(p.paymentType || "").toLowerCase() === "refund";
                  const isDepositRow = !isRefundRow && (!p.invoiceId || p.invoiceId === "UNLINKED" || Boolean(p.isUnlinked));
                  const entityTypeLabel = isRefundRow ? "Refund" : isDepositRow ? "Deposit" : "Invoice";
                  const rawAllocs = Array.isArray(p.allocations) ? p.allocations : [];
                  const origAmt = Number(p.originalAmount ?? (rawAllocs.length > 0 ? p.originalTotal ?? p.amount : p.amount)) || 0;
                  const allocatedSum = rawAllocs.reduce((s: number, a: any) => s + (Number(a.amount) || 0), 0);
                  const remainingBalance = isDepositRow && origAmt > 0 ? Math.max(0, Math.round((origAmt - allocatedSum) * 100) / 100) : 0;
                  return {
                    ...p,
                    shortId: /^pay_\d+$/.test(String(p.id)) ? String(p.id) : `pay_${idx + 1}`,
                    entityTypeLabel,
                    clientName: clientName || "Client",
                    entityRefId: p.reference || entityRef || "-",
                    remainingBalance,
                    isRefundRow,
                  };
                })
                .filter((p: any) => {
                  if (paymentFilter === "settled" && p.status === "sample") return false;
                  if (paymentFilter === "sample" && p.status !== "sample") return false;
                  const q = paymentSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    String(p.shortId || p.id || "").toLowerCase().includes(q) ||
                    String(p.entityTypeLabel || "").toLowerCase().includes(q) ||
                    String(p.method || "").toLowerCase().includes(q) ||
                    String(p.reference || "").toLowerCase().includes(q) ||
                    String(p.date || "").toLowerCase().includes(q) ||
                    String(p.amount || "").toLowerCase().includes(q)
                  );
                })}
              columns={[
                {
                  id: "paymentId",
                  header: "Payment ID",
                  render: (row) => (
                    <span className="text-xs font-medium text-fg font-mono">
                      {row.shortId || row.id || "-"}
                    </span>
                  ),
                },
                {
                  id: "date",
                  header: "Date",
                  render: (row) => (
                    <span className="text-xs text-fg-secondary">
                      {row.date || "-"}
                    </span>
                  ),
                },
                {
                  id: "client",
                  header: "Client",
                  render: (row) => (
                    <span className="text-xs text-fg-secondary">
                      {row.clientName}
                    </span>
                  ),
                },
                {
                  id: "stage",
                  header: "Stage",
                  render: (row) => {
                    if (row.status === "sample") return <span className="text-xs text-fg-subtle">-</span>;
                    const resolved = resolvePaymentStage(row);
                    const wfStages = resolved.workflow?.stages || getPaymentWorkflows()[0]?.stages || [];
                    const matchedStage = resolved.stage || wfStages[0];
                    return (
                      <div onClick={(e) => e.stopPropagation()}>
                        <SegmentedStageBar
                          stages={wfStages}
                          currentStageName={matchedStage?.name}
                          currentStageId={matchedStage?.id}
                          onStageSelect={(st) => {
                            setRecordedPaymentStage(String(row.id), st.id);
                            setTick((t) => t + 1);
                          }}
                        />
                      </div>
                    );
                  },
                },
                {
                  id: "paymentType",
                  header: "Payment Type",
                  render: (row) => (
                    <span className="text-xs text-fg-secondary">
                      {row.paymentType || "Self-Pay"}
                    </span>
                  ),
                },
                {
                  id: "reference",
                  header: "Reference",
                  render: (row) => (
                    <span className="text-xs font-mono text-fg-secondary">
                      {row.entityRefId}
                    </span>
                  ),
                },
                {
                  id: "amount",
                  header: "Amount",
                  align: "right",
                  render: (row) => {
                    const amt = Number(row.amount) || 0;
                    const isNeg = amt < 0 || row.isRefundRow;
                    const absVal = Math.abs(amt);
                    return (
                      <span className={`text-xs font-semibold tabular-nums ${isNeg ? "text-rose-600" : "text-fg"}`}>
                        {isNeg ? `-${fmtMoney(absVal)}` : fmtMoney(absVal)}
                      </span>
                    );
                  },
                },
                {
                  id: "balance",
                  header: "Balance",
                  align: "right",
                  render: (row) =>
                    row.remainingBalance > 0 ? (
                      <span className="text-xs font-semibold tabular-nums text-primary-fg-600">
                        {fmtMoney(row.remainingBalance)}
                      </span>
                    ) : (
                      <span className="text-xs text-fg-muted">-</span>
                    ),
                },
                {
                  id: "menu",
                  header: "",
                  align: "right",
                  render: (row) =>
                    row.status === "sample" ? null : (
                      <PaymentRowMenu paymentId={row.id} amount={Number(row.amount || 0)} />
                    ),
                },
              ]}
              getRowId={(row) => row.id}
              emptyMessage={emptyMessage}
            />
          </div>
        </div>
      </div>
      <PaymentSettingsDrawer isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
