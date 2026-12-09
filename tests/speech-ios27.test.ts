import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { iosMajorVersions, isIosWebKit, needsIos27RecognitionWorkaround } from '../src/services/speech/platform';
import { BrowserSpeechProvider } from '../src/services/speech/recognition';
import { primeSpeechSynthesis } from '../src/services/speech/tts';

const UA = {
  iphone27: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1',
  // Safari 26+ freezes the OS token; Version/ still carries the real major
  iphone27Frozen: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1',
  iphone26: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  iphone18: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  ipad27: 'Mozilla/5.0 (iPad; CPU OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1',
  ipadDesktop27: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15',
  criosIphone27: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1',
  macSafari27: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15',
  androidChrome: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  desktopChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0',
};

describe('iOS 27 WebKit detection (bug 321436 workaround gate)', () => {
  it('turns on for iPhone/iPad iOS 27 WebKit, including iPadOS desktop UA with touch', () => {
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.iphone27, maxTouchPoints: 5 })).toBe(true);
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.iphone27Frozen, maxTouchPoints: 5 })).toBe(true);
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.ipad27, maxTouchPoints: 5 })).toBe(true);
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.ipadDesktop27, maxTouchPoints: 5 })).toBe(true);
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.criosIphone27, maxTouchPoints: 5 })).toBe(true);
  });
  it('stays off for other iOS versions and every non-iOS browser', () => {
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.iphone26, maxTouchPoints: 5 })).toBe(false);
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.iphone18, maxTouchPoints: 5 })).toBe(false);
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.macSafari27, maxTouchPoints: 0 })).toBe(false); // real Mac
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.macSafari27 })).toBe(false);
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.androidChrome, maxTouchPoints: 5 })).toBe(false);
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.desktopChrome, maxTouchPoints: 0 })).toBe(false);
    expect(needsIos27RecognitionWorkaround({ userAgent: UA.firefox })).toBe(false);
    expect(needsIos27RecognitionWorkaround({ userAgent: '' })).toBe(false);
  });
  it('isIosWebKit / iosMajorVersions', () => {
    expect(isIosWebKit({ userAgent: UA.androidChrome, maxTouchPoints: 5 })).toBe(false);
    expect(isIosWebKit({ userAgent: UA.ipadDesktop27, maxTouchPoints: 1 })).toBe(false);
    expect(iosMajorVersions({ userAgent: UA.iphone27Frozen })).toEqual([18, 27]);
    expect(iosMajorVersions({ userAgent: UA.ipadDesktop27, maxTouchPoints: 5 })).toEqual([27]);
    expect(iosMajorVersions({ userAgent: UA.criosIphone27 })).toEqual([27]);
  });
});

// ---- fake browser speech APIs ----
type Log = string[];
class FakeRec {
  static instances: FakeRec[] = [];
  static log: Log;
  lang = '';
  continuous = true; // deliberately the opposite of what the app must set
  interimResults = true;
  maxAlternatives = 0;
  onresult: ((e: { results: { transcript: string }[][] }) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn(() => FakeRec.log.push('rec.start'));
  stop = vi.fn(() => FakeRec.log.push('rec.stop'));
  abort = vi.fn(() => FakeRec.log.push('rec.abort'));
  constructor() {
    FakeRec.instances.push(this);
  }
  say(text: string) {
    this.onresult?.({ results: [[{ transcript: text }]] });
    this.onend?.();
  }
}

function installFakes(opts: { ttsFiresOnEnd?: boolean } = {}) {
  const log: Log = [];
  FakeRec.log = log;
  FakeRec.instances = [];
  const utterances: Record<string, unknown>[] = [];
  const synth = {
    speak: vi.fn((u: { onend?: () => void; text: string }) => {
      log.push('tts.speak');
      utterances.push(u as unknown as Record<string, unknown>);
      if (opts.ttsFiresOnEnd !== false) setTimeout(() => {
        log.push('tts.end');
        u.onend?.();
      }, 10);
    }),
    cancel: vi.fn(),
    getVoices: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  function Utterance(this: Record<string, unknown>, text: string) {
    this.text = text;
  }
  vi.stubGlobal('window', { webkitSpeechRecognition: FakeRec, speechSynthesis: synth, SpeechSynthesisUtterance: Utterance });
  return { log, synth, utterances };
}

const flush = async (ms = 0) => {
  await vi.advanceTimersByTimeAsync(ms);
};

describe('BrowserSpeechProvider — iOS 27 workaround path', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('plays a silent TTS before every start, continuous=false, and results come back on 3 consecutive turns', async () => {
    const { log, utterances } = installFakes();
    const p = new BrowserSpeechProvider({ ios27Workaround: true });
    for (let i = 1; i <= 3; i++) {
      const r = p.listen({ timeoutMs: 12000 });
      await flush(0);
      expect(FakeRec.instances.length).toBe(i - 1); // not started until TTS ends
      await flush(10);
      const rec = FakeRec.instances[i - 1]!;
      expect(rec.start).toHaveBeenCalledTimes(1);
      expect(rec.continuous).toBe(false);
      rec.say(`turn ${i}`);
      await expect(r).resolves.toEqual({ ok: true, transcript: `turn ${i}` });
    }
    expect(log).toEqual(['tts.speak', 'tts.end', 'rec.start', 'tts.speak', 'tts.end', 'rec.start', 'tts.speak', 'tts.end', 'rec.start']);
    expect(utterances.every((u) => u.volume === 0)).toBe(true);
  });

  it('starts recognition after a ~1.5s safety timeout when TTS onend never fires', async () => {
    installFakes({ ttsFiresOnEnd: false });
    const p = new BrowserSpeechProvider({ ios27Workaround: true });
    void p.listen();
    await flush(1400);
    expect(FakeRec.instances.length).toBe(0);
    await flush(200);
    expect(FakeRec.instances[0]!.start).toHaveBeenCalledTimes(1);
  });

  it('cancel and max-duration timeout never call stop()/abort(); late results are ignored', async () => {
    installFakes();
    const p = new BrowserSpeechProvider({ ios27Workaround: true, lingerWaitMs: 4000 });
    // cancel mid-recognition
    const r1 = p.listen({ timeoutMs: 12000 });
    await flush(10);
    const rec1 = FakeRec.instances[0]!;
    p.abort();
    await expect(r1).resolves.toEqual({ ok: false, code: 'aborted' });
    // timeout on the next session, which first waits for rec1 to end naturally
    const r2 = p.listen({ timeoutMs: 5000 });
    await flush(100);
    expect(FakeRec.instances.length).toBe(1); // still waiting for rec1's natural end
    rec1.say('late result'); // ends naturally; its result must not reach anyone
    await flush(10);
    const rec2 = FakeRec.instances[1]!;
    expect(rec2.start).toHaveBeenCalledTimes(1);
    await flush(5000);
    await expect(r2).resolves.toEqual({ ok: false, code: 'timeout' });
    // cancel during TTS priming: recognition never starts
    rec2.onend?.();
    const r3 = p.listen();
    await flush(0);
    p.abort();
    await expect(r3).resolves.toEqual({ ok: false, code: 'aborted' });
    await flush(2000);
    expect(FakeRec.instances.length).toBe(2);
    for (const rec of FakeRec.instances) {
      expect(rec.stop).not.toHaveBeenCalled();
      expect(rec.abort).not.toHaveBeenCalled();
    }
  });

  it('guards duplicate starts', async () => {
    installFakes();
    const p = new BrowserSpeechProvider({ ios27Workaround: true });
    void p.listen();
    await expect(p.listen()).resolves.toEqual({ ok: false, code: 'busy' });
  });

  it('primeSpeechSynthesis resolves unavailable without speechSynthesis', async () => {
    vi.stubGlobal('window', {});
    await expect(primeSpeechSynthesis()).resolves.toBe('unavailable');
  });
});

describe('BrowserSpeechProvider — default path unchanged (non-iOS 27)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('defaults to off outside iOS 27 (node / desktop UA)', () => {
    installFakes();
    expect(new BrowserSpeechProvider().ios27Workaround).toBe(false);
    vi.stubGlobal('navigator', { userAgent: UA.desktopChrome, maxTouchPoints: 0 });
    expect(new BrowserSpeechProvider().ios27Workaround).toBe(false);
    vi.stubGlobal('navigator', { userAgent: UA.iphone27, maxTouchPoints: 5 });
    expect(new BrowserSpeechProvider().ios27Workaround).toBe(true);
  });

  it('starts immediately with no TTS, and abort()/timeout call rec.abort() as before', async () => {
    const { log, synth } = installFakes();
    const p = new BrowserSpeechProvider({ ios27Workaround: false });
    const r1 = p.listen({ timeoutMs: 12000 });
    const rec1 = FakeRec.instances[0]!;
    expect(rec1.start).toHaveBeenCalledTimes(1); // synchronous start
    expect(rec1.continuous).toBe(false);
    rec1.say('hello');
    await expect(r1).resolves.toEqual({ ok: true, transcript: 'hello' });

    const r2 = p.listen();
    p.abort();
    await expect(r2).resolves.toEqual({ ok: false, code: 'aborted' });
    expect(FakeRec.instances[1]!.abort).toHaveBeenCalledTimes(1);

    const r3 = p.listen({ timeoutMs: 3000 });
    await flush(3000);
    await expect(r3).resolves.toEqual({ ok: false, code: 'timeout' });
    expect(FakeRec.instances[2]!.abort).toHaveBeenCalledTimes(1);

    expect(synth.speak).not.toHaveBeenCalled();
    expect(log).not.toContain('tts.speak');
  });
});
