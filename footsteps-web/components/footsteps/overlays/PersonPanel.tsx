import { flags } from '@/lib/flags';
import EvidenceNearby from './EvidenceNearby';
import PersonDay, { type DayRequest } from './PersonDay';
import PersonName, { nameNotes } from './PersonName';
import type { NameBook } from '@/lib/nameBook';
import Portrait from './Portrait';
import { AVATAR_3D } from './avatarLazy';
import type { Person } from '../layers/peopleGen';
import { FIGURE_NOTE, type PersonCard } from '../layers/personCard';
import { FactList, useInfoNotes } from './CardFacts';
import { THEIR_GROUP_LABEL, type TheirGroup } from '@/lib/theirGroup';
import { KNEW_LABEL, KNEW_NOTES, knewLines, type WhoTheyKnew } from '@/lib/whoTheyKnew';
import { CloseIcon } from '@/components/ui/icons';
import { Icon } from '@/components/ui/Icon';
import usePlaceFacts, { type PlaceInput } from '../hooks/usePlaceFacts';
import { PlaceRows } from './PlaceCard';
import { useLazy } from '@/lib/lazyModule';
import { provenance } from '@/lib/provenance';
import { useState } from 'react';

/** The card of an opened person: who they are, their group and their day, then the facts of where they are. */
export default function PersonPanel({
  person,
  portrait,
  day,
  place,
  knew = null,
  names = null,
  modelled = false,
  onClose,
  onHow,
}: {
  /** The clicked individual (street-level zoom): imagined from the head count. */
  person: PersonCard;
  /** For their picture. */
  portrait: { person: Person; year: number; lat: number };
  /** Facts for 'Imagine their day'; null until the year's people are loaded. */
  day: DayRequest | null;
  place: PlaceInput;
  /** `?knew=1` (a trial): the rings drawn round the selected forager band. */
  knew?: WhoTheyKnew | null;
  /** Imagined names (lib/nameBook.ts), once loaded; null when turned off. */
  names?: NameBook | null;
  /** The year is before HYDE: counts are the model's, not measured. */
  modelled?: boolean;
  onClose: () => void;
  /** Opens "How we know this" for this spot. */
  onHow: () => void;
}) {
  // `?avatar=3d`: the 3D figure instead of the drawing (docs/ops/avatar.md). The drawing shows until its code is in.
  const [avatar3d] = useState(() => typeof window !== 'undefined' && flags().enabled('avatar'));
  const Avatar = useLazy(AVATAR_3D, avatar3d)?.default;
  const personInfo = useInfoNotes('How this person is imagined');
  const { rows } = usePlaceFacts(place);
  // Whose counts these are, by the data year they were read from (lib/provenance.ts).
  const headCount = modelled ? 'modelled' : provenance(place.year, { adjusted: place.grid?.adjusted === true }).headCount;
  const personNotes = [
    `Head count: ${headCount}. Age, role and place in camp are drawn from a modelled age structure for their way of life.`,
    ...person.notes,
    ...(person.theirGroup?.notes ?? []),
    ...nameNotes(names, portrait.person, portrait.year),
    FIGURE_NOTE,
  ];
  return (
    <section
      aria-label="What we know here"
      data-testid="person-card"
      tabIndex={-1}
      className="ov-panel ov-panel-strong pointer-events-auto min-h-0 overflow-y-auto overscroll-contain p-0 outline-none"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-[rgba(14,15,19,0.97)] py-1 pl-4 pr-2 pointer-coarse:py-0">
        <h2 className="ov-note">Someone here · imagined</h2>
        <button type="button" aria-label="Close" title="Close" onClick={onClose} className="ov-icon-btn">
          <CloseIcon />
        </button>
      </header>

      <div className="flex flex-col gap-3 px-4 pb-3 pt-1">
        <div className="flex gap-3.5">
          {Avatar ? <Avatar {...portrait} /> : <Portrait {...portrait} />}
          <div className="min-w-0 pt-0.5">
            <PersonName book={names} person={portrait.person} year={portrait.year} />
            <div className="flex items-start justify-between gap-1">
              <p className="ov-title text-[var(--ov-warm)]">{person.title}</p>
              {personInfo.button}
            </div>
            <FactList facts={person.facts} className="mt-1.5" />
          </div>
        </div>
        {personInfo.panel(personNotes)}
        {person.theirGroup && <TheirGroupBlock group={person.theirGroup} />}
        {day && <PersonDay request={day} modelled={modelled} />}
        {knew && knew.rings.length > 0 && <KnewBlock knew={knew} />}

        <div className="border-t border-[var(--ov-divider)] pt-3">
          <h3 className="ov-eyebrow mb-2">Around them</h3>
          <ul className="flex flex-col gap-1.5">
            <PlaceRows rows={rows} />
            <EvidenceNearby lat={place.point.lat} lon={place.point.lon} year={Math.round(place.time)} />
          </ul>
          <button type="button" onClick={onHow} className="ov-how-link ov-tap" data-testid="how-link">
            <Icon name="info" /> How we know this
          </button>
        </div>
      </div>
    </section>
  );
}

/** "Their group" (`?theirgroup=1`, lib/theirGroup.ts): the household drawn here, then what was recorded for the analog; `?lived=1`
 * adds belief, conflict and trade rows under the same "Recorded for" line (lib/howTheyLived.ts). */
function TheirGroupBlock({ group }: { group: TheirGroup }) {
  return (
    <div aria-label={group.heading} role="group" data-testid="their-group" className="border-t border-[var(--ov-divider)] pt-3">
      <h3 className="ov-eyebrow">{group.heading}</h3>
      <p className="ov-note mb-1.5 text-[var(--ov-text-3)]">{THEIR_GROUP_LABEL}</p>
      {group.household && <FactList facts={[group.household]} className="mb-1.5" />}
      <p className="ov-note mb-0.5 text-[var(--ov-text-2)]">{group.recordedFor}</p>
      <FactList facts={group.rows} />
    </div>
  );
}

/** "Who they knew" (`?knew=1`, lib/whoTheyKnew.ts): the card is the rings' legend. */
export function KnewBlock({ knew }: { knew: WhoTheyKnew }) {
  const info = useInfoNotes('How these rings are drawn');
  return (
    <div aria-label="Who they knew" role="group" data-testid="who-they-knew" className="border-t border-[var(--ov-divider)] pt-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="ov-eyebrow">Who they knew</h3>
        {info.button}
      </div>
      <p className="ov-note mb-1 text-[var(--ov-text-3)]">{KNEW_LABEL}</p>
      <FactList facts={knewLines(knew)} />
      {info.panel(KNEW_NOTES)}
    </div>
  );
}
