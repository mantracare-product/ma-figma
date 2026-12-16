export interface PaymentOptionItem {
  id: string;
  name: string;
  source: "System" | "Custom";
  active: boolean;
  createdAt?: string;
}

export const PAYMENT_SETTINGS_EVENT = "mantra_payment_settings_changed";
const METHODS_KEY = "mantra_payment_methods_v2";
const TYPES_KEY = "mantra_payment_types_v1";
const PROVIDERS_KEY = "mantra_insurance_providers_v1";

const DEFAULT_PROVIDERS: PaymentOptionItem[] = [
  { id: "ins-bcbs", name: "Blue Cross Blue Shield", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "ins-aetna", name: "Aetna", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "ins-star", name: "Star Health", source: "Custom", active: true, createdAt: "2026-01-01" },
  { id: "ins-icici", name: "ICICI Lombard", source: "Custom", active: true, createdAt: "2026-01-01" },
];

const DEFAULT_METHODS: PaymentOptionItem[] = [
  { id: "pm-deposit", name: "Deposit", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "pm-cash", name: "Cash", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "pm-card", name: "Card", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "pm-bank", name: "Bank Transfer", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "pm-phonepe", name: "Phonepe", source: "Custom", active: true, createdAt: "2026-01-01" },
  { id: "pm-credit", name: "Credit (Insurance/ EMI)", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "pm-razorpay", name: "Razorpay", source: "Custom", active: true, createdAt: "2026-01-01" },
];

const DEFAULT_TYPES: PaymentOptionItem[] = [
  { id: "pt-self-pay", name: "Self-Pay", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "pt-insurance", name: "Insurance", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "pt-write-off", name: "Write-Off", source: "System", active: true, createdAt: "2026-01-01" },
  { id: "pt-refund", name: "Refund", source: "System", active: true, createdAt: "2026-01-01" },
];

function notify() {
  try {
    window.dispatchEvent(new Event(PAYMENT_SETTINGS_EVENT));
  } catch {}
}

function readList(key: string, fallback: PaymentOptionItem[]): PaymentOptionItem[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeList(key: string, list: PaymentOptionItem[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}
  notify();
}

export function getPaymentMethods(): PaymentOptionItem[] {
  return readList(METHODS_KEY, DEFAULT_METHODS);
}

export function getActivePaymentMethods(): PaymentOptionItem[] {
  return getPaymentMethods().filter((m) => m.active);
}

export function addPaymentMethod(name: string): PaymentOptionItem[] {
  const trimmed = name.trim();
  if (!trimmed) return getPaymentMethods();
  const list = getPaymentMethods();
  if (list.some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) return list;
  const next: PaymentOptionItem[] = [
    ...list,
    {
      id: `pm-${Date.now()}`,
      name: trimmed,
      source: "Custom",
      active: true,
      createdAt: new Date().toISOString().split("T")[0],
    },
  ];
  writeList(METHODS_KEY, next);
  return next;
}

export function togglePaymentMethodActive(id: string): PaymentOptionItem[] {
  const next = getPaymentMethods().map((m) => (m.id === id ? { ...m, active: !m.active } : m));
  writeList(METHODS_KEY, next);
  return next;
}

export function deletePaymentMethod(id: string): PaymentOptionItem[] {
  const next = getPaymentMethods().filter((m) => m.id !== id || m.source === "System");
  writeList(METHODS_KEY, next);
  return next;
}

export function getPaymentTypes(): PaymentOptionItem[] {
  const list = readList(TYPES_KEY, DEFAULT_TYPES);
  if (!list.some((t) => t.name.toLowerCase() === "refund")) {
    return [
      ...list,
      { id: "pt-refund", name: "Refund", source: "System", active: true, createdAt: "2026-01-01" },
    ];
  }
  return list;
}

export function getActivePaymentTypes(): PaymentOptionItem[] {
  return getPaymentTypes().filter((t) => t.active);
}

export function addPaymentType(name: string): PaymentOptionItem[] {
  const trimmed = name.trim();
  if (!trimmed) return getPaymentTypes();
  const list = getPaymentTypes();
  if (list.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) return list;
  const next: PaymentOptionItem[] = [
    ...list,
    {
      id: `pt-${Date.now()}`,
      name: trimmed,
      source: "Custom",
      active: true,
      createdAt: new Date().toISOString().split("T")[0],
    },
  ];
  writeList(TYPES_KEY, next);
  return next;
}

export function togglePaymentTypeActive(id: string): PaymentOptionItem[] {
  const next = getPaymentTypes().map((t) => (t.id === id ? { ...t, active: !t.active } : t));
  writeList(TYPES_KEY, next);
  return next;
}

export function deletePaymentType(id: string): PaymentOptionItem[] {
  const next = getPaymentTypes().filter((t) => t.id !== id || t.source === "System");
  writeList(TYPES_KEY, next);
  return next;
}

export function getInsuranceProviders(): PaymentOptionItem[] {
  return readList(PROVIDERS_KEY, DEFAULT_PROVIDERS);
}

export function getActiveInsuranceProviders(): PaymentOptionItem[] {
  return getInsuranceProviders().filter((p) => p.active);
}

export function addInsuranceProvider(name: string): PaymentOptionItem[] {
  const trimmed = name.trim();
  if (!trimmed) return getInsuranceProviders();
  const list = getInsuranceProviders();
  if (list.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) return list;
  const next: PaymentOptionItem[] = [
    ...list,
    {
      id: `ins-${Date.now()}`,
      name: trimmed,
      source: "Custom",
      active: true,
      createdAt: new Date().toISOString().split("T")[0],
    },
  ];
  writeList(PROVIDERS_KEY, next);
  return next;
}

export function toggleInsuranceProviderActive(id: string): PaymentOptionItem[] {
  const next = getInsuranceProviders().map((p) => (p.id === id ? { ...p, active: !p.active } : p));
  writeList(PROVIDERS_KEY, next);
  return next;
}

export function deleteInsuranceProvider(id: string): PaymentOptionItem[] {
  const next = getInsuranceProviders().filter((p) => p.id !== id || p.source === "System");
  writeList(PROVIDERS_KEY, next);
  return next;
}
