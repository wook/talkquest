import { expect, test } from '@playwright/test';
import { answerCurrent } from './helpers';

test('root redirects to the game and every zone on the course map is open', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/games\/license\/$/);
  await expect(page.getByRole('heading', { name: '120분 코스 지도' })).toBeVisible();
  await expect(page.getByTestId('zone-signal')).toBeVisible();
  await expect(page.getByTestId('zone-start')).toBeVisible();
  await expect(page.getByTestId('zone-prep')).toBeVisible();
  await expect(page.locator('.zone-badge.coming_soon')).toHaveCount(0);
  await expect(page.getByText('공식 문제은행 (2026-11-30 시행)').first()).toBeVisible();
});

test('start → play a scenario → feedback → retry a changed-condition variant', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/games/license/');
  await page.getByTestId('zone-signal').click();
  await expect(page.locator('.roadview-canvas[data-status=ready]')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('개발용 예시 · AI 1차 법령 대조 · 전문가 검수 필요')).toBeVisible();
  await expect(page.getByTestId('conditions')).toContainText('전방 차량 신호');
  const firstTitle = await page.locator('.scene-title').textContent();
  await answerCurrent(page);
  const fb = page.getByTestId('feedback');
  await expect(fb).toBeVisible();
  await expect(fb).toContainText(/안전한 판단|놓친 조건/);
  await fb.getByRole('button', { name: '근거와 출처 펼치기' }).click();
  await expect(fb.locator('.sources li').first()).toBeVisible();
  await expect(fb.getByTestId('legal-refs')).toContainText('AI 1차 대조');
  await page.getByTestId('retry-variant').click();
  await expect(page.locator('.retry-note')).toBeVisible();
  await expect(page.locator('.scene-title')).not.toHaveText(firstTitle ?? '');
  expect(errors).toEqual([]);
});

test('refresh at a child route keeps working (SPA fallback within /games/license/)', async ({ page }) => {
  await page.goto('/games/license/play/zone/local');
  await expect(page.locator('.roadview-canvas[data-status=ready]')).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(page.locator('.scene-title')).toBeVisible();
  await page.goto('/games/license/progress');
  await expect(page.getByRole('heading', { name: '개념별 진도' })).toBeVisible();
});

test('API and asset 404s are not HTML', async ({ request }) => {
  const api = await request.get('/api/license/v1/does-not-exist');
  expect(api.status()).toBe(404);
  expect(await api.json()).toEqual({ error: 'not_found' });
  const asset = await request.get('/games/license/assets/missing-file.js');
  expect(asset.status()).toBe(404);
  expect(asset.headers()['content-type']).not.toContain('html');
});

test('official bank practice shows the official 해설 after answering', async ({ page }) => {
  await page.goto('/games/license/play/bank');
  await expect(page.getByText(/공식 문제은행 \(2026-11-30 시행\) · \d+번/)).toBeVisible();
  await expect(page.getByTestId('video-pending')).toBeVisible();
  await answerCurrent(page);
  await expect(page.getByTestId('feedback')).toContainText('공식 문제은행 해설');
});

test('practice assessment: locked mock exam, 40 items, server timer, result as 연습 정답률', async ({ page }) => {
  await page.goto('/games/license/exam');
  await page.getByRole('button', { name: '실전 모의고사 열기' }).click();
  await expect(page.getByRole('status')).toContainText('배점');
  await expect(page.getByTestId('video-pending')).toContainText('영상 문항 준비 중');
  await expect(page.getByTestId('video-pending')).toContainText('966~1000번');
  await page.getByTestId('start-practice').click();
  await expect(page.getByRole('timer')).toContainText(/(39|40):\d\d/);
  await expect(page.locator('.exam-grid .cell')).toHaveCount(40);
  await page.locator('.question .choice').first().click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: /지금 제출/ }).click();
  await expect(page.getByTestId('exam-result')).toContainText('연습 정답률');
  await expect(page.getByTestId('exam-result')).not.toContainText('합격 확률');
});
