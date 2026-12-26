/**
 * Fake data for the mock only. No real person, number or address.
 * Test Aadhaar numbers start with 1, which a real Aadhaar never does.
 * docs/abdm/PROTOTYPE.md lists what each input does.
 */
import type { AbhaProfile } from "./types";

export const TEST_OTP = "123456";

export const TEST_AADHAAR = {
  newAccount: "111111111111",
  alreadyExists: "111111111112",
  noMobile: "111111111113",
  unavailable: "111111111114",
} as const;

/** The mobile the mock treats as linked to every test Aadhaar. */
export const TEST_AADHAAR_MOBILE = "9000000001";
export const TEST_MOBILE_NO_ABHA = "9000000099";
export const TEST_MOBILE_UNAVAILABLE = "9000000098";
export const TEST_NUMBER_UNAVAILABLE = "91-0000-0000-0009";
export const TEST_ADDRESS_UNAVAILABLE = "unavailable@abdm";
export const TEST_ADDRESS_TAKEN = "taken@abdm";

export const CONSENT_PLACEHOLDER =
  "PLACEHOLDER - NOT THE ABDM CONSENT TEXT. The approved consent wording for ABHA creation " +
  "(code abha-enrollment, version 1.4) must replace this before any real use.";

export const SAMPLE_PROFILES: AbhaProfile[] = [
  {
    abhaNumber: "91-0000-0000-0001",
    abhaAddress: "asha.test@abdm",
    name: "Asha Testkumar",
    gender: "F",
    dateOfBirth: "1990-04-12",
    mobile: TEST_AADHAAR_MOBILE,
    address: "1 Sample Street",
    district: "Bengaluru Urban",
    state: "Karnataka",
    pinCode: "560001",
  },
  {
    abhaNumber: "91-0000-0000-0002",
    abhaAddress: "ravi.demo@abdm",
    name: "Ravi Demosingh",
    gender: "M",
    dateOfBirth: "1984-11-03",
    mobile: TEST_AADHAAR_MOBILE,
    address: "2 Example Road",
    district: "New Delhi",
    state: "Delhi",
    pinCode: "110001",
  },
];
