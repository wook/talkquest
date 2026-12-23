import { expect, test, type Page } from '@playwright/test';
import { answerCurrent } from './helpers';

const RGB = { red: 'rgb(180, 35, 24)', yellow: 'rgb(122, 46, 14)', green: 'rgb(6, 118, 71)' } as const;
const DOT = { red: 'rgb(217, 45, 32)', yellow: 'rgb(253, 176, 34)', green: 'rgb(18, 183, 106)' } as const;

/** Moves through the 신호 구역 until the conditions show the given vehicle signal text. */
async function findScene(page: Page, text: string) {
  for (let i = 0; i < 12; i++) {
    await expect(page.locator('.roadview-canvas[data-status=ready]')).toBeVisible({ timeout: 15_000 });
    if ((await page.getByTestId('conditions').textContent())?.includes(text)) return true;
    await answerCurrent(page);
    const next = page.getByTestId('next');
    if (!(await next.isVisible().catch(() => false))) return false;
    await next.click();
  }
  return false;
}

test('red vehicle signal is a red chip with its words, and the canvas lights the red lamp', async ({ page }) => {
  await page.goto('/games/license/play/zone/signal');
  expect(await findScene(page, '전방 차량 신호: 적색 ● (정지)')).toBe(true);
  const line = page.getByTestId('conditions').locator('li', { hasText: '전방 차량 신호' });
  const chip = line.locator('.sig');
  await expect(chip).toHaveClass(/sig-red/);
  await expect(chip).toHaveAttribute('data-tone', 'red');
  await expect(chip).toHaveText('적색 ● (정지)'); // words stay: colour is not the only cue
  await expect(chip).toHaveCSS('color', RGB.red);
  await expect(chip.locator('.sig-dot')).toHaveCSS('color', DOT.red);
  await expect(line).toHaveText('전방 차량 신호: 적색 ● (정지)');
  await expect(page.locator('.roadview-canvas')).toHaveAttribute('data-lit', /^main:red(\s|$)/);
});

test('every signal chip in a scene matches its tone colour (green / yellow too)', async ({ page }) => {
  await page.goto('/games/license/play/zone/signal');
  const seen = new Set<string>();
  for (let i = 0; i < 12 && seen.size < 3; i++) {
    await expect(page.locator('.roadview-canvas[data-status=ready]')).toBeVisible({ timeout: 15_000 });
    for (const chip of await page.getByTestId('conditions').locator('.sig').all()) {
      const tone = (await chip.getAttribute('data-tone')) as keyof typeof RGB;
      await expect(chip).toHaveCSS('color', RGB[tone]);
      expect((await chip.textContent())?.trim().length).toBeGreaterThan(1);
      seen.add(tone);
    }
    await answerCurrent(page);
    const next = page.getByTestId('next');
    if (!(await next.isVisible().catch(() => false))) break;
    await next.click();
  }
  expect(seen.size).toBeGreaterThanOrEqual(2);
});

test('reduced motion keeps signal words and chips', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/games/license/play/zone/signal');
  await expect(page.locator('.app.reduced-motion')).toHaveCount(1);
  await expect(page.locator('.roadview-canvas[data-status=ready]')).toBeVisible({ timeout: 15_000 });
  const chip = page.getByTestId('conditions').locator('li', { hasText: '전방 차량 신호' }).locator('.sig');
  await expect(chip).toHaveText(/(적색|황색|녹색)/);
});
