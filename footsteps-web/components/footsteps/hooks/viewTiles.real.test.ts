/** @jest-environment node */
// Shipped data: a view built from the site and water tiles under it has every group where, and as big as, the whole map built
// from the whole images has them. In a city, a farming region and a herding region. Skipped unless asked:
//   FOOTSTEPS_VIEW_REAL=1 FOOTSTEPS_DATA=/path/to/data/tiles pnpm test viewTiles.real
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { gridDataFrom, yearUnits, type Pixels } from './gridData';
import { sliceUnits, type Region } from './unitRegion';
import { createSiteRanker, type SiteRanker } from '../layers/siteRanking';
import { tiledRaster, tilesUnder, type Raster } from '@/lib/tiledRaster';
import terrainMeta from '../../../public/sites/site_terrain.json';
import waterMeta from '../../../public/water/water_distance.json';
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
const planes = async (file: string, channels: number[]): Promise<Raster> => {
  const image = await pixels(file);
  return {
    width: image.width,
    height: image.height,
    planes: channels.map((c) => Uint8Array.from({ length: image.width * image.height }, (_, i) => image.data[i * 4 + c])),
  };
};

/** The two site images as the app holds them, and the tiles it asked for. */
function images() {
  const asked: string[] = [];
  const store = (folder: string, name: string, meta: { width: number; height: number; tile_degrees: number }, channels: number[]) =>
    tiledRaster({
      width: meta.width,
      height: meta.height,
      channels: channels.length,
      tileDeg: meta.tile_degrees,
      whole: () => planes(path.join(WEB, 'public', folder, `${name}.webp`), channels),
      tile: ({ row, col }) => {
        asked.push(`${name}/${row}_${col}`);
        return planes(path.join(WEB, 'public', folder, name, `${row}_${col}.webp`), channels);
      },
    });
  const terrain = store('sites', 'site_terrain', terrainMeta, [0, 1]);
  const water = store('water', 'water_distance', waterMeta, [0]);
  const ranker = async (region?: Region): Promise<SiteRanker> => {
    const [t, w] = await Promise.all([terrain.cover(region), water.cover(region)]);
    return createSiteRanker({
      terrain: { width: t.width, height: t.height, depth: t.planes[0], packed: t.planes[1] },
      water: { width: w.width, height: w.height, code: w.planes[0] },
    }, 4320);
  };
  return { asked, ranker };
}

const PLACES: { name: string; year: number; region: Region }[] = [
  { name: 'city: Rome', year: -1000, region: { west: 11, south: 40, east: 14, north: 43 } },
  { name: 'farming: Ganges', year: 100, region: { west: 79, south: 25, east: 83, north: 29 } },
  { name: 'herding: Mongolia', year: 1300, region: { west: 101, south: 46, east: 105, north: 49 } },
  { name: 'a tile corner: Alps to Africa', year: -1000, region: { west: -2, south: 28, east: 2, north: 32 } },
  { name: 'the antimeridian: Fiji', year: 1500, region: { west: 176, south: -20, east: 184, north: -15 } },
  { name: 'coast at low sea: Doggerland', year: -10000, region: { west: 0, south: 53, east: 5, north: 57 } },
];

run('a view from the tiles against the whole map from the whole images, shipped data', () => {
  it.each(PLACES)('$name ($year): the same groups', async ({ name, year, region }) => {
    const catalog: SettlementCatalog = JSON.parse(fs.readFileSync(path.join(WEB, 'public/settlements.json'), 'utf8'));
    const people = await pixels(path.join(DATA, 'grid', `humans_${year}.webp`));
    const landUse = await pixels(path.join(DATA, 'grid', `landuse_${year}.png`));
    const habitat = (await pixels(path.join(DATA, 'habitat', `bp_${habitatStep(year)}.webp`))).data;
    const data = gridDataFrom(year, people, landUse);
    const inputs = (sites: SiteRanker) => ({ year, data, settlement: { catalog, habitat, sites } });

    const tiled = images();
    const view = yearUnits(inputs(await tiled.ranker(region)), region);
    expect(tiled.asked).toHaveLength(2 * tilesUnder(region, terrainMeta.tile_degrees).length); // tiles alone, not the whole images
    const whole = yearUnits(inputs(await images().ranker()));
    expect(view.units.length).toBeGreaterThan(0);
    expect(view.units).toEqual(sliceUnits(whole.units, 4320, region));
    expect(view.cities).toEqual(whole.cities);
    process.stdout.write(`${name} ${year}: ${view.units.length} groups the same, from ${tiled.asked.join(' ')}\n`);
  }, 600_000);
});
