import { atlasPieces } from './wardrobe/atlas';
import { rowFor, wardrobeFor, type WardrobeQuery } from './wardrobe/choose';
import { FIGURES, PAINT, type Figure } from './wardrobe/figures';
import { pieceFiles } from './wardrobe/pieces';
import { climateOf, regionOf } from './wardrobe/regions';
import { SRC } from './wardrobe/sources';
import { WARDROBE } from './wardrobe/table';
import type { Source } from './wardrobe/types';
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';

const q = (over: Partial<WardrobeQuery>): WardrobeQuery => ({ year: 0, lat: 0, lon: 0, way: 'farmer', female: false, age: 30, otherHuman: false, roll: 0.3, ...over });

const atlas = (garments: string[], materials: string[], source = 'model'): AtlasRecord => ({
  cell: { key: 'x' },
  era: { start: 0, label: '' },
  fields: { clothing: { value: { garments, materials }, source } },
});

describe('the table', () => {
  it('cites a source on every row, each checked or unverified with a reason', () => {
    for (const row of WARDROBE) {
      expect(row.sources.length).toBeGreaterThan(0);
      for (const s of row.sources) {
        expect(s.cite.length).toBeGreaterThan(10);
        if (s.status === 'unverified' && s.cite !== 'General ethnographic reading (not tied to one source)') expect(s.note).toBeTruthy();
      }
      expect(row.outfits.length).toBeGreaterThan(0);
    }
  });

  it('says what each row\'s years rest on, and calls them checked only when a checked source backs them', () => {
    for (const row of WARDROBE) {
      expect(row.era.basis.length).toBeGreaterThan(20);
      if (row.era.status === 'checked') expect(row.sources.some((s) => s.status === 'checked')).toBe(true);
    }
  });

  it('gives every source in SRC a verdict, and a note when it is unverified', () => {
    for (const [key, s] of Object.entries(SRC) as [string, Source][]) {
      if (key !== 'general' && s.status === 'unverified') expect(s.note).toBeTruthy();
    }
  });

  it('names every number it rests on, with its source or the plain statement that it is chosen', () => {
    const figures: Figure[] = [...Object.values(FIGURES), ...Object.values(PAINT)];
    for (const f of figures) {
      expect(f.basis.length).toBeGreaterThan(20);
      expect(f.unit).toBeTruthy();
      if (f.status === 'checked') expect(f.sources.some((s) => s.status === 'checked')).toBe(true);
    }
    // The years the rows use are the named ones (no second copy to drift).
    const named = new Set([...Object.values(FIGURES).map((f) => f.value), 1900, 1600, 500, 400, -30, -300, -330, -800, -1200, -1500, -2000, -2200, -3800, -4000, -5000, -9500, -13_000]);
    for (const row of WARDROBE) {
      expect(named.has(row.from)).toBe(true);
      expect(named.has(row.to)).toBe(true);
    }
    const paints = new Set(Object.values(PAINT).map((f) => f.value));
    for (const row of WARDROBE) if (row.paint !== undefined) expect(paints.has(row.paint)).toBe(true);
  });

  it('has a row for anyone, anywhere, any year', () => {
    for (const year of [-90000, -45000, -20000, -9000, -3000, 0, 1500])
      for (const [lat, lon] of [[60, 10], [0, 20], [-30, 140], [40, -100], [70, -50]])
        for (const way of ['forager', 'farmer', 'herder', 'town'] as const) expect(wardrobeFor(q({ year, lat, lon, way })).outfit.label).toBeTruthy();
  });
});

describe('places and climates', () => {
  it('finds the culture areas', () => {
    expect(regionOf(26.1, 32.6)).toBe('nile');
    expect(regionOf(32.7, 35)).toBe('near-east');
    expect(regionOf(41.9, 12.5)).toBe('mediterranean');
    expect(regionOf(52.6, 59.6)).toBe('steppe');
    expect(regionOf(34.6, 112.4)).toBe('east-asia');
    expect(regionOf(-13.5, -72)).toBe('andes');
    expect(regionOf(19.4, -99.1)).toBe('mesoamerica');
    expect(regionOf(-1.3, 36.8)).toBe('africa');
    expect(regionOf(68, -50)).toBe('arctic');
  });

  it('reads the glacial as cold further south', () => {
    expect(climateOf(45, -20000)).toBe('cold');
    expect(climateOf(45, 1000)).toBe('mild');
    expect(climateOf(10, 1000)).toBe('hot');
  });
});

describe('lookup per era and region (the contact sheet people)', () => {
  const cases: [string, Partial<WardrobeQuery>, string, (o: ReturnType<typeof wardrobeFor>['outfit']) => boolean][] = [
    ['Ice Age Europe forager: sewn fur', { year: -20000, lat: 48.9, lon: 16.6, way: 'forager' }, 'up-cold', (o) => o.material === 'fur' && o.top === 'long' && o.bottom === 'trousers'],
    ['East Africa 50 ka: little, of hide', { year: -50000, lat: -1.3, lon: 36.8, way: 'forager', female: true }, 'mp-warm', (o) => o.material === 'hide' && o.top === 'none'],
    ['Natufian: hide', { year: -11000, lat: 32.7, lon: 35, way: 'forager' }, 'natufian', (o) => o.material === 'hide'],
    ['Nile 3000 BCE woman: linen dress', { year: -3000, lat: 26.1, lon: 32.6, female: true }, 'nile', (o) => o.material === 'linen' && o.bottom === 'long'],
    ['Nile 3000 BCE man: linen kilt or loincloth', { year: -3000, lat: 26.1, lon: 32.6 }, 'nile', (o) => o.material === 'linen' && o.top === 'none'],
    ['Steppe riders: trousers', { year: -500, lat: 50, lon: 80, way: 'herder' }, 'steppe-riders', (o) => o.bottom === 'trousers'],
    ['Rome 100 CE man: tunic', { year: 100, lat: 41.9, lon: 12.5 }, 'rome', (o) => o.material === 'wool' && o.top === 'short'],
    ['Han China: long sleeves', { year: 100, lat: 34.6, lon: 112.4, female: true }, 'east-asia', (o) => o.top === 'long'],
    ['Andes 1400 man: unku', { year: 1400, lat: -13.5, lon: -72 }, 'andes', (o) => o.top === 'vest' && o.bottom === 'knee'],
    ['Meseta 1500 woman: long wool', { year: 1500, lat: 40.4, lon: -3.7, female: true }, 'europe-later', (o) => o.material === 'wool' && o.bottom === 'long'],
    ['Neanderthal: draped, not fitted', { year: -60000, lat: 43.3, lon: -3, way: 'forager', otherHuman: true }, 'other-human', (o) => o.over === 'cape' && o.top === 'none'],
  ];
  it.each(cases)('%s', (_name, query, row, ok) => {
    for (const roll of [0, 0.25, 0.5, 0.75, 0.99]) {
      const d = wardrobeFor(q({ ...query, roll }));
      expect(d.row.id).toBe(row);
      expect(ok(d.outfit)).toBe(true);
    }
  });

  it('dresses small children in the warmth lightly', () => {
    expect(wardrobeFor(q({ year: 100, lat: 41.9, lon: 12.5, age: 3 })).outfit.bottom).toBe('loin');
    expect(wardrobeFor(q({ year: -20000, lat: 48.9, lon: 16.6, way: 'forager', age: 3 })).outfit.material).toBe('fur');
  });

  it('is deterministic', () => {
    const a = wardrobeFor(q({ year: -1000, lat: 50, lon: 10, roll: 0.42 }));
    expect(wardrobeFor(q({ year: -1000, lat: 50, lon: 10, roll: 0.42 }))).toEqual(a);
  });

  it('prefers the narrower era on a tie, the more specific row otherwise', () => {
    expect(rowFor(q({ year: -9000, lat: 48, lon: 5, way: 'farmer' })).id).toBe('neolithic');
    expect(rowFor(q({ year: -1500, lat: 48, lon: 5, way: 'farmer' })).id).toBe('bronze-europe');
  });
});

describe('the atlas over the table', () => {
  it('maps garment phrases and materials onto pieces', () => {
    expect(atlasPieces(['fur parka with hood', 'leggings'], ['caribou fur']).pieces).toMatchObject({ top: 'long', head: 'hood', bottom: 'trousers' });
    expect(atlasPieces(['simple tunic'], ['flax linen', 'wool']).material).toBe('linen');
    expect(atlasPieces(['nothing we know'], []).pieces).toEqual({});
  });

  it('a real atlas source overrides the table', () => {
    const d = wardrobeFor(q({ year: -3000, lat: 26.1, lon: 32.6 }), atlas(['simple tunic', 'cloak'], ['wool'], 'D-PLACE EA'));
    expect(d.outfit.top).toBe('short');
    expect(d.outfit.material).toBe('wool');
    expect(d.outfit.label).toBe('Simple tunic');
  });

  it('a modelled atlas does not override a checked row, but fills an unverified one', () => {
    const nile = wardrobeFor(q({ year: -3000, lat: 26.1, lon: 32.6 }), atlas(['simple tunic'], ['wool']));
    expect(nile.outfit.material).toBe('linen');
    const general = wardrobeFor(q({ year: 1200, lat: 50, lon: 10 }), atlas(['simple tunic', 'trousers'], ['hemp']));
    expect(general.row.id).toBe('europe-later');
    expect(general.outfit).toMatchObject({ top: 'short', bottom: 'trousers', material: 'linen' });
  });

  it('never fits other kinds of human with tailored clothes from the atlas model', () => {
    const d = wardrobeFor(q({ year: -60000, lat: 43, lon: -3, way: 'forager', otherHuman: true }), atlas(['fur parka', 'trousers'], ['fur']));
    expect(d.outfit.top).toBe('none');
  });
});

test('piece files: one per worn slot; coats and parkas get tails', () => {
  expect(pieceFiles({ top: 'short', bottom: 'knee', over: 'drape', head: 'none', material: 'wool', label: '' })).toEqual(['shortsleeve', 'skirt_knee', 'drape']);
  expect(pieceFiles({ top: 'long', bottom: 'trousers', over: 'none', head: 'hood', material: 'fur', label: '' })).toEqual(['longsleeve', 'trousers', 'hood', 'skirt_short']);
  expect(pieceFiles({ top: 'none', bottom: 'loin', over: 'none', head: 'cap', material: 'hide', label: '' })).toEqual(['loin']);
});

describe('town people', () => {
  it('dress as town people, not as the fields round the town', () => {
    expect(rowFor(q({ year: -2000, lat: 32.5, lon: 44.4, way: 'town' })).id).toBe('near-east-town');
    expect(rowFor(q({ year: -2000, lat: 32.5, lon: 44.4, way: 'farmer' })).id).toBe('near-east-farmers');
    expect(rowFor(q({ year: -1500, lat: 25.7, lon: 32.6, way: 'town' })).id).toBe('nile-town');
    expect(rowFor(q({ year: 800, lat: 34.3, lon: 108.9, way: 'town' })).id).toBe('east-asia-town');
    expect(rowFor(q({ year: 1300, lat: 16.8, lon: -3, way: 'town' })).id).toBe('africa-town');
    expect(rowFor(q({ year: 1950, lat: 50, lon: 10, way: 'town' })).id).toBe('town');
    expect(rowFor(q({ year: 1950, lat: 50, lon: 10, way: 'farmer' })).id).toBe('farmer-later');
    expect(rowFor(q({ year: 1950, lat: 5, lon: 100, way: 'town' })).id).toBe('town-hot');
  });
  it('keep a region\'s own row where it dresses everyone (Rome), and the farmers\' row before there are towns', () => {
    expect(rowFor(q({ year: 100, lat: 41.9, lon: 12.5, way: 'town' })).id).toBe('rome');
    expect(rowFor(q({ year: -6000, lat: 32.5, lon: 44.4, way: 'town' })).id).toBe('near-east-farmers');
  });
  it('never put a farmer, herder or forager in a town row', () => {
    for (const year of [-3000, 0, 1200, 1950])
      for (const [lat, lon] of [[50, 10], [32.5, 44.4], [25.7, 32.6], [34.3, 108.9], [10, 0], [40, -90], [5, 100]])
        for (const way of ['forager', 'farmer', 'herder'] as const) expect(rowFor(q({ year, lat, lon, way })).way ?? []).not.toContain('town');
  });
});
