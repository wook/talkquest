import { expect, test } from '@playwright/test';

test('기기 이전 코드: device A makes a code, device B redeems it, A falls back to a new guest', async ({ browser }) => {
  const a = await browser.newContext();
  const b = await browser.newContext();
  const pa = await a.newPage();
  const pb = await b.newPage();
  await pa.goto('/games/license/settings');
  await pa.getByTestId('make-code').click();
  const code = (await pa.getByTestId('transfer-code').textContent())!.trim();
  expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const tokenA = await pa.evaluate(() => localStorage.getItem('bureung.guestToken'));

  await pb.goto('/games/license/settings');
  await pb.getByRole('textbox', { name: '다른 기기에서 만든 코드' }).fill(code);
  pb.once('dialog', (d) => d.accept());
  await pb.getByTestId('redeem-code').click();
  await expect(pb.getByRole('status')).toContainText('기록을 이 기기로 옮겼어요');
  await expect.poll(() => pb.evaluate(() => localStorage.getItem('bureung.guestToken'))).not.toBe(tokenA);

  await pa.goto('/games/license/');
  await expect(pa.getByText('새 게스트로 시작했어요')).toBeVisible();
  await a.close();
  await b.close();
});
