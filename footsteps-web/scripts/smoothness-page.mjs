// The in-page half of the smoothness tests (scripts/smoothness.mjs, docs/ops/smoothness.md): a small copy of every frame the map
// draws, with the camera that drew it.
//
// It hooks the one function deck.gl draws a frame with, so a copy is taken in the same task as the draw (the only moment a WebGL
// canvas can be read) and holds the map alone: no panel, label or time bar. Copies stay on the GPU until `take`, so recording costs
// no readback while the page moves.
import { connectDeck } from './page-deck.mjs';
import { COPY, LATTICE } from './smoothness-lib.mjs';

/** Behind the map's canvas the page is near-black (views/MapCamera.tsx `#000810`): where the map draws nothing, that shows. */
const BACKDROP = '#000810';
/** A place the camera sees must come back to its own pixel (px): past the globe's edge it does not. */
const ROUND_TRIP_PX = 2;
/** The time bar (components/ui/TimeBar.tsx). The time-of-day dial is a slider too. */
export const TIME_SLIDER = '[role="slider"][aria-label="Time"]';
/** Copies are at least this far apart (ms), so a 120 Hz screen keeps no more than a 60 Hz one. Every draw's time is kept. */
const COPY_EVERY_MS = 14;
/** Frames read back in one go: about 4 MB of text. */
const READ_FRAMES = 60;

export async function installFrameRecorder(page) {
  await connectDeck(page);
  await page.evaluate(
    ({ copySize, lattice, backdrop, roundTripPx, copyEveryMs, timeSlider }) => {
      const deck = window.__deck;
      const rec = (window.__smooth = { frames: [], draws: [], latest: null, recording: false });
      const drawLayers = deck._drawLayers;
      deck._drawLayers = function (...args) {
        drawLayers.apply(this, args);
        const t = performance.now();
        if (rec.recording) rec.draws.push(t);
        if (rec.recording && t - (rec.latest?.t ?? 0) < copyEveryMs) return;
        const source = this.getCanvas();
        const copy = new OffscreenCanvas(copySize.width, copySize.height);
        const ctx = copy.getContext('2d');
        ctx.imageSmoothingQuality = 'high'; // average the pixels under each one kept, not pick one
        ctx.fillStyle = backdrop;
        ctx.fillRect(0, 0, copySize.width, copySize.height);
        ctx.drawImage(source, 0, 0, copySize.width, copySize.height);
        const view = this.getViewports()[0];
        rec.latest = { t, copy, view, zoom: view.zoom, year: Number(document.querySelector(timeSlider)?.getAttribute('aria-valuenow')) };
        if (rec.recording) rec.frames.push(rec.latest);
      };

      /** Where each lattice point of `to` was on the screen of `from`, as shares of the screen; null where it is not on the map. */
      const flow = (from, to) => {
        const out = [];
        for (let row = 0; row < lattice.rows; row++)
          for (let col = 0; col < lattice.cols; col++) {
            const x = (col / (lattice.cols - 1)) * to.width;
            const y = (row / (lattice.rows - 1)) * to.height;
            const place = to.unproject([x, y]);
            const back = to.project(place);
            const onMap = Math.hypot(back[0] - x, back[1] - y) < roundTripPx;
            const was = onMap ? from.project(place) : null;
            out.push(was && was.slice(0, 2).every(Number.isFinite) ? [was[0] / from.width, was[1] / from.height] : null);
          }
        return out;
      };

      /** The recorded frames as plain data: time, zoom, year, RGB bytes (base64) and the flow from the frame before. */
      rec.take = (from, count) =>
        rec.frames.slice(from, from + count).map((f, k) => {
          const i = from + k;
          const rgba = f.copy.getContext('2d').getImageData(0, 0, copySize.width, copySize.height).data;
          let rgb = '';
          for (let k = 0; k < rgba.length; k += 4) rgb += String.fromCharCode(rgba[k], rgba[k + 1], rgba[k + 2]);
          return { t: f.t, zoom: f.zoom, year: f.year, rgb: btoa(rgb), flow: i ? flow(rec.frames[i - 1].view, f.view) : null };
        });
    },
    { copySize: COPY, lattice: LATTICE, backdrop: BACKDROP, roundTripPx: ROUND_TRIP_PX, copyEveryMs: COPY_EVERY_MS, timeSlider: TIME_SLIDER },
  );
}

/** Every kept frame, read back in parts, with its colours as bytes; then forget them. */
async function takeFrames(page) {
  const frames = [];
  for (;;) {
    const part = await page.evaluate(([from, count]) => window.__smooth.take(from, count), [frames.length, READ_FRAMES]);
    frames.push(...part.map((f) => ({ ...f, rgb: Buffer.from(f.rgb, 'base64') })));
    if (part.length < READ_FRAMES) break;
  }
  await page.evaluate(() => void (window.__smooth.frames = []));
  return frames;
}

/** Record what the map draws while `action` runs: { frames, draws (the time of every draw), from, to (ms, the action) }. */
export async function recordMotion(page, action, afterwards) {
  const from = await page.evaluate(() => {
    Object.assign(window.__smooth, { frames: [window.__smooth.latest], draws: [], recording: true });
    return performance.now();
  });
  await action();
  const to = await page.evaluate(() => performance.now());
  await afterwards();
  const draws = await page.evaluate(() => {
    window.__smooth.recording = false;
    return window.__smooth.draws;
  });
  return { frames: await takeFrames(page), draws, from, to };
}

/** Collect still pictures: `keep` adds the one on screen, `take` reads them all. */
export const stills = (page) => ({
  keep: () => page.evaluate(() => void window.__smooth.frames.push(window.__smooth.latest)),
  take: () => takeFrames(page),
});

/** The zoom and year on screen now. */
export const whereNow = (page) => page.evaluate(() => ({ zoom: window.__smooth.latest.zoom, year: window.__smooth.latest.year }));

/** Look at the same place from another zoom, through the app's own view handler (as a camera button does). */
export const setZoom = (page, zoom) =>
  page.evaluate((z) => {
    const { onViewStateChange, viewState } = window.__deck.props;
    onViewStateChange({ viewState: { ...viewState, zoom: z }, interactionState: {} });
  }, zoom);

/** A checksum of what is drawn now and whether the app says it is loading, to tell when the picture holds still. */
export const drawnNow = (page) =>
  page.evaluate(() => {
    const { latest } = window.__smooth;
    const bytes = latest.copy.getContext('2d').getImageData(0, 0, latest.copy.width, latest.copy.height).data;
    let sum = 0;
    for (const b of bytes) sum = (sum * 31 + b) >>> 0;
    return { sum, zoom: latest.zoom, loading: document.querySelector('main')?.getAttribute('data-loading') !== 'false' };
  });
