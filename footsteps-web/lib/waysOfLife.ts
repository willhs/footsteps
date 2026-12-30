// How people lived, and what had arrived: the one place that decides a populated cell's way of life, what each way is called and
// looks like, and whether a crop or a domestic animal had reached a place by a year. The map's marks, the far-out firelight, the
// legend, the hover card, its picture, the fields and the herds all ask here, so they cannot disagree. No other file may read
// land-use shares as farming or herding, or compare a year with an arrival.
//
// A class is a display reading of HYDE land use, not evidence of what any one
// group did. Land use is HYDE's, per 5′ cell (~10 km), encoded by
// footstep-generator/grid_image.py (docs/ops/grid-images.md): crop and grazing
// are shares of the cell, 0–1.
//
// Python port: footstep-generator/world_corrections.py, compared cell by cell (lib/worldCorrectionsCheck.test.ts). The person cards'
// atlas sums up a whole 5° cell by a rule of its own (deploy/budgie/api/atlas_measured.py way_of_life); a test pins how far that may differ.
import gate from './domesticatesGate.json';
import herdAnimals from './herdAnimals.json';
import livestock from './livestockGate.json';
import { farmerSettledCell, farmerSettledCells } from './farmerIslands';
import { citiesBy } from './firstCities';
import { MIN_WORLD_WIDTH } from './firstSettlement';
import type { FoodData, FoodItem } from './food';
import { fiveDegreeKey } from './geo';

export const WayOfLife = { Forager: 0, Farmer: 1, Herder: 2, Urban: 3 } as const;
export type WayOfLifeValue = (typeof WayOfLife)[keyof typeof WayOfLife];

/** Cropland share of a cell at which its people count as farmers (~1.7 km² of ~85). */
export const FARMER_CROP_SHARE = 0.02;
/** Grazing share at which people on uncropped land count as herders. */
export const HERDER_GRAZING_SHARE = 0.1;
/** Above this many people in one ~10 km cell nobody lives by foraging alone
 * (~7 per km²; foragers sit well under 1): such a cell is settled, so Farmer,
 * even where HYDE records little cropland. */
export const SETTLED_MIN_CELL = 600;
/** A cell this full is a town or city: drawn as one glow, not as groups. */
export const URBAN_MIN_CELL = 40_000;

/** Above this many people in one ~10 km cell (~1.8 per km²) a herding cell is mixed farming, not pastoralists: herders live
 * at well under 2 per km² (Mongolia ~1, East African pastoralists 1-2). On the served images the steppe's grazing cells hold a
 * median of 13 (Mongolia) to 44 (Sahel) people, Germany's and France's at 1000 CE 350-400 (research 0015). */
export const PASTORAL_MAX_CELL = 150;
/** Grazing share from which a lightly used cell counts as herding rather than foraging. */
export const LIGHT_GRAZING_SHARE = 0.02;
/** Cropland share from which a lightly used cell counts as farming rather than foraging (~0.4 km² of ~85). */
export const LIGHT_CROP_SHARE = 0.005;

/** Class a populated cell. Order matters: a city is a city whatever grows round
 * it, crops outrank pasture (HYDE grazes the farmland too), and a dense cell
 * with no herding is settled rather than foraging. `crop` and `grazing` are
 * shares of the cell, 0–1.
 *
 * `canFarm` / `canHerd`: whether any crop / herd animal had reached the place by
 * then (`arrivedAt`). HYDE allocates land use from population by
 * per-capita rules, so it puts cropland and pasture where nothing domesticated had
 * arrived (cropland in the Americas at 10,000 BCE); there its land use is not read
 * as farming or herding, and a dense cell stays foragers (the Calusa, the Northwest
 * Coast, Jōmon villages were dense foragers).
 *
 * `canCity`: whether towns had begun in the region by then (lib/firstCities.ts).
 *
 * Grazing is herding only where people are as sparse as pastoralists; a crowded
 * grazing cell where crops are known is mixed farming (medieval Germany's pastures
 * read as herder camps before). A little land use is still farming or herding:
 * foragers are drawn only where HYDE records none worth the name.
 *
 * `farmerSettled`: an island whose first settlers brought farming (lib/farmerIslands.ts): crops count as arrived, and
 * whoever would be a forager is a farmer. */
export function classifyCell(people: number, crop: number, grazing: number, canFarm = true, canHerd = true, canCity = true, farmerSettled = false): WayOfLifeValue {
  const crops = canFarm || farmerSettled;
  // A town needs farmed food: HYDE crowds 40,000 into a cell on the Levant coast at 10,000 BCE, before any crop. And towns had
  // to have begun in the region (lib/firstCities.ts): before that a crowded cell is a dense farming village.
  if (people >= URBAN_MIN_CELL && crops && canCity) return WayOfLife.Urban;
  const c = crops ? crop : 0;
  const g = canHerd ? grazing : 0;
  const herdOrMixed = crops && people >= PASTORAL_MAX_CELL ? WayOfLife.Farmer : WayOfLife.Herder;
  if (c >= FARMER_CROP_SHARE) return WayOfLife.Farmer;
  if (g >= HERDER_GRAZING_SHARE) return herdOrMixed;
  if (people >= SETTLED_MIN_CELL) return crops ? WayOfLife.Farmer : g > 0 ? WayOfLife.Herder : WayOfLife.Forager;
  if (g >= LIGHT_GRAZING_SHARE) return herdOrMixed;
  if (farmerSettled || c >= LIGHT_CROP_SHARE) return WayOfLife.Farmer;
  return WayOfLife.Forager;
}

type Look = {
  /** One word for it: the key of the wardrobe's and the routine's tables, and of its icon. */
  word: 'forager' | 'farmer' | 'herder' | 'town';
  /** What the legend and the details panel call these people. */
  name: string;
  /** How the group is drawn at street level. */
  mark: string;
  rgb: readonly [number, number, number];
};

export type WayWord = Look['word'];

/** One warm firelight family on purpose: way of life is told mostly by the kind of
 * mark (band, village, camp, city glow) and the details panel, not loud hues.
 * unitMorphVertex.ts reads a mark's kind from its colour, so the palette must
 * keep: Urban red < 0.5 (city), Forager and Herder green < 0.8 (they roam),
 * Farmer green ≥ 0.8 (settled). waysOfLife.test.ts pins this. */
export const LOOKS: Record<WayOfLifeValue, Look> = {
  [WayOfLife.Forager]: { word: 'forager', name: 'Foragers', mark: 'band', rgb: [255, 190, 110] },
  [WayOfLife.Farmer]: { word: 'farmer', name: 'Farmers', mark: 'village', rgb: [255, 225, 160] },
  [WayOfLife.Herder]: { word: 'herder', name: 'Herders', mark: 'camp', rgb: [255, 176, 120] },
  [WayOfLife.Urban]: { word: 'town', name: 'Towns and cities', mark: 'glow', rgb: [60, 230, 255] },
};

export const cssRgb = (way: WayOfLifeValue) => `rgb(${LOOKS[way].rgb.join(',')})`;

// --- what had arrived --------------------------------------------------------------------------------------------------------------
//
// Two tables, both from the food model's dated claims (footstep-generator/food, research 0008), for two questions:
// - Had ANY crop / herd animal arrived? domesticatesGate.json, per 1° cell (food/gate.py). It decides ways of life.
// - WHICH ones had? The food table the app loads (/food/food.json), per 5° cell, sampled more coarsely. It names foods, crops in the
//   fields and animals in the herds. At a claim's edge it can have none where the 1° table has one: some early herders' camps are
//   drawn with no animals (docs/research/architecture-review-2026-12/ways-of-life-comparison.md).

type Gate = { version: number; eras: number[]; crop: string[]; herd: string[] };
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghij';
const NEVER = 255;

function decode(rows: string[]): Uint8Array {
  const out = new Uint8Array(360 * 180).fill(NEVER);
  rows.forEach((row, r) => {
    let c = 0;
    let n = '';
    for (const ch of row) {
      if (ch >= '0' && ch <= '9') { n += ch; continue; }
      const count = Number(n);
      n = '';
      const era = ch === '.' ? NEVER : LETTERS.indexOf(ch);
      out.fill(era, r * 360 + c, r * 360 + c + count);
      c += count;
    }
  });
  return out;
}

let decoded: { crop: Uint8Array; herd: Uint8Array } | null = null;
const tables = () => (decoded ??= { crop: decode((gate as Gate).crop), herd: decode((gate as Gate).herd) });

/** Index of the last era that had begun by a year, or -1 before the first: nothing is domesticated in the modelled deep past. */
function eraIndex(eras: readonly number[], year: number): number {
  let i = -1;
  while (i + 1 < eras.length && eras[i + 1] <= year) i++;
  return i;
}

const CROPS = 1;
const HERDS = 2;

/** `CROPS | HERDS` for the 1° cell holding a point, by an era. A number, not an object: `waysIn` asks once per populated cell. */
function gateBits(lon: number, lat: number, era: number): number {
  if (era < 0) return 0;
  const t = tables();
  const i = cellIndex(lon, lat);
  return (t.crop[i] <= era ? CROPS : 0) | (t.herd[i] <= era ? HERDS : 0);
}

/** The 1° cell holding a point, as the gates' grids are laid out. */
function cellIndex(lon: number, lat: number): number {
  const col = Math.min(359, Math.max(0, Math.floor(lon + 180)));
  const row = Math.min(179, Math.max(0, Math.floor(90 - lat)));
  return row * 360 + col;
}

/** Whether any crop / any herd animal had reached the 1° cell holding a point by a year. */
export function arrivedAt(lon: number, lat: number, year: number): { crops: boolean; herds: boolean } {
  const bits = gateBits(lon, lat, eraIndex((gate as Gate).eras, year));
  return { crops: (bits & CROPS) !== 0, herds: (bits & HERDS) !== 0 };
}

/** `livestockGate.json` (footstep-generator/food/gate.py `LIVESTOCK`): the same kind of grid for narrower questions. */
type Livestock = { eras: number[]; flock: string[]; goat: string[]; milk: string[]; mount: string[] };
let decodedLivestock: Record<'flock' | 'goat' | 'milk' | 'mount', Uint8Array> | null = null;

/** Whether an animal for a shepherd's flock, a goat, one people milk, and one people ride or harness had reached the 1° cell
 * holding a point by a year. Narrower than `arrivedAt`'s herds: llamas are a herd, but give none of the four. */
export function keptAt(lon: number, lat: number, year: number): { flock: boolean; goat: boolean; milk: boolean; mount: boolean } {
  const { eras, flock, goat, milk, mount } = livestock as Livestock;
  const t = (decodedLivestock ??= { flock: decode(flock), goat: decode(goat), milk: decode(milk), mount: decode(mount) });
  const era = eraIndex(eras, year);
  const i = cellIndex(lon, lat);
  return { flock: era >= 0 && t.flock[i] <= era, goat: era >= 0 && t.goat[i] <= era, milk: era >= 0 && t.milk[i] <= era, mount: era >= 0 && t.mount[i] <= era };
}

/** The way of life of each populated cell of a whole-world grid `width` cells wide in a year: `cell` its id, `lon`/`lat` its centre,
 * `crop`/`grazing` HYDE's shares (0 with no land use). Before HYDE's first year everyone forages. */
export function waysIn(year: number, width: number): (cell: number, lon: number, lat: number, people: number, crop: number, grazing: number) => WayOfLifeValue {
  const era = eraIndex((gate as Gate).eras, year);
  if (era < 0) return () => WayOfLife.Forager;
  const settled = width >= MIN_WORLD_WIDTH ? farmerSettledCells(width) : null;
  return (cell, lon, lat, people, crop, grazing) => {
    const can = gateBits(lon, lat, era);
    // Checked only for cells full enough to be a town.
    const canCity = people < URBAN_MIN_CELL || citiesBy(lon, lat, year);
    return classifyCell(people, crop, grazing, (can & CROPS) !== 0, (can & HERDS) !== 0, canCity, settled?.[cell] === 1);
  };
}

/** HYDE's 5′ grid, as the map draws every year. */
const CELLS_ACROSS = 4320;
const CELL_DEG = 360 / CELLS_ACROSS;

/** HYDE's land use at a point, as the map reads it for the 5′ cell holding it: cropland where no crop had arrived, or grazing where no
 * herd animal had, is none. Crops count as arrived wherever the first settlers brought them (lib/farmerIslands.ts). */
export function gatedLandUse<T extends { crop: number; grazing: number }>(use: T, lon: number, lat: number, year: number): T {
  const row = Math.min(CELLS_ACROSS / 2 - 1, Math.max(0, Math.floor((90 - lat) / CELL_DEG)));
  const col = Math.min(CELLS_ACROSS - 1, Math.max(0, Math.floor((lon + 180) / CELL_DEG)));
  // The cell's centre as the map holds it (float32), so both read the same 1° cell.
  const { crops, herds } = arrivedAt(Math.fround(-180 + (col + 0.5) * CELL_DEG), Math.fround(90 - (row + 0.5) * CELL_DEG), year);
  const canFarm = crops || farmerSettledCell(row * CELLS_ACROSS + col, CELLS_ACROSS);
  if (canFarm && herds) return use;
  return { ...use, crop: canFarm ? use.crop : 0, grazing: herds ? use.grazing : 0 };
}

/** A crop or animal that had reached a place: `since` is the index of the era it came in. */
export type Arrival = { id: string; name: string; kind: 'crop' | 'animal'; since: number } & Pick<FoodItem, 'confidence' | 'checked'>;

/** The crops and domestic animals that had reached a place (its 5° cell) by a year, in the food table's order; none before HYDE. */
export function arrivalsAround(food: FoodData, lon: number, lat: number, year: number): Arrival[] {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) return [];
  const era = eraIndex(food.eras, year);
  const cell = food.cells[fiveDegreeKey(lon, lat)];
  if (era < 0 || !cell) return [];
  return food.taxa.flatMap(({ id, name, kind }) => {
    const [since, confidence, checked] = cell[id] ?? [Infinity, 'low', false];
    return since <= era ? [{ id, name, kind, since, confidence, checked }] : [];
  });
}

/** Ids of the domestic animals that had reached a place by a year. */
export const animalsAround = (food: FoodData, lon: number, lat: number, year: number): string[] =>
  arrivalsAround(food, lon, lat, year).filter((a) => a.kind === 'animal').map((a) => a.id);

const HERD_ANIMALS: ReadonlySet<string> = new Set(herdAnimals);

/** Whether any animal kept in herds on grazing land had reached a place by a year: where none had, a farm has no pasture. */
export const herdsAround = (food: FoodData, lon: number, lat: number, year: number): boolean =>
  animalsAround(food, lon, lat, year).some((id) => HERD_ANIMALS.has(id));
