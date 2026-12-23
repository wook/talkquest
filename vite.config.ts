import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

/** Game lives under /games/license/ — Vite base and the router basename must match (guide §11). */
export const BASE = '/games/license/';

/** CSP meta only in the production build (Vite dev uses an inline React-refresh preamble). */
function cspMeta(): Plugin {
  const csp =
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'";
  return {
    name: 'license-csp',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`),
  };
}

/**
 * PWA (guide §15): emits sw.js with the app-shell list and a cache name that includes the ContentPack version
 * and a hash of the shell, so a new pack or build replaces the old cache. AdminPage is left out of the shell.
 */
function serviceWorker(): Plugin {
  return {
    name: 'license-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const pack = JSON.parse(readFileSync(new URL('./content/license/packs/dev-example-v1.json', import.meta.url), 'utf8')) as { version: string };
      // Phaser (≈1.2 MB) is not precached: it stays lazy and is cached at runtime when a road scene first opens
      const files = Object.keys(bundle).filter((f) => /^assets\/.+\.(js|css)$/.test(f) && !/AdminPage|phaser/.test(f));
      const shell = ['', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', ...files].map((f) => BASE + f);
      const build = createHash('sha256').update(files.sort().join('|')).digest('hex').slice(0, 10);
      const src = readFileSync(new URL('./scripts/sw-template.js', import.meta.url), 'utf8')
        .replace('__CACHE_NAME__', `bureung-shell-${pack.version}-${build}`)
        .replace('__SHELL_LIST__', JSON.stringify(shell));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

export default defineConfig({
  base: BASE,
  plugins: [react(), cspMeta(), serviceWorker()],
  build: {
    sourcemap: false,
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/phaser') ? 'phaser' : undefined) } },
  },
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
