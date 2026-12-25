// First load: what a cold first visit costs (docs/ops/first-load.md).
//
//   node scripts/first-load.mjs                         serve out/ (+ the data not in git) like prod; desktop and fast 4G, 3 runs each
//   node scripts/first-load.mjs --base https://footsteps.willhs.me      the same against a running site (prod)
//   node scripts/first-load.mjs --profiles desktop --runs 5 --query 'year=1900' --json out.json --label after
//   node scripts/first-load.mjs --base https://footsteps.willhs.me --no-marks   a build without the marks: first people = images in
//   node scripts/first-load.mjs --app ../old-out          serve another build
//   node scripts/first-load.mjs --compare ../old-out --profiles phone --runs 7 --h2    old and new, run by run in turn
//     --h2            serve over HTTP/2 (prod does; HTTP/1.1's six connections are not what a visitor gets)
//     --upstream URL  take what this checkout lacks (the colour pyramid, past-water frames) from that site, once
//     --until groups  time the first groups on the map, for a link that opens zoomed in (default: the first people)
//     --settle 40     keep each page open this many seconds more, so total bytes cover what loads afterwards (compare the lists)
//   node scripts/first-load.mjs --flags                  flag sweep: each opt-in loads its code, the default first load does not
//     (add --serve-extra /terrain/detail=DIR with the pyramid's manifest.png and ref.webp from prod for ?terrain_tiles=1)
//
// Each run opens a new browser context (empty HTTP cache, no service worker) on the real GPU and records:
//   - bytes on the wire by kind (JS, data images, other) and JS parsed (decoded) bytes, to first people and in total;
//   - requests that went over the network before first people, and the longest main-thread task before it;
//   - first globe frame and first people drawn: the app's User Timing marks (lib/firstLoadMarks.ts);
//     a site without them (prod before this landed) `--no-marks` uses `peopleImage`: when the opening years' people images were in;
//   - FCP, long tasks (> 50 ms) before first people: count, longest, blocking time (sum of each beyond 50 ms).
// Profiles: desktop = no throttling; fast4g = 9 Mbps down, 1.5 Mbps up, 150 ms RTT, 4x CPU slowdown (DevTools' Fast 4G
// network with Lighthouse's mobile CPU factor); phone = fast4g on a mid-range phone's screen and memory (390x844 at 3x, touch,
// 4 GB). CPU slowdown does not reach web workers. Medians (and the lowest and highest run) are printed as a markdown table.
import { chromium } from '@playwright/test';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveStatic } from './static-server.mjs';
import { dataRoots, findDataRoot, VIEWPORT } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GPU_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const FAST_4G = { downloadThroughput: (9_000_000 / 8), uploadThroughput: (1_500_000 / 8), latency: 150, cpu: 4 };
const PROFILES = {
  desktop: {},
  fast4g: { net: FAST_4G },
  phone: { net: FAST_4G, context: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, memoryGb: 4 },
};
const MARKS = { globe: 'footsteps:first-globe', people: 'footsteps:first-people', groups: 'footsteps:first-groups' };

/**
 * Flag sweep: each opt-in feature's code must arrive with its flag (and view) and not on a default visit.
 * `marker` is a string that survives minification in the feature's own chunk (a layerName, a test id, a label).
 */
const SWEEP = [
  { id: 'close-up 3D', query: 'year=-3000&lat=25.7&lon=32.6&zoom=9', marker: 'Close3DLayer' },
  { id: 'shelters', query: 'year=1500&lat=9.0&lon=38.7&zoom=10', marker: 'Close3DLayer' },
  { id: '3D person', query: 'year=-1000&lat=41.9&lon=12.5&zoom=12.8', marker: 'avatar-3d' },
  { id: 'sharper terrain', query: 'year=-1000&lat=41.9&lon=12.5&zoom=5', marker: 'TerrainDetailLayer' },
  { id: 'trees', query: 'year=-3000&lat=25.7&lon=32.6&zoom=9', marker: 'TreeLayer' },
  { id: 'smoke', query: 'year=-3000&lat=25.7&lon=32.6&zoom=9', marker: 'SmokeLayer' },
  { id: 'three.js', query: 'year=-1000&lat=41.9&lon=12.5&zoom=12.8', marker: 'WebGLRenderer' },
  { id: '?bar=old', query: 'bar=old', marker: 'time-overview' },
];

// ---- arguments ------------------------------------------------------------------------------------
const argv = process.argv.slice(2);
const opts = { profiles: 'desktop,fast4g', runs: '3', query: '', timeout: '90000' };
const flags = new Set();
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) throw new Error(`Unexpected argument ${a}`);
  const key = a.slice(2);
  if (['flags', 'headed', 'no-marks', 'h2'].includes(key)) flags.add(key);
  else opts[key] = argv[++i];
}

// ---- in-page recorder, installed before any page script ----------------------------------------------
function installRecorder() {
  const rec = (window.__firstLoad = { long: [] });
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) rec.long.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
  // When the stats panel first counts the whole map's groups (or cells): the whole year is built. To the nearest 100 ms.
  const counting = setInterval(() => {
    if (!/whole map\s*[1-9]/.test(document.querySelector('main')?.textContent ?? '')) return;
    rec.wholeMap = performance.now();
    clearInterval(counting);
  }, 100);
}

const kindOf = (url) => {
  const p = new URL(url).pathname;
  if (/\.(m?js)$/.test(p)) return 'js';
  if (p.startsWith('/grid/')) return 'people';
  if (p.startsWith('/terrain/')) return 'earth';
  if (/elevation-tiles-prod/.test(url)) return 'dem';
  if (/\.(webp|png|jpe?g)$/.test(p)) return 'images';
  return 'other';
};

/** One cold load. Returns the run's numbers (ms from navigation start, bytes). */
async function measure(browser, url, profile, timeout) {
  const context = await browser.newContext({ viewport: VIEWPORT, ...profile.context, serviceWorkers: 'block' });
  await context.addInitScript(installRecorder);
  if (profile.memoryGb) await context.addInitScript((gb) => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => gb }), profile.memoryGb);
  const load = os.loadavg()[0];
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
  await cdp.send('Network.clearBrowserCache');
  if (profile.net) {
    const { cpu, ...net } = profile.net;
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...net });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  }
  const done = []; // { url, kind, bytes, start, end (epoch ms) }
  const pending = [];
  page.on('requestfinished', (r) =>
    pending.push(
      r.sizes().then((s) => {
        const t = r.timing();
        // responseEnd is -1 for an answer from the HTTP cache (a worker's fetch joining a preload): no time of its own.
        done.push({ url: r.url(), kind: kindOf(r.url()), bytes: Math.max(0, s.responseBodySize) + Math.max(0, s.responseHeadersSize), start: t.startTime, end: t.responseEnd >= 0 ? t.startTime + t.responseEnd : null });
      }, () => {}),
    ),
  );

  await page.goto(url, { waitUntil: 'commit', timeout });
  // A site without the marks (`--no-marks`: prod before they landed) is read when the network settles.
  const marksIn = flags.has('no-marks')
    ? false
    : await page.waitForFunction((m) => performance.getEntriesByName(m).length > 0, MARKS[until], { timeout, polling: 100 }).then(() => true, () => false);
  // Let the rest of the first view (neighbour years, lookups) arrive, then read everything.
  await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1000 * (1 + Number(opts.settle ?? 0)));
  await Promise.all(pending);
  const inPage = await page.evaluate((m) => {
    const at = (name) => performance.getEntriesByName(name)[0]?.startTime ?? null;
    const res = performance.getEntriesByType('resource');
    const scripts = res.filter((e) => /\.m?js(\?|$)/.test(e.name));
    const nav = performance.getEntriesByType('navigation')[0];
    return {
      timeOrigin: performance.timeOrigin,
      globe: at(m.globe),
      drawn: at(m.people),
      people: at(m.until),
      fcp: at('first-contentful-paint'),
      dcl: nav?.domContentLoadedEventEnd ?? null,
      scripts: scripts.map((e) => ({ name: e.name, decoded: e.decodedBodySize, wire: e.transferSize, end: e.responseEnd })),
      long: window.__firstLoad?.long ?? [],
      wholeMap: window.__firstLoad?.wholeMap ?? null,
    };
  }, { globe: MARKS.globe, people: MARKS.people, until: MARKS[until] });
  await context.close();

  // Without marks: when the opening years' people images (the first two; the worker fetches them) were in.
  const imageEnd = new Map();
  for (const r of done) if (/\/grid\/humans_/.test(r.url) && r.end != null) imageEnd.set(r.url, Math.min(imageEnd.get(r.url) ?? Infinity, r.end - inPage.timeOrigin));
  const peopleEnds = [...imageEnd.values()].sort((a, b) => a - b);
  const peopleImage = peopleEnds.length ? peopleEnds[Math.min(1, peopleEnds.length - 1)] : null;
  const firstPeople = inPage.people ?? peopleImage;
  const cut = firstPeople == null ? Infinity : inPage.timeOrigin + firstPeople;
  const sum = (rows, pred = () => true) => rows.filter(pred).reduce((n, r) => n + r.bytes, 0);
  const early = done.filter((r) => r.end != null && r.end <= cut);
  const longBefore = inPage.long.filter((l) => firstPeople == null || l.start < firstPeople);
  return {
    load,
    marks: marksIn,
    globe: inPage.globe,
    people: inPage.people,
    drawn: inPage.drawn, // the first people, also when timing the groups (the firelight that stands in until they are in)
    wholeMap: inPage.wholeMap, // only if it came before the page was closed (--settle keeps it open longer)
    peopleImage,
    fcp: inPage.fcp,
    dcl: inPage.dcl,
    jsWire: inPage.scripts.filter((s) => s.end <= (firstPeople ?? Infinity)).reduce((n, s) => n + s.wire, 0),
    jsParsed: inPage.scripts.filter((s) => s.end <= (firstPeople ?? Infinity)).reduce((n, s) => n + s.decoded, 0),
    jsFiles: inPage.scripts.filter((s) => s.end <= (firstPeople ?? Infinity)).length,
    wireToPeople: sum(early),
    requestsToPeople: done.filter((r) => r.bytes > 0 && r.start <= cut).length,
    peopleBytes: sum(early, (r) => r.kind === 'people'),
    earthBytes: sum(early, (r) => r.kind === 'earth'),
    wireTotal: sum(done),
    jsWireTotal: sum(done, (r) => r.kind === 'js'),
    longCount: longBefore.length,
    longMax: Math.max(0, ...longBefore.map((l) => l.duration)),
    blocking: longBefore.reduce((n, l) => n + Math.max(0, l.duration - 50), 0),
    requests: done.map(({ url, kind, bytes, start, end }) => ({ url, kind, bytes, from: Math.round(start - inPage.timeOrigin), at: end == null ? null : Math.round(end - inPage.timeOrigin) })),
    errors,
  };
}

const median = (xs) => {
  const v = xs.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
const METRICS = ['load', 'globe', 'drawn', 'people', 'wholeMap', 'peopleImage','fcp', 'dcl', 'jsWire', 'jsParsed', 'jsFiles', 'wireToPeople', 'requestsToPeople', 'peopleBytes', 'earthBytes', 'wireTotal', 'jsWireTotal', 'longCount', 'longMax', 'blocking'];
/** One build's runs as the median, lowest and highest of each number. */
function summarise(runs) {
  const of = (pick) => Object.fromEntries(METRICS.map((k) => {
    const v = runs.map((r) => r[k]).filter((x) => x != null && Number.isFinite(x));
    return [k, v.length ? pick(v) : null];
  }));
  return { marks: runs.every((r) => r.marks), median: of(median), min: of((v) => Math.min(...v)), max: of((v) => Math.max(...v)) };
}
const kb = (b) => (b == null ? '–' : `${(b / 1024).toFixed(0)} KiB`);
const ms = (t) => (t == null ? '–' : `${(t / 1000).toFixed(2)} s`);

/** A throwaway certificate for `--h2`, and the hash that makes Chrome trust it (and so cache what it serves). */
function localCertificate() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'first-load-tls-'));
  const [key, cert] = [path.join(dir, 'key.pem'), path.join(dir, 'cert.pem')];
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  const tls = { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
  const spki = new crypto.X509Certificate(tls.cert).publicKey.export({ type: 'spki', format: 'der' });
  fs.rmSync(dir, { recursive: true });
  return { tls, trust: `--ignore-certificate-errors-spki-list=${crypto.createHash('sha256').update(spki).digest('base64')}` };
}

async function startServer(app, tls) {
  const out = path.resolve(app);
  if (!fs.existsSync(path.join(out, 'index.html'))) throw new Error('No out/: run `pnpm build`, or pass --base URL.');
  const dataRoot = findDataRoot(WEB, opts.data ?? process.env.FOOTSTEPS_DATA);
  if (!dataRoot) throw new Error('No real data: need a folder holding data/tiles/grid (pass --data DIR or set FOOTSTEPS_DATA).');
  // `--serve-extra /terrain/detail=DIR`: data that is only on prod (the colour pyramid), copied in part for a check.
  const extra = opts['serve-extra'] ? [{ prefix: opts['serve-extra'].split('=')[0], dir: opts['serve-extra'].split('=')[1] }] : [];
  const upstream = opts.upstream ? { base: opts.upstream.replace(/\/$/, ''), cache: path.join(os.tmpdir(), 'first-load-upstream') } : undefined;
  return serveStatic([out, ...extra, ...dataRoots(dataRoot)], { tls, upstream });
}

const local = !opts.base;
const certificate = local && flags.has('h2') ? localCertificate() : null;
/** The builds under test: one, or with `--compare` the old one and this one. */
const builds = [];
if (!local) builds.push({ label: opts.label ?? 'site', server: null, base: opts.base.replace(/\/$/, '') });
else {
  if (opts.compare) builds.push({ label: 'old', ...(await startServer(opts.compare, certificate?.tls)) });
  builds.push({ label: opts.label ?? (opts.compare ? 'new' : 'local'), ...(await startServer(opts.app ?? path.join(WEB, 'out'), certificate?.tls)) });
}
const { base } = builds.at(-1);
const browser = await chromium.launch({ headless: !flags.has('headed'), args: [...GPU_ARGS, ...(certificate ? [certificate.trust] : [])] });
const timeout = Number(opts.timeout);
const until = opts.until ?? 'people';
if (!(until in MARKS)) throw new Error(`Unknown --until ${until}: people or groups`);

try {
  if (flags.has('flags')) {
    // Load each page, then read every script it ran and look for the feature's marker.
    const scriptsOf = async (query) => {
      const context = await browser.newContext({ viewport: VIEWPORT, serviceWorkers: 'block' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const bodies = [];
      let peopleDrawn = false; // scripts that arrive after the first people (the idle prefetch) are not the first load
      page.on('response', (r) => {
        if (/\.m?js(\?|$)/.test(r.url())) bodies.push(r.text().then((t) => ({ t, early: !peopleDrawn }), () => ({ t: '', early: false })));
      });
      await page.goto(`${base}/?${query}`, { waitUntil: 'commit' });
      await page.waitForFunction((m) => performance.getEntriesByName(m).length > 0, MARKS.people, { timeout }).catch(() => {});
      peopleDrawn = true;
      await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
      await page.waitForTimeout(2500);
      const all = await Promise.all(bodies);
      await context.close();
      return { text: all.map((b) => b.t).join('\n'), first: all.filter((b) => b.early).map((b) => b.t).join('\n'), errors };
    };
    const plain = await scriptsOf('');
    const rows = [];
    for (const f of SWEEP) {
      const withFlag = await scriptsOf(f.query);
      const ok = withFlag.text.includes(f.marker);
      const inDefault = plain.first.includes(f.marker);
      const later = !inDefault && plain.text.includes(f.marker);
      rows.push({ ...f, loaded: ok, inDefault, later, errors: withFlag.errors });
      console.log(`${ok ? 'ok  ' : 'MISS'} ${f.id.padEnd(18)} ${f.marker.padEnd(28)} with flag: ${ok ? 'loaded' : 'NOT loaded'} · default visit: ${inDefault ? 'in the first load (not split)' : later ? 'prefetched after first people' : 'not loaded'}${withFlag.errors.length ? ` · errors: ${withFlag.errors.join(' | ')}` : ''}`);
    }
    if (opts.json) fs.writeFileSync(opts.json, JSON.stringify(rows, null, 2));
    process.exitCode = rows.every((r) => r.loaded && !r.inDefault && !r.errors.length) ? 0 : 1;
  } else {
    const query = opts.query ? `?${opts.query.replace(/^\?/, '')}` : '';
    const result = { query, until, date: new Date().toISOString(), local, h2: flags.has('h2'), profiles: {} };
    for (const name of opts.profiles.split(',')) {
      if (!(name in PROFILES)) throw new Error(`Unknown profile ${name}: ${Object.keys(PROFILES).join(', ')}`);
      const runs = builds.map(() => []);
      for (let i = 0; i < Number(opts.runs); i++) {
        // Old and new in turn, the order swapping each round, so both see the same machine.
        const order = builds.map((_, b) => b);
        if (i % 2) order.reverse();
        for (const b of order) {
          const r = await measure(browser, `${builds[b].base}/${query}`, PROFILES[name], timeout);
          runs[b].push(r);
          console.error(`${name} ${builds[b].label} run ${i + 1}: globe ${ms(r.globe)}${until === 'people' ? '' : ` people ${ms(r.drawn)}`} ${until} ${ms(r.people ?? r.peopleImage)}${r.marks ? '' : ' (no mark)'} ${kb(r.wireToPeople)} in ${r.requestsToPeople} requests, load ${r.load.toFixed(1)}${r.errors.length ? ` errors: ${r.errors.join(' | ').slice(0, 300)}` : ''}`);
        }
      }
      result.profiles[name] = builds.map((build, b) => ({ label: build.label, ...summarise(runs[b]), runs: runs[b] }));
    }
    const spread = (s, k, show) => `${show(s.median[k])} (${show(s.min[k])} to ${show(s.max[k])})`;
    const num = (n) => (n == null ? '–' : String(Math.round(n)));
    const lines = [
      `# First load ${query}`.trim(),
      '',
      `${result.date} · ${local ? `local build${result.h2 ? ', HTTP/2' : ''}` : base} · ${opts.runs} cold run(s) per build, median (lowest to highest) · ${os.cpus().length} cores`,
      '',
      `| profile | build | first globe | ${until === 'people' ? '' : 'first people | '}first ${until} | whole-map count | bytes before | requests before | longest block | JS wire | JS parsed | total bytes | load |`,
      `|---|---|---|${until === 'people' ? '' : '---|'}---|---|---|---|---|---|---|---|---|`,
      ...Object.entries(result.profiles).flatMap(([name, rows]) =>
        rows.map((s) =>
          `| ${name} | ${s.label} | ${spread(s, 'globe', ms)} | ${until === 'people' ? '' : `${spread(s, 'drawn', ms)} | `}${s.marks ? spread(s, 'people', ms) : `${spread(s, 'peopleImage', ms)}, images in`} | ${spread(s, 'wholeMap', ms)} | ${kb(s.median.wireToPeople)} | ${num(s.median.requestsToPeople)} | ${spread(s, 'longMax', (n) => `${num(n)} ms`)} | ${kb(s.median.jsWire)} | ${kb(s.median.jsParsed)} | ${kb(s.median.wireTotal)} | ${s.min.load.toFixed(1)} to ${s.max.load.toFixed(1)} |`,
        ),
      ),
    ];
    console.log(lines.join('\n'));
    if (opts.json) fs.writeFileSync(opts.json, JSON.stringify(result, null, 2));
  }
} finally {
  await browser.close();
  for (const build of builds) build.server?.close();
}
