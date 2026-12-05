/**
 * creditRatesConfig.ts
 * Path: src/lib/creditRatesConfig.ts
 *
 * Single source of truth for predefined per-entity credit deduction rules.
 * Read by Billing > Credit Usage cards, filter dropdown, and Usage History.
 */

export type CreditEntityId =
  | "outbound_calls"
  | "inbound_calls"
  | "sms"
  | "email_ai_replies"
  | "whatsapp_ai_replies"
  | "website_ai_replies"
  | "webhook_events"
  | "ai_scribe"
  | "phone_numbers";

export interface CreditEntityRate {
  id: CreditEntityId;
  title: string;
  subtitle: string;
  /** Predefined number of credits deducted, or null when only the unit is displayed */
  credits: number | null;
  /** Quantity of units per deduction (e.g. 1 minute, 20 AI SMS) */
  quantity: number;
  /** Singular unit label */
  unit: string;
  /** Optional plural unit label when quantity !== 1 */
  pluralUnit?: string;
  barColor: string;
  iconBg: string;
  pillColor: string;
}

export const CREDIT_ENTITY_RATES: Record<CreditEntityId, CreditEntityRate> = {
  outbound_calls: {
    id: "outbound_calls",
    title: "Outbound Calls",
    subtitle: "AI Voice & Telephony",
    credits: 1,
    quantity: 1,
    unit: "minute",
    pluralUnit: "minutes",
    barColor: "bg-[#1456f0]",
    iconBg: "bg-blue-50 text-[#1456f0]",
    pillColor: "bg-blue-50/80 text-[#1456f0] border-blue-200/70",
  },
  inbound_calls: {
    id: "inbound_calls",
    title: "Inbound Calls",
    subtitle: "Inbound AI Answering",
    credits: 1,
    quantity: 1,
    unit: "minute",
    pluralUnit: "minutes",
    barColor: "bg-blue-400",
    iconBg: "bg-blue-50/70 text-blue-600",
    pillColor: "bg-blue-50/70 text-blue-700 border-blue-200/70",
  },
  sms: {
    id: "sms",
    title: "AI SMS",
    subtitle: "AI SMS Messaging",
    credits: 1,
    quantity: 20,
    unit: "AI SMS",
    pluralUnit: "AI SMS",
    barColor: "bg-teal-500",
    iconBg: "bg-teal-50 text-teal-600",
    pillColor: "bg-teal-50/80 text-teal-700 border-teal-200/70",
  },
  email_ai_replies: {
    id: "email_ai_replies",
    title: "Email AI Replies",
    subtitle: "Automated Email Agent",
    credits: null,
    quantity: 1,
    unit: "AI-processed email",
    pluralUnit: "AI-processed emails",
    barColor: "bg-indigo-500",
    iconBg: "bg-indigo-50 text-indigo-600",
    pillColor: "bg-indigo-50/80 text-indigo-700 border-indigo-200/70",
  },
  whatsapp_ai_replies: {
    id: "whatsapp_ai_replies",
    title: "WhatsApp AI Replies",
    subtitle: "AI Replies & Stage Chatbot",
    credits: null,
    quantity: 1,
    unit: "AI reply",
    pluralUnit: "AI replies",
    barColor: "bg-cyan-500",
    iconBg: "bg-cyan-50 text-cyan-600",
    pillColor: "bg-cyan-50/80 text-cyan-700 border-cyan-200/70",
  },
  website_ai_replies: {
    id: "website_ai_replies",
    title: "Website AI Replies",
    subtitle: "Website Widget AI Agent",
    credits: null,
    quantity: 1,
    unit: "AI reply",
    pluralUnit: "AI replies",
    barColor: "bg-sky-600",
    iconBg: "bg-sky-50 text-sky-700",
    pillColor: "bg-sky-50/80 text-sky-700 border-sky-200/70",
  },
  webhook_events: {
    id: "webhook_events",
    title: "Workflow Automations",
    subtitle: "Automated Triggers & Webhooks",
    credits: null,
    quantity: 1,
    unit: "workflow automation",
    pluralUnit: "workflow automations",
    barColor: "bg-sky-500",
    iconBg: "bg-sky-50 text-sky-600",
    pillColor: "bg-sky-50/80 text-sky-700 border-sky-200/70",
  },
  ai_scribe: {
    id: "ai_scribe",
    title: "AI Scribe",
    subtitle: "Clinical Audio Scribe",
    credits: null,
    quantity: 1,
    unit: "scribe note or audio minute",
    pluralUnit: "scribe notes or audio minutes",
    barColor: "bg-slate-500",
    iconBg: "bg-slate-100 text-slate-600",
    pillColor: "bg-slate-100 text-slate-700 border-slate-200/80",
  },
  phone_numbers: {
    id: "phone_numbers",
    title: "Phone Numbers",
    subtitle: "Monthly Number Rental",
    credits: null,
    quantity: 1,
    unit: "number per month",
    pluralUnit: "numbers per month",
    barColor: "bg-slate-600",
    iconBg: "bg-slate-100 text-slate-700",
    pillColor: "bg-slate-100 text-slate-700 border-slate-200/80",
  },
};

export const CREDIT_ENTITY_ORDER: CreditEntityId[] = [
  "outbound_calls",
  "inbound_calls",
  "sms",
  "email_ai_replies",
  "whatsapp_ai_replies",
  "website_ai_replies",
  "webhook_events",
  "ai_scribe",
  "phone_numbers",
];

export function formatCreditRate(rate: CreditEntityRate): {
  hasRate: boolean;
  text: string;
} {
  const unitLabel = rate.quantity > 1 ? rate.pluralUnit || `${rate.unit}s` : rate.unit;
  if (rate.credits === null || rate.credits === undefined) {
    return {
      hasRate: false,
      text: `per ${rate.unit}`,
    };
  }
  const creditWord = rate.credits === 1 ? "credit" : "credits";
  const qtyPart = rate.quantity === 1 ? "" : `${rate.quantity} `;
  return {
    hasRate: true,
    text: `${rate.credits} ${creditWord} per ${qtyPart}${unitLabel}`,
  };
}

/**
 * Map legacy ledger feature names to the 9 canonical AI/billable entity IDs.
 */
export function mapLogFeatureToEntityId(linkedFeature?: string): CreditEntityId {
  if (!linkedFeature) return "outbound_calls";
  const norm = linkedFeature.trim().toLowerCase();
  if (norm === "calls" || norm === "outbound calls") return "outbound_calls";
  if (norm === "inbound calls") return "inbound_calls";
  if (norm === "sms" || norm === "ai sms" || norm === "sms & messaging" || norm === "sms & whatsapp") return "sms";
  if (norm === "email" || norm === "emails sent" || norm === "email ai replies") return "email_ai_replies";
  if (norm === "whatsapp ai replies" || norm === "whatsapp" || norm === "whatsapp messages") return "whatsapp_ai_replies";
  if (norm === "website ai replies") return "website_ai_replies";
  if (norm === "workflows" || norm === "webhook events" || norm === "workflow automations") return "webhook_events";
  if (norm === "ai scribe") return "ai_scribe";
  if (norm === "phone numbers") return "phone_numbers";
  return "outbound_calls";
}
