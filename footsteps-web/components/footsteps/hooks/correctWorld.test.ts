import { CORRECTION_STEPS, correctWorld, runSteps, startWorld } from './correctWorld';
import { cellGate, gateEra, gatedLandUse, CROPS, HERDS } from '@/lib/domesticatesGate';
import { farmerSettledCells } from '@/lib/farmerIslands';
import { levelToPeople, peopleToLevel, LEVELS, MAX_PEOPLE } from '@/lib/peopleLevels';
import { WayOfLife } from '@/lib/waysOfLife';

const W = 4320;
const cellOf = (lon: number, lat: number) => Math.floor((90 - lat) * 12) * W + Math.floor((lon + 180) * 12);

/** A HYDE-sized image with the given cells at the given people, and land use (crop, grazing as shares). */
function world(spots: readonly (readonly [lon: number, lat: number, people: number, crop?: number, grazing?: number])[]) {
  const data = new Uint8ClampedArray(W * (W / 2) * 4);
  const land = new Uint8ClampedArray(W * (W / 2) * 4);
  for (const [lon, lat, people, crop = 0, grazing = 0] of spots) {
    const cell = cellOf(lon, lat);
    const level = peopleToLevel(people);
    data.set([level >> 8, level & 255, 0, 255], cell * 4);
    land.set([Math.round(crop * 255), Math.round(grazing * 255), 0, 255], cell * 4);
  }
  return { pixels: { width: W, height: W / 2, data }, landUse: { width: W, height: W / 2, data: land } };
}

describe('the correction steps', () => {
  it('run in one fixed order, and the Python port runs the same (lib/worldCorrectionsCheck.json)', () => {
    expect(CORRECTION_STEPS.map((s) => s.name)).toEqual([
      'unsettled',
      'missingIslands',
      'spread',
      'regionTotals',
      'continentalShares',
      'classify',
      'renormalise',
    ]);
  });

  it('refuse to scale or classify cells before they are spread', () => {
    const { pixels, landUse } = world([[2.35, 48.85, 1000]]);
    const steps = CORRECTION_STEPS.filter((s) => s.name !== 'spread');
    expect(() => runSteps(startWorld(1700, pixels, landUse), steps)).toThrow("regionTotals runs on the drawn cells: run 'spread' first");
  });

  it('can stop part way: Australia before and after its regional total (1700)', () => {
    const { pixels, landUse } = world([[151.2, -33.9, 1000]]);
    const upToSpread = CORRECTION_STEPS.slice(0, CORRECTION_STEPS.findIndex((s) => s.name === 'spread') + 1);
    const before = runSteps(startWorld(1700, pixels, landUse), upToSpread).cells!;
    const after = correctWorld(1700, pixels, landUse);
    const sydney = Array.from(after.cellIds).indexOf(cellOf(151.2, -33.9));
    expect(before.exact[Array.from(before.cellIds).indexOf(cellOf(151.2, -33.9))]).toBeCloseTo(levelToPeople(peopleToLevel(1000)), 6);
    expect(after.people[sydney]).toBeGreaterThan(10 * before.exact[0]); // HYDE's one cell is moved toward the whole continent's figure
  });

  it('classify the people the continental shares set, before the world total is scaled back', () => {
    // -8000: the Americas' multiplier is under 1 and they hold most people, so scaling back lifts everyone else.
    const { pixels, landUse } = world([[-96.7, 17.1, 20000], [-90, 35, 10000], [35.44, 31.87, 560]]);
    const done = runSteps(startWorld(-8000, pixels, landUse));
    const beforeRenormalise = runSteps(startWorld(-8000, pixels, landUse), CORRECTION_STEPS.slice(0, -1));
    const jericho = Array.from(done.cells!.cellIds).indexOf(cellOf(35.44, 31.87));
    expect(done.total).not.toBeNull();
    expect(done.cells!.exact[jericho]).toBeGreaterThan(beforeRenormalise.cells!.exact[jericho]);
    expect(done.cells!.ways[jericho]).toBe(beforeRenormalise.cells!.ways[jericho]);
  });
});

describe('the gate the hover card reads', () => {
  // Points on and around islands first settled by farmers (cell edges included), where a point and its 5′ cell can disagree.
  const POINTS: readonly (readonly [lon: number, lat: number, year: number])[] = [
    [-109.35, -27.12, 1200], // Rapa Nui
    [-109.2, -27.05, 1200],
    [-139.0, -9.0, 1200], // the Marquesas
    [-27.2, 38.72, 1400], // the Azores before the Portuguese
    [-7, 62, 900], // the Faroes
    [145, -30, 1700], // Australia: no herd animal yet
    [-70, -15, 1000], // the Andes
    [2.35, 48.85, -6000], // Paris before crops
  ];

  it.each(POINTS)('is the map\'s gate for the 5′ cell holding (%d, %d) in %d', (lon, lat, year) => {
    const { pixels, landUse } = world([[lon, lat, 100, 0.5, 0.5]]);
    const grid = correctWorld(year, pixels, landUse);
    const i = Array.from(grid.cellIds).indexOf(cellOf(lon, lat));
    expect(i).toBeGreaterThanOrEqual(0);
    const map = cellGate(grid.positions[i * 2], grid.positions[i * 2 + 1], gateEra(year), farmerSettledCells(W)[grid.cellIds[i]] === 1);
    const card = gatedLandUse({ crop: 0.5, grazing: 0.5 }, lon, lat, year);
    expect(card).toEqual({ crop: map & CROPS ? 0.5 : 0, grazing: map & HERDS ? 0.5 : 0 });
    // and the map draws what the gated land use says: farmers where crops count, herders on grazing alone, else foragers
    expect(grid.ways[i]).toBe(card.crop ? WayOfLife.Farmer : card.grazing ? WayOfLife.Herder : WayOfLife.Forager);
  });
});

describe('levels and people', () => {
  it('are the image encoding: 0 empty, then a log scale up to MAX_PEOPLE', () => {
    expect(levelToPeople(0)).toBe(0);
    expect(levelToPeople(LEVELS)).toBeCloseTo(MAX_PEOPLE, 0);
    for (const people of [1, 600, 40_000, 1e6]) {
      expect(Math.abs(levelToPeople(peopleToLevel(people)) - people) / people).toBeLessThan(0.0076); // within half a level
    }
    expect(peopleToLevel(0.001)).toBe(1); // someone is never rounded to empty
    expect(peopleToLevel(1e9)).toBe(LEVELS);
  });
});
