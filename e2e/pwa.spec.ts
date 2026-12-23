import { expect, test } from '@playwright/test';

test('PWA: manifest + worker scoped to /games/license/, shell cached, API never cached, offline shows the shell', async ({ page, context, request }) => {
  const m = await request.get('/games/license/manifest.webmanifest');
  expect(m.status()).toBe(200);
  const manifest = await m.json();
  expect(manifest.scope).toBe('/games/license/');
  expect(manifest.start_url).toBe('/games/license/');
  const sw = await request.get('/games/license/sw.js');
  expect(sw.headers()['cache-control']).toBe('no-cache');
  expect(await sw.text()).toMatch(/bureung-shell-dev-example-v\d+-[0-9a-f]{10}/);

  await page.goto('/games/license/');
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(new URL(scope).pathname).toBe('/games/license/');
  await page.reload(); // now controlled
  await expect(page.getByRole('heading', { name: '120분 코스 지도' })).toBeVisible();
  const cached = await page.evaluate(async () => {
    const out: string[] = [];
    for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(new URL(r.url).pathname);
    return out;
  });
  expect(cached).toContain('/games/license/index.html');
  expect(cached.some((p) => p.startsWith('/api/'))).toBe(false);
  expect(cached.some((p) => p.includes('/media/'))).toBe(false);

  await context.setOffline(true);
  await page.goto('/games/license/exam');
  await expect(page.getByTestId('offline')).toBeVisible();
  await context.setOffline(false);
});
