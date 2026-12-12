import React from "react";
import { Check, Copy, Phone, PhoneIncoming, PhoneOutgoing } from "lucide-react";
import type { AccountPhoneNumber } from "../integrationsMeta";

interface PhoneNumbersStripProps {
  testNumbers: AccountPhoneNumber[];
  freeMinutesUsage: { used: number; total: number } | null;
  copiedNumber: string;
  onCopyNumber: (num: string) => void;
  onPlaceTestCall: (num: AccountPhoneNumber) => void;
  onBuyNumber: () => void;
  onAddNumber: () => void;
}

function getFlagIso(countryCode: string): string {
  const c = (countryCode || "US").toLowerCase();
  if (c === "in") return "in";
  if (c === "uk" || c === "gb") return "gb";
  if (c === "ae") return "ae";
  return "us";
}

export default function PhoneNumbersStrip({
  testNumbers,
  freeMinutesUsage,
  copiedNumber,
  onCopyNumber,
  onPlaceTestCall,
  onBuyNumber,
  onAddNumber,
}: PhoneNumbersStripProps) {
  return (
    <section
      aria-label="Your phone numbers"
      className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
    >
      <div className="flex justify-between items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <h3
            className="m-0 text-[16px] font-semibold text-fg-soft-alt"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Your phone numbers
          </h3>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-success-50 text-success-fg-700-alt">
            2 included free
          </span>
        </div>

        {freeMinutesUsage && freeMinutesUsage.total > 0 && (
          <div className="flex items-center gap-2.5 text-xs text-fg-tertiary-alt2 tabular-nums">
            <span>
              {freeMinutesUsage.used} of {freeMinutesUsage.total} free test minutes used
            </span>
            <div className="w-[120px] h-1.5 rounded-full bg-surface-strong overflow-hidden">
              <div
                className="h-1.5 rounded-full bg-brand"
                style={{
                  width: `${Math.min(100, Math.round((freeMinutesUsage.used / freeMinutesUsage.total) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] gap-4">
        {testNumbers.slice(0, 2).map((num) => {
          const iso = getFlagIso(num.countryCode);
          const isInbound = num.inboundOutbound === "Inbound";
          const typeLabel = isInbound ? "Inbound only" : num.inboundOutbound === "Outbound" ? "Outbound only" : "Inbound & Outbound";
          const DirIcon = isInbound ? PhoneIncoming : PhoneOutgoing;
          const isCopied = copiedNumber === num.phoneNumber;

          return (
            <div
              key={num.id}
              className="bg-surface-subtle/70 border border-line rounded-xl p-4 flex flex-col justify-between gap-3.5"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <img
                    src={`https://flagcdn.com/w40/${iso}.png`}
                    alt={num.country}
                    className="w-5 h-3.5 object-cover rounded-[2px] border border-scrim/10 shrink-0"
                    loading="lazy"
                  />
                  <span className="text-xs font-semibold text-fg-tertiary-alt2">{num.label}</span>
                  {num.inboundOutbound !== "Both" && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-surface border border-line text-fg-tertiary-alt2">
                      <DirIcon className="w-3 h-3" aria-hidden="true" />
                      {isInbound ? "Inbound" : "Outbound"}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-xl font-medium text-fg-soft-alt tabular-nums tracking-tight"
                    style={{ fontFamily: "'JetBrains Mono', monospace" }}
                  >
                    {num.phoneNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCopyNumber(num.phoneNumber)}
                    aria-label={`Copy ${num.phoneNumber}`}
                    title={isCopied ? "Copied" : "Copy number"}
                    className="w-8 h-8 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-fg-tertiary-alt2 hover:text-fg-soft-alt flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-success-fg-700-alt" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="text-xs text-fg-muted-alt2 font-medium">
                  {num.provider} · {typeLabel}
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onPlaceTestCall(num)}
                  className="h-10 px-4 rounded-[10px] border border-emphasis-soft-alt3 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  <span>Place a test call</span>
                </button>
              </div>
            </div>
          );
        })}

        {/* Dashed "Ready for your own number?" card */}
        <div className="border-[1.5px] border-dashed border-line-strong rounded-xl p-4 flex flex-col gap-3 justify-between bg-surface-subtle">
          <div className="flex flex-col gap-1">
            <span
              className="text-[15px] font-semibold text-fg-soft-alt"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Don't have a number yet? Get one today.
            </span>
            <span className="text-xs text-fg-tertiary-alt2 leading-[1.5]">
              Buy a new number in minutes and let your AI agents start taking and making calls right away.
            </span>
          </div>

          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              onClick={onAddNumber}
              className="h-8 px-4 rounded-xl border-0 bg-emphasis-soft-alt3 hover:brightness-110 text-fg-on-emphasis text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Add your number
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
