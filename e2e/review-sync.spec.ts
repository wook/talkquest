import { expect, test } from '@playwright/test';
import { noStt, playMissionByText, stubTts } from './helpers';

test('next day: due review (2~3 min mode) by text gives 10 XP per due event, once', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T09:00:00+09:00') });
  await stubTts(page);
  await noStt(page);
  await page.goto('/#/mission/M01');
  await playMissionByText(page);
  await page.goto('/#/');
  await expect(page.getByText('지금 예정된 복습이 없어요.')).toBeVisible();

  await page.clock.setFixedTime(new Date('2026-12-10T21:00:00+09:00'));
  await page.goto('/#/');
  await page.reload();
  await expect(page.getByText(/지금 복습하기 좋은 표현이 \d+개/)).toBeVisible();
  await page.getByRole('link', { name: '2~3분 복습' }).click();
  for (let i = 0; i < 3; i++) {
    const input = page.getByLabel('영어로 입력');
    await input.or(page.getByText('복습 완료')).first().waitFor();
    if (!(await input.isVisible())) break;
    await page.getByRole('button', { name: /예문 보기/ }).click();
    const model = (await page.locator('.model p.en').first().textContent())!.trim();
    await input.fill(model);
    await page.getByRole('button', { name: '제출' }).click();
    await page.getByRole('button', { name: /다음 카드|복습 마치기/ }).click();
  }
  await expect(page.getByText('복습 완료')).toBeVisible();
  await expect(page.getByText(/완료한 예정 복습 2개 · \+20 XP/)).toBeVisible();
  // reload / revisit gives nothing more
  await page.goto('/#/review');
  await page.reload();
  await expect(page.getByText('지금 예정된 복습이 없어요', { exact: false })).toBeVisible();
  await page.goto('/#/');
  await expect(page.getByText('40 XP')).toBeVisible();
});

test('server backup with the app API, then restore on a fresh device via restore code', async ({ browser }) => {
  const ctxA = await browser.newContext();
  const a = await ctxA.newPage();
  await stubTts(a);
  await noStt(a);
  await a.goto('/#/mission/M01');
  await playMissionByText(a);
  await a.goto('/#/settings');
  await a.getByRole('button', { name: '지금 백업' }).click();
  await expect(a.getByText(/마지막 백업: (?!아직 없음)/)).toBeVisible();
  await a.getByText('복원 코드 (다른 기기에서 가져오기)').click();
  const code = (await a.locator('.code').textContent())!.trim();
  expect(code).toMatch(/^[0-9a-f-]{36}$/);
  await ctxA.close();

  const ctxB = await browser.newContext();
  const b = await ctxB.newPage();
  await stubTts(b);
  await noStt(b);
  await b.goto('/#/settings');
  await b.getByText('복원 코드 (다른 기기에서 가져오기)').click();
  await b.getByLabel('다른 기기의 복원 코드').fill(code);
  await b.getByRole('button', { name: '미리보기', exact: true }).click();
  await expect(b.getByText('보상 원장: 파일 1개 중 새 기록 1개')).toBeVisible();
  await b.getByRole('button', { name: '복원 적용' }).click();
  await expect(b.getByText('복원했어요', { exact: false })).toBeVisible();
  await b.goto('/#/');
  await expect(b.getByText('20 XP')).toBeVisible();
  await ctxB.close();
});
