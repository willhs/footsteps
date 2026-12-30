// Every region and year the time bar can show, walked for the things drawn on and round people: what they wear, what is on their
// feet and what their homes are covered with. The places are one for each region and each thing the choosers go by there
// (climate, tent country, what had arrived). Nothing may be of a material, or named for one, before that had arrived.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';
import { KIND_OF_WAY, UnitKind } from '@/components/footsteps/layers/units';
import dwellings from '@/public/dwellings.json';
import { PEOPLE_YEARS } from './constants';
import { clothTent, describeShelter, parseDwellings, shelterSpec, snowHousesAt, type DwellingCodes, type DwellingFile, type MaterialId } from './dwellings';
import { EVERY_REGION, LATTICE, REGION_OF, type LatticePoint } from './eras.testkit';
import { FOOT, FOOTWEAR, footwearFor } from './footwear';
import { beyondOldWorld, NEEDS, type Need } from './roleFacts';
import { wardrobeFor } from './wardrobe/choose';
import { climateOf } from './wardrobe/regions';
import type { Material, Region } from './wardrobe/types';
import { keptAt } from './waysOfLife';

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

  it('shows no clothes, homes or shoes of anything before it had arrived', () => {
    expect([...early.values()].slice(0, 20)).toEqual([]);
  });
});
