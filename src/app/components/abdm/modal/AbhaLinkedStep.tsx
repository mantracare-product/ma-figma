import React from "react";
import type { AbhaProfile } from "../../../../lib/abdm/types";

interface AbhaLinkedStepProps {
  abhaProfile: AbhaProfile;
  existingRecord: {
    id: string;
    name: string;
    dateOfBirth?: string;
    phone?: string;
  };
}

export default function AbhaLinkedStep({
  abhaProfile,
  existingRecord,
}: AbhaLinkedStepProps) {
  const maskLast4 = (v?: string) => {
    const d = (v || "").replace(/\D/g, "");
    return d.length >= 4 ? `******${d.slice(-4)}` : "—";
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="border border-line rounded-2xl p-4">
          <b className="text-[13px] text-fg block mb-1">From ABHA</b>
          <div className="flex justify-between gap-4 text-[13px] py-2 border-b border-line">
            <span className="text-fg-muted">Name</span>
            <b className="text-fg">{abhaProfile.name}</b>
          </div>
          <div className="flex justify-between gap-4 text-[13px] py-2 border-b border-line">
            <span className="text-fg-muted">DOB</span>
            <b className="text-fg">{abhaProfile.dateOfBirth}</b>
          </div>
          <div className="flex justify-between gap-4 text-[13px] py-2 border-b border-line">
            <span className="text-fg-muted">Mobile</span>
            <b className="text-fg">{maskLast4(abhaProfile.mobile)}</b>
          </div>
        </div>

        <div className="border border-line rounded-2xl p-4">
          <b className="text-[13px] text-fg block mb-1">In MantraAssist</b>
          <div className="flex justify-between gap-4 text-[13px] py-2 border-b border-line">
            <span className="text-fg-muted">Name</span>
            <b className="text-fg">{existingRecord.name}</b>
          </div>
          <div className="flex justify-between gap-4 text-[13px] py-2 border-b border-line">
            <span className="text-fg-muted">DOB</span>
            <b className="text-fg">{existingRecord.dateOfBirth || "—"}</b>
          </div>
          <div className="flex justify-between gap-4 text-[13px] py-2 border-b border-line">
            <span className="text-fg-muted">Mobile</span>
            <b className="text-fg">{maskLast4(existingRecord.phone)}</b>
          </div>
        </div>
      </div>

      <div className="bg-[#eff6ff] text-[#1e40af] border border-[#bfdbfe] rounded-[14px] px-4 py-3 text-[12.5px] leading-[1.5]">
        No second record is created.
      </div>
    </div>
  );
}
