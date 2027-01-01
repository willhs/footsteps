// A made-up world for browser checks on a machine with no data/, no network and no graphics card: a plain Earth, one biome, rolling hills,
// and the same people in every year: 300 to 150,000 a degree, from the Sahel to Scandinavia. Two builds get the same bytes, so they can be compared; it proves nothing about real places.
//
//   const browser = await launch(CPU_BROWSER);   // scripts/browser.mjs
//   await madeUpWorld(pageOrContext);            // before the page is opened
//   await pageOrContext.addInitScript(drawOnDemand);   // and nothing is drawn until window.__draw = true
import sharp from 'sharp';
import { EXTERNAL_DEM } from './visual-lib.mjs';

/** WebGL on the CPU. Chrome's watchdog can take a slow frame there for a hung GPU, so it is off. Shared memory in /dev/shm, not
 * (Playwright's default) in files under /tmp: where a disk quota is nearly used up, those end the browser. */
export const CPU_BROWSER = {
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-gpu-watchdog',
  ],
  ignoreDefaultArgs: ['--disable-dev-shm-usage'],
};

/** Runs in the page before its own code: nothing is drawn until `window.__draw` is true. The CPU takes up to seconds a frame over the
 * ground's vertices, and everything the page makes, keeps and hands to deck.gl is the same without. */
export function drawOnDemand() {
  const proto = WebGL2RenderingContext.prototype;
  for (const name of [
    'drawArrays',
    'drawElements',
    'drawArraysInstanced',
    'drawElementsInstanced',
    'drawRangeElements',
  ]) {
    const real = proto[name];
    proto[name] = function (...args) {
      if (window.__draw) real.apply(this, args);
    };
  }
}

const flat = (width, height, background) =>
  sharp({ create: { width, height, channels: 3, background } });
const EARTH = await flat(512, 256, { r: 110, g: 120, b: 80 })
  .webp({ lossless: true })
  .toBuffer();
/** public/habitat_meta.json: red is the biome (4, temperate forest), green the temperature, blue the rain. */
const HABITAT = await flat(720, 360, { r: 4, g: 120, b: 180 })
  .webp({ lossless: true })
  .toBuffer();
/** A population image, one cell a degree: lib/peopleLevels.ts `level`, red the high byte and green the low one. */
const PEOPLE = await people({ west: -11, east: 51, south: 4, north: 66 });
function people({ west, east, south, north }) {
  const [width, height, LEVELS, MAX_PEOPLE] = [360, 180, 1023, 5_000_000];
  const px = Buffer.alloc(width * height * 3);
  for (let lat = south; lat < north; lat++)
    for (let lon = west; lon < east; lon++) {
      const inCell = 300 * 2 ** ((lon * 7 + lat * 13 + 1000) % 10); // 300 to 150,000, unlike the cells beside it
      const level = Math.round(
        (Math.log1p(inCell) / Math.log1p(MAX_PEOPLE)) * LEVELS,
      );
      px.set(
        [level >> 8, level & 255, 0],
        ((89 - lat) * width + lon + 180) * 3,
      );
    }
  return sharp(px, { raw: { width, height, channels: 3 } })
    .webp({ lossless: true })
    .toBuffer();
}

/** A Terrarium tile of rolling hills, 200 to 1000 m, that meet across tile edges. */
async function hills(url) {
  const [z, x, y] = url
    .match(/(\d+)\/(\d+)\/(\d+)\.png/)
    .slice(1)
    .map(Number);
  const px = Buffer.alloc(256 * 256 * 3);
  const turns = (2 * Math.PI * 256) / 2 ** z; // whole waves round the world at every zoom
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++) {
      const h =
        600 +
        200 * Math.sin((x + i / 256) * turns) +
        200 * Math.cos((y + j / 256) * turns) +
        32768;
      px.set([h >> 8, h & 255, (h % 1) * 256], (j * 256 + i) * 3);
    }
  return sharp(px, { raw: { width: 256, height: 256, channels: 3 } })
    .png()
    .toBuffer();
}
const tiles = new Map();
const tile = (url) => tiles.get(url) ?? tiles.set(url, hills(url)).get(url);

/** Answers the page's data requests. `net` is read at each request: `people` is another population image, `demFails` fails the elevation
 * tiles, `holdHabitat` is waited for. */
export async function madeUpWorld(page, net = {}) {
  const image = (body, contentType = 'image/webp') => ({
    body,
    contentType,
    headers: { 'access-control-allow-origin': '*' },
  });
  await page.route('**/terrain/earth_*', (r) => r.fulfill(image(EARTH)));
  await page.route('**/grid/humans_*', (r) => r.fulfill(image(net.people ?? PEOPLE)));
  await page.route('**/habitat/bp_*', async (r) => {
    if (net.holdHabitat) await net.holdHabitat;
    await r.fulfill(image(HABITAT));
  });
  await page.route(EXTERNAL_DEM, async (r) =>
    net.demFails
      ? r.abort()
      : r.fulfill(image(await tile(r.request().url()), 'image/png')),
  );
}
