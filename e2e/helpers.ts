import type { Page } from '@playwright/test';

/** Answers every step of the current question card by picking the first N choices. */
export async function answerCurrent(page: Page) {
  for (let s = 1; s <= 3; s++) {
    const q = page.locator(`.question[data-step="${s}"]`);
    await q.waitFor();
    const req = Number(await q.getAttribute('data-required'));
    for (let i = 0; i < req; i++) await q.locator('.choice').nth(i).click();
    const last = (await q.getAttribute('data-last')) === '1';
    await q.locator('.btn.primary').click();
    if (last) return;
  }
}
