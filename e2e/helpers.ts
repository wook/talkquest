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
  await page.getByLabel('영어로 입력').fill(text);
  await page.getByRole('button', { name: '제출' }).click();
}

/** Complete the current conversation turn by typing (opens the example first if hidden). */
export async function typeTurn(page: Page, text: string) {
  await answer(page, text);
  await page.getByText('✓ 확인했어요').waitFor();
}
