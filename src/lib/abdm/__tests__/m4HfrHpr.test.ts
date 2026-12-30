import { beforeEach, describe, expect, it } from "vitest";
import {
  abdm,
  confirmFoundFacility,
  getCenterStatuses,
  getMemberHprRecord,
  isAbdmOn,
  isHprProfileEligible,
  isValidPatientDisplayName,
  linkExistingHpid,
  linkFacilityRole,
  requestHpidOtp,
  resetM4StoreForTests,
  saveFacilityRegistrationDraft,
  saveMemberHprRecord,
  searchHfrFacilities,
  setM4SimScenario,
  submitFacilityRegistration,
  submitHprProfessionalProfile,
  validateFacilityStep,
  validateHprProfileStep,
  verifyHpidOtpAndCreate,
  type FacilityRegistrationDraft,
  type HprProfessionalProfile,
} from "../index";

const ORG = "org_m4_test";
const LOC = "Bengaluru Main";

function makeValidDraft(overrides?: Partial<FacilityRegistrationDraft>): FacilityRegistrationDraft {
  return {
    location: LOC,
    step: 1,
    name: "Mantra Eye Clinic",
    operationalStatus: "Functional",
    addressLine1: "12 MG Road",
    state: "Karnataka",
    district: "Bengaluru Urban",
    subDistrict: "Bengaluru North",
    pincode: "560001",
    latitude: "12.9716",
    longitude: "77.5946",
    workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    openingHours: "09:00 - 18:00",
    addressProofType: "Utility Bill",
    addressProofFileName: "bill.pdf",
    ownership: "Private",
    systemOfMedicine: "Allopathy",
    facilityType: "Clinic",
    facilitySubtype: "Specialist Clinic",
    serviceTypes: ["Outpatient (OPD)"],
    offersSpecialities: false,
    specialities: [],
    programmeIds: [],
    totalBeds: 0,
    totalVentilators: 0,
    declarationAgreed: true,
    status: "draft",
    patientDisplayName: "Mantra Eye",
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeValidProfile(overrides?: Partial<HprProfessionalProfile>): HprProfessionalProfile {
  return {
    step: 1,
    salutation: "Dr.",
    lockedName: "Dr. Asha Rao",
    lockedKycAddress: "MG Road, Bengaluru",
    nationality: "Indian",
    languages: ["English", "Kannada"],
    category: "Doctor",
    categoryType: "Modern Medicine (Allopathy)",
    council: "Karnataka Medical Council",
    registrationNumber: "KMC-12345",
    registrationDate: "2019-06-01",
    registrationCertName: "reg.pdf",
    degree: "MBBS",
    qualificationCountry: "India",
    qualificationState: "Karnataka",
    college: "Bangalore Medical College",
    university: "RGUHS",
    qualificationYear: "2018",
    qualificationCertName: "mbbs.pdf",
    namesDiffer: false,
    currentlyWorking: true,
    employmentSector: "Private",
    placeOfWorkFacilityName: "Mantra Care Clinic, Bengaluru",
    placeOfWorkFacilityId: "IN2910000101",
    declarationAgreed: true,
    status: "draft",
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("ABDM M4: HFR & HPR Registration", () => {
  beforeEach(() => {
    resetM4StoreForTests();
    setM4SimScenario("default");
  });

  it("gates M4 features on ABDM being enabled", () => {
    expect(isAbdmOn("India", null)).toBe(false);
    expect(isAbdmOn("India", { enabled: false, hfrId: "", displayName: "" } as any)).toBe(false);
    expect(isAbdmOn("India", { enabled: true, hfrId: "", displayName: "" } as any)).toBe(true);
  });

  it("searches HFR by Facility ID and by name/ownership/state/district", () => {
    const byId = searchHfrFacilities(ORG, { facilityId: "IN0710001234" });
    expect(byId.length).toBe(1);
    expect(byId[0].name).toContain("Mantra Care Eye");

    const byAttrs = searchHfrFacilities(ORG, {
      ownership: "Private",
      state: "Maharashtra",
      district: "Mumbai",
    });
    expect(byAttrs.some((r) => r.facilityId === "IN2710005678")).toBe(true);

    setM4SimScenario("facility_not_found");
    expect(searchHfrFacilities(ORG, { facilityId: "IN0710001234" })).toHaveLength(0);

    setM4SimScenario("facility_already_registered");
    const already = searchHfrFacilities(ORG, { facilityId: "IN0710001234" });
    expect(already[0]?.alreadyRegisteredInMantra).toBe(true);
  });

  it("blocks facility registration when logged-in user has no HPID, and allows once HPID is linked", () => {
    const draft = makeValidDraft();
    expect(() => submitFacilityRegistration(ORG, draft, false)).toThrow(/HPID/);

    const submitted = submitFacilityRegistration(ORG, draft, true);
    expect(submitted.trackingId).toMatch(/^HFR-TRK-/);
    expect(submitted.status).toBe("submitted");

    setM4SimScenario("facility_approved");
    const approved = submitFacilityRegistration(ORG, draft, true);
    expect(approved.status).toBe("approved");
    expect(approved.facilityId).toMatch(/^IN/);

    setM4SimScenario("facility_rejected");
    const rejected = submitFacilityRegistration(ORG, draft, true);
    expect(rejected.status).toBe("rejected");
    expect(rejected.rejectionReason).toBeTruthy();
  });

  it("enforces conditional fields in Facility registration steps 1-3", () => {
    const nonFunc = makeValidDraft({
      operationalStatus: "Non-functional",
      workingDays: [],
      openingHours: "",
    });
    expect(validateFacilityStep(nonFunc, 1)).toBeNull();

    const funcMissing = makeValidDraft({
      operationalStatus: "Functional",
      workingDays: [],
      openingHours: "",
    });
    expect(validateFacilityStep(funcMissing, 1)).toMatch(/Working days/i);

    const govMissing = makeValidDraft({
      ownership: "Government",
      govSubtype: "Central Government",
      centralSubtype: "",
    });
    expect(validateFacilityStep(govMissing, 2)).toMatch(/subtype 2/i);

    const specMissing = makeValidDraft({
      offersSpecialities: true,
      specialities: [],
    });
    expect(validateFacilityStep(specMissing, 2)).toMatch(/Specialities/i);

    const declMissing = makeValidDraft({ declarationAgreed: false });
    expect(validateFacilityStep(declMissing, 3)).toMatch(/declaration/i);
  });

  it("validates patient display name (max 15 chars, no special chars) and links HIP / HIU", () => {
    expect(isValidPatientDisplayName("Mantra Clinic 1")).toBe(true);
    expect(isValidPatientDisplayName("Mantra@Clinic")).toBe(false);
    expect(isValidPatientDisplayName("1234567890123456")).toBe(false);

    const confirmed = confirmFoundFacility(ORG, LOC, {
      facilityId: "IN2910000101",
      name: "Mantra Care Clinic, Bengaluru",
      ownership: "Private",
      state: "Karnataka",
      district: "Bengaluru Urban",
      subDistrict: "Bengaluru North",
      address: "12 MG Road",
      pincode: "560001",
      systemOfMedicine: "Allopathy",
      facilityType: "Clinic",
      facilitySubtype: "Specialist Clinic",
      operationalStatus: "Functional",
    });
    expect(confirmed.facilityId).toBe("IN2910000101");

    const hip = linkFacilityRole(ORG, LOC, "HIP", "Mantra BLR");
    expect(hip.hipLinked).toBe(true);
    const hiu = linkFacilityRole(ORG, LOC, "HIU", "Mantra BLR");
    expect(hiu.hiuLinked).toBe(true);

    const statuses = getCenterStatuses(hiu);
    expect(statuses).toContain("HIP linked");
    expect(statuses).toContain("HIU linked");

    setM4SimScenario("link_failure");
    expect(() => linkFacilityRole(ORG, LOC, "HIP", "Mantra BLR")).toThrow(/ABDM Bridge Error/);
  });

  it("computes all 6 M4 center statuses accurately", () => {
    expect(getCenterStatuses(null)).toEqual(["HFR not linked"]);

    const draft = saveFacilityRegistrationDraft(ORG, makeValidDraft({ status: "draft" }));
    expect(getCenterStatuses(draft)).toEqual(["Registration draft"]);

    const submitted = saveFacilityRegistrationDraft(ORG, makeValidDraft({ status: "submitted" }));
    expect(getCenterStatuses(submitted)).toEqual(["Submitted"]);

    const rejected = saveFacilityRegistrationDraft(ORG, makeValidDraft({ status: "rejected" }));
    expect(getCenterStatuses(rejected)).toEqual(["Rejected"]);
  });

  it("creates HPID via Aadhaar OTP without ever storing Aadhaar or OTP, and handles OTP simulations", () => {
    const aadhaar = "999988887777";
    const otpReq = requestHpidOtp(aadhaar, "ABDM7", true);
    expect(otpReq.txnId).toBeTruthy();

    setM4SimScenario("wrong_otp");
    expect(() =>
      verifyHpidOtpAndCreate(ORG, "TM-1", otpReq.txnId, "123456", "9876543210", "Dr. Asha")
    ).toThrow(/Incorrect OTP/);

    setM4SimScenario("expired_otp");
    expect(() =>
      verifyHpidOtpAndCreate(ORG, "TM-1", otpReq.txnId, "123456", "9876543210", "Dr. Asha")
    ).toThrow(/expired/i);

    setM4SimScenario("hpid_exists");
    expect(() => requestHpidOtp(aadhaar, "ABDM7", true)).toThrow(/already exists/i);

    setM4SimScenario("default");
    const created = verifyHpidOtpAndCreate(
      ORG,
      "TM-1",
      otpReq.txnId,
      "654321",
      "9876543210",
      "Dr. Asha"
    );
    expect(created.hpid).toContain("@hpr.abdm");

    // Ensure Aadhaar & OTP are nowhere in storage
    expect(() =>
      saveMemberHprRecord(ORG, getMemberHprRecord(ORG, "TM-1")!)
    ).not.toThrow();
    const serialized = JSON.stringify(getMemberHprRecord(ORG, "TM-1"));
    expect(serialized).not.toContain(aadhaar);
    expect(serialized).not.toContain("654321");
  });

  it("enforces HPR eligibility, reused registration number, 5MB govt proof, self-only submit, and simulation statuses", () => {
    expect(isHprProfileEligible("Doctor")).toBe(true);
    expect(isHprProfileEligible("Nurse")).toBe(true);
    expect(isHprProfileEligible("Pharmacist")).toBe(true);
    expect(isHprProfileEligible("Receptionist")).toBe(false);

    expect(validateHprProfileStep(makeValidProfile({ registrationNumber: "" }), 2)).toMatch(
      /registration number/i
    );
    expect(
      validateHprProfileStep(makeValidProfile({ namesDiffer: true, nameChangeProofName: "" }), 2)
    ).toMatch(/Name-change proof/i);
    expect(
      validateHprProfileStep(
        makeValidProfile({
          employmentSector: "Government",
          govtProofFileName: "id.pdf",
          govtProofSizeBytes: 6 * 1024 * 1024,
        }),
        3
      )
    ).toMatch(/5 MB/);

    const validProf = makeValidProfile();
    expect(validateHprProfileStep(validProf, 3)).toBeNull();

    linkExistingHpid(ORG, "TM-DOC-1", "dr.asha@hpr.abdm", "Dr. Asha Rao");
    saveMemberHprRecord(ORG, {
      memberId: "TM-DOC-1",
      hpid: "dr.asha@hpr.abdm",
      hprStatus: "draft",
      profile: validProf,
      updatedAt: new Date().toISOString(),
    });

    expect(() => submitHprProfessionalProfile(ORG, "TM-DOC-1", validProf, false)).toThrow(
      /Only the team member/
    );

    setM4SimScenario("hpr_verified");
    const submitted = submitHprProfessionalProfile(ORG, "TM-DOC-1", validProf, true);
    expect(submitted.hprStatus).toBe("verified");
    expect(getMemberHprRecord(ORG, "TM-DOC-1")?.hprStatus).toBe("verified");

    // Confirm service layer delegation works
    expect(typeof abdm.searchHfrFacilities).toBe("function");
    expect(typeof abdm.submitHprProfessionalProfile).toBe("function");
  });

  it("renames a location without breaking its facility, counters, queue tokens, or old printed QRs", async () => {
    const testOrg = "org_m4_rename_test";
    await abdm.setEnabled(testOrg, true, "Admin");
    await abdm.saveFacility(
      testOrg,
      "Old Delhi Branch",
      "IN0710001234",
      "Old Delhi",
      "linked",
      undefined,
      undefined,
      "loc-1"
    );
    await abdm.addCounter(testOrg, {
      location: "Old Delhi Branch",
      code: "REG1",
      name: "Front Desk",
    });

    await abdm.renameLocation(testOrg, "Old Delhi Branch", "Connaught Place Branch");

    const facs = await abdm.listFacilities(testOrg);
    expect(facs).toHaveLength(1);
    expect(facs[0].location).toBe("Connaught Place Branch");
    expect(facs[0].locationId).toBe("loc-1");
    expect(facs[0].locationAliases).toContain("Old Delhi Branch");

    const ctrs = await abdm.listCounters(testOrg);
    expect(ctrs).toHaveLength(1);
    expect(ctrs[0].location).toBe("Connaught Place Branch");

    // Simulate scanning an old printed QR that still carries "Old Delhi Branch"
    const token = await abdm.receiveScan(testOrg, {
      requestId: "req-old-qr-1",
      location: "Old Delhi Branch",
      counterCode: "REG1",
      profile: {
        abhaNumber: "91-1234-5678-9012",
        abhaAddress: "test.qr@abdm",
        name: "Rohan Sharma",
        gender: "M",
        dateOfBirth: "1990-05-10",
        mobile: "9876543210",
        address: "New Delhi",
        district: "New Delhi",
        state: "Delhi",
        pinCode: "110001",
      },
    });
    expect(token.location).toBe("Connaught Place Branch");
    expect(token.counterCode).toBe("REG1");
  });

  it("auto-links HIP and HIU on Save: both succeed, one fails, both fail, and per-role retry", async () => {
    const testOrg = "org_m4_autolink_test";
    await abdm.setEnabled(testOrg, true, "Admin");
    const sampleHfr = {
      facilityId: "IN0710001234",
      name: "Mantra Care Eye & Multi-Specialty Clinic",
      ownership: "Private",
      state: "Delhi",
      district: "New Delhi",
      subDistrict: "Connaught Place",
      address: "14 Tolstoy Marg",
      pincode: "110001",
      systemOfMedicine: "Allopathy",
      facilityType: "Clinic",
      facilitySubtype: "Specialist Clinic",
      operationalStatus: "Functional",
    };

    // 1. Both succeed
    confirmFoundFacility(testOrg, "Delhi Branch", sampleHfr);
    setM4SimScenario("link_success");
    const bothOk = await abdm.linkBothFacilityRoles(testOrg, "Delhi Branch", "Mantra Delhi");
    expect(bothOk.hipError).toBeUndefined();
    expect(bothOk.hiuError).toBeUndefined();
    expect(bothOk.draft.hipLinked).toBe(true);
    expect(bothOk.draft.hiuLinked).toBe(true);

    // 2. One fails (only HIU fails), facility is still saved, retry HIU succeeds
    confirmFoundFacility(testOrg, "Mumbai Branch", sampleHfr);
    setM4SimScenario("link_hiu_failure");
    const oneFail = await abdm.linkBothFacilityRoles(testOrg, "Mumbai Branch", "Mantra Mumbai");
    expect(oneFail.hipError).toBeUndefined();
    expect(oneFail.hiuError).toMatch(/ABDM Bridge Error/);
    expect(oneFail.draft.hipLinked).toBe(true);
    expect(oneFail.draft.hiuLinked).toBe(false);
    expect(oneFail.draft.hiuLinkError).toMatch(/ABDM Bridge Error/);

    setM4SimScenario("default");
    const retryHiu = await abdm.linkFacilityRole(testOrg, "Mumbai Branch", "HIU", "Mantra Mumbai");
    expect(retryHiu.ok).toBe(true);
    if (retryHiu.ok) {
      expect(retryHiu.draft.hiuLinked).toBe(true);
      expect(retryHiu.draft.hiuLinkError).toBeUndefined();
    }

    // 3. Both fail, facility is still saved, retry each role succeeds
    confirmFoundFacility(testOrg, "BLR Branch", sampleHfr);
    setM4SimScenario("link_failure");
    const bothFail = await abdm.linkBothFacilityRoles(testOrg, "BLR Branch", "Mantra BLR");
    expect(bothFail.hipError).toMatch(/ABDM Bridge Error/);
    expect(bothFail.hiuError).toMatch(/ABDM Bridge Error/);
    expect(bothFail.draft.hipLinked).toBe(false);
    expect(bothFail.draft.hiuLinked).toBe(false);

    setM4SimScenario("default");
    const retryHip = await abdm.linkFacilityRole(testOrg, "BLR Branch", "HIP", "Mantra BLR");
    const retryHiu2 = await abdm.linkFacilityRole(testOrg, "BLR Branch", "HIU", "Mantra BLR");
    expect(retryHip.ok).toBe(true);
    expect(retryHiu2.ok).toBe(true);
    if (retryHiu2.ok) {
      expect(retryHiu2.draft.hipLinked).toBe(true);
      expect(retryHiu2.draft.hiuLinked).toBe(true);
    }
  });
});
