/**
 * Live avatar: session lifecycle, server routes and chroma keying.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';

const generateToken = vi.hoisted(() => vi.fn(async () => ({ session_token: 'tok' })));
vi.mock('simli-client', () => ({ generateSimliSessionToken: generateToken }));

import { handleSimliToken, handleTts, speechLanguage, wavData } from '../../../server/avatarApi';
import { keyPixel, isKeyColor } from '../lib/simli/chromaKey';
import { SimliSession, AUDIO_CHUNK_BYTES, type SimliClientLike } from '../lib/simli/simliSession';
import { DEFAULT_CHROMA_KEY, SELECTABLE_AVATARS, findAvatar } from '../../config/avatars';

function fakeClient() {
  const handlers: Record<string, ((detail?: string) => void)[]> = {};
  const client = {
    sent: [] as number[],
    on: (event: string, callback: (detail?: string) => void) => {
      (handlers[event] ??= []).push(callback);
    },
    start: vi.fn(async () => {}),
    stop: vi.fn(async () => {}),
    sendAudioData: (data: Uint8Array) => {
      client.sent.push(data.length);
    },
    ClearBuffer: vi.fn(),
    emit: (event: string, detail?: string) => handlers[event]?.forEach((cb) => cb(detail)),
  };
  return client;
}

function makeSession(overrides: { fail?: boolean } = {}) {
  const clients: ReturnType<typeof fakeClient>[] = [];
  let time = 0;
  let frozen = false;
  const fetchToken = vi.fn(async () => {
    if (overrides.fail) throw new Error('token');
    return 'tok';
  });
  const events = { onError: vi.fn(), onStop: vi.fn(), onReady: vi.fn() };
  const session = new SimliSession(
    {
      fetchToken,
      createClient: async () => {
        const client = fakeClient();
        clients.push(client);
        return client as unknown as SimliClientLike;
      },
      mediaTime: () => (frozen ? time : ++time),
      isHidden: () => false,
    },
    events
  );
  return { session, clients, fetchToken, events, freeze: () => (frozen = true) };
}

describe('SimliSession', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('opens only one session for repeated starts', async () => {
    const { session, clients } = makeSession();
    session.start('default');
    session.start('default');
    await vi.advanceTimersByTimeAsync(0);
    expect(clients).toHaveLength(1);
    expect(session.getStatus()).toBe('live');
  });

  it('switching avatar stops the old session and fetches a new token', async () => {
    const { session, clients, fetchToken } = makeSession();
    session.start('default');
    await vi.advanceTimersByTimeAsync(0);
    session.start('other');
    await vi.advanceTimersByTimeAsync(0);
    expect(clients[0].stop).toHaveBeenCalled();
    expect(fetchToken).toHaveBeenLastCalledWith('other');
    expect(clients).toHaveLength(2);
  });

  it('retries once, then falls back', async () => {
    const { session, fetchToken, events } = makeSession({ fail: true });
    session.start('default');
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchToken).toHaveBeenCalledTimes(2);
    expect(session.getStatus()).toBe('fallback');
    expect(events.onError).toHaveBeenCalledOnce();
  });

  it('reconnects with a new token when the stream stalls', async () => {
    const { session, clients, fetchToken, freeze } = makeSession();
    session.start('default');
    await vi.advanceTimersByTimeAsync(0);
    freeze();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchToken).toHaveBeenCalledTimes(2);
    expect(clients[0].stop).toHaveBeenCalled();
  });

  it('ends cleanly, without reconnecting, when the server closes the session', async () => {
    const { session, clients, fetchToken, events } = makeSession();
    session.start('default');
    await vi.advanceTimersByTimeAsync(0);
    clients[0].emit('stop');
    expect(session.getStatus()).toBe('idle');
    expect(events.onStop).toHaveBeenCalledOnce();
    expect(fetchToken).toHaveBeenCalledOnce();
  });

  it('sends audio in chunks and reports completion or cancellation', async () => {
    const { session, clients } = makeSession();
    session.start('default');
    await vi.advanceTimersByTimeAsync(0);

    const first = session.speak(new Uint8Array(AUDIO_CHUNK_BYTES * 2 + 100));
    expect(clients[0].sent).toEqual([AUDIO_CHUNK_BYTES, AUDIO_CHUNK_BYTES, 100]);
    session.clearBuffer();
    await expect(first).resolves.toBe('cancelled');
    expect(clients[0].ClearBuffer).toHaveBeenCalled();

    const second = session.speak(new Uint8Array(32_000));
    clients[0].emit('speaking');
    await vi.advanceTimersByTimeAsync(1300);
    await expect(second).resolves.toBe('done');
  });

  it('reports audio as unavailable when no session is live', async () => {
    const { session } = makeSession();
    await expect(session.speak(new Uint8Array(10))).resolves.toBe('unavailable');
  });
});

let ip = 0;
async function call(
  handler: typeof handleSimliToken,
  body: unknown,
  headers: Record<string, string> = {},
  from = `10.0.0.${++ip}`
) {
  const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), {
    method: 'POST',
    headers: { host: 'kiosk.test', origin: 'https://kiosk.test', 'x-forwarded-for': from, ...headers },
  }) as unknown as IncomingMessage;
  let payload = '';
  const res = {
    statusCode: 0,
    setHeader: () => {},
    end: (data: string) => {
      payload = String(data);
    },
  };
  await handler(req, res as unknown as ServerResponse);
  return { status: res.statusCode, payload };
}

/** A WAV file, optionally with an extra chunk ahead of the samples. */
function wav(samples: number[], extraChunk = false): Buffer {
  const chunk = (id: string, body: number[]) => {
    const head = Buffer.alloc(8);
    head.write(id);
    head.writeUInt32LE(body.length, 4);
    return Buffer.concat([head, Buffer.from(body), Buffer.alloc(body.length % 2)]);
  };
  const chunks = [chunk('fmt ', new Array(16).fill(0)), ...(extraChunk ? [chunk('LIST', [1, 2, 3])] : []), chunk('data', samples)];
  return Buffer.concat([chunk('RIFF', []).subarray(0, 8), Buffer.from('WAVE'), ...chunks]);
}

describe('avatar API routes', () => {
  beforeEach(() => {
    generateToken.mockClear();
    vi.stubEnv('SIMLI_API_KEY', 'server-only-key');
    vi.stubEnv('SIMLI_BACKGROUND_ID', 'bg-id');
    vi.stubEnv('GOOGLE_TTS_API_KEY', '');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('issues a token for an allowlisted avatar, using the face id from config', async () => {
    const result = await call(handleSimliToken, { avatarId: 'default' });
    expect(result).toEqual({ status: 200, payload: '{"session_token":"tok"}' });
    expect(generateToken).toHaveBeenCalledWith({
      apiKey: 'server-only-key',
      config: {
        faceId: findAvatar('default')!.faceId,
        maxSessionLength: 600,
        maxIdleTime: 120,
        streaming_width: 768,
        streaming_height: 768,
        avatar_position_x: 0.5,
        avatar_position_y: 1,
        background_id: 'bg-id',
      },
    });
  });

  it('rejects unknown ids, raw face ids and placeholders', async () => {
    for (const avatarId of ['nope', findAvatar('default')!.faceId, 'placeholder-1', undefined]) {
      expect((await call(handleSimliToken, { avatarId })).status).toBe(400);
    }
    expect(generateToken).not.toHaveBeenCalled();
    expect(SELECTABLE_AVATARS.map((a) => a.id)).not.toContain('placeholder-1');
  });

  it('refuses other origins', async () => {
    const result = await call(handleSimliToken, { avatarId: 'default' }, { origin: 'https://evil.test' });
    expect(result.status).toBe(403);
  });

  it('rate limits one caller', async () => {
    let status = 0;
    for (let i = 0; i < 11; i++) {
      status = (await call(handleSimliToken, { avatarId: 'default' }, {}, '10.9.9.9')).status;
    }
    expect(status).toBe(429);
  });

  it('answers 503 when speech is not configured, so the browser voice is used', async () => {
    const result = await call(handleTts, { avatarId: 'default', text: 'Hello' });
    expect(result.status).toBe(503);
  });

  it('calls Google with the key in a header and returns headerless PCM', async () => {
    vi.stubEnv('GOOGLE_TTS_API_KEY', 'tts-key');
    const upstream = vi.fn(async () => Response.json({ audioContent: wav([1, 2, 3, 4]).toString('base64') }));
    vi.stubGlobal('fetch', upstream);
    const result = await call(handleTts, { avatarId: 'default', text: 'नमस्ते' });
    vi.unstubAllGlobals();

    expect(result).toEqual({ status: 200, payload: '\u0001\u0002\u0003\u0004' });
    const [url, init] = upstream.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain('tts-key');
    expect(init.headers).toMatchObject({ 'x-goog-api-key': 'tts-key' });
    expect(JSON.parse(String(init.body))).toEqual({
      input: { text: 'नमस्ते' },
      voice: { languageCode: 'hi-IN', name: 'hi-IN-Neural2-A' },
      audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: 16000, speakingRate: 1 },
    });
  });

  it('finds the data chunk wherever it is', () => {
    expect(wavData(wav([9, 9], true))).toEqual(Buffer.from([9, 9]));
    expect(wavData(Buffer.from('not a wav file'))).toBeNull();
  });

  it('rejects text over 600 characters', async () => {
    const result = await call(handleTts, { avatarId: 'default', text: 'a'.repeat(601) });
    expect(result.status).toBe(400);
  });

  it('chooses the voice language from the script being spoken', () => {
    expect(speechLanguage('Language changed to English.')).toBe('en');
    expect(speechLanguage('नमस्ते')).toBe('hi');
  });
});

describe('chroma key', () => {
  it('is only applied when both corners are the key colour', () => {
    const green = [0, 153, 62, 255];
    const office = [200, 190, 180, 255];
    expect(isKeyColor(new Uint8ClampedArray([...green, ...green]), DEFAULT_CHROMA_KEY)).toBe(true);
    expect(isKeyColor(new Uint8ClampedArray([...green, ...office]), DEFAULT_CHROMA_KEY)).toBe(false);
  });

  it('removes the key colour, keeps the subject and suppresses green spill', () => {
    // The background as sent, and as it comes back out of the video stream.
    expect(keyPixel([0, 177 / 255, 64 / 255], DEFAULT_CHROMA_KEY)[3]).toBe(0);
    expect(keyPixel([0, 153 / 255, 62 / 255], DEFAULT_CHROMA_KEY)[3]).toBe(0);
    // Whites and greys sit closest to this green and must stay solid.
    for (const v of [0, 0.5, 1]) expect(keyPixel([v, v, v], DEFAULT_CHROMA_KEY)[3]).toBe(1);
    expect(keyPixel([0.8, 0.6, 0.5], DEFAULT_CHROMA_KEY)).toEqual([0.8, 0.6, 0.5, 1]);
    const [r, g, b] = keyPixel([0.3, 0.75, 0.3], DEFAULT_CHROMA_KEY);
    expect(g).toBeLessThan(0.75);
    expect([r, b]).toEqual([0.3, 0.3]);
  });
});
