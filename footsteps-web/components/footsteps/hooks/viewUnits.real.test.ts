/** @jest-environment node */
// The same check as viewUnits.test.ts on the shipped data, with ranked spots and the year's habitat. Skipped unless asked:
//   FOOTSTEPS_VIEW_REAL=1 FOOTSTEPS_DATA=/path/to/data/tiles pnpm test viewUnits.real
// Prints how long the view's groups and the whole map's take to build.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { gridDataFrom, yearUnits, type Pixels } from './gridData';
import { sliceUnits } from './unitRegion';
import { createSiteRanker } from '../layers/siteRanking';
import { habitatStep } from '@/lib/habitat';
import type { SettlementCatalog } from '@/lib/settlements';

const run = process.env.FOOTSTEPS_VIEW_REAL === '1' ? describe : describe.skip;
const WEB = path.resolve(__dirname, '../../..');
const DATA = process.env.FOOTSTEPS_DATA ?? '';
const requireSharp = createRequire(require.resolve('next/package.json'));

async function pixels(file: string): Promise<Pixels> {
  const { data, info } = await requireSharp('sharp')(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };
}
const channel = (image: Pixels, c: number) => Uint8Array.from({ length: image.width * image.height }, (_, i) => image.data[i * 4 + c]);

const VIEWS = {
  Rome: { west: 11, south: 40, east: 14, north: 43 },
  Nile: { west: 31, south: 24, east: 34, north: 27 },
};

run('a view against the whole map, shipped data', () => {
  it.each([-1000, -3000, -21000])('%i: the same groups, sooner', async (year) => {
    const modelled = year < -10000;
    const terrain = await pixels(path.join(WEB, 'public/sites/site_terrain.webp'));
    const water = await pixels(path.join(WEB, 'public/water/water_distance.webp'));
    const sites = createSiteRanker({
      terrain: { width: terrain.width, height: terrain.height, depth: channel(terrain, 0), packed: channel(terrain, 1) },
      water: { width: water.width, height: water.height, code: channel(water, 0) },
    }, 4320);
    const catalog: SettlementCatalog = JSON.parse(fs.readFileSync(path.join(WEB, 'public/settlements.json'), 'utf8'));
    const people = await pixels(path.join(DATA, modelled ? 'prehistory' : 'grid', `humans_${year}.webp`));
    const landUse = modelled ? null : await pixels(path.join(DATA, 'grid', `landuse_${year}.png`));
    const habitat = (await pixels(path.join(DATA, 'habitat', `bp_${habitatStep(year)}.webp`))).data;
    const inputs = { year, data: gridDataFrom(year, people, landUse), settlement: { catalog, habitat, sites } };

    for (const [name, region] of Object.entries(VIEWS)) {
      let from = performance.now();
      const view = yearUnits(inputs, region);
      const viewMs = performance.now() - from;
      from = performance.now();
      const whole = yearUnits(inputs);
      const wholeMs = performance.now() - from;
      expect(view.units).toEqual(sliceUnits(whole.units, 4320, region));
      expect(view.cities).toEqual(whole.cities);
      process.stdout.write(`${year} ${name}: view ${view.units.length} groups in ${Math.round(viewMs)} ms, whole map ${whole.units.length} in ${Math.round(wholeMs)} ms\n`);
    }
  }, 600_000);
});
