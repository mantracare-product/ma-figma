import React from "react";
import {
  Bot,
  Calendar,
  ClipboardList,
  MessageSquare,
  Receipt,
  Sparkles,
} from "lucide-react";
import {
  PortalPreviewCardId,
  PortalPreviewCardMeta,
  StackPhase,
  getBuildStackCardStyle,
} from "./portalPreviewMeta";

function formatLocaleDate(date: Date): string {
  try {
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "May 14, 2026";
  }
}

function formatLocaleCurrency(amount: number): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

const iconTileStyle: React.CSSProperties = {
  backgroundColor: "color-mix(in oklab, var(--primary) 12%, var(--card))",
  color: "var(--primary)",
};

const primaryPillStyle: React.CSSProperties = {
  backgroundColor: "var(--primary)",
  color: "var(--primary-foreground)",
};

const subSurfaceStyle: React.CSSProperties = {
  backgroundColor: "color-mix(in oklab, var(--background) 60%, var(--card))",
  borderColor: "var(--border)",
};

function PreviewCardBody({ id }: { id: PortalPreviewCardId }) {
  const sampleVisitDate = formatLocaleDate(new Date(2026, 4, 14));
  const sampleDueDate = formatLocaleDate(new Date(2026, 4, 20));
  const sampleAmount = formatLocaleCurrency(185);

  switch (id) {
    case "appointments":
      return (
        <div className="h-full flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                style={iconTileStyle}
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              >
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <div
                  style={{ color: "var(--muted-foreground)" }}
                  className="text-[11px] font-semibold uppercase tracking-wider"
                >
                  Next visit
                </div>
                <div style={{ color: "var(--foreground)" }} className="text-xs font-semibold">
                  Hi Alex
                </div>
              </div>
            </div>
            <span
              style={{
                backgroundColor: "var(--success-bg)",
                color: "var(--success-fg)",
              }}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
            >
              Confirmed
            </span>
          </div>

          <div style={subSurfaceStyle} className="rounded-xl border p-3">
            <div
              style={{ color: "var(--foreground)" }}
              className="text-sm font-semibold font-['Outfit',sans-serif]"
            >
              {sampleVisitDate} · 10:30 AM
            </div>
            <div style={{ color: "var(--muted-foreground)" }} className="text-xs mt-0.5">
              Dr. Patel · Follow-up consultation
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span style={{ color: "var(--muted-foreground)" }} className="text-[11px]">
              Main Clinic · Room 2
            </span>
            <span
              style={primaryPillStyle}
              className="px-3 py-1 rounded-full text-[11px] font-semibold"
            >
              Reschedule
            </span>
          </div>
        </div>
      );

    case "forms":
      return (
        <div className="h-full flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                style={iconTileStyle}
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              >
                <ClipboardList className="w-4 h-4" />
              </div>
              <div>
                <div
                  style={{ color: "var(--muted-foreground)" }}
                  className="text-[11px] font-semibold uppercase tracking-wider"
                >
                  Intake form
                </div>
                <div style={{ color: "var(--foreground)" }} className="text-xs font-semibold">
                  Patient Registration
                </div>
              </div>
            </div>
            <span
              style={{ color: "var(--primary)" }}
              className="text-[11px] font-semibold font-['JetBrains_Mono',monospace]"
            >
              2 of 5 complete
            </span>
          </div>

          <div className="space-y-2">
            <div
              style={{ backgroundColor: "var(--muted)" }}
              className="w-full h-2 rounded-full overflow-hidden"
            >
              <div
                style={{ backgroundColor: "var(--primary)" }}
                className="h-full w-2/5 rounded-full"
              />
            </div>
            <div style={{ color: "var(--muted-foreground)" }} className="text-xs">
              Medical history &amp; consent remaining for Alex
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span style={{ color: "var(--muted-foreground)" }} className="text-[11px]">
              ~2 min left
            </span>
            <span
              style={primaryPillStyle}
              className="px-3 py-1 rounded-full text-[11px] font-semibold"
            >
              Continue
            </span>
          </div>
        </div>
      );

    case "billing":
      return (
        <div className="h-full flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                style={iconTileStyle}
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              >
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <div
                  style={{ color: "var(--muted-foreground)" }}
                  className="text-[11px] font-semibold uppercase tracking-wider"
                >
                  Invoice #INV-1042
                </div>
                <div style={{ color: "var(--foreground)" }} className="text-xs font-semibold">
                  Balance due
                </div>
              </div>
            </div>
            <span
              style={{
                backgroundColor: "var(--warning-bg)",
                color: "var(--warning-fg)",
              }}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
            >
              Due {sampleDueDate}
            </span>
          </div>

          <div
            style={subSurfaceStyle}
            className="rounded-xl border px-3.5 py-2.5 flex items-baseline justify-between"
          >
            <span style={{ color: "var(--muted-foreground)" }} className="text-xs">
              Total
            </span>
            <span
              style={{ color: "var(--foreground)" }}
              className="text-xl font-bold font-['JetBrains_Mono',monospace] tabular-nums"
            >
              {sampleAmount}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span style={{ color: "var(--muted-foreground)" }} className="text-[11px]">
              Card or Apple Pay
            </span>
            <span
              style={primaryPillStyle}
              className="px-3 py-1 rounded-full text-[11px] font-semibold"
            >
              Pay now
            </span>
          </div>
        </div>
      );

    case "messages":
      return (
        <div className="h-full flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                style={iconTileStyle}
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              >
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <div
                  style={{ color: "var(--muted-foreground)" }}
                  className="text-[11px] font-semibold uppercase tracking-wider"
                >
                  Care team
                </div>
                <div style={{ color: "var(--foreground)" }} className="text-xs font-semibold">
                  Front Desk · Online
                </div>
              </div>
            </div>
            <span
              style={{ backgroundColor: "var(--success-solid)" }}
              className="w-2 h-2 rounded-full"
            />
          </div>

          <div className="space-y-2">
            <div
              style={{
                backgroundColor: "var(--muted)",
                color: "var(--foreground)",
              }}
              className="max-w-[85%] rounded-2xl rounded-tl-sm px-3 py-2 text-xs"
            >
              Hi Alex, your prescription is ready for pickup today.
            </div>
            <div
              style={primaryPillStyle}
              className="ml-auto max-w-[78%] rounded-2xl rounded-tr-sm px-3 py-2 text-xs"
            >
              Thanks! I&apos;ll stop by at 4:00 PM.
            </div>
          </div>

          <div style={{ color: "var(--muted-foreground)" }} className="text-[11px]">
            Replies in ~5 min
          </div>
        </div>
      );

    case "careBot":
      return (
        <div className="h-full flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                style={iconTileStyle}
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              >
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <div
                  style={{ color: "var(--muted-foreground)" }}
                  className="text-[11px] font-semibold uppercase tracking-wider"
                >
                  AI assistant
                </div>
                <div style={{ color: "var(--foreground)" }} className="text-xs font-semibold">
                  24/7 Guided Help
                </div>
              </div>
            </div>
            <span style={{ color: "var(--primary)" }}>
              <Sparkles className="w-4 h-4" />
            </span>
          </div>

          <div className="space-y-2">
            <div
              style={{
                backgroundColor: "color-mix(in oklab, var(--primary) 12%, var(--card))",
                borderColor: "color-mix(in oklab, var(--primary) 26%, var(--border))",
                color: "var(--primary)",
              }}
              className="inline-flex items-center px-3 py-1 rounded-full border text-[11px] font-semibold"
            >
              Ask about your visit
            </div>
            <div
              style={{
                ...subSurfaceStyle,
                color: "var(--foreground)",
              }}
              className="rounded-xl border p-2.5 text-xs leading-snug"
            >
              Arrive 10 minutes early for dilation drops and bring your current glasses, Alex.
            </div>
          </div>

          <div style={{ color: "var(--muted-foreground)" }} className="text-[11px]">
            Instant portal guidance
          </div>
        </div>
      );
  }
}

export interface PortalPreviewCardStackProps {
  cards: PortalPreviewCardMeta[];
  stackCount: number;
  phase: StackPhase;
  reducedMotion: boolean;
  onPauseChange: (paused: boolean) => void;
}

export default function PortalPreviewCardStack({
  cards,
  stackCount,
  phase,
  reducedMotion,
  onPauseChange,
}: PortalPreviewCardStackProps) {
  const total = cards.length;

  return (
    <div
      aria-label="Portal feature preview"
      aria-live="off"
      onMouseEnter={() => onPauseChange(true)}
      onMouseLeave={() => onPauseChange(false)}
      onFocus={() => onPauseChange(true)}
      onBlur={() => onPauseChange(false)}
      className="relative flex items-center justify-center w-full h-[320px] min-[960px]:h-[310px] pt-10 select-none"
    >
      {/* Soft radial glow behind the card stack */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[420px] h-[420px] rounded-full blur-3xl"
        style={{ background: "var(--cpb-glow)" }}
      />

      {/* Decorative non-interactive stack */}
      <div
        aria-hidden="true"
        className="relative w-full max-w-[360px] h-[228px] pointer-events-none"
      >
        {cards.map((card, idx) => {
          const style = getBuildStackCardStyle(idx, stackCount, total, reducedMotion);
          const effectiveCount = reducedMotion ? total : stackCount;
          const depth = effectiveCount - 1 - idx;

          const cardTransition = reducedMotion
            ? "none"
            : phase === "unstacking" && depth < 0
            ? "transform 500ms cubic-bezier(0.4, 0, 0.8, 0.4), opacity 500ms cubic-bezier(0.4, 0, 0.8, 0.4)"
            : phase === "stacking" && depth === 0
            ? "transform 600ms cubic-bezier(0.22, 1.06, 0.28, 1), opacity 600ms cubic-bezier(0.22, 0.9, 0.28, 1)"
            : "transform 520ms cubic-bezier(0.22, 0.8, 0.24, 1), opacity 520ms cubic-bezier(0.22, 0.8, 0.24, 1)";

          return (
            <div
              key={card.id}
              style={{
                backgroundColor: "var(--card)",
                borderColor: "var(--border)",
                boxShadow: "var(--cpb-shadow)",
                transform: `translateY(${style.translateY}px) scale(${style.scale})`,
                opacity: style.opacity,
                zIndex: style.zIndex,
                transition: cardTransition,
                willChange: "transform, opacity",
              }}
              className="absolute inset-0 rounded-[20px] border p-5 overflow-hidden"
            >
              <PreviewCardBody id={card.id} />
              {style.dimPercent > 0 && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none rounded-[20px]"
                  style={{
                    backgroundColor: `color-mix(in oklab, var(--background) ${style.dimPercent}%, transparent)`,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
