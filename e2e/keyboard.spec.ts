import { expect, test } from '@playwright/test';

test('PC keyboard: number keys choose, Enter goes on', async ({ page }) => {
  await page.goto('/games/license/play/zone/intersection');
  await expect(page.locator('.question[data-step="1"]')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('2');
  await expect(page.locator('.question .choice').nth(1)).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('.question[data-step="2"]')).toBeVisible();
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('feedback')).toBeVisible();
});
