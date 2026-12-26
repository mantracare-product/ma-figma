import React from "react";
import type { AbhaProfile } from "../../../../lib/abdm/types";

interface AbhaCreatedStepProps {
  profile: AbhaProfile;
  cardImage: { fileName: string; dataUrl: string } | null;
}

export default function AbhaCreatedStep({
  profile,
  cardImage,
}: AbhaCreatedStepProps) {
  return (
    <div className="flex flex-col gap-3.5">
      {cardImage ? (
        <div className="border border-line rounded-[18px] overflow-hidden bg-white shadow-sm p-3 flex flex-col items-center gap-2">
          <img
            src={cardImage.dataUrl}
            alt={`ABHA card for ${profile.name}`}
            className="w-full max-w-[460px] h-auto rounded-xl"
          />
        </div>
      ) : (
        <div className="border border-line rounded-[18px] p-5 text-xs text-fg-muted">
          Loading ABHA card...
        </div>
      )}

      <p className="m-0 text-xs text-fg-muted">
        Sample layout only. The product shows the card image exactly as ABDM returns it.
      </p>
    </div>
  );
}
