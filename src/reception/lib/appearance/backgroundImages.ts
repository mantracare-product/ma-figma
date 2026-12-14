/**
 * Uploaded kiosk backgrounds. They are kept in localStorage next to the
 * reception settings (the app has no file storage), so each picture is shrunk to
 * a screen-sized JPEG first. Like the settings, they stay in this browser.
 */

import type { KioskAppearance } from '../../../config/receptionAppearance';

const PREFIX = 'ma_reception_bg';
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const MAX_STORED_CHARS = 900_000;
const MAX_SIDE = 1920;

/** The image type the bytes really are, whatever the file is called. */
export function sniffImageType(bytes: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  return null;
}

/** An error message for the admin, or null when the file is acceptable. */
export async function checkImageFile(file: Blob): Promise<string | null> {
  if (file.size > MAX_UPLOAD_BYTES) return 'The image is larger than 3 MB.';
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  return sniffImageType(head) ? null : 'Use a JPG, PNG or WEBP image.';
}

const storageKey = (orgId: string, ref: string) => `${PREFIX}:${orgId}:${ref.replace('kiosk-image:', '')}`;

/** Validates, shrinks and stores a picture. Throws with a message for the admin. */
export async function storeBackgroundImage(orgId: string, file: File): Promise<string> {
  const problem = await checkImageFile(file);
  if (problem) throw new Error(problem);

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That image could not be read.');
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot process images.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let data = '';
  for (const quality of [0.85, 0.7, 0.55, 0.4]) {
    data = canvas.toDataURL('image/jpeg', quality);
    if (data.length <= MAX_STORED_CHARS) break;
  }

  const ref = `kiosk-image:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  try {
    localStorage.setItem(storageKey(orgId, ref), data);
  } catch {
    throw new Error('Browser storage is full. Remove another background image and try again.');
  }
  return ref;
}

export function readBackgroundImage(orgId: string, ref: string): string | null {
  try {
    return localStorage.getItem(storageKey(orgId, ref));
  } catch {
    return null;
  }
}

/** Deletes pictures no saved appearance points to any more. */
export function pruneBackgroundImages(orgId: string, saved: readonly (KioskAppearance | undefined)[]): void {
  const used = new Set(saved.map((a) => a?.background?.imageUrl).filter(Boolean).map((ref) => storageKey(orgId, ref!)));
  const stale: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(`${PREFIX}:${orgId}:`) && !used.has(key)) stale.push(key);
  }
  stale.forEach((key) => localStorage.removeItem(key));
}
