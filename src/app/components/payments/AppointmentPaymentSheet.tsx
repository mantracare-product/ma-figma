import React from "react";
import PaymentSheet, { formatMoney, type PaymentMethodId } from "./PaymentSheet";
import { recordAppointmentPayment } from "../../../lib/appointmentBooking";
import type { Appointment } from "../../../lib/appointmentService";

/**
 * Pay / collect the advance (or balance) of an appointment. Used by the client portal ("Pay advance")
 * and the admin drawer ("Collect advance"). Writes the result to the appointment record, so both stay in sync.
 */
export default function AppointmentPaymentSheet({
  appointment,
  kind = "advance",
  staff = false,
  onClose,
  onPaid,
}: {
  appointment: Appointment | null;
  kind?: "advance" | "balance";
  /** staff can also record offline payments */
  staff?: boolean;
  onClose: () => void;
  onPaid?: (apt: Appointment) => void;
}) {
  const pay = appointment?.payment;
  if (!appointment || !pay) return null;
  const amount = kind === "advance" ? pay.advanceAmount : pay.balanceDue;
  const methods: PaymentMethodId[] = staff ? ["offline", "card", "upi"] : ["card", "upi"];
  return (
    <PaymentSheet
      isOpen
      onClose={onClose}
      title={kind === "advance" ? `Pay advance (${pay.percent}%)` : "Pay balance"}
      subtitle={appointment.title}
      amount={amount}
      currency={pay.currency}
      methods={methods}
      lines={[
        { label: "Service price", value: formatMoney(pay.total, pay.currency) },
        ...(pay.advanceEnabled ? [{ label: `Advance (${pay.percent}%)`, value: formatMoney(pay.advanceAmount, pay.currency) }] : []),
        { label: "Due now", value: formatMoney(amount, pay.currency), strong: true },
      ]}
      onPay={(method) => {
        const res = recordAppointmentPayment(appointment.id, kind, method);
        if (res.ok && res.appointment) onPaid?.(res.appointment);
        return res;
      }}
    />
  );
}
