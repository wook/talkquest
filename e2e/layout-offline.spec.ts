import { expect, test } from '@playwright/test';
import { noStt, stubTts, toM01Checkpoint } from './helpers';

for (const width of [360, 390, 768, 1440]) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubTts(page);
    await noStt(page);
    for (const path of ['/#/', '/#/town', '/#/skills', '/#/collection', '/#/settings']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(over, path).toBeLessThanOrEqual(0);
    }
    await toM01Checkpoint(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    // touch targets
    const small = await page.$$eval('.btn', (els) => els.filter((e) => (e as HTMLElement).offsetParent && (e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44)).length);
    expect(small).toBe(0);
  });
}

test('offline after first visit: app shell and saved records load from the service worker cache', async ({ page, context }) => {
  await stubTts(page);
  await noStt(page);
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // now controlled by the SW
  await expect(page.getByText('새 동네에 오신 걸 환영해요')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('새 동네에 오신 걸 환영해요')).toBeVisible();
  await page.goto('/#/mission/M01');
  await expect(page.getByRole('button', { name: '시작하기' })).toBeVisible();
  await context.setOffline(false);
});

test.describe('desktop keyboard', () => {
  test.use({ isMobile: false, hasTouch: false, viewport: { width: 1440, height: 900 } });
test('keyboard: skip link and focusable controls', async ({ page }) => {
  await stubTts(page);
  await noStt(page);
  await page.goto('/');
  await page.getByText('새 동네에 오신 걸 환영해요').waitFor();
  const skip = page.getByRole('button', { name: '본문으로 건너뛰기' });
  await skip.focus();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'SpeakQuest 홈' })).toBeFocused();
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  expect(page.url()).not.toContain('#main');
});
});
