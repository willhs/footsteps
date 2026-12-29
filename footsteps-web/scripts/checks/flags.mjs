// Flag sweep: every URL flag on and off, alone and together, across six scenes (docs/ops/flags.md).
//
//   pnpm check:browser --only flags                 the whole sweep (6 scenes x ~28 variants)
//   pnpm check:browser --only flags -- --scenes nile-3000bce-3d --variants none,all-opt-in,ground
//   after `--`: --jobs 3 (pages in parallel, default 2), --still (?still=1), --shots (keep every picture), --strict (missing optional data fails)
//
// Per load it fails on: a console error, a page error, a failed request that is not known-optional data (flags-lib.mjs KNOWN_OPTIONAL; `--strict` fails those too),
// a page with no canvas, a blank middle of the picture (one colour, or a handful), or a page that never settles.
// Settling is visual.mjs's rule without the pixel-stability step: no request in flight for QUIET_MS, `main[data-loading]` off, a few frames
// drawn (scripts/browser.mjs mapReady). The app is not made still (time-based animation runs, as for a visitor); `--still` makes it still.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { mapReady, watchNetwork } from '../browser.mjs';
import { cacheElevationTiles } from '../visual-lib.mjs';
import { SCENES, VIEWPORT, canvasStats, judge, loadUrl, variants } from '../flags-lib.mjs';
import { context } from './context.mjs';
const { browser, web: WEB, base, out: outDir, args: argv } = context();
const QUIET_MS = 1000;
const SETTLE_TIMEOUT_MS = 90_000;

const flagKeys = new Set(['still', 'shots', 'strict']);
const flags = new Set();
const values = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) throw new Error(`Unexpected argument ${argv[i]}`);
  const key = argv[i].slice(2);
  if (flagKeys.has(key)) flags.add(key);
  else values[key] = argv[++i];
}

const allVariants = variants();
const pick = (all, ids, what) => {
  const chosen = ids ? all.filter((x) => ids.split(',').includes(x.id)) : all;
  if (!chosen.length) throw new Error(`No ${what} matches ${ids}. Known: ${all.map((x) => x.id).join(', ')}`);
  return chosen;
};
const scenes = pick(SCENES, values.scenes, 'scene');
const chosenVariants = pick(allVariants, values.variants, 'variant');

const jobs = Math.max(1, Number(values.jobs ?? 2));

/** One page load: open the URL, settle, move the mouse over the map (the hover card is a code path of its own), settle again, read what happened. */
async function load(scene, variant) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const result = { consoleErrors: [], pageErrors: [], failedRequests: [], canvas: null, notSettled: null };
  const net = watchNetwork(page);
  page.on('console', (m) => m.type() === 'error' && result.consoleErrors.push(m.text()));
  page.on('pageerror', (e) => result.pageErrors.push(String(e.message ?? e).split('\n')[0]));
  page.on('requestfailed', (r) => {
    const reason = r.failure()?.errorText ?? 'failed';
    if (!/ERR_ABORTED/.test(reason)) result.failedRequests.push({ url: r.url(), status: 0, reason }); // aborted = superseded by a newer request, not a failure
  });
  page.on('response', (r) => r.status() >= 400 && result.failedRequests.push({ url: r.url(), status: r.status(), reason: r.statusText() }));
  await cacheElevationTiles(context, path.join(WEB, 'visual-cache'), (url) => result.failedRequests.push({ url, status: 0, reason: 'elevation tile fetch failed' }));

  const settle = () => mapReady(page, net, { quietMs: QUIET_MS, timeout: SETTLE_TIMEOUT_MS });

  let png = null;
  try {
    await page.goto(loadUrl(base, scene, variant, { still: flags.has('still') }), { waitUntil: 'commit' });
    if (!(await settle())) result.notSettled = `${net.inflight} request(s) in flight or the page's loading flag stayed on for ${SETTLE_TIMEOUT_MS / 1000}s`;
    await page.mouse.move(VIEWPORT.width / 2 - 20, VIEWPORT.height / 2 - 10);
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.waitForTimeout(700);
    await settle();
    png = await page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide' });
    if (await page.evaluate(() => !!document.querySelector('canvas'))) result.canvas = await canvasStats(png);
  } catch (e) {
    result.pageErrors.push(`could not capture: ${String(e.message).split('\n')[0]}`);
  }
  await context.close();
  return { result, png };
}

const results = [];
const queue = scenes.flatMap((scene) => chosenVariants.map((variant) => ({ scene, variant })));
const total = queue.length;
let n = 0;
await Promise.all(
  Array.from({ length: jobs }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const { scene, variant } = item;
      const started = Date.now();
      const { result, png } = await load(scene, variant);
      const verdict = judge(result, { strict: flags.has('strict') });
      results.push({ scene, variant, result, verdict });
      const name = `${scene.id}__${variant.id.replace(/[^a-z0-9+=_-]/gi, '_')}`;
      if (png && (!verdict.ok || flags.has('shots'))) await sharp(png).webp({ quality: 70 }).toFile(path.join(outDir, `${name}.webp`));
      console.log(`[${++n}/${total}] ${verdict.ok ? 'PASS' : 'FAIL'}  ${scene.id.padEnd(22)} ${variant.id.padEnd(18)} ${((Date.now() - started) / 1000).toFixed(1)}s${verdict.problems.map((p) => `\n        ${p}`).join('')}${verdict.notes.length ? `  (+${verdict.notes.length} optional-data note(s))` : ''}`);
    }
  }),
);
results.sort((a, b) => SCENES.indexOf(a.scene) - SCENES.indexOf(b.scene) || allVariants.indexOf(a.variant) - allVariants.indexOf(b.variant));
const failed = results.filter((r) => !r.verdict.ok);
const report = [
  '# Flag sweep',
  '',
  `${new Date().toISOString()} · ${base} · ${scenes.length} scene(s) x ${chosenVariants.length} variant(s) = ${results.length} loads · ${failed.length} failed`,
  '',
  '| scene | variant | result | problems |',
  '|---|---|---|---|',
  ...results.map((r) => `| ${r.scene.id} | ${r.variant.id} | ${r.verdict.ok ? 'pass' : 'FAIL'} | ${r.verdict.problems.join('<br>').replace(/\|/g, '\\|')} |`),
  '',
  '## Optional data that was missing (the flag ran without it)',
  '',
  ...[...new Set(results.flatMap((r) => r.verdict.notes.map((x) => x.replace(/^optional data missing \(\w+\) /, ''))))].map((x) => `- ${x}`),
  '',
].join('\n');
fs.writeFileSync(path.join(outDir, 'report.md'), report);
console.log(`\n${results.length - failed.length}/${results.length} loads passed · report${failed.length ? ' and a picture per failure' : ''} in ${path.relative(process.cwd(), outDir) || '.'}`);
if (failed.length) throw new Error(`${failed.length} flag load(s) failed`);
