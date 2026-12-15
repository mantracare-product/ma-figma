/**
 * Plays server speech (PCM16, 16 kHz, mono) when no live avatar is there to say
 * it. While a Simli session is live, Simli's own audio is the only voice.
 */

import type { SpeechResult } from './simli/simliSession';

const SAMPLE_RATE = 16000;
/** Without a user gesture `resume()` stays pending rather than failing. */
const RESUME_TIMEOUT_MS = 300;

export class PcmPlayer {
  private context: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private settle: ((result: SpeechResult) => void) | null = null;
  /** Bumped by every stop, so a clip still waiting to start is dropped. */
  private generation = 0;

  constructor(private createContext: () => AudioContext = () => new AudioContext()) {}

  /** Call from a click or touch so the browser lets later replies play. */
  unlock(): void {
    try {
      this.context ??= this.createContext();
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    } catch {
      // No Web Audio: play() reports 'unavailable'.
    }
  }

  async play(pcm16: Uint8Array): Promise<SpeechResult> {
    this.stop();
    const generation = this.generation;
    this.unlock();
    const context = this.context;
    if (!context || pcm16.length < 2) return 'unavailable';
    if (context.state !== 'running') {
      await Promise.race([
        context.resume().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, RESUME_TIMEOUT_MS)),
      ]);
      if (generation !== this.generation) return 'cancelled';
      if ((context.state as AudioContextState) !== 'running') return 'unavailable';
    }

    const samples = new DataView(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength);
    const buffer = context.createBuffer(1, Math.floor(pcm16.byteLength / 2), SAMPLE_RATE);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = samples.getInt16(i * 2, true) / 32768;

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    this.source = source;
    return new Promise((resolve) => {
      this.settle = resolve;
      source.onended = () => {
        if (this.source !== source) return;
        this.source = null;
        this.settle = null;
        resolve('done');
      };
      source.start();
    });
  }

  stop(): void {
    this.generation += 1;
    const { source, settle } = this;
    this.source = null;
    this.settle = null;
    source?.stop();
    settle?.('cancelled');
  }
}
