import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_APPEARANCE, contrast, kioskLook, MIN_CONTRAST, normalizeAppearance, resolveAppearance, sniffImageType,
  THEME_IDS, THEMES, validateAppearance, type KioskAppearance,
} from '../../config/receptionAppearance';
import { BACKGROUNDS, findBackground } from '../../config/receptionBackgrounds';
import { loadAppearance } from '../lib/appearance/useKioskAppearance';
import { checkImageFile, toneOfPixels } from '../lib/appearance/backgroundImages';

const ok = { avatarId: 'default', themeId: 'glass' };

describe('appearance validation', () => {
  it('rejects unknown avatars, themes, backgrounds and colours', () => {
    for (const bad of [
      null,
      { themeId: 'glass' },
      { ...ok, avatarId: 'clinic-default' },
      { ...ok, themeId: 'custom' },
      { ...ok, accentColor: 'red' },
      { ...ok, backgroundId: 'nope' },
      { ...ok, backgroundId: 'https://evil.test/x.png' },
      { ...ok, backgroundId: 'kiosk-image:abc' },
      { ...ok, blur: '4' },
      { ...ok, glass: { blur: 4 } },
    ]) {
      expect(validateAppearance(bad).ok, JSON.stringify(bad)).toBe(false);
    }
  });

  it('clamps numbers and drops unknown fields', () => {
    expect(validateAppearance({ ...ok, extra: 1, backgroundId: 'marble-wall', blur: 99, dim: 5, glass: { blur: -3, opacity: 2 } })).toEqual({
      ok: true,
      value: { ...ok, backgroundId: 'marble-wall', blur: 20, dim: 0.7, glass: { blur: 0, opacity: 0.9 } },
    });
  });
});

describe('saved data', () => {
  it('falls back to the built-in default field by field', () => {
    expect(normalizeAppearance(undefined)).toEqual(BUILT_IN_APPEARANCE);
    expect(normalizeAppearance({ avatarId: null })).toEqual(BUILT_IN_APPEARANCE);
    expect(normalizeAppearance({ avatarId: 'clinic-default', themeId: 'warm-care' })).toEqual({ avatarId: 'default', themeId: 'warm-care' });
    expect(normalizeAppearance({ avatarId: 'tina' })).toEqual({ avatarId: 'tina', themeId: 'clinical-blue' });
  });

  it('reads the old format', () => {
    expect(normalizeAppearance({ themeId: 'custom', background: { type: 'gradient', gradientId: 'aurora' } })).toEqual(BUILT_IN_APPEARANCE);
    expect(normalizeAppearance({ themeId: 'glass', background: { type: 'image', imageUrl: 'kiosk-image:a', blur: 0, dim: 0.2 } })).toEqual({
      avatarId: 'default', themeId: 'glass', backgroundId: 'kiosk-image:a', backgroundTone: 'dark', blur: 0, dim: 0.2,
    });
  });

  it('gives each terminal only its own settings', () => {
    const config = {
      defaultAppearance: { themeId: 'warm-care' },
      terminals: [{ id: 'a', appearance: { avatarId: 'tina', themeId: 'glass' } }, { id: 'b' }],
    };
    expect(resolveAppearance(config, 'a').themeId).toBe('glass');
    expect(resolveAppearance(config, 'b')).toEqual(BUILT_IN_APPEARANCE);
    expect(resolveAppearance({}, null)).toEqual(BUILT_IN_APPEARANCE);
  });

  it('keeps the last good appearance for when settings cannot be read', () => {
    const map = new Map<string, string>();
    const storage = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
    loadAppearance({ terminals: [{ id: 'a', appearance: ok }] } as never, 'org', 'a', storage);
    expect(loadAppearance(null, 'org', 'a', storage).themeId).toBe('glass');
    expect(loadAppearance(null, 'org', 'never-seen', storage)).toEqual(BUILT_IN_APPEARANCE);
  });
});

describe('themes and readability', () => {
  it('leaves the default look untouched', () => {
    expect(kioskLook(BUILT_IN_APPEARANCE)).toMatchObject({ styled: false, vars: {}, backdrop: null, accent: false });
  });

  it('points every theme at a picture in the library', () => {
    for (const id of THEME_IDS.filter((t) => t !== 'clinical-blue')) expect(findBackground(THEMES[id].backgroundId), id).toBeDefined();
  });

  it('reaches WCAG AA for text on every theme, picture, dim and opacity', () => {
    const pictures = [
      ...BACKGROUNDS.map((b) => ({ backgroundId: b.id })),
      { backgroundId: 'kiosk-image:x', backgroundTone: 'light' as const },
      { backgroundId: 'kiosk-image:x', backgroundTone: 'dark' as const },
      {},
    ];
    for (const themeId of THEME_IDS) {
      for (const picture of pictures) {
        for (const dim of [0, 0.7]) {
          for (const opacity of [0.05, 0.9]) {
            const appearance: KioskAppearance = { avatarId: 'default', themeId, ...picture, dim, glass: { blur: 10, opacity } };
            const { check } = kioskLook(appearance);
            for (const panel of check.panels) {
              expect(contrast(check.text, panel), `${themeId} ${JSON.stringify(picture)}`).toBeGreaterThanOrEqual(MIN_CONTRAST - 0.05);
            }
          }
        }
      }
    }
  });

  it('keeps accent buttons readable', () => {
    for (const color of ['#000000', '#ffffff', '#777777', '#d4af37', '#1456f0']) {
      const { vars } = kioskLook({ ...BUILT_IN_APPEARANCE, accentColor: color });
      const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
      expect(contrast(rgb(vars['--rx-on-accent']), rgb(color))).toBeGreaterThanOrEqual(4.3);
    }
  });
});

describe('background uploads', () => {
  it('goes by the bytes, not the file name, and limits the size', async () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0]))).toBe('jpeg');
    expect(await checkImageFile(new Blob(['<svg/>'], { type: 'image/png' }))).toMatch(/JPG, PNG or WEBP/);
    expect(await checkImageFile(new Blob([new Uint8Array(3 * 1024 * 1024 + 1)]))).toMatch(/3 MB/);
  });

  it('works out the tone of a picture', () => {
    expect(toneOfPixels(new Uint8ClampedArray([250, 250, 250, 255]))).toBe('light');
    expect(toneOfPixels(new Uint8ClampedArray([20, 30, 60, 255]))).toBe('dark');
  });
});
