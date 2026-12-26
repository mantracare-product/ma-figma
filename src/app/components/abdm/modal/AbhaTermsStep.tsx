import React from "react";

interface AbhaTermsStepProps {
  agreed: boolean;
  onChangeAgreed: (agreed: boolean) => void;
}

export default function AbhaTermsStep({ agreed, onChangeAgreed }: AbhaTermsStepProps) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="bg-surface-subtle border border-line rounded-2xl p-4">
        <p className="m-0 text-[12.5px] leading-[1.55] text-fg">
          I, hereby declare that I am voluntarily sharing my Aadhaar number and demographic
          information issued by UIDAI, with National Health Authority (NHA) for the sole
          purpose of creation of ABHA number. I understand that my ABHA number can be used
          and shared for purposes as may be notified by ABDM from time to time including
          provision of healthcare services. Further, I am aware that my personal
          identifiable information (Name, Address, Age, Date of Birth, Gender and
          Photograph) may be made available to the entities working in the National Digital
          Health Ecosystem (NDHE) which inter alia includes stakeholders and entities such
          as healthcare professionals (e.g. doctors), facilities (e.g. hospitals,
          laboratories) and data fiduciaries (e.g. health programmes), which are registered
          with or linked to the Ayushman Bharat Digital Mission (ABDM), and various
          processes there under. I authorize NHA to use my Aadhaar number for performing
          Aadhaar based authentication with UIDAI as per the provisions of the Aadhaar
          (Targeted Delivery of Financial and other Subsidies, Benefits and Services) Act,
          2016 for the aforesaid purpose. I understand that UIDAI will share my e-KYC
          details, or response of “Yes” with NHA upon successful authentication. I have
          been duly informed about the option of using other IDs apart from Aadhaar;
          however, I consciously choose to use Aadhaar number for the purpose of availing
          benefits across the NDHE. I am aware that my personal identifiable information
          excluding Aadhaar number / VID number can be used and shared for purposes as
          mentioned above. I reserve the right to revoke the given consent at any point of
          time as per provisions of Aadhaar Act and Regulations.
        </p>
      </div>

      <label className="flex items-start gap-3 text-[12.5px] leading-[1.55] text-fg cursor-pointer select-none">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => onChangeAgreed(e.target.checked)}
          className="w-[17px] h-[17px] shrink-0 mt-0.5 accent-[#155dfc] cursor-pointer"
        />
        <span>I agree</span>
      </label>
    </div>
  );
}
