/**
 * Insurer directory: who to send claim documents to. Contact details only.
 * No usernames or passwords are stored here, by design.
 */
export interface InsurerEntry {
  id: string; // matches INDIA_PAYERS ids where possible
  name: string;
  preauthEmail: string;
  claimsEmail: string;
  hardCopyRequired: boolean; // gates the Courier card
  notes?: string;
  /** The insurer's own preauth form, uploaded by the clinic (PDF). Shown as a template on that insurer's claims. */
  preauthForm?: { name: string; dataUrl: string };
}

export const INSURER_DIRECTORY_KEY = "mantra_insurer_directory_v1";
export const INSURER_DIRECTORY_EVENT = "mantra_insurer_directory_changed";

const SEED: InsurerEntry[] = [
  { id: "star-health", name: "Star Health", preauthEmail: "preauth@star.example.in", claimsEmail: "claims@star.example.in", hardCopyRequired: true },
  { id: "hdfc-ergo", name: "HDFC ERGO", preauthEmail: "preauth@hdfcergo.example.in", claimsEmail: "claims@hdfcergo.example.in", hardCopyRequired: false },
  { id: "icici-lombard", name: "ICICI Lombard", preauthEmail: "preauth@icici.example.in", claimsEmail: "claims@icici.example.in", hardCopyRequired: false },
  { id: "niva-bupa", name: "Niva Bupa", preauthEmail: "preauth@niva.example.in", claimsEmail: "claims@niva.example.in", hardCopyRequired: true },
  { id: "care-health", name: "Care Health", preauthEmail: "preauth@care.example.in", claimsEmail: "claims@care.example.in", hardCopyRequired: true },
];

export function getInsurerDirectory(): InsurerEntry[] {
  try {
    const raw = localStorage.getItem(INSURER_DIRECTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : SEED;
  } catch {
    return SEED;
  }
}

/** Only contact details and the uploaded form are kept, whatever was passed in. */
export function saveInsurerEntry(e: InsurerEntry): InsurerEntry[] {
  const clean: InsurerEntry = {
    id: e.id, name: e.name, preauthEmail: e.preauthEmail || "", claimsEmail: e.claimsEmail || "",
    hardCopyRequired: !!e.hardCopyRequired, notes: e.notes, preauthForm: e.preauthForm,
  };
  const list = getInsurerDirectory();
  const i = list.findIndex((x) => x.id === clean.id);
  const next = i >= 0 ? list.map((x, k) => (k === i ? clean : x)) : [...list, clean];
  localStorage.setItem(INSURER_DIRECTORY_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(INSURER_DIRECTORY_EVENT));
  return next;
}

export function deleteInsurerEntry(id: string): void {
  localStorage.setItem(INSURER_DIRECTORY_KEY, JSON.stringify(getInsurerDirectory().filter((x) => x.id !== id)));
  window.dispatchEvent(new Event(INSURER_DIRECTORY_EVENT));
}

export const findInsurer = (payerId?: string, name?: string) =>
  getInsurerDirectory().find((x) => x.id === payerId || (!!name && x.name.toLowerCase() === name.toLowerCase()));

/** "Send by:" line for the Insurance card. */
export function sendByLine(payerId?: string, name?: string): string {
  const e = findInsurer(payerId, name);
  if (!e) return "";
  const parts = [e.preauthEmail && `Email ${e.preauthEmail}`, e.hardCopyRequired && "Courier hard copy"].filter(Boolean);
  return parts.join(" · ");
}
