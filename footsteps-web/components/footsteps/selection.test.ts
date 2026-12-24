import type { Person } from './layers/peopleGen';
import type { ShelterHover } from './layers/shelters';
import type { OtherHumansHover } from './hooks/useOtherHumansLayer';
import { personSelection, selectionFromClick } from './selection';

const person = { position: [12.5, 41.9], age: 30 } as unknown as Person;
const NONE = { other: null, shelter: null };

it('ignores a click off the map', () => {
  expect(selectionFromClick({ coordinate: undefined, layer: null, object: undefined }, { time: 0, ...NONE })).toBeNull();
  expect(selectionFromClick({ coordinate: [0, 91], layer: null, object: undefined }, { time: 0, ...NONE })).toBeNull();
  expect(selectionFromClick({ coordinate: [NaN, 0], layer: null, object: undefined }, { time: 0, ...NONE })).toBeNull();
});

it('picks a place with no mark under it', () => {
  expect(selectionFromClick({ coordinate: [12, 41], layer: null, object: undefined }, { time: -1000.4, ...NONE })).toEqual({
    place: [12, 41], group: null, person: null, mark: null,
  });
});

it('picks a group mark, or a person from a people layer', () => {
  const group = { kind: 1, people: 120 };
  const asGroup = selectionFromClick({ coordinate: [12, 41], layer: { id: 'units-0' } as never, object: group }, { time: 0, ...NONE });
  expect(asGroup?.group).toBe(group);
  const asPerson = selectionFromClick({ coordinate: [12, 41], layer: { id: 'people-other-humans' } as never, object: person }, { time: 0, ...NONE });
  expect(asPerson?.person).toBe(person);
  expect(asPerson?.group).toBeNull();
});

it('keeps a tapped site or dwelling for the year it was tapped in, other humans first', () => {
  const other = { kind: 'site' } as unknown as OtherHumansHover;
  const shelter = { x: 1, y: 2 } as unknown as ShelterHover;
  const at = { coordinate: [12, 41] as [number, number], layer: null, object: undefined };
  expect(selectionFromClick(at, { time: -1000.4, other, shelter })?.mark).toEqual({ year: -1000, kind: 'other', hover: other });
  expect(selectionFromClick(at, { time: 1499.6, other: null, shelter })?.mark).toEqual({ year: 1500, kind: 'shelter', hover: shelter });
});

it('selects a featured person where they stand', () => {
  expect(personSelection(person)).toEqual({ place: [12.5, 41.9], group: null, person, mark: null });
});
