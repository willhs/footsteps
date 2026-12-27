// What the bottom left column is about (cardColumn.ts decides), who the opened band knew, and what a click opens.
import { useMemo, useRef } from 'react';
import type { PickingInfo } from '@deck.gl/core';
import { whoTheyKnew } from '@/lib/whoTheyKnew';
import { cardColumn } from '../cardColumn';
import useFeaturedPerson from '../hooks/useFeaturedPerson';
import { shelterHoverOf } from '../layers/shelters';
import { UnitKind } from '../layers/units';
import { selectionFromClick, type Selection } from '../selection';
import type { Opened } from './useOpened';
import type { Page } from './usePage';
import type { People } from './usePeople';
import type { Scene } from './useScene';
import type { View } from './useView';

/** Where the forager band stands that is open, or whose person is. */
function openBand(selection: Selection | null): [number, number] | null {
  const { person, group, place } = selection ?? {};
  if (person && !person.kindOfHuman && person.groupKind === UnitKind.Band) return [person.position[0], person.position[1]];
  return group?.kind === UnitKind.Band && place ? place : null;
}

export default function useCard({ time, flags, peopleView }: Page, { ctx, closeUp, pointer }: View, { selection, setSelection, followed }: Opened, people: People, { shelterHover }: Scene) {
  const { grid, otherHumans } = people;
  const { touch } = pointer;
  // `?knew=1` (lib/whoTheyKnew.ts, a trial): rings round a selected forager band for the people they gathered with and knew.
  const band = flags.knew ? openBand(selection) : null;
  const knew = useMemo(() => (grid && band ? whoTheyKnew(grid, band[0], band[1]) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grid, band?.[0], band?.[1]]);

  // At street zoom the left column shows someone in frame without a click (hooks/useFeaturedPerson.ts): whoever is followed, while they are.
  const inFrame = useFeaturedPerson(people.walkers, ctx, peopleView && people.blend.people >= 0.5 && !ctx.globe && !selection);
  const column = cardColumn({
    time,
    peopleView,
    size: ctx.size,
    selection,
    pointing: {
      other: otherHumans.hover,
      // The last dwelling pointed at may outlive the dwellings.
      shelter: closeUp.flags.shelters && people.shelters.length ? shelterHover : null,
      land: pointer.point,
    },
    followed,
    inFrame,
  });
  // "How we know this" is about the spot under the cursor, and keeps the last one when the cursor leaves for the panel.
  const lastSpot = useRef<{ lon: number; lat: number } | null>(null);
  if (column.spot) lastSpot.current = { lon: column.spot.lon, lat: column.spot.lat };

  return {
    column,
    knew,
    /** The spot "How we know this" is about: the open one, the last pointed at, else the middle of the view. */
    spot: selection
      ? { lon: selection.place[0], lat: selection.place[1] }
      : lastSpot.current ?? { lon: ctx.view.longitude, lat: ctx.view.latitude },
    onMapClick: (info: PickingInfo) => {
      if (!peopleView) return;
      const picked = selectionFromClick(info, {
        time,
        other: touch ? otherHumans.pick(info) : null,
        shelter: touch && closeUp.flags.shelters ? shelterHoverOf(info) : null,
      });
      if (picked) setSelection(picked);
    },
  };
}

export type Card = ReturnType<typeof useCard>;
