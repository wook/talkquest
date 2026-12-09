import type { Page } from '@playwright/test';

/** speechSynthesis stub: resolves immediately with one English voice (TTS is device-dependent). */
export async function stubTts(page: Page) {
  await page.addInitScript(() => {
    const voice = { name: 'Test EN', lang: 'en-US', localService: true, default: true, voiceURI: 'test' };
    const synth = {
      getVoices: () => [voice],
      addEventListener: () => {},
      removeEventListener: () => {},
      cancel: () => {},
      speak: (u: { onend?: () => void }) => setTimeout(() => u.onend?.(), 5),
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = function (this: Record<string, unknown>, t: string) {
      this.text = t;
    };
  });
}

/** Remove the browser recognition API so the text path is used. */
export async function noStt(page: Page) {
  await page.addInitScript(() => {
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
  });
}

export async function answer(page: Page, text: string) {
  const input = page.getByLabel('영어로 입력');
  if (!(await input.isVisible().catch(() => false))) await page.getByRole('button', { name: '⌨️ 텍스트' }).click();
  await input.fill(text);
  await page.getByRole('button', { name: '제출' }).click();
}

/** Complete the current conversation turn by typing (opens the example first if hidden). */
export async function typeTurn(page: Page, text: string) {
  await answer(page, text);
  await page.getByText('✓ 확인했어요').waitFor();
}

/**
 * Generic mission driver (text mode). Reads the model answer from the page (opening the example
 * on checkpoint turns, which is recorded as help) and types it. Returns when the results page shows.
 */
export async function playMissionByText(page: Page, opts: { skipRehearsal?: boolean } = {}) {
  for (let step = 0; step < 80; step++) {
    if (/#\/results\//.test(page.url())) return;
    const btn = async (name: string | RegExp) => {
      const b = page.getByRole('button', { name });
      return (await b.count()) > 0 && (await b.first().isVisible()) ? b.first() : null;
    };
    const order: (string | RegExp)[] = ['복습 건너뛰고 오늘의 사건으로', '시작하기', '대화하러 가기', '도전하기', '다음 대화', '다음으로', '결과 보기'];
    if (opts.skipRehearsal) order.unshift('연습 건너뛰고 관문 도전');
    let clicked = false;
    for (const name of order) {
      const b = await btn(name);
      if (b) {
        await b.click();
        clicked = true;
        break;
      }
    }
    if (clicked) {
      await page.waitForTimeout(50);
      continue;
    }
    const input = page.getByLabel('영어로 입력');
    const textMode = page.getByRole('button', { name: '⌨️ 텍스트' });
    if ((await input.count()) > 0 || (await textMode.count()) > 0) {
      const hint = await btn(/예문 보기/);
      if (hint) await hint.click();
      const model = (await page.locator('.model p.en').first().textContent())!.trim();
      await answer(page, model);
      await page.getByText('✓ 확인했어요').waitFor();
      continue;
    }
    await page.waitForTimeout(100);
  }
  throw new Error(`mission did not finish: ${page.url()}`);
}

/** Fake browser SpeechRecognition driven by window.__recScript (state-transition testing only). */
export async function fakeStt(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown> & { __recScript: { transcript?: string; error?: string; delay?: number }[]; __recStarts: number };
    w.__recScript = [];
    w.__recStarts = 0;
    class FakeRec {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        w.__recStarts += 1;
        const cfg = w.__recScript.shift() ?? { error: 'no-speech' };
        setTimeout(() => {
          if (cfg.error) this.onerror?.({ error: cfg.error });
          else this.onresult?.({ results: [[{ transcript: cfg.transcript }]] });
          this.onend?.();
        }, cfg.delay ?? 10);
      }
      abort() {
        this.onerror?.({ error: 'aborted' });
      }
      stop() {}
    }
    w.webkitSpeechRecognition = FakeRec;
    w.SpeechRecognition = FakeRec; // newer Chromium also exposes the unprefixed API
  });
}

export async function toM01Checkpoint(page: Page) {
  await page.goto('/#/mission/M01');
  await page.getByRole('button', { name: '시작하기' }).click();
  await page.getByRole('button', { name: '대화하러 가기' }).click();
  await typeTurn(page, 'Hello.');
  await page.getByRole('button', { name: '다음 대화' }).click();
  await typeTurn(page, "I'm Min.");
  await page.getByRole('button', { name: '다음으로' }).click();
  await page.getByRole('button', { name: '도전하기' }).click();
}
