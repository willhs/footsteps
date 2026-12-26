/** @jest-environment node */
// Pins the pure parts of scripts/smoothness.mjs (docs/ops/smoothness.md) on made-up frames: following the ground while the camera
// moves, and telling a jump, a dark dip and a hitch from a gentle change. The browser run itself is the script.
import { posAt } from './timeScale';
import { COPY, JOURNEYS, LATTICE, LIMITS, barPos, findings, journeyUrl, judgeMotion, judgeSteps, renderReport, zoomStops } from '../scripts/smoothness-lib.mjs';

type Rgb = [number, number, number];
const NIGHT_SEA: Rgb = [4, 6, 24];
const DAY_SEA: Rgb = [100, 135, 180];
/** 20 frames a second: enough for every rule here (a hitch is longer than a frame) and quick to work through. */
const FPS = 20;
const FRAME_MS = 1000 / FPS;

const mix = (a: Rgb, b: Rgb, s: number) => a.map((v, k) => v + (b[k] - v) * s) as Rgb;

/** A frame whose colour at a place depends on the ground there: `ground(x, y)`, seen `scale` times closer about the middle. */
function frame(t: number, ground: (x: number, y: number) => Rgb, scale = 1, before = scale) {
  const rgb = new Uint8Array(COPY.width * COPY.height * 3);
  for (let y = 0; y < COPY.height; y++)
    for (let x = 0; x < COPY.width; x++) rgb.set(ground(((x + 0.5) / COPY.width - 0.5) / scale, ((y + 0.5) / COPY.height - 0.5) / scale), (y * COPY.width + x) * 3);
  const flow = [];
  for (let r = 0; r < LATTICE.rows; r++)
    for (let c = 0; c < LATTICE.cols; c++) flow.push([(c / (LATTICE.cols - 1) - 0.5) * (before / scale) + 0.5, (r / (LATTICE.rows - 1) - 0.5) * (before / scale) + 0.5]);
  return { t, zoom: 5 + Math.log2(scale), year: 1000, rgb, flow };
}

/** `seconds` of an even sea whose colour over time is `colour(t in seconds)`. */
function sea(seconds: number, colour: (s: number) => Rgb) {
  const frames = Array.from({ length: Math.round(seconds * FPS) }, (_, i) => frame(i * FRAME_MS, () => colour((i * FRAME_MS) / 1000)));
  return { frames, draws: frames.map((f) => f.t), from: 0, to: frames[frames.length - 1].t };
}
const kinds = (r: { events: { kind: string }[] }) => r.events.map((e) => e.kind);

describe('live: what a recorded movement shows', () => {
  it('passes an even sea, and one that changes from night to day over four seconds', () => {
    expect(judgeMotion(sea(1, () => DAY_SEA)).pass).toBe(true);
    expect(judgeMotion(sea(4, (s) => mix(NIGHT_SEA, DAY_SEA, s / 4)))).toMatchObject({ events: [], pass: true });
  });

  it('fails a sea that changes colour in one frame, and says when', () => {
    const r = judgeMotion(sea(1, (s) => (s < 0.5 ? NIGHT_SEA : DAY_SEA)));
    expect(r.pass).toBe(false);
    expect(kinds(r)).toEqual(['pop']);
    expect(r.events[0].share).toBe(1);
  });

  it('calls ground that goes dark and comes back a dip, even when it fades', () => {
    const r = judgeMotion(sea(3, (s) => mix(DAY_SEA, NIGHT_SEA, Math.max(0, 1 - Math.abs(s - 1.5)))));
    expect(kinds(r)).toContain('dark');
    expect(kinds(r)).not.toContain('light');
  });

  it('calls ground that brightens and comes back a flash', () => {
    expect(kinds(judgeMotion(sea(3, (s) => mix(NIGHT_SEA, DAY_SEA, Math.max(0, 1 - Math.abs(s - 1.5))))))).toContain('light');
  });

  it('ignores a change that covers little of the map', () => {
    const corner = Math.sqrt(LIMITS.share / 2) - 0.5;
    const frames = Array.from({ length: FPS }, (_, i) => frame(i * FRAME_MS, (x, y) => (i >= FPS / 2 && x < corner && y < corner ? DAY_SEA : NIGHT_SEA)));
    expect(judgeMotion({ frames, draws: frames.map((f) => f.t), from: 0, to: (FPS - 1) * FRAME_MS }).events).toEqual([]);
  });

  it('follows the ground while zooming: a coast that only grows is not a change', () => {
    const land: Rgb = [120, 110, 70];
    const coast = (x: number) => mix(NIGHT_SEA, land, Math.min(1, Math.max(0, x * 4 + 0.5)));
    const scale = (i: number) => 2 ** (i / FPS);
    const frames = Array.from({ length: 2 * FPS }, (_, i) => frame(i * FRAME_MS, coast, scale(i), scale(Math.max(0, i - 1))));
    expect(judgeMotion({ frames, draws: frames.map((f) => f.t), from: 0, to: (2 * FPS - 1) * FRAME_MS }).events).toEqual([]);
  });

  it('counts a hang as a hitch, including one at the start', () => {
    const smooth = sea(2, () => DAY_SEA);
    const hung = { ...smooth, draws: smooth.draws.filter((t) => t > 600) };
    const r = judgeMotion(hung);
    expect(r.pass).toBe(false);
    expect(r.pace.hitches).toBe(1);
    expect(r.pace.maxMs).toBeGreaterThan(590);
  });
});

describe('steps: what still pictures show', () => {
  const stills = (colours: Rgb[]) => colours.map((c, i) => frame(i, () => c, 2 ** (i / 4), 2 ** (Math.max(0, i - 1) / 4)));

  it('fails where neighbours differ, and names the zooms', () => {
    const r = judgeSteps(stills([NIGHT_SEA, NIGHT_SEA, DAY_SEA, DAY_SEA]));
    expect(r.pass).toBe(false);
    expect(r.jumps).toHaveLength(1);
    expect(r.jumps[0].zoom).toEqual([5.25, 5.5]);
  });

  it('passes the same change spread over two zoom levels', () => {
    expect(judgeSteps(stills(Array.from({ length: 13 }, (_, i) => mix(NIGHT_SEA, DAY_SEA, i / 12)))).pass).toBe(true);
  });
});

describe('journeys and report', () => {
  it('has journeys of both kinds, each with its own id and a start in its address', () => {
    expect(new Set(JOURNEYS.map((j) => j.id)).size).toBe(JOURNEYS.length);
    expect(new Set(JOURNEYS.map((j) => j.kind))).toEqual(new Set(['zoom', 'time']));
    for (const j of JOURNEYS) {
      const q = new URL(journeyUrl('http://x/', j)).searchParams;
      expect(Number(q.get('year'))).toBe(j.year ?? j.years![0]);
      expect(Number(q.get('zoom'))).toBe(Array.isArray(j.zoom) ? j.zoom[0] : j.zoom);
    }
    expect(zoomStops([2, 3])).toEqual([2, 2.25, 2.5, 2.75, 3]);
  });

  it('knows where a year is on the time bar', () => {
    for (const year of [-100000, -14000, -3000, 1500, 1900]) expect(barPos(year)).toBeCloseTo(posAt(year), 6);
  });

  it('says in words what failed', () => {
    const live = { label: 'A', part: 'live', seconds: 1, ...judgeMotion(sea(1, (s) => (s < 0.5 ? NIGHT_SEA : DAY_SEA))) };
    expect(findings(live)[0]).toMatch(/^zoom 5, 1000 CE: 100% of the map changed colour suddenly/);
    expect(renderReport({ meta: { date: 'd', base: 'b', load: 0 }, results: [live] })).toContain('FAIL A (live)');
  });
});
