// Generation only; the layer classes need WebGL and are not imported here.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { UnitKind } from '@/components/footsteps/layers/units';
import { groupSeed } from '@/components/footsteps/layers/peopleGen';
import { HOUSEHOLD_SPACING_M, householdsOf } from '@/components/footsteps/layers/households';
import { sheltersForGroups } from '@/components/footsteps/layers/shelters';
import {
  SMOKE_CLOSE_SHARE,
  SMOKE_CLOSE_ZOOM,
  smokeCloseFade,
  MAX_HEARTHS, MAX_STRENGTH, PUFFS_PER_HEARTH, SMOKE_ZOOM, capHearths, hearthsForView, hearthSeed, poolOf, poolRadiusOf, puffsOf, smokeOpacity,
  strengthOf, windAt, type Hearth,
} from './hearths';
import { emberShareAt } from './hearths';

const band = { lon: 20.5, lat: -20.2, kind: UnitKind.Band, people: 30, society: 0 };
const village = { lon: -3.7, lat: 40.4, kind: UnitKind.Village, people: 180, society: -1 };
const hearth = (over: Partial<Hearth> = {}): Hearth => ({ lon: -3.7, lat: 40.4, seed: hearthSeed(-3.7, 40.4), kind: 'village', homes: 1, home: [-3.7, 40.4], ...over });

describe('hearths of the groups in view', () => {
  it('stand at the households of a group, before the doors of its dwellings in a camp (under the roof in a village), with no dwelling table', () => {
    const hearths = hearthsForView([band], [], 1900);
    const dwellings = sheltersForGroups([band], 1900, null);
    expect(dwellings.every((d) => d.hearth)).toBe(true);
    expect(hearths.map((h) => [h.lon, h.lat])).toEqual(dwellings.map((d) => d.hearth));
    const homes = sheltersForGroups([village], 1000, null);
    expect(hearthsForView([village], [], 1000).map((h) => [h.lon, h.lat])).toEqual(homes.map((d) => d.position));
    const sizes: number[] = [];
    for (const home of householdsOf(groupSeed(band.lon, band.lat), HOUSEHOLD_SPACING_M.camp)) {
      sizes.push(home.size);
      if (sizes.length === hearths.length) break;
    }
    expect(sizes.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(band.people);
  });

  it('is a function of the place alone: the same view gives the same hearths, in the same order', () => {
    expect(hearthsForView([village, band], [], 1000)).toEqual(hearthsForView([village, band], [], 1000));
  });

  it('puts a roof-hearth on each roof of a town, thicker than a camp household, and none for a group with no people', () => {
    const town = { lon: 12.5, lat: 41.9, people: 400_000 };
    const hearths = hearthsForView([{ ...band, people: 0 }], [town], 100);
    expect(hearths.length).toBeGreaterThan(100);
    expect(hearths.every((h) => h.kind === 'town')).toBe(true);
    expect(strengthOf(hearths[0])).toBeGreaterThan(strengthOf(hearth({ kind: 'camp' })));
  });
});

describe('count caps', () => {
  it('keeps every hearth under the cap, and at most MAX_HEARTHS of a very big view', () => {
    const few = Array.from({ length: 10 }, (_, i) => hearth({ seed: hearthSeed(i, i) }));
    expect(capHearths(few)).toHaveLength(10);
    const many = Array.from({ length: MAX_HEARTHS + 700 }, (_, i) => hearth({ lon: i / 1000, seed: hearthSeed(i / 1000, 0) }));
    expect(capHearths(many)).toHaveLength(MAX_HEARTHS);
  });

  it('thins the same hearths however the view is ordered, so a pan never swaps which survive', () => {
    const many = Array.from({ length: MAX_HEARTHS + 300 }, (_, i) => hearth({ lon: i / 1000, seed: hearthSeed(i / 1000, 0) }));
    const a = capHearths(many).map((h) => h.seed).sort();
    const b = capHearths([...many].reverse()).map((h) => h.seed).sort();
    expect(a).toEqual(b);
  });

  it('draws at most MAX_HEARTHS × PUFFS_PER_HEARTH puffs and MAX_HEARTHS pools for a city', () => {
    const city = { lon: 12.5, lat: 41.9, people: 5_000_000 };
    const hearths = hearthsForView([], [city], 100);
    expect(hearths.length).toBeLessThanOrEqual(MAX_HEARTHS);
    const standing = hearths.map((h) => ({ ...h, z: 0 }));
    expect(standing.flatMap(puffsOf).length).toBe(hearths.length * PUFFS_PER_HEARTH);
    expect(standing.map(poolOf).length).toBe(hearths.length);
  });

  it('caps a town hearth\'s strength', () => {
    expect(strengthOf(hearth({ kind: 'town', homes: 1e9 }))).toBe(MAX_STRENGTH);
    expect(strengthOf(hearth({ kind: 'town', homes: 1 }))).toBe(1);
  });
});

describe('plume seeding', () => {
  const standing = { ...hearth(), z: 12 };

  it('gives each hearth PUFFS_PER_HEARTH puffs at its place and height, the same every time', () => {
    const puffs = puffsOf(standing);
    expect(puffs).toHaveLength(PUFFS_PER_HEARTH);
    expect(puffs.every((p) => p.position[0] === standing.lon && p.position[1] === standing.lat && p.position[2] === 12)).toBe(true);
    expect(puffsOf({ ...standing })).toEqual(puffs);
  });

  it('spreads the puffs round the whole cycle, so the plume is never empty', () => {
    const phases = puffsOf(standing).map((p) => p.phase).sort((a, b) => a - b);
    for (const p of phases) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(1);
    }
    const gaps = phases.map((p, i) => (i === 0 ? p + 1 - phases[phases.length - 1] : p - phases[i - 1]));
    // an even spacing is 1/n; the jitter and the wrap keep every gap near it
    for (const g of gaps) expect(g).toBeLessThan(2 / PUFFS_PER_HEARTH);
  });

  it('does not breathe in step with a neighbour', () => {
    const other = puffsOf({ ...hearth({ lon: -3.7001, seed: hearthSeed(-3.7001, 40.4) }), z: 12 });
    expect(other[0].phase).not.toBeCloseTo(puffsOf(standing)[0].phase, 3);
  });

  it('carries the place\'s wind, one per half-degree square', () => {
    const w = windAt(-3.7, 40.4);
    expect(puffsOf(standing).every((p) => p.wind[0] === w.angle && p.wind[1] === w.phase)).toBe(true);
    expect(windAt(-3.71, 40.41)).toEqual(w); // the same square
    expect(windAt(-3.7, 41.4)).not.toEqual(w);
    expect(w.angle).toBeGreaterThanOrEqual(0);
    expect(w.angle).toBeLessThan(Math.PI * 2);
  });
});

describe('pools of light', () => {
  it('are about the households\' spacing wide in a village, and small apart from each other in a camp', () => {
    expect(poolRadiusOf({ kind: 'camp' }) * 2).toBeLessThan(HOUSEHOLD_SPACING_M.camp * 0.65);
    expect(poolRadiusOf({ kind: 'village' }) * 2).toBeGreaterThan(HOUSEHOLD_SPACING_M.village * 0.9);
    expect(poolOf({ ...hearth(), z: 3 }).position).toEqual([-3.7, 40.4, 3]);
  });
});

describe('zoom fade', () => {
  it('is 0 far out, 1 close in, and rises in between', () => {
    expect(smokeOpacity(SMOKE_ZOOM.from - 1)).toBe(0);
    expect(smokeOpacity(SMOKE_ZOOM.full)).toBe(1);
    expect(smokeOpacity(15)).toBe(1);
    const mid = smokeOpacity((SMOKE_ZOOM.from + SMOKE_ZOOM.full) / 2);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

describe('oil lamps in the Inuit Arctic', () => {
  const iglulik = { lon: -84, lat: 69.4, kind: UnitKind.Band, people: 30, society: 0 };
  it('lights treeless Arctic households with a lamp: a glow, no plume', () => {
    const hearths = hearthsForView([iglulik], [], 1800);
    expect(hearths.length).toBeGreaterThan(0);
    expect(hearths.every((h) => h.kind === 'lamp')).toBe(true);
    expect(puffsOf({ ...hearths[0], z: 0 })).toEqual([]);
    expect(poolRadiusOf(hearths[0])).toBeGreaterThan(0);
  });
  it('keeps wood fires in the forest south of the tree line, before Dorset times, and outside the Inuit range', () => {
    expect(hearthsForView([{ ...iglulik, lat: 56 }], [], 1800).every((h) => h.kind === 'camp')).toBe(true);
    expect(hearthsForView([iglulik], [], -3000).every((h) => h.kind === 'camp')).toBe(true);
    expect(hearthsForView([{ ...iglulik, lon: 130 }], [], 1800).every((h) => h.kind === 'camp')).toBe(true);
  });
});

describe('smoke close in', () => {
  it('thins to a wisp at camp zoom; the far-out plumes are untouched', () => {
    expect(smokeCloseFade(14)).toBe(1);
    expect(smokeCloseFade(SMOKE_CLOSE_ZOOM.full + 1)).toBeCloseTo(SMOKE_CLOSE_SHARE, 6);
    expect(smokeCloseFade((SMOKE_CLOSE_ZOOM.from + SMOKE_CLOSE_ZOOM.full) / 2)).toBeLessThan(1);
    expect(smokeCloseFade((SMOKE_CLOSE_ZOOM.from + SMOKE_CLOSE_ZOOM.full) / 2)).toBeGreaterThan(SMOKE_CLOSE_SHARE);
  });
});

const JUNE = 23.44; // solar declination at the June solstice, degrees
const DECEMBER = -23.44;

test('family fires blaze in the evening, burn to coals through the night and flare again in the morning (Wiessner 2014)', () => {
  const at = (hour: number) => emberShareAt(hour, 0, 0); // the equator: sunrise 6 h
  expect(at(19)).toBe(0); // the evening meal and talk
  expect(at(21.5)).toBe(0);
  expect(at(0)).toBe(1); // coals
  expect(at(3)).toBe(1);
  expect(at(7)).toBe(0); // morning fire
  expect(at(12)).toBe(0);
  const turning = at(22.75);
  expect(turning).toBeGreaterThan(0);
  expect(turning).toBeLessThan(1);
  expect(at(24 + 3)).toBe(at(3));
});

// The mean wake (lib/routine.ts: half an hour before the kept sunrise), by latitude and season.
test.each([
  ['the equator', 0, 0, 5.5],
  ['52°N in June', 52, JUNE, 3.5],
  ['52°N in December', 52, DECEMBER, 7.5],
  ['66°N in June', 66, JUNE, 3.5],
  ['66°N in December', 66, DECEMBER, 7.5],
])('at %s the fire is up when people are, and coals an hour before', (_, lat, declination, wake) => {
  expect(emberShareAt(wake, lat, declination)).toBeLessThanOrEqual(0.2);
  expect(emberShareAt(wake - 1, lat, declination)).toBe(1);
});

// 5:10 am was Will's dawn view. It is coals where nobody is up yet (a winter sunrise); in a late-spring north people have been up since 5.
test('at 5:10 am the fire is coals only where people still sleep', () => {
  expect(emberShareAt(5.17, 52, DECEMBER)).toBe(1);
  expect(emberShareAt(5.17, 52, JUNE)).toBe(0);
});
