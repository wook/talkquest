import { describe, expect, it } from 'vitest';
import { buildScene, egoMotion } from '../src/game/layout.ts';
import { pack, road } from './helpers.ts';

describe('scene model matches RoadState (picture = conditions)', () => {
  it('draws exactly the pedestrians, vehicles and signals in the state, for every scenario', () => {
    for (const s of pack().scenarios) {
      const m = buildScene(s.roadState);
      const peds = s.roadState.crosswalks.reduce((n, c) => n + c.pedestrians.length, 0);
      expect(m.actors.filter((a) => a.type === 'pedestrian').length, s.id).toBe(peds);
      expect(m.actors.filter((a) => a.type !== 'pedestrian' && a.type !== 'officer').length, s.id).toBe(s.roadState.vehicles.length);
      expect(m.crosswalks.length, s.id).toBe(s.roadState.crosswalks.length);
      const main = m.signals.find((x) => x.kind === 'main');
      if (s.roadState.templateId === 'signal_intersection') expect(main?.state, s.id).toBe(s.roadState.signals.vehicle);
      else expect(main, s.id).toBeUndefined();
      expect(!!m.signals.find((x) => x.kind === 'rightTurn'), s.id).toBe(s.roadState.signals.rightTurn !== 'none' && s.roadState.templateId === 'signal_intersection');
      expect(m.schoolZone).toBe(s.roadState.zone === 'school');
      for (const a of m.actors) expect(a.y, `${s.id}/${a.id} visible`).toBeLessThanOrEqual(300);
    }
  });
  it('wrong choices freeze before the conflict; stop actions end at the stop point', () => {
    const m = buildScene(road({ signals: { vehicle: 'red' } }));
    expect(egoMotion(m, 'speed_through', false).freeze).toBe(true);
    const stop = egoMotion(m, 'stop_and_wait', true);
    expect(stop.path[stop.path.length - 1]).toEqual(m.egoStop);
  });
});
