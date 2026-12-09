import type { RecognitionErrorCode } from '../../domain/speech-machine';
import { currentNeedsIos27RecognitionWorkaround } from './platform';
import { primeSpeechSynthesis } from './tts';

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

export interface BrowserSpeechProviderOptions {
  /**
   * WebKit bug 321436 (iOS 27): only the first recognition session after load returns results.
   * When on: prime speechSynthesis before every start, continuous=false, and never call stop()/abort()
   * (sessions end naturally via onend). Defaults to UA detection; false everywhere but iOS 27 WebKit.
   */
  ios27Workaround?: boolean;
  /** Near-silent TTS played before each start in workaround mode (injectable for tests). */
  prime?: () => Promise<unknown>;
  /** How long a new session waits for a cancelled session to end on its own (workaround mode). */
  lingerWaitMs?: number;
}

export class BrowserSpeechProvider implements SpeechInputProvider {
  readonly kind = 'browser' as const;
  readonly inputMode = 'stt' as const;
  readonly ios27Workaround: boolean;
  private readonly prime: () => Promise<unknown>;
  private readonly lingerWaitMs: number;
  private active: MinimalRecognition | null = null;
  private settle: ((r: RecognitionOutcome) => void) | null = null;
  /** workaround mode: a session is in progress (priming, waiting, or recognizing) */
  private busy = false;
  /** workaround mode: a recognition that was cancelled/timed out but has not fired onend yet */
  private lingering: Promise<void> | null = null;

  constructor(opts: BrowserSpeechProviderOptions = {}) {
    this.ios27Workaround = opts.ios27Workaround ?? currentNeedsIos27RecognitionWorkaround();
    this.prime = opts.prime ?? (() => primeSpeechSynthesis(1500));
    this.lingerWaitMs = opts.lingerWaitMs ?? 4000;
  }

  isAvailable(): boolean {
    return getCtor() !== null;
  }

  listen(opts: { timeoutMs?: number } = {}): Promise<RecognitionOutcome> {
    const Ctor = getCtor();
    if (!Ctor) return Promise.resolve({ ok: false, code: 'unsupported' });
    if (this.ios27Workaround) return this.listenIos27(Ctor, opts);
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

  /**
   * iOS 27 path. TTS priming precedes every start; continuous=false; stop()/abort() are never called.
   * Cancel and timeout only resolve the caller (results are ignored); the recognition itself is left
   * to end naturally, and the next session waits (bounded) for that before priming again.
   */
  private listenIos27(Ctor: RecognitionCtor, opts: { timeoutMs?: number }): Promise<RecognitionOutcome> {
    if (this.busy) return Promise.resolve({ ok: false, code: 'busy' }); // duplicate start guard
    this.busy = true;
    return new Promise((resolve) => {
      let done = false;
      let transcript = '';
      let timer: ReturnType<typeof setTimeout> | undefined;
      const finish = (r: RecognitionOutcome) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.busy = false;
        this.settle = null;
        resolve(r);
      };
      this.settle = finish; // abort() → resolves 'aborted'; any later result is ignored

      const start = () => {
        if (done) return; // cancelled while priming: never start
        const rec = new Ctor();
        this.active = rec;
        let ended!: () => void;
        const endedP = new Promise<void>((r) => (ended = r));
        rec.lang = 'en-US';
        rec.continuous = false;
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (e) => {
          const first = e.results[0]?.[0];
          transcript = (first?.transcript ?? '').trim();
        };
        rec.onerror = (e) => {
          if (this.lingering === endedP) this.lingering = null; // the session is over; don't block the next one
          finish({ ok: false, code: mapRecognitionError(e.error) });
        };
        rec.onend = () => {
          if (this.active === rec) this.active = null;
          if (this.lingering === endedP) this.lingering = null;
          ended();
          finish(transcript ? { ok: true, transcript } : { ok: false, code: 'no_speech' });
        };
        // Until onend, this recognition counts as lingering for the next session.
        this.lingering = endedP;
        // Max-duration timer: resolve the caller only. No stop()/abort() in this mode.
        timer = setTimeout(() => finish({ ok: false, code: 'timeout' }), opts.timeoutMs ?? 12000);
        try {
          rec.start();
        } catch {
          if (this.active === rec) this.active = null;
          if (this.lingering === endedP) this.lingering = null;
          ended();
          finish({ ok: false, code: 'busy' });
        }
      };

      const waitLinger = this.lingering
        ? Promise.race([this.lingering, new Promise<void>((r) => setTimeout(r, this.lingerWaitMs))])
        : Promise.resolve();
      void waitLinger
        .then(() => (done ? undefined : this.prime()))
        .catch(() => undefined)
        .then(start);
    });
  }

  abort(): void {
    if (this.ios27Workaround) {
      // Do not stop/abort the recognition (WebKit bug 321436); just mark the session cancelled.
      this.settle?.({ ok: false, code: 'aborted' });
      return;
    }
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
