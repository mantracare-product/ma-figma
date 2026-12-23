// ─── Shared Services / Products Store ────────────────────────────────────────
// Single source of truth for the Products & Services catalogue.
// Both Services.tsx and ClientProfile.tsx import from here so that
// a product created from within a client profile also appears globally.

const STORE_KEY = "ma_services_store";
const CHANGE_EVENT = "ma_services_changed";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ServiceDeliveryMode = "inPerson" | "video";
export type VideoProviderType = "google_meet" | "zoom" | "custom";

export interface Service {
  id: number;
  name: string;
  description: string;
  category?: string;
  cptCode?: string;
  duration: number;
  slotDuration?: number;
  price: number;
  currency: string;
  tax?: number;
  isActive: boolean;
  availableForAppointment?: boolean;
  showInAiReception?: boolean;
  deliveryModes?: ServiceDeliveryMode[];
  defaultVideoProvider?: VideoProviderType;
  requirePaymentForOnlineJoin?: boolean;
  isPrepaid?: boolean;
  prepaidDepositType?: "full" | "deposit";
  prepaidDepositAmount?: number;
  assignedEmployees?: (number | string)[];
  createdAt?: string;
  activity?: string;
  locationIds?: string[];
  maxSeats?: number;
  locationSeats?: Record<string, number>;
  locationEmployees?: Record<string, (number | string)[]>;
  locationRooms?: Record<string, { roomNumber?: string; roomName?: string; direction?: string }>;
  color?: string;
  customFields?: Record<string, any>;
  /** Which code list `cptCode` belongs to. Old services have none: see `codeSystemOf`. */
  codeSystem?: ServiceCodeSystem;
  defaultModifiers?: string[];
  /** Units billed when the service is added to an encounter. 1 when empty. */
  defaultUnits?: number;
  /** Who normally pays. Empty reads as "medical". */
  billTo?: ServiceBillTo;
  priorAuthRequired?: boolean;
}

export type ServiceCodeSystem = "CPT" | "HCPCS" | "CDT" | "None";
export type ServiceBillTo = "medical" | "vision" | "dental" | "patient";

/** The code system of a service. Saved value wins. Otherwise by shape: D+4 digits CDT, other letter+4 digits HCPCS, 5 digits CPT, no code None. */
export function codeSystemOf(s: Pick<Service, "cptCode" | "codeSystem">): ServiceCodeSystem {
  if (s.codeSystem) return s.codeSystem;
  const c = (s.cptCode || "").trim().toUpperCase();
  if (!c) return "None";
  if (/^D\d{4}$/.test(c)) return "CDT";
  if (/^[A-Z]\d{4}$/.test(c)) return "HCPCS";
  if (/^\d{5}$/.test(c)) return "CPT";
  return "CPT";
}

export const billToOf = (s: Pick<Service, "billTo">): ServiceBillTo => s.billTo ?? "medical";
export const unitsOf = (s: Pick<Service, "defaultUnits">): number => (s.defaultUnits && s.defaultUnits > 0 ? s.defaultUnits : 1);

// Per-client product assignments: clientId → array of service ids
const CLIENT_PRODUCTS_KEY = "ma_client_products";

// ─── Constants ────────────────────────────────────────────────────────────────

export const EMPLOYEES = [
  { id: 1, name: "James Davis",   initials: "JD", color: "#1F2937", role: "Senior Agent" },
  { id: 2, name: "Sarah Miller",  initials: "SM", color: "#1F2937", role: "Agent" },
  { id: 3, name: "Rachel Park",   initials: "RP", color: "#1F2937", role: "Manager" },
  { id: 4, name: "Tom Kumar",     initials: "TK", color: "#1F2937", role: "Agent" },
  { id: 5, name: "Amy Lee",       initials: "AL", color: "#1F2937", role: "Senior Agent" },
  { id: 6, name: "David Chen",    initials: "DC", color: "#1F2937", role: "Agent" },
  { id: 7, name: "Emma Wilson",   initials: "EW", color: "#1F2937", role: "Senior Agent" },
  { id: 8, name: "Michael Brown", initials: "MB", color: "#1F2937", role: "Supervisor" },
];

export const CURRENCIES = [
  { code: "USD", symbol: "$",   label: "US Dollar" },
  { code: "EUR", symbol: "€",   label: "Euro" },
  { code: "GBP", symbol: "£",   label: "British Pound" },
  { code: "INR", symbol: "₹",   label: "Indian Rupee" },
  { code: "AED", symbol: "د.إ", label: "UAE Dirham" },
  { code: "AUD", symbol: "A$",  label: "Australian Dollar" },
  { code: "CAD", symbol: "C$",  label: "Canadian Dollar" },
  { code: "SGD", symbol: "S$",  label: "Singapore Dollar" },
  { code: "JPY", symbol: "¥",   label: "Japanese Yen" },
  { code: "SAR", symbol: "﷼",   label: "Saudi Riyal" },
];

export const getCurrencySymbol = (code: string) =>
  CURRENCIES.find((c) => c.code === code)?.symbol ?? code;

export const INIT_FORM = {
  name: "",
  description: "",
  category: "General",
  cptCode: "",
  duration: 30,
  slotDuration: 30,
  price: 0,
  currency: "",
  tax: 0,
  isActive: true,
  availableForAppointment: false,
  showInAiReception: false,
  isPrepaid: false,
  prepaidDepositType: "full" as "full" | "deposit",
  prepaidDepositAmount: 0,
  assignedEmployeeIds: [] as (number | string)[],
  locationIds: [] as string[],
  maxSeats: 1,
  customFields: {} as Record<string, any>,
};

// ─── Default seed data ────────────────────────────────────────────────────────

const DEFAULT_SERVICES: Service[] = [
  { id: 1, name: "Initial Consultation",  description: "Comprehensive first-time patient consultation and assessment", category: "Consultation", cptCode: "99204", duration: 60, slotDuration: 60, price: 150, currency: "USD", tax: 5, isActive: true,  availableForAppointment: true, isPrepaid: true, prepaidDepositType: "full", prepaidDepositAmount: 150, deliveryModes: ["inPerson", "video"], assignedEmployees: [1, 2], createdAt: "2024-04-13 14:30", activity: "Last updated Apr 13" },
  { id: 2, name: "Follow-up Visit",       description: "Regular follow-up appointment for existing patients",          category: "Consultation", cptCode: "99213", duration: 30, slotDuration: 30, price: 75,  currency: "USD", tax: 5, isActive: true,  availableForAppointment: true, deliveryModes: ["video"], assignedEmployees: [1, 2, 4], createdAt: "2024-04-12 11:15", activity: "Last updated Apr 12" },
  { id: 3, name: "Dental Cleaning",       description: "Professional teeth cleaning and oral hygiene maintenance",     category: "Dental",       cptCode: "D1110", duration: 45, slotDuration: 45, price: 120, currency: "USD", tax: 10, isActive: true,  availableForAppointment: true, deliveryModes: ["inPerson"], assignedEmployees: [5, 6], createdAt: "2024-04-10 09:45", activity: "Last updated Apr 10" },
  { id: 4, name: "X-Ray Imaging",         description: "Digital radiographic imaging for diagnostic purposes",         category: "Diagnostics",  cptCode: "70450", duration: 20, slotDuration: 20, price: 80,  currency: "USD", tax: 0, isActive: false, availableForAppointment: false, deliveryModes: ["inPerson"], assignedEmployees: [1], createdAt: "2024-04-08 16:20", activity: "Deactivated Apr 08" },
];

import { isDemoMantraActive, isFreshWorkspace } from "./onboardingWorkspace";

// ─── Store helpers ────────────────────────────────────────────────────────────

/**
 * Migration (read-time, idempotent): services saved before delivery modes existed get sensible defaults
 * so the appointment drawer can enforce "which session modes does this service offer".
 * The availability flag lives on `Service.deliveryModes` ("inPerson" | "video"), edited in the Service drawer.
 */
const DEFAULT_MODES_BY_NAME: Array<[RegExp, ServiceDeliveryMode[]]> = [
  [/follow[- ]?up/i, ["video"]],
  [/dental|x-?ray|physio|blood test|lab panel|imaging/i, ["inPerson"]],
];
export function migrateServiceModes(list: Service[]): Service[] {
  return list.map((s) => {
    if (s.deliveryModes && s.deliveryModes.length > 0) return s;
    const hit = DEFAULT_MODES_BY_NAME.find(([re]) => re.test(s.name || ""));
    return { ...s, deliveryModes: hit ? hit[1] : ["inPerson", "video"] };
  });
}

function loadServices(): Service[] {
  return migrateServiceModes(loadServicesRaw());
}

function loadServicesRaw(): Service[] {
  try {
    if (isDemoMantraActive()) {
      // Reads and writes use the same key (STORE_KEY). The old demo key is only a seed for workspaces that have not saved yet.
      for (const key of [STORE_KEY, "ma_services_demo"]) {
        const demoRaw = localStorage.getItem(key);
        if (!demoRaw) continue;
        try {
          const parsed = JSON.parse(demoRaw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        } catch {}
      }
      return DEFAULT_SERVICES;
    }

    if (isFreshWorkspace()) {
      const activeOrgId = localStorage.getItem("mantra_active_org_id_v1");
      const raw =
        (activeOrgId && localStorage.getItem(`ma_services_${activeOrgId}`)) ||
        localStorage.getItem("ma_services_store_signup") ||
        localStorage.getItem(STORE_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        } catch {}
      }
      return [];
    }

    const raw = localStorage.getItem(STORE_KEY);
    if (raw !== null && raw !== undefined) {
      const parsed = JSON.parse(raw) as Service[];
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) return [];
        return parsed;
      }
    }
  } catch { /* ignore */ }
  return DEFAULT_SERVICES;
}

function saveServices(services: Service[]) {
  localStorage.setItem(STORE_KEY, JSON.stringify(services));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export { loadServices, saveServices as saveStoredServices };
export function getStoredServices(): Service[] {
  return loadServices();
}

export function addService(data: Omit<Service, "id">): Service {
  const services = loadServices();
  const newId = services.length > 0 ? Math.max(...services.map((s) => s.id)) + 1 : 1;
  const newService: Service = { id: newId, ...data };
  saveServices([...services, newService]);
  return newService;
}

export function updateService(id: number, data: Partial<Omit<Service, "id">>): void {
  const services = loadServices();
  saveServices(services.map((s) => (s.id === id ? { ...s, ...data } : s)));
}

export function deleteService(id: number): void {
  const services = loadServices();
  saveServices(services.filter((s) => s.id !== id));
}

export function toggleServiceActive(id: number): void {
  const services = loadServices();
  saveServices(services.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s)));
}

/** Subscribe to store changes; returns an unsubscribe function. */
export function onServicesChanged(cb: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, cb);
  return () => window.removeEventListener(CHANGE_EVENT, cb);
}

// ─── Per-client product assignments ──────────────────────────────────────────

function loadClientProducts(): Record<string, number[]> {
  try {
    const raw = localStorage.getItem(CLIENT_PRODUCTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

function saveClientProducts(map: Record<string, number[]>) {
  localStorage.setItem(CLIENT_PRODUCTS_KEY, JSON.stringify(map));
}

export function getClientProductIds(clientId: string): number[] {
  return loadClientProducts()[clientId] ?? [];
}

export function assignProductToClient(clientId: string, serviceId: number): void {
  const map = loadClientProducts();
  const existing = map[clientId] ?? [];
  if (!existing.includes(serviceId)) {
    map[clientId] = [...existing, serviceId];
    saveClientProducts(map);
  }
}

export function unassignProductFromClient(clientId: string, serviceId: number): void {
  const map = loadClientProducts();
  map[clientId] = (map[clientId] ?? []).filter((id) => id !== serviceId);
  saveClientProducts(map);
}

export function getClientProducts(clientId: string): Service[] {
  const ids = getClientProductIds(clientId);
  const all = loadServices();
  return all.filter((s) => ids.includes(s.id));
}


// ─── RCM sample services ─────────────────────────────────────────────────────

/** Sample billing data for the RCM story. Codes stay sample data until a biller has checked them. */
export const RCM_SAMPLE_SERVICES: Array<Pick<Service, "name" | "codeSystem" | "cptCode" | "defaultModifiers" | "billTo" | "price">> = [
  { name: "Initial Consultation", codeSystem: "CPT", cptCode: "99204", billTo: "medical", price: 150 },
  { name: "OCT Macula", codeSystem: "CPT", cptCode: "92134", billTo: "medical", price: 85 },
  { name: "Refraction", codeSystem: "CPT", cptCode: "92015", billTo: "vision", price: 40 },
  { name: "Eyeglass Frame", codeSystem: "HCPCS", cptCode: "V2020", billTo: "vision", price: 140 },
  { name: "Bifocal Lens (per lens)", codeSystem: "HCPCS", cptCode: "V2203", defaultModifiers: ["RT", "LT"], billTo: "vision", price: 60 },
  { name: "Anti-reflective Coating (per lens)", codeSystem: "HCPCS", cptCode: "V2750", defaultModifiers: ["RT", "LT"], billTo: "patient", price: 45 },
  { name: "Lubricant Eye Drops", codeSystem: "None", cptCode: "", billTo: "patient", price: 18 },
  { name: "AREDS2 Supplement", codeSystem: "None", cptCode: "", billTo: "patient", price: 32 },
];

/** Adds the sample services that are missing (matched by name). Services that exist are never changed. Returns how many were added. */
export function ensureRcmSampleServices(): number {
  try {
    if (isFreshWorkspace()) return 0;
    const list = loadServices();
    const have = new Set(list.map((s) => s.name.trim().toLowerCase()));
    const add = RCM_SAMPLE_SERVICES.filter((x) => !have.has(x.name.toLowerCase()));
    if (add.length === 0) return 0;
    let nextId = list.length > 0 ? Math.max(...list.map((s) => s.id)) + 1 : 1;
    const created: Service[] = add.map((x) => ({
      id: nextId++,
      name: x.name,
      description: "",
      category: "Billing",
      cptCode: x.cptCode,
      codeSystem: x.codeSystem,
      defaultModifiers: x.defaultModifiers,
      billTo: x.billTo,
      duration: 15,
      slotDuration: 15,
      price: x.price,
      currency: "USD",
      tax: 0,
      isActive: true,
      availableForAppointment: false,
      createdAt: new Date().toISOString(),
    }));
    saveServices([...list, ...created]);
    return created.length;
  } catch { return 0; }
}
