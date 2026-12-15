/**
 * Kiosk layout: nothing clips, nothing overlaps, and in portrait no control sits
 * under the avatar. The paid avatar and speech services are stubbed out.
 */

import { expect, test, type Page } from '@playwright/test';

const VIEWPORTS = [
  [768, 858],
  [768, 1024],
  [820, 1180],
  [834, 1112],
  // Landscape, for regressions.
  [1920, 1080],
  [1366, 768],
] as const;

/** Problems with the current screen, as readable strings. */
const problems = (page: Page) =>
  page.evaluate(() => {
    type Box = { l: number; t: number; r: number; b: number; name: string };
    const box = (el: Element, name: string): Box => {
      const { left: l, top: t, right: r, bottom: b } = el.getBoundingClientRect();
      return { l, t, r, b, name };
    };
    const hits = (a: Box, b: Box) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && getComputedStyle(el).visibility !== 'hidden';
    };

    const controls = [...document.querySelectorAll('.kiosk-stage button, .kiosk-stage input')]
      .filter(shown)
      // Only what can be seen: items scrolled out of a list are not on screen.
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return at !== null && (el.contains(at) || at.closest('.rx-avatar') !== null);
      })
      .map((el) => box(el, (el.textContent || el.getAttribute('title') || 'button').trim().slice(0, 24)));

    // The figure inside the avatar's square frame: head, then body.
    const frame = document.querySelector('.rx-avatar')!.getBoundingClientRect();
    const part = (l: number, t: number, r: number, b: number, name: string): Box => ({
      l: frame.left + frame.width * l,
      t: frame.top + frame.height * t,
      r: frame.left + frame.width * r,
      b: frame.top + frame.height * b,
      name,
    });
    const figure = [part(0.31, 0.1, 0.72, 0.65, 'head'), part(0.09, 0.65, 0.97, 1, 'body')];
    // The footprint rules below are the portrait layout's.
    const portrait = innerHeight > innerWidth;
    const onTask = document.querySelector('.rx-task') !== null;

    const found: string[] = [];
    // Worst case for her bubble: more text than three lines.
    const long = 'Please enter your mobile phone number on the touch keypad so that I can look up your booking today. ';
    const text = document.querySelector('.rx-bubble-text');
    if (text && portrait) text.textContent = long + long;
    for (const [i, a] of controls.entries()) {
      if (a.l < -1 || a.t < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1) found.push(`clipped: ${a.name}`);
      for (const b of controls.slice(i + 1)) if (hits(a, b)) found.push(`overlap: ${a.name} / ${b.name}`);
      // On the home screen the rail is drawn over her shoulder by design.
      const rail = !onTask && a.r > innerWidth - 70;
      // Start is centred over her torso on purpose, as long as it clears her head.
      const start = !onTask && a.name === 'Start';
      for (const f of portrait ? figure : []) {
        if (rail || (start && f.name === 'body')) continue;
        if (hits(a, f)) found.push(`under the ${f.name}: ${a.name}`);
      }
    }
    for (const bubble of document.querySelectorAll('.rx-bubble, .rx-bubble-user')) {
      const b = box(bubble, 'bubble');
      for (const c of controls) if (hits(b, c)) found.push(`bubble over ${c.name}`);
      if (portrait && onTask && figure.some((f) => hits(b, f))) found.push('bubble over the avatar');
      if (b.b > innerHeight + 1 || b.r > innerWidth + 1) found.push('bubble is clipped');
      const oval = document.querySelector('.face-guide');
      if (oval && hits(b, box(oval, 'oval'))) found.push('bubble over the face oval');
    }
    const oval = document.querySelector('.face-guide');
    const camera = document.querySelector('.face-camera');
    if (oval && camera) {
      const o = box(oval, 'oval');
      const c = box(camera, 'camera');
      if (o.l < c.l || o.t < c.t || o.r > c.r || o.b > c.b) found.push('face oval is cropped');
      if (portrait && (hits(o, figure[0]) || hits(o, figure[1]))) found.push('avatar over the face oval');
    }
    return { found, controls: controls.length };
  });

const home = async (page: Page) => {
  await page.goto('/reception?org=demo&terminal=term_front_desk', { waitUntil: 'networkidle' });
  await expect(page.locator('.rx-home .rx-card').first()).toBeVisible({ timeout: 90_000 });
};

const open = async (page: Page, card: string) => {
  await page.locator('.rx-home .rx-card').filter({ hasText: card }).click();
  await expect(page.locator('.rx-task:not(.is-leaving)')).toBeVisible();
};

const settled = async (page: Page, name: string, least = 5) => {
  // Past the 600ms transition.
  await page.waitForTimeout(900);
  // The rail belongs to tasks: none at home, nine buttons once one is open.
  const onTask = (await page.locator('.rx-task').count()) > 0;
  // Gone for good: the visitor's bubble, typing dots and every Back to Home.
  await expect.soft(page.locator('.rx-bubble-user, .rx-dots'), `${name}: no user bubble or dots`).toHaveCount(0);
  await expect.soft(page.getByRole('button', { name: /back to home/i }), `${name}: no Back to Home`).toHaveCount(0);
  for (const keys of await page.locator('.rx-keys').all()) {
    expect.soft(await keys.evaluate((el) => getComputedStyle(el).columnGap), `${name}: keypad gap`).toBe('20px');
  }
  await expect.soft(page.locator('.rx-rail button'), `${name}: rail buttons`).toHaveCount(onTask ? 9 : 0);
  const { found, controls } = await problems(page);
  expect.soft(controls, `${name}: controls found`).toBeGreaterThan(least);
  expect.soft(found, name).toEqual([]);
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/{simli-token,tts}', (route) => route.fulfill({ status: 503, json: { error: 'stubbed' } }));
  await page.route('**/api/stt/transcribe', (route) => route.fulfill({ json: { text: '' } }));
});

for (const [width, height] of VIEWPORTS) {
  test(`kiosk ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });

    await home(page);
    await settled(page, 'home');
    // Before Start only Start fills the slot; there is no bubble.
    await expect(page.locator('.rx-start')).toBeVisible();
    await expect(page.locator('.rx-bubbles')).toHaveCount(0);

    await open(page, 'Appointment');
    await settled(page, 'face check-in');

    await page.locator('.rx-task button').filter({ hasText: 'Use phone number' }).click();
    await settled(page, 'phone check-in');

    for (const digit of '9876543210') {
      await page.locator('.rx-phone .grid-cols-3 button', { hasText: new RegExp(`^${digit}$`) }).click();
    }
    await page.locator('.rx-phone .dock-primary').click();
    await settled(page, 'security code');
    await expect(page.locator('.rx-otp .dock-primary')).toHaveText(/Verify/);
    await expect(page.locator('.rx-otp .dock-ghost')).toHaveText(/Change number/);
    await expect(page.locator('.rx-otp .rx-digit')).toHaveCount(4);

    for (const card of ['Billing', 'Feedback', 'Directions']) {
      await home(page);
      await open(page, card);
      await settled(page, card.toLowerCase());
    }

    // After Start, her bubble takes the slot Start leaves.
    await home(page);
    await page.locator('.rx-start').click();
    if (width < height) {
      await expect(page.locator('.rx-bubbles')).toBeVisible();
      await expect(page.locator('.rx-start')).toBeHidden();
    }
    // Start is gone: the four cards and the header are what is left.
    await settled(page, 'home after Start', 3);
  });
}
