import { describe, expect, it } from 'vitest';
import { conditionLines, conditionParts } from '../shared/license/rules.ts';
import { lineText, signalSegments, type SignalTone } from '../shared/license/signalTone.ts';
import { buildScene, signalLamps } from '../src/game/layout.ts';
import { pack, road } from './helpers.ts';

const toned = (s: Parameters<typeof conditionParts>[0]) =>
  conditionParts(s)
    .flat()
    .filter((x) => x.tone)
    .map((x) => [x.text, x.tone]);

describe('signal tone segments (색 + 글자)', () => {
  it('vehicle signal states carry the right tone and keep their words', () => {
    const cases: [string, string, SignalTone][] = [
      ['red', '적색 ● (정지)', 'red'],
      ['flashing_red', '적색 점멸 ✳', 'red'],
      ['yellow', '황색 ● (정지 준비)', 'yellow'],
      ['flashing_yellow', '황색 점멸 ✳', 'yellow'],
      ['green', '녹색 ● (진행)', 'green'],
    ];
    for (const [vehicle, text, tone] of cases) expect(toned(road({ signals: { vehicle: vehicle as never } }))).toContainEqual([text, tone]);
  });
  it('arrows and pedestrian signals are toned too', () => {
    expect(toned(road({ signals: { vehicle: 'green', rightTurn: 'red' } }))).toContainEqual(['적색 화살표 ➜', 'red']);
    expect(toned(road({ signals: { vehicle: 'green', leftArrow: 'yellow' } }))).toContainEqual(['황색 화살표 ➜', 'yellow']);
    expect(toned(road({ signals: { vehicle: 'red', rightTurn: 'green' } }))).toContainEqual(['녹색 화살표 ➜', 'green']);
    const cw = (signal: string) => road({ crosswalks: [{ id: 'c', location: 'near', signal, pedestrians: [] } as never] });
    expect(toned(cw('green'))).toContainEqual(['녹색', 'green']);
    expect(toned(cw('green_flashing'))).toContainEqual(['녹색 점멸', 'green']);
    expect(toned(cw('red'))).toContainEqual(['적색', 'red']);
    expect(toned(cw('none'))).toEqual([['녹색 ● (진행)', 'green']]);
  });
  it('plain text of the segments is exactly the condition line', () => {
    for (const s of pack().scenarios) expect(conditionParts(s.roadState).map(lineText), s.id).toEqual(conditionLines(s.roadState));
    expect(conditionLines(road({ signals: { vehicle: 'red' } }))).toContain('전방 차량 신호: 적색 ● (정지)');
    expect(conditionLines(road({ crosswalks: [{ id: 'c', location: 'near', signal: 'green', pedestrians: [] } as never] }))).toContain('내 앞 횡단보도: 보행 신호 녹색 · 보행자 없음');
  });
  it('non-signal lines have no tone (no colour where there is no signal)', () => {
    const parts = conditionParts(road({ templateId: 'straight_road', signals: { vehicle: 'none' }, laneMarking: 'solid_white' }));
    expect(parts.flat().some((x) => x.tone)).toBe(false);
  });
  it('free-text fallback marks only signal colour words', () => {
    const t = (s: string) => signalSegments(s).filter((x) => x.tone).map((x) => [x.text, x.tone]);
    expect(t('전방 차량신호등 적색등화')).toEqual([['적색등화', 'red']]);
    expect(t('전방 신호등은 적색등화의 점멸')).toEqual([['적색등화의 점멸', 'red']]);
    expect(t('전방 차량신호등 황색점멸')).toEqual([['황색점멸', 'yellow']]);
    expect(t('횡단보도는 신호는 녹색점멸, 5초 남음')).toEqual([['녹색점멸', 'green']]);
    expect(t('적색이면 우회전할 수 없다. 녹색 화살표가 켜질 때까지')).toEqual([
      ['적색', 'red'],
      ['녹색 화살표', 'green'],
    ]);
    expect(t('녹색로')).toEqual([]);
    expect(t('백색 실선')).toEqual([]);
    expect(lineText(signalSegments('a 적색 b'))).toBe('a 적색 b');
  });
});

describe('Phaser signal lamps (등화 위치·색)', () => {
  const on = (h: Parameters<typeof signalLamps>[0]) => signalLamps(h).filter((l) => l.on).map((l) => `${l.tone}${l.arrow ? `-${l.arrow}` : ''}`);
  it('lights the lamp of the signal state in its own colour, Korean order 적·황·(녹색 화살표)·녹', () => {
    expect(signalLamps({ kind: 'main', state: 'red', leftArrow: 'none' }).map((l) => l.tone)).toEqual(['red', 'yellow', 'green']);
    expect(signalLamps({ kind: 'main', state: 'red', leftArrow: 'green' }).map((l) => `${l.tone}${l.arrow ? '-arrow' : ''}`)).toEqual(['red', 'yellow', 'green-arrow', 'green']);
    expect(on({ kind: 'main', state: 'red' })).toEqual(['red']);
    expect(on({ kind: 'main', state: 'yellow' })).toEqual(['yellow']);
    expect(on({ kind: 'main', state: 'green' })).toEqual(['green']);
    expect(on({ kind: 'main', state: 'flashing_red' })).toEqual(['red']);
    expect(on({ kind: 'main', state: 'flashing_yellow' })).toEqual(['yellow']);
    expect(on({ kind: 'main', state: 'red', leftArrow: 'green' })).toEqual(['red', 'green-left']);
    expect(on({ kind: 'rightTurn', state: 'red' })).toEqual(['red-right']);
    expect(on({ kind: 'rightTurn', state: 'green' })).toEqual(['green-right']);
  });
  it('only flashing states blink, and only the lit lamp', () => {
    expect(signalLamps({ kind: 'main', state: 'flashing_red' }).filter((l) => l.flashing).map((l) => l.tone)).toEqual(['red']);
    expect(signalLamps({ kind: 'main', state: 'red' }).some((l) => l.flashing)).toBe(false);
  });
  it('every pack scene lights the lamp named in its conditions', () => {
    for (const s of pack().scenarios) {
      if (s.roadState.templateId !== 'signal_intersection') continue;
      const main = buildScene(s.roadState).signals.find((h) => h.kind === 'main')!;
      const tone = conditionParts(s.roadState).flat().find((x) => x.tone)?.tone;
      expect(signalLamps(main).find((l) => l.on && !l.arrow)?.tone, s.id).toBe(tone);
    }
  });
});
