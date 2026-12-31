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
  verifyNoAbha: "111111111115",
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

/** For the scan simulator: a profile that looks like an existing record, to exercise match review. */
export function profileMatching(record: { id: string; name: string; phone?: string; gender?: string }): AbhaProfile {
  const tail = record.id.replace(/\D/g, "").padStart(4, "0").slice(-4);
  const gender = /^f/i.test(record.gender ?? "") ? "F" : /^m/i.test(record.gender ?? "") ? "M" : "O";
  return {
    abhaNumber: `91-2222-2222-${tail}`,
    abhaAddress: `match.${tail}@abdm`,
    name: record.name,
    gender,
    dateOfBirth: "1990-01-01",
    mobile: (record.phone ?? "").replace(/\D/g, "").slice(-10),
    address: "3 Sample Lane",
    district: "Pune",
    state: "Maharashtra",
    pinCode: "411001",
  };
}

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
    // A neutral placeholder, to show a photo when ABDM returns one.
    photo:
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="92" height="108"><rect width="92" height="108" fill="#e2e8f0"/><circle cx="46" cy="42" r="18" fill="#94a3b8"/><rect x="18" y="68" width="56" height="40" rx="22" fill="#94a3b8"/></svg>'
      ),
  },
];
