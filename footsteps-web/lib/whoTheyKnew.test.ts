import type { GridData } from '@/components/footsteps/hooks/gridData';
import { WayOfLife } from './waysOfLife';
import { GATHERING_PEOPLE, MAX_RING_KM, WIDER_WORLD_PEOPLE, knewLines, ringsToDraw, whoTheyKnew } from './whoTheyKnew';

const W = 4320;
const CELL = 1 / 12;
const lonLat = (row: number, col: number): [number, number] => [-180 + (col + 0.5) * CELL, 90 - (row + 0.5) * CELL];

/** A sparse grid from `[row, col, people, way]`. */
function grid(cells: [number, number, number, number?][]): GridData {
  const sorted = [...cells].sort((a, b) => a[0] * W + a[1] - (b[0] * W + b[1]));
  return {
    length: sorted.length,
    positions: new Float32Array(sorted.length * 2),
    people: Float32Array.from(sorted.map((c) => c[2])),
    cellIds: Uint32Array.from(sorted.map((c) => c[0] * W + c[1])),
    ways: Uint8Array.from(sorted.map((c) => c[3] ?? WayOfLife.Forager)),
    cellDeg: CELL,
    total: sorted.reduce((s, c) => s + c[2], 0),
  };
}

/** A square of forager cells round (row, col), `people` each. */
function square(row: number, col: number, half: number, people: number) {
  const cells: [number, number, number][] = [];
  for (let r = row - half; r <= row + half; r++) for (let c = col - half; c <= col + half; c++) cells.push([r, c, people]);
  return cells;
}

describe('who they knew', () => {
  it('draws a gathering ring inside a wider-world ring, each holding at least its Hamilton size', () => {
    const [lon, lat] = lonLat(800, 2600);
    const knew = whoTheyKnew(grid(square(800, 2600, 20, 2)), lon, lat)!;
    expect(knew.rings.map((r) => r.level)).toEqual(['gathering', 'wider']);
    const [gathering, wider] = knew.rings;
    expect(gathering.people).toBeGreaterThanOrEqual(GATHERING_PEOPLE);
    expect(wider.people).toBeGreaterThanOrEqual(WIDER_WORLD_PEOPLE);
    expect(gathering.km).toBeLessThan(wider.km);
    // 2 people a cell: ~83 cells for the gathering, a radius of ~5 cells (~45 km at this latitude).
    expect(gathering.km).toBeGreaterThan(20);
    expect(gathering.km).toBeLessThan(80);
  });

  it('crosses the antimeridian', () => {
    const cells = [...square(1000, 2, 15, 2), ...square(1000, W - 3, 15, 2).filter((c) => c[1] < W)].map(([r, c, p]) => [r, (c + W) % W, p] as [number, number, number]);
    const unique = [...new Map(cells.map((c) => [c[0] * W + c[1], c])).values()];
    const [lon, lat] = lonLat(1000, 0);
    const knew = whoTheyKnew(grid(unique), lon, lat)!;
    expect(knew.rings).toHaveLength(2);
  });

  it('only for foragers, and only where someone lives', () => {
    const [lon, lat] = lonLat(800, 2600);
    expect(whoTheyKnew(grid([[800, 2600, 500, WayOfLife.Farmer]]), lon, lat)).toBeNull();
    expect(whoTheyKnew(grid([[800, 2601, 500]]), lon, lat)).toBeNull();
  });

  it('leaves out a ring it would have to draw past the distance limit', () => {
    const [lon, lat] = lonLat(800, 2600);
    // 200 people here, and the next 700 only ~5° away: the gathering ring is drawn, the wider world is not.
    const far = MAX_RING_KM / 111 + 0.5;
    const knew = whoTheyKnew(grid([[800, 2600, 200], [800, 2600 + Math.round(far / CELL), 700]]), lon, lat);
    expect(knew?.rings.map((r) => r.level)).toEqual(['gathering']);
  });

  it('reaches as far east-west as north-south at 66°N', () => {
    const row = 288; // 66°N
    const [lon, lat] = lonLat(row, 2600);
    // ~376 km due east: 100 columns, past the 64 that would do at the equator.
    const knew = whoTheyKnew(grid([[row, 2600, 200], [row, 2700, 700]]), lon, lat)!;
    expect(knew.rings.map((r) => r.level)).toEqual(['gathering', 'wider']);
    expect(knew.rings[1].km).toBeGreaterThan(370);
    expect(knew.rings[1].km).toBeLessThan(390);
  });

  it('counts each cell once where the search goes all the way round near the pole', () => {
    const row = 1; // 89.9°N: every column is within reach
    const [lon, lat] = lonLat(row, 0);
    const knew = whoTheyKnew(grid([[row, 0, 200], [row, W / 2, 700]]), lon, lat)!;
    expect(knew.rings[1].people).toBe(900);
  });

  it('counts foragers only, the people Hamilton’s levels describe', () => {
    const [lon, lat] = lonLat(800, 2600);
    const farmers: [number, number, number, number] = [800, 2601, 5000, WayOfLife.Farmer];
    const band = square(800, 2600, 20, 2).filter(([r, c]) => r !== 800 || c !== 2601);
    const alone = whoTheyKnew(grid(band), lon, lat)!;
    expect(whoTheyKnew(grid([...band, farmers]), lon, lat)!.rings).toEqual(alone.rings);
  });

  it('names each ring on the card', () => {
    const [lon, lat] = lonLat(800, 2600);
    const lines = knewLines(whoTheyKnew(grid(square(800, 2600, 20, 2)), lon, lat)!).map((l) => l.text);
    expect(lines).toEqual([
      'Gathered with ~165, usually a year or more apart · inner ring',
      'Knew of ~840 in their wider world · outer ring',
    ]);
  });

  it('draws one ring, and says so, when both sizes are reached at the same distance', () => {
    const [lon, lat] = lonLat(800, 2600);
    const knew = whoTheyKnew(grid([[800, 2600, 1000]]), lon, lat)!;
    expect(ringsToDraw(knew)).toHaveLength(1);
    expect(knewLines(knew).map((l) => l.text)).toEqual([
      'Gathered with ~165, usually a year or more apart · one ring',
      'Knew of ~840 in their wider world · same ring',
    ]);
  });
});
