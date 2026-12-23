// npm run perf:check [distDir] — guide §18 쾌적함: 첫 전송량 ~8MB 이하, Phaser 지연 로딩.
// Sums what the first page load fetches (index.html + entry/preloaded JS + CSS + manifest + icon), raw and gzip,
// and fails if Phaser is on the first-load path or the budget is exceeded.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = process.argv[2] || 'dist';
const BASE = '/games/license/';
const BUDGET = 8 * 1024 * 1024;
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('http'));
const files = ['index.html', ...refs.map((u) => u.replace(BASE, '').replace(/^\.\//, ''))].filter((f, i, a) => a.indexOf(f) === i && existsSync(join(dist, f)));
let raw = 0;
let gz = 0;
const rows = [];
for (const f of files) {
  const b = readFileSync(join(dist, f));
  const g = gzipSync(b, { level: 9 }).length;
  raw += b.length;
  gz += g;
  rows.push(`${f.padEnd(48)} ${String(b.length).padStart(9)} raw ${String(g).padStart(8)} gz`);
}
const lazy = readdirSync(join(dist, 'assets')).filter((f) => !files.includes(`assets/${f}`));
const lazySize = lazy.reduce((n, f) => n + statSync(join(dist, 'assets', f)).size, 0);
console.log(rows.join('\n'));
console.log(`first load: ${(raw / 1024).toFixed(0)} KiB raw, ${(gz / 1024).toFixed(0)} KiB gzip (budget ${BUDGET / 1024 / 1024} MiB)`);
console.log(`lazy chunks (${lazy.length}): ${lazy.join(', ')} — ${(lazySize / 1024).toFixed(0)} KiB raw`);
let failed = false;
if (files.some((f) => /phaser/i.test(f))) {
  console.error('FAIL: Phaser is on the first-load path (must be lazy-loaded)');
  failed = true;
}
if (raw > BUDGET) {
  console.error('FAIL: first load exceeds the 8 MiB budget');
  failed = true;
}
if (!lazy.some((f) => /phaser/i.test(f))) {
  console.error('FAIL: no lazy Phaser chunk found');
  failed = true;
}
process.exit(failed ? 1 : 0);
