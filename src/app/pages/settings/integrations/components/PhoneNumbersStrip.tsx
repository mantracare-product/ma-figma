import React from "react";
import { Check, Copy, Phone } from "lucide-react";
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
      className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
    >
      <div className="flex justify-between items-center gap-3 flex-wrap pb-3 border-b border-[#f1f5f9]">
        <div className="flex items-center gap-2.5">
          <h3
            className="m-0 text-[16px] font-semibold text-[#1E293B]"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Your phone numbers
          </h3>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#ecfdf5] text-[#047857]">
            2 included free
          </span>
        </div>

        {freeMinutesUsage && freeMinutesUsage.total > 0 && (
          <div className="flex items-center gap-2.5 text-xs text-[#475569] tabular-nums">
            <span>
              {freeMinutesUsage.used} of {freeMinutesUsage.total} free test minutes used
            </span>
            <div className="w-[120px] h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className="h-1.5 rounded-full bg-[#1456f0]"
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
          const typeLabel =
            num.inboundOutbound === "Both"
              ? "Inbound & Outbound"
              : num.inboundOutbound || "Inbound & Outbound";
          const isCopied = copiedNumber === num.phoneNumber;

          return (
            <div
              key={num.id}
              className="bg-[#f8fafc]/70 border border-[#E2E8F0] rounded-xl p-4 flex flex-col justify-between gap-3.5"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <img
                      src={`https://flagcdn.com/w40/${iso}.png`}
                      alt={num.country}
                      className="w-5 h-3.5 object-cover rounded-[2px] border border-black/10 shrink-0"
                      loading="lazy"
                    />
                    <span className="text-xs font-semibold text-[#475569]">{num.label}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#64748b]">Test line</span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-xl font-medium text-[#1E293B] tabular-nums tracking-tight"
                    style={{ fontFamily: "'JetBrains Mono', monospace" }}
                  >
                    {num.phoneNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCopyNumber(num.phoneNumber)}
                    aria-label={`Copy ${num.phoneNumber}`}
                    title={isCopied ? "Copied" : "Copy number"}
                    className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#475569] hover:text-[#1E293B] flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-[#047857]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="text-xs text-[#64748b] font-medium">
                  {num.provider} · {typeLabel}
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onPlaceTestCall(num)}
                  className="h-8 px-3.5 rounded-xl border-0 bg-[#1E293B] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Place a test call</span>
                </button>
              </div>
            </div>
          );
        })}

        {/* Dashed "Ready for your own number?" card */}
        <div className="border-[1.5px] border-dashed border-[#CBD5E1] rounded-xl p-4 flex flex-col gap-3 justify-between bg-[#f8fafc]">
          <div className="flex flex-col gap-1">
            <span
              className="text-[15px] font-semibold text-[#1E293B]"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Ready for your own number?
            </span>
            <span className="text-xs text-[#475569] leading-[1.5]">
              Buy a new number, bring an existing one, or connect your telephony provider.
            </span>
          </div>

          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              onClick={onBuyNumber}
              className="h-8 px-3.5 rounded-xl border-0 bg-[#1E293B] hover:brightness-110 text-white text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
            >
              Buy number
            </button>
            <button
              type="button"
              onClick={onAddNumber}
              className="h-8 px-3.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#1E293B] text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
            >
              Add number
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
