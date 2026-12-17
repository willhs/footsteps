import { farmerSettledCell, farmerSettledCells } from './farmerIslands';
import { gatedLandUse } from './domesticatesGate';
import { WayOfLife } from './waysOfLife';
import { gridDataFrom } from '@/components/footsteps/hooks/gridData';

const W = 4320;
const H = 2160;

/** A HYDE-sized image with a few people on each [lon, lat] cell and no land use. */
function thinlyPeopled(...spots: [number, number][]) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (const [lon, lat] of spots) data[(Math.floor((90 - lat) * 12) * W + Math.floor((lon + 180) * 12)) * 4 + 1] = 200;
  return { width: W, height: H, data };
}

/** The way of life of the drawn cell nearest a point. */
function wayAt(grid: ReturnType<typeof gridDataFrom>, lon: number, lat: number) {
  const d = (i: number) => Math.hypot(grid.positions[i * 2] - lon, grid.positions[i * 2 + 1] - lat);
  let best = 0;
  for (let i = 1; i < grid.length; i++) if (d(i) < d(best)) best = i;
  expect(d(best)).toBeLessThan(0.2);
  return grid.ways[best];
}

describe('islands first settled by farmers', () => {
  it.each([
    ['Tahiti at first settlement', -149.43, -17.68, 1200],
    ['Marquesas at first settlement', -140.1, -8.86, 1200],
    ['Rapa Nui at first settlement, before the food table has a crop there', -109.35, -27.12, 1200],
    ['Rapa Nui 1400', -109.35, -27.12, 1400],
    ['Marquesas after the epidemics', -140.1, -8.86, 1900],
    ['Rapa Nui after the slave raids', -109.35, -27.12, 1900],
  ])('%s: farmers, with no land use and few people', (_, lon, lat, year) => {
    expect(wayAt(gridDataFrom(year, thinlyPeopled(), null), lon, lat)).toBe(WayOfLife.Farmer);
  });

  it.each([0, 1000, 1200])('Samoa %i CE, spread thin by the region total, is farmed', (year) => {
    const grid = gridDataFrom(year, thinlyPeopled([-171.8, -13.9], [-172.4, -13.6]), null);
    expect(wayAt(grid, -171.8, -13.9)).toBe(WayOfLife.Farmer);
  });

  it('leaves foragers where the first settlers did not farm for certain', () => {
    // New Zealand's South Island (Māori foraged there) and Hispaniola before farming (Archaic foragers).
    const grid = gridDataFrom(1500, thinlyPeopled([170.5, -44]), null);
    expect(wayAt(grid, 170.5, -44)).toBe(WayOfLife.Forager);
    expect(wayAt(gridDataFrom(-3000, thinlyPeopled([-70.5, 19]), null), -70.5, 19)).toBe(WayOfLife.Forager);
  });

  it('counts the settlers\' crops as arrived for the hover card\'s land use too', () => {
    const cell = (lon: number, lat: number) => Math.floor((90 - lat) * 12) * W + Math.floor((lon + 180) * 12);
    expect(farmerSettledCell(cell(-109.35, -27.12), W)).toBe(true);
    expect(farmerSettledCell(cell(170.5, -44), W)).toBe(false);
    expect(gatedLandUse({ crop: 0.1, grazing: 0 }, -109.35, -27.12, 1200).crop).toBe(0.1);
  });

  it('answers for one cell exactly as the whole-world cells do', () => {
    const all = farmerSettledCells(W);
    const flagged = all.reduce((n, v) => n + v, 0);
    let found = 0;
    for (let c = 0; c < all.length; c++) {
      if (all[c]) found++;
      // Every flagged cell, and a sample of the rest.
      if (all[c] || c % 9973 === 0) expect(farmerSettledCell(c, W)).toBe(all[c] === 1);
    }
    expect(found).toBe(flagged);
    expect(flagged).toBeGreaterThan(0);
  });
});
