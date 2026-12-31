import { describe, expect, it } from "vitest";
import {
  ELIGIBILITY_SECTIONS,
  IN_CHECK_METHOD_OPTIONS,
  IN_PLAN_TYPE_OPTIONS,
  PLAN_TYPE_OPTIONS,
  US_MANUAL_METHOD_OPTIONS,
} from "../eligibilityFormSpec";
import { isVisibleWhen } from "../fieldVisibility";

describe("Eligibility & Payer spec rules", () => {
  const fieldsByKey = Object.fromEntries(
    ELIGIBILITY_SECTIONS.flatMap((s) => s.fields).map((f) => [f.key, f])
  );

  it("hides policyholder name and DOB when relationship is Self, and shows them when not Self", () => {
    const selfCtx = { "@region": "US", elg_relationship: "Self" };
    expect(isVisibleWhen(fieldsByKey.elg_subscriber_name.rule, selfCtx)).toBe(false);
    expect(isVisibleWhen(fieldsByKey.elg_subscriber_dob.rule, selfCtx)).toBe(false);
    expect(isVisibleWhen(fieldsByKey.elg_patient_dob.rule, selfCtx)).toBe(true);

    const spouseCtx = { "@region": "US", elg_relationship: "Spouse" };
    expect(isVisibleWhen(fieldsByKey.elg_subscriber_name.rule, spouseCtx)).toBe(true);
    expect(isVisibleWhen(fieldsByKey.elg_subscriber_dob.rule, spouseCtx)).toBe(true);
    expect(fieldsByKey.elg_patient_dob.label).toBe("Patient's date of birth");
    expect(fieldsByKey.elg_subscriber_name.label).toBe("Policyholder's name");
    expect(fieldsByKey.elg_subscriber_dob.label).toBe("Policyholder's date of birth");
  });

  it("shows US What to check fields (How to check, Service type, Provider NPI) for US + mantra", () => {
    const usMantra = { "@region": "US", check_method: "mantra" };
    expect(isVisibleWhen(fieldsByKey.check_method.rule, usMantra)).toBe(true);
    expect(isVisibleWhen(fieldsByKey.service_type.rule, usMantra)).toBe(true);
    expect(isVisibleWhen(fieldsByKey.provider_npi.rule, usMantra)).toBe(true);
    expect(isVisibleWhen(fieldsByKey.admission_date.rule, usMantra)).toBe(false);
  });

  it("excludes Through Mantra, Payer ID, and Group number for India, and requires Policy no.", () => {
    expect(IN_CHECK_METHOD_OPTIONS.some((o) => o.value === "mantra")).toBe(false);
    expect(IN_CHECK_METHOD_OPTIONS.map((o) => o.value)).toEqual(["portal", "phone"]);

    const inCtx = { "@region": "IN", elg_plan_type: "Group (employer)" };
    expect(isVisibleWhen(fieldsByKey.elg_payer_id.rule, inCtx)).toBe(false);
    expect(isVisibleWhen(fieldsByKey.elg_group_number.rule, inCtx)).toBe(false);
    expect(isVisibleWhen(fieldsByKey.elg_policy_no.rule, inCtx)).toBe(true);
    expect(fieldsByKey.elg_policy_no.required).toBe(true);
    expect(isVisibleWhen(fieldsByKey.elg_corporate_name.rule, inCtx)).toBe(true);
    expect(isVisibleWhen(fieldsByKey.elg_employee_id.rule, inCtx)).toBe(true);

    const inIndiv = { "@region": "IN", elg_plan_type: "Individual" };
    expect(isVisibleWhen(fieldsByKey.elg_corporate_name.rule, inIndiv)).toBe(false);
    expect(isVisibleWhen(fieldsByKey.elg_employee_id.rule, inIndiv)).toBe(false);

    expect(IN_PLAN_TYPE_OPTIONS.map((o) => o.value)).toEqual([
      "Individual",
      "Family floater",
      "Group (employer)",
      "Government scheme",
      "Other",
    ]);
    expect(PLAN_TYPE_OPTIONS.map((o) => o.value)).toEqual([
      "PPO",
      "HMO",
      "EPO",
      "POS",
      "Medicare",
      "Medicaid",
      "Other",
    ]);
  });

  it("gives every eligibility field explicit helpText without 'Configure' fallbacks", () => {
    for (const sec of ELIGIBILITY_SECTIONS) {
      for (const f of sec.fields) {
        expect(f.helpText, `Missing helpText on ${f.key}`).toBeTruthy();
        expect(f.helpText).not.toMatch(/^Configure\b/i);
      }
    }
  });

  it("offers Portal and Phone only for US_MANUAL_METHOD_OPTIONS and matches section descriptions", () => {
    expect(US_MANUAL_METHOD_OPTIONS.map((o) => o.value)).toEqual(["portal", "phone"]);
    expect(US_MANUAL_METHOD_OPTIONS.map((o) => o.label)).toEqual(["Portal", "Phone"]);

    const topSec = ELIGIBILITY_SECTIONS.find((s) => s.id === "sec-elg-who");
    expect(topSec?.description).toBe("Pick the patient, the policy and the visit you are checking.");
    expect(fieldsByKey.check_method.helpText).toBe(
      "Where you got the answer: the insurer portal, or a phone call."
    );
    expect(fieldsByKey.spoke_to.helpText).toBe("The name of the person at the insurer.");
    expect(fieldsByKey.npi_to_send.helpText).toBe(
      "Whose NPI goes to the insurer. Use Organization when the clinic bills under its own number, or Individual provider when the doctor bills under theirs."
    );
    expect(
      isVisibleWhen(fieldsByKey.provider.rule, { "@region": "US", check_method: "mantra", npi_to_send: "provider" })
    ).toBe(true);
    expect(
      isVisibleWhen(fieldsByKey.provider.rule, { "@region": "US", check_method: "mantra", npi_to_send: "organization" })
    ).toBe(false);
  });
});
