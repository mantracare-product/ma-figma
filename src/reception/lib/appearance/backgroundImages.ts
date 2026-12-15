/**
 * Uploaded kiosk backgrounds. The app has no file storage, so each picture is
 * shrunk to a screen-sized JPEG and kept in localStorage next to the reception
 * settings. Like the settings, it stays in this browser.
 */

import { MAX_UPLOAD_BYTES, sniffImageType, type KioskAppearance } from '../../../config/receptionAppearance';
import type { Tone } from '../../../config/receptionBackgrounds';

const PREFIX = 'ma_reception_bg';
const MAX_STORED_CHARS = 900_000;
const MAX_SIDE = 1920;

/** An error message for the admin, or null when the file is acceptable. */
export async function checkImageFile(file: Blob): Promise<string | null> {
  if (file.size > MAX_UPLOAD_BYTES) return 'The image is larger than 3 MB.';
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  return sniffImageType(head) ? null : 'Use a JPG, PNG or WEBP image.';
}

/** The server's check of the same file. Settings are local, so an unreachable route is tolerated. */
async function serverCheck(file: Blob): Promise<string | null> {
  try {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    const response = await fetch('/api/appearance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ upload: data }),
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 413) return 'The image is larger than 3 MB.';
    if (response.status !== 400) return null;
    return ((await response.json()) as { error?: string }).error ?? 'The image was rejected.';
  } catch {
    return null;
  }
}

/** How bright a picture is, which decides its scrim. */
export function toneOfPixels(rgba: Uint8ClampedArray): Tone {
  let sum = 0;
  for (let i = 0; i < rgba.length; i += 4) sum += 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
  const average = sum / (rgba.length / 4);
  return average > 175 ? 'light' : average > 90 ? 'mid' : 'dark';
}

const storageKey = (orgId: string, ref: string) => `${PREFIX}:${orgId}:${ref.replace('kiosk-image:', '')}`;

export interface StoredImage {
  ref: string;
  tone: Tone;
  /** False when the picture is far from 16:9 and will be cropped. */
  widescreen: boolean;
}

/** Validates, shrinks and stores a picture. Throws with a message for the admin. */
export async function storeBackgroundImage(orgId: string, file: File): Promise<StoredImage> {
  const problem = (await checkImageFile(file)) ?? (await serverCheck(file));
  if (problem) throw new Error(problem);

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That image could not be read.');
  });
  const widescreen = Math.abs(bitmap.width / bitmap.height - 16 / 9) < 0.25;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot process images.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const sample = document.createElement('canvas');
  sample.width = sample.height = 32;
  const sampleContext = sample.getContext('2d')!;
  sampleContext.drawImage(bitmap, 0, 0, 32, 32);
  const tone = toneOfPixels(sampleContext.getImageData(0, 0, 32, 32).data);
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
  return { ref, tone, widescreen };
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
  const used = new Set(
    saved
      .map((a) => a?.backgroundId)
      .filter((id): id is string => Boolean(id))
      .map((id) => storageKey(orgId, id))
  );
  const stale: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(`${PREFIX}:${orgId}:`) && !used.has(key)) stale.push(key);
  }
  stale.forEach((key) => localStorage.removeItem(key));
}
