import React from "react";
import { INTEGRATION_META } from "../integrationsMeta";
import { getVideoProvider } from "../../../../../lib/videoMeetingsStore";

interface IntegrationLogoProps {
  id: string;
  name: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

export default function IntegrationLogo({
  id,
  name,
  size = "md",
  className = "",
}: IntegrationLogoProps) {
  const meta = INTEGRATION_META[id];
  const video = getVideoProvider(id);
  const letter = meta?.letter || video?.letter || name.charAt(0).toUpperCase();
  const color = meta?.color || video?.color || "#475569";

  const boxSize =
    size === "lg"
      ? "w-[76px] h-[76px] rounded-[20px]"
      : size === "sm"
      ? "w-8 h-8 rounded-[10px]"
      : size === "xs"
      ? "w-7 h-7 rounded-[9px]"
      : "w-11 h-11 rounded-xl";

  const svgSize =
    size === "lg"
      ? "w-10 h-10"
      : size === "sm"
      ? "w-4 h-4"
      : size === "xs"
      ? "w-3.5 h-3.5"
      : "w-6 h-6";

  const letterSize =
    size === "lg"
      ? "text-[32px]"
      : size === "sm"
      ? "text-[13px]"
      : size === "xs"
      ? "text-[11px]"
      : letter.length > 2
      ? "text-xs"
      : "text-lg";

  if (id === "gmail") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-surface border border-line flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 48 48" className={svgSize} aria-hidden="true">
          <path fill="#EA4335" d="M6 8v32h12V27.7L6 8z" />
          <path fill="#34A853" d="M42 8v32H30V27.7L42 8z" />
          <path fill="#4285F4" d="M6 8l18 12.3L42 8H6z" />
          <path fill="#FBBC05" d="M18 27.7V40h12V27.7L24 31.7l-6-4z" />
        </svg>
      </div>
    );
  }

  if (id === "outlook") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-surface border border-line flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 48 48" className={svgSize} aria-hidden="true">
          <path fill="#0078D4" d="M28 6h14v8H28z" />
          <path fill="#0078D4" d="M28 16h14v8H28z" />
          <path fill="#0078D4" d="M28 26h14v8H28z" />
          <path fill="#0078D4" d="M28 36h14v8H28z" />
          <path fill="#0078D4" d="M6 12h20v26a2 2 0 01-2 2H8a2 2 0 01-2-2V12z" />
          <rect x="6" y="12" width="20" height="5" fill="#106EBE" />
          <ellipse cx="16" cy="26" rx="5" ry="6" fill="white" />
        </svg>
      </div>
    );
  }

  if (id === "twilio" || id === "twilio-sms") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-danger-500-alt2 flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 48 48" className={svgSize} fill="white" aria-hidden="true">
          <circle cx="24" cy="24" r="18" fill="none" stroke="white" strokeWidth="4" />
          <circle cx="17" cy="17" r="3" fill="white" />
          <circle cx="31" cy="17" r="3" fill="white" />
          <circle cx="17" cy="31" r="3" fill="white" />
          <circle cx="31" cy="31" r="3" fill="white" />
        </svg>
      </div>
    );
  }

  if (id === "phorest") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-success-800-alt flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 32 32" className={svgSize} fill="none" aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="#0F5A47" />
          <path d="M10 24V8h6.5a5.5 5.5 0 0 1 0 11H14v5h-4z" fill="white" />
          <circle cx="21" cy="11" r="2.5" fill="#34D399" />
        </svg>
      </div>
    );
  }

  if (id === "meta-leads") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-[#1877F2] flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 24 24" className={svgSize} fill="white" aria-hidden="true">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      </div>
    );
  }

  if (id === "whatsapp-business") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-[#25D366] flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 24 24" className={svgSize} fill="white" aria-hidden="true">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
      </div>
    );
  }

  // Fallback / branded letter badges (Cliniko, Healthie, Epic, Athena, etc.)
  const customColors: Record<string, string> = {
    cliniko: "#2B4B80",
    healthie: "#764ABC",
    epic: "#990000",
    athena: "#582C83",
  };

  return (
    <div
      className={`${boxSize} shrink-0 flex items-center justify-center font-bold text-fg-on-emphasis shadow-2xs ${letterSize} ${className}`}
      style={{
        backgroundColor: customColors[id] || color,
        fontFamily: "Outfit, sans-serif",
      }}
      aria-hidden="true"
    >
      {letter}
    </div>
  );
}
