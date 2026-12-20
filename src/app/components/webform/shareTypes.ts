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

export interface SharePaymentAmountConfig {
  /** Maximum allowed amount (remaining balance or billed total if nothing paid). */
  balanceDue: number;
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
  /** Optional payment link amount picker (Balance Amount / Custom). */
  paymentAmountConfig?: SharePaymentAmountConfig;
  /** What the generated Payment is for (shown on the Payment, linked back to the invoice). */
  paymentContext?: { invoiceId?: string; invoiceLabel?: string };
  /** Optional initial amount mode when opened from Send Invoice dropdown. */
  initialAmountMode?: "balance" | "custom";
  /** Optional callback when used as a payment link picker/editor inside Send Invoice. */
  onApplyPaymentLink?: (link: { url: string; label: string; amount?: number }) => void;
  /** Optional z-index override (useful when nested above another drawer). */
  zIndex?: number;
  /** Optional initial channel (e.g. "whatsapp", "sms", "email"). */
  initialChannel?: ShareChannel;
  /** Optional pre-selected recipients (e.g. from Contacts bulk selection). */
  initialClients?: ShareClient[];
  /** Hide the Form/Flow Link copy block when sharing messages/templates directly. */
  hideLinkSection?: boolean;
  /** Optional pre-selected WhatsApp template ID. */
  initialTemplateId?: string;
  /** Optional pre-filled Email subject. */
  initialSubject?: string;
  /** Optional pre-filled SMS/Email message body. */
  initialMessage?: string;
  /** Lock the Channel dropdown so the user cannot switch channels. */
  lockChannel?: boolean;
  /** Pre-selected connected account / number. */
  initialConnectedAccount?: string;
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
