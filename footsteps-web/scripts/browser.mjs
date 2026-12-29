// One way for every script to start a browser and to know the page is ready (docs/ops/browser-checks.md).
//
//   const browser = await launch();                              // real GPU where there is one, the CPU where there is none
//   const net = watchNetwork(page);                              // before the page is opened
//   await page.goto(url, { waitUntil: 'commit' });
//   await mapReady(page, net);                                   // the map is in: nothing loading, nothing in flight, a frame drawn
import { chromium } from '@playwright/test';

/** macOS's real GPU, also in headless Chromium (software GL draws different pixels and is slow). */
export const METAL_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
/** Elsewhere Chromium picks what the machine has, and may fall back to the CPU. A slow CPU frame is not a hung GPU. */
const OTHER_ARGS = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog'];
const GPU_ARGS = process.platform === 'darwin' ? METAL_ARGS : OTHER_ARGS;
/** A window behind another one (headed) keeps drawing. */
const BACKGROUND_ARGS = ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'];
/** Playwright keeps shared memory in files under /tmp by default: where a disk quota is nearly used up, those end the browser. */
const KEEP_DEV_SHM = process.platform === 'linux' ? ['--disable-dev-shm-usage'] : [];
/** Full Chromium, also when headless: Playwright's default headless shell draws 21-28 frames a second on a blank page
 * (docs/ops/mobile.md "The 12 fps was the harness"), and Google Chrome is not installed everywhere. */
const BROWSER_CHANNEL = 'chromium';
/** For a script whose committed baselines or recorded numbers came from the headless shell: `launch({ ...HEADLESS_SHELL })`. */
export const HEADLESS_SHELL = { channel: undefined };

/** WebGL renderers that are the CPU pretending to be a graphics card. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software/i;

/**
 * The browser. `args` are added to the GPU's; `HEADED=1` (or `headless: false`) shows the window; `CHROMIUM=<path>` uses
 * another Chromium; the rest goes to Playwright.
 */
export function launch({ args = [], headless = !process.env.HEADED, ...options } = {}) {
  return chromium.launch({
    headless,
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: BROWSER_CHANNEL }),
    ignoreDefaultArgs: KEEP_DEV_SHM,
    ...options,
    args: [...GPU_ARGS, ...BACKGROUND_ARGS, ...args],
  });
}

/** What draws WebGL here: `{ webgl, software, renderer }`. */
export async function graphics(browser) {
  const page = await browser.newPage();
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return null;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  });
  await page.close();
  return { webgl: renderer !== null, software: renderer !== null && SOFTWARE_RENDERER.test(renderer), renderer };
}

/** Requests in flight and when the last one ended. Workers' requests are reported on the page too. */
export function watchNetwork(page) {
  const net = { inflight: 0, lastEnd: Date.now() };
  const done = () => {
    net.inflight = Math.max(0, net.inflight - 1);
    net.lastEnd = Date.now();
  };
  page.on('request', () => net.inflight++);
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  return net;
}

/** Nothing in flight for this long counts as quiet. */
export const QUIET_MS = 1000;
/** A map with millions of groups is slow on a busy machine. */
export const READY_TIMEOUT_MS = 90_000;
const POLL_MS = 200;

/**
 * Wait until the map is in: a canvas, `main[data-loading="false"]` (the time bar's flag), every selector in `also`, no request
 * in flight for `quietMs`, then two frames drawn. False when that never happened in `timeout` ms: the caller decides whether
 * that fails it.
 */
export async function mapReady(page, net, { also = [], quietMs = QUIET_MS, timeout = READY_TIMEOUT_MS } = {}) {
  const selectors = ['canvas', 'main[data-loading="false"]', ...also];
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const quiet = net.inflight === 0 && Date.now() - net.lastEnd >= quietMs;
    // A page that is navigating answers nothing: ask again.
    const there = quiet && (await page.evaluate((all) => all.every((s) => document.querySelector(s)), selectors).catch(() => false));
    if (there) {
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      return true;
    }
    await page.waitForTimeout(POLL_MS);
  }
  return false;
}

/** Type a year into the time bar, as a visitor does (`'1500 CE'`, `'21000 BCE'`). */
export async function typeYear(page, year) {
  const input = page.getByTestId('year-input');
  if (!(await input.isVisible())) await page.getByTestId('year-label').click();
  await input.fill(year);
  await input.press('Enter');
}
