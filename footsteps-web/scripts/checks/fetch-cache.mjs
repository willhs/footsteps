// Two checks of "fetch a file once, decode it, keep it" (lib/loadOnce.ts) in a real browser with real data:
//   retry   the first /ground/index.json request fails; hovering again must ask again and show the ground picture
//   memory  the 3D ground is panned and stepped through MEMORY_YEARS terrain years; only the last few era images may stay as
//           raw pixels (panning makes new 3D layers each year, and deck.gl keeps what each one started with)
//
//   pnpm check:browser --only fetch-cache [--base URL for another build]
import fs from 'node:fs';
import path from 'node:path';
import { mapReady } from '../browser.mjs';
import { VIEWPORT } from '../visual-lib.mjs';
import { context } from './context.mjs';
const { newPage, base, out } = context();
/** Width of the era images (footstep-generator/terrain_image.py): how the check tells their pixels from other reads. */
const ERA_WIDTH = 2048;
const ERA_BYTES = ERA_WIDTH * (ERA_WIDTH / 2) * 4;
/** Era pixel arrays the page may still hold: ERA_PIXELS_KEPT (hooks/useCloseUpGround.ts). The colour pyramid is off here,
 * so its reference photo is not read. */
const MAX_ERA_ARRAYS = 4;
const MEMORY_YEARS = 40;
/** How far the map is dragged west before each year, so new ground tiles come into view. */
const PAN_PX = 350;
const QUIET_MS = 1200;
const TIMEOUT_MS = 90_000;


/** A page, and a wait for it to settle. */
async function openPage() {
  const { context, page, net } = await newPage({ reducedMotion: 'reduce' });
  const settle = async () => {
    await page.waitForTimeout(300);
    if (!(await mapReady(page, net, { quietMs: QUIET_MS, timeout: TIMEOUT_MS }))) throw new Error('the page never settled');
  };
  return { context, page, settle };
}

async function retryCheck() {
  const { context, page, settle } = await openPage();
  let asked = 0;
  await page.route('**/ground/index.json', (route) => (++asked === 1 ? route.abort() : route.continue()));
  await page.goto(`${base}/?year=-1000&lat=42&lon=13&zoom=5&still=1&terrain_tiles=0&spread=0`);
  await settle();
  const card = page.getByTestId('hover-card');
  const picture = card.locator('img');
  const hover = async () => {
    await page.mouse.move(VIEWPORT.width / 2 - 20, VIEWPORT.height / 2 - 10);
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await card.waitFor({ timeout: TIMEOUT_MS });
    await settle();
  };
  await hover();
  const afterFailure = { requests: asked, pictures: await picture.count() };
  // Off the map (onto the time bar) takes the card away; coming back is the next ask.
  const bar = await page.getByRole('slider', { name: 'Time', exact: true }).boundingBox();
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
  await card.waitFor({ state: 'detached', timeout: TIMEOUT_MS });
  await hover();
  await picture.waitFor({ timeout: 10_000 }).catch(() => {});
  const secondHover = { requests: asked, pictures: await picture.count() };
  await context.close();
  return { afterFailure, secondHover, ok: afterFailure.pictures === 0 && secondHover.requests === 2 && secondHover.pictures === 1 };
}

async function memoryCheck() {
  const { context, page, settle } = await openPage();
  // A weak hold on every era-sized pixel read, so the ones still alive after a full GC are exactly the ones the app kept.
  await page.addInitScript((width) => {
    window.__eraReads = [];
    const read = OffscreenCanvasRenderingContext2D.prototype.getImageData;
    OffscreenCanvasRenderingContext2D.prototype.getImageData = function (...args) {
      const out = read.apply(this, args);
      if (out.width === width && out.height === width / 2) window.__eraReads.push(new WeakRef(out.data));
      return out;
    };
  }, ERA_WIDTH);
  const cdp = await context.newCDPSession(page);
  const measure = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(500);
    await cdp.send('HeapProfiler.collectGarbage');
    // `which` numbers the reads still held, in the order they were made: it says whether the old or the newest are kept.
    const eraArrays = await page.evaluate(() => {
      const which = window.__eraReads.flatMap((r, i) => (r.deref() ? [i] : []));
      return { read: window.__eraReads.length, held: which.length, which };
    });
    const heap = await cdp.send('Runtime.getHeapUsage');
    const mb = (bytes) => Math.round(bytes / 1e6);
    // Process size is left out on purpose: macOS compresses idle pages, so it swings by hundreds of MB either way.
    return {
      eraImagesRead: eraArrays.read,
      eraImagesHeld: eraArrays.held,
      heldReads: eraArrays.which.join(' '),
      eraPixelsMB: mb(eraArrays.held * ERA_BYTES),
      arrayBuffersMB: mb(heap.backingStorageSize),
      jsHeapMB: mb(heap.usedSize),
    };
  };

  await page.goto(`${base}/?year=-1000&lat=26&lon=32&zoom=9&still=1&terrain_tiles=0&spread=0`);
  await settle();
  const first = await measure();
  const pan = async () => {
    await page.mouse.move(VIEWPORT.width / 2 + 250, VIEWPORT.height / 2);
    await page.mouse.down();
    await page.mouse.move(VIEWPORT.width / 2 + 250 - PAN_PX, VIEWPORT.height / 2, { steps: 8 });
    await page.waitForTimeout(300); // held still before letting go: no fling
    await page.mouse.up();
    await settle();
  };
  for (let i = 1; i <= MEMORY_YEARS; i++) {
    await pan();
    await page.getByTestId('year-label').click();
    await page.getByRole('textbox', { name: 'Go to year' }).fill(`${1000 * (i + 1)} BCE`);
    await page.keyboard.press('Enter');
    await settle();
  }
  const last = await measure();
  await context.close();
  return { yearsVisited: MEMORY_YEARS, first, last, ok: last.eraImagesRead >= MEMORY_YEARS && last.eraImagesHeld <= MAX_ERA_ARRAYS };
}

const result = { site: base, retry: await retryCheck(), memory: await memoryCheck() };
console.log(JSON.stringify(result, null, 2));
fs.writeFileSync(path.join(out, 'fetch-cache.json'), `${JSON.stringify(result, null, 2)}\n`);
if (!result.retry.ok || !result.memory.ok) throw new Error(`fetch-cache failed: retry ${result.retry.ok}, memory ${result.memory.ok}`);
