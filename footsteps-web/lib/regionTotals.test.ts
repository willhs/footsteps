import { REGION_TOTALS, inRegion, mergedScales, regionScales, regionTargetAt, regionTotalAt, regionWeightAt } from './regionTotals';
import { gridDataFrom } from '@/components/footsteps/hooks/gridData';

const australia = REGION_TOTALS.find((r) => r.id === 'australia')!;
const congo = REGION_TOTALS.find((r) => r.id === 'congo_rainforest')!;
const samoa = REGION_TOTALS.find((r) => r.id === 'samoa')!;

// grid_image.py's encoding, as in holoceneShares.test.ts.
const MAX_PEOPLE = 5_000_000;
const LEVELS = 1023;
const LOG_MAX = Math.log1p(MAX_PEOPLE);
const HYDE_WIDTH = 4320; // 5′ cells, the only images the correction reads
const HYDE_HEIGHT = 2160;
const CELLS_PER_DEGREE = 12;

test('Australia covers the continent, Tasmania, the Top End and Cape York, not New Guinea', () => {
  expect(inRegion(australia, 151.2, -33.9)).toBe(true); // Sydney
  expect(inRegion(australia, 147.3, -42.9)).toBe(true); // Hobart
  expect(inRegion(australia, 130.8, -12.5)).toBe(true); // Darwin
  expect(inRegion(australia, 142.5, -10.8)).toBe(true); // tip of Cape York
  expect(inRegion(australia, 147.2, -9.4)).toBe(false); // Port Moresby
  expect(inRegion(australia, 150.4, -10.6)).toBe(false); // Milne Bay
});

test('HYDE as it is before 400 CE and from 1800, the contact figure 1500-1788, a ramp between', () => {
  expect(regionWeightAt(australia, 0)).toBe(0);
  expect(regionWeightAt(australia, 400)).toBe(0);
  expect(regionWeightAt(australia, 950)).toBeCloseTo(0.5);
  expect(regionWeightAt(australia, 1500)).toBe(1);
  expect(regionWeightAt(australia, 1700)).toBe(1);
  expect(regionWeightAt(australia, 1800)).toBe(0);
  expect(regionTotalAt(australia, 1700, 400_000)).toBe(regionTargetAt(australia, 0));
  expect(regionTargetAt(australia, 0)).toBeGreaterThanOrEqual(770_000); // inside Williams 2013's contact range
  expect(regionTargetAt(australia, 0)).toBeLessThanOrEqual(1_100_000);
});

test('the Congo rainforest falls 400-600 CE, stays low to 1000 and is HYDE again by 1400', () => {
  expect(inRegion(congo, 11.5, 0.4)).toBe(true); // Libreville
  expect(inRegion(congo, 15.3, -4.3)).toBe(true); // Kinshasa
  expect(inRegion(congo, 18.3, 0.05)).toBe(true); // Mbandaka, the inner basin
  expect(inRegion(congo, 8.7, 3.5)).toBe(false); // Bioko
  expect(inRegion(congo, 27.5, -8.5)).toBe(false); // the Upemba woodland, Katanga
  expect(inRegion(congo, 29.4, -1.9)).toBe(false); // Rwanda, the Great Lakes
  expect(regionWeightAt(congo, 300)).toBe(0);
  expect(regionWeightAt(congo, 500)).toBeCloseTo(0.5);
  expect(regionWeightAt(congo, 800)).toBe(1);
  expect(regionWeightAt(congo, 1200)).toBeCloseTo(0.5);
  expect(regionWeightAt(congo, 1400)).toBe(0);
  // The low is about a quarter of HYDE's 400 CE people (Seidensticker et al. 2021 Fig. 2A), well under HYDE's ~2 million at 800.
  expect(regionTargetAt(congo, 0)).toBeGreaterThan(150_000);
  expect(regionTargetAt(congo, 0)).toBeLessThan(250_000);
  expect(regionTotalAt(congo, 800, 1_860_000)).toBe(regionTargetAt(congo, 0));
});

test('Samoa is raised to the early genomic floor by 0 CE, held to 1200 and HYDE again by 1300', () => {
  expect(inRegion(samoa, -171.8, -13.8)).toBe(true); // Apia, Upolu
  expect(inRegion(samoa, -172.5, -13.6)).toBe(true); // Savai'i
  expect(inRegion(samoa, -170.7, -14.3)).toBe(true); // Pago Pago, Tutuila
  expect(inRegion(samoa, -175.2, -21.1)).toBe(false); // Nuku'alofa, Tonga
  // No correction, and no note, before 0 CE: the first drawn people are at 0 CE.
  expect(regionWeightAt(samoa, -1000)).toBe(0);
  expect(regionWeightAt(samoa, -500)).toBe(0);
  expect(regionWeightAt(samoa, -1)).toBe(0);
  expect(regionWeightAt(samoa, 0)).toBe(1);
  expect(regionWeightAt(samoa, 1000)).toBe(1);
  expect(regionWeightAt(samoa, 1300)).toBe(0);
  // HYDE has 17 people at 0 CE; the target is Harris et al. 2020's largest early Ne (3,300-3,440).
  expect(regionTotalAt(samoa, 0, 17)).toBe(regionTargetAt(samoa, 0));
  expect(regionTargetAt(samoa, 0)).toBeGreaterThanOrEqual(3_300);
  expect(regionTargetAt(samoa, 0)).toBeLessThanOrEqual(3_440);
  // HYDE's 1300 total (3,632) is already above it, so the hand-back does not fall.
  expect(regionTargetAt(samoa, 0)).toBeLessThan(3_632);
});

test('a target is read linearly between its dated anchors and held flat outside them', () => {
  const region = { ...samoa, targets: [[1700, 500_000], [1800, 1_200_000]] as const };
  expect(regionTargetAt(region, 1600)).toBe(500_000);
  expect(regionTargetAt(region, 1750)).toBe(850_000);
  expect(regionTargetAt(region, 1900)).toBe(1_200_000);
  // A one-anchor row is one target for every year.
  expect(regionTargetAt(australia, 400)).toBe(regionTargetAt(australia, 1788));
});

test('Siberia is the 1795 empire east of the Urals, moved to the counts 1600-1900 and HYDE again by 1950', () => {
  const siberia = REGION_TOTALS.find((r) => r.id === 'siberia')!;
  expect(inRegion(siberia, 68.25, 58.2)).toBe(true); // Tobolsk
  expect(inRegion(siberia, 84.95, 56.5)).toBe(true); // Tomsk
  expect(inRegion(siberia, 83.8, 53.35)).toBe(true); // Barnaul, the Kolyvan mining district
  expect(inRegion(siberia, 104.3, 52.3)).toBe(true); // Irkutsk
  expect(inRegion(siberia, 129.7, 62.0)).toBe(true); // Yakutsk
  expect(inRegion(siberia, 158.6, 53.0)).toBe(true); // Petropavlovsk-Kamchatsky
  expect(inRegion(siberia, -172.0, 66.0)).toBe(true); // Chukotka east of 180°
  expect(inRegion(siberia, 60.6, 56.8)).toBe(false); // Yekaterinburg, Perm governorate
  expect(inRegion(siberia, 94.4, 51.7)).toBe(false); // Kyzyl, Tuva (Qing in 1795)
  expect(inRegion(siberia, 127.5, 50.3)).toBe(false); // Blagoveshchensk, Amur (Russian from 1858)
  expect(inRegion(siberia, 131.9, 43.1)).toBe(false); // Vladivostok
  expect(inRegion(siberia, 142.7, 51.0)).toBe(false); // Sakhalin
  expect(inRegion(siberia, -168.0, 65.6)).toBe(false); // Alaska, Cape Prince of Wales
  expect(regionWeightAt(siberia, 1500)).toBe(0);
  expect(regionWeightAt(siberia, 1600)).toBe(1);
  expect(regionWeightAt(siberia, 1800)).toBe(1);
  expect(regionWeightAt(siberia, 1950)).toBe(0);
  // Dmochowski 2019 p. 225: 1,188.2 thousand in 1795; HYDE has 3.79 million in these boxes at 1800 (research 0028).
  expect(regionTotalAt(siberia, 1800, 3_786_426)).toBe(1_188_200);
  expect(regionTargetAt(siberia, 1700)).toBe(482_000); // 241,000 male souls in 1719-22, both sexes
  expect(regionTargetAt(siberia, 1900)).toBe(5_758_800);
});

test('Norse Greenland is raised to its churchyard peak 1200-1300 and is HYDE again by 1400', () => {
  const norse = REGION_TOTALS.find((r) => r.id === 'norse_greenland')!;
  expect(inRegion(norse, -45.4, 61.15)).toBe(true); // Brattahlíð, the Eastern Settlement
  expect(inRegion(norse, -51.7, 64.2)).toBe(true); // Nuuk, the Western Settlement
  expect(inRegion(norse, -53.7, 69.2)).toBe(false); // Disko Bay
  expect(inRegion(norse, -21.9, 64.1)).toBe(false); // Reykjavík
  expect(inRegion(norse, -61.0, 60.0)).toBe(false); // Labrador
  expect(regionWeightAt(norse, 1100)).toBe(0);
  expect(regionWeightAt(norse, 1250)).toBe(1);
  expect(regionWeightAt(norse, 1400)).toBe(0);
  // Lynnerup 1998: a peak of about 2,000, above HYDE's ~1,200 there, below the farm-count maxima of 3,000-6,000.
  expect(regionTotalAt(norse, 1200, 1_175)).toBe(2_000);
});

test('regions do not overlap', () => {
  for (const a of REGION_TOTALS)
    for (const b of REGION_TOTALS) {
      if (a === b) continue;
      for (const [w1, s1, e1, n1] of a.boxes)
        for (const [w2, s2, e2, n2] of b.boxes) expect(w1 < e2 && w2 < e1 && s1 < n2 && s2 < n1).toBe(false);
    }
});

/** A HYDE-sized image with `people` in each listed [lon, lat] cell. */
function image(cells: [number, number, number][]) {
  const data = new Uint8ClampedArray(HYDE_WIDTH * HYDE_HEIGHT * 4);
  for (const [lon, lat, people] of cells) {
    const col = Math.floor((lon + 180) * CELLS_PER_DEGREE);
    const row = Math.floor((90 - lat) * CELLS_PER_DEGREE);
    const level = Math.round((Math.log1p(people) / LOG_MAX) * LEVELS);
    const i = (row * HYDE_WIDTH + col) * 4;
    data[i] = level >> 8;
    data[i + 1] = level & 255;
    data[i + 3] = 255;
  }
  return { width: HYDE_WIDTH, height: HYDE_HEIGHT, data };
}

test('the drawn grid puts the target total in Australia and leaves New Guinea alone', () => {
  const px = image([[151.2, -33.9, 1000], [130.8, -12.5, 1000], [147.2, -9.4, 1000]]);
  const newGuinea = (lon: number, lat: number) => lon > 140 && lon < 156 && lat > -11 && lat < 0;
  // Outside Australia, only New Guinea: lib/missingIslands.ts adds Pacific islands in some years.
  const sum = (year: number, inside: boolean) => {
    const g = gridDataFrom(year, px, null);
    let t = 0;
    for (let i = 0; i < g.length; i++) {
      const [lon, lat] = [g.positions[i * 2], g.positions[i * 2 + 1]];
      if (inside ? inRegion(australia, lon, lat) : newGuinea(lon, lat)) t += g.people[i];
    }
    return t;
  };
  expect(sum(1700, true)).toBeCloseTo(regionTargetAt(australia, 0), -2);
  expect(sum(1700, false)).toBeCloseTo(sum(0, false), 3);
  expect(sum(0, true)).toBeCloseTo(sum(1800, true), 3); // unchanged outside the span
});

test('scales from different regions merge into one ascending walk', () => {
  const scales = regionScales(1700, HYDE_WIDTH, HYDE_HEIGHT, (cell) => (cell % 997 === 0 ? 1 : 0));
  const { cells, factors } = mergedScales(scales);
  expect(cells.length).toBe(factors.length);
  for (let i = 1; i < cells.length; i++) expect(cells[i]).toBeGreaterThan(cells[i - 1]);
});
