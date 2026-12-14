import { describe, expect, it, vi } from 'vitest';
import { PcmPlayer } from '../lib/pcmPlayer';

function fakeContext(state: AudioContextState = 'running') {
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended?: () => void }[] = [];
  const channel = new Float32Array(2);
  const context = {
    state,
    destination: {},
    resume: vi.fn(async () => {}),
    createBuffer: () => ({ getChannelData: () => channel }),
    createBufferSource: () => {
      const source = { start: vi.fn(), stop: vi.fn(), connect: vi.fn() };
      sources.push(source);
      return source;
    },
  };
  return { player: new PcmPlayer(() => context as unknown as AudioContext), sources, channel };
}

describe('PcmPlayer', () => {
  it('converts little-endian PCM16 and resolves when playback ends', async () => {
    const { player, sources, channel } = fakeContext();
    const played = player.play(new Uint8Array([0x00, 0x40, 0x00, 0xc0]));
    expect([...channel]).toEqual([0.5, -0.5]);
    sources[0].onended?.();
    await expect(played).resolves.toBe('done');
  });

  it('stops the current clip for a newer one', async () => {
    const { player, sources } = fakeContext();
    const first = player.play(new Uint8Array(4));
    void player.play(new Uint8Array(4));
    await expect(first).resolves.toBe('cancelled');
    expect(sources[0].stop).toHaveBeenCalled();
  });

  it('reports audio the browser will not play', async () => {
    const { player } = fakeContext('suspended');
    await expect(player.play(new Uint8Array(4))).resolves.toBe('unavailable');
  });
});
