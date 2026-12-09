import { useEffect, useState } from 'react';
import { Button } from '../components/ui';

/** Shows "업데이트" only outside missions/reviews; never reloads by itself. */
export function UpdateBanner({ hidden }: { hidden: boolean }) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    const on = (e: Event) => setWaiting((e as CustomEvent<ServiceWorker>).detail);
    window.addEventListener('sq-update-ready', on);
    return () => window.removeEventListener('sq-update-ready', on);
  }, []);
  if (!waiting || hidden) return null;
  return (
    <div className="update" role="status">
      새 버전이 있어요. 기록은 그대로예요.
      <Button
        onClick={() => {
          navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
          waiting.postMessage('SKIP_WAITING');
        }}
      >
        업데이트
      </Button>
    </div>
  );
}
