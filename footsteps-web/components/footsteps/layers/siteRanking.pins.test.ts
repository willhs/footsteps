/** @jest-environment node */
// What the ranker chooses today, pinned on the shipped images: several places and years, the whole order of each cell's spots and a
// digest of the block of cells around it. The ranker takes no zoom; what changes with the view is how many spots are asked for
// (`count`), pinned as a prefix of the full order. A change here moves groups on the map: update with `-u` only when that is meant.
import { createHash } from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { CANDIDATES, candidateOffsets, createSiteRanker, type SiteRanker } from './siteRanking';
import type { Pixels } from '../hooks/gridData';
import { seaLevelAt } from '@/lib/climate';
import { ICE, iceEpochAt, iceIds, iceMaskFrom, type IceLayers } from '@/lib/iceSheets';
import { PAST_WATER_SCENARIOS, epochLayersFrom, pastWaterEpochs, type PastWaterLayers } from '@/lib/pastWater';

const PUBLIC = path.resolve(__dirname, '../../../public');
const requireSharp = createRequire(require.resolve('next/package.json'));
const CELLS_ACROSS = 4320; // HYDE 5′ cells
const PER_DEGREE = CELLS_ACROSS / 360;
const BLOCK = 6; // the digest covers the cells up to this many from the place, each way

const PLACES: [string, number, number][] = [
  ['Nile delta coast', 31.0, 31.55],
  ['Dogger Bank', 2.5, 54.8],
  ['Mega-Chad basin', 17.0, 14.5],
  ['Lake Chad shore', 14.2, 13.3],
  ['lower Mesopotamia', 46.2, 31.0],
  ['Ukraine steppe', 33.0, 49.0],
  ['Swiss Alps', 8.0, 46.5],
  ['central Sweden', 15.0, 62.0],
  ['Barents Sea', 40.0, 74.0],
  ['the antimeridian, Chukotka', 179.99, 66.0],
  ['Texcoco basin', -99.0, 19.5],
  ['wholly under ice, Arctic Canada', -95.375, 79.958], // shares that differ in their last bit must still tie
];
const YEARS = [1900, -5000, -10000, -21000];

async function pixels(file: string): Promise<Pixels> {
  const sharp = requireSharp('sharp');
  const { data, info } = await sharp(path.join(PUBLIC, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };
}
const channel = (p: Pixels, c: number) => {
  const out = new Uint8Array(p.width * p.height);
  for (let i = 0; i < out.length; i++) out[i] = p.data[i * 4 + c];
  return out;
};

let ranker: SiteRanker;
beforeAll(async () => {
  const terrain = await pixels('sites/site_terrain.webp');
  const water = await pixels('water/water_distance.webp');
  const pastWater: PastWaterLayers = { epochs: [] };
  for (const e of PAST_WATER_SCENARIOS.flatMap((s) => s.epochs)) {
    const read = (file?: string) => (file ? pixels(`pastwater/${file}`) : Promise.resolve(null));
    pastWater.epochs.push(epochLayersFrom(e, (await read(e.mask.file))!, await read(e.distance?.file), await read(e.shore?.file)));
  }
  const ice: IceLayers = { patches: ICE.epochs.flatMap((e) => e.patches), masks: new Map() };
  for (const year of YEARS) {
    for (const p of iceEpochAt(year)?.patches ?? []) ice.masks.set(p.id, iceMaskFrom(p, await pixels(`ice/${p.file}`)));
  }
  ranker = createSiteRanker(
    {
      terrain: { width: terrain.width, height: terrain.height, depth: channel(terrain, 0), packed: channel(terrain, 1) },
      water: { width: water.width, height: water.height, code: channel(water, 0) },
      pastWater,
      ice,
    },
    CELLS_ACROSS,
  );
}, 120_000);

const cellAt = (lon: number, lat: number) =>
  Math.floor((90 - lat) * PER_DEGREE) * CELLS_ACROSS + (Math.floor((lon + 180) * PER_DEGREE) % CELLS_ACROSS);
const epochsAt = (year: number) => [...pastWaterEpochs(year), ...iceIds(year)];

/** A cell's choice as text: how many spots groups may use, why none (`cause`), and the candidates best first. */
function choice(cell: number, year: number, count = CANDIDATES): string {
  const spots = ranker.spotsFor(cell, seaLevelAt(year), count, epochsAt(year));
  const { x, y } = candidateOffsets(cell);
  const order = Array.from({ length: count }, (_, s) => x.findIndex((v, k) => v === spots.x[s] && y[k] === spots.y[s]));
  return `dry ${spots.dry} cause ${spots.cause} | ${order.join(' ')}`;
}

describe.each(PLACES)('%s', (_, lon, lat) => {
  test.each(YEARS)('in %i', (year) => {
    const centre = cellAt(lon, lat);
    const block = createHash('sha256');
    for (let j = -BLOCK; j <= BLOCK; j++) {
      for (let i = -BLOCK; i <= BLOCK; i++) {
        const col = ((centre % CELLS_ACROSS) + i + CELLS_ACROSS) % CELLS_ACROSS;
        const cell = (Math.floor(centre / CELLS_ACROSS) + j) * CELLS_ACROSS + col;
        block.update(`${choice(cell, year)};`);
      }
    }
    const all = choice(centre, year);
    expect({ cell: all, block: block.digest('hex').slice(0, 16) }).toMatchSnapshot();
    // fewer groups take the same spots, from the top
    expect(all.startsWith(choice(centre, year, 3))).toBe(true);
  });
});
