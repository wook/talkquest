/**
 * NPC voice via the browser's speechSynthesis. An English voice is chosen explicitly;
 * we never fall back to reading English with a Korean voice. If no English voice exists,
 * the UI switches to subtitle practice and no listening evidence is recorded.
 */

export interface TtsStatus {
  apiAvailable: boolean;
  englishVoice: string | null;
}

let cachedVoice: SpeechSynthesisVoice | null = null;

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
}

export function pickEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const en = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  if (!en.length) return null;
  const pref = ['en-US', 'en-GB', 'en-AU', 'en-CA'];
  for (const p of pref) {
    const local = en.find((v) => v.lang.replace('_', '-') === p && v.localService);
    if (local) return local;
    const any = en.find((v) => v.lang.replace('_', '-') === p);
    if (any) return any;
  }
  return en[0] ?? null;
}

/** getVoices() is often empty on first call; wait for voiceschanged (bounded). */
export function loadEnglishVoice(timeoutMs = 2500): Promise<SpeechSynthesisVoice | null> {
  const s = synth();
  if (!s) return Promise.resolve(null);
  if (cachedVoice) return Promise.resolve(cachedVoice);
  const now = pickEnglishVoice(s.getVoices());
  if (now) {
    cachedVoice = now;
    return Promise.resolve(now);
  }
  return new Promise((resolve) => {
    const done = () => {
      s.removeEventListener('voiceschanged', onChange);
      clearTimeout(timer);
      cachedVoice = pickEnglishVoice(s.getVoices());
      resolve(cachedVoice);
    };
    const onChange = () => done();
    s.addEventListener('voiceschanged', onChange);
    const timer = setTimeout(done, timeoutMs);
  });
}

export async function getTtsStatus(): Promise<TtsStatus> {
  const s = synth();
  if (!s) return { apiAvailable: false, englishVoice: null };
  const v = await loadEnglishVoice();
  return { apiAvailable: true, englishVoice: v ? `${v.name} (${v.lang})` : null };
}

/** Speak English text. Resolves when finished (or immediately when muted/unavailable). */
export async function speak(text: string, opts: { rate?: number; muted?: boolean } = {}): Promise<'spoken' | 'unavailable' | 'muted' | 'error'> {
  if (opts.muted) return 'muted';
  const s = synth();
  if (!s) return 'unavailable';
  const voice = await loadEnglishVoice();
  if (!voice) return 'unavailable';
  s.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = opts.rate ?? 0.9;
    let settled = false;
    const finish = (r: 'spoken' | 'error') => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      resolve(r);
    };
    u.onend = () => finish('spoken');
    u.onerror = () => finish('error');
    // some engines never fire onend; bound the wait by text length
    const guard = setTimeout(() => finish('spoken'), 4000 + text.length * 180 / (u.rate || 1));
    s.speak(u);
  });
}

export function cancelSpeech(): void {
  synth()?.cancel();
}

/**
 * iOS 27 WebKit bug 321436 workaround: speak a near-silent utterance before each recognition
 * session. Resolves after the utterance ends, or after `timeoutMs` if onend never fires.
 * Never rejects; resolves immediately when speechSynthesis is missing.
 */
export function primeSpeechSynthesis(timeoutMs = 1500): Promise<'ended' | 'error' | 'timeout' | 'unavailable'> {
  const s = synth();
  const Utterance = typeof window !== 'undefined' ? (window as unknown as { SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance }).SpeechSynthesisUtterance : undefined;
  if (!s || !Utterance) return Promise.resolve('unavailable');
  return new Promise((resolve) => {
    let settled = false;
    const finish = (r: 'ended' | 'error' | 'timeout') => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      resolve(r);
    };
    const guard = setTimeout(() => finish('timeout'), timeoutMs);
    try {
      const u = new Utterance('.');
      u.lang = 'en-US';
      u.volume = 0;
      u.rate = 2;
      u.onend = () => finish('ended');
      u.onerror = () => finish('error');
      s.speak(u);
    } catch {
      finish('error');
    }
  });
}
