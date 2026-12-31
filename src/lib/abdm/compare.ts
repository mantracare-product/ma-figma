/** Pure helpers for comparing an ABHA profile with our patient records. */
import { GENDER_LABEL } from "./patientDirectory";
import type { AbhaProfile } from "./types";

export interface RecordLike {
  id: string;
  name: string;
  phone?: string;
  gender?: string;
  dateOfBirth?: string;
  address?: string;
}

export const last10 = (v?: string) => (v || "").replace(/\D/g, "").slice(-10);
const norm = (v?: string) => (v || "").toLowerCase().replace(/\s+/g, " ").trim();
const knownGender = (v?: string) => (v && /^(male|female|other|m|f|o)$/i.test(v) ? v[0].toUpperCase() : "");

export interface Difference {
  label: string;
  fromAbha: string;
  inRecord: string;
  /** Staff may choose to copy editable values onto the record. */
  field: "name" | "gender" | "dateOfBirth" | "phone" | "address";
  editable: boolean;
}

/** Only values the record actually has can differ. */
export function differences(profile: AbhaProfile, record: RecordLike): Difference[] {
  const rows: Difference[] = [];
  if (norm(record.name) !== norm(profile.name)) {
    rows.push({ label: "Name", field: "name", editable: false, fromAbha: profile.name, inRecord: record.name });
  }
  if (knownGender(record.gender) && knownGender(record.gender) !== profile.gender) {
    rows.push({ label: "Gender", field: "gender", editable: false, fromAbha: GENDER_LABEL[profile.gender], inRecord: record.gender! });
  }
  if (record.dateOfBirth && record.dateOfBirth !== profile.dateOfBirth) {
    rows.push({ label: "Date of birth", field: "dateOfBirth", editable: false, fromAbha: profile.dateOfBirth, inRecord: record.dateOfBirth });
  }
  if (last10(record.phone) && last10(record.phone) !== last10(profile.mobile)) {
    rows.push({ label: "Mobile", field: "phone", editable: true, fromAbha: profile.mobile, inRecord: record.phone! });
  }
  if (record.address && norm(record.address) !== norm(profile.address)) {
    rows.push({ label: "Address", field: "address", editable: true, fromAbha: profile.address, inRecord: record.address });
  }
  return rows;
}

/** Existing records that may be this person: same mobile, or same name and gender. */
export function possibleRecords<T extends RecordLike>(profile: AbhaProfile, records: T[]): T[] {
  return records.filter(
    (r) =>
      last10(r.phone) === last10(profile.mobile) ||
      (norm(r.name) === norm(profile.name) && (!knownGender(r.gender) || knownGender(r.gender) === profile.gender))
  );
}

/** The record fields ABHA supplies. Name, gender and date of birth are locked once linked. */
export const recordFieldsFrom = (profile: AbhaProfile) => ({
  name: profile.name,
  gender: GENDER_LABEL[profile.gender],
  dateOfBirth: profile.dateOfBirth,
  address: profile.address,
  district: profile.district,
  state: profile.state,
  pinCode: profile.pinCode,
});

export const maskAbhaNumber = (n: string) => `XX-XXXX-XXXX-${n.replace(/\D/g, "").slice(-4)}`;
