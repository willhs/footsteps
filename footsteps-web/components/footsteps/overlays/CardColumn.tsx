'use client';

// Bottom left, above the time bar: one card at a time, empty until something is pointed at (docs/design/hud.md). It draws what
// cardColumn.ts decided and fetches what only the cards need; a new card or a new "not while ..." is a line there first.
import { useEffect, useMemo, useRef, useState } from 'react';
import Dismissable from '@/components/ui/Dismissable';
import PhoneSheet from '@/components/ui/PhoneSheet';
import type { DwellingTable } from '@/lib/dwellings';
import { prefetchAfterFirstView } from '@/lib/lazyModule';
import { loadGroups, type GroupTable } from '@/lib/theirGroup';
import FirstHints from '../FirstHints';
import type { HoverPoint } from '../hooks/useHoverPoint';
import useLargestSettlement from '../hooks/useLargestSettlement';
import useRegionalGroup from '../hooks/useRegionalGroup';
import { personCard } from '../layers/personCard';
import { UnitKind } from '../layers/units';
import type { MapState } from '../mapState/useMapState';
import { dayRequest, personSelection, type PointedMark } from '../selection';
import { AVATAR_3D } from './avatarLazy';
import FeaturedPerson from './FeaturedPerson';
import OtherHumansKey from './OtherHumansKey';
import OtherHumansTooltip from './OtherHumansTooltip';
import PersonPanel, { KnewBlock } from './PersonPanel';
import PlaceCard from './PlaceCard';
import ShelterTooltip from './ShelterTooltip';

const UNIT_KIND_LABEL: Record<number, string> = {
  [UnitKind.Band]: 'Forager band',
  [UnitKind.Village]: 'Farming village',
  [UnitKind.Camp]: 'Herding camp',
  [UnitKind.Glow]: 'Town or city',
};

/** A dwelling, or a site or band of other humans, pointed at or tapped. */
function MarkCard({ mark, dwellings }: { mark: PointedMark; dwellings: DwellingTable | null }) {
  return mark.kind === 'other' ? <OtherHumansTooltip hover={mark.hover} /> : <ShelterTooltip hover={mark.hover} table={dwellings} />;
}

export default function CardColumn({ map: { page: { flags: page, time, year, peopleView, setPanel }, view, opened, people, card, notes } }: { map: MapState }) {
  const { column, knew } = card;
  const { tapped, open, pointed, featured, land, busy } = column;
  const { grid, names } = people;
  const { dwellings } = view.closeUp;
  const { modelled, kindsInView } = notes;
  const emptyNote = peopleView ? notes.empty : null;
  const onClose = () => opened.setSelection(null);
  const onHow = () => setPanel('how');
  // The 3D person (`?avatar=0` off): fetch its code once the first view is up, so a click shows the figure without waiting for it.
  useEffect(() => (page.avatar ? prefetchAfterFirstView(AVATAR_3D) : undefined), [page.avatar]);
  const openPlace = open?.place;
  const openPoint = useMemo<HoverPoint | null>(() => (openPlace ? { x: 0, y: 0, lon: openPlace[0], lat: openPlace[1] } : null), [openPlace]);

  // The regional group (the level above a camp) and the largest settlement around: lines for whichever place's card shows.
  // Close in, where groups can be picked one by one, a place names its regional group.
  const region = useRegionalGroup(grid, openPoint ?? land, peopleView && people.blend.pickable);
  const largest = useLargestSettlement(grid, year, openPoint ?? land, peopleView);
  const placeInput = (point: HoverPoint) => ({ point, time, year, grid, region, largest });

  // `?theirgroup=1` (lib/theirGroup.ts): what was recorded for the analog society of the person's group.
  // Fetched when a person is first opened, not on page load.
  // `?lived=1` (lib/howTheyLived.ts, a trial) adds belief, conflict and trade rows to the same block, from the same table.
  const [groups, setGroups] = useState<GroupTable | null>(null);
  const wantsGroups = !!open?.person && (page.theirgroup || page.lived);
  useEffect(() => {
    if (wantsGroups) loadGroups().then(setGroups).catch((error) => console.warn('[their group] failed to load', error));
  }, [wantsGroups]);

  // On a phone the open card sits in a short sheet over the time bar, or beside it on its side (components/ui/PhoneSheet.tsx). The
  // attribute lets components/ui/PhoneSheet.css move the time bar and controls clear of it.
  const sheet = page.sheet && view.pointer.touch && busy;
  useEffect(() => {
    if (!sheet) return;
    document.documentElement.dataset.phoneSheet = '';
    return () => void delete document.documentElement.dataset.phoneSheet;
  }, [sheet]);

  const shownYear = Math.round(time);
  const routineMs = page.routine ? view.sun.now.getTime() : undefined;
  const box = useRef<HTMLDivElement>(null);

  return (
    // The variables are for the phone sheet. On a narrow screen the column spans the width, so it stops below the controls.
    <div
      ref={box}
      className={`${column.following ? 'max-md:hidden' : ''} ov-column pointer-events-none absolute top-[var(--ov-top)] max-[640px]:top-[calc(var(--ov-top)+var(--ov-phone-controls))] z-20 flex flex-col justify-end gap-2 sm:w-[360px]`}
      style={{
        left: 'var(--ov-column-left, var(--ov-left))',
        right: 'var(--ov-right)',
        bottom: 'var(--ov-column-bottom, calc(var(--ov-timeline-h) + 8px))',
      }}
    >
      {/* A new visitor's hints (lib/hints.ts): over the column, or centred above the timeline on a wide screen. */}
      <FirstHints time={time} zoom={view.ctx.view.zoom} personOpen={column.personOpen} someoneOnScreen={featured !== null} />
      {open && <Dismissable onClose={onClose} box={() => box.current?.querySelector<HTMLElement>('[data-testid="person-card"], [data-testid="place-card"]')} at={column.sheet.card ?? ''} />}
      {!busy && kindsInView.length > 0 && <OtherHumansKey names={kindsInView} />}
      {!busy && emptyNote && (
        <div className="ov-panel ov-note shrink-0 px-3.5 py-2.5 text-[var(--ov-text-2)]" data-testid="empty-view-note" role="status">
          {emptyNote}
        </div>
      )}
      <PhoneSheet on={sheet} {...column.sheet}>
        {tapped && <MarkCard mark={tapped} dwellings={dwellings} />}
        {open && openPoint && (
          open.person ? (
            <PersonPanel
              person={personCard(open.person, routineMs, groups, { group: page.theirgroup, lived: page.lived })}
              portrait={{ person: open.person, year: shownYear, lat: open.person.position[1] }}
              day={grid ? dayRequest(open.person, open.place, grid, year, time) : null}
              place={placeInput(openPoint)}
              knew={knew}
              names={names}
              modelled={modelled}
              onClose={onClose}
              onHow={onHow}
            />
          ) : (
            <PlaceCard
              {...placeInput(openPoint)}
              open={{
                group: open.group && {
                  label: UNIT_KIND_LABEL[open.group.kind] ?? 'Group',
                  people: open.group.people,
                  placed: open.group.kind !== UnitKind.Glow,
                },
                onClose,
                onHow,
                extra: knew && knew.rings.length > 0 ? <KnewBlock knew={knew} /> : null,
              }}
            />
          )
        )}
        {/* What the mouse is over, docked here rather than following it; an open card takes the place card's room. */}
        {pointed && <MarkCard mark={pointed} dwellings={dwellings} />}
        {featured && <FeaturedPerson person={featured} year={shownYear} routineMs={routineMs} names={names} onOpen={() => opened.setSelection(personSelection(featured))} />}
        {land && <PlaceCard {...placeInput(land)} />}
      </PhoneSheet>
    </div>
  );
}
