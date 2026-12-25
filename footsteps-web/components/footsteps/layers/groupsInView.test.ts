import { cityTowns, groupsInView } from './groupsInView';

describe('groupsInView: the close-up scene follows the year, not the half-way point', () => {
  // Four groups: kept (100 -> 300), arriving (0 -> 50), leaving (80 -> 0), and one outside the view.
  const n = 40;
  const scene = (() => {
    const lon = Float32Array.from({ length: n }, (_, i) => 10 + i * 0.001);
    const position = new Float32Array(n * 2);
    lon.forEach((x, i) => { position[i * 2] = x; position[i * 2 + 1] = 45; });
    position[(n - 1) * 2] = 50; // far outside
    const from = Float32Array.from({ length: n }, (_, i) => (i === 0 ? 100 : i < n / 2 ? 0 : 80));
    const to = Float32Array.from({ length: n }, (_, i) => (i === 0 ? 300 : i < n / 2 ? 50 : 0));
    return {
      y0: 1000, y1: 1100, citiesFrom: [], citiesTo: [],
      data: { attributes: { getPosition: { value: position } }, info: { kind: new Uint8Array(n).fill(1), people: to, fromPeople: from, society: new Int16Array(n) } },
    } as never;
  })();
  const bounds = { west: 9, east: 11, south: 44, north: 46 };
  const at = (share: number) => groupsInView(scene, bounds, share, 1000, (x, y) => [x, y]);

  test('a group at both years grows with the blended count', () => {
    expect(at(0).groups[0].people).toBe(100);
    expect(at(0.25).groups[0].people).toBe(150);
    expect(at(1).groups[0].people).toBe(300);
  });

  test('arrivals and departures are spread across the pair, not all at the half-way point', () => {
    const counts = [0, 0.25, 0.5, 0.75, 1].map((s) => at(s).groups.length);
    // Kept group always there; arrivals rise and departures fall gradually, so the count changes at several steps.
    expect(new Set(counts).size).toBeGreaterThan(2);
    expect(at(0).groups.filter((g) => g.people === 50)).toHaveLength(0);
    expect(at(1).groups.filter((g) => g.people === 80)).toHaveLength(0);
    expect(at(1).groups.some((g) => g.lon >= 49)).toBe(false);
  });

  test('blends named cities into towns and keeps planPeople at the larger endpoint', () => {
    const city = (id: string, lon: number, people: number) => ({ id, name: id, position: [lon, 45] as [number, number], requested: people, people });
    const withCities = {
      ...(scene as Record<string, unknown>),
      citiesFrom: [city('a', 10, 20_000), city('far', 30, 90_000)],
      citiesTo: [city('a', 10, 30_000), city('b', 10.2, 8_000)],
    } as never;
    expect(groupsInView(withCities, bounds, 0, 1000, (x, y) => [x, y]).towns).toEqual([
      { lon: 10, lat: 45, people: 20_000, planPeople: 30_000 },
    ]);
    expect(groupsInView(withCities, bounds, 0.5, 1000, (x, y) => [x, y]).towns).toEqual([
      { lon: 10, lat: 45, people: 25_000, planPeople: 30_000 },
      { lon: 10.2, lat: 45, people: 4_000, planPeople: 8_000 },
    ]);
  });
});

describe('cityTowns: named cities walk as towns', () => {
  const city = (id: string, lon: number, people: number) => ({ id, name: id, position: [lon, 45] as [number, number], requested: people, people });
  const bounds = { west: 9, east: 11, south: 44, north: 46 };

  test('gives each city in view its people at the two years, as a town (glow) group', () => {
    const towns = cityTowns(
      [city('a', 10, 20_000), city('gone', 10.5, 5_000), city('far', 30, 90_000)],
      [city('a', 10, 30_000), city('new', 10.2, 8_000), city('far', 30, 95_000)],
      bounds,
    );
    expect(towns).toEqual([
      { lon: 10, lat: 45, kind: 2, from: 20_000, to: 30_000 },
      { lon: 10.5, lat: 45, kind: 2, from: 5_000, to: 0 },
      { lon: 10.2, lat: 45, kind: 2, from: 0, to: 8_000 },
    ]);
  });
});
