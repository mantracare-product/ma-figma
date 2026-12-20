import React from "react";
import PaymentDetailDrawer from "./PaymentDetailDrawer";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  clientId?: string;
  clientName?: string;
  preSelectedInvoiceId?: string | null;
  preSelectedClaimId?: string | null;
  defaultFrom?: "patient" | "insurer";
  existingPayment?: any | null;
}

/** Recording a payment and opening one are the same drawer now. This keeps the old entry point for its callers. */
export default function RecordPaymentModal({ existingPayment, ...rest }: Props) {
  return <PaymentDetailDrawer {...rest} payment={existingPayment || null} />;
}
