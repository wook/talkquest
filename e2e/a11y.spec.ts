import { expect, test, type Page } from '@playwright/test';

/** guide §18: 주요 버튼 44px 이상, 글자 확대, 움직임 줄이기, 첫 전송량 */
const TARGETS =
  'button:visible, .btn:visible, .pill:visible, .choice:visible, nav a:visible, a.back:visible, .zone-link:visible, input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):visible, select:visible, summary:visible, label.toggle:visible';

async function smallTargets(page: Page) {
  return page.evaluate((sel) => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel.replace(/:visible/g, ''))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.height < 43.5 || r.width < 43.5) out.push(`${el.tagName.toLowerCase()}.${el.className} "${(el.textContent || '').trim().slice(0, 20)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  }, TARGETS);
}

for (const path of ['/games/license/', '/games/license/start', '/games/license/play/zone/signal', '/games/license/exam', '/games/license/settings', '/games/license/cards', '/games/license/cards/card-weather', '/games/license/progress']) {
  test(`44px touch targets: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(await smallTargets(page)).toEqual([]);
  });
}

test('200% text and the 큰 글자 setting keep a 360px screen free of horizontal scrolling', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bureung.settings', JSON.stringify({ largeText: true })));
  for (const path of ['/games/license/', '/games/license/play/zone/prep', '/games/license/exam', '/games/license/settings', '/games/license/cards/card-license']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await page.waitForTimeout(100);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, path).toBeLessThanOrEqual(1);
  }
});

test('prefers-reduced-motion turns on 움직임 줄이기 by default', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/games/license/');
  await expect(page.locator('.app.reduced-motion')).toHaveCount(1);
});

test('first load stays small and does not fetch Phaser until a road scene opens', async ({ page }) => {
  let bytes = 0;
  const urls: string[] = [];
  page.on('response', async (r) => {
    urls.push(new URL(r.url()).pathname);
    const len = Number(r.headers()['content-length'] || 0);
    bytes += len;
  });
  await page.goto('/games/license/');
  await page.waitForLoadState('networkidle');
  expect(bytes).toBeLessThan(8 * 1024 * 1024);
  expect(urls.some((u) => /\/assets\/phaser-/.test(u))).toBe(false);
  await page.goto('/games/license/play/zone/signal');
  await expect(page.locator('.roadview-canvas[data-status=ready]')).toBeVisible({ timeout: 15_000 });
  expect(urls.some((u) => /\/assets\/phaser-/.test(u))).toBe(true);
});
