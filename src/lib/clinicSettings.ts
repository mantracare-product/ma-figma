/** Clinic details printed on claim documents (hospital name, address, ROHINI id, stamp). Dummy defaults only. */
export interface ClinicSettings {
  hospitalName: string;
  address: string;
  email: string;
  rohiniId: string;
  stampImage?: string; // data URL
}

export const CLINIC_SETTINGS_KEY = "mantra_clinic_settings_v1";
export const CLINIC_SETTINGS_EVENT = "mantra_clinic_settings_changed";

const DEFAULTS: ClinicSettings = {
  hospitalName: "MantraCare Eye & Surgical Centre",
  address: "12 Example Road, Andheri East, Mumbai 400069",
  email: "billing@example-clinic.in",
  rohiniId: "",
};

export function getClinicSettings(): ClinicSettings {
  try {
    const raw = localStorage.getItem(CLINIC_SETTINGS_KEY);
    return { ...DEFAULTS, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveClinicSettings(next: Partial<ClinicSettings>): ClinicSettings {
  const merged = { ...getClinicSettings(), ...next };
  localStorage.setItem(CLINIC_SETTINGS_KEY, JSON.stringify(merged));
  window.dispatchEvent(new Event(CLINIC_SETTINGS_EVENT));
  return merged;
}
