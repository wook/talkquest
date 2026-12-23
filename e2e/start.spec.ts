import { expect, test } from '@playwright/test';
import { answerCurrent } from './helpers';

test('출발과 진단: license → controls → 6-question diagnosis → recommended zone', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/games/license/');
  await page.getByTestId('zone-start').click();
  await expect(page.getByTestId('start-license')).toBeVisible();
  await page.getByRole('button', { name: '2종 보통' }).click();
  await page.getByRole('button', { name: '다음: 기본 조작' }).click();
  await expect(page.getByTestId('start-controls')).toContainText('행동을 골라요');
  await page.getByTestId('to-diagnosis').click();
  for (let i = 0; i < 6; i++) {
    const q = page.getByTestId('diagnosis');
    await expect(q).toContainText(`진단 ${i + 1}/6`);
    await q.locator('.choice').first().click();
    if (i < 5) await q.getByRole('button', { name: '다음' }).click();
  }
  await page.getByTestId('diagnosis-submit').click();
  const r = page.getByTestId('diagnosis-result');
  await expect(r).toContainText('6문항 중');
  await expect(r).not.toContainText('합격 확률');
  await page.getByTestId('start-recommended').click();
  await expect(page.locator('.scene-title')).toBeVisible();
  expect(errors).toEqual([]);
});

test('운전 준비 마을: a cabin scene renders and can be answered', async ({ page }) => {
  await page.goto('/games/license/play/zone/prep');
  await expect(page.locator('.roadview-canvas[data-status=ready]')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('개발용 예시').first()).toBeVisible();
  await answerCurrent(page);
  await expect(page.getByTestId('feedback')).toBeVisible();
});

test('이론 도감: domains, a card with sources, and linked official practice', async ({ page }) => {
  await page.goto('/games/license/cards');
  for (const d of ['회전교차로', '고속도로', '주정차', '악조건', '운전자 의무', '사고와 차량관리', '면허·행정']) await expect(page.getByRole('heading', { name: d })).toBeVisible();
  await page.getByTestId('card-card-weather').click();
  await expect(page.getByTestId('card-detail')).toContainText('100분의 20');
  await page.getByTestId('card-bank').click();
  await expect(page.getByText(/공식 문제은행 \(2026-11-30 시행\) · \d+번/)).toBeVisible();
});
