import React from "react";
import { ArrowRight, CreditCard, UserPlus } from "lucide-react";

interface AbhaStartStepProps {
  patientName: string;
  onPatientNameChange: (name: string) => void;
  onStartCreate: () => void;
  onStartVerify: () => void;
}

export default function AbhaStartStep({
  patientName,
  onPatientNameChange,
  onStartCreate,
  onStartVerify,
}: AbhaStartStepProps) {
  const canCreate = patientName.trim().length > 0;

  return (
    <div className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-fg">
        <span>Patient name</span>
        <input
          type="text"
          value={patientName}
          onChange={(e) => onPatientNameChange(e.target.value)}
          placeholder="Enter patient name"
          autoFocus
          className="h-[46px] w-full rounded-[14px] border border-line bg-surface px-4 text-sm font-normal text-fg outline-none focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/15"
        />
      </label>

      <button
        type="button"
        disabled={!canCreate}
        onClick={onStartCreate}
        aria-disabled={!canCreate}
        className={`flex items-center gap-3.5 p-4 rounded-[18px] border text-left transition-all ${
          canCreate
            ? "border-line bg-surface hover:border-[#155dfc]/50 hover:bg-blue-50/30 cursor-pointer"
            : "border-line bg-surface-subtle/60 opacity-55 cursor-not-allowed"
        }`}
      >
        <span className="w-11 h-11 shrink-0 rounded-[14px] bg-[#eff6ff] flex items-center justify-center text-[#155dfc]">
          <UserPlus className="w-5 h-5" />
        </span>
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-fg">Create new ABHA</span>
          <span className="text-[12.5px] text-fg-muted">
            Using Aadhaar OTP, after the patient’s consent
          </span>
        </span>
        <ArrowRight className="w-4 h-4 text-fg-muted shrink-0" />
      </button>

      <button
        type="button"
        onClick={onStartVerify}
        className="flex items-center gap-3.5 p-4 rounded-[18px] border border-line bg-surface hover:border-[#155dfc]/50 hover:bg-blue-50/30 text-left transition-all cursor-pointer"
      >
        <span className="w-11 h-11 shrink-0 rounded-[14px] bg-[#eff6ff] flex items-center justify-center text-[#155dfc]">
          <CreditCard className="w-5 h-5" />
        </span>
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-fg">Verify existing ABHA</span>
          <span className="text-[12.5px] text-fg-muted">
            By ABHA number, address, mobile or Aadhaar
          </span>
        </span>
        <ArrowRight className="w-4 h-4 text-fg-muted shrink-0" />
      </button>
    </div>
  );
}
