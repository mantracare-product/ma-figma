import { type Claim } from "../../../lib/claimsStore";
import ClaimDetailDrawer from "./ClaimDetailDrawer";

interface CreateClaimDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onClaimCreated: (createdClaim: Claim, autoOpenSubmitModal?: boolean) => void;
  initialAppointmentId?: string;
  initialClientId?: string;
  initialInvoiceId?: string;
  initialPatientName?: string;
  initialInsurance?: { payerId: string; policyNo: string; region: "IN" | "US" };
  claimToEdit?: Claim | null;
  /** The workflow selected on the Claims page; decides the default "who works it" choice. */
  initialWorkflowId?: string;
}

/**
 * Unified Create / Edit Claim Drawer.
 * Delegates directly to ClaimDetailDrawer so Create and View/Edit share the exact same layout, ribbon, cards, tabs, and activity panel.
 */
export default function CreateClaimDrawer({
  isOpen,
  onClose,
  onClaimCreated,
  initialWorkflowId,
  initialAppointmentId,
  initialClientId,
  initialInvoiceId,
  initialPatientName,
  initialInsurance,
  claimToEdit,
}: CreateClaimDrawerProps) {
  return (
    <ClaimDetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      claim={claimToEdit ?? null}
      isCreateMode={!claimToEdit}
      initialWorkflowId={initialWorkflowId}
      initialAppointmentId={initialAppointmentId}
      initialClientId={initialClientId}
      initialInvoiceId={initialInvoiceId}
      initialPatientName={initialPatientName}
      initialInsurance={initialInsurance}
      onClaimCreated={onClaimCreated}
    />
  );
}
