import { describe, expect, it } from 'vitest';
import {
  contrast, GRADIENTS, kioskLook, MIN_CONTRAST, resolveAppearance, THEME_IDS, validateAppearance,
  type KioskAppearance, type KioskBackground,
} from '../../config/receptionAppearance';
import { loadAppearance } from '../lib/appearance/useKioskAppearance';
import { checkImageFile, sniffImageType } from '../lib/appearance/backgroundImages';

describe('appearance validation', () => {
  const ok = { themeId: 'glass' };

  it('rejects unknown themes, avatars, colours, gradients and image urls', () => {
    for (const bad of [
      null,
      { themeId: 'neon' },
      { ...ok, avatarId: 'nope' },
      { ...ok, avatarId: 'placeholder-1' },
      { ...ok, accentColor: 'red' },
      { ...ok, background: { type: 'solid', color: '#fff' } },
      { ...ok, background: { type: 'gradient', gradientId: 'nope' } },
      { ...ok, background: { type: 'image', imageUrl: 'https://evil.test/x.png' } },
      { ...ok, glass: { blur: '4', opacity: 1 } },
    ]) {
      expect(validateAppearance(bad).ok, JSON.stringify(bad)).toBe(false);
    }
  });

  it('clamps numbers and drops unknown fields', () => {
    const result = validateAppearance({
      themeId: 'glass',
      extra: 1,
      background: { type: 'image', imageUrl: 'kiosk-image:abc', blur: 99, dim: 5 },
      glass: { blur: -3, opacity: 2 },
    });
    expect(result).toEqual({
      ok: true,
      value: {
        themeId: 'glass',
        background: { type: 'image', imageUrl: 'kiosk-image:abc', blur: 20, dim: 0.7 },
        glass: { blur: 0, opacity: 0.9 },
      },
    });
  });
});

describe('appearance inheritance', () => {
  const config = {
    defaultAppearance: { themeId: 'warm-care', avatarId: 'default' },
    terminals: [{ id: 'a', appearance: { themeId: 'glass' } }, { id: 'b' }, { id: 'c', appearance: { themeId: 'x' } }],
  };

  it('uses the terminal, then the clinic default, then nothing', () => {
    expect(resolveAppearance(config, 'a')).toEqual({ themeId: 'glass', avatarId: 'default' });
    expect(resolveAppearance(config, 'b')?.themeId).toBe('warm-care');
    expect(resolveAppearance(config, 'c')?.themeId).toBe('warm-care');
    expect(resolveAppearance({}, 'a')).toBeNull();
  });

  it('keeps the last good appearance for when settings cannot be read', () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    };
    loadAppearance(config as never, 'org', 'a', storage);
    expect(loadAppearance(null, 'org', 'a', storage)?.themeId).toBe('glass');
    loadAppearance({}, 'org', 'a', storage);
    expect(loadAppearance(null, 'org', 'a', storage)).toBeNull();
  });
});

describe('kiosk readability', () => {
  const backgrounds: (KioskBackground | undefined)[] = [
    undefined,
    ...GRADIENTS.map((g) => ({ type: 'gradient' as const, gradientId: g.id })),
    ...['#ffffff', '#000000', '#777777', '#ffff00', '#00b140'].map((color) => ({ type: 'solid' as const, color })),
    { type: 'image', imageUrl: 'kiosk-image:x', dim: 0, blur: 0 },
    { type: 'image', imageUrl: 'kiosk-image:x', dim: 0.7, blur: 20 },
  ];

  it('reaches WCAG AA on every theme and background, on the page and on panels', () => {
    for (const themeId of THEME_IDS) {
      for (const background of backgrounds) {
        for (const opacity of [0.05, 0.9]) {
          const appearance: KioskAppearance = { themeId, background, glass: { blur: 10, opacity } };
          const { check, backdrop } = kioskLook(appearance);
          if (!backdrop) continue;
          for (const surface of [...check.surfaces, ...check.panels]) {
            expect(contrast(check.text, surface), `${themeId} ${JSON.stringify(background)}`)
              .toBeGreaterThanOrEqual(MIN_CONTRAST - 0.05);
          }
        }
      }
    }
  });

  it('keeps accent buttons readable', () => {
    for (const color of ['#000000', '#ffffff', '#777777', '#d4af37', '#1456f0']) {
      const { vars } = kioskLook({ themeId: 'custom', accentColor: color });
      const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
      expect(contrast(rgb(vars['--rx-on-accent']), rgb(color))).toBeGreaterThanOrEqual(4.3);
    }
  });

  it('changes nothing for the current look', () => {
    for (const appearance of [null, { themeId: 'clinical-blue' as const }]) {
      expect(kioskLook(appearance)).toMatchObject({ vars: {}, backdrop: null, accent: false });
    }
  });
});

describe('background uploads', () => {
  it('goes by the bytes, not the file name, and limits the size', async () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0]))).toBe('jpeg');
    expect(await checkImageFile(new Blob(['<svg/>'], { type: 'image/png' }))).toMatch(/JPG, PNG or WEBP/);
    expect(await checkImageFile(new Blob([new Uint8Array(3 * 1024 * 1024 + 1)]))).toMatch(/3 MB/);
  });
});
