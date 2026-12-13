import React, { ReactNode } from "react";
import { Play } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { UpgradeFeatureDrawer } from "../billing/UpgradeFeatureDrawer";

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;              // e.g. "How Contacts Works"
  videoUrl?: string;
  thumbnailUrl?: string;
  summary: string;
  bullets?: string[];
  guideUrl?: string;
  extraFooterButtons?: ReactNode;
}

const ROUTE_TO_FEATURE: Array<{ match: RegExp; moduleId: string; label: string }> = [
  { match: /^(\/|\/overview)$/i, moduleId: "overview", label: "Overview" },
  { match: /^\/clients/i, moduleId: "clients", label: "Contacts" },
  { match: /^\/appointments/i, moduleId: "appointments", label: "Appointment" },
  { match: /^\/calls/i, moduleId: "telephony", label: "Call" },
  { match: /^\/chats/i, moduleId: "messaging", label: "Chats" },
  { match: /^\/process/i, moduleId: "process", label: "Process" },
  { match: /^\/tasks/i, moduleId: "tasks", label: "Task" },
  { match: /^\/scribe/i, moduleId: "scribe", label: "AI Scribe" },
  { match: /^\/services/i, moduleId: "services", label: "Product Service" },
  { match: /^\/invoices/i, moduleId: "billing", label: "Invoice" },
  { match: /^\/claims/i, moduleId: "claims", label: "Insurance & Claims" },
  { match: /^\/reports/i, moduleId: "reports", label: "Reports" },
  { match: /^\/workflows/i, moduleId: "workflows", label: "Workflow" },
  { match: /^\/automation/i, moduleId: "automations", label: "Automation" },
  { match: /^\/knowledge/i, moduleId: "knowledge", label: "Knowledge Base" },
  { match: /^\/web-forms/i, moduleId: "documents", label: "Webforms" },
  { match: /^\/settings/i, moduleId: "settings", label: "Settings" },
];

export function HowItWorksModal({
  isOpen,
  onClose,
  title,
  summary,
  bullets = [],
}: HowItWorksModalProps) {
  const location = useLocation();
  const navigate = useNavigate();

  if (!isOpen) return null;

  const cleanedTitle = title
    .replace(/^how\s+/i, "")
    .replace(/\s+works$/i, "")
    .trim();

  const routeMatch = ROUTE_TO_FEATURE.find((r) => r.match.test(location.pathname));
  const featureLabel = cleanedTitle || routeMatch?.label || "Feature";
  const moduleId = routeMatch?.moduleId || featureLabel.toLowerCase().replace(/\s+/g, "-");

  return (
    <UpgradeFeatureDrawer
      gate={{
        allowed: false,
        moduleId,
        moduleName: featureLabel,
        targetCategory: "Platform",
        targetTier: "Included",
      }}
      featureLabel={featureLabel}
      showUpgradeBanner={false}
      fallbackSummary={summary}
      fallbackBullets={bullets}
      onClose={onClose}
      onExplorePlans={() => {
        onClose();
        navigate("/settings/billing");
      }}
    />
  );
}

interface HowItWorksButtonProps {
  label: string;
  onClick: () => void;
}

export function HowItWorksButton({ label, onClick }: HowItWorksButtonProps) {
  const location = useLocation();
  if (location.pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <button
      type="button"
      data-how-it-works
      aria-label={label}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-surface hover:bg-surface-subtle border border-line hover:border-line-strong text-xs font-semibold text-fg-soft-alt hover:text-fg shadow-2xs active:scale-[0.98] transition-all cursor-pointer shrink-0"
      style={{ fontFamily: "Outfit, sans-serif" }}
    >
      <Play className="w-3 h-3 fill-current" />
      <span>{label}</span>
    </button>
  );
}
