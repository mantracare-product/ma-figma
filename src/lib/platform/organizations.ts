/**
 * The five organizations behind the mock scenarios. IDs match OrganizationContext.
 */

export interface ScenarioOrganization {
  id: string;
  orgCode: string;
  name: string;
  email: string;
  country: string;
  currency: string;
  industryCategory: string;
  industry: string;
  specialty: string;
  status: "Active";
}

export const SCENARIO_ORGANIZATIONS: ScenarioOrganization[] = [
  // Flagged number and blocked releases.
  { id: "demo", orgCode: "ORG-0001", name: "Demo Mantra Care", email: "contact@mantraassist.com", country: "India", currency: "INR", industryCategory: "Healthcare", industry: "Healthcare & Clinic", specialty: "General Physician", status: "Active" },
  // Healthy.
  { id: "1", orgCode: "ORG-0002", name: "Heart Care Clinic", email: "contact@heartcare.com", country: "United States", currency: "USD", industryCategory: "Healthcare", industry: "Healthcare & Clinic", specialty: "Cardiologist", status: "Active" },
  // Near limit.
  { id: "2", orgCode: "ORG-0003", name: "Zenith Wellness & Yoga", email: "contact@zenithwellness.in", country: "India", currency: "INR", industryCategory: "Wellness & Lifestyle", industry: "Wellness & Therapy", specialty: "Life & Health Coach", status: "Active" },
  // At limit.
  { id: "3", orgCode: "ORG-0004", name: "Skyline Realty Group", email: "hello@skylinerealty.com", country: "United States", currency: "USD", industryCategory: "Real Estate", industry: "Real Estate", specialty: "Property Sales", status: "Active" },
  // Empty state.
  { id: "4", orgCode: "ORG-0005", name: "Apex Auto Care", email: "service@apexauto.com", country: "United States", currency: "USD", industryCategory: "Automobile", industry: "Auto Dealership & Service", specialty: "Vehicle Service", status: "Active" },
];

/** Appends any scenario organization missing from a saved list. Existing entries are left alone. */
export function withScenarioOrganizations<T extends { id?: string }>(list: T[]): (T | ScenarioOrganization)[] {
  const present = new Set(list.map((o) => String(o.id)));
  return [...list, ...SCENARIO_ORGANIZATIONS.filter((o) => !present.has(o.id))];
}
