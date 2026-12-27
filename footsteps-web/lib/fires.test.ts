import { UnitKind } from '@/components/footsteps/layers/units';
import { groupsIn } from '@/components/footsteps/layers/settlementUnits';
import { firesIn, MAX_FIRES_PER_CELL, peoplePerFire } from './fires';

const CELLS = Array.from({ length: 20_000 }, (_, i) => 1_000_000 + i * 7);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

test('a fire is lit only where a group lives: every fire has someone to zoom in on', () => {
  const perFire = peoplePerFire(3_900_000); // the glacial maximum: ~530 people a fire, ~35 a band
  let lit = 0;
  for (const people of [0.5, 3, 20, 34, 200])
    for (const cell of CELLS) {
      if (!firesIn(cell, people, perFire)) continue;
      lit++;
      expect(groupsIn(cell, UnitKind.Band, people, 35)).toBeGreaterThan(0);
    }
  expect(lit).toBeGreaterThan(1000);
});

test('fires stand for the people there, on average, up to the most a cell gets', () => {
  for (const people of [5, 130, 950]) expect((sum(CELLS.map((cell) => firesIn(cell, people, 500))) * 500) / CELLS.length / people).toBeCloseTo(1, 0);
  expect(firesIn(1, 1e9, 500)).toBe(MAX_FIRES_PER_CELL);
});
