import { expect, test } from '@playwright/test';

test('admin without ADMIN_TOKEN: API is a 404 and the page says it is off', async ({ page, request }) => {
  const r = await request.get('/api/license/v1/admin/overview', { headers: { authorization: 'Bearer some-long-guess-123456789' } });
  expect(r.status()).toBe(404);
  await page.goto('/games/license/admin');
  await page.getByLabel('관리자 토큰').fill('some-long-guess-123456789');
  await page.getByRole('button', { name: '들어가기' }).click();
  await expect(page.getByText('관리자 기능이 꺼져 있어요')).toBeVisible();
});
