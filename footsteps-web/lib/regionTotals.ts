// Regions whose HYDE total is too low or too high for a span of years, moved toward a published figure. Cells keep HYDE's
// pattern inside the region; only its total changes, and the people added or removed are not taken from anywhere else
// (the world total moves by that much). Applied per cell in `gridDataFrom` (components/footsteps/hooks/gridData.ts).
// Research 0017 (docs/research/0017-australia-philippines) reads Australia's sources, research 0019
// (docs/research/0019-farming-fronts-and-the-congo) the Congo's, research 0026 (docs/research/0026-timeline-audit-gaps) Samoa's,
// research 0028 (docs/research/0028-siberia-greenland-australia-sourced) Siberia's and Norse Greenland's.
// The anthropology atlas behind the person cards applies the same table (footstep-generator/world_corrections.py); after a change,
// see lib/worldCorrections.test.ts.

type Box = readonly [west: number, south: number, east: number, north: number]; // degrees

export type RegionTotal = {
  id: string;
  name: string;
  /** A cell belongs to the region when its centre is inside one of these boxes, which must not overlap. */
  boxes: readonly Box[];
  /**
   * [calendar year, people], ascending, at least one: the region's total that the correction moves toward, linear
   * between the anchors and flat outside them. One anchor is a single target for every year (its year is then only a label).
   */
  targets: readonly (readonly [number, number])[];
  /** [calendar year, weight], ascending: 0 is HYDE's total as it is, 1 is the year's target; linear between, 0 outside. */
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
const SAMOA_CORRECTION_START = -1; // the year before 0 CE: the first image with people is 0 CE, so the correction (and its note) starts there, not at Lapita (-1000)
const SAMOA_SETTLED_ACROSS = 0; // ~2300-2000 cal BP, Rieth et al. 2008
const SAMOA_GROWTH_START = 1200; // HYDE grows past the floor between 1200 (2,422) and 1300
const SAMOA_HYDE_AGAIN = 1300;

// Siberia, the Russian empire's Asian part as it stood in 1795. HYDE 3.5 has about three times the counted people at
// every count: 1.32 million at 1600, 1.49 million at 1700, 3.79 million at 1800 and 12.1 million at 1900 in the boxes
// below (research 0028, measured on the served images). Dmochowski 2019 (Przegląd Narodowościowy 9, doi:10.2478/pn-2019-0017,
// p. 225, read in full 2026-12-10), citing Dolgikh 1960, Kabuzan 1979 and Dmochowski 2001, gives the counts used here.
// Each is for Siberia and the Far East together, a little larger than the boxes (Amur, Primorye and Sakhalin were not
// Russian in 1795 and stay out), so at 1600 and 1900 the target is if anything high.
const SIBERIA_17TH_CENTURY = 236_000; // "in the 17th century it was inhabited by only 236,000 people" (Dolgikh 1960: 617)
const SIBERIA_1719_MALE_SOULS = 241_000; // the first revision, 1719-22: "241,000 'male souls' (i.e., around 0.5 million people)"
const SIBERIA_1719 = SIBERIA_1719_MALE_SOULS * 2; // both sexes, as the page reads it
const SIBERIA_1795 = 1_188_200; // "increased from 1,188.2 thousand in 1795" (Dmochowski 2001: 264)
const SIBERIA_1897 = 5_758_800; // "... and up to 5,758.8 thousand in 1897", the first all-empire census
const SIBERIA_COUNTS_FROM = 1600; // the 17th-century figure, at the image year when Russians were still a few thousand
const SIBERIA_FIRST_REVISION = 1700; // 1719-22, the nearest image year
const SIBERIA_FIFTH_REVISION = 1800; // 1795
const SIBERIA_CENSUS = 1900; // 1897
const SIBERIA_BEFORE_COUNTS = 1500; // no count before the conquest: HYDE's own figure, ramped from here
const SIBERIA_HYDE_AGAIN = 1950; // the next image year after 1900, a different source (lib/constants.ts MODERN_YEARS)

// The Norse in Greenland. Lynnerup 1998 (Meddelelser om Grønland, Man & Society 24, doi:10.7146/mog-ms.v24.146787; read
// 2026-12-10) counts the churchyards' burials: ~26,000 Norse dead, "an average of 1,400 individuals throughout 500 years"
// (p. 4), so "the peak population level, lasting perhaps for a 100-year period, may have been about 2,000" (pp. 110-111).
// His model (p. 117): "a starting population of 500, reaching a peak of some 2,000 over a period of about 200 years,
// followed by a 'stable' interval of about 100 years, followed finally by a decline to 0 over 200 years". Farm-count
// estimates of 3,000-6,000 he reads as maxima (p. 117), so 2,000 is a floor for the peak. HYDE 3.5 has 1,150-1,200 people
// in the box below from 1100 to 1300 (research 0028). Late Dorset and Thule people lived further north, outside the box.
const NORSE_PEAK = 2_000;
const NORSE_GROWING = 1100; // Lynnerup's model is ~1,000 here, near HYDE's 1,150, so HYDE is kept
const NORSE_PEAK_FROM = 1200; // ~200 years after the founding
const NORSE_PEAK_TO = 1300; // ~100 years stable
const NORSE_DECLINING = 1400; // halfway down his 200-year decline; Thule people are arriving, HYDE's figure again

export const REGION_TOTALS: readonly RegionTotal[] = [
  {
    id: 'australia',
    name: 'Australia',
    // Mainland and Tasmania, then the Top End and Cape York north of 11.8° S; New Guinea and Milne Bay stay out.
    boxes: [
      [112, -44, 154, -11.8],
      [129, -11.8, 143.5, -10.6],
    ],
    targets: [[FIRST_FLEET, AUSTRALIA_CONTACT]],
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
    targets: [[CONGO_RESETTLEMENT_START, CONGO_LOW]],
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
    targets: [[SAMOA_SETTLED_ACROSS, SAMOA_EARLY_NE_MAX]],
    weights: [
      [SAMOA_CORRECTION_START, 0],
      [SAMOA_SETTLED_ACROSS, 1],
      [SAMOA_GROWTH_START, 1],
      [SAMOA_HYDE_AGAIN, 0],
    ],
    note: `Raised: HYDE has almost no one on Samoa 0-1200 CE; Samoan genomes suggest an early population of at least ~${SAMOA_EARLY_NE_MAX.toLocaleString('en-US')}.`,
    source:
      'Harris et al. 2020, PNAS 117:9458: Samoan genomes give an effective population of 700-3,440 from ~3,000 to ~1,000 years ago, then growth. A census is usually larger, so this is a floor. Settled across the islands by ~2300-2000 cal BP (Rieth et al. 2008).',
  },
  {
    id: 'siberia',
    name: 'Siberia',
    // East of the Urals and north of the 1795 frontier: Tobolsk, Tomsk and the Altai mining district, Yeniseisk, Irkutsk,
    // Yakutsk, Okhotsk, Kamchatka and Chukotka (across 180°). Tuva (Qing in 1795), Amur, Primorye and Sakhalin stay out.
    // The Perm and Orenburg lands on the Urals' east slope (Yekaterinburg, Chelyabinsk) were not Siberia and stay out too.
    // The Irtysh and Altai lines take in some of the Kazakh steppe (HYDE has ~130,000 there in 1800), and the Kolyvan box a
    // corner of north Mongolia: small next to the error.
    boxes: [
      [64, 54.5, 90, 78],
      [59, 60, 64, 78],
      [76, 50, 90, 54.5],
      [90, 53, 120, 78],
      [100, 50, 120, 53],
      [120, 56, 180, 78],
      [144, 50, 180, 56],
      [-180, 64, -169.2, 72],
    ],
    targets: [
      [SIBERIA_COUNTS_FROM, SIBERIA_17TH_CENTURY],
      [SIBERIA_FIRST_REVISION, SIBERIA_1719],
      [SIBERIA_FIFTH_REVISION, SIBERIA_1795],
      [SIBERIA_CENSUS, SIBERIA_1897],
    ],
    weights: [
      [SIBERIA_BEFORE_COUNTS, 0],
      [SIBERIA_COUNTS_FROM, 1],
      [SIBERIA_CENSUS, 1],
      [SIBERIA_HYDE_AGAIN, 0],
    ],
    note: 'Lowered: HYDE has about three times the people that Russian counts found in Siberia, 1600-1900.',
    source:
      "Dmochowski 2019, Przegląd Narodowościowy 9 (doi:10.2478/pn-2019-0017), p. 225: Siberia and the Far East had 236,000 people in the 17th century (Dolgikh), 241,000 male souls in 1719-22, 1,188,200 in 1795 and 5,758,800 in 1897 (Kabuzan; Dmochowski 2001). HYDE has 1.3, 1.5, 3.8 and 12.1 million.",
  },
  {
    id: 'norse_greenland',
    name: 'Norse Greenland',
    // The Eastern and Western Settlements, Cape Farewell to north of Nuuk; Disko Bay, the far north and the east coast stay out.
    boxes: [[-53, 59, -42, 65.5]],
    targets: [[NORSE_PEAK_FROM, NORSE_PEAK]],
    weights: [
      [NORSE_GROWING, 0],
      [NORSE_PEAK_FROM, 1],
      [NORSE_PEAK_TO, 1],
      [NORSE_DECLINING, 0],
    ],
    note: `Raised: the Norse settlements peaked at ~${NORSE_PEAK.toLocaleString('en-US')} people around 1200-1300, by their churchyards; HYDE has ~1,200.`,
    source:
      'Lynnerup 1998, Meddelelser om Grønland, Man & Society 24 (doi:10.7146/mog-ms.v24.146787), pp. 110-111 and 117: ~26,000 burials, an average of ~1,400 Norse over 500 years and a peak of about 2,000 lasting ~100 years. Farm-count estimates of 3,000-6,000 are maxima.',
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

/** The published figure the region moves toward at `year`: its `targets` read linearly, held flat before the first and after the last. */
export function regionTargetAt(region: RegionTotal, year: number): number {
  const t = region.targets;
  if (year <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (year <= t[i][0]) {
      const [y0, a] = t[i - 1];
      const [y1, b] = t[i];
      return a + ((b - a) * (year - y0)) / (y1 - y0);
    }
  }
  return t[t.length - 1][1];
}

/** The region's total at `year`, given HYDE's total there: HYDE's moved toward the year's target by the year's weight. */
export function regionTotalAt(region: RegionTotal, year: number, hydeTotal: number): number {
  return hydeTotal + regionWeightAt(region, year) * (regionTargetAt(region, year) - hydeTotal);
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
