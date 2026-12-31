import React from "react";

interface AbhaConsentStepProps {
  staffName: string;
  patientName: string;
  declAadhaar: boolean;
  declOtherDoc: boolean;
  declLegacy: boolean;
  declShare: boolean;
  declAnon: boolean;
  staffConfirmed: boolean;
  patientConfirmed: boolean;
  onChange: (
    field:
      | "consentDeclAadhaar"
      | "consentDeclOtherDoc"
      | "consentDeclLegacy"
      | "consentDeclShare"
      | "consentDeclAnon"
      | "consentStaffConfirmed"
      | "consentPatientConfirmed",
    value: boolean
  ) => void;
}

export default function AbhaConsentStep({
  staffName,
  patientName,
  declAadhaar,
  declOtherDoc,
  declLegacy,
  declShare,
  declAnon,
  staffConfirmed,
  patientConfirmed,
  onChange,
}: AbhaConsentStepProps) {
  return (
    <div className="flex flex-col gap-3.5 text-[12.5px] leading-[1.55] text-fg">
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={declAadhaar}
          onChange={(e) => onChange("consentDeclAadhaar", e.target.checked)}
          className="w-[17px] h-[17px] shrink-0 mt-0.5 accent-[#155dfc]"
        />
        <span>
          I am voluntarily sharing my Aadhaar Number / Virtual ID issued by the Unique
          Identification Authority of India (“UIDAI”), and my demographic information for
          the purpose of creating an Ayushman Bharat Health Account number (“ABHA number”)
          and Ayushman Bharat Health Account address (“ABHA Address”). I authorize NHA to
          use my Aadhaar number / Virtual ID for performing Aadhaar based authentication
          with UIDAI as per the provisions of the Aadhaar (Targeted Delivery of Financial
          and other Subsidies, Benefits and Services) Act, 2016 for the aforesaid purpose.
          I understand that UIDAI will share my e-KYC details, or response of “Yes” with NHA
          upon successful authentication.
        </span>
      </label>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={declOtherDoc}
          onChange={(e) => onChange("consentDeclOtherDoc", e.target.checked)}
          className="w-[17px] h-[17px] shrink-0 mt-0.5 accent-[#155dfc]"
        />
        <span>
          I intend to create Ayushman Bharat Health Account Number (“ABHA number”) and
          Ayushman Bharat Health Account address (“ABHA Address”) using document other
          than Aadhaar. (Click here to proceed further)
        </span>
      </label>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={declLegacy}
          onChange={(e) => onChange("consentDeclLegacy", e.target.checked)}
          className="w-[17px] h-[17px] shrink-0 mt-0.5 accent-[#155dfc]"
        />
        <span>
          I consent to usage of my ABHA address and ABHA number for linking of my legacy
          (past) health records and those which will be generated during this encounter.
        </span>
      </label>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={declShare}
          onChange={(e) => onChange("consentDeclShare", e.target.checked)}
          className="w-[17px] h-[17px] shrink-0 mt-0.5 accent-[#155dfc]"
        />
        <span>
          I authorize the sharing of all my health records with healthcare provider(s) for
          the purpose of providing healthcare services to me during this encounter.
        </span>
      </label>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={declAnon}
          onChange={(e) => onChange("consentDeclAnon", e.target.checked)}
          className="w-[17px] h-[17px] shrink-0 mt-0.5 accent-[#155dfc]"
        />
        <span>
          I consent to the anonymization and subsequent use of my health records for public
          health purposes.
        </span>
      </label>

      <div className="border-t border-line pt-3 flex flex-col gap-2.5">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={staffConfirmed}
            onChange={(e) => onChange("consentStaffConfirmed", e.target.checked)}
            className="w-[17px] h-[17px] shrink-0 mt-0.5 accent-[#155dfc]"
          />
          <span>
            I, <b>{staffName}</b>, confirm that I have duly informed and explained the
            beneficiary of the contents of consent for aforementioned purposes.
          </span>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={patientConfirmed}
            onChange={(e) => onChange("consentPatientConfirmed", e.target.checked)}
            className="w-[17px] h-[17px] shrink-0 mt-0.5 accent-[#155dfc]"
          />
          <span>
            I, <b>{patientName || "Patient"}</b>, have been explained about the consent as
            stated above and hereby provide my consent for the aforementioned purposes.
          </span>
        </label>
      </div>
    </div>
  );
}
