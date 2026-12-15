/**
 * Lifecycle of one Simli live-avatar session, independent of React.
 *
 * Owns the token request, the client, retry-once-then-fallback, the stall
 * watchdog (the SDK reports no event for a dropped media connection) and the
 * bookkeeping that tells the caller when a spoken reply has finished.
 */

import { SIMLI_MAX_SESSION_SECONDS } from '../../../config/avatars';

export type SessionStatus = 'idle' | 'loading' | 'live' | 'fallback';
export type SpeechResult = 'done' | 'cancelled' | 'unavailable';

/** The part of SimliClient this class uses. */
export interface SimliClientLike {
  on(event: 'start' | 'stop' | 'speaking' | 'silent', callback: () => void): void;
  on(event: 'error' | 'startup_error' | 'warning', callback: (detail: string) => void): void;
  start(): Promise<void>;
  stop(): Promise<void> | void;
  sendAudioData(data: Uint8Array): void;
  ClearBuffer(): void;
}

export interface SimliSessionEvents {
  onStatus?: (status: SessionStatus) => void;
  onReady?: () => void;
  onError?: (message: string) => void;
  onStop?: () => void;
}

export interface SimliSessionDeps {
  fetchToken: (avatarId: string) => Promise<string>;
  createClient: (token: string) => Promise<SimliClientLike>;
  /** Releases anything `createClient` allocated, after the client has stopped. */
  disposeClient?: (client: SimliClientLike) => void;
  /** Playback position of the incoming video, used to spot a frozen stream. */
  mediaTime: () => number;
  isHidden: () => boolean;
}

/** PCM16, 16 kHz, mono. */
export const PCM_BYTES_PER_MS = 32;
export const AUDIO_CHUNK_BYTES = 6000;
const CONNECT_TIMEOUT_MS = 20_000;
const STALL_MS = 8000;
const WATCHDOG_MS = 2000;
const MAX_RETRIES = 1;

interface PendingSpeech {
  durationMs: number;
  startedAt: number | null;
  timer: ReturnType<typeof setTimeout>;
  resolve: (result: SpeechResult) => void;
}

export class SimliSession {
  private status: SessionStatus = 'idle';
  private client: SimliClientLike | null = null;
  /** Bumped on every teardown so late callbacks from old attempts are ignored. */
  private generation = 0;
  private retries = 0;
  private avatarId: string | null = null;
  private liveSince = 0;
  private watchdog: ReturnType<typeof setInterval> | null = null;
  private pending: PendingSpeech | null = null;
  private readyWaiters = new Set<(ready: boolean) => void>();

  constructor(private deps: SimliSessionDeps, private events: SimliSessionEvents = {}) {}

  getStatus(): SessionStatus {
    return this.status;
  }

  isActive(): boolean {
    return this.status === 'loading' || this.status === 'live';
  }

  /** Starts a session. A second call for the same avatar while one is running does nothing. */
  start(avatarId: string): void {
    if (this.isActive() && this.avatarId === avatarId) return;
    this.teardown();
    this.avatarId = avatarId;
    this.retries = 0;
    void this.connect();
  }

  stop(): void {
    const wasActive = this.isActive();
    this.teardown();
    this.setStatus('idle');
    this.settleReady(false);
    if (wasActive) this.events.onStop?.();
  }

  /** Resolves once a loading session is live, or false if it is not going to be. */
  whenReady(timeoutMs: number): Promise<boolean> {
    if (this.status === 'live') return Promise.resolve(true);
    if (this.status !== 'loading') return Promise.resolve(false);
    return new Promise((resolve) => {
      const waiter = (ready: boolean) => {
        clearTimeout(timer);
        this.readyWaiters.delete(waiter);
        resolve(ready);
      };
      const timer = setTimeout(() => waiter(false), timeoutMs);
      this.readyWaiters.add(waiter);
    });
  }

  sendAudio(pcm16: Uint8Array): boolean {
    if (this.status !== 'live' || !this.client) return false;
    try {
      for (let offset = 0; offset < pcm16.length; offset += AUDIO_CHUNK_BYTES) {
        this.client.sendAudioData(pcm16.subarray(offset, offset + AUDIO_CHUNK_BYTES));
      }
      return true;
    } catch {
      this.fail(this.generation, 'Connection lost while sending audio');
      return false;
    }
  }

  /** Sends one reply and resolves when the avatar has finished saying it. */
  speak(pcm16: Uint8Array): Promise<SpeechResult> {
    this.settleSpeech('cancelled');
    if (!this.sendAudio(pcm16)) return Promise.resolve('unavailable');
    const durationMs = pcm16.length / PCM_BYTES_PER_MS;
    return new Promise((resolve) => {
      this.pending = {
        durationMs,
        startedAt: null,
        // Allow for Simli's start-up latency in case no "speaking" event arrives.
        timer: setTimeout(() => this.settleSpeech('done'), durationMs + 1500),
        resolve,
      };
    });
  }

  clearBuffer(): void {
    this.settleSpeech('cancelled');
    if (this.status !== 'live') return;
    try {
      this.client?.ClearBuffer();
    } catch {
      // The socket is already gone; the watchdog will deal with it.
    }
  }

  private async connect(): Promise<void> {
    const generation = this.generation;
    const avatarId = this.avatarId;
    if (!avatarId) return;
    this.setStatus('loading');

    let timeout: ReturnType<typeof setTimeout> | undefined;
    let client: SimliClientLike | null = null;
    try {
      const token = await this.deps.fetchToken(avatarId);
      if (generation !== this.generation) return;

      client = await this.deps.createClient(token);
      if (generation !== this.generation) return this.release(client);
      this.client = client;
      this.bind(client, generation);

      await Promise.race([
        client.start(),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Timed out connecting')), CONNECT_TIMEOUT_MS);
        }),
      ]);
      if (generation !== this.generation) return this.release(client);
      this.goLive(generation);
    } catch (error) {
      // A superseded attempt may still hold a socket the SDK reopened while retrying.
      if (generation !== this.generation) {
        if (client) this.release(client);
        return;
      }
      this.fail(generation, error instanceof Error ? error.message : String(error));
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  private bind(client: SimliClientLike, generation: number): void {
    const current = () => generation === this.generation;
    client.on('start', () => current() && this.goLive(generation));
    client.on('stop', () => current() && this.stop());
    client.on('error', (detail) => current() && this.fail(generation, detail));
    // Notices that do not end the session, such as a refused background id.
    client.on('warning', (detail) => console.warn('[Simli] Warning:', detail));
    client.on('startup_error', () => {
      // The SDK retries these itself; our connect timeout bounds it.
    });
    client.on('speaking', () => {
      const speech = this.pending;
      if (!current() || !speech || speech.startedAt !== null) return;
      speech.startedAt = Date.now();
      clearTimeout(speech.timer);
      speech.timer = setTimeout(() => this.settleSpeech('done'), speech.durationMs + 250);
    });
    client.on('silent', () => {
      const speech = this.pending;
      if (!current() || !speech || speech.startedAt === null) return;
      // Ignore gaps between sentences: only the end of the clip counts.
      if (Date.now() - speech.startedAt >= speech.durationMs * 0.8) this.settleSpeech('done');
    });
  }

  private goLive(generation: number): void {
    if (generation !== this.generation || this.status === 'live') return;
    this.liveSince = Date.now();
    this.setStatus('live');
    this.startWatchdog(generation);
    this.settleReady(true);
    this.events.onReady?.();
  }

  private startWatchdog(generation: number): void {
    let lastTime = this.deps.mediaTime();
    let lastProgress = Date.now();
    this.watchdog = setInterval(() => {
      const time = this.deps.mediaTime();
      // Background tabs throttle playback, which is not a dropped connection.
      if (this.deps.isHidden() || time !== lastTime) {
        lastTime = time;
        lastProgress = Date.now();
        return;
      }
      if (Date.now() - lastProgress < STALL_MS) return;
      // Simli ending a session at its length limit is expected: do not reconnect.
      if (Date.now() - this.liveSince >= (SIMLI_MAX_SESSION_SECONDS - 15) * 1000) this.stop();
      else this.fail(generation, 'Video stream stalled');
    }, WATCHDOG_MS);
  }

  private fail(generation: number, message: string): void {
    if (generation !== this.generation) return;
    this.teardown();
    if (this.retries < MAX_RETRIES) {
      this.retries += 1;
      void this.connect();
      return;
    }
    this.setStatus('fallback');
    this.settleReady(false);
    this.events.onError?.(message);
  }

  private teardown(): void {
    this.generation += 1;
    if (this.watchdog) clearInterval(this.watchdog);
    this.watchdog = null;
    // Lets the caller carry on; the reply is still on screen as a caption.
    this.settleSpeech('done');
    const client = this.client;
    this.client = null;
    if (client) this.release(client);
  }

  private release(client: SimliClientLike): void {
    Promise.resolve()
      .then(() => client.stop())
      .catch(() => {})
      .finally(() => this.deps.disposeClient?.(client));
  }

  private settleSpeech(result: SpeechResult): void {
    const speech = this.pending;
    if (!speech) return;
    this.pending = null;
    clearTimeout(speech.timer);
    speech.resolve(result);
  }

  private settleReady(ready: boolean): void {
    [...this.readyWaiters].forEach((waiter) => waiter(ready));
  }

  private setStatus(status: SessionStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.events.onStatus?.(status);
  }
}
