// The verdict of scripts/speed.mjs, pinned by lib/devTools.test.ts. No files, no browser.
//
// The data shape:
//   Pair    = { before: number[], now: number[] }   milliseconds of each run, from two pages timed back to back
//   Summary = { before, now: { median, low, high }, change, from, to, verdict: 'slower' | 'faster' | 'no clear difference' }

/** Fewer pairs than this and chance alone agrees too often to call anything (all of 6 one way: about 1 in 32). */
export const MIN_PAIRS = 6;
/** A change smaller than this is not called, however steady: two loads of the same code part by a few percent. */
export const MIN_CHANGE = 0.05;

const sorted = (xs) => [...xs].sort((a, b) => a - b);
const quantile = (xs, q) => {
  const v = sorted(xs);
  const at = (v.length - 1) * q;
  return v[Math.floor(at)] + (v[Math.ceil(at)] - v[Math.floor(at)]) * (at - Math.floor(at));
};
/** The middle of the runs, and the half of them around it. */
const spread = (xs) => ({ median: quantile(xs, 0.5), low: quantile(xs, 0.25), high: quantile(xs, 0.75) });

/**
 * Pages differ from each other more than runs within one do, so each pair gives one number: now's median over before's. A
 * difference is clear only when every pair points the same way and the middle one is at least `MIN_CHANGE`.
 */
export function judge(pairs) {
  const changes = pairs.map((p) => quantile(p.now, 0.5) / quantile(p.before, 0.5) - 1);
  const change = quantile(changes, 0.5);
  const oneWay = changes.every((c) => c > 0) || changes.every((c) => c < 0);
  const clear = pairs.length >= MIN_PAIRS && oneWay && Math.abs(change) >= MIN_CHANGE;
  return {
    before: spread(pairs.flatMap((p) => p.before)),
    now: spread(pairs.flatMap((p) => p.now)),
    change,
    from: Math.min(...changes),
    to: Math.max(...changes),
    verdict: clear ? (change > 0 ? 'slower' : 'faster') : 'no clear difference',
  };
}

const ms = (x) => (x < 10 ? x.toFixed(1) : String(Math.round(x)));
const percent = (x) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;
const side = ({ median, low, high }) => `${ms(median)} ms (${ms(low)}-${ms(high)})`;

export const line = (id, s) =>
  `${id.padEnd(14)} before ${side(s.before)}   now ${side(s.now)}   ${percent(s.change)}, pairs ${percent(s.from)} to ${percent(s.to)}: ${s.verdict.toUpperCase()}`;
