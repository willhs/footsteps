// What a click or tap on the map picks (the details panel is about it), and the facts "Imagine their day" asks with.
import type { PickingInfo } from '@deck.gl/core';
import type { DayRequest } from './overlays/PersonDay';
import type { OtherHumansHover } from './hooks/useOtherHumansLayer';
import type { GridData } from './hooks/gridData';
import { groundingFacts } from './layers/grounding';
import type { Person } from './layers/peopleGen';
import type { ShelterHover } from './layers/shelters';

/** A dwelling, or a site or band of other humans, under the mouse or tapped. */
export type PointedMark = { kind: 'shelter'; hover: ShelterHover } | { kind: 'other'; hover: OtherHumansHover };

/** What was standing there in `year`; at another year it may not be, so its card shows only in that one. */
export type Mark = { year: number } & PointedMark;

export interface Selection {
  place: [number, number];
  /** The group mark or the person under the pointer, if any. */
  group: { kind: number; people: number } | null;
  person: Person | null;
  /** Touch screens only: a dwelling, or a site or band of other humans, which a mouse reads by hovering. */
  mark: Mark | null;
}

/** The selection a click makes, or null when it is off the map. On touch screens `other` and `shelter` read the tapped mark (a mouse
 * hovers them instead); pass null for either where it cannot be picked. */
export function selectionFromClick(
  info: Pick<PickingInfo, 'coordinate' | 'layer' | 'object'>,
  { time, other, shelter }: { time: number; other: OtherHumansHover | null; shelter: ShelterHover | null },
): Selection | null {
  if (!info.coordinate) return null;
  const [lon, lat] = info.coordinate;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) return null;
  const person = info.layer?.id?.startsWith('people') ? (info.object as Person | undefined) : undefined;
  const group = info.object as { kind: number; people: number } | undefined;
  const year = Math.round(time);
  return {
    place: [lon, lat],
    group: !person && group && typeof group.kind === 'number' ? group : null,
    person: person ?? null,
    mark: other ? { year, kind: 'other', hover: other } : shelter ? { year, kind: 'shelter', hover: shelter } : null,
  };
}

/** A person picked without a click (the featured card): the place is where they stand. */
export function personSelection(person: Person): Selection {
  return { place: [person.position[0], person.position[1]], group: null, person, mark: null };
}

/** 'Imagine their day' for the selected person, in every era (before HYDE the day API labels it more strongly). */
export function dayRequest(person: Person, place: [number, number], grid: GridData, year: number, time: number): DayRequest {
  const facts = groundingFacts(grid, year, ...place);
  return {
    year: Math.round(time),
    lat: person.position[1],
    lon: person.position[0],
    cellPeople: facts?.people ?? 0,
    neighbourhoodPeople: facts?.neighbourhoodPeople ?? 0,
    densityClass: facts?.densityClass ?? 'unknown',
    confidence: facts?.confidence ?? '',
    person: {
      age: person.age,
      female: person.female,
      role: person.role,
      groupKind: person.groupKind,
      groupPeople: person.groupPeople,
      ...(person.kindOfHuman && { kindOfHuman: person.kindOfHuman }),
    },
  };
}
