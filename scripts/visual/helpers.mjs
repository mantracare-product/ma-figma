// Shared helpers for visual scripts.
// Dismisses the chain of first-run nurture popups (TaskNurturePopup) that would otherwise
// cover the page. Closing one can reveal the next, so loop until none are left.
export async function dismissPopups(page, { first = 2500 } = {}) {
  const closeBtn = page.locator('button[aria-label="Close"]').first();
  let timeout = first;
  for (let i = 0; i < 8; i++) {
    const shown = await closeBtn.waitFor({ state: "visible", timeout }).then(() => true, () => false);
    if (!shown) return i;
    await closeBtn.click({ timeout: 2000, force: true }).catch(() => {});
    await page.waitForTimeout(500);
    timeout = 1200;
  }
  return 8;
}
