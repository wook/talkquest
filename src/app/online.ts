import { useSyncExternalStore } from 'react';

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};
/** navigator.onLine as React state (평가는 온라인 전용, §15). */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine);
