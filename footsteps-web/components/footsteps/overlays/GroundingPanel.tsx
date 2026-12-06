import { flags } from '@/lib/flags';
import type { GroundingFacts } from '../layers/grounding';
import EvidenceNearby from './EvidenceNearby';
import PersonDay, { type DayRequest } from './PersonDay';
import Portrait from './Portrait';
import { AVATAR_3D } from './avatarLazy';
import { FIGURE_NOTE, type CardFact, type Person, type PersonCard } from '../layers/people';
import { FactList, useInfoNotes } from './CardFacts';
import type { IconName } from '@/lib/icons';
import { THEIR_GROUP_LABEL, type TheirGroup } from '@/lib/theirGroup';
import { LIVED_NOTES, type HowTheyLived } from '@/lib/howTheyLived';
import { KNEW_LABEL, KNEW_NOTES, knewLines, type WhoTheyKnew } from '@/lib/whoTheyKnew';
import { Icon } from '@/components/ui/Icon';
import { CloseIcon } from '@/components/ui/icons';
import { LOOKS, WayOfLife, type WayOfLifeValue } from '@/lib/waysOfLife';
import { useLazy } from '@/lib/lazyModule';
import { COUNT_SOURCE, countSourceAt } from '@/lib/countSource';
import { useState, type ReactNode } from 'react';

export default function GroundingPanel({
  facts,
  modelled = false,
  group,
  person,
  day,
  portrait,
  place,
  pointed,
  lived = null,
  knew = null,
  onClose,
}: {
  facts: GroundingFacts | null;
  /** The year is before HYDE: counts are the model's, not measured. */
  modelled?: boolean;
  /** The clicked mark, at close zoom: what it stands for, not where it really was. */
  group?: { label: string; people: number; placed: boolean } | null;
  /** A clicked individual (street-level zoom): imagined from the head count. */
  person?: PersonCard | null;
  /** Facts for 'Imagine their day' (present when a person is selected). */
  day?: DayRequest | null;
  /** The selected person, for their illustrated portrait. */
  portrait?: { person: Person; year: number; lat: number } | null;
  /** The clicked place and slider year, for the dated sites nearby. */
  place?: { lat: number; lon: number; year: number } | null;
  /** Touch screens only: what a mouse would show on hovering the tapped spot (the place card, a dwelling, a site). */
  pointed?: ReactNode;
  /** `?lived=1` (a trial): belief, raids and trade recorded for the person's analog society. */
  lived?: HowTheyLived | null;
  /** `?knew=1` (a trial): the rings drawn round the selected forager band. */
  knew?: WhoTheyKnew | null;
  onClose: () => void;
}) {
  const count = (n: number) => Math.round(n).toLocaleString();
  // `?avatar=3d`: the 3D figure instead of the drawing (docs/ops/avatar.md). The drawing shows until its code is in.
  const [avatar3d] = useState(() => typeof window !== 'undefined' && flags().enabled('avatar'));
  const Avatar = useLazy(AVATAR_3D, avatar3d && !!portrait)?.default;
  const personInfo = useInfoNotes('How this person is imagined');
  const cellInfo = useInfoNotes('How these counts are estimated');
  // Whose counts these are, by the data year they were read from (lib/countSource.ts).
  const source = countSourceAt(facts?.year ?? place?.year ?? 0);
  const wording = COUNT_SOURCE[source === 'model' ? 'hyde' : source]; // `modelled` words its own lines
  const personNotes = person
    ? [
        `Head count: ${modelled ? 'modelled' : wording.headCount}. Age, role and place in camp are drawn from a modelled age structure for their way of life.`,
        ...person.notes,
        ...(person.theirGroup?.notes ?? []),
        FIGURE_NOTE,
      ]
    : [];
  return (
    <section
      aria-label="What we know here"
      className="ov-panel ov-panel-strong pointer-events-auto min-h-0 overflow-y-auto overscroll-contain p-0"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[var(--ov-divider)] bg-[rgba(14,15,19,0.97)] py-2 pl-4 pr-2 pointer-coarse:py-0">
        <h2 className="ov-eyebrow">What we know here</h2>
        <button type="button" aria-label="Close grounding facts" title="Close" onClick={onClose} className="ov-icon-btn">
          <CloseIcon />
        </button>
      </header>

      <div className="flex flex-col gap-4 px-4 pb-4 pt-3">
        {person && (
          <div className="flex flex-col gap-3">
            <div className="flex gap-3.5">
              {portrait && (Avatar ? <Avatar {...portrait} /> : <Portrait {...portrait} />)}
              <div className="min-w-0 pt-0.5">
                <div className="flex items-start justify-between gap-1">
                  <p className="ov-title text-[var(--ov-warm)]">{person.title}</p>
                  {personInfo.button}
                </div>
                <FactList facts={person.facts} className="mt-1.5" />
              </div>
            </div>
            {personInfo.panel(personNotes)}
            {lived && <LivedRow lived={lived} />}
            {person.theirGroup && <TheirGroupBlock group={person.theirGroup} />}
            {day && <PersonDay request={day} modelled={modelled} />}
          </div>
        )}

        {group && (
          <p className="ov-body text-[var(--ov-text)]">
            {group.placed
              ? `${group.label} of about ${count(group.people)} people. Where it sits inside its cell is illustrative.`
              : `${group.label}: about ${count(group.people)} people in one ~10 km cell.`}
          </p>
        )}

        {knew && knew.rings.length > 0 && <KnewBlock knew={knew} />}

        {pointed}

        {facts ? (
          <div className={person || group || pointed ? 'border-t border-[var(--ov-divider)] pt-3' : ''}>
            <div className="mb-1 flex items-center justify-between gap-2">
              <h3 className="ov-eyebrow">{modelled ? 'This ~55 km block' : 'This ~10 km cell'}</h3>
              {cellInfo.button}
            </div>
            <FactList facts={cellFacts(facts, modelled, count)} />
            {cellInfo.panel([
              `${facts.year < 1 ? `${Math.abs(facts.year)} BCE` : `${facts.year} CE`} · centre ${facts.latitude.toFixed(3)}°, ${facts.longitude.toFixed(3)}°.`,
              facts.confidence,
              modelled
                ? "Counts are the model's, not observations. Zero means the model puts no one here, not confirmed absence. The model has no land use, so everyone is drawn as a forager. Band placements are illustrative."
                : `${wording.counts} Zero means no population recorded in this image, not confirmed absence. ${wording.wayOfLife} Group placements are illustrative.`,
            ])}
          </div>
        ) : (
          <p className="ov-body">Population image for this year is not loaded yet.</p>
        )}

        {place && <EvidenceNearby lat={place.lat} lon={place.lon} year={place.year} />}
      </div>
    </section>
  );
}

/** "Their group" (`?theirgroup=1`, lib/theirGroup.ts): the household drawn here, then what was recorded for the analog. */
function TheirGroupBlock({ group }: { group: TheirGroup }) {
  return (
    <div aria-label="Their group" role="group" data-testid="their-group" className="border-t border-[var(--ov-divider)] pt-3">
      <h3 className="ov-eyebrow">Their group</h3>
      <p className="ov-note mb-1.5 text-[var(--ov-text-3)]">{THEIR_GROUP_LABEL}</p>
      {group.household && <FactList facts={[group.household]} className="mb-1.5" />}
      <p className="ov-note mb-0.5 text-[var(--ov-text-2)]">{group.recordedFor}</p>
      <FactList facts={group.rows} />
    </div>
  );
}

/** "How they lived" (`?lived=1`, lib/howTheyLived.ts): one row of icons; tapping one opens its recorded line(s). The row stays one
 * line high however many topics it carries, which is the question the trial asks. */
function LivedRow({ lived }: { lived: HowTheyLived }) {
  const [open, setOpen] = useState<string | null>(null);
  const info = useInfoNotes('How this is recorded');
  const chip = lived.chips.find((c) => c.key === open);
  return (
    <div aria-label="How they lived" role="group" data-testid="how-they-lived" className="border-t border-[var(--ov-divider)] pt-3">
      <div className="flex items-center gap-1.5">
        <h3 className="ov-eyebrow mr-1">How they lived</h3>
        {lived.chips.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={open === c.key}
            aria-label={c.label}
            title={c.label}
            onClick={() => setOpen((o) => (o === c.key ? null : c.key))}
            className={`ov-icon-btn ov-tip h-7 w-7 rounded-full text-[15px] ${open === c.key ? 'bg-[var(--ov-divider)]' : ''}`}
          >
            <Icon name={c.icon} />
          </button>
        ))}
        <span className="ml-auto">{info.button}</span>
      </div>
      {chip && (
        <div className="mt-1.5">
          <ul className="ov-body flex flex-col gap-0.5 text-[var(--ov-text)]">
            {chip.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="ov-note mt-0.5 text-[var(--ov-text-3)]">Recorded for {lived.recordedFor}</p>
        </div>
      )}
      {info.panel(LIVED_NOTES)}
    </div>
  );
}

/** "Who they knew" (`?knew=1`, lib/whoTheyKnew.ts): the card is the rings' legend. */
function KnewBlock({ knew }: { knew: WhoTheyKnew }) {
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

/** An icon per way of life, for the cell's facts. */
const WAY_ICON: Record<WayOfLifeValue, IconName> = {
  [WayOfLife.Forager]: 'forager',
  [WayOfLife.Farmer]: 'farmer',
  [WayOfLife.Herder]: 'herder',
  [WayOfLife.Urban]: 'town',
};

/** The cell's counts as icon rows; the caveats sit behind the ⓘ. */
function cellFacts(facts: GroundingFacts, modelled: boolean, count: (n: number) => string): CardFact[] {
  return [
    { icon: 'people', text: `≈ ${count(facts.people)} ${modelled ? 'in this block' : 'in this cell'}`, label: 'People here' },
    { icon: 'spread', text: `≈ ${count(facts.neighbourhoodPeople)} around (3×3)`, label: 'Neighbourhood' },
    facts.way === null
      ? { icon: 'people', text: 'No one recorded', label: 'Way of life' }
      : { icon: WAY_ICON[facts.way], text: LOOKS[facts.way].name, label: 'Way of life' },
  ];
}
