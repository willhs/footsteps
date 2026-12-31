// The pure parts of scripts/replay.mjs, pinned by lib/devTools.test.ts. No files, no processes.
//
// The data shape:
//   over   = the dimensions a call reads, of 'year' | 'lat' | 'lon'
//   Place  = { year?, lat?, lon? }     one case: every combination of the `over` dimensions, always in the same order
//   Answer = plain JSON of what the call returned or threw (`plain`), so two copies of a module can be compared

export const DIMENSIONS = ['year', 'lat', 'lon'];

/** Cell centres of a `step`-degree grid: no place sits on the edge of a whole degree. */
const centres = (half, step) => Array.from({ length: Math.floor((2 * half) / step) }, (_, i) => -half + step * (i + 0.5));

/** Every place, years outermost, then south to north, then west to east. */
export function places(over, { years, step }) {
  const values = { year: years, lat: centres(90, step), lon: centres(180, step) };
  return DIMENSIONS.filter((d) => over.includes(d)).reduce((all, d) => all.flatMap((place) => values[d].map((v) => ({ ...place, [d]: v }))), [{}]);
}

/** Cut at the commas that are not inside a string, a list or an object. */
function splitArgs(spec) {
  const tokens = [''];
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < spec.length; i++) {
    const c = spec[i];
    if (c === ',' && !quoted && !depth) {
      tokens.push('');
      continue;
    }
    tokens[tokens.length - 1] += c;
    if (quoted && c === '\\') tokens[tokens.length - 1] += spec[++i] ?? '';
    else if (c === '"') quoted = !quoted;
    else if (!quoted && (c === '[' || c === '{')) depth++;
    else if (!quoted && (c === ']' || c === '}')) depth--;
  }
  return tokens.map((t) => t.trim());
}

const constant = (token) => {
  try {
    return JSON.parse(token);
  } catch {
    throw new Error(`--args: ${token || '(nothing)'} is neither ${DIMENSIONS.join(', ')} nor a JSON constant`);
  }
};

/** `lat,lon,year,5000,"x"`: which dimension, or which constant, goes in each argument. */
export function parseArgs(spec) {
  const args = splitArgs(spec).map((token) => (DIMENSIONS.includes(token) ? { dimension: token } : { value: constant(token) }));
  return { over: args.flatMap((a) => (a.dimension ? [a.dimension] : [])), fill: (place) => args.map((a) => (a.dimension ? place[a.dimension] : a.value)) };
}

/** What a value is, as JSON can hold it and in one order: keys, Map entries and Set members are sorted. */
export function plain(value, digits, seen = new Set()) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return String(value);
    return digits ? Number(value.toPrecision(digits)) : value;
  }
  if (value === undefined) return '[undefined]';
  if (typeof value === 'function') return '[function]';
  if (typeof value === 'bigint' || typeof value === 'symbol') return String(value);
  if (value === null || typeof value !== 'object') return value;
  // These keep what they hold out of their keys, and would all read as {}.
  const tag = Object.prototype.toString.call(value).slice(8, -1);
  if (tag === 'Date') return { '[Date]': String(value.getTime()) };
  if (tag === 'RegExp' || tag === 'URL') return { [`[${tag}]`]: String(value) };
  if (tag === 'Error') return { '[Error]': String(value) };
  if (tag === 'ArrayBuffer' || tag === 'SharedArrayBuffer' || tag === 'DataView') {
    const bytes = tag === 'DataView' ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength) : new Uint8Array(value);
    return { [`[${tag}]`]: Array.from(bytes) };
  }
  if (seen.has(value)) return '[circular]';
  seen.add(value);
  const inner = (v) => plain(v, digits, seen);
  const byText = (a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
  let out;
  if (ArrayBuffer.isView(value) || Array.isArray(value)) out = Array.from(value, inner);
  else if (value instanceof Map) out = { '[Map]': Array.from(value, ([k, v]) => [inner(k), inner(v)]).sort(byText) };
  else if (value instanceof Set) out = { '[Set]': Array.from(value, inner).sort(byText) };
  else out = Object.fromEntries(Object.keys(value).sort().map((key) => [key, inner(value[key])]));
  seen.delete(value);
  return out;
}

const isBranch = (v) => v !== null && typeof v === 'object';

/** The first place two plain answers part: `{ at: '.a[2]', before, now }`, or null when they are the same. */
export function firstDifference(before, now, at = '') {
  if (before === now) return null;
  if (!isBranch(before) || !isBranch(now) || Array.isArray(before) !== Array.isArray(now)) return { at, before, now };
  // A Set or a Map has no positions: say which members (or entries) only one side holds.
  for (const kind of ['[Set]', '[Map]']) {
    if (!(kind in before) || !(kind in now)) continue;
    // Counted: two members that look alike are two members.
    const only = (from, other) => {
      const held = new Map();
      for (const v of other[kind]) held.set(JSON.stringify(v), (held.get(JSON.stringify(v)) ?? 0) + 1);
      return from[kind].filter((v) => {
        const left = held.get(JSON.stringify(v)) ?? 0;
        held.set(JSON.stringify(v), left - 1);
        return left <= 0;
      });
    };
    const [gone, added] = [only(before, now), only(now, before)];
    return gone.length || added.length ? { at: `${at}${kind}`, before: gone, now: added } : null;
  }
  const keys = [...new Set([...Object.keys(before), ...Object.keys(now)])];
  for (const key of keys) {
    const step = Array.isArray(now) ? `[${key}]` : `.${key}`;
    if (!(key in before) || !(key in now)) return { at: `${at}${step}`, before: key in before ? before[key] : '[missing]', now: key in now ? now[key] : '[missing]' };
    const found = firstDifference(before[key], now[key], `${at}${step}`);
    if (found) return found;
  }
  return null;
}

const short = (value) => {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
};

export const placeName = (place) => DIMENSIONS.filter((d) => d in place).map((d) => `${d} ${place[d]}`).join(', ') || 'the one call';

/** The counts and the first differences between two sides' answers to the same places, as printed lines. */
export function report(asked, before, now, show) {
  const differ = [];
  asked.forEach((place, i) => {
    const found = firstDifference(before[i], now[i]);
    if (found) differ.push({ place, ...found });
  });
  const threw = (answers) => answers.filter((a) => isBranch(a) && '[threw]' in a).length;
  const lines = [`${asked.length} calls: ${asked.length - differ.length} same, ${differ.length} differ (threw: ${threw(before)} before, ${threw(now)} now)`];
  if (differ.length) {
    lines.push(`first ${Math.min(show, differ.length)} differences:`);
    for (const d of differ.slice(0, show)) lines.push(`  ${placeName(d.place)}: before ${short(d.before)} | now ${short(d.now)}${d.at ? `   (at ${d.at})` : ''}`);
    for (const dimension of DIMENSIONS.filter((d) => d in differ[0].place)) {
      const counts = new Map();
      for (const d of differ) counts.set(d.place[dimension], (counts.get(d.place[dimension]) ?? 0) + 1);
      const most = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 8);
      lines.push(`by ${dimension} (${counts.size} of them differ): ${most.map(([value, n]) => `${value}: ${n}`).join(', ')}${counts.size > most.length ? ', ...' : ''}`);
    }
  }
  return { lines, differ: differ.length };
}
