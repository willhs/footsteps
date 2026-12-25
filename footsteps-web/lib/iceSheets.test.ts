import { pastWaterNote } from './pastWater';
import { ICE, iceBounds, iceEpochAt, iceHoverRow, iceIds, iceMaskAt, iceNote, iceCoverPixels, iceShareAt, ICE_MARGIN_SHARE, type IceMask } from './iceSheets';
import { PAST_WATER_SCENARIOS } from './pastWater';

test('a year shows its nearest 2.5 ka epoch (calendar BP from 1950), with no gaps, and nothing before 80 ka', () => {
  expect(iceEpochAt(-20000)?.bp).toBe(22500); // 21,950 BP
  expect(iceEpochAt(-25000)?.bp).toBe(27500);
  expect(iceEpochAt(-15000)?.bp).toBe(17500);
  expect(iceEpochAt(-10000)?.bp).toBe(12500);
  expect(iceEpochAt(1900)?.bp).toBe(0);
  expect(iceEpochAt(-79299)?.bp).toBe(80000);
  expect(iceEpochAt(-79300)).toBeNull();
  for (let year = -79299; year <= 1900; year += 97) expect(iceEpochAt(year)).not.toBeNull();
  const sorted = [...ICE.epochs].sort((a, b) => a.from_year - b.from_year);
  sorted.slice(1).forEach((e, i) => expect(e.from_year).toBe(sorted[i].to_year + 1));
});

test('ice patch ids are unique, fit a byte and never clash with a past-water epoch', () => {
  const ids = ICE.epochs.flatMap((e) => e.patches.map((p) => p.id));
  expect(new Set(ids).size).toBe(ids.length);
  expect(Math.max(...ids)).toBeLessThan(256);
  const water = PAST_WATER_SCENARIOS.flatMap((s) => s.epochs.map((e) => e.id));
  expect(ids.some((id) => water.includes(id))).toBe(false);
  expect(iceIds(-20000)).toEqual(iceEpochAt(-20000)!.patches.map((p) => p.id));
  expect(iceIds(-90000)).toEqual([]);
});

test('25,000 to 10,000 BCE has every region drawn', () => {
  for (let year = -25000; year <= -10000; year += 1000) {
    expect(new Set(iceEpochAt(year)!.patches.map((p) => p.region))).toEqual(new Set(['Eurasia', 'North_America', 'Patagonia']));
  }
});

// a 4 x 3 patch at column 100, row 200 of the 2.5′ grid: ice in the left two columns
const mask: IceMask = { id: 150, region: 'Eurasia', x0: 100, y0: 200, width: 4, height: 3, wet: Uint8Array.from([1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0]) };
const deg = 360 / 8640;
const centre = (x: number, y: number): [number, number] => [-180 + (x + 0.5) * deg, 90 - (y + 0.5) * deg];

test('ice share is bilinear on the 2.5′ grid and zero off the patches', () => {
  expect(iceShareAt([mask], ...centre(100, 201))).toBeCloseTo(1);
  expect(iceShareAt([mask], ...centre(103, 201))).toBe(0);
  const [lonA, lat] = centre(101, 201);
  const [lonB] = centre(102, 201);
  expect(iceShareAt([mask], (lonA + lonB) / 2, lat)).toBeCloseTo(0.5);
  expect(iceShareAt([mask], 0, 0)).toBe(0);
  expect(iceMaskAt([mask], ...centre(101, 202))).toBe(mask);
  expect(iceMaskAt([mask], ...centre(102, 202))).toBeNull();
});

test('the overlay picture is the share of ice round each pixel: half at a straight margin, stairs smoothed', () => {
  const share = (m: IceMask, x: number, y: number) => iceCoverPixels(m)[(y * m.width + x) * 4] / 255;
  const straight: IceMask = { ...mask, width: 14, height: 14, wet: Uint8Array.from({ length: 196 }, (_, i) => (i % 14 < 7 ? 1 : 0)) };
  expect(share(straight, 0, 7)).toBe(1);
  expect(share(straight, 13, 7)).toBe(0);
  // The margin (ICE_MARGIN_SHARE) stays between the last ice pixel and the first open one.
  expect((share(straight, 6, 7) + share(straight, 7, 7)) / 2).toBeCloseTo(ICE_MARGIN_SHARE, 2);
  // A one-pixel step along the margin is spread over its neighbours rather than turning a corner.
  const step: IceMask = { ...straight, wet: Uint8Array.from({ length: 196 }, (_, i) => (i % 14 < (i < 98 ? 7 : 8) ? 1 : 0)) };
  const atStep = Array.from({ length: 6 }, (_, k) => share(step, 7, 4 + k));
  for (let k = 1; k < atStep.length; k++) expect(atStep[k]).toBeGreaterThan(atStep[k - 1]);
  expect(iceBounds(mask)).toEqual([-180 + 100 * deg, 90 - 203 * deg, -180 + 104 * deg, 90 - 200 * deg]);
});

test('the hover line names the source, the epoch and the region\'s basis', () => {
  const row = iceHoverRow(iceEpochAt(-20000)!, 'Eurasia');
  expect(row.text).toBe('Ice sheet (PaleoMIST 1.0, 22.5 ka)');
  expect(row.detail).toContain('DATED-1, most credible');
  expect(iceHoverRow(iceEpochAt(-15000)!, 'North_America').text).toBe('Ice sheet (PaleoMIST 1.0, 17.5 ka)');
});

test('the note names the epoch, its title says what the groups did, and is honest about Grid; none before 80 ka', () => {
  expect(iceNote(-20000, 'units', { groups: 0, people: 0 })!.label).toBe('Ice sheets: PaleoMIST 1.0, 22.5 ka');
  expect(iceNote(-20000, 'units', { groups: 3, people: 40 })!.label).toBe('Ice sheets: PaleoMIST 1.0, 22.5 ka'); // no world-wide count beside a view
  expect(iceNote(-20000, 'units', { groups: 3, people: 40 })!.title).toContain('Across the whole map (not only this view), about 40 people are not drawn');
  // research 0022: thousands of cells of dust are not thousands of groups
  const dust = iceNote(-1000, 'units', { groups: 9354, people: 2679.4 })!.title;
  expect(dust).toContain('about 2,679 people are not drawn');
  expect(dust).not.toContain('9,354');
  expect(iceNote(-20000, 'units', { groups: 2, people: 0.03 })!.title).toContain('fewer than 1 person is not drawn');
  expect(iceNote(-20000, 'units', { groups: 1, people: 1.2 })!.title).toContain('about 1 person is not drawn');
  expect(iceNote(-20000, 'units', { groups: 3, people: 40 })!.title).toContain('still counted in the totals');
  expect(iceNote(-20000, 'grid', undefined)!.title).toContain('places nobody');
  expect(iceNote(-20000, 'units', undefined)!.title).toContain('not being kept off the ice yet');
  expect(iceNote(-90000, 'units', undefined)).toBeNull(); // no reconstruction before 80 ka: no note
  expect(iceNote(1900, 'units', { groups: 1221, people: 40 })).toBeNull(); // today's ice is not news
  expect(iceNote(2025, 'units', { groups: 9354, people: 2679.4 })).toBeNull();
  expect(iceNote(-20000, 'units', { groups: 0, people: 0 })!.title).toContain('CC BY 4.0');
});

describe('iceNote and pastWaterNote blame only their own layer', () => {
  it('counts the ice and the water groups apart', () => {
    const u = { groups: 10, people: 500, ice: { groups: 7, people: 300 }, water: { groups: 4, people: 250 } };
    const ice = iceNote(-20000, 'units', u);
    expect(ice?.title).toContain('about 300 people');
    const water = pastWaterNote(-20000, 'units', u);
    expect(water?.title).toContain('about 250 people');
  });
});

describe('iceDraws: which ice pictures are on screen', () => {
  const { iceDraws } = jest.requireActual('./iceSheets') as typeof import('./iceSheets');
  const older = { bp: 22500 };
  const newer = { bp: 20000 };
  test('at a window edge both epochs are full, the older below', () => {
    expect(iceDraws(newer, older, 0.5)).toEqual([[older, 1], [newer, 1]]);
  });
  test('the last drawn epoch standing in for a loading one is drawn once, in full', () => {
    expect(iceDraws(older, older, 0.25)).toEqual([[older, 1]]);
  });
});

describe('iceHandoverAt: the drawn ice dissolves across a window edge', () => {
  const { iceHandoverAt, ICE_HANDOVER_YEARS } = jest.requireActual('./iceSheets') as typeof import('./iceSheets');
  const later = ICE.epochs.findIndex((e) => e.bp === 20000);
  const edge = ICE.epochs[later].from_year - 0.5; // between the 22.5 ka and 20 ka windows
  test('mid-window is the nearest epoch alone', () => {
    const e = ICE.epochs[later];
    expect(iceHandoverAt((e.from_year + e.to_year) / 2)).toEqual({ epoch: e, other: null, share: 0 });
  });
  test('the share rises to one half at the edge from both sides, so nothing jumps there', () => {
    const before = iceHandoverAt(Math.floor(edge))!;
    const after = iceHandoverAt(Math.ceil(edge))!;
    expect(before.epoch.bp).toBe(22500);
    expect(before.other!.bp).toBe(20000);
    expect(after.epoch.bp).toBe(20000);
    expect(after.other!.bp).toBe(22500);
    expect(before.share).toBeCloseTo(0.5, 2);
    expect(after.share).toBeCloseTo(0.5, 2);
    expect(iceHandoverAt(edge - ICE_HANDOVER_YEARS / 2)!.share).toBeCloseTo(0.25, 2);
    expect(iceHandoverAt(edge - ICE_HANDOVER_YEARS - 1)!.other).toBeNull();
  });
  test('the oldest epoch has nothing earlier to hand over to', () => {
    expect(iceHandoverAt(ICE.epochs[0].from_year)!.other).toBeNull();
  });
});
