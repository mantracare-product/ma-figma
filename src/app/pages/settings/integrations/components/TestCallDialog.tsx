import React, { useEffect, useState } from "react";
import { CheckCircle2, Check, Copy, Phone, PhoneOutgoing } from "lucide-react";
import type { AccountPhoneNumber } from "../integrationsMeta";
import PremiumDialog, { DialogPanel, dialogBtn } from "../../../../components/ui/PremiumDialog";

interface Props {
  number: AccountPhoneNumber | null;
  onClose: () => void;
}

// The trigger today only marks the call as triggered (no dial API exists in this front-end-only app),
// so the sample client below is the only target shown. Its number is not dialled anywhere.
export const SAMPLE_CLIENT = { name: "Alex Morgan", process: "Process", stage: "New lead" };

const initials = (name: string) => name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

/** Outbound: shows who will be called + Trigger call. Inbound: shows the number to dial. */
export default function TestCallDialog({ number, onClose }: Props) {
  const [triggered, setTriggered] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTriggered(false);
    setCopied(false);
  }, [number]);

  if (!number) return null;
  const B = dialogBtn;

  // Direction comes from the number's data; there is no toggle.
  if (number.inboundOutbound === "Inbound") {
    return (
      <PremiumDialog
        open
        onClose={onClose}
        title="Inbound test call"
        subtitle={number.label}
        footer={<button type="button" className={`${B.base} ${B.primary}`} onClick={onClose}>Done</button>}
      >
        <div className="flex items-center justify-center gap-3 py-2">
          <span className="text-2xl text-[#1E293B] tabular-nums" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
            {number.phoneNumber}
          </span>
          <button
            type="button"
            aria-label={`Copy ${number.phoneNumber}`}
            onClick={() => {
              navigator.clipboard?.writeText(number.phoneNumber);
              setCopied(true);
            }}
            className="w-8 h-8 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 flex items-center justify-center text-[#475569] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1456f0]"
          >
            {copied ? <Check className="w-4 h-4 text-[#047857]" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
        <p className="m-0 text-center">Call this number from any phone to talk to your AI agent.</p>
      </PremiumDialog>
    );
  }

  return (
    <PremiumDialog
      open
      onClose={onClose}
      title="Outbound test call"
      subtitle={<>From {number.label} · <span className="tabular-nums">{number.phoneNumber}</span></>}
      footer={
        triggered ? (
          <button type="button" className={`${B.base} ${B.primary}`} onClick={onClose}>Done</button>
        ) : (
          <>
            <button type="button" className={`${B.base} ${B.secondary}`} onClick={onClose}>Cancel</button>
            <button type="button" className={`${B.base} ${B.primary}`} onClick={() => setTriggered(true)}>
              <Phone className="w-4 h-4" /> Trigger call
            </button>
          </>
        )
      }
    >
      {triggered ? (
        <DialogPanel icon={<CheckCircle2 className="text-emerald-600" />}>
          <div className="font-semibold text-[#1E293B]">Call triggered</div>
          Your agent is calling <strong>{SAMPLE_CLIENT.name}</strong> under {SAMPLE_CLIENT.process} › {SAMPLE_CLIENT.stage}. The transcript will appear in Call Logs.
        </DialogPanel>
      ) : (
        <DialogPanel>
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-[#1E293B] text-white text-sm font-semibold flex items-center justify-center shrink-0" aria-hidden="true">
              {initials(SAMPLE_CLIENT.name)}
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-[#1E293B]">{SAMPLE_CLIENT.name}</div>
              <div className="text-[13px] text-[#64748b] inline-flex items-center gap-1.5">
                <PhoneOutgoing className="w-3.5 h-3.5" /> {SAMPLE_CLIENT.process} › {SAMPLE_CLIENT.stage}
              </div>
            </div>
          </div>
          <p className="m-0 mt-3">Sample client. Your agent will call them so you can see how it handles the call.</p>
        </DialogPanel>
      )}
    </PremiumDialog>
  );
}

