// Whole small worlds run through the map's corrections, exported for the Python port (footstep-generator/world_corrections.py).
//
// lib/worldCorrections.test.ts exports the tables and answers at single points; this file runs gridDataFrom on a synthetic
// whole-world image per year and writes what the map draws in every drawn cell: its people after every step and its way of
// life, with the step order (correctWorld.ts CORRECTION_STEPS) and classifyCell's thresholds and first cities.
// footstep-generator/tests/test_world_corrections.py rebuilds the same images, runs the port's steps and asserts the same
// order, people and ways cell for cell, so a step ported out of order, or a classification rule that drifts, fails CI.
//
// worldCorrectionsCheck.json is not in world_corrections.tables_digest(): the anthropology atlas's counts depend on none of it
// (it counts settled people with settled_min_cell, which is in worldCorrections.json), so a change here never stales the atlas.
//
// To refresh it, with the TS tables:
//     UPDATE_WORLD_CORRECTIONS=1 pnpm jest lib/worldCorrectionsCheck.test.ts
import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import { gridDataFrom, type Pixels } from '@/components/footsteps/hooks/gridData';
import { CORRECTION_STEPS } from '@/components/footsteps/hooks/correctWorld';
import type { TerrainSea } from '@/components/footsteps/hooks/landSubcells';
import { HYDE_YEARS } from './constants';
import { peopleToLevel } from './peopleLevels';
import { FIRST_CITIES, FIRST_CITIES_ELSEWHERE } from './firstCities';
import {
  arrivedAt,
  classifyCell,
  FARMER_CROP_SHARE,
  HERDER_GRAZING_SHARE,
  LIGHT_CROP_SHARE,
  LIGHT_GRAZING_SHARE,
  PASTORAL_MAX_CELL,
  SETTLED_MIN_CELL,
  URBAN_MIN_CELL,
} from './waysOfLife';

const FILE = path.join(__dirname, 'worldCorrectionsCheck.json');

const HYDE_WIDTH = 4320; // 5′
const MODEL_WIDTH = 720; // 0.5°, the forager model's grid
const TERRAIN_SCALE = 2; // site_terrain.webp: 2 × 2 pixels per 5′ cell
const SEA_SHARE_FULL = 15; // site_terrain.webp packed bits 4-7: all sea today
const DEEP = 255; // metres below today's sea: wet at every sea level

/** A populated cell of a synthetic world: where, how many, and HYDE land use as shares of the cell. */
type Spot = readonly [label: string, lon: number, lat: number, people: number, crop?: number, grazing?: number];
type World = { year: number; width: number; spots: readonly Spot[]; seaSubCells?: readonly (readonly [lon: number, lat: number])[] };

// Each year sits on a step: continental shares on both sides of the 600 line, abandonments and first settlement, missing islands,
// regional totals, cities, farmer islands, and the modelled deep past where nothing is domesticated.
const WORLDS: readonly World[] = [
  {
    // The glacial maximum: Britain and the north European plain empty, people thinning toward them.
    year: -20000,
    width: MODEL_WIDTH,
    spots: [
      ['Britain, left empty', -1.5, 52, 3000],
      ['Brittany, just outside', -3.3, 48.3, 3000],
      ['Belgium, between the two regions', 4.3, 50.8, 3000],
      ['Bordeaux, well south', -0.6, 44.8, 3000],
    ],
  },
  {
    year: -12000,
    width: MODEL_WIDTH,
    spots: [
      ['Lake Chad', 14, 13, 20000],
      ['Mississippi', -90, 35, 5000],
      ['Britain, recolonised', -1.5, 52, 3000],
      ['Canaries, before their settlers', -15.5, 28.5, 400],
      ['Tahiti, a farmer island with no settlement box', -149.43, -17.68, 300],
      ['central Australia', 133.9, -23.7, 1000],
      ['the remote Pacific, in no continent box', -130, -25, 200],
    ],
    // Half the Britain block's 5′ sub-cells are sea at every level: its people go to the other half.
    seaSubCells: [[-1.5 - 0.2, 52], [-1.5 - 0.12, 52], [-1.5 - 0.04, 52]],
  },
  {
    // HYDE's first year: shares, and nothing domesticated anywhere yet.
    year: -10000,
    width: HYDE_WIDTH,
    spots: [
      ['Lake Chad', 14, 13, 2000],
      ['Jericho, before any crop', 35.44, 31.87, 606],
      ['Jericho, a crowded neighbour', 35.6, 31.87, 5000, 0.03],
      ['Oaxaca', -96.7, 17.1, 3000],
      ['Paris', 2.35, 48.85, 1000],
    ],
  },
  {
    // The Americas ×0.6 with most of the world's people in them: the renormalisation lifts everyone by ~1.3.
    year: -8000,
    width: HYDE_WIDTH,
    spots: [
      ['Oaxaca', -96.7, 17.1, 20000, 0.01],
      ['Mississippi', -90, 35, 10000],
      ['Jericho, under 600 before the renormalisation', 35.44, 31.87, 560],
      ['Jericho, a light crop share', 35.6, 31.87, 120, 0.008],
      ['Lake Chad', 14, 13, 500],
    ],
  },
  {
    year: -6000,
    width: HYDE_WIDTH,
    spots: [
      ['Paris, before any crop', 2.35, 48.85, 1000, 0.03, 0.2],
      ['Java', 110, -7.5, 700],
      ['Jericho, a light crop share', 35.44, 31.87, 800, 0.01],
      ['Jericho, over 600 before the renormalisation', 35.6, 31.87, 750],
    ],
  },
  {
    year: -4000,
    width: HYDE_WIDTH,
    spots: [
      ['Paris, crops arrived', 2.35, 48.85, 1000, 0.03, 0.2],
      ['Paris, a thin neighbour', 2.6, 48.85, 40],
      ['Mesopotamia, before its towns', 44, 32, 50000, 0.3],
      ['Lake Chad', 14, 13, 3000],
    ],
  },
  {
    year: -3000,
    width: HYDE_WIDTH,
    spots: [
      ['Mongolian steppe, herders', 105, 47, 50, 0, 0.3],
      ['Mongolian steppe, crowded grazing', 105.3, 47, 300, 0, 0.3],
      ['Mongolian steppe, light grazing', 105.6, 47, 30, 0, 0.03],
      ['Mesopotamia, towns begun', 44, 32, 50000, 0.3],
      ['central Mexico, crowded before its towns', -99, 19.4, 50000, 0.3],
      ['Canaries, before their settlers', -15.5, 28.5, 400],
    ],
  },
  {
    year: 800,
    width: HYDE_WIDTH,
    spots: [
      ['Iceland, before the Norse', -19, 64.9, 300, 0, 0.3],
      ['Faroes, farmer island with grazing', -7, 62, 50, 0, 0.3],
      ['Faroes, farmer island, thin', -6.9, 62.1, 10],
      ['Kinshasa', 15.3, -4.3, 2000, 0.05],
      ['Kinshasa, a neighbour', 15.5, -4.3, 3000],
      ['Sydney, region weight rising', 151.2, -33.9, 500, 0, 0.2],
    ],
  },
  {
    year: 1200,
    width: HYDE_WIDTH,
    spots: [
      ['Samoa, farmer island and region total', -171.8, -13.9, 500],
      ['Samoa, a second cell', -172.4, -13.6, 900],
      ['South Island, before its settlers', 170.5, -44, 200],
      ['Hawaii, first settled this year', -155.5, 19.7, 400],
      ['Cahokia, a city', -90.06, 38.66, 50000, 0.2],
      ['Teotihuacan valley, a city', -99, 19.4, 50000, 0.3],
      ['Kinshasa', 15.3, -4.3, 2000],
    ],
  },
  {
    year: 1500,
    width: HYDE_WIDTH,
    spots: [
      ['Sydney', 151.2, -33.9, 1000],
      ['Darwin', 130.8, -12.5, 1000, 0, 0.2],
      ['New Guinea, outside the Australia box', 147.2, -9.4, 1000, 0.05],
      ['Kinshasa, region weight back to 0', 15.3, -4.3, 2000],
      ['Mauritanian Adrar, herd animals only', -12.5, 22.5, 100, 0.05, 0.3],
    ],
  },
  {
    year: 1700,
    width: HYDE_WIDTH,
    spots: [
      ['Sydney', 151.2, -33.9, 1000, 0.05],
      ['Darwin', 130.8, -12.5, 700],
      ['west Siberia', 75, 60, 200, 0, 0.3],
      ['Paris, a city', 2.35, 48.85, 300000, 0.4],
      ['Mongolian steppe, herders', 105, 47, 50, 0, 0.3],
    ],
  },
  {
    year: 1900,
    width: HYDE_WIDTH,
    spots: [
      ['Moscow, a city', 37.6, 55.75, 100000, 0.3],
      ['Bergen', 5.3, 60.4, 900, 0.01, 0.05],
      ['Hawaii, herds arrived', -155.5, 19.7, 100, 0, 0.3],
      ['Auckland', 174.8, -36.85, 800, 0.03],
    ],
  },
];

const cellOf = (lon: number, lat: number, width: number) => {
  const deg = 360 / width;
  return Math.floor((90 - lat) / deg) * width + Math.floor((lon + 180) / deg);
};
const shareByte = (share = 0) => Math.round(share * 255);

/** The world's population and land-use images, and the input cells as Python rebuilds them: [cell, level, crop byte, grazing byte]. */
function images({ width, spots }: World) {
  const height = width / 2;
  const people = new Uint8ClampedArray(width * height * 4);
  const land = new Uint8ClampedArray(width * height * 4);
  const cells = spots.map(([label, lon, lat, n, crop, grazing]) => {
    const cell = cellOf(lon, lat, width);
    const level = peopleToLevel(n);
    if (people[cell * 4 + 3]) throw new Error(`${label}: cell ${cell} is used twice`);
    people.set([level >> 8, level & 255, 0, 255], cell * 4);
    land.set([shareByte(crop), shareByte(grazing), 0, 255], cell * 4);
    return [cell, level, shareByte(crop), shareByte(grazing)] as const;
  });
  const pixels: Pixels = { width, height, data: people };
  const landUse: Pixels | null = width === HYDE_WIDTH ? { width, height, data: land } : null; // no land use before HYDE
  return { pixels, landUse, cells: [...cells].sort((a, b) => a[0] - b[0]) };
}

/** Site terrain for a modelled year: all land, except the listed 5′ sub-cells, which are deep sea. */
function terrain(seaSubCells: World['seaSubCells'] = []): TerrainSea {
  const width = HYDE_WIDTH * TERRAIN_SCALE;
  const height = width / 2;
  const depth = new Uint8Array(width * height);
  const packed = new Uint8Array(width * height);
  for (const [lon, lat] of seaSubCells) {
    const cell = cellOf(lon, lat, HYDE_WIDTH);
    const [row, col] = [Math.floor(cell / HYDE_WIDTH), cell % HYDE_WIDTH];
    for (let dy = 0; dy < TERRAIN_SCALE; dy++)
      for (let dx = 0; dx < TERRAIN_SCALE; dx++) {
        const i = (row * TERRAIN_SCALE + dy) * width + col * TERRAIN_SCALE + dx;
        depth[i] = DEEP;
        packed[i] = SEA_SHARE_FULL << 4;
      }
  }
  return { width, height, depth, packed };
}

/** What the map draws for one world: every drawn 5′ cell with its people and way of life (a modelled block's are its land
 * sub-cells), and the inputs as Python rebuilds them. */
function drawn(world: World) {
  const { pixels, landUse, cells } = images(world);
  const modelled = world.width === MODEL_WIDTH;
  const grid = gridDataFrom(world.year, pixels, landUse, modelled ? terrain(world.seaSubCells) : null);
  return {
    year: world.year,
    width: world.width,
    labels: Object.fromEntries(world.spots.map(([label, lon, lat]) => [cellOf(lon, lat, world.width), label])),
    cells,
    // 5′ cells wholly sea at every level (the modelled years' terrain); every other 5′ cell is land
    sea_sub_cells: (world.seaSubCells ?? []).map(([lon, lat]) => cellOf(lon, lat, HYDE_WIDTH)).sort((a, b) => a - b),
    // [cell on HYDE's 5′ grid, people as drawn (float32), way of life]
    drawn: Array.from({ length: grid.length }, (_, i) => [grid.cellIds[i], grid.people[i], grid.ways[i]]),
    total: grid.total,
  };
}

// classifyCell on every mix of inputs just under, at and over each of its limits, as one digit per mix (nested in this order).
const around = (...limits: number[]) => [0, ...limits.flatMap((x) => [x * 0.999, x, x * 1.001])];
const SWEEP = {
  people: around(PASTORAL_MAX_CELL, SETTLED_MIN_CELL, URBAN_MIN_CELL),
  crop: around(LIGHT_CROP_SHARE, FARMER_CROP_SHARE),
  grazing: around(LIGHT_GRAZING_SHARE, HERDER_GRAZING_SHARE),
};
function sweep() {
  const yesNo = [false, true];
  let ways = '';
  for (const people of SWEEP.people)
    for (const crop of SWEEP.crop)
      for (const grazing of SWEEP.grazing)
        for (const farm of yesNo) for (const herd of yesNo) for (const city of yesNo) for (const settled of yesNo)
          ways += classifyCell(people, crop, grazing, farm, herd, city, settled);
  return { ...SWEEP, ways };
}

/** What had arrived (1 crops, 2 herds, 3 both) in every 1° cell, rows from the north, in each of these years: a hash of the bytes. */
const ARRIVAL_YEARS = [-20000, -10001, ...HYDE_YEARS, 1950];
function arrivalsHash() {
  const hash = createHash('sha256');
  for (const year of ARRIVAL_YEARS) {
    const world = new Uint8Array(180 * 360);
    for (let i = 0; i < world.length; i++) {
      const { crops, herds } = arrivedAt(-180 + (i % 360) + 0.5, 90 - Math.floor(i / 360) - 0.5, year);
      world[i] = (crops ? 1 : 0) | (herds ? 2 : 0);
    }
    hash.update(world);
  }
  return hash.digest('hex');
}

function exported() {
  return {
    note: 'Generated by footsteps-web/lib/worldCorrectionsCheck.test.ts from the TS pipeline; read by footstep-generator/world_corrections.py and its tests. Do not edit by hand.',
    // The steps in the order the map runs them (correctWorld.ts CORRECTION_STEPS)
    steps: CORRECTION_STEPS.map((step) => step.name),
    classification: {
      // classifyCell (waysOfLife.ts)
      urban_min_cell: URBAN_MIN_CELL,
      settled_min_cell: SETTLED_MIN_CELL,
      pastoral_max_cell: PASTORAL_MAX_CELL,
      farmer_crop_share: FARMER_CROP_SHARE,
      herder_grazing_share: HERDER_GRAZING_SHARE,
      light_crop_share: LIGHT_CROP_SHARE,
      light_grazing_share: LIGHT_GRAZING_SHARE,
      // citiesBy (firstCities.ts): boxes are [west, east, south, north], edges included; the first holding a point decides
      first_cities: FIRST_CITIES.map(({ name, box, year }) => ({ name, box, year })),
      first_cities_elsewhere: FIRST_CITIES_ELSEWHERE,
    },
    sweep: sweep(),
    arrivals: { years: ARRIVAL_YEARS, sha256: arrivalsHash() },
    worlds: WORLDS.map(drawn),
  };
}

test('worldCorrectionsCheck.json is what the TS pipeline draws (UPDATE_WORLD_CORRECTIONS=1 to refresh)', () => {
  const text = `${JSON.stringify(exported(), null, 1)}\n`;
  if (process.env.UPDATE_WORLD_CORRECTIONS) fs.writeFileSync(FILE, text);
  expect(fs.readFileSync(FILE, 'utf8')).toBe(text);
});
