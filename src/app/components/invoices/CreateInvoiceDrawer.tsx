import type { ClientInvoice } from "../../types/invoiceTypes";
import InvoiceDetailDrawer from "./InvoiceDetailDrawer";

interface CreateInvoiceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  editingInvoice?: ClientInvoice | null;
  prefillClientId?: string;
  prefillClientName?: string;
  prefillAppointmentId?: string | number;
  prefillAppointmentTitle?: string;
}

/**
 * Unified Create / Edit Invoice Drawer.
 * Delegates directly to InvoiceDetailDrawer so Create and View/Edit share the exact same layout, cards, and tabs.
 */
export default function CreateInvoiceDrawer({
  isOpen,
  onClose,
  editingInvoice,
  prefillClientId,
  prefillClientName,
  prefillAppointmentId,
  prefillAppointmentTitle,
}: CreateInvoiceDrawerProps) {
  return (
    <InvoiceDetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      invoice={editingInvoice ?? null}
      mode={editingInvoice ? "view" : "create"}
      prefillClientId={prefillClientId}
      prefillClientName={prefillClientName}
      prefillAppointmentId={prefillAppointmentId}
      prefillAppointmentTitle={prefillAppointmentTitle}
    />
  );
}
