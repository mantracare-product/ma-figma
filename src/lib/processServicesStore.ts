import { getStoredServices, type Service } from "./servicesStore";

const STORAGE_KEY = "mantra_process_services_v1";
export const PROCESS_SERVICES_CHANGED_EVENT = "mantra_process_services_changed";

interface ProcessServiceEntry {
  serviceIds: string[];
  clientId?: string;
}

function readMap(): Record<string, ProcessServiceEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, ProcessServiceEntry>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(PROCESS_SERVICES_CHANGED_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function getLinkedServiceIdsForProcess(recordId: string): string[] {
  if (!recordId) return [];
  return readMap()[String(recordId)]?.serviceIds || [];
}

export function setLinkedServicesForProcess(
  recordId: string,
  serviceIds: (string | number)[],
  clientId?: string
): void {
  if (!recordId) return;
  const map = readMap();
  map[String(recordId)] = {
    serviceIds: Array.from(new Set(serviceIds.map(String))),
    clientId: clientId ? String(clientId) : map[String(recordId)]?.clientId,
  };
  writeMap(map);
}

export function getLinkedServicesForProcess(recordId: string): Service[] {
  const ids = new Set(getLinkedServiceIdsForProcess(recordId));
  if (ids.size === 0) return [];
  return getStoredServices().filter((s) => ids.has(String(s.id)));
}

export function getLinkedServicesForClientOrEncounters(
  clientId?: string,
  encounterIds?: string[]
): Service[] {
  const map = readMap();
  const collectedIds = new Set<string>();

  if (encounterIds && encounterIds.length > 0) {
    encounterIds.forEach((eid) => {
      (map[String(eid)]?.serviceIds || []).forEach((sid) => collectedIds.add(sid));
    });
  }

  if (clientId) {
    Object.values(map).forEach((entry) => {
      if (entry.clientId && String(entry.clientId) === String(clientId)) {
        (entry.serviceIds || []).forEach((sid) => collectedIds.add(sid));
      }
    });
  }

  if (collectedIds.size === 0) return [];
  return getStoredServices().filter((s) => collectedIds.has(String(s.id)));
}
