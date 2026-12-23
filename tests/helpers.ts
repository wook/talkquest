import { readFileSync } from 'node:fs';
import type { ContentPack, QuestionBank, RoadState } from '../shared/license/types.ts';

export const pack = (): ContentPack => JSON.parse(readFileSync(new URL('../content/license/packs/dev-example-v1.json', import.meta.url), 'utf8'));
export const bank = (): QuestionBank => JSON.parse(readFileSync(new URL('../content/license/bank/koroad-2026-11-30.json', import.meta.url), 'utf8'));

export function road(overrides: Omit<Partial<RoadState>, 'ego' | 'signals'> & { ego?: Partial<RoadState['ego']>; signals?: Partial<RoadState['signals']> } = {}): RoadState {
  const base: RoadState = {
    templateId: 'signal_intersection',
    driveSide: 'right',
    ego: { approach: 'S', intent: 'straight', position: 'before_stop_line', speedKmh: 20, turnSignal: 'none' },
    signals: { vehicle: 'green', rightTurn: 'none', leftArrow: 'none' },
    crosswalks: [],
    vehicles: [],
    signs: [],
    exitClear: true,
    zone: 'none',
    conditions: { weather: 'clear', time: 'day' },
    nearIntersection: true,
  };
  return { ...base, ...overrides, ego: { ...base.ego, ...(overrides.ego ?? {}) }, signals: { ...base.signals, ...(overrides.signals ?? {}) } } as RoadState;
}
