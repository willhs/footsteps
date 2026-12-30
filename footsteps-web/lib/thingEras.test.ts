// Every region and year the time bar can show, walked for the things drawn on and round people: what they wear, what is on their
// feet, what their homes are covered with, the land worked round them and the metal on and by them. The places are one for each region and each thing the choosers go by there
// (climate, tent country, what had arrived). Nothing may be of a material, or named for one, before that had arrived.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';
import { landPatches } from '@/components/footsteps/layers/fields';
import { KIND_OF_WAY, UnitKind } from '@/components/footsteps/layers/units';
import { Tool } from '@/components/footsteps/overlays/Portrait';
import dwellings from '@/public/dwellings.json';
import { avatarSpec } from './avatarSpec';
import { portraitLooks } from './avatar';
import { PEOPLE_YEARS } from './constants';
import { clothTent, describeShelter, parseDwellings, shelterSpec, snowHousesAt, type DwellingCodes, type DwellingFile, type MaterialId } from './dwellings';
import { CELLS_ACROSS, EVERY_REGION, LATTICE, REGION_OF, type LatticePoint } from './eras.testkit';
import { farmerSettledCell } from './farmerIslands';
import { cropsAround, type FoodData } from './food';
import { FOOT, FOOTWEAR, footwearFor } from './footwear';
import { beyondOldWorld, NEEDS, type Need } from './roleFacts';
import { wardrobeFor } from './wardrobe/choose';
import { climateOf } from './wardrobe/regions';
import type { Material, Region } from './wardrobe/types';
import { arrivedAt, herdsAround, keptAt, waysIn } from './waysOfLife';

// What each material, and each word for one, implies. Said again here on purpose, not read from roleFacts.ts: a material dropped
// from its list, or a chooser that no longer asks, must fail this walk.
const MATERIAL_NEEDS: Partial<Record<Material | MaterialId, Need>> = { wool: 'wool', felt: 'wool', linen: 'old-world', hair: 'goat-hair' };
const WORD_NEEDS: [RegExp, Need][] = [
  [/wool|camelid|alpaca/i, 'wool'],
  [/\bfelt\b/i, 'wool'],
  [/linen|flax|hemp/i, 'old-world'],
  [/goat-hair/i, 'goat-hair'],
];
/** Stitched shoes with a separate sole, where the climate is warm (in the cold the app draws them in Eurasia alone). */
const SHOE_NEED: Need = 'old-world';
/** First dates the app already had for the whole world (lib/footwear.ts, lib/dwellings.ts `SNOW_HOUSES`), said again here. */
const FOOTWEAR_FIRST = { [FOOT.wraps]: -38_050, [FOOT.sandals]: -8550, [FOOT.shoes]: 1 } as Record<number, number>;
const SNOW_HOUSE_FIRST = -500;
/** The app's chosen date for metal (lib/avatar.ts `METAL_AFTER`), said again here, and the colours it draws metal in. */
const METAL_FIRST = -2499;
const METAL_COLOURS = /#b5862e|#c9a14a|#9a6a3a|#a87b3c/i;
const PORTRAIT_ROLES = ['hunter', 'fisher', 'gatherer', 'toolmaker', 'fire-keeper', 'farmer', 'herder', 'potter', 'weaver', 'builder'];

/** A made-up food table: a crop and a herd animal reach each 5° cell in an era that differs from cell to cell, so a field
 * or a pasture drawn from anything not yet there shows. The real table is built from data/ and is not in git. */
const FOOD_ERAS = [-10_000, -8000, -6000, -4000, -2000, 0, 1000, 1500, 1800];
const food: FoodData = {
  version: 1,
  eras: FOOD_ERAS,
  taxa: [
    { id: 'wheat', name: 'wheat', kind: 'crop' },
    { id: 'maize', name: 'maize', kind: 'crop' },
    { id: 'sheep', name: 'sheep', kind: 'animal' },
  ],
  cells: Object.fromEntries(
    Array.from({ length: 36 }, (_, i) => -90 + i * 5).flatMap((lat) =>
      Array.from({ length: 72 }, (_, j) => -180 + j * 5).map((lon) => {
        const n = Math.abs(lat * 7 + lon * 3);
        const at = (k: number): [number, 'low', false] => [(n + k) % FOOD_ERAS.length, 'low', false];
        return [`${lat},${lon}`, { wheat: at(0), maize: at(3), sheep: at(5) }];
      }),
    ),
  ),
  biomes: {},
};
const hasArrived = (id: string, lon: number, lat: number, year: number) => {
  const cell = food.cells[`${Math.floor(lat / 5) * 5},${Math.floor(lon / 5) * 5}`];
  return FOOD_ERAS[cell[id][0]] <= year;
};

const WAYS = ['forager', 'farmer', 'herder', 'town'] as const;
const KINDS = Object.values(KIND_OF_WAY);
/** Evenly over [0, 1): more steps than any row has outfits, twice over, so every outfit and every stand-in is met. */
const ROLLS = Array.from({ length: 24 }, (_, i) => (i + 0.5) / 24);
const AGES = [3, 9, 30];

/** What the anthropology model can lay over a row: it may name any material, anywhere. */
const modelSays = (garment: string, material: string) =>
  ({ fields: { clothing: { source: 'model', value: { garments: [garment], materials: [material], palette: [] } } } }) as unknown as AtlasRecord;
const RECORDS = [null, modelSays('wool cloak', 'wool'), modelSays('felt coat', 'felt'), modelSays('linen tunic', 'linen')];

const table = parseDwellings(dwellings as unknown as DwellingFile);
/** Every mix of house codes a society has, and no society at all. */
const HOUSES: (DwellingCodes | null)[] = [null, ...new Map(table.societies.map((s) => [`${s.plan} ${s.walls} ${s.roof}`, s])).values()];

/** One place for each region and mix of what the choosers go by that a year has. */
function placesIn(year: number): LatticePoint[] {
  const mixes = new Map<string, LatticePoint>();
  for (const p of LATTICE) {
    const kept = keptAt(p.lon, p.lat, year);
    const ever = keptAt(p.lon, p.lat, 1900);
    const at = { lon: p.lon, lat: p.lat, year, kind: UnitKind.Camp };
    const absLat = Math.abs(p.lat);
    const key = [
      REGION_OF.get(p), climateOf(p.lat, year), absLat < 15, absLat >= 40, p.lon > -15 && p.lon < 150, beyondOldWorld(p.lon, p.lat),
      clothTent(at)?.material, snowHousesAt(at), kept.wool, kept.goat, kept.flock, ever.wool, ever.goat,
    ].join();
    if (!mixes.has(key)) mixes.set(key, p);
  }
  return [...mixes.values()];
}

/** The land worked round a group of every way of life the map could class a place as (hooks/useLand.ts hands it these). */
function walkLand(year: number, { cell, lon, lat }: LatticePoint, tooEarly: (what: string, why: string) => void) {
  const way = waysIn(year, CELLS_ACROSS);
  const kinds = new Set([1, 600, 40_000].flatMap((n) => [0, 0.1].flatMap((c) => [0, 0.1].map((g) => KIND_OF_WAY[way(cell, lon, lat, n, c, g)]))));
  const crops = cropsAround(food, lon, lat, year);
  for (const id of crops) {
    drawn.add('a crop');
    if (!hasArrived(id, lon, lat, year)) tooEarly(`a field of ${id}`, 'is not there yet');
  }
  const herds = herdsAround(food, lon, lat, year);
  for (const kind of kinds) {
    const group = { lon, lat, kind, people: 150, crop: 0.1, grazing: 0.1, cellShare: 1 };
    const patches = landPatches(kind === UnitKind.Glow ? [] : [group], kind === UnitKind.Glow ? [group] : [], {
      crops: () => crops,
      herds: () => herds,
    });
    for (const p of patches) {
      if (!('kind' in p)) continue;
      drawn.add(p.kind);
      if ((p.kind === 'field' || p.kind === 'garden') && !(arrivedAt(lon, lat, year).crops || farmerSettledCell(cell, CELLS_ACROSS)))
        tooEarly(`a ${p.kind}`, 'before farming');
      if (p.kind === 'corral' && !arrivedAt(lon, lat, year).herds) tooEarly('a corral', 'before herding');
      // A village's pasture strips follow the food table's herds; a camp's grazed ground is herding itself.
      if (p.kind === 'pasture' && !herds) tooEarly('a pasture', 'before a herd animal');
    }
  }
}

/** The metal on a figure and in a portrait's hand. */
function walkMetal(year: number, { lon, lat }: LatticePoint, since: (what: string, first: number | undefined) => void) {
  for (const role of PORTRAIT_ROLES)
    for (const roll of [0.1, 0.9]) {
      // The drawing as data: its colours are all this reads, so nothing needs rendering.
      const svg = JSON.stringify(Tool({ role, year, r: () => roll }));
      if (METAL_COLOURS.test(svg)) {
        drawn.add('a metal blade');
        since(`the ${role}'s bronze blade`, METAL_FIRST);
      }
    }
  const rec = { fields: { hair_adornment: { source: 'dplace', value: { styles: [], ornaments: ['bronze torc', 'pin'], body_paint: 'none recorded' } } } } as unknown as AtlasRecord;
  for (let id = 1; id <= 6; id++) {
    const person = { id, position: [lon, lat], age: 30, female: id % 2 === 0, role: 'farmer', groupKind: UnitKind.Village } as unknown as Parameters<typeof avatarSpec>[0];
    if (METAL_COLOURS.test(avatarSpec(person, portraitLooks(person, year, lat, rec), { year, rec }).accent)) {
      drawn.add('a metal ornament');
      since('a metal torc or pin', METAL_FIRST);
    }
  }
}

/** The walk of every year, once: the first thing of each sort in each region that came too early. */
const early = new Map<string, string>();
const regions = new Set<Region>();
/** Materials seen drawn at all, so a walk that draws nothing cannot pass. */
const drawn = new Set<string>();

beforeAll(() => {
  for (const year of PEOPLE_YEARS) {
    for (const place of placesIn(year)) {
      const region = REGION_OF.get(place)!;
      const { lon, lat } = place;
      regions.add(region);
      const tooEarly = (what: string, why: string) => {
        const key = `${region} ${why} ${what}`;
        if (!early.has(key)) early.set(key, `${region} (${lon.toFixed(1)}, ${lat.toFixed(1)}) ${year}: ${what} ${why}`);
      };
      const check = (what: string, need: Need | undefined) => {
        if (need && !NEEDS[need].had(lon, lat, year)) tooEarly(what, `needs ${need}`);
      };
      const since = (what: string, first: number | undefined) => {
        if (first !== undefined && year < first) tooEarly(what, `is from ${first}`);
      };
      const words = (text: string) => {
        for (const [re, need] of WORD_NEEDS) if (re.test(text)) check(`"${text}"`, need);
      };
      const material = (what: string, m: Material | MaterialId) => {
        drawn.add(m);
        check(`${m} ${what}`, MATERIAL_NEEDS[m]);
      };

      walkLand(year, place, tooEarly);
      walkMetal(year, place, since);

      for (const way of WAYS)
        for (const female of [true, false])
          for (const age of AGES)
            for (const roll of ROLLS)
              // The model's say is walked for grown people; a child's clothes are cut from the same outfit.
              for (const rec of age === 30 ? RECORDS : [null]) {
                const { outfit } = wardrobeFor({ year, lat, lon, way, female, age, otherHuman: false, roll }, rec);
                material('clothes', outfit.material);
                words(outfit.label);
              }

      for (const kind of KINDS)
        for (const codes of HOUSES) {
          const spec = shelterSpec(codes, { lon, lat, year, kind });
          material('home', spec.material);
          if (spec.material === 'snow') since('a snow house', SNOW_HOUSE_FIRST);
          // The hover words name what is drawn (and what is not: "a hide tent is drawn").
          if (!spec.instead) words(describeShelter(spec, null, table).title);
        }

      for (const kind of KINDS)
        for (const age of AGES)
          for (const roll of ROLLS) {
            const shoe = footwearFor({ year, lat, lon, kind, age, roll });
            since(`${FOOTWEAR[shoe]} at age ${age}`, FOOTWEAR_FIRST[shoe]);
            if (shoe === FOOT.shoes && Math.abs(lat) < 40) check('stitched shoes', SHOE_NEED);
          }
    }
  }
}, 240_000);

describe('the things drawn, every region and year', () => {
  it('walks every region, and draws the materials the rules are about', () => {
    expect([...regions].sort()).toEqual([...EVERY_REGION].sort());
    expect([...drawn]).toEqual(expect.arrayContaining([...Object.keys(MATERIAL_NEEDS), 'hide', 'fibre', 'thatch', 'mud']));
  });

  it('draws the land and the metal the rules are about', () => {
    expect([...drawn]).toEqual(expect.arrayContaining(['a crop', 'field', 'garden', 'pasture', 'corral', 'a metal blade', 'a metal ornament']));
  });

  it('shows no clothes, homes, shoes, fields or metal of anything before it had arrived', () => {
    expect([...early.values()].slice(0, 20)).toEqual([]);
  });
});
