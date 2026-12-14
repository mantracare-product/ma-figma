/** Browser calls to the avatar routes. No API keys on this side. */

export async function fetchSimliToken(avatarId: string): Promise<string> {
  const response = await fetch('/api/simli-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ avatarId }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Token request failed (HTTP ${response.status})`);
  const data = (await response.json()) as { session_token?: string };
  if (!data.session_token) throw new Error('Token response was empty');
  return data.session_token;
}

/** PCM16 16 kHz mono for `text`, or null when server speech is unavailable. */
export async function fetchSpeechPcm(
  text: string,
  avatarId: string,
  signal: AbortSignal
): Promise<Uint8Array | null> {
  try {
    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, avatarId }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
    });
    if (!response.ok) return null;
    // A static host can answer unknown routes with index.html and HTTP 200.
    if (!response.headers.get('content-type')?.startsWith('application/octet-stream')) return null;
    const audio = new Uint8Array(await response.arrayBuffer());
    const wholeSamples = audio.length - (audio.length % 2);
    return wholeSamples > 0 ? audio.subarray(0, wholeSamples) : null;
  } catch {
    return null;
  }
}
