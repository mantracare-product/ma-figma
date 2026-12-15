/**
 * Server side of the kiosk avatar: Simli session tokens and Google text-to-speech.
 *
 * Written against Node's IncomingMessage/ServerResponse so the Vercel functions
 * in /api and the Vite dev middleware run exactly the same code. API keys are
 * read here from process.env and never leave the server.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { generateSimliSessionToken } from 'simli-client';
import {
  DEFAULT_VOICES,
  SIMLI_MAX_IDLE_SECONDS,
  SIMLI_MAX_SESSION_SECONDS,
  SIMLI_VIDEO_SIZE,
  findAvatar,
} from '../src/config/avatars.js';
import { MAX_UPLOAD_BYTES, sniffImageType, validateAppearance } from '../src/config/receptionAppearance.js';

type ApiRequest = IncomingMessage & { body?: unknown };

const MAX_BODY_BYTES = 8 * 1024;
/** A background upload arrives as base64, a third larger than the file. */
const MAX_UPLOAD_BODY_BYTES = Math.ceil((MAX_UPLOAD_BYTES * 4) / 3) + 1024;
const MAX_TTS_CHARS = 600;
const TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const TTS_SAMPLE_RATE = 16000;
const RATE_WINDOW_MS = 60_000;

/** Per-instance, in-memory. It slows abuse down; it is not a global quota. */
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function isRateLimited(key: string, limit: number, now = Date.now()): boolean {
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) if (v.resetAt <= now) rateBuckets.delete(k);
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > limit;
}

function header(req: ApiRequest, name: string): string {
  const value = req.headers[name];
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

export function isAllowedOrigin(req: ApiRequest): boolean {
  const origin = header(req, 'origin');
  if (!origin) return false;
  const extra = (process.env.KIOSK_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (extra.includes(origin)) return true;
  try {
    const host = header(req, 'x-forwarded-host') || header(req, 'host');
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function readJson(req: ApiRequest, maxBytes: number): Promise<Record<string, unknown>> {
  let raw: unknown = req.body;
  if (raw === undefined) {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += (chunk as Buffer).length;
      if (size > maxBytes) throw new Error('Body too large');
      chunks.push(chunk as Buffer);
    }
    raw = Buffer.concat(chunks).toString('utf8');
  }
  const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!parsed || typeof parsed !== 'object') throw new Error('Expected a JSON object');
  return parsed as Record<string, unknown>;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

/** Shared gate: method, origin, rate limit and body parsing. */
async function accept(
  req: ApiRequest,
  res: ServerResponse,
  route: string,
  limit: number,
  maxBytes = MAX_BODY_BYTES
): Promise<Record<string, unknown> | null> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return null;
  }
  if (!isAllowedOrigin(req)) {
    sendJson(res, 403, { error: 'Origin not allowed' });
    return null;
  }
  const ip = header(req, 'x-forwarded-for').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  if (isRateLimited(`${route}:${ip}`, limit)) {
    res.setHeader('Retry-After', '60');
    sendJson(res, 429, { error: 'Too many requests' });
    return null;
  }
  try {
    return await readJson(req, maxBytes);
  } catch (error) {
    if (error instanceof Error && error.message === 'Body too large') sendJson(res, 413, { error: 'Request too large' });
    else sendJson(res, 400, { error: 'Invalid request body' });
    return null;
  }
}

export async function handleSimliToken(req: ApiRequest, res: ServerResponse): Promise<void> {
  const body = await accept(req, res, 'simli-token', 10);
  if (!body) return;

  const avatar = findAvatar(body.avatarId);
  if (!avatar) return sendJson(res, 400, { error: 'Unknown avatar' });

  const apiKey = process.env.SIMLI_API_KEY;
  if (!apiKey) return sendJson(res, 503, { error: 'Live avatar is not configured' });

  // Keyed faces are rendered on our green background so the browser can remove it.
  const backgroundId = avatar.keyed ? process.env.SIMLI_BACKGROUND_ID : undefined;

  try {
    const { session_token, warnings } = (await generateSimliSessionToken({
      apiKey,
      config: {
        faceId: avatar.faceId,
        maxSessionLength: SIMLI_MAX_SESSION_SECONDS,
        maxIdleTime: SIMLI_MAX_IDLE_SECONDS,
        // Square, so the 1:1 background is not cropped.
        streaming_width: SIMLI_VIDEO_SIZE,
        streaming_height: SIMLI_VIDEO_SIZE,
        // Trinity-2 framing: centred, standing on the bottom edge.
        avatar_position_x: 0.5,
        avatar_position_y: 1,
        ...(backgroundId ? { background_id: backgroundId } : {}),
      },
    })) as { session_token?: string; warnings?: string[] };
    // An unknown background id only warns; the avatar keeps its own background.
    if (warnings?.length) console.warn('[simli-token] Simli warnings:', warnings.join('; '));
    if (!session_token) throw new Error('No session token in response');
    sendJson(res, 200, { session_token });
  } catch (error) {
    // The upstream message can echo request details, so only log its shape.
    console.error('[simli-token] Simli rejected the request:', error instanceof Error ? error.name : typeof error);
    sendJson(res, 502, { error: 'Could not start the live avatar' });
  }
}

/** Pick the voice from the script actually being spoken, not the UI toggle. */
export function speechLanguage(text: string): 'en' | 'hi' {
  return /[ऀ-ॿ]/.test(text) ? 'hi' : 'en';
}

/**
 * Checks a kiosk appearance or a background upload before the settings page
 * stores it. Settings live in the browser, so this validates input; it cannot
 * protect what is stored, or prove which clinic an uploaded picture belongs to.
 */
export async function handleAppearance(req: ApiRequest, res: ServerResponse): Promise<void> {
  const body = await accept(req, res, 'appearance', 60, MAX_UPLOAD_BODY_BYTES);
  if (!body) return;
  if (body.upload !== undefined) {
    if (typeof body.upload !== 'string') return sendJson(res, 400, { error: 'upload must be base64 text' });
    const file = Buffer.from(body.upload, 'base64');
    if (file.length > MAX_UPLOAD_BYTES) return sendJson(res, 400, { error: 'The image is larger than 3 MB.' });
    if (!sniffImageType(file)) return sendJson(res, 400, { error: 'Use a JPG, PNG or WEBP image.' });
    return sendJson(res, 200, { ok: true });
  }
  const result = validateAppearance(body.appearance);
  if (result.ok === false) return sendJson(res, 400, { error: result.error });
  sendJson(res, 200, { appearance: result.value });
}

/** The samples of a RIFF/WAVE file, or null if it has no data chunk. */
export function wavData(wav: Buffer): Buffer | null {
  if (wav.length < 12 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
    return null;
  }
  // Chunks are an id, a length and a body padded to an even size.
  for (let offset = 12; offset + 8 <= wav.length; ) {
    const size = wav.readUInt32LE(offset + 4);
    if (wav.toString('ascii', offset, offset + 4) === 'data') {
      return wav.subarray(offset + 8, offset + 8 + size);
    }
    offset += 8 + size + (size % 2);
  }
  return null;
}

/** Returns raw PCM16, 16 kHz, mono: the format Simli consumes. */
export async function handleTts(req: ApiRequest, res: ServerResponse): Promise<void> {
  const body = await accept(req, res, 'tts', 60);
  if (!body) return;

  const avatar = findAvatar(body.avatarId);
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!avatar) return sendJson(res, 400, { error: 'Unknown avatar' });
  if (!text) return sendJson(res, 400, { error: 'Text is required' });
  if (text.length > MAX_TTS_CHARS) {
    return sendJson(res, 400, { error: `Text is longer than ${MAX_TTS_CHARS} characters` });
  }

  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) return sendJson(res, 503, { error: 'Speech is not configured' });

  const name = (avatar.voices ?? DEFAULT_VOICES)[speechLanguage(text)];

  try {
    const upstream = await fetch(TTS_URL, {
      method: 'POST',
      // A header, not ?key=, so the key never lands in URL logs.
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice: { languageCode: name.slice(0, 5), name },
        audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: TTS_SAMPLE_RATE, speakingRate: 1.0 },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      console.error(`[tts] Google TTS responded with HTTP ${upstream.status}`);
      return sendJson(res, 502, { error: 'Speech synthesis failed' });
    }
    const { audioContent } = (await upstream.json()) as { audioContent?: string };
    const audio = wavData(Buffer.from(audioContent ?? '', 'base64'));
    if (!audio?.length) throw new Error('No audio in response');
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(audio);
  } catch (error) {
    console.error('[tts] Request failed:', error instanceof Error ? error.name : typeof error);
    sendJson(res, 502, { error: 'Speech synthesis failed' });
  }
}
