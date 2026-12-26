import React from "react";
import { ArrowRight, AtSign, CreditCard, ShieldCheck, Smartphone } from "lucide-react";
import type { VerifyMethod } from "../../../../lib/abdm/types";

interface AbhaVerifyMethodStepProps {
  onSelect: (method: VerifyMethod) => void;
}

const METHODS: {
  id: VerifyMethod;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "number",
    title: "ABHA number",
    subtitle: "OTP on Aadhaar or ABHA linked mobile",
    icon: <CreditCard className="w-5 h-5" />,
  },
  {
    id: "address",
    title: "ABHA address",
    subtitle: "Methods offered depend on the address",
    icon: <AtSign className="w-5 h-5" />,
  },
  {
    id: "mobile",
    title: "Mobile number",
    subtitle: "Find all ABHAs on this mobile",
    icon: <Smartphone className="w-5 h-5" />,
  },
  {
    id: "aadhaar",
    title: "Aadhaar number",
    subtitle: "OTP on Aadhaar linked mobile",
    icon: <ShieldCheck className="w-5 h-5" />,
  },
];

export default function AbhaVerifyMethodStep({ onSelect }: AbhaVerifyMethodStepProps) {
  return (
    <div className="flex flex-col gap-3">
      {METHODS.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onSelect(m.id)}
          className="flex items-center gap-3.5 p-3.5 rounded-[18px] border border-line bg-surface hover:border-[#155dfc]/50 hover:bg-blue-50/30 text-left transition-all cursor-pointer"
        >
          <span className="w-11 h-11 shrink-0 rounded-[14px] bg-[#eff6ff] flex items-center justify-center text-[#155dfc]">
            {m.icon}
          </span>
          <span className="flex-1 min-w-0 flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-fg">{m.title}</span>
            <span className="text-[12.5px] text-fg-muted">{m.subtitle}</span>
          </span>
          <ArrowRight className="w-4 h-4 text-fg-muted shrink-0" />
        </button>
      ))}
    </div>
  );
}
