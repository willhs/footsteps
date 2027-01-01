// Fixtures for the tests of groups: hand-made ones, and the smallest catalog the settlement model runs on.
import { UnitKind, groupSize, type Units, type UnitKindValue } from '../layers/units';
import type { SettlementCatalog, SettlementProfile } from '@/lib/settlements';

/** Each kind's first id slot in a cell's 32 (layers/settlementUnits.ts). */
const FIRST_SLOT: Record<UnitKindValue, number> = { [UnitKind.Band]: 0, [UnitKind.Village]: 20, [UnitKind.Glow]: 24, [UnitKind.Camp]: 25 };

/** `count` groups of one kind in a cell, `people` each. Cells must be given in ascending order, as the ids are sorted. */
export type CellGroups = { cell: number; kind: UnitKindValue; count: number; people?: number; at?: [number, number] };

/** A settlement catalog with no recorded societies anywhere, so the model's groups take their kind's typical size. */
export function emptyCatalog(): SettlementCatalog {
  const nothing: SettlementProfile = { components: [], storage: null };
  const regions: SettlementCatalog['regions'] = {};
  // The catalog's 5° boxes, each with one profile per way of life.
  for (let row = 0; row < 36; row++) for (let col = 0; col < 72; col++) regions[`${row},${col}`] = [nothing, nothing, nothing, nothing];
  return { version: 1, cities: [], regions, climate: {} };
}

export function unitsOf(cells: CellGroups[]): Units {
  const groups = cells.flatMap(({ cell, kind, count, people = groupSize(kind), at = [10, 20] }) =>
    Array.from({ length: count }, (_, i) => ({ id: cell * 32 + FIRST_SLOT[kind] + i, kind, people, lon: at[0] + i * 0.01, lat: at[1] })));
  const per = (kind: UnitKindValue) => groups.filter((g) => g.kind === kind).length;
  return {
    length: groups.length,
    positions: new Float32Array(groups.flatMap((g) => [g.lon, g.lat])),
    people: new Float32Array(groups.map((g) => g.people)),
    kind: new Uint8Array(groups.map((g) => g.kind)),
    ids: new Uint32Array(groups.map((g) => g.id)),
    counts: [per(UnitKind.Band), per(UnitKind.Village), per(UnitKind.Glow), per(UnitKind.Camp)],
  };
}
