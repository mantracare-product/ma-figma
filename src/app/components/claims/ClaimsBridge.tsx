import { addClaimPayment, getAllClaimPayments } from "../../../lib/claimPayments";
import { linkPayment } from "../../../lib/paymentLinking";
import { useEffect } from "react";
import { toast } from "sonner";
import { BRIDGE, adoptWindow, sendToRcm } from "../../../lib/mantraBridge";
import { applyTeamSync, sendAllRaised, type TeamSync } from "../../../lib/claimRaise";
import { CLAIMS_CHANGED_EVENT, getStoredClaims, saveClaim, claimMoney } from "../../../lib/claimsStore";
import { useInvoices } from "../../context/InvoiceContext";

/**
 * Listens for the claims team's app (RCM.MA). It answers "hello" with every raised claim,
 * applies the team's updates to the claims, and tells the clinic when the team asks for something.
 */
export default function ClaimsBridge() {
  const { invoices } = useInvoices();

  // When the insurer pays a claim, post the payment to its invoice (once) and note what the patient still owes.
  useEffect(() => {
    const settle = () => {
      for (const c of getStoredClaims()) {
        // Claims made from encounters are posted by postInsurancePayment (the insurer's money must not lower the patient's balance)
        if (c.status !== "Paid" || c.settledAt || c.encounterIds?.length) continue;
        // With an invoice: wait until it has loaded. Without one: the payment still belongs on the claim.
        const inv = c.invoiceId ? invoices.find((i) => String(i.id) === String(c.invoiceId)) : undefined;
        if (c.invoiceId && !inv) continue;
        const received = c.amountPaid || c.totalCharge || 0;
        const at = new Date().toISOString();
        // One insurer payment per claim, linked to its invoice. Nothing is written onto the invoice directly.
        const pid = `pmt-claim-${c.id}`;
        const existing = getAllClaimPayments().filter((p) => p.claimId === c.id);
        const covered = existing.reduce((n, p) => n + p.amount, 0);
        const need = inv ? Math.max(0, Math.min(received - covered, inv.total - (inv.amountPaid || 0))) : 0;
        if (!existing.some((p) => p.id === pid) && covered < received) {
          addClaimPayment(c, { amount: received - covered, date: at.slice(0, 10), method: "bank_transfer", note: "Paid via RCM.MA", id: pid } as any);
          if (inv && need > 0) linkPayment(pid, inv.id, need);
        }
        const paid = inv ? Math.min(inv.total, (inv.amountPaid || 0) + need) : received;
        const balance = inv ? Math.max(0, inv.total - paid) : 0;
        saveClaim({
          ...c,
          settledAt: at,
          patientResponsibility: balance,
          claimActivity: [
            { id: `settle-${Date.now()}`, at, text: inv ? `${claimMoney(c, received)} posted to invoice ${c.invoiceNumber || inv.id}${balance ? `. Patient owes ${claimMoney(c, balance)}` : ""}` : `${claimMoney(c, received)} received from the insurer` },
            ...(c.claimActivity || []),
          ],
        });
        toast.success(inv ? `Insurance payment posted to invoice ${c.invoiceNumber || inv.id}` : "Insurance payment recorded");
      }
    };
    settle();
    window.addEventListener(CLAIMS_CHANGED_EVENT, settle);
    return () => window.removeEventListener(CLAIMS_CHANGED_EVENT, settle);
  }, [invoices]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const m = e.data;
      if (!m || m.app !== BRIDGE) return;
      adoptWindow(e.source as Window);
      if (m.kind === "hello") {
        sendToRcm({ kind: "hello", from: "ma", reply: true });
        sendAllRaised();
      } else if (m.kind === "team.sync") {
        const r = applyTeamSync(m as TeamSync);
        r?.fresh.forEach((a) =>
          toast("Claims team needs something", { description: `${r.claim.patientName}: ${a.title}`, duration: 8000 }),
        );
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return null;
}
