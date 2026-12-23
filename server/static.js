import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { brotliCompressSync, gzipSync, constants as zc } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.txt']);

export function cacheControlFor(rel) {
  if (rel.startsWith('/assets/')) return 'public, max-age=31536000, immutable'; // content-hashed
  if (rel.startsWith('/media/')) return 'public, max-age=86400';
  if (rel === '/index.html' || rel === '/sw.js' || rel.endsWith('.webmanifest')) return 'no-cache';
  return 'public, max-age=3600';
}

function resolveSafe(root, rel) {
  let p;
  try {
    p = decodeURIComponent(rel);
  } catch {
    return null;
  }
  if (p.includes('\0')) return null;
  if (p === '/' || p === '') p = '/index.html';
  if (/\/\.|\.map$/.test(p)) return null; // no dotfiles, no source maps
  const abs = normalize(join(root, p));
  if (abs !== root && !abs.startsWith(root + sep)) return null; // traversal
  return { abs, rel: p };
}

/**
 * Serves the Vite build under a base path (mounted at /games/license).
 * Client routes (no file extension) fall back to index.html; a missing asset is a real 404 (never HTML).
 */
export function gameStatic(root) {
  const memo = new Map();
  const load = async (abs) => {
    const st = await stat(abs);
    if (!st.isFile()) throw new Error('not a file');
    let entry = memo.get(abs);
    if (!entry || entry.mtime !== st.mtimeMs) {
      entry = { body: await readFile(abs), gz: null, br: null, mtime: st.mtimeMs };
      memo.set(abs, entry);
    }
    return entry;
  };
  const send = (req, res, entry, abs, rel) => {
    const ext = extname(abs).toLowerCase();
    res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', cacheControlFor(rel));
    res.setHeader('Vary', 'Accept-Encoding');
    let body = entry.body;
    const accept = String(req.headers['accept-encoding'] || '');
    if (COMPRESSIBLE.has(ext) && body.length > 1024) {
      if (/\bbr\b/.test(accept)) {
        entry.br ??= brotliCompressSync(entry.body, { params: { [zc.BROTLI_PARAM_QUALITY]: 9 } });
        body = entry.br;
        res.setHeader('Content-Encoding', 'br');
      } else if (/\bgzip\b/.test(accept)) {
        entry.gz ??= gzipSync(entry.body, { level: 9 });
        body = entry.gz;
        res.setHeader('Content-Encoding', 'gzip');
      }
    }
    res.setHeader('Content-Length', String(body.length));
    res.status(200);
    return req.method === 'HEAD' ? res.end() : res.end(body);
  };
  return async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).set('Allow', 'GET, HEAD').end();
    const target = resolveSafe(root, req.path);
    if (!target) return res.status(404).type('text/plain').send('Not found');
    try {
      return send(req, res, await load(target.abs), target.abs, target.rel);
    } catch {
      // client-side route (e.g. /games/license/play/signal) → the SPA shell
      if (!extname(target.rel)) {
        const abs = join(root, 'index.html');
        try {
          return send(req, res, await load(abs), abs, '/index.html');
        } catch {
          return res.status(503).type('text/plain').send('Build missing');
        }
      }
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).type('text/plain').send('Not found');
    }
  };
}
