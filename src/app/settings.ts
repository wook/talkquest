import { useSyncExternalStore } from 'react';

export interface Settings {
  reducedMotion: boolean;
  largeText: boolean;
  carColor: number;
}
const KEY = 'bureung.settings';
const prefersReduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults = (): Settings => ({ reducedMotion: prefersReduced(), largeText: false, carColor: 0xff8a65 });

let current: Settings = (() => {
  try {
    return { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return defaults();
  }
})();
const listeners = new Set<() => void>();

export function setSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  localStorage.setItem(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}
export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

/** 차고: cosmetic colours unlocked by safe judgement and concept review (never by speed). */
export const CAR_COLORS = [
  { color: 0xff8a65, name: '살구색', need: 0 },
  { color: 0x4fc3f7, name: '하늘색', need: 1 },
  { color: 0xffd54f, name: '병아리색', need: 3 },
  { color: 0x81c784, name: '새싹색', need: 5 },
  { color: 0xba68c8, name: '보라색', need: 8 },
];
