/** Register the service worker in production; announce a waiting version via an event. */
export function registerSW(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const go = () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        const announce = (w: ServiceWorker | null) => {
          if (w && navigator.serviceWorker.controller) window.dispatchEvent(new CustomEvent('sq-update-ready', { detail: w }));
        };
        announce(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          w?.addEventListener('statechange', () => {
            if (w.state === 'installed') announce(w);
          });
        });
        setInterval(() => void reg.update().catch(() => {}), 60 * 60 * 1000);
      })
      .catch(() => {});
  };
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
}
