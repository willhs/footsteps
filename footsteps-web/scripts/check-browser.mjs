#!/usr/bin/env node
// Which browser checks a change needs, run one after another in one browser (docs/ops/browser-checks.md).
//
//   pnpm check:browser                        what this branch changed since main
//   pnpm check:browser <file ...>             these files (from the repository root or from here)
//   pnpm check:browser --list [file ...]      only print what applies
//   pnpm check:browser --only ages,food       these checks;  --all: every check
//     --build             `pnpm build` first (the checks open out/)
//     --base URL          a site already running (prod, a PR's preview) instead of out/
//     --data DIR          a folder holding data/tiles (default: this checkout, or the primary one of a worktree; FOOTSTEPS_DATA)
//     --data-from URL     fetch what this machine lacks from that site, e.g. https://footsteps.willhs.me
//     --api URL           the day API, for `languages` (deploy/budgie/api/day_api.py)
//     --out DIR           screenshots and reports (default check-out/, not in git)
//     --headed            show the browser
//     --software          run the checks that want a graphics card on the CPU (slow; frame rates mean nothing)
//     -- <args>           passed to the checks (e.g. `--only flags -- --scenes nile-3000bce-3d`)
//
// Exit 0: every check that applies passed (or none applies). 1: one failed. 2: none failed, but one could not run here.
// A check that could not run is NOT RUN, never passed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { graphics, launch, watchNetwork } from './browser.mjs';
import { provide } from './checks/context.mjs';
import { CHECKS, SCRIPTS, checkFile, fromWeb, matches, select, SEEN, UNSEEN } from './registry.mjs';
import { serveStatic } from './static-server.mjs';
import { VIEWPORT, cacheElevationTiles, dataRoots, findDataRoot } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.dirname(WEB);
const SITE = path.join(WEB, 'out');
const NOT_RUN_EXIT = 2;

/** A check's way to say this machine cannot run it (as opposed to the app failing it). */
class NotRun extends Error {}

// ---- arguments ---------------------------------------------------------------------------------------------------------
const SWITCHES = ['list', 'all', 'build', 'headed', 'software'];
const VALUES = ['only', 'base', 'data', 'data-from', 'api', 'out'];
let argv = process.argv.slice(2);
if (argv[0] === '--') argv = argv.slice(1); // `pnpm check:browser -- --list`
const split = argv.indexOf('--');
const passed = split < 0 ? [] : argv.slice(split + 1);
const on = new Set();
const values = {};
const named = [];
for (let i = 0, own = split < 0 ? argv : argv.slice(0, split); i < own.length; i++) {
  const key = own[i].slice(2);
  if (!own[i].startsWith('--')) named.push(own[i]);
  else if (SWITCHES.includes(key)) on.add(key);
  else if (VALUES.includes(key) && own[i + 1] !== undefined) values[key] = own[++i];
  else throw new Error(`Unknown argument ${own[i]} (see the top of scripts/check-browser.mjs)`);
}

// ---- which checks ------------------------------------------------------------------------------------------------------
const git = (...args) => {
  const run = spawnSync('git', args, { cwd: REPO, encoding: 'utf8' });
  return run.status === 0 ? run.stdout.split('\n').filter(Boolean) : null;
};

/** What this branch changed since it left main, committed or not. */
function branchChanges() {
  const base = git('merge-base', 'HEAD', 'main')?.[0];
  if (!base) throw new Error('No main branch to compare with: name the changed files, or use --all.');
  return [...new Set([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')])];
}

/** A file argument as a repository path, whether it was written from here or from the repository root. */
function repoPath(arg) {
  const here = path.resolve(arg);
  const file = !fs.existsSync(here) && (fs.existsSync(path.join(REPO, arg)) || arg.startsWith('footsteps-web/')) ? path.join(REPO, arg) : here;
  return path.relative(REPO, file).split(path.sep).join('/');
}

const files = named.length ? named.map(repoPath) : on.has('all') || values.only ? [] : branchChanges();
let { checks, scripts, uncovered } = select(files);
if (on.has('all')) checks = CHECKS;
if (values.only) {
  const ids = values.only.split(',');
  const unknown = ids.filter((id) => !CHECKS.some((c) => c.id === id));
  if (unknown.length) throw new Error(`No check ${unknown.join(', ')}. Known: ${CHECKS.map((c) => c.id).join(', ')}`);
  checks = CHECKS.filter((c) => ids.includes(c.id));
}
/** --list with nothing named and nothing changed prints the whole list. */
const whole = on.has('list') && !values.only && (on.has('all') || (!named.length && !checks.length && !scripts.length));

const line = (id, about) => `  ${id.padEnd(22)} ${about}`;
function printByHand(list) {
  if (!list.length) return;
  console.log('\nPictures, measurements and made files: run these yourself (from footsteps-web/)');
  for (const s of list) console.log(`${line(s.id, s.about)}\n${line('', `$ ${s.run}`)}`);
}

if (on.has('list')) {
  const shown = whole ? CHECKS : checks;
  console.log(shown.length ? (whole ? 'Every check' : 'Checks that apply') : 'No browser check applies.');
  for (const c of shown) console.log(line(c.id, c.about));
  printByHand(whole ? SCRIPTS : scripts);
  if (uncovered.length) console.log(`\nNo browser check covers:\n${uncovered.map((f) => `  ${f}`).join('\n')}`);
  process.exit(0);
}

if (!checks.length) {
  console.log(`No browser check applies to ${files.length} changed file(s).`);
  if (uncovered.length) console.log(`No browser check covers:\n${uncovered.map((f) => `  ${f}`).join('\n')}`);
  printByHand(scripts);
  process.exit(0);
}

// ---- what this machine has ---------------------------------------------------------------------------------------------
if (on.has('build') && spawnSync('pnpm', ['build'], { cwd: WEB, stdio: 'inherit' }).status !== 0) throw new Error('pnpm build failed');

const outDir = path.resolve(values.out ?? path.join(WEB, 'check-out'));
const dataRoot = findDataRoot(WEB, values.data ?? process.env.FOOTSTEPS_DATA);
const built = fs.existsSync(path.join(SITE, 'index.html'));
/** Every file under a folder a browser can see (SEEN), from footsteps-web/. */
const sources = (dir) =>
  fs.readdirSync(path.join(WEB, dir), { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.')) return [];
    const file = `${dir}/${entry.name}`;
    return entry.isDirectory() ? sources(file) : matches(file, UNSEEN) ? [] : [file];
  });
/** A source file newer than the build: a check would pass or fail old code. All of them, whatever selected the checks. */
const builtAt = built ? fs.statSync(path.join(SITE, 'index.html')).mtimeMs : 0;
const newer = built
  ? SEEN.flatMap((pattern) => sources(pattern.replace('/**', ''))).find((f) => fs.statSync(path.join(WEB, f)).mtimeMs > builtAt)
  : undefined;
const stale = newer ? `out/ is older than ${newer}: run pnpm build, or pass --build` : null;
const noBuild = !built ? 'no build in out/: run pnpm build, or pass --build' : stale;

let browser = null;
let card = { webgl: false, software: false, renderer: null };
let noBrowser = null;
try {
  browser = await launch(on.has('headed') ? { headless: false } : {});
  card = await graphics(browser);
} catch (e) {
  noBrowser = `no browser: ${String(e.message).split('\n')[0]}`;
}

/** Why each need is not met here, or null. */
const unmet = {
  site: () => (values.base ? null : noBuild),
  build: () => noBuild,
  data: () => (values.base || values['data-from'] || dataRoot ? null : 'no real data (data/tiles/grid): pass --data DIR, --base URL or --data-from URL'),
  gpu: () => (!card.webgl ? 'no WebGL in this browser' : card.software && !on.has('software') ? `no graphics card (${card.renderer.slice(0, 60)}): --software tries it on the CPU` : null),
  api: () => (values.api || values.base || values['data-from'] ? null : 'no day API: pass --api URL, --base URL or --data-from URL'),
};

let server = null;
let base = values.base?.replace(/\/$/, '');
if (!base && built) {
  const upstream = values['data-from'] ? { base: values['data-from'].replace(/\/$/, ''), cache: path.join(outDir, 'data-from') } : undefined;
  ({ server, base } = await serveStatic([SITE, ...(dataRoot ? dataRoots(dataRoot) : [])], { upstream }));
}

/** A page of its own in the one browser: elevation tiles kept on disk, page errors and requests watched. */
async function newPage({ viewport = VIEWPORT, timeout, ...options } = {}) {
  const context = await browser.newContext({ viewport, ...options });
  await cacheElevationTiles(context, path.join(WEB, 'visual-cache'), () => {});
  const page = await context.newPage();
  if (timeout) page.setDefaultTimeout(timeout);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { context, page, errors, net: watchNetwork(page), close: () => context.close() };
}

// ---- run them, one after another ---------------------------------------------------------------------------------------
// A request or event handler that throws is outside the check's own await, and would end the whole run: it fails the check
// that was running instead. A handler cut off by its page closing is not a failure.
let stray = null;
const keepStray = (e) => {
  if (/has been closed/.test(String(e?.message ?? e))) return;
  stray ??= e instanceof Error ? e : new Error(String(e));
  console.log(stray.stack);
};
process.on('unhandledRejection', keepStray);
process.on('uncaughtException', keepStray);

const results = [];
for (const check of checks) {
  const why = noBrowser ?? check.needs.map((need) => unmet[need]()).find(Boolean);
  if (why) {
    results.push({ id: check.id, status: 'NOT RUN', detail: why, seconds: 0 });
    console.log(`\n== ${check.id}: NOT RUN (${why})`);
    continue;
  }
  console.log(`\n== ${check.id}: ${check.about}`);
  const started = Date.now();
  const out = path.join(outDir, check.id);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  let status = 'pass';
  let detail = '';
  const contexts = new Set(browser.contexts());
  stray = null;
  try {
    provide({ browser, newPage, base, web: WEB, site: SITE, dataRoot, api: values.api, out, args: passed, NotRun });
    await import(path.join(WEB, checkFile(check)));
    if (stray) throw stray;
  } catch (e) {
    status = e instanceof NotRun ? 'NOT RUN' : 'FAIL';
    detail = String((stray ?? e).message).split('\n')[0];
    console.log(e instanceof NotRun ? detail : e.message);
  }
  // A check that failed part-way leaves its pages open, still drawing: close them before the next one.
  for (const context of browser.contexts()) if (!contexts.has(context)) await context.close().catch(() => {});
  results.push({ id: check.id, status, detail, seconds: (Date.now() - started) / 1000 });
}
await browser?.close();
server?.close();

console.log('\n== Result');
for (const r of results) console.log(line(r.id, `${r.status.padEnd(8)}${r.status === 'NOT RUN' ? '' : `${r.seconds.toFixed(1).padStart(7)} s`}  ${r.detail}`));
const count = (status) => results.filter((r) => r.status === status).length;
console.log(`${count('pass')} passed, ${count('FAIL')} failed, ${count('NOT RUN')} could not run${results.length > count('NOT RUN') ? ` · evidence in ${path.relative(process.cwd(), outDir) || '.'}` : ''}`);
if (uncovered.length) console.log(`No browser check covers: ${uncovered.join(', ')}`);
printByHand(scripts);
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'results.json'), `${JSON.stringify(results, null, 2)}\n`);
process.exit(count('FAIL') ? 1 : count('NOT RUN') ? NOT_RUN_EXIT : 0);
