import { formatPlace, hoverCardRows, lonLatAt, placeHeadline, rowTitle, type HoverCardInput } from './hoverCard';
import type { HabitatCell } from './habitat';
import { WayOfLife } from './waysOfLife';

const land = (biome: string, tempC: number, precipMm: number): HabitatCell => ({ surface: 'land', biome, tempC, precipMm });
const sea: HabitatCell = { surface: 'sea', biome: null, tempC: null, precipMm: null };
const ice: HabitatCell = { surface: 'ice', biome: null, tempC: -22.5, precipMm: 140 };
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe('hover card rows', () => {
  test('ancient land: everything is modelled, and the title says so', () => {
    const input: HoverCardInput = {
      time: -80_000,
      habitat: land('Tropical savanna', 24.4, 812),
      today: land('Tropical savanna', 26.1, 1000),
      people: { count: 3.4, source: 'model', cellDeg: 0.5, way: WayOfLife.Forager },
      landUse: null,
    };
    const rows = hoverCardRows(input);
    expect(placeHeadline(input)).toEqual({ text: '≈ 3 people, foraging', detail: 'in a ~55 km square · modelled' });
    expect(ids(rows)).toEqual(['people', 'habitat', 'climate']);
    expect(rows[0]).toMatchObject({ text: '≈ 3 people', detail: 'in a ~55 km square', evidence: 'modelled' });
    expect(rows[1]).toMatchObject({ text: 'Tropical savanna', detail: undefined, evidence: 'modelled' });
    expect(rows[1].more).toMatch(/global sea −\d+ m$/);
    expect(rows[2]).toMatchObject({ text: '24.4 °C, 810 mm rain', detail: '1.7° cooler than today' });
    expect(rowTitle(rows[2])).toBe('Average over a year; against today −1.7 °C, rain −19% · modelled');
  });

  test('HYDE era: people are measured, the title says how they lived, and the land line how it was used', () => {
    const input: HoverCardInput = {
      time: 1500,
      habitat: land('Temperate deciduous forest', 9.5, 640),
      today: land('Temperate deciduous forest', 9.5, 640),
      people: { count: 1234, source: 'hyde', cellDeg: 360 / 4320, way: WayOfLife.Farmer },
      landUse: { crop: 0.31, grazing: 0.002 },
    };
    const rows = hoverCardRows(input);
    expect(placeHeadline(input)).toEqual({ text: '≈ 1,200 people, farming', detail: 'in a ~10 km square' });
    expect(ids(rows)).toEqual(['people', 'habitat', 'climate']);
    expect(rows[0].evidence).toBe('measured');
    expect(rows[1].detail).toBe('31% cropland');
    expect(rows[1].more).toContain('31% cropland, <1% grazing');
    expect(rows[2].detail).toBe('as warm as today');
  });

  test('?spread=1: an adjusted count says so and is not measured; the way of life still reads HYDE land use', () => {
    const rows = hoverCardRows({
      time: -8000,
      habitat: land('Tropical savanna', 24, 400),
      today: land('Desert', 25, 20),
      people: { count: 42, source: 'adjusted', cellDeg: 360 / 4320, way: WayOfLife.Forager },
      landUse: { crop: 0, grazing: 0 },
    });
    expect(rows.find((r) => r.id === 'people')).toMatchObject({ text: '≈ 42 people', more: 'Adjusted spread (modelled on HYDE)', evidence: 'modelled' });
    expect(rows.find((r) => r.id === 'habitat')?.more).toContain('HYDE land use');
  });

  test('open sea with nobody in it is just the sea', () => {
    const rows = hoverCardRows({
      time: -20_000,
      habitat: sea,
      today: sea,
      people: { count: 0, source: 'model', cellDeg: 0.5, way: null },
      landUse: null,
    });
    expect(ids(rows)).toEqual(['habitat']);
    expect(rows[0].text).toBe('Open sea');
    expect(placeHeadline({ habitat: sea, people: null })).toEqual({ text: 'Open sea' });
  });

  test('ice shows its climate and says no one was modelled', () => {
    const rows = hoverCardRows({
      time: -20_000,
      habitat: ice,
      today: land('Dwarf shrub tundra', -8, 300),
      people: { count: 0, source: 'model', cellDeg: 0.5, way: null },
      landUse: null,
    });
    expect(rows.map((r) => r.text)).toEqual(['No one modelled', 'Land ice', '−22.5 °C, 140 mm rain']);
  });

  test('before the lookup has loaded the card still shows people', () => {
    const rows = hoverCardRows({
      time: 1000,
      habitat: null,
      today: null,
      people: { count: 0, source: 'hyde', cellDeg: 360 / 4320, way: null },
      landUse: null,
    });
    expect(rows).toEqual([expect.objectContaining({ id: 'people', text: 'No one counted' })]);
  });

  test('no way of life and no land use where no one lives', () => {
    const rows = hoverCardRows({
      time: 1000,
      habitat: land('Desert', 20, 30),
      today: null,
      people: { count: 0, source: 'hyde', cellDeg: 0.08, way: null },
      landUse: { crop: 0, grazing: 0 },
    });
    expect(ids(rows)).toEqual(['people', 'habitat', 'climate']);
    expect(rows[1].detail).toBeUndefined();
    expect(placeHeadline({ habitat: null, people: { count: 0, source: 'hyde', cellDeg: 0.08, way: null } })?.text).toBe('No one counted');
  });
});

test('place is rough lat/lon', () => {
  expect(formatPlace(-60.04, -3.2)).toBe('3.2°S 60.0°W');
  expect(formatPlace(30.26, 10.01)).toBe('10.0°N 30.3°E');
});

describe('the people row by source (lib/provenance.ts)', () => {
  const peopleRow = (source: 'model' | 'hyde' | 'adjusted' | 'blend' | 'ghs', count: number) =>
    hoverCardRows({
      time: -5000, habitat: null, today: null, landUse: null,
      people: { count, source, cellDeg: source === 'model' ? 0.5 : 360 / 4320, way: count > 0 ? WayOfLife.Forager : null },
    }).find((r) => r.id === 'people');

  it.each([
    ['model', 'No one modelled', 55, /own model/, 'modelled'],
    ['hyde', 'No one counted', 10, /^HYDE 3\.5$/, 'measured'],
    ['adjusted', 'No one in the adjusted spread', 10, /modelled on HYDE/, 'modelled'],
    ['blend', 'No one counted', 10, /blend of HYDE and GHS-POP/, 'measured'],
    ['ghs', 'No one counted', 10, /^GHS-POP$/, 'measured'],
  ] as const)('%s: "%s" in ~%s km, %s, %s', (source, empty, km, more, evidence) => {
    const detail = `in a ~${km} km square`;
    expect(peopleRow(source, 0)).toMatchObject({ text: empty, detail, more: expect.stringMatching(more), evidence });
    expect(peopleRow(source, 42)).toMatchObject({ text: '≈ 42 people', detail, evidence });
  });
});

describe('lonLatAt', () => {
  // A flat 1 px per degree map, 360 px wide, origin at the top-left.
  const flat = {
    unproject: ([x, y]: [number, number]) => [x - 180, 90 - y],
    project: ([lon, lat]: [number, number]) => [lon + 180, 90 - lat],
  };
  // A globe whose limb clamps: pixels beyond x = 300 come back as the nearest limb point.
  const globe = {
    unproject: ([x, y]: [number, number]) => [Math.min(x, 300) - 180, 90 - y],
    project: ([lon, lat]: [number, number]) => [lon + 180, 90 - lat],
  };
  test('returns the coordinate where the pixel is on the map', () => {
    expect(lonLatAt(flat, 200, 90)).toEqual([20, 0]);
    expect(lonLatAt(globe, 250, 90)).toEqual([70, 0]);
  });
  test('returns null in space beyond the limb', () => {
    expect(lonLatAt(globe, 340, 90)).toBeNull();
  });
  test('returns null for no viewport, non-finite or polar-overshoot results', () => {
    expect(lonLatAt(undefined, 1, 1)).toBeNull();
    expect(lonLatAt({ ...flat, unproject: () => [NaN, 0] }, 1, 1)).toBeNull();
    expect(lonLatAt(flat, 10, -10)).toBeNull(); // 100°N
  });
});

describe('animals row', () => {
  const base = { time: -20_000, habitat: land('Tundra', -10, 300), today: land('Tundra', -8, 300), people: null, landUse: null };

  test('lists the animals on land, labelled modelled', () => {
    const rows = hoverCardRows({ ...base, animals: ['mammoth', 'reindeer', 'wolf'] });
    expect(rows[rows.length - 1]).toMatchObject({ id: 'animals', text: 'Mammoth, reindeer, wolf', evidence: 'modelled' });
  });

  test('no row while loading, with none modelled, or over sea and ice', () => {
    expect(ids(hoverCardRows({ ...base, animals: null }))).not.toContain('animals');
    expect(ids(hoverCardRows({ ...base, animals: [] }))).not.toContain('animals');
    expect(ids(hoverCardRows({ ...base, habitat: sea, animals: ['wolf'] }))).not.toContain('animals');
    expect(ids(hoverCardRows({ ...base, habitat: ice, animals: ['wolf'] }))).not.toContain('animals');
  });
});

describe('regional group row (?settlements=1)', () => {
  const base = { time: 1500, habitat: null, today: null, people: null, landUse: null };
  it('says it is part of a regional group, modelled, only when one is given', () => {
    expect(hoverCardRows(base).some((r) => r.id === 'region')).toBe(false);
    expect(hoverCardRows({ ...base, region: null }).some((r) => r.id === 'region')).toBe(false);
    expect(hoverCardRows({ ...base, region: { people: 1234 } }).find((r) => r.id === 'region')).toMatchObject({
      text: 'Regional group ≈ 1,200 people',
      evidence: 'modelled',
    });
  });
});

describe('largest settlement row (?settlements=1)', () => {
  const base = { time: 1000, habitat: null, today: null, people: null, landUse: null };
  it('only appears when given, in two figures, with the assumed exponent called imagined', () => {
    expect(hoverCardRows(base).some((r) => r.id === 'largest')).toBe(false);
    expect(hoverCardRows({ ...base, largest: null }).some((r) => r.id === 'largest')).toBe(false);
    const row = hoverCardRows({ ...base, largest: { people: 12_345, exponent: 0.9, city: null, blockKm: 150, bound: { kind: 'ceiling', capped: true } } }).find((r) => r.id === 'largest')!;
    expect(row).toMatchObject({ text: 'Largest settlement ≈ 12,000', detail: 'in ~150 km', evidence: 'modelled' });
    expect(row.more).toContain('exponent 0.9 assumed (imagined)');
    expect(row.more).toContain('capped at 5,000');
  });
  it('names a city when one is the biggest, without an exponent', () => {
    const row = hoverCardRows({ ...base, largest: { people: 450_000, exponent: 0.9, city: 'Rome', blockKm: 150, bound: { kind: 'block' } } }).find((r) => r.id === 'largest')!;
    expect(row.text).toBe('Rome ≈ 450,000');
    expect(row.more).not.toContain('exponent');
  });
});

describe('hover card language line', () => {
  const block = {
    tier: 'attested' as const,
    baseline_year: 1500,
    n_languages: 194,
    n_families: 5,
    families: [
      { glottocode: 'otom1299', name: 'Otomanguean', n: 165 },
      { glottocode: 'utoa1244', name: 'Uto-Aztecan', n: 17 },
      { glottocode: 'mixe1284', name: 'Mixe-Zoque', n: 8 },
      { glottocode: 'tequ1244', name: 'Tequistlatecan', n: 3 },
      { glottocode: 'huav1256', name: 'Huavean', n: 1 },
    ],
    nearest: [
      { glottocode: 'diux1235', name: 'Diuxi-Tilantongo Mixtec', family: 'Otomanguean', km: 20 },
      { glottocode: 'tida1235', name: 'Tidaá Mixtec', family: 'Otomanguean', km: 20 },
    ],
  };
  const at = (time: number, languages: typeof block | null = block) =>
    hoverCardRows({ time, habitat: land('Tropical savanna', 24, 800), today: null, people: null, landUse: null, languages });

  test.each([1500, 1900])('is shown at %i, labelled as the recorded baseline', (time) => {
    const row = at(time).find((r) => r.id === 'languages');
    expect(row?.text).toBe('Languages: Otomanguean, Uto-Aztecan and 3 more');
    expect(row?.more).toBe('recorded about 1500');
    expect(row?.evidence).toBe('measured');
  });

  test.each([1499, 0, -3000, -80_000])('is never shown at %i, even when handed a block', (time) => {
    expect(ids(at(time))).not.toContain('languages');
  });

  test('absent while loading or off land; a cell with no point says so', () => {
    expect(ids(at(1500, null))).not.toContain('languages');
    const empty = { ...block, n_languages: 0, n_families: 0, families: [], nearest: [block.nearest[0]] };
    const row = at(1500, empty).find((r) => r.id === 'languages');
    expect(row?.text).toBe('No language recorded here');
    expect(row?.more).toBe('recorded about 1500');
  });
});

describe('Green Sahara note', () => {
  it('adds a too-dry note on Saharan land during the African Humid Period only', () => {
    const habitat = { surface: 'land', biome: 'Desert', tempC: 25, precipMm: 74 } as never;
    const base = { time: -6000, habitat, today: null, people: null, landUse: null };
    expect(hoverCardRows({ ...base, climateNote: { icon: 'green-sahara', text: 'Wetter than shown', detail: 'd' } }).map((r) => r.id)).toContain('climate-note');
    expect(hoverCardRows({ ...base, climateNote: null }).map((r) => r.id)).not.toContain('climate-note');
  });
});
