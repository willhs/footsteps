#!/usr/bin/env node
// The phone layout (docs/ops/mobile.md), driven as a finger would: the sheet and `?sheet=0` upright and on its side, the explanations that were
// hover-only, and the North and Tilt buttons. Headless Chromium dressed as a phone, real data; not a real phone.
//
//   pnpm build && node scripts/verify-phone-layout.mjs [--out DIR] [--base URL] [--data DIR]
//
// Writes screenshots and report.json to <out> (default phone-out/layout, not in git); exits 1 when a check fails.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveStatic } from './static-server.mjs';
import { connectDeck, gesture, pickPerson } from './page-deck.mjs';
import { DEVICES, DRAWN, cacheElevationTiles, dataRoots, findDataRoot, sceneUrl } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []));
const out = path.resolve(args.out ?? path.join(WEB, 'phone-out', 'layout'));
fs.mkdirSync(out, { recursive: true });

const UPRIGHT = DEVICES.phone;
const SIDEWAYS = { ...DEVICES.phone, viewport: { width: 844, height: 390 } };
const ROME = { year: -1000, lat: 41.9, lon: 12.5, zoom: 9 };
/** Before HYDE, so the time bar says "modelled". */
const ICE_AGE = { year: -20000, lat: 45, lon: 10, zoom: 5 };
/** The whole map's groups are counted last, minutes on a loaded machine. */
const WAIT_MS = 300_000;
const TAP_RETRY_MS = 5000;
const TAP_ATTEMPTS = 12;

let server = null;
let base = args.base;
if (!base) {
  const dataRoot = findDataRoot(WEB, args.data ?? process.env.FOOTSTEPS_DATA);
  if (!dataRoot) throw new Error('No real data: pass --data DIR (a folder holding data/tiles) or set FOOTSTEPS_DATA.');
  ({ server, base } = await serveStatic([path.join(WEB, 'out'), ...dataRoots(dataRoot)]));
}

const report = { checks: [] };
const check = (name, ok, detail) => {
  report.checks.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === undefined ? '' : ` · ${JSON.stringify(detail)}`}`);
};

const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function open(device, scene, query = {}) {
  const context = await browser.newContext(device);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await cacheElevationTiles(context, path.join(WEB, 'visual-cache'), (url) => errors.push(`tile failed: ${url}`));
  await page.goto(sceneUrl(base, { ...scene, query }), { waitUntil: 'commit' });
  await page.waitForFunction((drawn) => !!document.querySelector(drawn), DRAWN, { timeout: WAIT_MS, polling: 200 });
  await page.waitForFunction(() => document.querySelector('main')?.getAttribute('data-loading') === 'false', undefined, { timeout: WAIT_MS });
  await connectDeck(page);
  await page.waitForTimeout(2500);
  const cdp = await context.newCDPSession(page);
  return { context, page, cdp, errors };
}

const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`), animations: 'disabled', timeout: WAIT_MS });

/** The boxes of the three pieces, which pairs cover each other, and how much of the open card can be seen. */
const layout = (page) =>
  page.evaluate(() => {
    const parts = {
      controls: document.querySelector('.ov-controls'),
      timeBar: document.querySelector('[data-testid="time-bar"]')?.closest('.ov-panel'),
      cards: document.querySelector('[data-testid="phone-sheet"]') ?? document.querySelector('.ov-column > :last-child'),
    };
    const boxes = Object.fromEntries(
      Object.entries(parts).filter(([, el]) => el).map(([k, el]) => {
        const r = el.getBoundingClientRect();
        return [k, { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }];
      }),
    );
    const names = Object.keys(boxes);
    const overlaps = [];
    for (let i = 0; i < names.length; i++)
      for (let j = i + 1; j < names.length; j++) {
        const a = boxes[names[i]];
        const b = boxes[names[j]];
        if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1) overlaps.push(`${names[i]}+${names[j]}`);
      }
    // The room the open card has to scroll in: the sheet's body, or the card itself.
    const scroller = document.querySelector('[data-testid="phone-sheet"] .ov-sheet-body') ?? document.querySelector('[aria-label="What we know here"]');
    const offScreen = names.filter((k) => boxes[k].x < 0 || boxes[k].y < 0 || boxes[k].x + boxes[k].w > innerWidth || boxes[k].y + boxes[k].h > innerHeight);
    return { boxes, overlaps, offScreen, cardRoom: scroller ? scroller.clientHeight : null };
  });

const view = (page) =>
  page.evaluate(() => {
    const v = window.__deck.getViewports()[0];
    return { pitch: Math.round(v.pitch ?? 0), bearing: Math.round(v.bearing ?? 0) };
  });

/** Tap the open map between the panels, so the "What we know here" card opens. */
async function openCard(page) {
  const spot = await page.evaluate(() => {
    for (let y = innerHeight * 0.45; y > 40; y -= 20)
      for (let x = innerWidth * 0.35; x < innerWidth; x += 30) {
        // The map: deck.gl lays its own divs over the canvas, so look for a spot under no panel or control.
        const el = document.elementFromPoint(x, y);
        if (el && !el.closest('.ov-panel, .ov-sheet, button')) return { x, y };
      }
    return null;
  });
  if (!spot) throw new Error('No exposed map area to tap.');
  // One tap is not enough: a tap sent while the page is still busy drawing the groups is dropped (as scripts/visual.mjs found).
  for (let attempt = 1; ; attempt++) {
    await page.touchscreen.tap(spot.x, spot.y);
    const shown = await page.waitForSelector('[aria-label="What we know here"]', { timeout: TAP_RETRY_MS }).catch(() => null);
    if (shown) break;
    if (attempt === TAP_ATTEMPTS) throw new Error(`no card after ${attempt} taps at ${JSON.stringify(spot)}`);
  }
  await page.waitForTimeout(2000);
}

async function dragHandle(cdp, page, dy) {
  const box = await page.getByTestId('sheet-handle').boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await gesture(cdp, page, (t) => [[x, y + dy * t]], 8);
}
const snapOf = (page) => page.getByTestId('phone-sheet').getAttribute('data-snap');

try {
  // Upright, as it is now and with the sheet.
  for (const sheet of [false, true]) {
    const name = sheet ? 'upright-sheet' : 'upright-no-sheet';
    const { context, page, cdp, errors } = await open(UPRIGHT, ROME, sheet ? {} : { sheet: '0' });
    await shot(page, `${name}-1-rest`);
    const rest = await layout(page);
    check(`${name}: at rest nothing covers anything`, !rest.overlaps.length && !rest.offScreen.length, rest.overlaps.concat(rest.offScreen));
    if (sheet) check(`${name}: starts at a peek`, (await snapOf(page)) === 'peek', rest.boxes.cards);
    await openCard(page);
    await shot(page, `${name}-2-card`);
    const opened = await layout(page);
    report[`${name}-card`] = opened;
    // The stacked cards start below the controls, so those must not grow while a card is open; the sheet does not care.
    check(`${name}: Tilt is ${sheet ? 'still offered' : 'put away'} while the card is open`, (await page.getByTestId('camera-tilt').count()) === (sheet ? 1 : 0), { cardRoom: opened.cardRoom });
    if (sheet) {
      check(`${name}: a place opens at the peek, its first facts clear of the other panels`, (await snapOf(page)) === 'peek' && !opened.overlaps.length, { overlaps: opened.overlaps, cardRoom: opened.cardRoom });
      await page.getByTestId('sheet-handle').tap();
      const half = await layout(page);
      await dragHandle(cdp, page, -200);
      await shot(page, `${name}-3-full`);
      const full = await layout(page);
      check(`${name}: dragging up gives the card the height above the time bar`, (await snapOf(page)) === 'full' && full.cardRoom > half.cardRoom && !full.overlaps.includes('timeBar+cards'), { cardRoom: full.cardRoom });
      await page.evaluate(() => (document.querySelector('.ov-sheet-body').scrollTop = 10_000));
      await shot(page, `${name}-4-full-scrolled`);
      await dragHandle(cdp, page, 200);
      await dragHandle(cdp, page, 200);
      check(`${name}: dragging down twice returns to a peek`, (await snapOf(page)) === 'peek');
      await shot(page, `${name}-5-peek-with-card`);
      await page.getByTestId('sheet-handle').tap();
      check(`${name}: a tap on the handle raises it`, (await snapOf(page)) === 'half');
      await page.getByRole('region', { name: 'What we know here' }).getByRole('button', { name: 'Close', exact: true }).tap();
      await page.waitForTimeout(500);
      check(`${name}: closing the card gives the map back`, (await snapOf(page)) === 'peek');
    }
    check(`${name}: no page errors`, !errors.length, errors.slice(0, 3));
    await context.close();
  }

  // The long card from the task: tap an actual person in the rendered scene, then read it in the full sheet.
  {
    const { context, page, cdp, errors } = await open(UPRIGHT, { ...ROME, zoom: 12.8 });
    let person;
    await page.waitForFunction(() => window.__deck.props.layers.flat(Infinity).some((l) => l?.id === 'people' && l.props.data?.length), undefined, { timeout: WAIT_MS });
    for (let attempt = 1; attempt <= TAP_ATTEMPTS; attempt++) {
      person = await pickPerson(page, { x: 30, y: 260 });
      if (person) break;
      await page.waitForTimeout(TAP_RETRY_MS);
    }
    if (!person) throw new Error('No person can be picked on the exposed phone map.');
    await page.touchscreen.tap(person.x, person.y);
    await page.getByRole('button', { name: 'How this person is imagined' }).waitFor({ timeout: WAIT_MS });
    check('a tapped person opens in the half sheet', (await snapOf(page)) === 'half');
    await shot(page, 'person-half');
    await dragHandle(cdp, page, -200);
    const room = await layout(page);
    check('the full sheet gives the person card over 600 px to scroll', (await snapOf(page)) === 'full' && room.cardRoom > 600, room.cardRoom);
    await page.locator('.ov-sheet-body').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    const scrolled = await page.locator('.ov-sheet-body').evaluate((el) => ({ top: el.scrollTop, bottom: el.scrollHeight - el.clientHeight }));
    check('the person card scrolls to its end in the sheet', scrolled.top > 0 && Math.abs(scrolled.top - scrolled.bottom) < 2, scrolled);
    await shot(page, 'person-full-scrolled');
    check('person card: no page errors', !errors.length, errors.slice(0, 3));
    await context.close();
  }

  // On its side.
  for (const sheet of [false, true]) {
    const name = sheet ? 'sideways-sheet' : 'sideways-no-sheet';
    const { context, page, errors } = await open(SIDEWAYS, ROME, sheet ? {} : { sheet: '0' });
    await shot(page, `${name}-1-rest`);
    await openCard(page);
    await shot(page, `${name}-2-card`);
    const card = await layout(page);
    report[`${name}-card`] = card;
    if (sheet) check(`${name}: a card open covers no other panel, and has most of the height`, !card.overlaps.length && !card.offScreen.length && card.cardRoom > 300, card);
    else console.log(`      ${name} (for comparison): card room ${card.cardRoom}, overlaps ${card.overlaps.join(', ') || 'none'}`);
    check(`${name}: no page errors`, !errors.length, errors.slice(0, 3));
    await context.close();
  }

  // Explanations by touch, the camera buttons and the switches (on without any flag).
  {
    const { context, page, cdp, errors } = await open(UPRIGHT, ICE_AGE);
    await page.getByText('modelled', { exact: true }).tap();
    const note = page.getByTestId('touch-title');
    check('tapping "modelled" on the time bar explains it', await note.isVisible() && /Before 10,000 BCE/.test(await note.innerText()));
    await shot(page, 'touch-title-modelled');
    await page.touchscreen.tap(200, 420);
    check('the next tap puts the note away', !(await note.isVisible()));
    await page.waitForTimeout(500);
    await page.getByTestId('controls-draw').tap();
    const dial = await page.getByRole('slider', { name: /Time of day/ }).boundingBox();
    await page.touchscreen.tap(dial.x + dial.width / 2, dial.y + dial.height - 6);
    check('touching the time-of-day dial explains it', await note.isVisible() && /drag the sun/.test(await note.innerText()));
    await shot(page, 'touch-title-dial');
    await page.getByTestId('controls-draw').tap();
    await openCard(page);
    await page.locator('[aria-label="What we know here"] li[title]').first().tap();
    check('tapping a fact icon row names it', await note.isVisible(), await note.innerText().catch(() => null));
    await shot(page, 'touch-title-fact');
    await page.getByRole('region', { name: 'What we know here' }).getByRole('button', { name: 'Close', exact: true }).tap();
    // Retried like the map taps: on a busy page a tap can be dropped. The button toggles, so only tap while the menu is shut.
    const describe = page.getByText(/^All \d+ options$/);
    for (let attempt = 1; attempt <= TAP_ATTEMPTS && !(await describe.isVisible()); attempt++) {
      await page.getByTestId('controls-draw').tap();
      await describe.waitFor({ timeout: TAP_RETRY_MS }).catch(() => {});
    }
    await describe.tap();
    await page.getByRole('button', { name: 'What are these?' }).tap();
    await shot(page, 'features-described');
    // Readable: every switch's row is as tall as its words (a squashed row prints over the next one).
    const squashed = await page.locator('[data-panel="draw"] [role="switch"]').evaluateAll((labels) => labels.filter((l) => l.scrollHeight > l.clientHeight + 1).map((l) => l.textContent.slice(0, 30)));
    check('the full list of switches can be read', (await page.getByText('Dated ice-sheet edges', { exact: false }).isVisible()) && !squashed.length, squashed.slice(0, 3));
    check('no camera buttons on a level, north-up world view', (await page.getByTestId('camera-north').count()) + (await page.getByTestId('camera-tilt').count()) === 0);
    check('touch notes: no page errors', !errors.length, errors.slice(0, 3));
    await context.close();
  }
  {
    const { context, page, cdp, errors } = await open(UPRIGHT, ROME);
    const before = await view(page);
    const c = { x: 195, y: 470 };
    await gesture(cdp, page, (t) => [[c.x - 70 * Math.cos(t), c.y - 70 * Math.sin(t)], [c.x + 70 * Math.cos(t), c.y + 70 * Math.sin(t)]]);
    await page.waitForTimeout(800);
    const twisted = await view(page);
    check('a two-finger twist turns the map and a North button appears', twisted.bearing !== 0 && (await page.getByTestId('camera-north').isVisible()), { before, twisted });
    await shot(page, 'camera-twisted');
    await page.getByTestId('camera-north').tap();
    await page.waitForTimeout(800);
    check('North puts it back', (await view(page)).bearing === 0 && (await page.getByTestId('camera-north').count()) === 0, await view(page));
    await page.getByTestId('camera-tilt').tap();
    await page.waitForTimeout(4000);
    check('Tilt tilts the close-up', (await view(page)).pitch === 55, await view(page));
    await shot(page, 'camera-tilted');
    await page.getByTestId('camera-tilt').tap();
    await page.waitForTimeout(800);
    check('Flat lays it back', (await view(page)).pitch === 0, await view(page));
    check('camera: no page errors', !errors.length, errors.slice(0, 3));
    await context.close();
  }

  // A mouse on a large screen sees none of it, even with the flag.
  {
    const { context, page, errors } = await open(DEVICES.desktop, ROME, { sheet: '1' });
    const state = await page.evaluate(() => ({
      attribute: 'phoneSheet' in document.documentElement.dataset,
      sheet: !!document.querySelector('[data-testid="phone-sheet"]'),
      camera: !!document.querySelector('[data-testid^="camera-"]'),
    }));
    check('desktop with ?sheet=1: no sheet and no camera buttons', !state.attribute && !state.sheet && !state.camera, state);
    check('desktop: no page errors', !errors.length, errors.slice(0, 3));
    await context.close();
  }
} finally {
  await browser.close();
  server?.close();
  fs.writeFileSync(path.join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
}
const failed = report.checks.filter((c) => !c.ok).length;
console.log(`\n${report.checks.length - failed}/${report.checks.length} checks pass · ${out}`);
process.exit(failed ? 1 : 0);
