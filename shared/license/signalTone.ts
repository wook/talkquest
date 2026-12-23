/**
 * Signal states as structured text segments.
 *
 * Condition lines are built from segments so the UI can colour the signal part
 * (red / amber / green) without parsing strings. The words always stay, so colour
 * is never the only cue.
 */

export type SignalTone = 'red' | 'yellow' | 'green';

export interface ConditionSegment {
  text: string;
  /** set only on the part of a line that names a signal state */
  tone?: SignalTone;
}

export type ConditionLine = ConditionSegment[];

/** Vehicle signal (전방 차량 신호) → tone. */
export function vehicleSignalTone(state: string): SignalTone | null {
  if (state === 'red' || state === 'flashing_red') return 'red';
  if (state === 'yellow' || state === 'flashing_yellow') return 'yellow';
  if (state === 'green') return 'green';
  return null;
}

/** Arrow signal (우회전 신호등, 좌회전 화살표) → tone. */
export function arrowSignalTone(state: string): SignalTone | null {
  if (state === 'red') return 'red';
  if (state === 'yellow') return 'yellow';
  if (state === 'green') return 'green';
  return null;
}

/** Pedestrian signal (보행 신호) → tone. */
export function pedSignalTone(state: string): SignalTone | null {
  if (state === 'red') return 'red';
  if (state === 'green' || state === 'green_flashing') return 'green';
  return null;
}

export function seg(text: string, tone?: SignalTone | null): ConditionSegment {
  return tone ? { text, tone } : { text };
}

export function lineText(line: ConditionLine): string {
  return line.map((s) => s.text).join('');
}

/**
 * Fallback for free text we have no structure for (공식 문항 조건, 해설, 도감 카드).
 * Marks only colour words used as signal states: 적색/황색/녹색 with an optional
 * 점멸·화살표·등화·신호 tail. "녹색로" (a road name) is left alone.
 */
const SIGNAL_WORD = /(적색|황색|녹색)(?!로)(\s?(?:등화의\s?점멸|점멸등?|화살표|등화|신호등?))?/g;
const TONE_OF: Record<string, SignalTone> = { 적색: 'red', 황색: 'yellow', 녹색: 'green' };

export function signalSegments(text: string): ConditionLine {
  const out: ConditionLine = [];
  let last = 0;
  for (const m of text.matchAll(SIGNAL_WORD)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ text: text.slice(last, i) });
    out.push({ text: m[0], tone: TONE_OF[m[1]!]! });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.length ? out : [{ text }];
}
