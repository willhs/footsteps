import { buildUnitMorph } from '../hooks/unitMorph';
import { fireId, stepsToGroups } from './fireToGroup';
import { NO_SOCIETY } from '@/lib/dwellings';
import { UnitKind, type Units } from './units';

/** Bands at the given cells and slots, each at its own place. */
function bands(marks: [cell: number, slot: number, lon: number, lat: number][], people = 1000): Units {
  return {
    length: marks.length,
    positions: new Float32Array(marks.flatMap(([, , lon, lat]) => [lon, lat])),
    people: new Float32Array(marks.length).fill(people),
    kind: new Uint8Array(marks.length).fill(UnitKind.Band),
    ids: new Uint32Array(marks.map(([cell, slot]) => cell * 32 + slot)),
    counts: [marks.length, 0, 0, 0],
    society: new Uint16Array(marks.length).fill(NO_SOCIETY),
  };
}
const earlier = bands([[5, 0, 10, 20], [5, 1, 10.5, 20.5], [9, 0, 30, 40]]);
const later = bands([[5, 0, 10, 20], [12, 0, 50, 60]]);
const scene = { y0: -2000, y1: -1000, data: buildUnitMorph(earlier, later, true, { from: 1000, to: 1000 }) };
const fires = {
  ids: new Uint32Array([fireId(5, 0), fireId(5, 1), fireId(5, 2), fireId(7, 0), fireId(12, 0)]),
  positions: new Float32Array([10.25, 20.25, 10.25, 20.25, 10.25, 20.25, 1, 2, 50.5, 60.5]),
};

test('each fire goes to its own group of that year, and shares when there are more fires than groups', () => {
  // Cell 7 has no group and cell 12 none yet: those fires stay.
  expect(Array.from(stepsToGroups(fires, -2000, scene)!)).toEqual([-0.25, -0.25, 0.25, 0.25, -0.25, -0.25, 0, 0, 0, 0]);
  expect(Array.from(stepsToGroups(fires, -1000, scene)!)).toEqual([-0.25, -0.25, -0.25, -0.25, -0.25, -0.25, 0, 0, -0.5, -0.5]);
  expect(stepsToGroups(fires, 500, scene)).toBeNull(); // groups of other years say nothing about this one's fires
});

test('a group some fire leads to is marked, so it is drawn as soon as the fire goes', () => {
  const lit = (perFire: number) => {
    const crowd = buildUnitMorph(earlier, later, true, { from: perFire, to: perFire }).attributes.getCrowd.value;
    return Array.from(crowd).filter((_, i) => i % 3 === 2);
  };
  expect(lit(1000)).toEqual([1, 1, 1, 1]); // a fire for each band
  const few = lit(100_000);
  expect(few.length).toBe(4);
  expect(few.filter(Boolean).length).toBeLessThan(4);
});
