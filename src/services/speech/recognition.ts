import type { RecognitionErrorCode } from '../../domain/speech-machine';

export type RecognitionOutcome =
  | { ok: true; transcript: string }
  | { ok: false; code: RecognitionErrorCode };

/**
 * Speech input provider contract. Only BrowserSpeechProvider produces inputMode=stt.
 * MockSpeechProvider (tests) is always tagged `demo` so it can never become voice evidence.
 */
export interface SpeechInputProvider {
  readonly kind: 'browser' | 'text' | 'mock';
  readonly inputMode: 'stt' | 'typed' | 'demo';
  /** API presence only; real support is learned from an actual attempt */
  isAvailable(): boolean;
  listen(opts?: { timeoutMs?: number }): Promise<RecognitionOutcome>;
  abort(): void;
}

interface MinimalRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  abort(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type RecognitionCtor = new () => MinimalRecognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function mapRecognitionError(error: string): RecognitionErrorCode {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission_denied';
    case 'no-speech':
      return 'no_speech';
    case 'network':
      return 'network';
    case 'aborted':
      return 'aborted';
    case 'audio-capture':
      return 'audio_capture';
    case 'language-not-supported':
      return 'unsupported';
    default:
      return 'unknown';
  }
}

export class BrowserSpeechProvider implements SpeechInputProvider {
  readonly kind = 'browser' as const;
  readonly inputMode = 'stt' as const;
  private active: MinimalRecognition | null = null;
  private settle: ((r: RecognitionOutcome) => void) | null = null;

  isAvailable(): boolean {
    return getCtor() !== null;
  }

  listen(opts: { timeoutMs?: number } = {}): Promise<RecognitionOutcome> {
    const Ctor = getCtor();
    if (!Ctor) return Promise.resolve({ ok: false, code: 'unsupported' });
    if (this.active) return Promise.resolve({ ok: false, code: 'busy' }); // duplicate start guard
    return new Promise((resolve) => {
      let done = false;
      let transcript = '';
      const rec = new Ctor();
      this.active = rec;
      const finish = (r: RecognitionOutcome) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.active = null;
        this.settle = null;
        resolve(r);
      };
      this.settle = finish;
      rec.lang = 'en-US';
      rec.continuous = false;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        const first = e.results[0]?.[0];
        transcript = (first?.transcript ?? '').trim();
      };
      rec.onerror = (e) => finish({ ok: false, code: mapRecognitionError(e.error) });
      rec.onend = () => finish(transcript ? { ok: true, transcript } : { ok: false, code: 'no_speech' });
      const timer = setTimeout(() => {
        try {
          rec.abort();
        } catch {
          /* ignore */
        }
        finish({ ok: false, code: 'timeout' });
      }, opts.timeoutMs ?? 12000);
      try {
        rec.start();
      } catch {
        finish({ ok: false, code: 'busy' });
      }
    });
  }

  abort(): void {
    const rec = this.active;
    if (rec) {
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
    }
    this.settle?.({ ok: false, code: 'aborted' });
  }
}

/** Text practice: never captures audio. */
export class TextPracticeProvider implements SpeechInputProvider {
  readonly kind = 'text' as const;
  readonly inputMode = 'typed' as const;
  isAvailable(): boolean {
    return true;
  }
  listen(): Promise<RecognitionOutcome> {
    return Promise.resolve({ ok: false, code: 'unsupported' });
  }
  abort(): void {}
}

/** Test/demo provider. Its results are ALWAYS stored as inputMode=demo (never voice evidence). */
export class MockSpeechProvider implements SpeechInputProvider {
  readonly kind = 'mock' as const;
  readonly inputMode = 'demo' as const;
  constructor(private script: RecognitionOutcome[] = [], private delayMs = 0) {}
  isAvailable(): boolean {
    return true;
  }
  push(r: RecognitionOutcome): void {
    this.script.push(r);
  }
  listen(): Promise<RecognitionOutcome> {
    const next = this.script.shift() ?? { ok: false as const, code: 'no_speech' as const };
    return new Promise((res) => setTimeout(() => res(next), this.delayMs));
  }
  abort(): void {}
}

/**
 * Pick the provider. `?speech=mock` (or window.__SQ_MOCK_SPEECH__) is for automated tests and demos;
 * its input is tagged `demo`.
 */
export function selectProvider(): SpeechInputProvider {
  if (typeof window !== 'undefined') {
    const w = window as unknown as { __SQ_MOCK_SPEECH__?: MockSpeechProvider };
    if (w.__SQ_MOCK_SPEECH__) return w.__SQ_MOCK_SPEECH__;
  }
  const b = new BrowserSpeechProvider();
  return b.isAvailable() ? b : new TextPracticeProvider();
}
