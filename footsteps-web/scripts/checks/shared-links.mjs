// A shared link in a real browser, at phone and desktop size (docs/ops/shared-links.md).
//
//   round trip   drag, zoom and change the year: the address follows with no new history entry, and opening it in a fresh browser
//                gives the same picture and the same address
//   equator      a sun set in the north and panned south opens as the sender saw it
//   history      Back and Forward, also after coming from /about, and "Reload to apply" return to the view as it was left
//   saved        choices saved in a browser change the plain address, not a link to a view
//   broken       bad addresses open a map: no error screen, no page error, not blank, nothing left loading
//
//   pnpm check:browser --only shared-links --build
//
// The data is made up (scripts/made-up-world.mjs), so this needs no data/ and no network, and runs on the CPU's WebGL.
import path from 'node:path';
import sharp from 'sharp';
import { mapReady, typeYear } from '../browser.mjs';
import { madeUpWorld } from '../made-up-world.mjs';
import { context } from './context.mjs';

const { newPage, base, out } = context();

const SIZES = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
const TIMEOUT_MS = 120_000;
/** Longer than the address waits for the map to rest (lib/address.ts ADDRESS_SETTLE_MS), with the drag's inertia. */
const SETTLE_MS = 1500;
/** Animations frozen, and no hint or hover card to differ between two pictures of one view. */
const STILL = 'still=1&hints=0&hover=0';
/** Two pictures of one view: the share of pixels allowed to differ by more than PIXEL_APART (of 255) in any channel. */
const PIXELS_DIFFERING = 0.005;
const PIXEL_APART = 24;
/** A map is not blank: the made-up Earth is mid-toned, the dark behind it is not. */
const BLANK_LUMA = 20;

const failures = [];
function check(what, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`);
  if (!ok) failures.push(what);
}

async function visitor(size) {
  const it = await newPage({ ...SIZES[size], timeout: TIMEOUT_MS });
  await madeUpWorld(it.context);
  return it;
}

async function ready({ page, net }) {
  const there = await mapReady(page, net, { timeout: TIMEOUT_MS });
  await page.waitForTimeout(SETTLE_MS);
  return there;
}

async function open(it, query) {
  await it.page.goto(`${base}/?${query}`, { waitUntil: 'commit' });
  return ready(it);
}

const addressOf = (page) => new URL(page.url()).search;
const entries = (page) => page.evaluate(() => history.length);
const seen = (page) =>
  page.evaluate(() => ({
    zoom: document.querySelector('[data-zoom]')?.getAttribute('data-zoom') ?? null,
    year: document.querySelector('[data-testid="year-label"]')?.textContent ?? null,
  }));

/** Drag the map and zoom in: a mouse with a wheel, or one finger and then two. */
async function move({ page, context: browserContext }, size) {
  const { width, height } = SIZES[size].viewport;
  const [x, y] = [width / 2, height / 3];
  if (size === 'desktop') {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 220, y + 90, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    await page.mouse.wheel(0, -300);
    await page.waitForTimeout(600);
    await page.mouse.move(width - 5, 5);
    return;
  }
  const touch = await browserContext.newCDPSession(page);
  const send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) });
  const gesture = async (from, to) => {
    await send('touchStart', from);
    for (let step = 1; step <= 12; step++) await send('touchMove', from.map(([px, py], i) => [px + ((to[i][0] - px) * step) / 12, py + ((to[i][1] - py) * step) / 12]));
    await send('touchEnd', []);
    await page.waitForTimeout(600);
  };
  await gesture([[x, y]], [[x - 90, y + 80]]);
  await gesture([[x - 30, y], [x + 30, y]], [[x - 100, y], [x + 100, y]]);
}

/** The share of pixels that differ between two pictures of the same size. */
async function apart(a, b) {
  const raw = (png) => sharp(png).removeAlpha().raw().toBuffer();
  const [one, two] = await Promise.all([raw(a), raw(b)]);
  let differing = 0;
  for (let i = 0; i < one.length; i += 3) if ([0, 1, 2].some((c) => Math.abs(one[i + c] - two[i + c]) > PIXEL_APART)) differing++;
  return differing / (one.length / 3);
}

const picture = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`) });

async function roundTrip(size) {
  const sent = await visitor(size);
  const opening = `year=-1000&lat=30&lon=20&zoom=4&${STILL}`;
  await open(sent, opening);
  check(`${size}: a link opens and keeps its address until the view moves`, addressOf(sent.page) === `?${opening}`, addressOf(sent.page));
  const before = await entries(sent.page);
  // Writing the address must be only that: the same page and the same map, not a navigation Next would act on.
  await sent.page.evaluate(() => {
    window.sameWindow = true;
    for (const canvas of document.querySelectorAll('canvas')) canvas.sameCanvas = true;
  });
  const fetchedAgain = [];
  sent.page.on('request', (request) => {
    if (request.resourceType() === 'document' || request.url().includes('_rsc=')) fetchedAgain.push(request.url());
  });
  await move(sent, size);
  await typeYear(sent.page, '1500 CE');
  await ready(sent);
  const kept = await sent.page.evaluate(() => {
    const canvases = [...document.querySelectorAll('canvas')];
    return { window: window.sameWindow === true, canvases: canvases.length, same: canvases.filter((canvas) => canvas.sameCanvas).length };
  });
  check(
    `${size}: writing the address reloads nothing and keeps the same map`,
    kept.window && kept.canvases > 0 && kept.same === kept.canvases && !fetchedAgain.length,
    `${kept.same}/${kept.canvases} canvases kept, ${fetchedAgain.length} page requests`,
  );
  const address = addressOf(sent.page);
  const said = new URLSearchParams(address);
  check(
    `${size}: the address follows a drag, a zoom and a new year`,
    said.get('year') === '1500' && Number(said.get('zoom')) > 4 && said.get('lon') !== '20' && said.get('lat') !== '30',
    address,
  );
  check(`${size}: moving adds no history entry`, (await entries(sent.page)) === before, `${before} -> ${await entries(sent.page)}`);
  const there = await seen(sent.page);
  const one = await picture(sent.page, `${size}-sent`);

  const got = await visitor(size);
  await open(got, address.slice(1));
  check(`${size}: opening the address in a fresh browser gives the same address`, addressOf(got.page) === address, addressOf(got.page));
  const same = await seen(got.page);
  check(`${size}: and the same zoom and year`, JSON.stringify(same) === JSON.stringify(there), `${JSON.stringify(there)} / ${JSON.stringify(same)}`);
  const share = await apart(one, await picture(got.page, `${size}-opened`));
  check(`${size}: and the same picture`, share <= PIXELS_DIFFERING, `${(share * 100).toFixed(2)} % of pixels differ`);
  check(`${size}: no page error on the round trip`, !sent.errors.length && !got.errors.length, [...sent.errors, ...got.errors].join('; '));
  await sent.close();
  await got.close();
}

/** The dial's sun keeps the hemisphere it was set in when the view is panned over the equator, so the link must say it. Desktop
 * only: the gesture differs on a phone, the address does not. */
async function equator() {
  const sent = await visitor('desktop');
  await open(sent, `year=-1000&lat=20&lon=20&zoom=4&hour=18.25&${STILL}`);
  const latitude = () => Number(new URLSearchParams(addressOf(sent.page)).get('lat'));
  const { width } = SIZES.desktop.viewport;
  for (let drag = 0; drag < 6 && latitude() > -20; drag++) {
    await sent.page.mouse.move(width / 2, 600);
    await sent.page.mouse.down();
    await sent.page.mouse.move(width / 2, 100, { steps: 12 });
    await sent.page.mouse.up();
    await sent.page.waitForTimeout(SETTLE_MS);
  }
  await sent.page.mouse.move(width - 5, 5);
  await ready(sent);
  const address = addressOf(sent.page);
  const got = await visitor('desktop');
  await open(got, address.slice(1));
  const share = await apart(await picture(sent.page, 'equator-sent'), await picture(got.page, 'equator-opened'));
  check('a sun panned over the equator opens as sent', latitude() <= -20 && /sun=north/.test(address) && share <= PIXELS_DIFFERING, `${(share * 100).toFixed(2)} % of pixels differ, ${address}`);
  await sent.close();
  await got.close();
}

async function history_(size) {
  const it = await visitor(size);
  await open(it, `year=-1000&lat=30&lon=20&zoom=4&${STILL}`);
  await move(it, size);
  await ready(it);
  const left = addressOf(it.page);
  const then = await seen(it.page);
  const other = `year=100&lat=42&lon=12&zoom=6&${STILL}`;
  await open(it, other);
  await it.page.goBack({ waitUntil: 'commit' });
  await ready(it);
  check(
    `${size}: Back returns to the previous view as it was left`,
    addressOf(it.page) === left && JSON.stringify(await seen(it.page)) === JSON.stringify(then),
    addressOf(it.page),
  );
  await it.page.goForward({ waitUntil: 'commit' });
  await ready(it);
  check(`${size}: and Forward to the next`, addressOf(it.page) === `?${other}` && (await seen(it.page)).zoom === '6.0', addressOf(it.page));
  await it.close();
}

/** The map reached from /about, then left and returned to: Forward shows what the address says. A way there without a page
 * load would draw the view the first load read (lib/flags.ts). */
async function fromAbout(size) {
  const it = await visitor(size);
  await it.page.goto(`${base}/about`);
  await it.page.getByRole('link', { name: /Back to the map/ }).click();
  await it.page.waitForURL(`${base}/`, { waitUntil: 'commit' });
  await ready(it);
  await move(it, size);
  await typeYear(it.page, '1500 CE');
  await ready(it);
  const left = addressOf(it.page);
  const then = await seen(it.page);
  await it.page.goBack({ waitUntil: 'commit' });
  await it.page.waitForURL(/\/about/, { waitUntil: 'commit' });
  await it.page.goForward({ waitUntil: 'commit' });
  await it.page.waitForURL(`${base}/${left}`, { waitUntil: 'commit' });
  await ready(it);
  const now = await seen(it.page);
  check(
    `${size}: from /about, Back and Forward return to the view as it was left`,
    left.includes('year=1500') && addressOf(it.page) === left && JSON.stringify(now) === JSON.stringify(then),
    `${addressOf(it.page)}, left at ${JSON.stringify(then)}, got ${JSON.stringify(now)}`,
  );
  await it.close();
}

/** Links to the edges of the map keep their address. Near a pole or zoomed right out, the map holds the centre or zoom to what
 * the screen can show: that is not the visitor moving, so the link stays as it was sent. */
const EDGES = [
  'year=-1&lat=0&lon=180&zoom=4',
  'year=1&lat=0&lon=-180&zoom=4',
  'year=0&lat=85&lon=20&zoom=3',
  'year=2025&lat=-85&lon=-179.99999&zoom=6',
  'year=-100000&lat=30&lon=45&zoom=0.5',
  'year=1000&lat=30&lon=20&zoom=20',
];

async function edges(size) {
  for (const edge of EDGES) {
    const it = await visitor(size);
    const link = `${edge}&${STILL}`;
    const loaded = await open(it, link);
    check(`${size}: ?${edge} stays as written`, loaded && addressOf(it.page) === `?${link}` && !it.errors.length, `loaded ${loaded}, ${addressOf(it.page)}`);
    await it.close();
  }
}

/** Desktop only: the phone's controls sit behind another menu, and reload the same way. */
async function reloadAndGlobe() {
  const it = await visitor('desktop');
  await open(it, STILL);
  const before = await entries(it.page);
  await it.page.getByTestId('controls-draw').click();
  await it.page.getByRole('button', { name: /^All \d+ options$/ }).click();
  await it.page.getByRole('switch', { name: 'Ice sheets' }).click();
  await it.page.getByRole('button', { name: 'Reload to apply' }).click();
  await it.page.waitForURL(/ice=0/);
  await ready(it);
  const reloaded = addressOf(it.page);
  check('reload to apply keeps the view and adds one entry', /ice=0/.test(reloaded) && /year=-1000&lat=30&lon=62&zoom=2\.4/.test(reloaded) && (await entries(it.page)) === before + 1, reloaded);
  await it.page.goBack({ waitUntil: 'commit' });
  await ready(it);
  const back = addressOf(it.page);
  check('Back after it shows the view from before the change', !/ice=0/.test(back) && /year=-1000&lat=30&lon=62&zoom=2\.4/.test(back), back);

  await it.page.getByRole('button', { name: 'Globe view' }).click();
  await ready(it);
  const globe = addressOf(it.page);
  check('the globe is written to the address', /globe=1/.test(globe), globe);
  const flat = await visitor('desktop');
  await open(flat, globe.slice(1));
  const share = await apart(await picture(it.page, 'globe-sent'), await picture(flat.page, 'globe-opened'));
  check('and a fresh browser opens the globe from it', addressOf(flat.page) === globe && share <= PIXELS_DIFFERING * 4, `${(share * 100).toFixed(2)} % of pixels differ`);
  await flat.close();
  await it.close();
}

async function savedChoices() {
  const it = await visitor('desktop');
  await it.context.addInitScript(() => localStorage.setItem('footsteps.flags.v1', JSON.stringify({ ice: false, trees: false })));
  const link = `year=-1000&lat=30&lon=20&zoom=4&${STILL}`;
  await open(it, link);
  check('saved choices leave a link to a view as written', addressOf(it.page) === `?${link}`, addressOf(it.page));
  await open(it, STILL);
  check('saved choices apply to the plain address', /ice=0/.test(addressOf(it.page)) && /trees=0/.test(addressOf(it.page)), addressOf(it.page));
  await it.close();
}

const BROKEN = [
  'lat=200&lon=10&zoom=5',
  'lat=-200&lon=540&zoom=1000',
  'zoom=-5',
  'year=&lat=&lon=&zoom=',
  'year=rome&lat=51.5N&lon=12,5&zoom=close&hour=dusk',
  'year=99999999&lat=90&lon=-180&zoom=3',
  'year=-99999999&lat=-85&lon=180&zoom=3',
  'year=100&year=200&zoom=7&zoom=9&tilt=1&nothing=here&mode=banana',
  'dpr=0.0001',
  'dpr=100000',
  'utc=1e300',
  'warp=1e300',
  'lat=%&lon=%zz&year=%E0%A4',
];

async function broken(size) {
  for (const [i, query] of BROKEN.entries()) {
    const it = await visitor(size);
    const loaded = await open(it, query);
    const png = await picture(it.page, `${size}-broken-${i}`);
    const { channels } = await sharp(png).stats();
    const luma = 0.2126 * channels[0].mean + 0.7152 * channels[1].mean + 0.0722 * channels[2].mean;
    const failed = await it.page.getByText('Rendering Error').count();
    check(
      `${size}: ?${query} opens a map`,
      loaded && !failed && !it.errors.length && luma > BLANK_LUMA,
      `loaded ${loaded}, error screen ${failed}, brightness ${luma.toFixed(0)}${it.errors.length ? `, ${it.errors[0]}` : ''}`,
    );
    await it.close();
  }
}

for (const size of Object.keys(SIZES)) {
  await roundTrip(size);
  await history_(size);
  await fromAbout(size);
}
await equator();
await reloadAndGlobe();
await savedChoices();
for (const size of Object.keys(SIZES)) await edges(size);
for (const size of Object.keys(SIZES)) await broken(size);
if (failures.length) throw new Error(`${failures.length} shared-link checks failed: ${failures.join(' | ')}`);
