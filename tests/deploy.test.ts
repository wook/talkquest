import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

describe('Heroku deploy configuration', () => {
  it('Procfile runs the node server', () => {
    expect(readFileSync('Procfile', 'utf8').trim()).toBe('web: node server.js');
  });
  it('engines.node matches .nvmrc (LTS major)', () => {
    const major = readFileSync('.nvmrc', 'utf8').trim();
    expect(pkg.engines.node).toBe(`${major}.x`);
  });
  it('heroku-postbuild builds with vite (available before devDependency pruning)', () => {
    expect(pkg.scripts['heroku-postbuild']).toBe('vite build');
    expect(pkg.devDependencies.vite).toBeTruthy();
  });
  it('every package the server imports at runtime is a production dependency', () => {
    const src = ['server.js', 'server/app.js', 'server/store.js', 'server/validation.js', 'server/static.js', 'server/rate-limit.js'].map((f) => readFileSync(f, 'utf8')).join('\n');
    const imported = [...src.matchAll(/(?:from|import\()\s*['"]([^'".][^'"]*)['"]/g)].map((m) => m[1]!).filter((x) => !x.startsWith('node:'));
    for (const name of new Set(imported)) expect(pkg.dependencies[name], name).toBeTruthy();
  });
  it('server listens on process.env.PORT and never hardcodes a database URL', () => {
    const s = readFileSync('server.js', 'utf8') + readFileSync('server/store.js', 'utf8');
    expect(s).toContain('process.env.PORT');
    expect(s).toContain('DATABASE_URL');
    expect(s).not.toMatch(/postgres(ql)?:\/\//);
  });
  it('dist and node_modules are not committed', () => {
    const gi = readFileSync('.gitignore', 'utf8');
    expect(gi).toMatch(/^dist\/$/m);
    expect(gi).toMatch(/^node_modules\/$/m);
  });
});
