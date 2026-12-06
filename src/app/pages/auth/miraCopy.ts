export interface MiraCopyContext {
  entrySource?: string;
  email?: string;
  firstName?: string;
  orgName?: string;
  website?: string;
  resent?: boolean;
  errorMessage?: string;
}

export type MiraScreenKey =
  | "signup"
  | "verify"
  | "onboarding_1"
  | "onboarding_2"
  | "onboarding_3"
  | "onboarding_4"
  | "onboarding_5"
  | "onboarding_6"
  | "payment";

function formatDomain(website?: string): string {
  const raw = (website || "").trim();
  if (!raw || raw.includes("@")) return "";
  return raw.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
}

export const MIRA_COPY: Record<MiraScreenKey, (ctx: MiraCopyContext) => string> = {
  signup: (ctx) => {
    if (ctx.errorMessage) return ctx.errorMessage;
    if (ctx.entrySource === "mantra_practice") {
      return "Hi, I'm Mira. Let's set up your practice workspace.";
    }
    return "Hi, I'm Mira. Let's set up your free trial.";
  },

  verify: (ctx) => {
    if (ctx.errorMessage) return ctx.errorMessage;
    if (ctx.resent) return "Sent again. Check your inbox.";
    const cleanEmail = (ctx.email || "").trim();
    if (cleanEmail) {
      return `Code sent to ${cleanEmail}. Expires in 10 min.`;
    }
    return "I sent a six-digit code to your email.";
  },

  onboarding_1: (ctx) => {
    if (ctx.errorMessage) return ctx.errorMessage;
    const fn = (ctx.firstName || "").trim();
    const domain = formatDomain(ctx.website);
    if (domain) {
      return fn
        ? `Hi ${fn}, I pre-filled your clinic details from ${domain}.`
        : `I pre-filled your clinic details from ${domain}.`;
    }
    if (fn) {
      return `Nice to meet you, ${fn}. Tell me about your clinic.`;
    }
    return "Nice to meet you. Tell me about your clinic.";
  },

  onboarding_2: (ctx) => {
    if (ctx.errorMessage) return ctx.errorMessage;
    const org = (ctx.orgName || "").trim();
    const domain = formatDomain(ctx.website);
    if (domain) {
      return `I fetched your locations from ${domain}. Review or add more.`;
    }
    if (org) {
      return `Where do patients find ${org}?`;
    }
    return "Where do patients find you?";
  },

  onboarding_3: (ctx) => {
    if (ctx.errorMessage) return ctx.errorMessage;
    const domain = formatDomain(ctx.website);
    if (domain) {
      return `I fetched these services from ${domain}. Remove any you don't offer.`;
    }
    return "These are the services I found. Remove any you don't offer.";
  },

  onboarding_4: (ctx) => {
    if (ctx.errorMessage) return ctx.errorMessage;
    return "A couple of quick questions so I can set up your workspace.";
  },

  onboarding_5: (ctx) => {
    if (ctx.errorMessage) return ctx.errorMessage;
    return "Add the documents your team relies on. I'll learn from them.";
  },

  onboarding_6: (ctx) => {
    if (ctx.errorMessage) return ctx.errorMessage;
    return "Review your plan details and I'll launch your workspace.";
  },

  payment: (ctx) => {
    if (ctx.errorMessage) return ctx.errorMessage;
    const org = (ctx.orgName || "").trim();
    if (org) {
      return `Review your plan and pay to launch ${org}.`;
    }
    return "Review your plan and pay to launch your workspace.";
  },
};

export function getMiraLine(key: MiraScreenKey, ctx: MiraCopyContext = {}): string {
  const fn = MIRA_COPY[key] || MIRA_COPY.signup;
  return fn(ctx);
}
