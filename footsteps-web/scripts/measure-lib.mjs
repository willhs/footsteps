// Shared by the default-view measurements (scripts/measure-warmup.mjs, scripts/measure-fps.mjs; docs/ops/first-load.md):
// the device profiles, the in-page frame and long-task recorder, and the numbers made from them.
//
// The data shape: a run = { conditions (profile, view, flags, machine load), window (frame times, long tasks), numbers }.
// A number is only comparable with another taken on the same machine at a similar load, so every run carries its load.
import os from 'node:os';

export const GPU_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];

/**
 * Full Chromium, also when headless. Playwright's default headless shell gave a blank page 21-28 frames a second on this
 * Mac (docs/ops/mobile.md "The 12 fps was the harness"), so its frame rates measure itself.
 */
export const BROWSER_CHANNEL = 'chromium';

/** Frames a second on a blank page: when this is low, the browser or the machine sets the rate, not the app. */
export async function blankFps(browser) {
  const page = await browser.newPage();
  const fps = await page.evaluate(
    () =>
      new Promise((done) => {
        let frames = 0;
        const from = performance.now();
        const tick = (t) => {
          frames++;
          if (t - from < 2000) requestAnimationFrame(tick);
          else done(frames / ((t - from) / 1000));
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.close();
  return +fps.toFixed(1);
}

/** A headed window Chrome would otherwise slow down when something covers it, pinned to the main display. */
export const HEADED_ARGS = [
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
  '--window-position=0,0',
];

/**
 * desktop: unthrottled. phone: a 390 x 844 touch screen on DevTools' Fast 4G with a 4x CPU slowdown (first-load.mjs's fast4g)
 * reporting 4 GB of memory, so the app takes its small-device path. The CPU slowdown does not reach web workers.
 */
export const PROFILES = {
  desktop: { context: { viewport: { width: 1280, height: 800 } }, deviceMemory: null, network: null, cpu: 1 },
  phone: {
    context: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    deviceMemory: 4,
    network: { latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 },
    cpu: 4,
  },
};

/** 1-minute load average per core: above about 0.5 the frame rates here are not to be trusted. */
export const loadPerCore = () => +(os.loadavg()[0] / os.cpus().length).toFixed(2);

/** Installed before any page script: every animation frame's time and every long task, from navigation start. */
export function installRecorder() {
  const rec = (window.__rec = { frames: [], long: [] });
  const tick = (t) => {
    rec.frames.push(t);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) rec.long.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
}

/** Frame rate and stalls between two page times (ms). */
export function windowStats(rec, from, to) {
  const frames = rec.frames.filter((t) => t >= from && t <= to);
  // The gaps from the window's edges count too: a page that drew nothing for the first 3 s did stall.
  const edges = [from, ...frames, to];
  const gaps = edges.slice(1).map((t, i) => t - edges[i]).sort((a, b) => a - b);
  const long = rec.long.filter((l) => l.start >= from && l.start < to);
  return {
    seconds: +((to - from) / 1000).toFixed(1),
    fps: +(frames.length / ((to - from) / 1000)).toFixed(1),
    p95FrameMs: +(gaps[Math.floor(gaps.length * 0.95)] ?? 0).toFixed(1),
    maxFrameMs: +(gaps[gaps.length - 1] ?? 0).toFixed(1),
    longTasks: long.length,
    longTaskTotalMs: Math.round(long.reduce((n, l) => n + l.duration, 0)),
    longestTaskMs: Math.round(Math.max(0, ...long.map((l) => l.duration))),
  };
}

export const median = (xs) => {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
