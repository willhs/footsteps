import type { Species } from './fauna';
import { alongAt, FIRST_SEEN_M, herdName, memberAt, onRoute, PASS_CLEAR_M, passingAnimal, ROUTE_HALF_M, routePast, WILD_LOOKS, wildHerd, WIND_M } from './wildHerds';

const animal = (common: string, role: Species['role'] = 'herd') => ({ common, role }) as Species;
const lookOf = (common: string) => WILD_LOOKS.find((l) => l.match.test(common))!;
const EQUATOR = { lon: 36, lat: 0 };
const M_PER_DEG = 111_320;
/** Metres from EQUATOR, where a degree is the same both ways. */
const metresOut = ([lon, lat]: readonly [number, number]) => Math.hypot(lon - EQUATOR.lon, lat - EQUATOR.lat) * M_PER_DEG;
const everywhere = () => true;

describe('which animal passes', () => {
  const species = [animal('Woolly mammoth'), animal('Reindeer'), animal('Cave lion', 'predator' as Species['role'])];

  it('is one of the herd animals the fauna files put there, and none where they put none', () => {
    const seen = new Set(Array.from({ length: 50 }, (_, i) => passingAnimal(species, [0, 1, 2], i / 50)?.name));
    expect([...seen].sort()).toEqual(['Reindeer', 'Woolly mammoths']);
    expect(passingAnimal(species, [1], 0.99)?.name).toBe('Reindeer');
    expect(passingAnimal(species, [2], 0.5)).toBeNull();
    expect(passingAnimal(species, [], 0.5)).toBeNull();
  });

  it('is named in the plural, without second or scientific names', () => {
    expect(herdName('Woolly mammoth', lookOf('Woolly mammoth'))).toBe('Woolly mammoths');
    expect(herdName('Reindeer / caribou', lookOf('Reindeer'))).toBe('Reindeer');
    expect(herdName('African elephant (Loxodonta)', lookOf('African elephant'))).toBe('African elephants');
  });
});

describe('the way past a group', () => {
  it('keeps clear of its homes from end to end', () => {
    for (let seed = 1; seed < 40; seed++) {
      const route = routePast(EQUATOR, 40, seed, everywhere)!;
      for (let along = -ROUTE_HALF_M; along <= ROUTE_HALF_M; along += 10) {
        const [x, y] = onRoute(route.bearing, along, 0);
        expect(metresOut([route.lon + x / M_PER_DEG, route.lat + y / M_PER_DEG])).toBeGreaterThan(40 + PASS_CLEAR_M - WIND_M - 1);
      }
    }
  });

  it('stays on dry land, and is no way at all where there is none', () => {
    // A coast running north to south: sea to the east of the group.
    const route = routePast(EQUATOR, 40, 3, (lon) => lon < EQUATOR.lon + 0.002)!;
    for (const along of [-ROUTE_HALF_M, 0, ROUTE_HALF_M]) {
      expect(route.lon + onRoute(route.bearing, along, 0)[0] / M_PER_DEG).toBeLessThan(EQUATOR.lon + 0.002);
    }
    expect(routePast(EQUATOR, 40, 3, () => false)).toBeNull();
  });
});

describe('the herd', () => {
  const mammoths = { look: lookOf('Woolly mammoth'), name: 'Woolly mammoths' };
  const route = routePast(EQUATOR, 40, 5, everywhere)!;

  it('is just short of the group when first seen, whenever that is, and has passed it a few minutes later', () => {
    for (const clock of [0, 5000]) {
      const herd = wildHerd('a', mammoths, route, 5, clock);
      const along = (at: number) => herd.members.map((m) => alongAt(herd.front - m.back, mammoths.look.pace, at));
      expect(Math.max(...along(clock))).toBeLessThanOrEqual(-FIRST_SEEN_M + 0.01);
      expect(Math.max(...along(clock))).toBeGreaterThan(-FIRST_SEEN_M - 10);
      expect(Math.min(...along(clock + 180))).toBeGreaterThan(0);
    }
  });

  it('walks at its own pace', () => {
    const herd = wildHerd('a', mammoths, route, 5, 0);
    const [a, b] = [memberAt(herd, herd.members[0], 0), memberAt(herd, herd.members[0], 10)];
    expect(Math.hypot(b[0] - a[0], b[1] - a[1]) * M_PER_DEG).toBeCloseTo(13, 0);
  });

  it('comes no nearer the homes when drawn larger', () => {
    const herd = wildHerd('a', mammoths, route, 5, 0);
    for (const grow of [1, 4]) {
      const nearest = Math.min(...herd.members.map((m) => metresOut(memberAt(herd, m, FIRST_SEEN_M / mammoths.look.pace, grow))));
      expect(nearest).toBeGreaterThan(40 + PASS_CLEAR_M - WIND_M - 1);
    }
  });

  it('is the same herd each time: its size within its kind, with calves', () => {
    const herd = wildHerd('a', mammoths, route, 5, 0);
    expect(wildHerd('a', mammoths, route, 5, 0)).toEqual(herd);
    expect(herd.members.length).toBeGreaterThanOrEqual(9);
    expect(herd.members.length).toBeLessThanOrEqual(15);
    expect(herd.members.some((m) => m.size < 0.6)).toBe(true);
  });
});
