#!/usr/bin/env node
// A first visit, driven as a visitor would, on a built site with real data (docs/ops/first-visit.md):
// the opening view, the hints going once used and staying gone, the About page, the share card, the count wording past
// HYDE, and status notes only for what shows. Exits 1 on any failed check or page error.
//
//   pnpm build && node scripts/verify-first-visit.mjs <out-dir>        screenshots and report.json go to <out-dir>
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { serveStatic } from './static-server.mjs';
import { connectDeck, pickPerson } from './page-deck.mjs';
import { DEVICES, cacheElevationTiles, dataRoots, findDataRoot } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GPU_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const SETTLE_MS = 5000; // after the loading flag, for textures and the notes' masks
const WAIT_MS = 180_000; // the 2000 CE map draws millions of groups: slow on a busy machine
const out = path.resolve(process.argv[2] ?? path.join(WEB, 'visual-out', 'first-visit'));
fs.mkdirSync(out, { recursive: true });

const { server, base } = await serveStatic([path.join(WEB, 'out'), ...dataRoots(findDataRoot(WEB))]);
const browser = await chromium.launch({ args: GPU_ARGS });
const results = [];
const pageErrors = [];

function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

async function visitor(device = 'desktop') {
  const { pickMargin, ...options } = DEVICES[device];
  const context = await browser.newContext(options);
  await cacheElevationTiles(context, path.join(WEB, 'visual-cache'), () => {});
  const page = await context.newPage();
  page.setDefaultTimeout(WAIT_MS);
  page.on('pageerror', (e) => pageErrors.push(e.message));
  return { context, page, pickMargin };
}

async function open(page, query = '') {
  await page.goto(`${base}/${query}`);
  await page.waitForSelector('main[data-loading="false"] canvas');
  await page.waitForTimeout(SETTLE_MS);
}

const hints = (page) => page.$$eval('[data-testid="first-hints"] li', (items) => items.map((li) => li.dataset.hint));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`) });
const text = (page, selector) => page.evaluate((s) => document.querySelector(s)?.textContent ?? '', selector);

try {
  // ---- the opening view, and the hints going as they are used ------------------------------------------------------
  const first = await visitor();
  const { page } = first;
  await open(page);
  await shot(page, 'opening-desktop');
  const stats = await text(page, '.ov-stats');
  check('opens at 1000 BCE with people counted', /1000 BC/.test(stats) && /113M people/.test(stats), stats.slice(0, 60));
  check('the opening view carries no past-water or ice note', !/Past water|Ice sheets/.test(stats), stats);
  check('a new visitor sees the scrub and zoom hints', same(await hints(page), ['time', 'zoom']), String(await hints(page)));

  await page.focus('[role="slider"][aria-label="Time"]');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(800);
  check('moving through time removes the scrub hint', same(await hints(page), ['zoom']), String(await hints(page)));

  await page.mouse.move(640, 360);
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, -200);
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(1500);
  check('zooming in removes the zoom hint', same(await hints(page), []), String(await hints(page)));

  await open(page);
  check('used hints stay gone on the next visit', same(await hints(page), []), String(await hints(page)));

  await open(page, '?year=-1000&lat=41.9&lon=12.5&zoom=13');
  await page.waitForSelector('[data-testid="featured-person"]');
  check('"click someone" appears once someone is on screen', same(await hints(page), ['person']), String(await hints(page)));
  await shot(page, 'person-hint');
  await page.click('[data-testid="featured-person"]');
  await page.waitForSelector('[aria-label="What we know here"]');
  await page.waitForTimeout(500);
  check('opening a person removes it', same(await hints(page), []), String(await hints(page)));

  // ---- the About page, from the "?" panel ---------------------------------------------------------------------------------
  await open(page);
  await shot(page, 'returning-desktop');
  await page.click('[data-testid="explain-toggle"]');
  const [about] = await Promise.all([first.context.waitForEvent('page'), page.click('[data-testid="about-link"]')]);
  const images = [];
  about.on('request', (r) => /\/(grid|terrain)\//.test(r.url()) && images.push(r.url()));
  await about.waitForSelector('[data-dataset]');
  await about.reload({ waitUntil: 'networkidle' });
  check('the "?" opens /about in a new tab', new URL(about.url()).pathname === '/about', about.url());
  check('the map stays where it was', new URL(page.url()).pathname === '/', page.url());
  const rows = await about.$$eval('[data-dataset]', (els) => els.map((el) => ({ id: el.dataset.dataset, links: el.querySelectorAll('a').length })));
  check('one row per dataset, each with a link', rows.length >= 20 && rows.every((r) => r.links >= 1), `${rows.length} rows`);
  const body = await about.evaluate(() => document.body.textContent);
  check('the measured / modelled / imagined table is there', ['Measured', 'Modelled', 'Imagined'].every((k) => body.includes(k)));
  check('/about asks for no map images', images.length === 0, images.slice(0, 3).join(' '));
  await about.screenshot({ path: path.join(out, 'about-desktop.png') });
  const scrolled = await about.evaluate(() => {
    const main = document.querySelector('main');
    main.scrollTop = main.scrollHeight;
    return main.scrollTop;
  });
  check('/about scrolls to its end', scrolled > 0, `${scrolled}px`);
  await about.screenshot({ path: path.join(out, 'about-desktop-end.png') });
  await about.click('text=Back to the map');
  await about.waitForSelector('main[data-loading="false"] canvas', { timeout: WAIT_MS });
  check('"Back to the map" draws the map', new URL(about.url()).pathname === '/' && /1000 BC/.test(await text(about, '.ov-stats')), about.url());

  // ---- the share card ------------------------------------------------------------------------------------------------
  const html = await (await fetch(`${base}/`)).text();
  const meta = (key) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html)?.[1];
  const wanted = ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card', 'twitter:image', 'description'];
  check('title, description, Open Graph and Twitter tags are in the HTML', wanted.every(meta) && /<title>Footsteps of Time<\/title>/.test(html), wanted.filter((k) => !meta(k)).join(' '));
  const card = new URL(meta('og:image') ?? 'https://x/missing').pathname;
  const size = await sharp(path.join(WEB, 'out', card)).metadata();
  check('the card image the tags name is 1200 × 630', size.width === 1200 && size.height === 630, `${card} ${size.width}×${size.height}`);

  // ---- counts past HYDE are not called HYDE's -----------------------------------------------------------------------
  const modern = await visitor();
  await open(modern.page, '?year=2000&lat=41.9&lon=12.5&zoom=7&mode=units&hints=0');
  await modern.page.click('[data-testid="notes-toggle"]');
  const legend = await text(modern.page, '[data-testid="count-note"]');
  check('2000: the legend names GHS-POP', /GHS-POP/.test(legend) && !/HYDE estimates/.test(legend), legend);
  await modern.page.mouse.click(660, 300);
  // The ⓘ is there once the year's counts are in the panel.
  const info = '[aria-label="What we know here"] button[aria-label="How these counts are estimated"]';
  await modern.page.waitForSelector(info).catch(async (error) => {
    await shot(modern.page, 'modern-cell-failed');
    throw error;
  });
  await modern.page.click(info);
  const panel = await text(modern.page, '[aria-label="What we know here"]');
  check('2000: the cell card names GHS-POP, not a HYDE estimate', /GHS-POP/.test(panel) && !/HYDE estimate/.test(panel), panel.slice(0, 200));
  await shot(modern.page, 'modern-cell');
  await modern.context.close();

  // ---- status notes only for what shows ------------------------------------------------------------------------------
  const quiet = await visitor();
  await open(quiet.page, '?year=-1000&lat=20&lon=0&zoom=1.5&hints=0');
  const world = await text(quiet.page, '.ov-stats');
  check('world view, 1000 BCE: the Basin of Mexico lakes, a speck, are not named', !/Basin of Mexico/.test(world), world);
  await shot(quiet.page, 'notes-world-1000bce');
  await open(quiet.page, '?year=-1000&lat=19.4&lon=-99.0&zoom=7&hints=0');
  const mexico = await text(quiet.page, '.ov-stats');
  check('over the Basin of Mexico they are', /Basin of Mexico/.test(mexico), mexico);
  await open(quiet.page, '?year=1900&lat=20&lon=0&zoom=1.5&hints=0');
  const now = await text(quiet.page, '.ov-stats');
  check('world view, 1900: today’s ice gets no note', !/Ice sheets/.test(now), now);
  await shot(quiet.page, 'notes-world-1900');
  await open(quiet.page, '?year=-20000&lat=20&lon=0&zoom=1.5&hints=0');
  const lgm = await text(quiet.page, '.ov-stats');
  check('world view, 20,000 BCE: the great ice sheets are named', /Ice sheets/.test(lgm), lgm);
  await quiet.context.close();
  await first.context.close();

  // ---- a phone --------------------------------------------------------------------------------------------------------
  const phone = await visitor('phone');
  await open(phone.page);
  check('phone: scrub and zoom hints', same(await hints(phone.page), ['time', 'zoom']), String(await hints(phone.page)));
  check('phone: the hints say pinch', await phone.page.isVisible('text=Pinch to zoom in'));
  await shot(phone.page, 'opening-phone');
  const clear = await phone.page.evaluate(() => {
    const h = document.querySelector('[data-testid="first-hints"]').getBoundingClientRect();
    return ['.ov-stats', '[aria-label="Map controls"]'].every((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return h.top >= r.bottom || h.bottom <= r.top || h.left >= r.right || h.right <= r.left;
    });
  });
  check('phone: the hints do not cover the year panel or the controls', clear);
  await phone.page.goto(`${base}/about`);
  await phone.page.waitForSelector('[data-dataset]');
  const wide = await phone.page.evaluate(() => document.querySelector('main').scrollWidth - document.querySelector('main').clientWidth);
  check('phone: /about does not scroll sideways', wide <= 0, `${wide}px over`);
  await shot(phone.page, 'about-phone');
  await phone.context.close();

  check('no page errors', pageErrors.length === 0, pageErrors.join(' | '));
} finally {
  await browser.close();
  server.close();
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(results, null, 2));
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} passed; evidence in ${out}`);
process.exit(failed ? 1 : 0);
