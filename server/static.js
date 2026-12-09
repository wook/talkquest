import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { brotliCompressSync, gzipSync, constants as zc } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt']);

export function cacheControlFor(urlPath) {
  if (urlPath.startsWith('/assets/')) return 'public, max-age=31536000, immutable'; // content-hashed
  if (urlPath === '/' || urlPath.endsWith('.html') || urlPath === '/sw.js' || urlPath.endsWith('.webmanifest')) return 'no-cache';
  return 'public, max-age=3600';
}

function resolveSafe(root, urlPath) {
  let p;
  try {
    p = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (p.includes('\0')) return null;
  if (p === '/' || p === '') p = '/index.html';
  if (/\/\.|\.map$/.test(p)) return null; // no dotfiles, no source maps
  const abs = normalize(join(root, p));
  if (abs !== root && !abs.startsWith(root + sep)) return null; // traversal
  return { abs, urlPath: p };
}

/**
 * Static middleware for the Vite build. Hash routing means only "/" maps to index.html;
 * a missing asset is a real 404 (never rewritten to index.html with 200).
 */
export function staticFiles(root) {
  const memo = new Map();
  return async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const target = resolveSafe(root, req.path);
    if (!target) return res.status(404).type('text/plain').send('Not found');
    let entry;
    try {
      const st = await stat(target.abs);
      if (!st.isFile()) throw new Error('not a file');
      entry = memo.get(target.abs);
      if (!entry || entry.mtime !== st.mtimeMs) {
        entry = { body: await readFile(target.abs), gz: null, br: null, mtime: st.mtimeMs };
        memo.set(target.abs, entry);
      }
    } catch {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).type('text/plain').send('Not found');
    }
    const ext = extname(target.abs).toLowerCase();
    res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', cacheControlFor(target.urlPath));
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
}
