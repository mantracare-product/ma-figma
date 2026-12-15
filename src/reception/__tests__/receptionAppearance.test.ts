import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_APPEARANCE, contrast, kioskLook, MIN_CONTRAST, normalizeAppearance, resolveAppearance, sniffImageType,
  THEME_IDS, THEMES, validateAppearance, type KioskAppearance,
} from '../../config/receptionAppearance';
import { BACKGROUNDS, findBackground } from '../../config/receptionBackgrounds';
import { loadAppearance } from '../lib/appearance/useKioskAppearance';
import { checkImageFile, toneOfPixels } from '../lib/appearance/backgroundImages';
import { portraitAvatar, stageSize } from '../avatar/components/KioskStage';

const ok = { avatarId: 'default', themeId: 'glass', backgroundId: 'marble-wall', accent: '#8ab4ff' };

describe('appearance validation', () => {
  it('rejects unknown or missing avatars, themes, backgrounds and colours', () => {
    for (const bad of [
      null,
      { themeId: 'glass' },
      { ...ok, avatarId: 'clinic-default' },
      { ...ok, themeId: 'executive' },
      { ...ok, accent: 'red' },
      { ...ok, backgroundId: undefined },
      { ...ok, backgroundId: 'https://evil.test/x.png' },
      { ...ok, backgroundId: 'kiosk-image:abc' },
      { ...ok, blur: '4' },
    ]) {
      expect(validateAppearance(bad).ok, JSON.stringify(bad)).toBe(false);
    }
  });

  it('clamps numbers and drops unknown fields', () => {
    expect(validateAppearance({ ...ok, extra: 1, blur: 99, dim: 5 })).toEqual({
      ok: true,
      value: { ...ok, blur: 20, dim: 0.7 },
    });
  });
});

describe('saved data', () => {
  it('falls back to the built-in default', () => {
    expect(normalizeAppearance(undefined)).toEqual(BUILT_IN_APPEARANCE);
    expect(normalizeAppearance({ avatarId: null })).toEqual(BUILT_IN_APPEARANCE);
  });

  it('keeps theme, background and accent separately', () => {
    const saved = { avatarId: 'tina', themeId: 'warm-care', backgroundId: 'marble-wall', accent: '#be185d' };
    expect(normalizeAppearance(saved)).toEqual(saved);
  });

  it('migrates removed themes, gradients, solid colours and old field names', () => {
    for (const themeId of ['light-minimal', 'executive', 'custom']) {
      expect(normalizeAppearance({ themeId, background: { type: 'gradient', gradientId: 'aurora' } })).toEqual(BUILT_IN_APPEARANCE);
    }
    expect(normalizeAppearance({ themeId: 'warm-care', background: { type: 'solid', color: '#ffffff' } }).backgroundId)
      .toBe(THEMES['warm-care'].backgroundId);
    expect(normalizeAppearance({ themeId: 'glass', accentColor: '#BE185D', background: { type: 'image', imageUrl: 'kiosk-image:a', dim: 0.2 } }))
      .toEqual({ avatarId: 'default', themeId: 'glass', backgroundId: 'kiosk-image:a', backgroundTone: 'mid', dim: 0.2, accent: '#be185d' });
  });

  it('gives each terminal only its own settings', () => {
    const config = {
      defaultAppearance: { themeId: 'warm-care' },
      terminals: [{ id: 'a', appearance: ok }, { id: 'b' }],
    };
    expect(resolveAppearance(config, 'a').themeId).toBe('glass');
    expect(resolveAppearance(config, 'b')).toEqual(BUILT_IN_APPEARANCE);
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
  it('has four themes, each with a default wall from the library', () => {
    expect(THEME_IDS).toEqual(['clinical-blue', 'glass', 'dark-elegant', 'warm-care']);
    for (const id of THEME_IDS) expect(findBackground(THEMES[id].backgroundId), id).toBeDefined();
  });

  it('reaches WCAG AA on every theme, picture and dim, for panels and the caption', () => {
    const pictures = [
      ...BACKGROUNDS.map((b) => ({ backgroundId: b.id })),
      ...(['light', 'mid', 'dark'] as const).map((backgroundTone) => ({ backgroundId: 'kiosk-image:x', backgroundTone })),
    ];
    for (const themeId of THEME_IDS) {
      for (const picture of pictures) {
        for (const dim of [0, 0.7]) {
          const appearance: KioskAppearance = { avatarId: 'default', themeId, accent: '#2b6cf6', ...picture, dim };
          const { check } = kioskLook(appearance);
          for (const panel of check.panels) {
            expect(contrast(check.text, panel), `${themeId} ${JSON.stringify(picture)}`).toBeGreaterThanOrEqual(MIN_CONTRAST - 0.05);
          }
        }
      }
    }
  });

  it('keeps accent buttons readable', () => {
    for (const accent of ['#000000', '#ffffff', '#777777', '#d4b04a', '#2b6cf6', '#1f8f86']) {
      const { vars } = kioskLook({ ...BUILT_IN_APPEARANCE, accent });
      const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
      expect(contrast(rgb(vars['--rx-on-accent']), rgb(accent))).toBeGreaterThanOrEqual(4.3);
    }
  });
});

describe('kiosk stage', () => {
  it('scales 1280x720 to a landscape screen and grows in the spare direction', () => {
    expect(stageSize(1920, 1080)).toMatchObject({ scale: 1.5, width: 1280, height: 720 });
    expect(stageSize(1280, 800)).toMatchObject({ scale: 1, width: 1280, height: 800 });
    expect(stageSize(1600, 720)).toMatchObject({ scale: 1, width: 1600, height: 720 });
  });

  it('keeps a portrait stage 768 wide and inside the screen', () => {
    for (const [w, h] of [[768, 858], [768, 1024], [820, 1180], [834, 1112], [768, 800], [600, 1100]]) {
      const stage = stageSize(w, h);
      expect(stage.width).toBe(768);
      expect(stage.height).toBeGreaterThanOrEqual(850);
      expect(stage.height).toBeLessThanOrEqual(1180);
      expect(stage.left).toBeGreaterThanOrEqual(-0.001);
      expect(stage.top + stage.height * stage.scale).toBeCloseTo(h);
      expect(stage.width * stage.scale).toBeLessThanOrEqual(w + 0.001);
    }
    expect(stageSize(768, 858)).toMatchObject({ scale: 1, height: 858, left: 0 });
  });

  it('keeps the avatar clear of the home buttons', () => {
    for (const height of [850, 1024, 1180]) {
      expect(height - portraitAvatar(height).homeBox * 0.9).toBeGreaterThanOrEqual(267.9);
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
    expect(toneOfPixels(new Uint8ClampedArray([140, 150, 160, 255]))).toBe('mid');
    expect(toneOfPixels(new Uint8ClampedArray([20, 30, 60, 255]))).toBe('dark');
  });
});
