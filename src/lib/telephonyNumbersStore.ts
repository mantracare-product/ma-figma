/**
 * telephonyNumbersStore.ts
 * Path: src/lib/telephonyNumbersStore.ts
 *
 * Persisted list of the workspace's Telephony numbers (Settings > Telephony).
 * Call agents read this to list the numbers available for a call direction.
 */

import { useEffect, useState } from "react";

export type TelephonyNumberDirection = "Inbound" | "Outbound" | "Both";

export interface TelephonyNumber {
  id: number;
  label?: string;
  phoneNumber: string;
  country: string;
  priority: number;
  countriesServed: string[];
  processes: string[];
  provider: string;
  costIncoming: number;
  costOutgoing: number;
  inboundOutbound: TelephonyNumberDirection;
  status: boolean;
  verified: boolean;
  isTest?: boolean;
}

export const TELEPHONY_NUMBERS_STORAGE_KEY = "mantra_telephony_numbers_v1";
export const TELEPHONY_NUMBERS_EVENT = "mantra_telephony_numbers_updated";

export const DEFAULT_TELEPHONY_NUMBERS: TelephonyNumber[] = [
  {
    id: 101,
    label: "Test Line 1",
    phoneNumber: "+1 (415) 555-0142",
    country: "United States",
    priority: 10,
    countriesServed: ["United States"],
    processes: ["Inbound Receptionist"],
    provider: "MantraAssist",
    costIncoming: 0,
    costOutgoing: 0,
    inboundOutbound: "Outbound",
    status: true,
    verified: true,
    isTest: true,
  },
  {
    id: 102,
    label: "Test Line 2",
    phoneNumber: "+91 22 5550 0143",
    country: "India",
    priority: 5,
    countriesServed: ["India"],
    processes: ["Follow-up Calls"],
    provider: "MantraAssist",
    costIncoming: 0,
    costOutgoing: 0,
    inboundOutbound: "Inbound",
    status: true,
    verified: true,
    isTest: true,
  },
];

export function getStoredTelephonyNumbers(): TelephonyNumber[] {
  try {
    const raw = localStorage.getItem(TELEPHONY_NUMBERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return DEFAULT_TELEPHONY_NUMBERS;
}

export function saveStoredTelephonyNumbers(numbers: TelephonyNumber[]) {
  try {
    localStorage.setItem(TELEPHONY_NUMBERS_STORAGE_KEY, JSON.stringify(numbers));
    window.dispatchEvent(new Event(TELEPHONY_NUMBERS_EVENT));
  } catch {}
}

/**
 * Numbers that can be used for a call direction. "Both" numbers serve either direction.
 */
export function fetchTelephonyNumbersForDirection(direction: "inbound" | "outbound"): string[] {
  const wanted: TelephonyNumberDirection = direction === "inbound" ? "Inbound" : "Outbound";
  return getStoredTelephonyNumbers()
    .filter((n) => n.inboundOutbound === wanted || n.inboundOutbound === "Both")
    .map((n) => n.phoneNumber);
}

export function useTelephonyNumbers() {
  const [numbers, setNumbers] = useState<TelephonyNumber[]>(getStoredTelephonyNumbers);
  useEffect(() => {
    const handler = () => setNumbers(getStoredTelephonyNumbers());
    window.addEventListener(TELEPHONY_NUMBERS_EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(TELEPHONY_NUMBERS_EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return numbers;
}
