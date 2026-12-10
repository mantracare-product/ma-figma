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
  const { invoices, updateInvoice } = useInvoices();

  // When the insurer pays a claim, post the payment to its invoice (once) and note what the patient still owes.
  useEffect(() => {
    const settle = () => {
      for (const c of getStoredClaims()) {
        if (c.status !== "Paid" || !c.invoiceId || c.settledAt) continue;
        const inv = invoices.find((i) => String(i.id) === String(c.invoiceId));
        if (!inv) continue;
        const received = c.amountPaid || c.totalCharge || 0;
        const paid = Math.min(inv.total, (inv.amountPaid || 0) + received);
        const balance = Math.max(0, inv.total - paid);
        const at = new Date().toISOString();
        updateInvoice(inv.id, { amountPaid: paid, status: balance === 0 ? "paid" : "partial", paymentMode: "Insurance" as any, paidAt: balance === 0 ? at : inv.paidAt });
        saveClaim({
          ...c,
          settledAt: at,
          patientResponsibility: balance,
          claimActivity: [
            { id: `settle-${Date.now()}`, at, text: `${claimMoney(c, received)} posted to invoice ${c.invoiceNumber || inv.id}${balance ? `. Patient owes ${claimMoney(c, balance)}` : ""}` },
            ...(c.claimActivity || []),
          ],
        });
        toast.success(`Insurance payment posted to invoice ${c.invoiceNumber || inv.id}`);
      }
    };
    settle();
    window.addEventListener(CLAIMS_CHANGED_EVENT, settle);
    return () => window.removeEventListener(CLAIMS_CHANGED_EVENT, settle);
  }, [invoices, updateInvoice]);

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
