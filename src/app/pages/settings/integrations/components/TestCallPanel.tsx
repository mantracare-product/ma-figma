import React, { useState } from "react";
import { Phone } from "lucide-react";
import { placeTestCall } from "../integrationsMeta";

export type TestCallPhase = "idle" | "ringing" | "done" | "error";

interface TestCallPanelProps {
  fromTestNumberId: string | number;
  phase: TestCallPhase;
  onPhaseChange: (phase: TestCallPhase) => void;
  onTestCallComplete: () => void;
  onClose: () => void;
}

export default function TestCallPanel({
  fromTestNumberId,
  phase,
  onPhaseChange,
  onTestCallComplete,
  onClose,
}: TestCallPanelProps) {
  const [phoneInput, setPhoneInput] = useState("");
  const [durationLabel, setDurationLabel] = useState("0:42");
  const [errorMessage, setErrorMessage] = useState("");

  const isIdle = phase === "idle";
  const isRinging = phase === "ringing";
  const isDone = phase === "done";
  const isError = phase === "error";

  const title = isIdle
    ? "Hear your AI agent in under a minute"
    : isRinging
    ? "Calling you now..."
    : isError
    ? "Could not start test call"
    : "Test call complete";

  const description = isIdle
    ? "Enter your phone number and the test line will ring you. Answer to talk with your agent as if you were a patient."
    : isRinging
    ? "Pick up on your phone. Your agent will greet you and ask how it can help."
    : isError
    ? errorMessage
    : `Call lasted ${durationLabel}. The transcript is now in Call Logs. Next, connect your EHR so calls can book real appointments.`;

  const handleCallNow = async () => {
    setErrorMessage("");
    onPhaseChange("ringing");
    const result = await placeTestCall(phoneInput, fromTestNumberId);
    if (result.ok) {
      if (result.durationLabel) setDurationLabel(result.durationLabel);
      onPhaseChange("done");
      onTestCallComplete();
    } else {
      setErrorMessage(result.error || "Unable to place test call.");
      onPhaseChange("error");
    }
  };

  return (
    <div
      className={`bg-surface border rounded-2xl p-5 flex gap-5 items-center flex-wrap ${
        isError ? "border-danger-200" : "border-primary-200"
      }`}
    >
      <div className="relative w-12 h-12 shrink-0">
        {isRinging && (
          <span
            className="absolute inset-0 rounded-full bg-brand animate-ping opacity-75 motion-reduce:animate-none"
            aria-hidden="true"
          />
        )}
        <span
          className={`absolute inset-0 rounded-full flex items-center justify-center ${
            isError ? "bg-danger-600" : "bg-brand"
          }`}
        >
          <Phone className="w-5 h-5 text-fg-on-emphasis" aria-hidden="true" />
        </span>
      </div>

      <div className="flex flex-col gap-1 flex-[1_1_280px]">
        <span
          className="text-base font-semibold text-fg-soft-alt"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          {title}
        </span>
        <span className="text-xs text-fg-tertiary-alt2 leading-[1.5]">{description}</span>
      </div>

      {isIdle && (
        <div className="flex items-center gap-2.5 flex-wrap">
          <label className="flex items-center gap-2 border border-line rounded-xl h-[38px] px-3 text-xs text-fg-tertiary-alt2 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
            <span>Your phone</span>
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="+91 98765 43210"
              className="border-0 outline-none text-[13px] w-[150px] text-fg-soft-alt bg-transparent tabular-nums"
              style={{ fontFamily: "'JetBrains Mono', monospace" }}
            />
          </label>
          <button
            type="button"
            onClick={handleCallNow}
            className="h-[38px] px-[18px] rounded-xl border-0 bg-brand hover:brightness-110 text-fg-on-emphasis text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Call me now
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-[38px] px-4 rounded-xl border border-line-strong bg-surface hover:bg-surface-subtle text-fg-soft-alt text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Cancel
          </button>
        </div>
      )}

      {(isDone || isError) && (
        <div className="flex items-center gap-2">
          {isError && (
            <button
              type="button"
              onClick={() => onPhaseChange("idle")}
              className="h-[38px] px-[18px] rounded-xl border-0 bg-emphasis-soft-alt3 hover:brightness-110 text-fg-on-emphasis text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Try again
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-[38px] px-[18px] rounded-xl border border-line-strong bg-surface hover:bg-surface-subtle text-fg-soft-alt text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
