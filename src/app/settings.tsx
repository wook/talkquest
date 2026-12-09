import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getMeta, setMeta } from '../services/storage/repo';

export interface Settings {
  soundOn: boolean;
  /** 'system' follows prefers-reduced-motion */
  motion: 'system' | 'reduce' | 'full';
  ttsRate: number;
  micIntroSeen: boolean;
}

const DEFAULTS: Settings = { soundOn: true, motion: 'system', ttsRate: 0.9, micIntroSeen: false };

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reducedMotion: boolean;
}

const SettingsContext = createContext<Ctx>({ settings: DEFAULTS, update: () => {}, reducedMotion: false });

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [systemReduce, setSystemReduce] = useState(false);
  useEffect(() => {
    getMeta<Partial<Settings>>('settings', {}).then((s) => setSettings({ ...DEFAULTS, ...s })).catch(() => {});
    const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (mq) {
      setSystemReduce(mq.matches);
      const on = (e: MediaQueryListEvent) => setSystemReduce(e.matches);
      mq.addEventListener?.('change', on);
      return () => mq.removeEventListener?.('change', on);
    }
  }, []);
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      setMeta('settings', next).catch(() => {});
      return next;
    });
  }, []);
  const reducedMotion = settings.motion === 'reduce' || (settings.motion === 'system' && systemReduce);
  useEffect(() => {
    document.documentElement.dataset.motion = reducedMotion ? 'reduce' : 'full';
  }, [reducedMotion]);
  const value = useMemo(() => ({ settings, update, reducedMotion }), [settings, update, reducedMotion]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  return useContext(SettingsContext);
}
