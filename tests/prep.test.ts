import { describe, expect, it } from 'vitest';
import { evaluateRules, conditionLines } from '../shared/license/rules.ts';
import { validatePack } from '../shared/license/validate.ts';
import { extraConceptTags } from '../shared/license/bank.ts';
import { buildScene, egoMotion } from '../src/game/layout.ts';
import { pack, road, bank } from './helpers.ts';

const req = (s: Parameters<typeof evaluateRules>[0]) => evaluateRules(s).required;
const pre = (occupants: NonNullable<ReturnType<typeof road>['cabin']>['occupants'], purpose: 'depart' | 'exit' = 'depart', vehicles: ReturnType<typeof road>['vehicles'] = []) =>
  road({ templateId: 'pre_drive', nearIntersection: false, cabin: { purpose, occupants }, vehicles });

describe('운전 준비 마을 rules (one condition changes the answer)', () => {
  it('seatbelts: any unbelted seat or an infant without a child seat → fasten first; all belted → depart slowly (제50조 ①)', () => {
    expect(req(pre([{ seat: 'driver', kind: 'adult', belted: true }, { seat: 'rear_left', kind: 'adult', belted: false }]))).toBe('fasten_seatbelts');
    expect(req(pre([{ seat: 'driver', kind: 'adult', belted: true }, { seat: 'rear_right', kind: 'infant', belted: true, childSeat: false }]))).toBe('fasten_seatbelts');
    expect(req(pre([{ seat: 'driver', kind: 'adult', belted: true }, { seat: 'rear_right', kind: 'infant', belted: true, childSeat: true }]))).toBe('proceed_slowly');
  });
  it('door: bike approaching from behind → wait; nobody behind → open (제49조 ① 7호)', () => {
    const occ = [{ seat: 'driver' as const, kind: 'adult' as const, belted: true }];
    expect(req(pre(occ, 'exit', [{ id: 'b', kind: 'bike', from: 'behind', intent: 'straight', state: 'approaching' }]))).toBe('stop_and_wait');
    expect(req(pre(occ, 'exit'))).toBe('proceed');
  });
  it('safe distance: close lead car → slow down; far → keep going (제19조 ①)', () => {
    const base = { templateId: 'straight_road' as const, nearIntersection: false, ego: { position: 'mid_road' as const, speedKmh: 50 } };
    expect(req(road({ ...base, vehicles: [{ id: 'l', kind: 'car', from: 'ahead', intent: 'straight', state: 'close_ahead' }] }))).toBe('slow_down');
    expect(req(road({ ...base, vehicles: [{ id: 'l', kind: 'car', from: 'ahead', intent: 'straight', state: 'far_ahead' }] }))).toBe('proceed');
  });
  it('rain: 80 km/h sign, wet road → limit is 64 (시행규칙 제19조 ② 1호 가목)', () => {
    const rs = (speed: number, weather: 'rain' | 'clear') =>
      road({ templateId: 'straight_road', nearIntersection: false, ego: { position: 'mid_road', speedKmh: speed }, signs: [{ kind: 'speed_limit', value: 80 }], conditions: { weather, time: 'day' } });
    expect(req(rs(80, 'rain'))).toBe('slow_down');
    expect(req(rs(64, 'rain'))).toBe('proceed');
    expect(req(rs(80, 'clear'))).toBe('proceed');
  });
  it('stop sign: moving → stop first; stopped and clear → proceed slowly; stopped with cross traffic → yield (제25조 ⑥, 제31조)', () => {
    const u = (position: 'approaching' | 'stopped_at_line', vehicles: ReturnType<typeof road>['vehicles'] = []) => road({ templateId: 'unsignal_intersection', ego: { position }, signals: { vehicle: 'none' }, signs: [{ kind: 'stop' }], vehicles });
    expect(req(u('approaching'))).toBe('stop_then_proceed');
    expect(req(u('stopped_at_line'))).toBe('proceed_slowly');
    expect(req(u('stopped_at_line', [{ id: 'v', kind: 'car', from: 'right', intent: 'straight', state: 'approaching' }]))).toBe('yield_then_proceed');
  });
  it('condition lines describe seats and the wet road in words (not colour only)', () => {
    const lines = conditionLines(pre([{ seat: 'rear_left', kind: 'adult', belted: false }]));
    expect(lines.join(' ')).toContain('뒷좌석 왼쪽');
    expect(lines.join(' ')).toContain('안 맴');
    const wet = conditionLines(road({ templateId: 'straight_road', conditions: { weather: 'rain', time: 'day' } }));
    expect(wet.join(' ')).toContain('노면이 젖어');
  });
  it('the scene model draws the cabin and rain; fastening does not move the car', () => {
    const m = buildScene(pre([{ seat: 'driver', kind: 'adult', belted: false }]));
    expect(m.cabin?.occupants.length).toBe(1);
    expect(egoMotion(m, 'fasten_seatbelts', true).path.every((p) => p.x === m.ego.x && p.y === m.ego.y)).toBe(true);
    expect(buildScene(road({ templateId: 'straight_road', conditions: { weather: 'rain', time: 'day' } })).rain).toBe(true);
  });
});

describe('content pack: every course zone is playable and new parts are wired', () => {
  const p = pack();
  it('no 준비 중 zones; start and prep have own scenes with action + reason + variant', () => {
    expect(p.zones.filter((z) => z.status === 'coming_soon')).toEqual([]);
    for (const z of ['start', 'prep']) {
      const sc = p.scenarios.filter((s) => s.zoneId === z);
      expect(sc.length).toBeGreaterThanOrEqual(2);
      for (const s of sc) {
        expect(s.review.label).toBe('개발용 예시');
        expect(s.questions.map((q) => q.kind)).toEqual(expect.arrayContaining(['action', 'reason']));
        expect(p.scenarios.some((o) => o.familyId !== s.familyId && o.conceptIds.some((c) => s.conceptIds.includes(c)))).toBe(true);
      }
    }
    expect(validatePack(p).errors).toEqual([]);
  });
  it('6 diagnosis questions, each checked against the rule engine of its scene', () => {
    expect(p.diagnosis.length).toBe(6);
    const broken = structuredClone(p);
    broken.diagnosis[0]!.correctChoiceId = broken.diagnosis[0]!.choices.find((c) => c.id !== broken.diagnosis[0]!.correctChoiceId)!.id;
    expect(validatePack(broken).errors.join(' ')).toMatch(/disagrees with rule engine/);
  });
  it('이론 도감 covers every §5 domain and every card links official bank items', () => {
    const domains = new Set(p.cards.map((c) => c.domain));
    for (const d of ['회전교차로', '고속도로', '주정차', '악조건', '운전자 의무', '사고와 차량관리', '면허·행정']) expect(domains.has(d)).toBe(true);
    expect(p.cards.length).toBeGreaterThanOrEqual(20);
    const items = bank().items.map((i) => ({ ...i, conceptIds: [...new Set([...i.conceptIds, ...extraConceptTags(i)])] }));
    for (const c of p.cards) expect(items.filter((i) => i.mediaStatus === 'ready' && i.conceptIds.some((k) => c.bankConceptIds.includes(k))).length, c.id).toBeGreaterThan(0);
  });
});

describe('legal review (AI 1차 대조, not a human expert review)', () => {
  const p = pack();
  it('every published scene has article + quote refs to sources that were opened, dated, and is labelled as needing an expert', () => {
    for (const s of p.scenarios.filter((x) => x.status === 'published')) {
      expect(s.legalReview?.status).toBe('ai_first_check_done');
      expect(s.legalReview?.checkedBy).toBe('AI 1차 대조');
      expect(s.legalReview?.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(s.review.factualStatus).toBe('ai_first_check_needs_expert');
    }
    expect(p.sources.filter((x) => x.verification !== 'fetched_and_checked').map((x) => x.id)).toEqual([]);
  });
  it('a scene without a legal check cannot be published; hiding it as 자료 점검 중 passes', () => {
    const bad = structuredClone(p);
    delete bad.scenarios[0]!.legalReview;
    expect(validatePack(bad).errors.join(' ')).toMatch(/published without a legal check/);
    bad.scenarios[0]!.status = 'withdrawn';
    bad.scenarios[0]!.withdrawnReason = '자료 점검 중';
    expect(validatePack(bad).errors.filter((e) => e.includes(bad.scenarios[0]!.id))).toEqual([]);
    const claimed = structuredClone(p);
    claimed.scenarios[0]!.review.factualStatus = 'reviewed';
    expect(validatePack(claimed).errors.join(' ')).toMatch(/human expert/);
  });
});
