export type ChannelType = "whatsapp" | "sms" | "website" | "email" | "companion";

export const CHANNEL_CLASSES: Record<ChannelType, string> = {
  whatsapp: "bg-success-50 border border-success-200/60 text-success-fg-700-alt",
  sms: "bg-primary-50 border border-primary-200/60 text-brand-fg",
  website: "bg-surface-muted border border-line/80 text-fg-secondary",
  email: "bg-accent-rose-50 border border-accent-rose-200/60 text-accent-rose-fg-700",
  companion: "bg-accent-indigo-50 border border-accent-indigo-200/60 text-accent-indigo-fg-700",
};

export const CHANNEL_LABELS: Record<ChannelType, string> = {
  whatsapp: "WhatsApp",
  sms: "SMS",
  website: "Website",
  email: "Email",
  companion: "Companion",
};
