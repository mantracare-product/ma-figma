import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { CustomSideDrawer } from "../ui/drawer";
import ActivityTab, { ActivityLogEntry } from "../activity/ActivityTab";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import { appendActivity, getActivity, subscribeToActivity } from "../../../lib/activityEngine";
import { ClientDeposit, generateDepositReceiptDocument } from "../../../lib/depositsStore";
import { fmtMoney } from "../../../lib/regionMoney";

export interface DepositDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  deposit: ClientDeposit | null;
  onApplyToInvoice?: (deposit: ClientDeposit) => void;
}

export default function DepositDetailDrawer({
  isOpen,
  onClose,
  deposit,
  onApplyToInvoice,
}: DepositDetailDrawerProps) {
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);

  useEffect(() => {
    if (!isOpen || !deposit) return;
    const candidateIds = [deposit.clientId, deposit.id].filter(Boolean) as string[];

    const load = () => {
      let list = getActivity(candidateIds);
      const hasEntry = list.some((e) => (e as any).refId === deposit.id);
      if (!hasEntry) {
        appendActivity({
          clientId: deposit.clientId,
          processName: "Deposits",
          type: "payment_recorded" as any,
          refId: deposit.id,
          status: "completed",
          createdBy: "user",
          sourceStepName: deposit.method,
          timestamp: deposit.createdAt || new Date().toISOString(),
          details: {
            primary: `Deposit ${deposit.id} of ${fmtMoney(deposit.amount)} received`,
            secondary: `Available: ${fmtMoney(deposit.remainingBalance)} · Method: ${deposit.method}${deposit.reference ? ` · Ref: ${deposit.reference}` : ""}`,
          },
        });
        list = getActivity(candidateIds);
      }
      setActivities(list as any);
    };

    load();
    return subscribeToActivity(candidateIds, load);
  }, [isOpen, deposit?.id, deposit?.clientId, deposit?.remainingBalance]);

  if (!deposit) return null;

  return (
    <CustomSideDrawer
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="sm:max-w-5xl w-full"
      title={
        <div>
          <h3 className="text-[17px] font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
            {deposit.clientName} · {deposit.id}
          </h3>
          <p className="text-xs text-fg-muted mt-0.5">
            Client Deposit · {deposit.date}
          </p>
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              generateDepositReceiptDocument(deposit);
              toast.success(`Deposit receipt generated in ${deposit.clientName}'s Documents`);
            }}
            className="h-9 px-4 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer"
          >
            Generate Receipt
          </button>
          {onApplyToInvoice && deposit.remainingBalance > 0 && (
            <button
              type="button"
              onClick={() => onApplyToInvoice(deposit)}
              className="h-9 px-4 rounded-xl bg-brand hover:bg-primary-700 text-white text-xs font-semibold cursor-pointer"
            >
              Apply to Invoice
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
      <div className="flex flex-col lg:flex-row gap-5 items-start py-1">
        {/* Left: Deposit details */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">Amount Deposited</p>
              <p className="text-xl font-bold text-fg mt-1 tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
                {fmtMoney(deposit.amount)}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">Available Balance</p>
              <p className="text-xl font-bold text-emerald-700 mt-1 tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
                {fmtMoney(deposit.remainingBalance)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5 shadow-2xs space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
              Deposit Summary
            </h4>
            <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">Client</p>
                <p className="font-medium text-fg mt-0.5">{deposit.clientName}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">Deposit Date</p>
                <p className="font-medium text-fg mt-0.5">{deposit.date}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">Payment Method</p>
                <p className="font-medium text-fg mt-0.5">{deposit.method}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">Reference / Receipt #</p>
                <p className="font-medium text-fg mt-0.5">{deposit.reference || "-"}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">Deposit ID</p>
                <p className="font-medium text-fg mt-0.5 font-mono text-[11px]">{deposit.id}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">Used Amount</p>
                <p className="font-medium text-fg mt-0.5 tabular-nums">
                  {fmtMoney(Math.max(0, deposit.amount - deposit.remainingBalance))}
                </p>
              </div>
              {deposit.note && (
                <div className="col-span-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">Notes</p>
                  <p className="font-medium text-fg mt-0.5">{deposit.note}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Activity sidebar */}
        <ActivitySidebarShell
          isCollapsed={isActivityCollapsed}
          onCollapsedChange={setIsActivityCollapsed}
          activities={activities}
          clientId={deposit.clientId}
          clientName={deposit.clientName}
          processName="Deposits"
          exportFilenamePrefix={`deposit-${deposit.id}`}
          motionKeyPrefix="deposit"
        >
          <div className="w-full min-w-[340px] bg-surface rounded-xl border border-line p-4 shadow-xs">
            <ActivityTab
              activity={activities}
              clientId={deposit.clientId}
              clientName={deposit.clientName}
              processName="Deposits"
              onCloseParentDrawer={onClose}
              emptyMessage="No activity recorded for this deposit yet"
            />
          </div>
        </ActivitySidebarShell>
      </div>
    </CustomSideDrawer>
  );
}
