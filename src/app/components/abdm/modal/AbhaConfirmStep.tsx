import React from "react";
import { GENDER_LABEL } from "../../../../lib/abdm/patientDirectory";
import type { AbhaMethod, AbhaProfile } from "../../../../lib/abdm/types";

interface AbhaConfirmStepProps {
  profile: AbhaProfile;
  method: AbhaMethod;
  existingRecordMobile?: string;
  updateAbhaMobileDecision: "yes" | "no" | null;
  /** Linking is blocked, so the mobile update is not offered. */
  hideMobileUpdate?: boolean;
  onDecideMobileUpdate: (decision: "yes" | "no") => void;
}

export default function AbhaConfirmStep({
  profile,
  method,
  existingRecordMobile,
  updateAbhaMobileDecision,
  onDecideMobileUpdate,
  hideMobileUpdate = false,
}: AbhaConfirmStepProps) {
  const cleanRecordMobile = (existingRecordMobile || "").replace(/\D/g, "").slice(-10);
  const cleanAbhaMobile = (profile.mobile || "").replace(/\D/g, "").slice(-10);
  const mobileDiffers =
    Boolean(cleanRecordMobile) &&
    cleanRecordMobile !== cleanAbhaMobile;

  const rows = [
    { label: "Name", value: profile.name },
    { label: "ABHA number", value: profile.abhaNumber },
    { label: "ABHA address", value: profile.abhaAddress },
    { label: "Date of birth", value: profile.dateOfBirth },
    { label: "Gender", value: GENDER_LABEL[profile.gender] || profile.gender },
    { label: "Mobile", value: `******${cleanAbhaMobile.slice(-4)}` },
    ...(profile.address ? [{ label: "Address", value: profile.address }] : []),
    ...(profile.district ? [{ label: "District", value: profile.district }] : []),
    ...(profile.state ? [{ label: "State", value: profile.state }] : []),
    ...(profile.pinCode ? [{ label: "Pin code", value: profile.pinCode }] : []),
  ];

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex gap-4 items-start">
        {profile.photo ? (
          <img
            src={profile.photo}
            alt="ABHA profile"
            className="w-[92px] h-[108px] shrink-0 rounded-[14px] object-cover border border-line"
          />
        ) : (
          <div className="w-[92px] h-[108px] shrink-0 border border-dashed border-slate-400 rounded-[14px] flex items-center justify-center text-xs text-fg-muted">
            Photo
          </div>
        )}
        <div className="flex-1 min-w-0">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex justify-between gap-4 text-[13px] py-2 border-b border-line"
            >
              <span className="text-fg-muted">{row.label}</span>
              <b className="text-fg text-right">{row.value}</b>
            </div>
          ))}
        </div>
      </div>

      {mobileDiffers && !hideMobileUpdate && (
        <div className="bg-[#fffbeb] text-[#92400e] border border-[#fde68a] rounded-[14px] px-4 py-3 text-[12.5px] leading-[1.5] flex items-center justify-between gap-3 flex-wrap">
          <span>
            The mobile in your record differs from the ABHA profile. Update the ABHA
            profile mobile?
            {method === "address" && updateAbhaMobileDecision === "yes" && (
              <>
                {" "}
                You will verify by ABHA number first, in this window.
              </>
            )}
          </span>
          <span className="inline-flex items-center gap-2 font-bold">
            <button
              type="button"
              onClick={() => onDecideMobileUpdate("yes")}
              className={`px-2.5 py-0.5 rounded-full border text-xs cursor-pointer ${
                updateAbhaMobileDecision === "yes"
                  ? "bg-amber-800 text-white border-amber-800"
                  : "bg-white text-amber-900 border-amber-300"
              }`}
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => onDecideMobileUpdate("no")}
              className={`px-2.5 py-0.5 rounded-full border text-xs cursor-pointer ${
                updateAbhaMobileDecision === "no"
                  ? "bg-amber-800 text-white border-amber-800"
                  : "bg-white text-amber-900 border-amber-300"
              }`}
            >
              No
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
