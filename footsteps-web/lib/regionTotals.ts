// Regions whose HYDE total is too low or too high for a span of years, moved toward a published figure. Cells keep HYDE's
// pattern inside the region; only its total changes, and the people added or removed are not taken from anywhere else
// (the world total moves by that much). Applied per cell in `gridDataFrom` (components/footsteps/hooks/gridData.ts).
// Research 0017 (docs/research/0017-australia-philippines) reads Australia's sources, research 0019
// (docs/research/0019-farming-fronts-and-the-congo) the Congo's, research 0026 (docs/research/0026-timeline-audit-gaps) Samoa's.
// The anthropology atlas behind the person cards applies the same table (footstep-generator/world_corrections.py); after a change,
// see lib/worldCorrections.test.ts.

type Box = readonly [west: number, south: number, east: number, north: number]; // degrees

export type RegionTotal = {
  id: string;
  name: string;
  /** A cell belongs to the region when its centre is inside one of these boxes, which must not overlap. */
  boxes: readonly Box[];
  /** The region's total that the correction moves toward. */
  targetPeople: number;
  /** [calendar year, weight], ascending: 0 is HYDE's total as it is, 1 is `targetPeople`; linear between, 0 outside. */
  weights: readonly (readonly [number, number])[];
  /** One short line for the place notes (lib/estimate.ts), saying which way the region is moved and why. */
  note: string;
  source: string;
};

// Australia at European contact. Williams 2013 (Proc R Soc B 280:20130486, PMC3652441; abstract and Table 1 read
// 2026-11-28) fits a taphonomy-corrected radiocarbon curve to the ethnohistorical contact estimates and gets
// "approximately 770 000-1.1 million at the time of European contact", after a high of ~1.2 million at ~0.5 ka (1450 CE).
// Contact estimates it reviews: Radcliffe-Brown 250-300,000, Mulvaney & White ~750,000, Butlin up to 1.2 million.
// HYDE 3.5 has 0.36-0.44 million there through 1-1800 CE, flat.
const AUSTRALIA_CONTACT_LOW = 770_000;
const AUSTRALIA_CONTACT_HIGH = 1_100_000;
const AUSTRALIA_CONTACT = (AUSTRALIA_CONTACT_LOW + AUSTRALIA_CONTACT_HIGH) / 2;

// Williams 2013 finds growth "in pulses (approx. 8.3-6.6, 4.4-3.7 and 1.6-0.4 ka)", the largest in the last: his Table 1
// (founding population 2,000 at 50 ka) rises ~6-fold from 4 ka to 0.5 ka. HYDE already grows a little before 400 CE, so
// only the last pulse is added: HYDE's total at 1.6 ka (~400 CE), the contact figure by 0.4 ka (~1550 CE, held at 1500 CE,
// the nearest image year), held to 1788. HYDE's 1800 is already after the 1789 smallpox epidemic and is left as it is.
const LAST_PULSE_START = 400; // 1.6 ka BP, rounded to an image year
const LAST_PULSE_END = 1500; // 0.4 ka BP is ~1550 CE; 1500 is the image year before it
const FIRST_FLEET = 1788;
const AFTER_CONTACT = 1800; // HYDE's own figure again (the next image year)

// The Congo rainforest's Early Iron Age farmers collapsed. Seidensticker et al. 2021 (Sci Adv 7:eabd8352, PMC7880602; read
// in full 2026-11-28) sum 1,075 screened radiocarbon dates from pottery sites across the rainforest: a peak of activity around
// 350 CE, a collapse between ~400 and 600 CE, "markedly low human activity between ~600 and 1000 CE", then a second expansion
// 1000-1400 CE (Gabon's genomes agree: "very low population size until ~35 generations ago, i.e., around 1000 CE", exponential
// growth from ~1300 CE). HYDE 3.5 has the opposite: the box's people triple from 758,000 at 400 CE to 2.3 million at 1000 CE.
// The depth is read off their Fig. 2A (summed probability ~0.47 at the 350 CE peak, ~0.11 at the low around 950 CE), so the
// low is about a quarter of the peak. The peak's size is HYDE's own 400 CE total, measured on the served images
// (docs/research/0019-farming-fronts-and-the-congo/measure.js).
const CONGO_SPD_PEAK = 0.47; // Seidensticker et al. 2021 Fig. 2A, ~350 CE, read off the plot
const CONGO_SPD_LOW = 0.11; // the same curve at its ~950 CE low
const CONGO_HYDE_AT_PEAK = 758_000; // HYDE's people in the boxes below at 400 CE, the image year after the peak
const CONGO_LOW = Math.round((CONGO_HYDE_AT_PEAK * CONGO_SPD_LOW) / CONGO_SPD_PEAK);
const CONGO_COLLAPSE_START = 400;
const CONGO_COLLAPSE_END = 600;
const CONGO_RESETTLEMENT_START = 1000;
const CONGO_RESETTLEMENT_END = 1400; // the end of their second expansion phase; HYDE's own figure from here

// Samoa between its Lapita settlement and the growth ~1,000 years ago. Harris et al. 2020 (PNAS 117:9458, PMC7196816; read in
// full 2026-12-06) model 1,197 Samoan genomes with IBDNe: the effective population size was "extremely low" from ~3,000 to
// ~1,000 years ago, "the minimum Ne estimate is 700 to 900 individuals, and the largest is only 3,300 to 3,440", then it grows
// past 10,000. A census is normally larger than Ne, so the largest Ne is a floor, not a best guess. HYDE 3.5 has 17 people at
// 0 CE and 1,076 at 1000, below even that, while Tonga (a quarter of Samoa's land) has 2,500-4,400.
// Rieth, Morrison & Addison 2008 (J Isl Coast Archaeol 3:214, abstract) date settlements across the archipelago by ~2300-2000
// cal BP, so the floor is reached by 0 CE. HYDE's own total passes it by 1300 (3,632, measured on the served images).
const SAMOA_EARLY_NE_MAX = 3_440; // Harris et al. 2020, the largest Ne between ~3,000 and ~1,000 years ago
const SAMOA_LAPITA = -1000; // the first-settlement row's date (lib/firstSettlement.json); HYDE's next image year with people is 0 CE
const SAMOA_SETTLED_ACROSS = 0; // ~2300-2000 cal BP, Rieth et al. 2008
const SAMOA_GROWTH_START = 1200; // HYDE grows past the floor between 1200 (2,422) and 1300
const SAMOA_HYDE_AGAIN = 1300;

export const REGION_TOTALS: readonly RegionTotal[] = [
  {
    id: 'australia',
    name: 'Australia',
    // Mainland and Tasmania, then the Top End and Cape York north of 11.8° S; New Guinea and Milne Bay stay out.
    boxes: [
      [112, -44, 154, -11.8],
      [129, -11.8, 143.5, -10.6],
    ],
    targetPeople: AUSTRALIA_CONTACT,
    weights: [
      [LAST_PULSE_START, 0],
      [LAST_PULSE_END, 1],
      [FIRST_FLEET, 1],
      [AFTER_CONTACT, 0],
    ],
    note: `Raised: HYDE has Australia flat; moved toward ~${Math.round(AUSTRALIA_CONTACT / 1000).toLocaleString('en-US')},000 by contact.`,
    source:
      'Williams 2013, Proc R Soc B 280:20130486: ~770,000-1.1 million at European contact, after growth pulses of which the last (1.6-0.4 ka) is the largest. HYDE has ~0.4 million, flat.',
  },
  {
    id: 'congo_rainforest',
    name: 'the Congo rainforest',
    // Southern Cameroon, Gabon, the Congos and the inner basin, Seidensticker's regions A-H; the Katanga woodland (south of 6° S)
    // and the Great Lakes (east of 28° E) stay out, and so does Bioko (west of 9° E): the woodland and Bioko peaked 900-1200 CE,
    // while the forest was low.
    boxes: [[9, -6, 28, 4.5]],
    targetPeople: CONGO_LOW,
    weights: [
      [CONGO_COLLAPSE_START, 0],
      [CONGO_COLLAPSE_END, 1],
      [CONGO_RESETTLEMENT_START, 1],
      [CONGO_RESETTLEMENT_END, 0],
    ],
    note: 'Lowered: the forest\'s first farmers collapsed 400-600 CE and stayed few until ~1000 CE; HYDE keeps growing.',
    source:
      'Seidensticker et al. 2021, Sci Adv 7:eabd8352: 1,149 radiocarbon dates from 726 sites show a collapse 400-600 CE and low activity 600-1000 CE, then resettlement. Depth (about a quarter of the 350 CE peak) read off their Fig. 2A; foragers, who leave few dated pottery sites, are lowered with everyone else.',
  },
  {
    id: 'samoa',
    name: 'Samoa',
    // Savai'i, Upolu, Tutuila and Manu'a; the first-settlement row's box (lib/firstSettlement.json).
    boxes: [[-173, -15, -168, -13]],
    targetPeople: SAMOA_EARLY_NE_MAX,
    weights: [
      [SAMOA_LAPITA, 0],
      [SAMOA_SETTLED_ACROSS, 1],
      [SAMOA_GROWTH_START, 1],
      [SAMOA_HYDE_AGAIN, 0],
    ],
    note: `Raised: HYDE has almost no one on Samoa before 1000 CE; Samoan genomes put at least ~${SAMOA_EARLY_NE_MAX.toLocaleString('en-US')} here.`,
    source:
      'Harris et al. 2020, PNAS 117:9458: Samoan genomes give an effective population of 700-3,440 from ~3,000 to ~1,000 years ago, then growth. A census is usually larger, so this is a floor. Settled across the islands by ~2300-2000 cal BP (Rieth et al. 2008).',
  },
];

/** The weight toward the target at `year` (0 = HYDE's total, 1 = the target). */
export function regionWeightAt(region: RegionTotal, year: number): number {
  const w = region.weights;
  if (year <= w[0][0] || year >= w[w.length - 1][0]) return 0;
  for (let i = 1; i < w.length; i++) {
    if (year <= w[i][0]) {
      const [y0, a] = w[i - 1];
      const [y1, b] = w[i];
      return a + ((b - a) * (year - y0)) / (y1 - y0);
    }
  }
  return 0;
}

export function inRegion(region: RegionTotal, lon: number, lat: number): boolean {
  return region.boxes.some(([west, south, east, north]) => lon >= west && lon < east && lat >= south && lat < north);
}

/** The region's target total at `year`, given HYDE's total there: HYDE's moved toward `targetPeople` by the year's weight. */
export function regionTotalAt(region: RegionTotal, year: number, hydeTotal: number): number {
  return hydeTotal + regionWeightAt(region, year) * (region.targetPeople - hydeTotal);
}

/** A region's multiplier for one image and the populated cells it covers (ascending). */
export type RegionScale = { region: RegionTotal; factor: number; cells: Uint32Array };

/**
 * The multipliers for a whole-world `width` × `height` image of `year` (row 0 = north, column 0 = 180° W). `peopleAt(cell)` is
 * the image's people in a cell. Empty when no region has a weight this year, or when a region holds nobody in the image.
 */
export function regionScales(year: number, width: number, height: number, peopleAt: (cell: number) => number): RegionScale[] {
  const out: RegionScale[] = [];
  const deg = 360 / width;
  for (const region of REGION_TOTALS) {
    if (regionWeightAt(region, year) === 0) continue;
    const cells: number[] = [];
    let total = 0;
    for (const [west, south, east, north] of region.boxes) {
      const rowStart = Math.max(0, Math.floor((90 - north) / deg));
      const rowEnd = Math.min(height, Math.ceil((90 - south) / deg));
      const colStart = Math.max(0, Math.floor((west + 180) / deg));
      const colEnd = Math.min(width, Math.ceil((east + 180) / deg));
      for (let row = rowStart; row < rowEnd; row++) {
        const lat = 90 - (row + 0.5) * deg;
        for (let col = colStart; col < colEnd; col++) {
          const lon = -180 + (col + 0.5) * deg;
          if (lon < west || lon >= east || lat < south || lat >= north) continue; // the edge cells of the range
          const cell = row * width + col;
          const people = peopleAt(cell);
          if (people <= 0) continue;
          cells.push(cell);
          total += people;
        }
      }
    }
    if (total > 0) out.push({ region, factor: regionTotalAt(region, year, total) / total, cells: Uint32Array.from(cells).sort() });
  }
  return out;
}

/** One multiplier per cell index, for walking an image's cells in ascending order (`gridDataFrom`): `cells` ascending, `factors` beside it. */
export function mergedScales(scales: readonly RegionScale[]): { cells: Uint32Array; factors: Float32Array } {
  const pairs = scales.flatMap(({ factor, cells }) => Array.from(cells, (cell) => [cell, factor] as const));
  pairs.sort((a, b) => a[0] - b[0]);
  return { cells: Uint32Array.from(pairs, ([cell]) => cell), factors: Float32Array.from(pairs, ([, factor]) => factor) };
}
