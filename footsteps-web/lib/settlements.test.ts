import { allocateCities, blendCities, cityNameAt, cityPopulation, FAR_FORAGER_KM, profileAt, type HistoricalCity, type SettlementCatalog } from './settlements';
import type { GridData } from '@/components/footsteps/hooks/gridData';
import { prepareYearGrid } from '@/components/footsteps/hooks/gridData';
import { buildSettlementUnits, groupsIn } from '@/components/footsteps/layers/settlementUnits';
import { sliceUnits, WORLD } from '@/components/footsteps/hooks/unitRegion';
import { buildUnitMorph } from '@/components/footsteps/hooks/unitMorph';
import { cellOffset } from './habitat';

const city: HistoricalCity = { id: 'a', name: 'Known city', lat: 0.05, lon: 0.05, source: 'test', observations: [[0, 100], [100, 200], [1000, 400]] };
function grid(populations = [60, 80]): GridData {
  const ids = populations.map((_, i) => 899 * 3600 + 1800 + i);
  return { length: ids.length, cellIds: new Uint32Array(ids),
    positions: new Float32Array(ids.flatMap((_, i) => [0.05 + i * 0.1, 0.05])),
    people: new Float32Array(populations), ways: new Uint8Array(ids.length), cellDeg: 0.1,
    total: populations.reduce((a, b) => a + b, 0) };
}
function catalog(size = 30): SettlementCatalog {
  const profile = { components: [{ weight: 1, size, moves: 10, pattern: 1, mode: 'mobile' as const, society: 'observed society' }], storage: null };
  return { version: 1, cities: [], regions: { '17,36': [profile, profile, profile, profile] }, climate: {} };
}
const sum = (values: Float32Array) => Array.from(values).reduce((a, b) => a + b, 0);

test('city dates interpolate within support, never bridge large gaps or extrapolate', () => {
  expect([-1, 0, 50, 100, 500, 1000, 1001].map((year) => cityPopulation(city, year)))
    .toEqual([0, 100, 150, 200, 0, 400, 0]);
});

test('from 1900 a city grows at a constant rate between figures, and a city with fadeFrom fades in on a straight line', () => {
  const dhaka: HistoricalCity = { ...city, observations: [[1850, 60_000], [1900, 90_000], [1975, 8_915_061], [1980, 10_665_165]] };
  const at = (year: number) => cityPopulation(dhaka, year);
  expect(at(1875)).toBeCloseTo(75_000, -2); // before 1900: a straight line in people
  expect(at(1900)).toBe(90_000);
  expect(at(1950)).toBeCloseTo(90_000 * (8_915_061 / 90_000) ** (2 / 3), -2);
  expect(at(1950)).toBeLessThan(2_000_000); // a straight line gave 6 M
  expect(at(1925)).toBeLessThan(at(1950) / 2); // equal steps in growth, not in people
  expect(at(1977)).toBeGreaterThan(8_915_061);
  expect(at(1977)).toBeLessThan(10_665_165);
  const fade: HistoricalCity = { ...city, observations: [[1975, 1_000_000]], fadeFrom: 1950 };
  expect([1949, 1950, 1960, 1970, 1975].map((year) => cityPopulation(fade, year))).toEqual([0, 0, 400_000, 800_000, 1_000_000]);
});

test('overlapping city claims debit cells once and expose shortfall without mutating the grid', () => {
  const data = grid();
  const result = allocateCities(data, [city, { ...city, id: 'b' }], 0);
  expect(result.cities.map((c) => c.people)).toEqual([100, 40]);
  expect(result.cities.map((c) => c.requested)).toEqual([100, 100]);
  expect(Array.from(result.residual.people)).toEqual([0, 0]);
  expect(Array.from(data.people)).toEqual([60, 80]);
  expect(result.cities[0].position).toEqual([0.05, 0.05]);
});

test('a city cannot drain a remote cell and the full budget is conserved', () => {
  const data = grid();
  data.positions[2] = 30;
  const result = allocateCities(data, [city], 0);
  expect(result.cities[0].people).toBe(60);
  expect(sum(result.residual.people)).toBe(80);
  expect(sum(result.residual.people) + result.cities[0].people).toBe(140);
});

test('city and residual interpolation retain the same budget halfway through a transition', () => {
  const before = allocateCities(grid([200, 200]), [city], 0);
  const after = allocateCities(grid([300, 300]), [city], 100);
  const cities = blendCities(before.cities, after.cities, 0.5);
  expect(cities[0].people).toBe(150);
  expect((sum(before.residual.people) + sum(after.residual.people)) / 2 + cities[0].people).toBe(500);
});

test('thin cells hold whole groups in proportion to their people, each cell by its own fixed draw', () => {
  const cells = Array.from({ length: 20_000 }, (_, i) => 5_000_000 + i);
  const groups = (people: number) => cells.map((id) => groupsIn(id, 0, people, 30));
  const count = (people: number) => groups(people).reduce((a, b) => a + b, 0);
  for (const people of [0.3, 3, 15]) expect(count(people) / cells.length / (people / 30)).toBeCloseTo(1, people < 1 ? 0 : 1);
  // More people only ever adds groups: none jumps to another cell between years.
  const [thin, fuller] = [groups(3), groups(12)];
  expect(thin.every((n, i) => n <= fuller[i])).toBe(true);
  expect(count(30)).toBe(cells.length); // a group's worth of people is a group
  expect(groupsIn(1, 2, 0.5, 30)).toBe(1); // a town's glow is its cell
  // The group a thin cell holds is a whole one.
  const units = buildSettlementUnits(grid(Array(49).fill(15)), catalog(), 0, null);
  expect(units.length).toBeGreaterThan(12);
  expect(units.length).toBeLessThan(37);
  expect(Array.from(units.people).every((n) => n === 30)).toBe(true);
});

test('long-tail groups conserve cells with a group or more and retain sorted stable IDs for slicing and morphs', () => {
  const data = grid([45, 600]);
  const units = buildSettlementUnits(data, catalog(), 0, null);
  expect(sum(units.people)).toBeCloseTo(645, 3);
  expect(new Set(units.people).size).toBeGreaterThan(1);
  expect(Array.from(units.ids)).toEqual([...units.ids].sort((a, b) => a - b));
  expect(new Set(units.ids).size).toBe(units.length);
  expect(sum(sliceUnits(units, 3600, WORLD).people)).toBeCloseTo(645, 3);
  const grown = buildSettlementUnits(grid([45, 900]), catalog(), 0, null);
  expect(grown.positions).toEqual(units.positions);
  const morph = buildUnitMorph(units, grown, true);
  expect(sum(morph.info.people)).toBeCloseTo(945, 3);
  expect(sum(morph.info.fromPeople)).toBeCloseTo(645, 3);
});

test('regional size analog changes counts without changing population or the default path', () => {
  const data = grid([120, 120]);
  expect(buildSettlementUnits(data, catalog(30), 0, null).length).toBe(8);
  expect(buildSettlementUnits(data, catalog(120), 0, null).length).toBe(2);
  const crowded = grid([240, 120]); // with the city's people taken out, still groups' worth in both cells
  const baseline = prepareYearGrid(0, crowded);
  const modelled = prepareYearGrid(0, crowded, { catalog: { ...catalog(), cities: [city] }, habitat: null });
  expect(sum(baseline.units.people)).toBe(360);
  expect(sum(modelled.units.people) + modelled.cities![0].people).toBeCloseTo(360, 4);
  expect(modelled.gridPoints).toEqual(baseline.gridPoints);
  expect(modelled.data).toEqual(baseline.data);
});

test('Beyer climate chooses a different forager residential scenario, including sedentary mobility', () => {
  const data = grid([120]);
  const mobile = catalog(30).regions['17,36'][0];
  const settled = { components: [{ weight: 1, size: 120, moves: 0, pattern: null, mode: 'settled' as const, society: 'aquatic analog' }], storage: null };
  const input: SettlementCatalog = { ...catalog(), climate: { '20,0': mobile, '25,0': settled } };
  const habitat = new Uint8ClampedArray(720 * 360 * 4);
  const offset = cellOffset(0.05, 0.05);
  habitat.set([4, 141, 1, 255], offset); // 20 C, no rain
  const a = buildSettlementUnits(data, input, -21000, habitat);
  habitat[offset + 1] = 151; // 25 C
  const b = buildSettlementUnits(data, input, -21000, habitat);
  expect(a.length).toBe(4);
  expect(b.length).toBe(1);
  expect(sum(a.people)).toBeCloseTo(120, 4);
  expect(Array.from(b.people)).toEqual([120]);
  expect(Array.from(b.mobility!)).toEqual([0]);
  expect(Array.from(sliceUnits(b, 3600, WORLD).mobility!)).toEqual([0]);
  const morph = buildUnitMorph(b, b, true);
  expect(Array.from(morph.attributes.getCrowd.value)).toEqual([0, 1, 0]);
});

describe('Holocene foragers far from any recorded foragers', () => {
  const regional = { components: [{ weight: 1, size: 150, moves: null, pattern: 2, mode: 'mobile' as const, society: 'far analog' }], storage: null };
  const climate = { components: [{ weight: 1, size: 20, moves: 8, pattern: 2, mode: 'mobile' as const, society: 'climate analog' }], storage: null };
  const withKm = (km: number): SettlementCatalog => ({
    version: 1, cities: [], climate: { '20,0': climate },
    regions: { '17,36': [{ ...regional, km }, { ...regional, km }, regional, regional] },
  });
  const habitat = new Uint8ClampedArray(720 * 360 * 4);
  habitat.set([4, 141, 1, 255], cellOffset(0.05, 0.05)); // 20 C, no rain

  it('take the climate-matched mix where the region\'s nearest forager analog is far (Mesolithic Britain: no Inuit snow houses)', () => {
    expect(profileAt(withKm(FAR_FORAGER_KM + 1), 0.05, 0.05, 0, -7000, habitat)).toBe(climate);
  });
  it('keep the regional mix where recorded foragers lived nearby, for farmers, and without the year\'s habitat', () => {
    expect(profileAt(withKm(300), 0.05, 0.05, 0, -7000, habitat).components[0].society).toBe('far analog');
    expect(profileAt(withKm(FAR_FORAGER_KM + 1), 0.05, 0.05, 1, -7000, habitat).components[0].society).toBe('far analog');
    expect(profileAt(withKm(FAR_FORAGER_KM + 1), 0.05, 0.05, 0, -7000, null).components[0].society).toBe('far analog');
  });
  it('size their bands from the climate mix in the settlement model', () => {
    const data = grid([60, 80]);
    const units = buildSettlementUnits(data, withKm(FAR_FORAGER_KM + 1), -7000, habitat);
    expect(units.length).toBe(7); // 140 people in bands of about 20, not one group of 150
    expect(sum(units.people)).toBeCloseTo(140, 4);
  });
});

describe('cityNameAt', () => {
  it('uses the name a place had at the time', () => {
    expect(cityNameAt('St. Louis', 1000)).toBe('Cahokia');
    expect(cityNameAt('St. Louis', 1850)).toBe('St. Louis');
    expect(cityNameAt('Mexico City', 1500)).toBe('Tenochtitlan');
    expect(cityNameAt('Istanbul', 100)).toBe('Byzantium');
    expect(cityNameAt('Istanbul', 1000)).toBe('Constantinople');
    expect(cityNameAt('Istanbul', 1500)).toBe('Istanbul');
    expect(cityNameAt('Rome', -500)).toBe('Rome');
  });
});
