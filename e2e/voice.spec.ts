import { expect, test, type Page } from '@playwright/test';
import { fakeStt, noStt, stubTts, toM01Checkpoint, typeTurn } from './helpers';

// NOTE: browser speech APIs are faked here. These tests verify state transitions and evidence
// tagging only — they are NOT evidence that real speech recognition works on any device.

const script = (page: Page, items: { transcript?: string; error?: string; delay?: number }[]) =>
  page.evaluate((it) => (window as unknown as { __recScript: unknown[] }).__recScript.push(...it), items);

test('granted: intro before mic, confirm-then-submit, eligible voice on checkpoint', async ({ page }) => {
  await stubTts(page);
  await fakeStt(page);
  await toM01Checkpoint(page);
  await page.getByRole('button', { name: '🎤 말하기' }).click();
  await script(page, [{ transcript: 'Hi' }, { transcript: 'My name is Jin' }]);
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await expect(page.getByRole('dialog', { name: '마이크 사용 안내' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __recStarts: number }).__recStarts)).toBe(0);
  await page.getByRole('button', { name: '알겠어요, 말하기' }).click();
  await expect(page.getByText('이렇게 들렸어요')).toBeVisible();
  await page.getByRole('button', { name: '제출' }).click();
  await expect(page.getByText('✓ 확인했어요')).toBeVisible();
  await page.getByRole('button', { name: '다음 대화' }).click();
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await page.getByRole('button', { name: '제출' }).click();
  await page.getByRole('button', { name: '다음으로' }).click();
  await expect(page.getByText('도움 없이 음성으로 확인')).toHaveCount(2);
  await page.goto('/#/collection');
  await expect(page.locator('.badges li.got', { hasText: '첫 목소리' })).toBeVisible();
});

test('edited transcript is stored as text practice, not voice evidence', async ({ page }) => {
  await stubTts(page);
  await fakeStt(page);
  await page.addInitScript(() => localStorage.setItem('x', '1'));
  await toM01Checkpoint(page);
  await page.getByRole('button', { name: '🎤 말하기' }).click();
  await script(page, [{ transcript: 'Hy' }]);
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await page.getByRole('button', { name: '알겠어요, 말하기' }).click();
  await page.getByLabel(/이렇게 들렸어요/).fill('Hi');
  await page.getByRole('button', { name: '제출' }).click();
  await expect(page.getByText('✓ 확인했어요')).toBeVisible();
  await page.getByRole('button', { name: '다음 대화' }).click();
  await typeTurn(page, 'My name is Jin.');
  await page.getByRole('button', { name: '다음으로' }).click();
  await expect(page.getByText('도움 없이 음성으로 확인')).toHaveCount(0);
});

test('permission denied: falls back to text, not counted as a learner failure', async ({ page }) => {
  await stubTts(page);
  await fakeStt(page);
  await toM01Checkpoint(page);
  await page.getByRole('button', { name: '🎤 말하기' }).click();
  await script(page, [{ error: 'not-allowed' }]);
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await page.getByRole('button', { name: '알겠어요, 말하기' }).click();
  await expect(page.getByText('마이크 권한이 꺼져 있어요', { exact: false })).toBeVisible();
  await expect(page.getByLabel('영어로 입력')).toBeVisible();
  await expect(page.getByRole('button', { name: '🎤 말하기' })).toBeDisabled();
  // first submission still available: typed answer is first (but typed, so not voice evidence)
  await typeTurn(page, 'Hi.');
});

test('network / no-speech errors keep the turn and allow retry', async ({ page }) => {
  await stubTts(page);
  await fakeStt(page);
  await toM01Checkpoint(page);
  await page.getByRole('button', { name: '🎤 말하기' }).click();
  await script(page, [{ error: 'network' }, { error: 'no-speech' }, { transcript: 'Hello' }]);
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await page.getByRole('button', { name: '알겠어요, 말하기' }).click();
  await expect(page.getByText('음성 서비스에 연결하지 못했어요', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await expect(page.getByText('브라우저에서 목소리를 확인하지 못했어요', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await page.getByRole('button', { name: '제출' }).click();
  await expect(page.getByText('✓ 확인했어요')).toBeVisible();
});

test('late result after stop is discarded', async ({ page }) => {
  await stubTts(page);
  await fakeStt(page);
  await toM01Checkpoint(page);
  await page.getByRole('button', { name: '🎤 말하기' }).click();
  await script(page, [{ transcript: 'Hi', delay: 1500 }]);
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await page.getByRole('button', { name: '알겠어요, 말하기' }).click();
  await expect(page.getByText('듣는 중…')).toBeVisible();
  await page.getByRole('button', { name: '멈추기' }).click();
  await page.waitForTimeout(1800);
  await expect(page.getByText('이렇게 들렸어요')).toHaveCount(0);
});

test('unsupported browser: text path, voice status shown', async ({ page }) => {
  await stubTts(page);
  await noStt(page);
  await toM01Checkpoint(page);
  await expect(page.getByRole('button', { name: '🎤 말하기' })).toBeDisabled();
  await expect(page.getByText('이 브라우저에서는 음성인식을 쓸 수 없어요', { exact: false })).toBeVisible();
  await page.goto('/#/settings');
  await expect(page.getByText('미지원 → 텍스트 연습')).toBeVisible();
});

test('mock provider input is tagged demo and never becomes evidence', async ({ page }) => {
  await stubTts(page);
  await page.addInitScript(() => {
    const queue = ['Hi', 'My name is Jin'];
    (window as unknown as Record<string, unknown>).__SQ_MOCK_SPEECH__ = {
      kind: 'mock',
      inputMode: 'demo',
      isAvailable: () => true,
      listen: async () => ({ ok: true, transcript: queue.shift() ?? 'Hi' }),
      abort: () => {},
      push: () => {},
    };
  });
  await toM01Checkpoint(page);
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await page.getByRole('button', { name: '알겠어요, 말하기' }).click();
  await page.getByRole('button', { name: '제출' }).click();
  await page.getByRole('button', { name: '다음 대화' }).click();
  await page.getByRole('button', { name: '🎤 눌러서 말하기' }).click();
  await page.getByRole('button', { name: '제출' }).click();
  await page.getByRole('button', { name: '다음으로' }).click();
  await expect(page.getByText('도움 없이 음성으로 확인')).toHaveCount(0);
  await page.goto('/#/collection');
  await expect(page.locator('.badges li.got', { hasText: '첫 목소리' })).toHaveCount(0);
});

test('leaving mid-mission and coming back restores the turn', async ({ page }) => {
  await stubTts(page);
  await noStt(page);
  await toM01Checkpoint(page);
  await page.goBack();
  await page.goto('/#/town');
  await page.goto('/#/mission/M01');
  await expect(page.getByText('(영어 자막 숨김)')).toBeVisible();
  await expect(page.getByText('조건 바꿔 말하기')).toBeVisible();
});
