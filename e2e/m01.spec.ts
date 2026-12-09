import { expect, test } from '@playwright/test';
import { answer, noStt, stubTts, typeTurn } from './helpers';

test('M01 full vertical flow by text, reward, refresh restore', async ({ page }) => {
  await stubTts(page);
  await noStt(page);
  await page.goto('/');
  await expect(page.getByText('새 동네에 오신 걸 환영해요')).toBeVisible();
  await page.getByRole('link', { name: /첫 미션 시작/ }).click();
  await expect(page).toHaveURL(/#\/mission\/M01/);
  await page.getByRole('button', { name: '시작하기' }).click();
  // expression tools from content JSON
  await expect(page.getByText('My name is Min.')).toBeVisible();
  await page.getByRole('button', { name: '대화하러 가기' }).click();
  // learning conversation: wrong meaning first
  await answer(page, 'Goodbye.');
  await expect(page.getByText('↺ 조건과 달라요')).toBeVisible();
  // out-of-set natural English is not called an error
  await answer(page, 'Good morning to you!');
  await expect(page.getByText('지원 표현으로 확인하지 못했어요', { exact: false })).toBeVisible();
  await typeTurn(page, 'Hello.');
  await page.getByRole('button', { name: '다음 대화' }).click();

  await expect(page.getByText("What's your name?")).toBeVisible();
  // leave mid-mission (back to home) and reload: state restored on the same turn
  await page.getByRole('link', { name: /홈/ }).first().click();
  await page.reload();
  await page.getByRole('link', { name: /이어서 하기/ }).click();
  await expect(page.getByText("What's your name?")).toBeVisible();
  await typeTurn(page, "I'm Min.");
  await page.getByRole('button', { name: '다음으로' }).click();
  await expect(page.getByText('조건이 바뀌었어요')).toBeVisible();
  await page.getByRole('button', { name: '도전하기' }).click();
  await expect(page.getByText('(영어 자막 숨김)')).toBeVisible();
  // repair does not advance the turn
  await answer(page, 'Could you say that again?');
  await expect(page.getByText('🔁 다시 듣기')).toBeVisible();
  await typeTurn(page, 'Hi.');
  await page.getByRole('button', { name: '다음 대화' }).click();
  await typeTurn(page, 'My name is Jin.');
  await page.getByRole('button', { name: '다음으로' }).click();

  await expect(page).toHaveURL(/#\/results\//);
  await expect(page.getByText('+20 XP · +5 코인')).toBeVisible();
  await expect(page.getByText('문패가 생겼어요')).toBeVisible();
  await page.getByRole('link', { name: '홈으로' }).first().click();
  await page.reload();
  await expect(page.getByText('Jin의 집')).toBeVisible();
  await expect(page.getByText('20 XP')).toBeVisible();
  // no voice evidence from text
  await page.getByRole('link', { name: /실력/ }).click();
  await expect(page.getByText('0 / 23')).toBeVisible();
});
