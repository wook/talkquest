import { expect, test } from '@playwright/test';
import { noStt, playMissionByText, stubTts } from './helpers';

test.setTimeout(240_000);

test('new browser: M01 through M15 by text, rewards/map/skills/backup connected, no voice stamp', async ({ page }) => {
  await stubTts(page);
  await noStt(page);
  await page.goto('/');
  for (let i = 1; i <= 15; i++) {
    const id = `M${String(i).padStart(2, '0')}`;
    await page.goto(`/#/mission/${id}`);
    await playMissionByText(page, { skipRehearsal: i === 10 });
    await expect(page.getByText('미션 완료')).toBeVisible();
    if (id === 'M05' || id === 'M10' || id === 'M15') {
      await expect(page.getByText('실전 스탬프는 모든 목표를', { exact: false })).toBeVisible();
    }
  }
  // 12 lessons * 20 + 3 gates * 30 = 330 XP; 12*5 + 3*8 = 84 coins
  await page.goto('/#/');
  await expect(page.getByText('330 XP')).toBeVisible();
  await expect(page.getByText('🪙 84')).toBeVisible();
  await expect(page.getByText('탐험 등급 4')).toBeVisible();

  await page.goto('/#/town');
  await expect(page.getByRole('img', { name: /이웃 광장 5\/5, 작은 카페 5\/5, 동네 상점 5\/5/ })).toBeVisible();

  // text/hint completions never become voice evidence
  await page.goto('/#/skills');
  await expect(page.getByText('0 / 23')).toBeVisible();
  await expect(page.getByText('실전 스탬프')).toBeVisible();
  await expect(page.getByText('아직 없음')).toBeVisible();

  await page.goto('/#/collection');
  await expect(page.locator('.badges li.got')).toHaveCount(2); // 첫 탐험, 다시 물어봐도 괜찮아
  await page.getByRole('button', { name: '🪙 10' }).first().click();
  await expect(page.getByText('방에 놓았어요!')).toBeVisible();

  // backup export produces a file
  await page.goto('/#/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '백업 파일 내보내기' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/speakquest-backup-.*\.json/);
});
