// Pure parts of the smoothness tests (scripts/smoothness.mjs, docs/ops/smoothness.md): the journeys, the measures and the limits.
// No browser and no files here, so lib/smoothness.test.ts can pin them on made-up frames.
//
// The data shape:
//   Frame  = { t (ms), zoom, year, rgb (COPY.width x COPY.height x 3 bytes), flow }   one drawn frame, small
//   flow   = for each LATTICE point of this frame, where that ground was on the frame before (shares of the screen), or null
//   Track  = the frames with colours averaged into CELLS and turned into CIELAB, where equal steps look equal
// Every comparison follows the ground, not the screen: zooming moves everything, and only a change of the ground's own colour counts.

/** The copy kept of each frame: small enough to keep hundreds, big enough to look at. The proportions of the 1280 x 800 window. */
export const COPY = { width: 160, height: 100 };
/** What is compared: averages over 32 x 32 screen px, so a moving fire or a sharper photo is not a change, and a sea or a tile is. */
export const CELL_PX = 4;
export const CELLS = { width: COPY.width / CELL_PX, height: COPY.height / CELL_PX };
/** Points the camera's movement is read at; between them it is interpolated. */
export const LATTICE = { cols: 17, rows: 11 };

/**
 * The limits. A colour difference (CIE76 Delta E) of about 2.3 is just noticeable; the sizes here were set from runs on the real
 * map (docs/ops/smoothness.md "Where the limits come from").
 */
export const LIMITS = {
  /** A pop: this much colour change within this time. */
  popDeltaE: 8,
  popMs: 100,
  /** A dip (or flash): the ground goes darker (lighter) by this many L* and comes back within this time. */
  dipL: 6,
  dipMs: 2500,
  /** A step: this much colour change between two still pictures a quarter zoom (or one slider step) apart. */
  stepDeltaE: 8,
  /** Any of those counts once it covers this share of the map. */
  share: 0.15,
  /** A hitch: no new frame for this long while moving (three missed frames at 60 a second). */
  hitchMs: 67,
  /** Share of the moving time spent in hitches: said from the first, failed from the second. Two runs of one build differ by 4%. */
  hitchNote: 0.05,
  hitchShare: 0.15,
};

/**
 * The journeys. `zoom`: one place and year, from far out to close in with the wheel. `time`: one still view, the time bar dragged
 * from one year to another. Sea is in most of them because that is where changes show: a wide even colour hides nothing.
 */
export const JOURNEYS = [
  { id: 'zoom-aegean', kind: 'zoom', label: 'Zoom into the Aegean, 1900', why: 'sea, islands and dense people', year: 1900, lat: 37, lon: 25, zoom: [2, 12] },
  { id: 'zoom-atlantic', kind: 'zoom', label: 'Zoom into the Atlantic, 2025', why: 'nothing but sea', year: 2025, lat: 20, lon: -40, zoom: [2, 11] },
  { id: 'zoom-sunda', kind: 'zoom', label: 'Zoom into the Java Sea, 20,000 BCE', why: 'ice age land that is sea today', year: -20000, lat: -5, lon: 106, zoom: [2, 11] },
  { id: 'zoom-nile', kind: 'zoom', label: 'Zoom into the Nile, 3000 BCE', why: 'land only, to tell a sea problem from a general one', year: -3000, lat: 25.7, lon: 32.6, zoom: [2, 13] },
  { id: 'time-mediterranean', kind: 'time', label: 'Scrub the Mediterranean, 3000 BCE to 1500 CE', why: 'people growing over a steady coast', years: [-3000, 1500], lat: 38, lon: 18, zoom: 4.5 },
  { id: 'time-north-sea', kind: 'time', label: 'Scrub the North Sea, 14,000 to 5000 BCE', why: 'the sea rising over Doggerland, ice leaving', years: [-14000, -5000], lat: 55, lon: 3, zoom: 5.5 },
  { id: 'time-nile-close', kind: 'time', label: 'Scrub the Nile close in, 4000 BCE to 500 CE', why: 'the close-up ground and groups', years: [-4000, 500], lat: 25.7, lon: 32.6, zoom: 9 },
];

/** Zoom between two still pictures. */
export const ZOOM_STEP = 0.25;
/** Still pictures along a stretch of the time bar. */
export const TIME_STEPS = 24;

export const zoomStops = ([from, to]) => Array.from({ length: Math.round((to - from) / ZOOM_STEP) + 1 }, (_, i) => from + i * ZOOM_STEP);

/** Where a year is on the time bar, 0 to 1: lib/timeScale.ts `posAt` (a test holds the two together). */
const BAR = { now: 2025, offset: 400, oldest: -100000, latest: 2025 };
const barLog = (year) => Math.log(BAR.now - year + BAR.offset);
export const barPos = (year) => 1 - (barLog(year) - barLog(BAR.latest)) / (barLog(BAR.oldest) - barLog(BAR.latest));

/** The app's address for the start of a journey. */
export function journeyUrl(base, j, extra = {}) {
  const start = j.kind === 'zoom' ? { year: j.year, zoom: j.zoom[0] } : { year: j.years[0], zoom: j.zoom };
  const query = new URLSearchParams(Object.entries({ lat: j.lat, lon: j.lon, ...start, hints: 0, ...extra }).map(([k, v]) => [k, String(v)]));
  return `${base.replace(/\/$/, '')}/?${query}`;
}

/** How often dips are looked for (ms). Each look goes over every frame of the last dipMs, so a short dip is not missed between two. */
const DIP_LOOK_MS = 250;
/** How far back in zoom a dip is followed (levels). */
const DIP_ZOOM_SPAN = 1;
/** Events closer together than this are one event. */
const SAME_EVENT_MS = 300;

const linear = Float64Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
/** CIE L*a*b* (D65) from linear RGB. */
function lab(r, g, b) {
  const f = (v) => (v > 216 / 24389 ? Math.cbrt(v) : (v * 24389) / 27 / 116 + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** The frame's CELLS in Lab: three numbers a cell. */
export function cellsOf(rgb) {
  const out = new Float32Array(CELLS.width * CELLS.height * 3);
  for (let cy = 0; cy < CELLS.height; cy++)
    for (let cx = 0; cx < CELLS.width; cx++) {
      const sum = [0, 0, 0];
      for (let y = cy * CELL_PX; y < (cy + 1) * CELL_PX; y++)
        for (let x = cx * CELL_PX; x < (cx + 1) * CELL_PX; x++) for (let k = 0; k < 3; k++) sum[k] += linear[rgb[(y * COPY.width + x) * 3 + k]];
      out.set(lab(...sum.map((s) => s / CELL_PX ** 2)), (cy * CELLS.width + cx) * 3);
    }
  return out;
}

/**
 * The lowest and highest of each number of a cell and its eight neighbours. A change counts only once it leaves this range: at a
 * coast or a fire the colours either side are both already there, and a cell that moves across the edge has not changed.
 */
function rangeAround(cells) {
  const lo = new Float32Array(cells.length).fill(Infinity);
  const hi = new Float32Array(cells.length).fill(-Infinity);
  for (let cy = 0; cy < CELLS.height; cy++)
    for (let cx = 0; cx < CELLS.width; cx++)
      for (let y = Math.max(0, cy - 1); y <= Math.min(CELLS.height - 1, cy + 1); y++)
        for (let x = Math.max(0, cx - 1); x <= Math.min(CELLS.width - 1, cx + 1); x++)
          for (let k = 0; k < 3; k++) {
            const v = cells[(y * CELLS.width + x) * 3 + k];
            const i = (cy * CELLS.width + cx) * 3 + k;
            lo[i] = Math.min(lo[i], v);
            hi[i] = Math.max(hi[i], v);
          }
  return { lo, hi };
}

export const toTrack = (frames) =>
  frames.map((f) => {
    const cells = cellsOf(f.rgb);
    return { ...f, cells, ...rangeAround(cells) };
  });

/** Where screen point (u, v) of a frame was on the frame before, or null when it was off the screen or off the map. */
function before(flow, u, v) {
  const x = u * (LATTICE.cols - 1);
  const y = v * (LATTICE.rows - 1);
  const col = Math.min(LATTICE.cols - 2, Math.floor(x));
  const row = Math.min(LATTICE.rows - 2, Math.floor(y));
  const [fx, fy] = [x - col, y - row];
  const at = (c, r) => flow[r * LATTICE.cols + c];
  const [a, b, c, d] = [at(col, row), at(col + 1, row), at(col, row + 1), at(col + 1, row + 1)];
  if (!a || !b || !c || !d) return null;
  const mix = (k) => (a[k] * (1 - fx) + b[k] * fx) * (1 - fy) + (c[k] * (1 - fx) + d[k] * fx) * fy;
  const [pu, pv] = [mix(0), mix(1)];
  return pu >= 0 && pu <= 1 && pv >= 0 && pv <= 1 ? [pu, pv] : null;
}

/** The cell at a screen point, as an index into a frame's numbers. */
const cellAt = (u, v) => 3 * (Math.min(CELLS.height - 1, Math.floor(v * CELLS.height)) * CELLS.width + Math.min(CELLS.width - 1, Math.floor(u * CELLS.width)));

/** The ground under each cell of frame `j`, followed back to frame `i`: its cell in j, j-1, ... i, shorter where it leaves the map. */
export function followBack(track, j, i) {
  const paths = [];
  for (let cy = 0; cy < CELLS.height; cy++)
    for (let cx = 0; cx < CELLS.width; cx++) {
      let at = [(cx + 0.5) / CELLS.width, (cy + 0.5) / CELLS.height];
      const path = [cellAt(...at)];
      for (let k = j; k > i; k--) {
        at = before(track[k].flow, ...at);
        if (!at) break;
        path.push(cellAt(...at));
      }
      paths.push(path);
    }
  return paths;
}

const shareOf = (values, limit) => (values.length ? values.filter((v) => v >= limit).length / values.length : 0);

/** How far a cell's colour is outside the range of colours that were around it before (Delta E). */
function outside(now, a, was, b) {
  let sum = 0;
  for (let k = 0; k < 3; k++) sum += Math.max(0, was.lo[b + k] - now.cells[a + k], now.cells[a + k] - was.hi[b + k]) ** 2;
  return Math.sqrt(sum);
}

/** The colour change of the ground between frames i and j (i < j), one number for each cell that is on both. */
export function changes(track, i, j) {
  return followBack(track, j, i)
    .filter((p) => p.length === j - i + 1)
    .map((p) => outside(track[j], p[0], track[i], p[j - i]));
}

/** For each frame, the share of the map whose colour changed by popDeltaE or more within the last popMs. */
export function popShares(track, limits = LIMITS) {
  let i = 0;
  return track.map((f, j) => {
    if (j === 0) return 0;
    while (i < j - 1 && f.t - track[i].t > limits.popMs) i++;
    return shareOf(changes(track, i, j), limits.popDeltaE);
  });
}

/**
 * For each frame, the share of the map that is darker by dipL or more than the same ground both shortly before and shortly after;
 * `sign` -1 finds flashes (lighter than both) instead. The ground is followed over one zoom level at most: further back, all of the
 * screen was a few cells, and says little about each place on it.
 */
export function dipShares(track, sign = 1, limits = LIMITS) {
  const worst = track.map(() => 0);
  // The lightness the dip is measured from is the least around the cell, and in the dip the most: every neighbour must be darker.
  const [rim, bottom] = sign > 0 ? ['lo', 'hi'] : ['hi', 'lo'];
  let looked = -Infinity;
  track.forEach((f, j) => {
    if (f.t - looked < DIP_LOOK_MS && j < track.length - 1) return;
    looked = f.t;
    let i = j;
    while (i > 0 && f.t - track[i - 1].t <= limits.dipMs && Math.abs(f.zoom - track[i - 1].zoom) <= DIP_ZOOM_SPAN) i--;
    const count = new Uint32Array(j - i + 1);
    for (const path of followBack(track, j, i)) {
      const older = new Float32Array(path.length); // newest first
      for (let k = path.length - 1, max = -Infinity; k >= 0; k--) older[k] = max = Math.max(max, sign * track[j - k][rim][path[k]]);
      let newer = -Infinity;
      path.forEach((cell, k) => {
        newer = Math.max(newer, sign * track[j - k][rim][cell]);
        if (Math.min(newer, older[k]) - sign * track[j - k][bottom][cell] >= limits.dipL) count[k]++;
      });
    }
    count.forEach((n, k) => (worst[j - k] = Math.max(worst[j - k], n / (CELLS.width * CELLS.height))));
  });
  return worst;
}

/** Runs of frames whose share reaches the limit, as events: when, at what zoom and year, how much of the map, and the worst frame. */
export function eventsIn(track, shares, kind, limits = LIMITS) {
  const events = [];
  shares.forEach((share, i) => {
    if (share < limits.share) return;
    const last = events.at(-1);
    if (last && track[i].t - track[last.to].t <= SAME_EVENT_MS) {
      last.to = i;
      if (share > last.share) Object.assign(last, { share, worst: i });
    } else events.push({ kind, from: i, to: i, worst: i, share });
  });
  return events.map((e) => ({ ...e, ms: Math.round(track[e.to].t - track[e.from].t), zoom: +track[e.worst].zoom.toFixed(2), year: Math.round(track[e.worst].year), share: +e.share.toFixed(3) }));
}

/** Frame pacing between two times: rate, the slow tail, and the share of the time lost to hitches. */
export function pacing(draws, from, to, limits = LIMITS) {
  const times = [from, ...draws.filter((t) => t > from && t < to), to]; // the edges count: a map that drew nothing did hang
  const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
  const slow = gaps.filter((g) => g >= limits.hitchMs);
  return {
    fps: +((1000 * (times.length - 2)) / (to - from)).toFixed(1),
    p95Ms: +gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * 0.95))].toFixed(1),
    maxMs: +gaps.at(-1).toFixed(1),
    hitches: slow.length,
    hitchShare: +(slow.reduce((a, b) => a + b, 0) / (to - from)).toFixed(3),
  };
}

/** What a recorded movement (smoothness-page.mjs recordMotion) shows: pops, dark dips, light flashes, and its pacing. */
export function judgeMotion({ frames, draws, from, to }, limits = LIMITS) {
  const track = toTrack(frames);
  const shares = { pop: popShares(track, limits), dark: dipShares(track, 1, limits), light: dipShares(track, -1, limits) };
  const events = Object.entries(shares).flatMap(([kind, s]) => eventsIn(track, s, kind, limits));
  const pace = pacing(draws, from, to, limits);
  return {
    events: events.sort((a, b) => a.from - b.from),
    worst: Object.fromEntries(Object.entries(shares).map(([kind, s]) => [kind, +Math.max(...s).toFixed(3)])),
    pace,
    pass: !events.length && pace.hitchShare <= limits.hitchShare,
  };
}

/** What a set of still pictures shows: every step between neighbours that recolours too much of the map at once. */
export function judgeSteps(frames, limits = LIMITS) {
  const track = toTrack(frames);
  const steps = track.slice(1).map((f, i) => {
    const change = changes(track, i, i + 1).sort((a, b) => a - b);
    return {
      from: i,
      zoom: [track[i].zoom, f.zoom].map((z) => +z.toFixed(2)),
      year: [track[i].year, f.year].map(Math.round),
      medianDeltaE: +(change[change.length >> 1] ?? 0).toFixed(1),
      share: +shareOf(change, limits.stepDeltaE).toFixed(3),
    };
  });
  const jumps = steps.filter((s) => s.share >= limits.share);
  return { steps, jumps, pass: !jumps.length };
}

const pct = (share) => `${Math.round(share * 100)}%`;
const yearText = (y) => (y < 0 ? `${-y} BCE` : `${y} CE`);
const EVENT_WORDS = { pop: 'changed colour suddenly', dark: 'went dark and came back', light: 'flashed light and came back' };

/** One line for each thing found in a result. */
export function findings(r) {
  if (r.error) return [`could not run: ${r.error}`];
  const found = [];
  if (r.part === 'steps')
    for (const j of r.jumps) {
      const where = j.zoom[0] !== j.zoom[1] ? `zoom ${j.zoom.join(' to ')}` : j.year.map(yearText).join(' to ');
      found.push(`${where}: ${pct(j.share)} of the map is a different colour (typical change ${j.medianDeltaE}, limit ${LIMITS.stepDeltaE})`);
    }
  else {
    for (const e of r.events) found.push(`zoom ${e.zoom}, ${yearText(e.year)}: ${pct(e.share)} of the map ${EVENT_WORDS[e.kind]}${e.ms ? ` (${e.ms} ms)` : ' (one frame)'}${e.strip ? `, ${e.strip}` : ''}`);
    if (r.pace.hitchShare > LIMITS.hitchNote) found.push(`${r.pace.hitchShare > LIMITS.hitchShare ? '' : 'note: '}${pct(r.pace.hitchShare)} of the time was spent in ${r.pace.hitches} hitches (longest ${r.pace.maxMs} ms)`);
  }
  if (r.unsettled) found.push(`note: ${r.unsettled} pictures never held still`);
  if (r.failed) found.push(`note: ${r.failed} elevation tiles failed to load`);
  if (r.errors?.length) found.push(`note: page errors: ${r.errors.slice(0, 2).join(' | ')}`);
  return found;
}

/** The report as markdown; `short` leaves out the heading (one result on the console). */
export function renderReport({ meta, results }, { short = false } = {}) {
  const lines = short
    ? []
    : [
        '# Smoothness',
        '',
        `${meta.date} · ${meta.base} · load per core ${meta.load}${meta.blankFps ? ` · blank page ${meta.blankFps} fps` : ''}${meta.software ? ' · **software drawing: ignore the live part**' : ''}`,
        '',
      ];
  for (const r of results) {
    const pace = r.pace ? ` · ${r.pace.fps} fps, slowest 5% ${r.pace.p95Ms} ms, ${r.seconds} s` : '';
    lines.push(`${short ? '' : '## '}${r.pass ? 'PASS' : 'FAIL'} ${r.label} (${r.part})${pace}`, ...findings(r).map((f) => `- ${f}`));
    if (!short) lines.push(...(r.strip ? ['', `![every still picture](${r.strip})`] : []), '');
  }
  return lines.join('\n');
}
