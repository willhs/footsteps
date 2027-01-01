import { flags } from '@/lib/flags';
import type { Person } from '../layers/peopleGen';
import { personCard } from '../layers/personCard';
import { FactList } from './CardFacts';
import { Icon } from '@/components/ui/Icon';
import ClickOrTap from '@/components/ui/ClickOrTap';
import { useState } from 'react';
import type { NameBook } from '@/lib/nameBook';
import PersonName from './PersonName';
import Portrait from './Portrait';
import { AVATAR_3D } from './avatarLazy';

import { useLazy } from '@/lib/lazyModule';

/** At street zoom, the left column shows a person in frame without a click (lib/featuredPerson.ts picks them). A click on
 * the card opens their full panel (grounding facts, "Imagine their day"), as clicking them on the map does. */
export default function FeaturedPerson({
  person,
  year,
  routineMs,
  names,
  onOpen,
}: {
  person: Person;
  year: number;
  routineMs?: number;
  names: NameBook | null;
  onOpen: () => void;
}) {
  const { title, facts } = personCard(person, routineMs);
  // `?avatar=3d`: the 3D figure, as in the person panel (docs/ops/avatar.md); the drawing shows until its code is in.
  const [avatar3d] = useState(() => typeof window !== 'undefined' && flags().enabled('avatar'));
  const Avatar = useLazy(AVATAR_3D, avatar3d)?.default;
  const portrait = { person, year, lat: person.position[1] };
  return (
    // The whole card opens the person's panel (a button stretched under the content), except the figure, which takes
    // its own drags and clicks to turn and zoom (a button inside a button is not allowed, and a drag would open it).
    <div className="ov-panel pointer-events-auto relative shrink-0 px-3.5 py-3">
      <button
        type="button"
        onClick={onOpen}
        data-testid="featured-person"
        className="absolute inset-0 rounded-[inherit] transition-colors hover:bg-[var(--ov-hover,rgba(255,255,255,0.04))]"
        aria-label={`Someone here: ${title}. Open their details`}
      />
      <div className="pointer-events-none relative">
        <p className="ov-note mb-2 text-[var(--ov-text-3)]">Someone in view · imagined</p>
        <div className="flex gap-3">
          {Avatar ? (
            <div className="pointer-events-auto">
              <Avatar {...portrait} />
            </div>
          ) : (
            <Portrait {...portrait} />
          )}
          <div className="min-w-0">
            <PersonName book={names} person={person} year={year} />
            <p className="ov-title text-[var(--ov-warm)]">{title}</p>
            <FactList facts={facts} className="mt-1.5" />
            <p className="ov-note mt-2 text-[var(--ov-text-3)]">
              <Icon name="click" /> <ClickOrTap /> for their day
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
