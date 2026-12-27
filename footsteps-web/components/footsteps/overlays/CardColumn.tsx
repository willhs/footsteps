'use client';

// Bottom left, above the time bar: one card at a time, empty until something is pointed at (docs/design/hud.md). It draws what
// cardColumn.ts decided and fetches what only the cards need; a new card or a new "not while ..." is a line there first.
import { useEffect, useMemo, useState } from 'react';
import PhoneSheet from '@/components/ui/PhoneSheet';
import type { DwellingTable } from '@/lib/dwellings';
import type { NameBook } from '@/lib/nameBook';
import type { PageFlags } from '@/lib/pageFlags';
import { loadGroups, type GroupTable } from '@/lib/theirGroup';
import type { WhoTheyKnew } from '@/lib/whoTheyKnew';
import type { CardColumn as Column } from '../cardColumn';
import FirstHints from '../FirstHints';
import type { GridData } from '../hooks/gridData';
import type { HoverPoint } from '../hooks/useHoverPoint';
import useLargestSettlement from '../hooks/useLargestSettlement';
import useRegionalGroup from '../hooks/useRegionalGroup';
import type { Person } from '../layers/peopleGen';
import { personCard } from '../layers/personCard';
import { UnitKind } from '../layers/units';
import { dayRequest, type PointedMark } from '../selection';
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

interface CardColumnProps {
  column: Column;
  /** The page's flags: the daily routine, the phone sheet and the person card's trials. */
  page: PageFlags;
  /** No pointer that can hover: an open card may sit in the phone sheet. */
  touch: boolean;
  time: number;
  /** The data year in use, and its grid once loaded. */
  year: number;
  grid: GridData | null;
  zoom: number;
  /** The sun clock, for what people are doing now. */
  nowMs: number;
  /** The year is before HYDE: counts are the model's. */
  modelled: boolean;
  /** Which of the settlement model's lines a place's card carries. */
  model: { region: boolean; largest: boolean };
  dwellings: DwellingTable | null;
  names: NameBook | null;
  knew: WhoTheyKnew | null;
  /** Other kinds of human on screen, for their key. */
  kindsInView: string[];
  /** Why the view is empty, if it is. */
  emptyNote: string | null;
  onOpenPerson: (person: Person) => void;
  onClose: () => void;
  onHow: () => void;
}

export default function CardColumn({
  column, page, touch, time, year, grid, zoom, nowMs, modelled, model, dwellings, names, knew, kindsInView, emptyNote, onOpenPerson, onClose, onHow,
}: CardColumnProps) {
  const { tapped, open, pointed, featured, land, busy } = column;
  const openPlace = open?.place;
  const openPoint = useMemo<HoverPoint | null>(() => (openPlace ? { x: 0, y: 0, lon: openPlace[0], lat: openPlace[1] } : null), [openPlace]);

  // The regional group (the level above a camp) and the largest settlement around: lines for whichever place's card shows.
  const region = useRegionalGroup(grid, openPoint ?? land, model.region);
  const largest = useLargestSettlement(grid, year, openPoint ?? land, model.largest);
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
  const sheet = page.sheet && touch && busy;
  useEffect(() => {
    if (!sheet) return;
    document.documentElement.dataset.phoneSheet = '';
    return () => void delete document.documentElement.dataset.phoneSheet;
  }, [sheet]);

  const shownYear = Math.round(time);
  const routineMs = page.routine ? nowMs : undefined;

  return (
    // The variables are for the phone sheet. On a narrow screen the column spans the width, so it stops below the controls.
    <div
      className={`${column.following ? 'max-md:hidden' : ''} ov-column pointer-events-none absolute top-[var(--ov-top)] max-[640px]:top-[calc(var(--ov-top)+var(--ov-phone-controls))] z-20 flex flex-col justify-end gap-2 sm:w-[360px]`}
      style={{
        left: 'var(--ov-column-left, var(--ov-left))',
        right: 'var(--ov-right)',
        bottom: 'var(--ov-column-bottom, calc(var(--ov-timeline-h) + 8px))',
      }}
    >
      {/* A new visitor's hints (lib/hints.ts): over the column, or centred above the timeline on a wide screen. */}
      <FirstHints time={time} zoom={zoom} personOpen={column.personOpen} someoneOnScreen={featured !== null} />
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
        {featured && <FeaturedPerson person={featured} year={shownYear} routineMs={routineMs} names={names} onOpen={() => onOpenPerson(featured)} />}
        {land && <PlaceCard {...placeInput(land)} />}
      </PhoneSheet>
    </div>
  );
}
