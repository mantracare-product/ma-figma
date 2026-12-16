export type ShareChannel = "sms" | "whatsapp" | "email" | "patient_app";
export type ShareTargetKind = "form" | "flow";

export interface ShareTarget {
  id: number;
  name: string;
  kind: ShareTargetKind;
  status?: "live" | "draft";
}

export interface ShareClient {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface ShareLiteralRecipient {
  id: string;
  value: string;
}

export interface ShareInstallmentOption {
  id: string;
  label: string;
  amount: number;
}

export interface SharePaymentAmountConfig {
  /** Maximum allowed amount (remaining balance or billed total if nothing paid). */
  balanceDue: number;
  /** Optional next installment amount (when workflow has installments enabled). */
  nextInstallment?: number;
  /** Optional label for the next installment (e.g. "2nd Installment"). */
  nextInstallmentLabel?: string;
  /** Optional list of remaining unpaid installments for multi-select. */
  availableInstallments?: ShareInstallmentOption[];
  /** Currency symbol for display (e.g. "₹" or "$"). */
  currencySymbol?: string;
}

export interface ShareFormDrawerProps {
  target: ShareTarget | null;
  onClose: () => void;
  /** Optional custom header eyebrow (e.g. "SHARE PAYMENT LINK"). */
  headerLabel?: string;
  /** Optional custom link label (e.g. "PAYMENT LINK"). */
  linkLabel?: string;
  /** Optional custom share URL overriding the default form/flow URL. */
  customUrl?: string;
  /** When set, locks the recipient to this single client (disables multi-select). */
  fixedClient?: ShareClient;
  /** Optional payment link amount picker (Full balance / Next installment / Custom). */
  paymentAmountConfig?: SharePaymentAmountConfig;
  onSend?: (payload: {
    formId: number;
    channel: ShareChannel;
    kind: ShareTargetKind;
    clients: ShareClient[];
    literals: ShareLiteralRecipient[];
    connectedAccount?: string;
    requestedAmount?: number;
  }) => void;
}

// ─── Condition types ──────────────────────────────────────────────────────────

export type ConditionOperator = "" | "Equal To" | "Not Equal To" | "Includes" | "Is Empty" | "Is Not Empty";

export interface ShareCondition {
  id: string;
  fieldSource: string;
  field: string;
  operator: ConditionOperator;
  value: string;
}
