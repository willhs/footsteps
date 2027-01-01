#!/usr/bin/env node
// Visual regression: fixed scenes, shot on this checkout's build and on main's, and compared (docs/ops/visual-regression.md).
//
//   pnpm visual                       build both, run every scene; exit 1 if any differs, 2 if there is nothing to compare
//   pnpm visual --against REF|DIR     compare with another commit, or another build's `out` folder (default: where this branch left main)
//   pnpm visual --scenes a,b          only these scene ids
//   pnpm visual --no-build            this checkout's `out/` as it is (otherwise it is built first: a stale out/ tests stale code)
//   pnpm visual --data DIR            a folder holding data/tiles (default: this checkout, or the primary checkout of a worktree)
//   pnpm visual --headed              show the browser
//   pnpm visual --out DIR             where before and after images, diff sheets and report.md go (default visual-out/, not in git)
//
// Each scene opens in its own browser context at a URL with `?still=1` (no time-based animation) and counts as settled when
//   1. no request is in flight and none finished for QUIET_MS, 2. the page's loading flag (`main[data-loading]`) is off,
//   3. the scene's own selector (a note, a card) is on screen, and 4. STABLE_SHOTS screenshots taken STABLE_MS apart are pixel-identical.
// The fourth is what makes this honest about work the first three cannot see (workers building marks, textures uploading).
import { launch, watchNetwork, HEADLESS_SHELL } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serveStatic } from './static-server.mjs';
import { connectDeck, pickPerson } from './page-deck.mjs';
import { DEVICES, SCENES, VIEWPORT, cacheElevationTiles, compareShots, dataRoots, describeVerdict, findDataRoot, sceneUrl } from './visual-lib.mjs';
import { beforeSource, buildCommit } from './visual-before.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, '..');
const QUIET_MS = 1000;
const STABLE_MS = 700;
const STABLE_SHOTS = 3; // this many identical screenshots in a row
const SETTLE_TIMEOUT_MS = 90_000;
const ACT_RETRY_MS = 5000; // how long one hover, click or tap gets to bring its card up
const ACT_ATTEMPTS = 12; // so a minute in all

const argv = process.argv.slice(2);
if (argv[0] === '--') argv.shift();
const flags = new Set();
const values = {};
for (let i = 0; i < argv.length; i++) {
  const key = argv[i].slice(2);
  if (argv[i] === '--update') throw new Error('There are no baselines to update: pnpm visual compares with a build of main. Commit your change and read its diff sheets.');
  // `--build` is what it always does now; the word is still taken.
  if (['--no-build', '--headed', '--build'].includes(argv[i])) flags.add(key);
  else if (['--against', '--scenes', '--data', '--out'].includes(argv[i]) && argv[i + 1] !== undefined) values[key] = argv[++i];
  else throw new Error(`Unknown argument ${argv[i]} (see the top of scripts/visual.mjs)`);
}
const wanted = values.scenes?.split(',');
const scenes = SCENES.filter((s) => !wanted || wanted.includes(s.id));
if (!scenes.length) throw new Error(`No scene matches --scenes ${values.scenes}. Known: ${SCENES.map((s) => s.id).join(', ')}`);

const source = beforeSource(path.resolve(WEB, '..'), values.against);
if (source.kind === 'none') {
  console.log(`NOT RUN: ${source.why}.`);
  process.exit(2);
}
const dataRoot = findDataRoot(WEB, values.data ?? process.env.FOOTSTEPS_DATA);
if (!dataRoot) throw new Error('No real data: need a folder holding data/tiles/grid (pass --data DIR or set FOOTSTEPS_DATA). Stand-in data would prove nothing.');

const outDir = path.resolve(values.out ?? path.join(WEB, 'visual-out'));
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const DEM_CACHE = path.join(WEB, 'visual-cache');
const out = path.join(WEB, 'out');
if (!flags.has('no-build') && spawnSync('pnpm', ['build'], { cwd: WEB, stdio: 'inherit' }).status !== 0) throw new Error('pnpm build failed');
if (!fs.existsSync(path.join(out, 'index.html'))) throw new Error('No out/ to serve: drop --no-build.');
const beforeOut = source.kind === 'build' ? source.out : buildCommit(path.resolve(WEB, '..'), source.sha, path.join(DEM_CACHE, 'before'));
const beforeName = source.kind === 'build' ? source.out : source.sha.slice(0, 8);

// Both builds get the same data and elevation tiles, so only the code differs. The data comes before `out/` here: a build of
// this checkout may carry git-ignored copies (public/grid) that a build from git cannot.
const before = await serveStatic([...dataRoots(dataRoot), beforeOut]);
const after = await serveStatic([...dataRoots(dataRoot), out]);
console.log(`comparing this checkout with ${beforeName}; data from ${dataRoot}`);

// The headless shell, whose pictures hold still from run to run.
const browser = await launch({ ...HEADLESS_SHELL, headless: !flags.has('headed') });

/** Watch a page's network: a count in flight and when the last request ended. Workers' requests are reported on the page too. */
function watchRequests(page, base) {
  const net = Object.assign(watchNetwork(page), { externalFailed: [] });
  page.on('requestfailed', (r) => {
    if (!r.url().startsWith(base)) net.externalFailed.push(r.url());
  });
  return net;
}

/** The loading flag and the scene's own selector, read in the page. */
const pageReady = (page, scene) =>
  page
    .evaluate(
      ({ wait, drawn }) =>
        !!document.querySelector('canvas') &&
        document.querySelector('main')?.getAttribute('data-loading') === 'false' &&
        (!wait || !!document.querySelector(wait)) &&
        (!drawn || !!document.querySelector(drawn)),
      { wait: scene.wait ?? null, drawn: scene.drawn ?? null },
    )
    .catch(() => false);

const shot = (page) => page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide' });

/** Wait until the scene is settled (see the header), then return the final screenshot and what the wait saw. */
async function settle(page, net, scene) {
  const started = Date.now();
  let previous = null;
  let held = 0;
  for (;;) {
    const quiet = net.inflight === 0 && Date.now() - net.lastEnd >= QUIET_MS;
    if (quiet && (await pageReady(page, scene))) {
      // Two frames have been drawn after the last arrival, then compare two screenshots a moment apart.
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const png = await shot(page);
      held = previous && previous.equals(png) ? held + 1 : 0;
      if (held >= STABLE_SHOTS - 1) return { png, ms: Date.now() - started, stable: true };
      previous = png;
      await page.waitForTimeout(STABLE_MS);
    } else {
      previous = null;
      held = 0;
      await page.waitForTimeout(200);
    }
    if (Date.now() - started > SETTLE_TIMEOUT_MS) {
      const png = await shot(page);
      return { png, ms: Date.now() - started, stable: false, notReady: !(await pageReady(page, scene)), inflight: net.inflight };
    }
  }
}

/**
 * Hover, click or tap until the scene's card is on screen. One go is not enough: a tap sent while the page is still busy
 * drawing the groups is dropped (seen on a loaded machine; the same tap a few seconds later opens the card).
 */
async function actUntilShown(page, scene, act) {
  // The card's outer box, the first [attribute] of the selector (its value has spaces): once it is open, only wait (it may cover the spot).
  const panel = scene.wait.match(/^\[[^\]]*\]/)[0];
  for (let attempt = 1; ; attempt++) {
    if (attempt === 1 || !(await page.$(panel))) await act();
    try {
      return await page.waitForSelector(scene.wait, { timeout: ACT_RETRY_MS });
    } catch (e) {
      if (attempt >= ACT_ATTEMPTS) throw new Error(`${scene.wait} not shown after ${attempt} goes: ${e.message}`);
    }
  }
}

/**
 * Units mode: wait until the mark at the centre of the view can be picked. The count of groups is on screen before their marks
 * are, so a scene could be shot (or tapped, opening a card without its group) in between.
 */
async function waitForCentreMark(page, scene) {
  const { width, height } = DEVICES[scene.device ?? 'desktop'].viewport;
  await connectDeck(page);
  await page.waitForFunction(({ x, y }) => !!window.__deck.pickObject({ x, y, radius: 0 })?.object, { x: width / 2, y: height / 2 }, { timeout: SETTLE_TIMEOUT_MS, polling: 500 });
}

async function openScene(page, net, base, scene) {
  await page.goto(sceneUrl(base, scene), { waitUntil: 'commit' });
  if (scene.query.mode === 'units') await waitForCentreMark(page, scene);
  if (scene.interact === 'hover') {
    await settle(page, net, { ...scene, wait: null });
    // A real mouse move over the middle of the map: two moves, as the hover card waits for the pointer to settle.
    await actUntilShown(page, scene, async () => {
      await page.mouse.move(VIEWPORT.width / 2 - 20, VIEWPORT.height / 2 - 10);
      await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
    });
  } else if (scene.interact === 'person') {
    // Street zoom: first find where a group stands (people exist only once the marks are built), then look at that spot closer.
    await settle(page, net, { ...scene, wait: null });
    await connectDeck(page);
    const anchor = await pickPerson(page, DEVICES.desktop.pickMargin);
    if (!anchor) throw new Error('no person on screen to select');
    await page.goto(sceneUrl(base, scene, { lat: anchor.lat, lon: anchor.lon, zoom: 16 }), { waitUntil: 'commit' });
    await settle(page, net, { ...scene, wait: null });
    await connectDeck(page);
    const target = await pickPerson(page, DEVICES.desktop.pickMargin);
    if (!target) throw new Error('no person to click at street zoom');
    await actUntilShown(page, scene, () => page.mouse.click(target.x, target.y));
  } else if (scene.interact === 'tap') {
    await settle(page, net, { ...scene, wait: null });
    const { width, height } = DEVICES[scene.device].viewport;
    await actUntilShown(page, scene, () => page.touchscreen.tap(width / 2, height / 2));
  }
}

/** One scene on one build, in its own browser context: the settled screenshot and what went wrong on the way. */
async function shoot(base, scene) {
  const { pickMargin, ...device } = DEVICES[scene.device ?? 'desktop'];
  const context = await browser.newContext({ ...device, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const net = watchRequests(page, base);
  await cacheElevationTiles(context, DEM_CACHE, (url) => net.externalFailed.push(url));
  try {
    await openScene(page, net, base, scene);
    const settled = await settle(page, net, scene);
    const warnings = [];
    if (!settled.stable) warnings.push(`never held still for ${SETTLE_TIMEOUT_MS / 1000}s (notReady=${!!settled.notReady}, inflight=${settled.inflight})`);
    if (net.externalFailed.length) warnings.push(`${net.externalFailed.length} outside request(s) failed, e.g. ${net.externalFailed[0]} (the first run needs the network for elevation tiles)`);
    return { png: settled.png, warnings, errors };
  } catch (e) {
    return { failure: `could not capture: ${String(e.message).split('\n')[0]}`, warnings: [], errors };
  } finally {
    await context.close();
  }
}

const rows = [];
try {
  for (const scene of scenes) {
    const old = await shoot(before.base, scene);
    const now = await shoot(after.base, scene);
    const broken = now.failure ? `this checkout: ${now.failure}` : old.failure ? `${beforeName}: ${old.failure}` : null;
    const verdict = broken ? { status: 'failed', reason: broken } : await compareShots(old.png, now.png);
    if (old.png) fs.writeFileSync(path.join(outDir, `${scene.id}.before.png`), old.png);
    if (now.png) fs.writeFileSync(path.join(outDir, `${scene.id}.after.png`), now.png);
    if (verdict.sheet) fs.writeFileSync(path.join(outDir, `${scene.id}.diff.png`), verdict.sheet);
    const warn = [...old.warnings.map((w) => `${beforeName}: ${w}`), ...now.warnings].join('; ');
    rows.push({ scene, verdict, warn });
    console.log(`${scene.id.padEnd(26)} ${describeVerdict(verdict)}${warn ? `\n  WARN ${warn}` : ''}${now.errors.length ? `\n  page errors: ${now.errors.slice(0, 2).join(' | ')}` : ''}`);
  }
} finally {
  await browser.close();
  before.server.close();
  after.server.close();
}

const report = [
  '# Visual regression',
  '',
  `${new Date().toISOString()} · this checkout against ${beforeName} · viewport ${VIEWPORT.width}x${VIEWPORT.height} (phone ${DEVICES.phone.viewport.width}x${DEVICES.phone.viewport.height}) · ${rows.length} scene(s)`,
  '',
  '| scene | result | detail |',
  '|---|---|---|',
  ...rows.map((r) => `| ${r.scene.id} | ${r.verdict.status} | ${describeVerdict(r.verdict)}${r.warn ? ` — ${r.warn}` : ''} |`),
  '',
].join('\n');
fs.writeFileSync(path.join(outDir, 'report.md'), report);
const changed = rows.filter((r) => r.verdict.status !== 'same').length;
console.log(`\n${rows.length - changed} of ${rows.length} scene(s) same as ${beforeName}. Report and images in ${path.relative(process.cwd(), outDir) || '.'}`);
if (changed) {
  console.log(`${changed} differ. Read each <scene>.diff.png (before | after | diff): a bug, fix it; the look you meant, say so in the commit.`);
  process.exit(1);
}
