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

  const videoMarks: Record<string, React.ReactNode> = {
    zoom: (
      <svg viewBox="0 0 48 48" className={svgSize} aria-hidden="true">
        <circle cx="24" cy="24" r="22" fill="#0B5CFF" />
        <rect x="9" y="16" width="19" height="16" rx="4" fill="#fff" />
        <path d="M30 21.5l9-5.5v16l-9-5.5z" fill="#fff" />
      </svg>
    ),
    "google-meet": (
      <svg viewBox="0 0 48 48" className={svgSize} aria-hidden="true">
        <path fill="#00832D" d="M6 29h11v12H10a4 4 0 01-4-4z" />
        <path fill="#0066DA" d="M6 19v10h11V19z" />
        <path fill="#E94235" d="M17 7H10a4 4 0 00-4 4v8h11z" />
        <path fill="#2684FC" d="M17 19v10h11V19z" />
        <path fill="#00AC47" d="M17 7h18a4 4 0 014 4v8H17z" opacity=".0" />
        <path fill="#FFBA00" d="M17 7h14a4 4 0 014 4v8H17z" />
        <path fill="#00AC47" d="M17 29h18v8a4 4 0 01-4 4H17z" />
        <path fill="#00AC47" d="M35 19l7-6v22l-7-6z" />
      </svg>
    ),
    "microsoft-teams": (
      <svg viewBox="0 0 48 48" className={svgSize} aria-hidden="true">
        <circle cx="36" cy="14" r="5" fill="#7B83EB" />
        <path fill="#5059C9" d="M30 20h12a2 2 0 012 2v10a6 6 0 01-6 6h-1a6 6 0 01-6-6z" />
        <circle cx="21" cy="12" r="7" fill="#7B83EB" />
        <path fill="#7B83EB" d="M8 20h24a2 2 0 012 2v12a14 14 0 01-14 14A14 14 0 016 34V22a2 2 0 012-2z" opacity=".0" />
        <rect x="4" y="18" width="26" height="24" rx="4" fill="#4B53BC" />
        <path fill="#fff" d="M11 24h12v3h-4.5v11h-3V27H11z" />
      </svg>
    ),
    webex: (
      <svg viewBox="0 0 48 48" className={svgSize} aria-hidden="true">
        <circle cx="24" cy="24" r="22" fill="#00BCEB" />
        <path fill="#fff" d="M8 17h5l3.5 11 3.5-11h4l3.5 11 3.5-11h5l-6 18h-4l-3.2-10-3.3 10h-4z" />
      </svg>
    ),
    "custom-link": (
      <svg viewBox="0 0 24 24" className={svgSize} fill="none" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 13a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1" />
        <path d="M14 11a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1" />
      </svg>
    ),
  };
  if (videoMarks[id]) {
    return (
      <div
        role="img"
        aria-label={`${name} logo`}
        className={`${boxSize} shrink-0 bg-surface border border-line flex items-center justify-center shadow-2xs ${className}`}
      >
        {videoMarks[id]}
      </div>
    );
  }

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

  if (id === "meta-leads" || id === "facebook-leads") {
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

  if (id === "google-ads-leads") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-surface border border-line flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 48 48" className={svgSize} aria-hidden="true">
          <path fill="#FBBC04" d="M6.4 33.7l11.2-19.4c1.7-2.9 5.4-3.9 8.3-2.2 2.9 1.7 3.9 5.4 2.2 8.3L16.9 39.8c-1.7 2.9-5.4 3.9-8.3 2.2-2.9-1.7-3.9-5.4-2.2-8.3z" />
          <path fill="#4285F4" d="M41.6 33.7L30.4 14.3c-1.7-2.9-5.4-3.9-8.3-2.2-2.9 1.7-3.9 5.4-2.2 8.3l11.2 19.4c1.7 2.9 5.4 3.9 8.3 2.2 2.9-1.7 3.9-5.4 2.2-8.3z" />
          <circle cx="11.6" cy="36.8" r="6.1" fill="#34A853" />
        </svg>
      </div>
    );
  }

  if (id === "abdm") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-surface border border-line flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 48 48" className={svgSize} aria-hidden="true">
          <path d="M24 4L8 10.5V22c0 10.6 6.8 20.1 16 22.8 9.2-2.7 16-12.2 16-22.8V10.5L24 4z" fill="#0F766E" />
          <path d="M24 8.5l12 4.8V22c0 8.2-5 15.6-12 18.1V8.5z" fill="#1D4ED8" opacity="0.85" />
          <rect x="21.5" y="15" width="5" height="16" rx="1.5" fill="#FFFFFF" />
          <rect x="16" y="20.5" width="16" height="5" rx="1.5" fill="#FFFFFF" />
          <circle cx="24" cy="12" r="2.2" fill="#F97316" />
        </svg>
      </div>
    );
  }

  if (id === "imap") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-[#475569] flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 24 24" className={svgSize} fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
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

  if (id === "facebook-messenger") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-[#0084FF] flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 24 24" className={svgSize} fill="white" aria-hidden="true">
          <path d="M12 2C6.477 2 2 6.145 2 11.259c0 2.912 1.454 5.512 3.726 7.211V22l3.405-1.869c.908.252 1.87.387 2.869.387 5.523 0 10-4.145 10-9.259C22 6.145 17.523 2 12 2zm.993 12.462l-2.547-2.717-4.97 2.717 5.467-5.804 2.61 2.717 4.907-2.717-5.467 5.804z" />
        </svg>
      </div>
    );
  }

  if (id === "instagram-messenger" || id === "instagram-leads") {
    return (
      <div
        className={`${boxSize} shrink-0 bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] flex items-center justify-center shadow-2xs ${className}`}
      >
        <svg viewBox="0 0 24 24" className={svgSize} fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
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
