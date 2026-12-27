// Which group each far-out fire becomes as you zoom in. A fire's place in its cell is invented before the groups are placed (they need
// far more data), so on the way in it slides onto the group it stands for, and the group takes over on the same spot.
import { lowerBound } from '@/lib/geo';
import { MAX_FIRES_PER_CELL } from '@/lib/fires';
import type { MorphScene } from './groupsInView';

/** Ids of a cell's groups run from cell * this (units.ts `Units.ids`). */
const GROUP_IDS_PER_CELL = 32;

/** A fire's id: its cell and its place among the cell's fires. */
export const fireId = (cellId: number, nth: number) => cellId * MAX_FIRES_PER_CELL + nth;

/** For each fire of `year`, how far to its group: lon and lat, zero where its cell has no group in the scene. The cell's fires share its
 * groups out in order, as the groups are first drawn (hooks/unitMorph.ts `getCrowd`). Null when the scene does not hold the year. */
export function stepsToGroups(
  fires: { ids: Uint32Array; positions: Float32Array },
  year: number,
  scene: Pick<MorphScene, 'y0' | 'y1' | 'data'>,
): Float32Array | null {
  if (year !== scene.y0 && year !== scene.y1) return null;
  const { ids, fromPeople, people: toPeople } = scene.data.info;
  const people = year === scene.y0 ? fromPeople : toPeople;
  const places = scene.data.attributes.getPosition.value;
  const steps = new Float32Array(fires.ids.length * 2);
  let cell = -1;
  let groups: number[] = [];
  for (let i = 0; i < fires.ids.length; i++) {
    const at = Math.floor(fires.ids[i] / MAX_FIRES_PER_CELL);
    if (at !== cell) {
      cell = at;
      groups = [];
      const end = (cell + 1) * GROUP_IDS_PER_CELL;
      for (let g = lowerBound(ids, cell * GROUP_IDS_PER_CELL); g < ids.length && ids[g] < end; g++) if (people[g] > 0) groups.push(g);
    }
    if (!groups.length) continue;
    const group = groups[(fires.ids[i] % MAX_FIRES_PER_CELL) % groups.length];
    steps[i * 2] = places[group * 2] - fires.positions[i * 2];
    steps[i * 2 + 1] = places[group * 2 + 1] - fires.positions[i * 2 + 1];
  }
  return steps;
}
