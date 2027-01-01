// A static file server for the exported site (`out/`), shared by the terrain benchmark and the visual regression run.
// Production cache headers (public/_headers, Caddy) and gzip for text, so loads here behave like the deployed app.
//
//   const { server, base } = await serveStatic(root);                  // one directory
//   const { server, base } = await serveStatic([out, { prefix: '/grid', dir: '/data/tiles/grid' }, publicDir]);
//
// `{ tls: { key, cert } }` serves HTTP/2, as prod does; `{ upstream: { base, cache } }` answers what no root has from that site
// (kept in `cache`), for data that is only on prod (scripts/first-load.mjs).
// `{ dataDelayMs }` holds every file but the code back that long, as a distant server would (scripts/smoothness.mjs).
// Roots are tried in order; the first that has the file answers. A `{ prefix, dir }` root maps a URL folder onto a directory
// elsewhere (the data that is not in git: `data/tiles/grid` is served as `/grid`). A plain directory maps the URL path as is.
import fs from 'node:fs';
import http from 'node:http';
import http2 from 'node:http2';
import path from 'node:path';
import zlib from 'node:zlib';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.geojson': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.geojson', '.svg', '.txt']);

/** Cache headers like production (public/_headers, Caddy): the shell revalidates, hashed assets are immutable, data lasts a day. */
function cacheControl(urlPath, ext) {
  if (ext === '.html' || urlPath === '/' || urlPath === '/sw.js') return 'public, max-age=0, must-revalidate';
  if (urlPath.startsWith('/_next/') || ext === '.js' || ext === '.css') return 'public, max-age=31536000, immutable';
  return 'public, max-age=86400';
}

/** The file a URL path names under one root, or null. `.html` is tried for a bare path, as a static host does. */
export function resolveIn(root, urlPath) {
  const entry = typeof root === 'string' ? { prefix: '', dir: root } : root;
  if (entry.prefix && urlPath !== entry.prefix && !urlPath.startsWith(`${entry.prefix}/`)) return null;
  const dir = path.resolve(entry.dir);
  let file = path.join(dir, path.normalize(urlPath.slice(entry.prefix.length)));
  if (file !== dir && !file.startsWith(dir + path.sep)) return null;
  if (!fs.existsSync(file) && fs.existsSync(`${file}.html`)) file += '.html';
  return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

/** A file from the upstream site, fetched once into its cache folder; null when the site does not have it. */
async function fromUpstream({ base, cache }, url) {
  const { pathname, search } = new URL(url, 'http://x');
  const file = path.join(cache, encodeURIComponent(pathname.slice(1) + search).replaceAll('%2F', '__') + path.extname(pathname));
  if (fs.existsSync(file)) return file;
  const res = await fetch(base + pathname + search).catch(() => null);
  if (!res?.ok) return null;
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

/** Grid files already reported missing: each is said once a run, however many servers and pages ask. */
const gaps = new Set();

export function serveStatic(roots, { tls, upstream, dataDelayMs = 0 } = {}) {
  const list = Array.isArray(roots) ? roots : [roots];
  const gz = new Map();
  const servesGrid = list.some((root) => root.prefix === '/grid');
  const handle = async (req, res) => {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (urlPath.endsWith('/')) urlPath += 'index.html';
    let file = null;
    for (const root of list) if ((file = resolveIn(root, urlPath))) break;
    if (!file && upstream) file = await fromUpstream(upstream, req.url);
    if (!file) {
      // The page only reports a bare 404 and draws nothing, which reads like a fault in the change under test.
      if (servesGrid && urlPath.startsWith('/grid/') && !gaps.has(urlPath)) {
        gaps.add(urlPath);
        console.warn(`DATA GAP ${urlPath} is not in this machine's data/tiles (published apart from git): nothing from it is drawn, so no check here covers it.`);
      }
      return void res.writeHead(404).end('not found');
    }
    if (dataDelayMs && !urlPath.startsWith('/_next/')) await new Promise((r) => setTimeout(r, dataDelayMs));
    const ext = path.extname(file);
    const headers = { 'Content-Type': MIME[ext] ?? 'application/octet-stream', 'Cache-Control': cacheControl(urlPath === '/index.html' ? '/' : urlPath, ext) };
    const stat = fs.statSync(file);
    headers.ETag = `"${stat.size}-${stat.mtimeMs}"`;
    if (req.headers['if-none-match'] === headers.ETag) return void res.writeHead(304, headers).end();
    headers['Accept-Ranges'] = 'bytes';
    // HTTP Range requests: answer 206 with just those bytes, like Caddy does.
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (range && (range[1] || range[2]) && !COMPRESSIBLE.has(ext)) {
      const start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) return void res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end();
      headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
      headers['Content-Length'] = end - start + 1;
      res.writeHead(206, headers);
      return void fs.createReadStream(file, { start, end }).pipe(res);
    }
    let body = fs.readFileSync(file);
    if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
      if (!gz.has(file)) gz.set(file, zlib.gzipSync(body));
      body = gz.get(file);
      headers['Content-Encoding'] = 'gzip';
    }
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers).end(body);
  };
  const server = tls ? http2.createSecureServer({ ...tls, allowHTTP1: true }, handle) : http.createServer(handle);
  const scheme = tls ? 'https' : 'http';
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, base: `${scheme}://127.0.0.1:${server.address().port}` })));
}
