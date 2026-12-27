// Which of a cell's candidate spots groups take: every choice is here. A spot belongs to the first rule in `SPOT_RULES` that claims
// it; spots rank by rule, then by the rule's key (lowest first), ties keeping the candidates' own order. A new case is a new rule in
// that list, not a branch elsewhere (lib/guards/spotRules.test.ts). siteRanking.ts only measures what the rules ask about.
// Each rule's keys lie above every earlier rule's (siteRules.test.ts), so sorting by the key alone ranks by rule, then key.

/** A point is sea (or lake) when at least this share of the area around it is. */
export const WET_EDGE = 0.5;
/** A spot is surely dry when less than this share of the area around it is sea or lake. */
export const SURE_DRY = 0.05;
/** The score is multiplied by 1 ± this, a stable random factor per (cell, spot). The baked water and slope layers are coarser than a cell,
 * so on flat inland ground scores tie or differ only by an interpolation slope; without the factor the best spot is the corner that slope
 * points to, the same relative place in every cell, and a map of one group a cell reads as rows. */
export const SCORE_NOISE = 0.35;
const SLOPE_SCALE_DEG = 3; // flatness = 1 / (1 + (slope / this)²): half as good at 3°
const WATER_DECAY_M = 3000; // fresh water = 1 / (1 + distance / this). Invented; the layer is good to about half a cell (4.6 km)
const COAST_BONUS = 0.6; // coast = 1 + this / (1 + distance to sea / COAST_DECAY_M): up to 1.6 × at the shore
const COAST_DECAY_M = 5000;

/** What the rules may ask about one spot. */
export type SpotFacts = {
  /** Share (0..1) of sea or lake around it, modelled lake and ice included. */
  wet: number;
  /** Mostly sea or lake even without the modelled layers. */
  wetToday: boolean;
  /** A modelled lake or ice reaches it. */
  modelled: boolean;
  slopeDeg: number;
  /** The spot's own stable factor, 1 ± SCORE_NOISE. */
  noise: number;
  /** Metres to fresh water. Measured when asked: only dry land needs it. */
  waterM(): number;
  /** Metres to the year's sea, Infinity when none is near. */
  coastM(): number;
};

export const flatness = (slopeDeg: number) => 1 / (1 + (slopeDeg / SLOPE_SCALE_DEG) ** 2);
export const freshWaterPull = (metres: number) => 1 / (1 + metres / WATER_DECAY_M);
export const coastPull = (metres: number) => 1 + COAST_BONUS / (1 + metres / COAST_DECAY_M);
/** How good dry land is to live on: flat × near fresh water × near the coast, unsettled a little by the spot's noise. */
export const suitability = (s: SpotFacts) => flatness(s.slopeDeg) * freshWaterPull(s.waterM()) * coastPull(s.coastM()) * s.noise;

export type SpotRule = {
  name: string;
  /** Groups may stand on such a spot, when the cell has no spot of an earlier rule. */
  usable: boolean;
  claims(s: SpotFacts): boolean;
  /** Order among the rule's spots, lowest first; above every key of an earlier rule. */
  key(s: SpotFacts): number;
};

// A tuple, so that a fifth rule does not type-check until the walk below covers it.
export const SPOT_RULES: readonly [SpotRule, SpotRule, SpotRule, SpotRule] = [
  { name: 'dry land', usable: true, claims: (s) => s.wet < SURE_DRY, key: (s) => -suitability(s) },
  // The coast is only known to a 2.5′ pixel (about 4.6 km), so a spot a third wet is wet about a third of the time: driest first.
  { name: 'doubtful shore', usable: true, claims: (s) => !s.modelled && s.wet < WET_EDGE, key: (s) => s.wet },
  { name: 'sea or lake', usable: false, claims: (s) => !s.modelled, key: (s) => s.wet },
  // A modelled lake or ice is drawn on the ranker's own grid, so the coast's doubt does not apply: a group is never placed in its pixel.
  // The 1 + looks idle (only this rule's spots are compared) but is not: it rounds a share of 0.9999999999999999 and one of 1 into a
  // tie, which the candidates' own order breaks. Without it, spot 0 of some cells wholly under ice changes.
  { name: 'modelled lake or ice', usable: false, claims: () => true, key: (s) => 1 + s.wet },
];
const FLOODED = SPOT_RULES.length - 1;

// Walked by hand, through constants: calls through the list's objects cannot be inlined, and ranked a cold year 7 % slower in Safari's
// engine (and a third slower in Chrome's, when walked in a loop).
const [{ claims: isDry, key: dryKey }, { claims: isShore, key: shoreKey }, { claims: isWater, key: waterKey }, { key: floodedKey }] = SPOT_RULES;
/** The index in `SPOT_RULES` of the first rule that claims a spot (the last claims any). */
export const ruleOf = (s: SpotFacts) => (isDry(s) ? 0 : isShore(s) ? 1 : isWater(s) ? 2 : 3);
const keyOf = (r: number, s: SpotFacts) => (r === 0 ? dryKey(s) : r === 1 ? shoreKey(s) : r === 2 ? waterKey(s) : floodedKey(s));

/** `usable`: how many spots at the head of the order groups may use. `blamed`: none, because of the modelled lake or ice. */
export type CellChoice = { usable: number; blamed: boolean };

/** Candidate numbers into `ranked`, lowest key first, ties in their own order (an insertion sort). Its own loop for speed: with the
 * sort inside the measuring loop, JavaScriptCore (Safari's engine) ranked a cold year about a fifth slower. */
function sortByKey(ranked: Uint8Array, key: Float64Array) {
  for (let k = 0; k < ranked.length; k++) {
    const x = key[k];
    let p = k;
    while (p > 0 && x < key[ranked[p - 1]]) {
      ranked[p] = ranked[p - 1];
      p--;
    }
    ranked[p] = k;
  }
}

/** A ranker of cells of `count` candidates: writes their numbers, best first, to `order[base ..]`. The result is reused by the next call. */
export function spotChooser(count: number) {
  const rule = new Uint8Array(count);
  const key = new Float64Array(count);
  const ranked = new Uint8Array(count);
  const choice: CellChoice = { usable: 0, blamed: false };
  return (measure: (k: number) => SpotFacts, order: Uint8Array, base: number): CellChoice => {
    let lostGround = false; // the modelled lake or ice reaches a spot that is above today's water
    for (let k = 0; k < count; k++) {
      const spot = measure(k);
      const r = ruleOf(spot);
      rule[k] = r;
      key[k] = keyOf(r, spot);
      lostGround ||= r === FLOODED && !spot.wetToday;
    }
    sortByKey(ranked, key);
    for (let s = 0; s < count; s++) order[base + s] = ranked[s];
    const best = rule[ranked[0]];
    let usable = 0;
    while (SPOT_RULES[best].usable && usable < count && rule[ranked[usable]] === best) usable++;
    choice.usable = usable;
    choice.blamed = usable === 0 && (best === FLOODED || lostGround);
    return choice;
  };
}
