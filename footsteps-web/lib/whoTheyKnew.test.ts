import type { GridData } from '@/components/footsteps/hooks/gridData';
import { WayOfLife } from './waysOfLife';
import { GATHERING_PEOPLE, MAX_RING_KM, WIDER_WORLD_PEOPLE, knewLines, whoTheyKnew } from './whoTheyKnew';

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

  it('names each ring on the card, with two-figure sizes', () => {
    const [lon, lat] = lonLat(800, 2600);
    const lines = knewLines(whoTheyKnew(grid(square(800, 2600, 20, 2)), lon, lat)!).map((l) => l.text);
    expect(lines).toEqual(['Gathered with ~170 some seasons · inner ring', 'Knew of ~840 in their wider world · outer ring']);
  });
});
