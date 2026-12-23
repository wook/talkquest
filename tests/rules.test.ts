import { describe, expect, it } from 'vitest';
import { evaluateRules, conditionLines } from '../shared/license/rules.ts';
import { validatePack } from '../shared/license/validate.ts';
import { pack, road } from './helpers.ts';

const req = (s: Parameters<typeof evaluateRules>[0]) => evaluateRules(s).required;

describe('rule engine: pairs that differ in ONE condition give different answers (guide §18)', () => {
  it('right turn on red: not yet stopped → stop first; already stopped and clear → proceed slowly', () => {
    const moving = road({ ego: { intent: 'right' }, signals: { vehicle: 'red' } });
    const stopped = road({ ego: { intent: 'right', position: 'stopped_at_line' }, signals: { vehicle: 'red' } });
    expect(req(moving)).toBe('stop_then_proceed');
    expect(req(stopped)).toBe('proceed_slowly');
  });
  it('stopped on red, pedestrian waiting on the near crosswalk → wait', () => {
    const s = road({ ego: { intent: 'right', position: 'stopped_at_line' }, signals: { vehicle: 'red' }, crosswalks: [{ id: 'c', location: 'near', signal: 'green', pedestrians: ['waiting_to_cross'] }] });
    expect(req(s)).toBe('stop_and_wait');
  });
  it('right-turn signal red overrides a green main signal; green arrow allows the turn', () => {
    expect(req(road({ ego: { intent: 'right' }, signals: { vehicle: 'green', rightTurn: 'red' } }))).toBe('stop_and_wait');
    expect(req(road({ ego: { intent: 'right' }, signals: { vehicle: 'red', rightTurn: 'green' } }))).toBe('proceed_slowly');
  });
  it('pedestrian crossing after the turn vs walking away', () => {
    const crossing = road({ ego: { intent: 'right' }, crosswalks: [{ id: 'c', location: 'after_turn', signal: 'green', pedestrians: ['crossing'] }] });
    const away = road({ ego: { intent: 'right' }, crosswalks: [{ id: 'c', location: 'after_turn', signal: 'green_flashing', pedestrians: ['walking_away'] }] });
    expect(req(crossing)).toBe('stop_and_wait');
    expect(req(away)).toBe('proceed_slowly');
  });
  it('green with a blocked exit must not enter; green with space proceeds', () => {
    expect(req(road({ exitClear: false }))).toBe('stop_and_wait');
    expect(req(road({ exitClear: true }))).toBe('proceed');
  });
  it('yellow before the line stops, yellow inside the intersection clears it', () => {
    expect(req(road({ signals: { vehicle: 'yellow' } }))).toBe('stop_and_wait');
    expect(req(road({ signals: { vehicle: 'yellow' }, ego: { position: 'in_intersection' } }))).toBe('proceed');
  });
  it('flashing red vs flashing yellow', () => {
    expect(req(road({ signals: { vehicle: 'flashing_red' } }))).toBe('stop_then_proceed');
    expect(req(road({ signals: { vehicle: 'flashing_yellow' } }))).toBe('proceed_slowly');
  });
  it('police officer instruction beats the signal', () => {
    expect(req(road({ signals: { vehicle: 'green' }, officer: { present: true, gesture: 'stop' } }))).toBe('stop_and_wait');
    expect(req(road({ signals: { vehicle: 'red' }, officer: { present: true, gesture: 'go' } }))).toBe('proceed_slowly');
  });
  it('unsignalized: same-time car on the right → yield; on the left → proceed slowly', () => {
    const base = { templateId: 'unsignal_intersection' as const, signals: { vehicle: 'none' as const } };
    expect(req(road({ ...base, vehicles: [{ id: 'v', kind: 'car', from: 'right', intent: 'straight', state: 'arriving_same_time' }] }))).toBe('yield_then_proceed');
    expect(req(road({ ...base, vehicles: [{ id: 'v', kind: 'car', from: 'left', intent: 'straight', state: 'arriving_same_time' }] }))).toBe('proceed_slowly');
  });
  it('school zone unsignalized crosswalk with nobody → stop; same crosswalk outside the zone → proceed', () => {
    const cw = [{ id: 'c', location: 'midblock' as const, signal: 'none' as const, pedestrians: [] }];
    expect(req(road({ templateId: 'school_zone', zone: 'school', crosswalks: cw, nearIntersection: false }))).toBe('stop_then_proceed');
    expect(req(road({ templateId: 'straight_road', zone: 'none', crosswalks: cw, nearIntersection: false }))).toBe('proceed');
  });
  it('ambulance near an intersection vs on an open road', () => {
    const amb = [{ id: 'a', kind: 'ambulance' as const, from: 'behind' as const, intent: 'straight' as const, state: 'approaching' as const, sirenOn: true }];
    expect(req(road({ templateId: 'straight_road', vehicles: amb, nearIntersection: true }))).toBe('avoid_intersection_stop');
    expect(req(road({ templateId: 'straight_road', vehicles: amb, nearIntersection: false }))).toBe('pull_right_yield');
  });
  it('lane change: solid white keeps the lane, dashed allows it', () => {
    expect(req(road({ templateId: 'straight_road', ego: { intent: 'lane_change_left' }, laneMarking: 'solid_white', nearIntersection: false }))).toBe('keep_lane');
    expect(req(road({ templateId: 'straight_road', ego: { intent: 'lane_change_left' }, laneMarking: 'dashed', nearIntersection: false }))).toBe('change_lane_with_signal');
  });
  it('speeding through and honking are never allowed', () => {
    const e = evaluateRules(road());
    expect(e.forbidden).toContain('speed_through');
    expect(e.forbidden).toContain('horn_and_go');
  });
  it('conditions are described in text, not only colour', () => {
    const lines = conditionLines(road({ signals: { vehicle: 'red' } }));
    expect(lines.join(' ')).toMatch(/적색 ● \(정지\)/);
    expect(lines.join(' ')).toMatch(/우회전 신호등: 설치되지 않음/);
  });
});

describe('content pack (개발용 예시)', () => {
  it('validates: every action answer agrees with the rule engine, every scene has a variant', () => {
    const v = validatePack(pack());
    expect(v.errors).toEqual([]);
    expect(v.stats.scenarios).toBeGreaterThanOrEqual(12);
    expect(v.stats.proceedAnswers).toBeGreaterThanOrEqual(8); // not everything is "stop"
  });
  it('includes the right-turn scenario set from guide §7', () => {
    const ids = pack().scenarios.map((s) => s.id);
    for (const id of ['sig-red-right-moving', 'sig-right-signal-red', 'sig-green-right-ped-after', 'sig-red-right-ped-waiting', 'sig-green-blocked']) expect(ids).toContain(id);
  });
  it('rejects a scenario whose answer disagrees with the drawn conditions', () => {
    const p = pack();
    const s = p.scenarios.find((x) => x.id === 'sig-green-clear')!;
    s.roadState.exitClear = false; // drawn road now blocked, answer still "proceed"
    expect(validatePack(p).errors.some((e) => e.includes('disagrees with rule engine'))).toBe(true);
  });
  it('rejects answer-count / unknown choice / forbidden wording problems', () => {
    const p = pack();
    p.scenarios[0]!.answers[0]!.correctChoiceIds = ['zz'];
    p.scenarios[1]!.title = '합격 보장 코스';
    const errs = validatePack(p).errors.join('\n');
    expect(errs).toMatch(/not a choice/);
    expect(errs).toMatch(/forbidden phrase/);
  });
  it('keeps the official blueprint unverified (실전 모의고사 locked)', () => {
    const b = pack().blueprint;
    expect(b.blueprintStatus).toBe('pending_verification');
    expect(b.groups).toEqual([]);
    expect(b.scoringPolicy).toBeNull();
  });
});
